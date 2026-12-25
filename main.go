// Crumbs: a tiny visual bookmark manager for the Raspberry Pi 5.
package main

import (
	"embed"
	"io/fs"
	"log"
	"net/http"
	"os"
	"path/filepath"
	"strings"
	"time"
)

//go:embed web
var webFS embed.FS

func main() {
	addr := envOr("ADDR", ":9099")
	// "crumbs healthcheck" is used by Docker's HEALTHCHECK: the image has no
	// curl or wget, so the binary checks itself.
	if len(os.Args) > 1 && os.Args[1] == "healthcheck" {
		os.Exit(healthcheck(addr))
	}
	dataDir := envOr("DATA_DIR", defaultDataDir())
	httpsAddr := envOr("HTTPS_ADDR", ":9443") // "off" turns HTTPS off

	imgDir := filepath.Join(dataDir, "img")
	avatarDir := filepath.Join(dataDir, "avatars")
	for _, d := range []string{imgDir, avatarDir} {
		if err := os.MkdirAll(d, 0o755); err != nil {
			log.Fatalf("create data dir: %v", err)
		}
	}

	app := &App{dataDir: dataDir, imgDir: imgDir, avatarDir: avatarDir, limiter: newLimiter(),
		links: &linkJobs{jobs: map[int64]*linkJob{}}, copies: newCopyQueue(), backupWake: make(chan struct{}, 1)}

	static, err := fs.Sub(webFS, "web")
	if err != nil {
		log.Fatal(err)
	}
	mux := http.NewServeMux()
	app.routes(mux, static)
	handler := app.secure(app.lockGate(mux))

	server := func(addr string, h http.Handler) *http.Server {
		return &http.Server{
			Addr:              addr,
			Handler:           h,
			ReadHeaderTimeout: 10 * time.Second,
			ReadTimeout:       answerTime,
			WriteTimeout:      answerTime,
			IdleTimeout:       120 * time.Second,
		}
	}

	// HTTPS (on by default) and HTTP side by side; HTTP_REDIRECT=1 sends HTTP to HTTPS.
	httpHandler := handler
	if httpsAddr != "off" {
		cfg, err := app.tlsConfig()
		if err != nil {
			log.Printf("HTTPS is off: %v", err)
		} else {
			s := server(httpsAddr, handler)
			s.TLSConfig = cfg
			go func() {
				log.Printf("Crumbs HTTPS is listening on %s", httpsAddr)
				log.Fatal(s.ListenAndServeTLS("", ""))
			}()
			if os.Getenv("HTTP_REDIRECT") == "1" {
				// /healthz stays on HTTP: Docker's health check can't follow
				// a redirect to the self-signed certificate.
				redirect := redirectToHTTPS(envOr("HTTPS_PUBLIC_PORT", strings.TrimPrefix(httpsAddr, ":")))
				httpHandler = http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
					if r.URL.Path == "/healthz" {
						handler.ServeHTTP(w, r)
						return
					}
					redirect.ServeHTTP(w, r)
				})
			}
		}
	}

	// The database is encrypted. With CRUMBS_DB_KEY (from .env) Crumbs opens it
	// right away; otherwise the page shows Unlock until an admin types the key.
	if key := os.Getenv("CRUMBS_DB_KEY"); key != "" {
		if err := app.unlock(key); err != nil {
			log.Printf("CRUMBS_DB_KEY didn't open the database (%v); waiting for an unlock in the browser", err)
		}
	} else {
		log.Printf("the database is locked: open Crumbs in a browser and enter the key")
	}

	log.Printf("Crumbs HTTP is listening on %s (data in %s)", addr, dataDir)
	log.Fatal(server(addr, httpHandler).ListenAndServe())
}

func (a *App) routes(mux *http.ServeMux, static fs.FS) {
	files := http.FileServerFS(static)
	mux.Handle("GET /", http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Cache-Control", "no-cache")
		files.ServeHTTP(w, r)
	}))

	// Session and accounts
	mux.HandleFunc("GET /healthz", a.handleHealth)
	mux.HandleFunc("GET /api/state", a.handleState)
	mux.HandleFunc("POST /api/unlock", a.handleUnlock)
	mux.HandleFunc("POST /api/setup", a.handleSetup)
	mux.HandleFunc("POST /api/login", a.handleLogin)
	mux.HandleFunc("POST /api/token", a.handleToken)
	mux.HandleFunc("POST /api/register", a.handleRegister)
	mux.HandleFunc("POST /api/logout", a.handleLogout)
	mux.HandleFunc("POST /api/password", a.user(a.handlePassword))

	// Bookmarks
	mux.HandleFunc("GET /api/bookmarks", a.user(a.handleListBookmarks))
	mux.HandleFunc("POST /api/bookmarks", a.user(a.handleCreateBookmark))
	mux.HandleFunc("PUT /api/bookmarks/{id}", a.user(a.handleUpdateBookmark))
	mux.HandleFunc("DELETE /api/bookmarks/{id}", a.user(a.handleDeleteBookmark))
	mux.HandleFunc("POST /api/bookmarks/{id}/restore", a.user(a.handleRestoreBookmark))
	mux.HandleFunc("GET /api/bookmarks/{id}/copy", a.user(a.handleGetCopy))
	mux.HandleFunc("POST /api/bookmarks/{id}/copy", a.user(a.handleSaveCopy))
	mux.HandleFunc("DELETE /api/bookmarks/{id}/copy", a.user(a.handleDeleteCopy))
	mux.HandleFunc("GET /api/copies/search", a.user(a.handleSearchCopies))
	mux.HandleFunc("POST /api/copies/all", a.user(a.handleCopyAll))
	mux.HandleFunc("GET /api/copies/status", a.user(a.handleCopyStatus))
	mux.HandleFunc("PUT /api/me/copies", a.user(a.handleSetCopyModes))
	mux.HandleFunc("PUT /api/me/options", a.user(a.handleOptions))
	mux.HandleFunc("PUT /api/me/prefs", a.user(a.handleSavePrefs))
	mux.HandleFunc("DELETE /api/trash", a.user(a.handleEmptyTrash))
	mux.HandleFunc("POST /api/dedupe", a.user(a.handleDedupe))
	mux.HandleFunc("POST /api/bookmarks/bulk", a.user(a.handleBulk))
	mux.HandleFunc("POST /api/tags", a.user(a.handleTagEdit))
	mux.HandleFunc("PUT /api/smart", a.user(a.handleSmartFolders))
	mux.HandleFunc("POST /api/me/limit-request", a.user(a.handleLimitRequest))
	mux.HandleFunc("POST /api/users/{id}/limit-request", a.admin(a.handleAnswerLimit))
	mux.HandleFunc("POST /api/wipe", a.user(a.handleWipe))
	mux.HandleFunc("GET /api/linkcheck", a.user(a.handleLinkStatus))
	mux.HandleFunc("POST /api/linkcheck", a.user(a.handleLinkCheck))
	mux.HandleFunc("PUT /api/bookmarks/{id}/{kind}", a.user(a.handlePutImage))
	mux.HandleFunc("DELETE /api/bookmarks/{id}/{kind}", a.user(a.handleDeleteImage))
	mux.HandleFunc("GET /img/{id}/{kind}", a.user(a.handleGetImage))

	// Folders (nested)
	mux.HandleFunc("POST /api/folders", a.user(a.handleCreateFolder))
	mux.HandleFunc("PUT /api/folders/order", a.user(a.handleOrderFolders))
	mux.HandleFunc("PUT /api/folders/{id}", a.user(a.handleUpdateFolder))
	mux.HandleFunc("DELETE /api/folders/{id}", a.user(a.handleDeleteFolder))

	// Profile picture
	mux.HandleFunc("PUT /api/me", a.user(a.handleUpdateMe))
	mux.HandleFunc("PUT /api/me/avatar", a.user(a.handleSetAvatar))
	mux.HandleFunc("PUT /api/me/avatar/image", a.user(a.handleUploadAvatar))
	mux.HandleFunc("GET /avatar/{id}", a.user(a.handleGetAvatar))

	// Import / export
	mux.HandleFunc("GET /api/export", a.user(a.handleExportMe))
	mux.HandleFunc("POST /api/import", a.user(a.handleImportMe))

	// Link previews
	mux.HandleFunc("GET /api/meta", a.user(a.handleMeta))
	mux.HandleFunc("GET /api/fetch", a.user(a.handleFetch))

	// Admin
	mux.HandleFunc("GET /api/users", a.admin(a.handleListUsers))
	mux.HandleFunc("POST /api/users", a.admin(a.handleCreateUser))
	mux.HandleFunc("DELETE /api/users/{id}", a.admin(a.handleDeleteUser))
	mux.HandleFunc("PATCH /api/users/{id}", a.admin(a.handlePatchUser))
	mux.HandleFunc("GET /api/users/{id}/export", a.admin(a.handleExportUser))
	mux.HandleFunc("POST /api/users/{id}/import", a.admin(a.handleImportUser))
	mux.HandleFunc("PUT /api/users/{id}/password", a.admin(a.handleResetPassword))
	mux.HandleFunc("PUT /api/settings", a.admin(a.handleSettings))
	mux.HandleFunc("GET /api/backups", a.admin(a.handleListBackups))
	mux.HandleFunc("POST /api/backups", a.admin(a.handleMakeBackup))
	mux.HandleFunc("PUT /api/backups", a.admin(a.handleBackupSettings))
	mux.HandleFunc("GET /api/backups/{name}", a.admin(a.handleDownloadBackup))
	mux.HandleFunc("DELETE /api/backups/{name}", a.admin(a.handleDeleteBackup))
}

// handleHealth answers 200 while the server runs, locked or not, so Docker
// and uptime monitors can tell it is alive. It reveals nothing else.
func (a *App) handleHealth(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Cache-Control", "no-store")
	writeJSON(w, http.StatusOK, map[string]any{"ok": true, "locked": !a.ready.Load()})
}

// healthcheck asks the local server for /healthz; 0 = healthy, 1 = not.
func healthcheck(addr string) int {
	host := addr
	if strings.HasPrefix(host, ":") {
		host = "127.0.0.1" + host
	}
	c := &http.Client{Timeout: 3 * time.Second}
	resp, err := c.Get("http://" + host + "/healthz")
	if err != nil {
		log.Printf("healthcheck: %v", err)
		return 1
	}
	resp.Body.Close()
	if resp.StatusCode != http.StatusOK {
		log.Printf("healthcheck: status %d", resp.StatusCode)
		return 1
	}
	return 0
}

func envOr(key, def string) string {
	if v := os.Getenv(key); v != "" {
		return v
	}
	return def
}

// defaultDataDir is /data in the Docker image (the mounted volume). Run as a
// plain program (Windows, macOS, Linux without Docker) it is a "data" folder
// next to where Crumbs is started.
func defaultDataDir() string {
	if st, err := os.Stat("/data"); err == nil && st.IsDir() {
		return "/data"
	}
	return "data"
}
