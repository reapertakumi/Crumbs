package main

import (
	"context"
	"database/sql"
	"encoding/json"
	"errors"
	"html"
	"io"
	"log"
	"mime"
	"net/http"
	"regexp"
	"strings"
	"sync/atomic"
	"time"
)

// Saved page copies: when a crumb is saved, the Pi keeps a readable text
// copy of the page, so it can still be read after the site goes away.
// Copies count toward the user's storage limit; an admin can turn them off
// per user. They are stored in the (encrypted) database and are deleted
// together with their crumb.

const copiesSchema = `CREATE TABLE IF NOT EXISTS page_copies (
	bookmark_id INTEGER PRIMARY KEY REFERENCES bookmarks(id) ON DELETE CASCADE,
	user_id     INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
	title       TEXT NOT NULL DEFAULT '',
	body        TEXT NOT NULL DEFAULT '',
	page        TEXT NOT NULL DEFAULT '',
	shot        BLOB,
	size        INTEGER NOT NULL DEFAULT 0,
	saved_at    INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_copies_user ON page_copies(user_id)`

// maxCopyText is the most text kept per page (a long article is ~50 KB).
const maxCopyText = 256 << 10

type copyJob struct {
	uid, id int64
	url     string
	mode    string // text, page or shot
}

// copyQueue saves copies one at a time in the background, so a big import
// never floods the Pi or the sites. pending counts jobs not finished yet.
type copyQueue struct {
	ch      chan copyJob
	pending atomic.Int64
}

func newCopyQueue() *copyQueue { return &copyQueue{ch: make(chan copyJob, 5000)} }

func (q *copyQueue) add(n int64) { q.pending.Add(n) }

// queueCopy asks for a copy of a new crumb, as the account's "new crumbs"
// setting says; it is dropped when the queue is full.
func (a *App) queueCopy(uid, id int64, url string) {
	a.queueCopyMode(uid, id, url, a.copyMode(uid, false))
}

func (a *App) queueCopyMode(uid, id int64, url, mode string) {
	if a.copies == nil || mode == copyNone || !a.copiesOn(uid) {
		return
	}
	a.copies.add(1)
	select {
	case a.copies.ch <- copyJob{uid, id, url, mode}:
	default:
		a.copies.add(-1)
	}
}

func (a *App) copyWorker() {
	for job := range a.copies.ch {
		a.copies.add(-1)
		if err := a.saveCopy(context.Background(), job.uid, job.id, job.url, job.mode); err != nil && !errors.Is(err, errNoCopy) {
			log.Printf("page copy of crumb %d: %v", job.id, err)
		}
		time.Sleep(time.Second) // gentle on the Pi and on the sites
	}
}

func (a *App) copiesOn(uid int64) bool {
	var on int
	a.db.QueryRow(`SELECT page_copies FROM users WHERE id = ?`, uid).Scan(&on)
	return on == 1
}

// copyMode is what the account saves for new crumbs or for imports.
func (a *App) copyMode(uid int64, imported bool) string {
	col := "copy_new"
	if imported {
		col = "copy_import"
	}
	var m string
	a.db.QueryRow(`SELECT `+col+` FROM users WHERE id = ?`, uid).Scan(&m)
	if !validCopyMode(m) {
		m = copyText
	}
	if m == copyShot && !shotsAvailable() {
		m = copyPage
	}
	return m
}

var errNoCopy = errors.New("this page has no text to keep")

// saveCopy fetches the page and stores its readable text, plus the whole
// page or a screenshot when mode asks for it.
func (a *App) saveCopy(ctx context.Context, uid, id int64, rawURL, mode string) error {
	u, err := parseHTTPURL(rawURL)
	if err != nil {
		return err
	}
	ctx, cancel := context.WithTimeout(ctx, 20*time.Second)
	defer cancel()
	req, err := newGet(ctx, u.String(), "text/html,application/xhtml+xml,text/plain;q=0.9,*/*;q=0.5")
	if err != nil {
		return err
	}
	resp, err := fetchClient.Do(req)
	if err != nil {
		return err
	}
	defer resp.Body.Close()
	if resp.StatusCode >= 400 {
		return errors.New("site answered " + resp.Status)
	}
	ct, _, _ := mime.ParseMediaType(resp.Header.Get("Content-Type"))
	if ct != "" && ct != "text/html" && ct != "application/xhtml+xml" && ct != "text/plain" {
		return errNoCopy
	}
	raw, err := io.ReadAll(io.LimitReader(resp.Body, 3<<20))
	if err != nil && len(raw) == 0 {
		return err
	}
	doc := decodeBody(raw, resp.Header.Get("Content-Type"))
	title, text := "", doc
	if ct != "text/plain" {
		if m := reTitle.FindStringSubmatch(doc); m != nil {
			title = oneLine(html.UnescapeString(m[1]))
		}
		text = readableText(doc)
	}
	text = clip(text, maxCopyText)
	if strings.TrimSpace(text) == "" {
		return errNoCopy
	}
	title = clip(title, 300)
	var page string
	var shot []byte
	switch mode {
	case copyPage:
		if ct != "text/plain" {
			page = archivePage(archiveCtx(), doc, u)
		}
	case copyShot:
		if shot, err = screenshot(context.Background(), u.String()); err != nil {
			log.Printf("screenshot of crumb %d: %v (saving the full page instead)", id, err)
			if ct != "text/plain" {
				page = archivePage(archiveCtx(), doc, u)
			}
		}
	}
	size := int64(len(title) + len(text) + len(page) + len(shot))
	// The crumb may be gone, or the copy may not fit the storage limit.
	var exists int
	if a.db.QueryRow(`SELECT 1 FROM bookmarks WHERE id = ? AND user_id = ?`, id, uid).Scan(&exists) != nil {
		return nil
	}
	var old int64
	a.db.QueryRow(`SELECT size FROM page_copies WHERE bookmark_id = ?`, id).Scan(&old)
	if size > old {
		if err := a.checkStorage(uid, size-old); err != nil {
			return err
		}
	}
	_, err = a.db.Exec(`INSERT INTO page_copies(bookmark_id, user_id, title, body, page, shot, size, saved_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
		ON CONFLICT(bookmark_id) DO UPDATE SET title = excluded.title, body = excluded.body, page = excluded.page, shot = excluded.shot,
			size = excluded.size, saved_at = excluded.saved_at`,
		id, uid, title, text, page, shot, size, time.Now().Unix())
	return err
}

var (
	reDropBlocks = regexp.MustCompile(`(?is)<(script|style|noscript|svg|template|iframe|head|nav|footer|form|select|button)\b.*?</(script|style|noscript|svg|template|iframe|head|nav|footer|form|select|button)\s*>`)
	reComment    = regexp.MustCompile(`(?s)<!--.*?-->`)
	reBreak      = regexp.MustCompile(`(?i)<(br|/p|/div|/li|/h[1-6]|/tr|/section|/article|/blockquote|/pre|hr)\b[^>]*>`)
	reHeading    = regexp.MustCompile(`(?i)<h[1-6]\b[^>]*>`)
	reItem       = regexp.MustCompile(`(?i)<li\b[^>]*>`)
	reAnyTag     = regexp.MustCompile(`(?s)<[^>]*>`)
	reSpaces     = regexp.MustCompile(`[ \t\x{00a0}]+`)
)

// readableText turns a page into plain paragraphs: menus, scripts and
// forms are dropped, headings and list items keep a small marker.
func readableText(doc string) string {
	// Prefer the main article when the page marks one.
	low := strings.ToLower(doc)
	for _, tag := range []string{"<article", "<main"} {
		if i := strings.Index(low, tag); i >= 0 {
			end := "</" + tag[1:] + ">"
			if j := strings.LastIndex(low, end); j > i {
				doc = doc[i : j+len(end)]
				break
			}
		}
	}
	s := reComment.ReplaceAllString(doc, " ")
	s = reDropBlocks.ReplaceAllString(s, " ")
	s = reHeading.ReplaceAllString(s, "\n\n## ")
	s = reItem.ReplaceAllString(s, "\n• ")
	s = reBreak.ReplaceAllString(s, "\n")
	s = reAnyTag.ReplaceAllString(s, " ")
	s = html.UnescapeString(s)
	var out []string
	blank := false
	for _, line := range strings.Split(s, "\n") {
		line = strings.TrimSpace(reSpaces.ReplaceAllString(line, " "))
		if line == "" || line == "•" || line == "##" {
			if !blank && len(out) > 0 {
				out = append(out, "")
			}
			blank = true
			continue
		}
		out = append(out, line)
		blank = false
	}
	return strings.TrimSpace(strings.Join(out, "\n"))
}

// ---- endpoints ----

func (a *App) ownsBookmark(uid, id int64) (string, bool) {
	var u string
	err := a.db.QueryRow(`SELECT url FROM bookmarks WHERE id = ? AND user_id = ?`, id, uid).Scan(&u)
	return u, err == nil
}

// GET /api/bookmarks/{id}/copy: the saved copy.
func (a *App) handleGetCopy(w http.ResponseWriter, r *http.Request, who *Who) {
	id, err := pathID(r)
	if err != nil {
		jsonErr(w, http.StatusNotFound, "no such bookmark")
		return
	}
	var title, body string
	var saved, size, hasPage, hasShot int64
	err = a.db.QueryRow(`SELECT title, body, saved_at, size, COALESCE(length(page), 0) > 0, COALESCE(length(shot), 0) > 0 FROM page_copies WHERE bookmark_id = ? AND user_id = ?`, id, who.ID).
		Scan(&title, &body, &saved, &size, &hasPage, &hasShot)
	if errors.Is(err, sql.ErrNoRows) {
		jsonErr(w, http.StatusNotFound, "no saved copy of this page yet")
		return
	}
	if err != nil {
		jsonErr(w, http.StatusInternalServerError, err.Error())
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"title": title, "text": body, "savedAt": saved, "size": size, "hasPage": hasPage == 1, "hasShot": hasShot == 1})
}

// GET /api/bookmarks/{id}/copy/page: the saved full page, shown in a
// sandboxed frame (no scripts, nothing loaded from anywhere).
func (a *App) handleGetCopyPage(w http.ResponseWriter, r *http.Request, who *Who) {
	id, err := pathID(r)
	var page string
	if err == nil {
		err = a.db.QueryRow(`SELECT page FROM page_copies WHERE bookmark_id = ? AND user_id = ?`, id, who.ID).Scan(&page)
	}
	if err != nil || page == "" {
		http.NotFound(w, r)
		return
	}
	h := w.Header()
	h.Set("Content-Type", "text/html; charset=utf-8")
	h.Set("Content-Security-Policy", "sandbox allow-popups allow-popups-to-escape-sandbox; default-src 'none'; img-src data:; style-src 'unsafe-inline' data:; font-src data:; media-src data:; frame-ancestors 'self'")
	h.Set("X-Frame-Options", "SAMEORIGIN")
	h.Set("Cache-Control", "private, no-store")
	io.WriteString(w, page)
}

// GET /api/bookmarks/{id}/copy/shot: the saved screenshot.
func (a *App) handleGetCopyShot(w http.ResponseWriter, r *http.Request, who *Who) {
	id, err := pathID(r)
	var shot []byte
	if err == nil {
		err = a.db.QueryRow(`SELECT shot FROM page_copies WHERE bookmark_id = ? AND user_id = ?`, id, who.ID).Scan(&shot)
	}
	if err != nil || len(shot) == 0 {
		http.NotFound(w, r)
		return
	}
	w.Header().Set("Content-Type", "image/png")
	w.Header().Set("Cache-Control", "private, max-age=3600")
	w.Write(shot)
}

// PUT /api/me/copies {"new": mode, "import": mode}: what to save for new
// crumbs and for imported ones (none, text, page or shot).
func (a *App) handleSetCopyModes(w http.ResponseWriter, r *http.Request, who *Who) {
	var in struct {
		New    string `json:"new"`
		Import string `json:"import"`
	}
	if err := json.NewDecoder(io.LimitReader(r.Body, 4096)).Decode(&in); err != nil {
		jsonErr(w, http.StatusBadRequest, "bad request")
		return
	}
	if in.New != "" {
		if !validCopyMode(in.New) {
			jsonErr(w, http.StatusBadRequest, "unknown mode")
			return
		}
		a.db.Exec(`UPDATE users SET copy_new = ? WHERE id = ?`, in.New, who.ID)
	}
	if in.Import != "" {
		if !validCopyMode(in.Import) {
			jsonErr(w, http.StatusBadRequest, "unknown mode")
			return
		}
		a.db.Exec(`UPDATE users SET copy_import = ? WHERE id = ?`, in.Import, who.ID)
	}
	writeJSON(w, http.StatusOK, a.copySettings(who.ID))
}

func (a *App) copySettings(uid int64) map[string]any {
	var n, imp string
	a.db.QueryRow(`SELECT copy_new, copy_import FROM users WHERE id = ?`, uid).Scan(&n, &imp)
	return map[string]any{"new": n, "import": imp, "shots": shotsAvailable()}
}

// POST /api/bookmarks/{id}/copy: save (or refresh) the copy now.
func (a *App) handleSaveCopy(w http.ResponseWriter, r *http.Request, who *Who) {
	id, err := pathID(r)
	u, ok := a.ownsBookmark(who.ID, id)
	if err != nil || !ok {
		jsonErr(w, http.StatusNotFound, "no such bookmark")
		return
	}
	if !a.copiesOn(who.ID) {
		jsonErr(w, http.StatusForbidden, "page copies are turned off for your account")
		return
	}
	mode := r.URL.Query().Get("mode")
	if !validCopyMode(mode) || mode == copyNone {
		if mode = a.copyMode(who.ID, false); mode == copyNone {
			mode = copyText
		}
	}
	if mode == copyShot && !shotsAvailable() {
		mode = copyPage
	}
	if err := a.saveCopy(r.Context(), who.ID, id, u, mode); err != nil {
		if errors.Is(err, errStorageFull) {
			a.storageFull(w, who.ID, maxCopyText)
			return
		}
		jsonErr(w, http.StatusBadGateway, "couldn't save a copy: "+err.Error())
		return
	}
	var saved int64
	a.db.QueryRow(`SELECT saved_at FROM page_copies WHERE bookmark_id = ?`, id).Scan(&saved)
	writeJSON(w, http.StatusOK, map[string]any{"savedAt": saved})
}

// DELETE /api/bookmarks/{id}/copy
func (a *App) handleDeleteCopy(w http.ResponseWriter, r *http.Request, who *Who) {
	id, err := pathID(r)
	if err != nil {
		jsonErr(w, http.StatusNotFound, "no such bookmark")
		return
	}
	a.db.Exec(`DELETE FROM page_copies WHERE bookmark_id = ? AND user_id = ?`, id, who.ID)
	writeJSON(w, http.StatusOK, map[string]bool{"ok": true})
}

// POST /api/copies/all: save copies of every crumb that has none yet (older
// crumbs), slowly in the background. It answers right away with how many
// were queued; GET /api/copies/status shows the progress.
func (a *App) handleCopyAll(w http.ResponseWriter, r *http.Request, who *Who) {
	if !a.copiesOn(who.ID) {
		jsonErr(w, http.StatusForbidden, "page copies are turned off for your account")
		return
	}
	mode := r.URL.Query().Get("mode")
	if !validCopyMode(mode) || mode == copyNone {
		mode = copyText
	}
	if mode == copyShot && !shotsAvailable() {
		mode = copyPage
	}
	type job struct {
		id  int64
		url string
	}
	var jobs []job
	rows, err := a.db.Query(`SELECT b.id, b.url FROM bookmarks b
		WHERE b.user_id = ? AND b.deleted_at = 0
		  AND NOT EXISTS (SELECT 1 FROM page_copies c WHERE c.bookmark_id = b.id`+map[string]string{
		copyPage: ` AND COALESCE(length(c.page), 0) > 0`,
		copyShot: ` AND COALESCE(length(c.shot), 0) > 0`,
	}[mode]+`)
		ORDER BY b.created_at DESC`, who.ID)
	if err != nil {
		jsonErr(w, http.StatusInternalServerError, err.Error())
		return
	}
	for rows.Next() {
		var j job
		if rows.Scan(&j.id, &j.url) == nil {
			jobs = append(jobs, j)
		}
	}
	rows.Close()
	if a.copies != nil && len(jobs) > 0 {
		uid := who.ID
		a.copies.add(int64(len(jobs)))
		go func() {
			for _, j := range jobs {
				a.copies.ch <- copyJob{uid, j.id, j.url, mode} // waits while the queue is full
			}
		}()
	}
	writeJSON(w, http.StatusOK, map[string]int{"queued": len(jobs)})
}

// GET /api/copies/status: how many of your crumbs have a copy, and how many
// copies are still waiting in the queue (for everyone on this Pi).
func (a *App) handleCopyStatus(w http.ResponseWriter, r *http.Request, who *Who) {
	var copied, total int64
	a.db.QueryRow(`SELECT COUNT(*) FROM page_copies c JOIN bookmarks b ON b.id = c.bookmark_id
		WHERE c.user_id = ? AND b.deleted_at = 0`, who.ID).Scan(&copied)
	a.db.QueryRow(`SELECT COUNT(*) FROM bookmarks WHERE user_id = ? AND deleted_at = 0`, who.ID).Scan(&total)
	var waiting int64
	if a.copies != nil {
		waiting = a.copies.pending.Load()
	}
	writeJSON(w, http.StatusOK, map[string]any{"copied": copied, "total": total, "waiting": waiting, "on": a.copiesOn(who.ID)})
}

// GET /api/copies/search?q=words: crumbs whose saved copy holds every word.
func (a *App) handleSearchCopies(w http.ResponseWriter, r *http.Request, who *Who) {
	words := strings.Fields(strings.ToLower(r.URL.Query().Get("q")))
	ids := []int64{}
	var conds []string
	args := []any{who.ID}
	for _, wd := range words {
		if len(wd) < 2 || strings.HasPrefix(wd, "#") {
			continue
		}
		wd = strings.NewReplacer(`\`, `\\`, `%`, `\%`, `_`, `\_`).Replace(wd)
		conds = append(conds, `lower(body) LIKE ? ESCAPE '\'`)
		args = append(args, "%"+wd+"%")
		if len(conds) == 6 {
			break
		}
	}
	if len(conds) == 0 {
		writeJSON(w, http.StatusOK, map[string]any{"ids": ids})
		return
	}
	rows, err := a.db.Query(`SELECT bookmark_id FROM page_copies WHERE user_id = ? AND `+strings.Join(conds, " AND ")+` LIMIT 2000`, args...)
	if err != nil {
		jsonErr(w, http.StatusInternalServerError, err.Error())
		return
	}
	for rows.Next() {
		var id int64
		if rows.Scan(&id) == nil {
			ids = append(ids, id)
		}
	}
	rows.Close()
	writeJSON(w, http.StatusOK, map[string]any{"ids": ids})
}
