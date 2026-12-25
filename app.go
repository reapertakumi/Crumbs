package main

import (
	"database/sql"
	"encoding/json"
	"net"
	"net/http"
	"net/url"
	"strconv"
	"strings"
	"sync"
	"sync/atomic"
	"time"
)

type App struct {
	db            *sql.DB
	dataDir       string
	links         *linkJobs
	copies        *copyQueue // saved page copies, made in the background
	imgDir        string
	avatarDir     string
	loginRequired atomic.Bool
	registration  atomic.Bool
	// the encrypted database: closed until unlock() succeeds
	ready       atomic.Bool
	unlockMu    sync.Mutex
	afterUnlock sync.Once
	setupMu       sync.Mutex
	limiter       *limiter
	backupWake    chan struct{} // the backup time was changed
}

const appCSP = "default-src 'self'; " +
	"img-src 'self' data: blob: http: https:; " +
	"connect-src 'self' http: https:; " +
	"style-src 'self'; script-src 'self'; object-src 'none'; " +
	"frame-src https://www.youtube-nocookie.com; " +
	"base-uri 'none'; form-action 'self'; frame-ancestors 'none'"

// secure adds security headers and blocks cross-site writes (CSRF).
func (a *App) secure(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		h := w.Header()
		h.Set("X-Content-Type-Options", "nosniff")
		h.Set("Referrer-Policy", "no-referrer")
		h.Set("X-Frame-Options", "DENY")
		h.Set("Content-Security-Policy", appCSP)
		if r.Method != http.MethodGet && r.Method != http.MethodHead && !sameOrigin(r) && !fromClient(r) {
			jsonErr(w, http.StatusForbidden, "cross-site request blocked")
			return
		}
		next.ServeHTTP(w, r)
	})
}

func sameOrigin(r *http.Request) bool {
	if s := r.Header.Get("Sec-Fetch-Site"); s != "" {
		return s == "same-origin" || s == "none"
	}
	if o := r.Header.Get("Origin"); o != "" {
		u, err := url.Parse(o)
		return err == nil && strings.EqualFold(u.Host, r.Host)
	}
	return true
}

// fromClient reports a request from the Crumbs browser extension. A web page
// can only send this custom header cross-site after a CORS preflight, and
// Crumbs never answers one, so other websites cannot use it to forge writes.
// Extensions with permission for the Crumbs address are not bound by CORS.
func fromClient(r *http.Request) bool {
	return r.Header.Get("X-Crumbs-Client") != ""
}

// bearerToken returns the API token of a request, if it carries one.
func bearerToken(r *http.Request) (string, bool) {
	t, ok := strings.CutPrefix(r.Header.Get("Authorization"), "Bearer ")
	t = strings.TrimSpace(t)
	return t, ok && t != ""
}

// Who is the person behind a request. Guest means "login is disabled and
// this visitor is browsing the owner's bookmarks without signing in".
type Who struct {
	User
	Guest bool
}

func (a *App) who(r *http.Request) *Who {
	// An API token (from the browser extension) wins over any cookie, so a
	// request is never a mix of two accounts. A bad token never falls back.
	if t, ok := bearerToken(r); ok {
		if u := a.sessionUser(t); u != nil {
			return &Who{User: *u}
		}
		return nil
	}
	for _, t := range sessionTokens(r) {
		if u := a.sessionUser(t); u != nil {
			a.touchSession(t)
			return &Who{User: *u}
		}
	}
	if !a.loginRequired.Load() {
		if u := a.ownerUser(); u != nil {
			return &Who{User: *u, Guest: true}
		}
	}
	return nil
}

type whoHandler func(http.ResponseWriter, *http.Request, *Who)

func (a *App) user(h whoHandler) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		who := a.who(r)
		if who == nil {
			jsonErr(w, http.StatusUnauthorized, "please sign in")
			return
		}
		h(w, r, who)
	}
}

func (a *App) admin(h whoHandler) http.HandlerFunc {
	return a.user(func(w http.ResponseWriter, r *http.Request, who *Who) {
		if who.Guest || !who.IsAdmin {
			jsonErr(w, http.StatusForbidden, "admins only")
			return
		}
		h(w, r, who)
	})
}

func (a *App) janitor() {
	t := time.NewTicker(time.Hour)
	defer t.Stop()
	for {
		a.db.Exec(`DELETE FROM sessions WHERE expires_at <= ?`, time.Now().Unix())
		a.purgeTrash(0, time.Now().Unix())
		touched.Clear()
		a.limiter.sweep()
		<-t.C
	}
}

// ---- helpers ----

// answerTime is how long the server waits for a visitor to take (or send) data.
const answerTime = 60 * time.Second

// moreTime lets one request run longer than that.
func moreTime(w http.ResponseWriter, d time.Duration) {
	rc := http.NewResponseController(w)
	rc.SetReadDeadline(time.Now().Add(d))
	rc.SetWriteDeadline(time.Now().Add(d))
}

// patientWriter gives every piece it sends its own time, so a big file on slow
// Wi-Fi arrives whole, while a visitor who stopped listening is still let go.
type patientWriter struct{ http.ResponseWriter }

func patient(w http.ResponseWriter) http.ResponseWriter { return patientWriter{w} }

func (p patientWriter) Unwrap() http.ResponseWriter { return p.ResponseWriter }

func (p patientWriter) Write(b []byte) (int, error) {
	http.NewResponseController(p.ResponseWriter).SetWriteDeadline(time.Now().Add(answerTime))
	return p.ResponseWriter.Write(b)
}

func writeJSON(w http.ResponseWriter, code int, v any) {
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	w.Header().Set("Cache-Control", "no-store")
	w.WriteHeader(code)
	json.NewEncoder(w).Encode(v)
}

// mustExec runs one write. When it fails it answers 500 and returns false,
// so a handler never reports a change that wasn't saved.
func (a *App) mustExec(w http.ResponseWriter, q string, args ...any) bool {
	if _, err := a.db.Exec(q, args...); err != nil {
		jsonErr(w, http.StatusInternalServerError, err.Error())
		return false
	}
	return true
}

func jsonErr(w http.ResponseWriter, code int, msg string) {
	writeJSON(w, code, map[string]string{"error": msg})
}

func readJSON(w http.ResponseWriter, r *http.Request, v any) error {
	r.Body = http.MaxBytesReader(w, r.Body, 64<<10)
	return json.NewDecoder(r.Body).Decode(v)
}

func pathID(r *http.Request) (int64, error) {
	return strconv.ParseInt(r.PathValue("id"), 10, 64)
}

func clientIP(r *http.Request) string {
	host, _, err := net.SplitHostPort(r.RemoteAddr)
	if err != nil {
		return r.RemoteAddr
	}
	return host
}

func isHTTPS(r *http.Request) bool {
	return r.TLS != nil || strings.EqualFold(r.Header.Get("X-Forwarded-Proto"), "https")
}

// ---- login rate limiter ----

type attempts struct {
	n     int
	first time.Time
	until time.Time
}

type limiter struct {
	mu sync.Mutex
	m  map[string]*attempts
}

func newLimiter() *limiter { return &limiter{m: map[string]*attempts{}} }

func (l *limiter) blocked(ip string) bool {
	l.mu.Lock()
	defer l.mu.Unlock()
	at := l.m[ip]
	return at != nil && time.Now().Before(at.until)
}

func (l *limiter) fail(ip string) {
	l.mu.Lock()
	defer l.mu.Unlock()
	now := time.Now()
	at := l.m[ip]
	if at == nil || now.Sub(at.first) > 15*time.Minute {
		at = &attempts{first: now}
		l.m[ip] = at
	}
	at.n++
	if at.n >= 5 {
		at.until = now.Add(10 * time.Minute)
		at.n = 0
		at.first = now
	}
}

func (l *limiter) reset(ip string) {
	l.mu.Lock()
	delete(l.m, ip)
	l.mu.Unlock()
}

func (l *limiter) sweep() {
	l.mu.Lock()
	defer l.mu.Unlock()
	now := time.Now()
	for ip, at := range l.m {
		if now.After(at.until) && now.Sub(at.first) > 15*time.Minute {
			delete(l.m, ip)
		}
	}
}
