package main

import (
	"archive/zip"
	"context"
	"io"
	"log"
	"net/http"
	"os"
	"path/filepath"
	"regexp"
	"sort"
	"strconv"
	"strings"
	"sync"
	"time"
)

// Automatic backups: once a day, at 3:00 (the Pi's time zone) unless an admin
// picked another time, Crumbs writes
// data/backups/crumbs-YYYY-MM-DD-HHMMSS.zip with the database, thumbnails,
// favicons and profile photos, and keeps the newest 7 (or as many as the admin says).

const (
	backupTimeDefault = "03:00"
	backupKeepDefault = 7
	backupKeepMax     = 365
)

var (
	reBackupName = regexp.MustCompile(`^crumbs-\d{4}-\d{2}-\d{2}-\d{6}\.zip$`)
	reBackupTime = regexp.MustCompile(`^([01]\d|2[0-3]):[0-5]\d$`)
	backupMu     sync.Mutex
)

func (a *App) backupDir() string { return filepath.Join(a.dataDir, "backups") }

// backupTime is the time of day for the automatic backup, "HH:MM".
func (a *App) backupTime() string {
	var v string
	a.db.QueryRow(`SELECT value FROM settings WHERE key = 'backup_time'`).Scan(&v)
	if !reBackupTime.MatchString(v) {
		return backupTimeDefault
	}
	return v
}

// backupKeep is how many backups stay; older ones are deleted after a new one.
func (a *App) backupKeep() int {
	var v string
	a.db.QueryRow(`SELECT value FROM settings WHERE key = 'backup_keep'`).Scan(&v)
	if n, err := strconv.Atoi(v); err == nil && n >= 1 && n <= backupKeepMax {
		return n
	}
	return backupKeepDefault
}

// nextBackup is the first moment after now that the clock shows hhmm.
func nextBackup(hhmm string, now time.Time) time.Time {
	t, _ := time.Parse("15:04", hhmm)
	next := time.Date(now.Year(), now.Month(), now.Day(), t.Hour(), t.Minute(), 0, 0, now.Location())
	if !next.After(now) {
		next = time.Date(now.Year(), now.Month(), now.Day()+1, t.Hour(), t.Minute(), 0, 0, now.Location())
	}
	return next
}

// backupLoop waits for the backup time and makes a backup, forever.
func (a *App) backupLoop() {
	next := nextBackup(a.backupTime(), time.Now())
	for {
		// Looks at the clock every few minutes: a Pi has no clock of its own, so
		// the time can jump when it reaches the network.
		wait := min(time.Until(next), 5*time.Minute)
		select {
		case <-time.After(wait):
		case <-a.backupWake: // an admin picked another time
			next = nextBackup(a.backupTime(), time.Now())
			continue
		}
		now := time.Now()
		if late := now.Sub(next); late < -25*time.Hour || late > time.Hour {
			next = nextBackup(a.backupTime(), now) // the clock jumped
			continue
		} else if late < 0 {
			continue
		}
		next = nextBackup(a.backupTime(), now)
		if name, err := a.makeBackup(); err != nil {
			log.Printf("automatic backup failed: %v", err)
		} else {
			log.Printf("automatic backup written: %s", name)
		}
	}
}

func (a *App) makeBackup() (string, error) {
	backupMu.Lock()
	defer backupMu.Unlock()
	dir := a.backupDir()
	if err := os.MkdirAll(dir, 0o755); err != nil {
		return "", err
	}
	// A consistent copy of the live, encrypted database: hold the one
	// connection so nothing writes, flush the write-ahead log into the file,
	// then copy the file as it is. The copy stays encrypted with the same key.
	ctx := context.Background()
	conn, err := a.db.Conn(ctx)
	if err != nil {
		return "", err
	}
	defer conn.Close()
	if _, err := conn.ExecContext(ctx, `PRAGMA wal_checkpoint(TRUNCATE)`); err != nil {
		return "", err
	}

	name := "crumbs-" + time.Now().Format("2006-01-02-150405") + ".zip"
	partial := filepath.Join(dir, ".partial.zip")
	f, err := os.Create(partial)
	if err != nil {
		return "", err
	}
	zw := zip.NewWriter(f)
	err = addToZip(zw, a.dbPath(), "crumbs.db", zip.Deflate)
	if err == nil {
		// The salt rebuilds the key from the passphrase; restore needs both.
		err = addToZip(zw, a.saltPath(), "crumbs.db.salt", zip.Store)
	}
	conn.Close() // let Crumbs carry on while the pictures are zipped
	for _, sub := range []string{"img", "avatars"} {
		entries, _ := os.ReadDir(filepath.Join(a.dataDir, sub))
		for _, e := range entries {
			if err != nil {
				break
			}
			if e.Type().IsRegular() && !strings.HasPrefix(e.Name(), ".") {
				// Images are already compressed: store them as they are.
				err = addToZip(zw, filepath.Join(a.dataDir, sub, e.Name()), sub+"/"+e.Name(), zip.Store)
			}
		}
	}
	if cerr := zw.Close(); err == nil {
		err = cerr
	}
	if cerr := f.Close(); err == nil {
		err = cerr
	}
	if err == nil {
		err = os.Rename(partial, filepath.Join(dir, name))
	}
	if err != nil {
		os.Remove(partial)
		return "", err
	}
	a.pruneBackups()
	return name, nil
}

func addToZip(zw *zip.Writer, path, name string, method uint16) error {
	src, err := os.Open(path)
	if err != nil {
		return err
	}
	defer src.Close()
	st, err := src.Stat()
	if err != nil {
		return err
	}
	hdr, err := zip.FileInfoHeader(st)
	if err != nil {
		return err
	}
	hdr.Name = name
	hdr.Method = method
	dst, err := zw.CreateHeader(hdr)
	if err != nil {
		return err
	}
	_, err = io.Copy(dst, src)
	return err
}

type backupInfo struct {
	Name    string `json:"name"`
	Size    int64  `json:"size"`
	Created int64  `json:"created"`
}

func (a *App) listBackups() []backupInfo {
	out := []backupInfo{}
	entries, _ := os.ReadDir(a.backupDir())
	for _, e := range entries {
		if !reBackupName.MatchString(e.Name()) {
			continue
		}
		if st, err := e.Info(); err == nil {
			out = append(out, backupInfo{Name: e.Name(), Size: st.Size(), Created: st.ModTime().Unix()})
		}
	}
	sort.Slice(out, func(i, j int) bool { return out[i].Name > out[j].Name }) // newest first
	return out
}

func (a *App) pruneBackups() {
	keep := a.backupKeep()
	for i, b := range a.listBackups() {
		if i >= keep {
			os.Remove(filepath.Join(a.backupDir(), b.Name))
		}
	}
}

func (a *App) answerBackups(w http.ResponseWriter) {
	writeJSON(w, http.StatusOK, map[string]any{"backups": a.listBackups(), "keep": a.backupKeep(),
		"time": a.backupTime(), "now": time.Now().Format("15:04")})
}

// PUT /api/backups {"time":"HH:MM","keep":7}: when the automatic backup runs each
// day and how many stay. Only the fields that are sent change.
func (a *App) handleBackupSettings(w http.ResponseWriter, r *http.Request, who *Who) {
	var in struct {
		Time *string `json:"time"`
		Keep *int    `json:"keep"`
	}
	if err := readJSON(w, r, &in); err != nil {
		jsonErr(w, http.StatusBadRequest, "bad request")
		return
	}
	if in.Time != nil && !reBackupTime.MatchString(*in.Time) {
		jsonErr(w, http.StatusBadRequest, "pick a time between 00:00 and 23:59")
		return
	}
	if in.Keep != nil && (*in.Keep < 1 || *in.Keep > backupKeepMax) {
		jsonErr(w, http.StatusBadRequest, "keep 1 to 365 backups")
		return
	}
	const set = `INSERT INTO settings(key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value`
	if in.Time != nil && !a.mustExec(w, set, "backup_time", *in.Time) {
		return
	}
	if in.Keep != nil && !a.mustExec(w, set, "backup_keep", strconv.Itoa(*in.Keep)) {
		return
	}
	select {
	case a.backupWake <- struct{}{}:
	default: // it already has to look again
	}
	a.answerBackups(w)
}

func (a *App) handleListBackups(w http.ResponseWriter, r *http.Request, who *Who) {
	a.answerBackups(w)
}

func (a *App) handleMakeBackup(w http.ResponseWriter, r *http.Request, who *Who) {
	moreTime(w, time.Hour) // a big library takes a while to zip
	if _, err := a.makeBackup(); err != nil {
		jsonErr(w, http.StatusInternalServerError, "backup failed: "+err.Error())
		return
	}
	a.answerBackups(w)
}

// DELETE /api/backups/{name}: an admin removes one backup for good.
func (a *App) handleDeleteBackup(w http.ResponseWriter, r *http.Request, who *Who) {
	name := r.PathValue("name")
	if !reBackupName.MatchString(name) {
		http.NotFound(w, r)
		return
	}
	if err := os.Remove(filepath.Join(a.backupDir(), name)); err != nil {
		if os.IsNotExist(err) {
			http.NotFound(w, r)
			return
		}
		jsonErr(w, http.StatusInternalServerError, err.Error())
		return
	}
	a.answerBackups(w)
}

func (a *App) handleDownloadBackup(w http.ResponseWriter, r *http.Request, who *Who) {
	name := r.PathValue("name")
	if !reBackupName.MatchString(name) {
		http.NotFound(w, r)
		return
	}
	w.Header().Set("Content-Disposition", `attachment; filename="`+name+`"`)
	w.Header().Set("Content-Type", "application/zip")
	http.ServeFile(patient(w), r, filepath.Join(a.backupDir(), name))
}
