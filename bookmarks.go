package main

import (
	"database/sql"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"net/url"
	"os"
	"path/filepath"
	"strings"
	"time"
)

type Bookmark struct {
	ID          int64  `json:"id"`
	FolderID    *int64 `json:"folderId"`
	Name        string `json:"name"`
	URL         string `json:"url"`
	Description string `json:"description"`
	Thumb       string `json:"thumb"`
	Icon        string `json:"icon"`
	Created     int64  `json:"created"`
	Updated     int64  `json:"updated"`
	Deleted     int64  `json:"deleted,omitempty"` // when it went to the trash (0 = not in trash)
	Tags        []string `json:"tags"`
	ThumbManual bool     `json:"thumbManual"` // the user picked this thumbnail; "refresh all" leaves it alone
	Link        int      `json:"link"`        // link check: 0 = not checked, 1 = works, 2 = broken
	LinkError   string   `json:"linkError,omitempty"`
	LinkChecked int64    `json:"linkChecked,omitempty"`
	Pinned      bool     `json:"pinned"` // a favorite: kept at the top
	Copied      int64    `json:"copied,omitempty"` // when the page copy was saved (0 = none)
}

const bmCols = `id, folder_id, name, url, description, thumb_ver, icon_ver, created_at, updated_at, deleted_at,
	tags, thumb_manual, link_status, link_error, link_checked, pinned,
	COALESCE((SELECT c.saved_at FROM page_copies c WHERE c.bookmark_id = bookmarks.id), 0)`

type scanner interface{ Scan(dest ...any) error }

func scanBookmark(s scanner) (*Bookmark, error) {
	var b Bookmark
	var folder sql.NullInt64
	var tv, iv, manual, pinned int64
	var tags string
	if err := s.Scan(&b.ID, &folder, &b.Name, &b.URL, &b.Description, &tv, &iv, &b.Created, &b.Updated, &b.Deleted,
		&tags, &manual, &b.Link, &b.LinkError, &b.LinkChecked, &pinned, &b.Copied); err != nil {
		return nil, err
	}
	b.Tags = splitTags(tags)
	b.ThumbManual = manual == 1
	b.Pinned = pinned == 1
	if folder.Valid {
		f := folder.Int64
		b.FolderID = &f
	}
	if tv > 0 {
		b.Thumb = fmt.Sprintf("/img/%d/thumb?v=%d", b.ID, tv)
	}
	if iv > 0 {
		b.Icon = fmt.Sprintf("/img/%d/icon?v=%d", b.ID, iv)
	}
	return &b, nil
}

func (a *App) getBookmark(uid, id int64) (*Bookmark, error) {
	return scanBookmark(a.db.QueryRow(`SELECT `+bmCols+` FROM bookmarks WHERE id = ? AND user_id = ?`, id, uid))
}

type bookmarkIn struct {
	Name        string `json:"name"`
	URL         string `json:"url"`
	Description string `json:"description"`
	FolderID    *int64 `json:"folderId"`
	Tags        []string `json:"tags"`
}

// ---- tags ----
// Stored on the bookmark as ",tag one,tag two," so a tag can be found with LIKE.

func cleanTag(t string) string {
	t = strings.TrimPrefix(strings.TrimSpace(t), "#")
	t = strings.ReplaceAll(t, ",", " ")
	return strings.ToLower(clip(oneLine(t), 40))
}

func cleanTags(in []string) []string {
	out := []string{}
	seen := map[string]bool{}
	for _, t := range in {
		if t = cleanTag(t); t != "" && !seen[t] {
			seen[t] = true
			out = append(out, t)
			if len(out) == 20 {
				break
			}
		}
	}
	return out
}

func joinTags(t []string) string {
	if len(t) == 0 {
		return ""
	}
	return "," + strings.Join(t, ",") + ","
}

func splitTags(s string) []string {
	out := []string{}
	for _, t := range strings.Split(s, ",") {
		if t != "" {
			out = append(out, t)
		}
	}
	return out
}

func (a *App) cleanBookmark(uid int64, in *bookmarkIn) error {
	in.Tags = cleanTags(in.Tags)
	u, err := parseHTTPURL(in.URL)
	if err != nil {
		return err
	}
	in.URL = clip(u.String(), 4096)
	in.Name = clip(oneLine(in.Name), 300)
	if in.Name == "" {
		in.Name = strings.TrimPrefix(u.Hostname(), "www.")
	}
	in.Description = clip(strings.TrimSpace(in.Description), 2000)
	if in.FolderID != nil && !a.folderOwned(uid, *in.FolderID) {
		return errors.New("that folder does not exist")
	}
	return nil
}

func parseHTTPURL(raw string) (*url.URL, error) {
	raw = strings.TrimSpace(raw)
	if raw == "" {
		return nil, errors.New("a URL is required")
	}
	if !strings.Contains(raw, "://") {
		raw = "https://" + raw
	}
	u, err := url.Parse(raw)
	if err != nil || (u.Scheme != "http" && u.Scheme != "https") || u.Host == "" {
		return nil, errors.New("please enter a valid http(s) URL")
	}
	return u, nil
}

func oneLine(s string) string { return strings.Join(strings.Fields(s), " ") }

func clip(s string, n int) string {
	r := []rune(s)
	if len(r) > n {
		return string(r[:n])
	}
	return s
}

// ---- CRUD ----

func (a *App) handleListBookmarks(w http.ResponseWriter, r *http.Request, who *Who) {
	rows, err := a.db.Query(`SELECT `+bmCols+` FROM bookmarks WHERE user_id = ? ORDER BY created_at DESC, id DESC`, who.ID)
	if err != nil {
		jsonErr(w, http.StatusInternalServerError, err.Error())
		return
	}
	list, trash := []*Bookmark{}, []*Bookmark{}
	for rows.Next() {
		b, err := scanBookmark(rows)
		if err != nil {
			rows.Close()
			jsonErr(w, http.StatusInternalServerError, err.Error())
			return
		}
		if b.Deleted > 0 {
			trash = append(trash, b)
		} else {
			list = append(list, b)
		}
	}
	rows.Close()
	folders, err := a.listFolders(who.ID)
	if err != nil {
		jsonErr(w, http.StatusInternalServerError, err.Error())
		return
	}
	// Tags made with "Add tag" are listed even while no crumb has them.
	var saved, colorsJSON, smartJSON, prefsJSON string
	var limit, request, copiesOn int64
	var answer string
	a.db.QueryRow(`SELECT saved_tags, tag_colors, smart_folders, storage_limit, limit_request, limit_answer, prefs, page_copies FROM users WHERE id = ?`, who.ID).
		Scan(&saved, &colorsJSON, &smartJSON, &limit, &request, &answer, &prefsJSON, &copiesOn)
	var prefs json.RawMessage
	if json.Valid([]byte(prefsJSON)) {
		prefs = json.RawMessage(prefsJSON)
	}
	opts := a.userOptions(who.ID)
	// Admins see how many users are waiting for more space.
	var pending int64
	if who.IsAdmin {
		a.db.QueryRow(`SELECT COUNT(*) FROM users WHERE limit_request > 0`).Scan(&pending)
	}
	writeJSON(w, http.StatusOK, map[string]any{"bookmarks": list, "trash": trash, "folders": folders, "trashDays": opts.TrashDays, "options": opts,
		"tags": splitTags(saved), "tagColors": tagColorMap(colorsJSON), "smart": smartList(smartJSON),
		"storage": map[string]any{"used": a.storageUsed(who.ID), "limit": limit, "requested": request, "answer": answer,
			"reserve": a.perCrumbReserve(who.ID)},
		"limitRequests": pending, "prefs": prefs, "pageCopies": copiesOn == 1, "copySettings": a.copySettings(who.ID)})
}

func (a *App) handleCreateBookmark(w http.ResponseWriter, r *http.Request, who *Who) {
	var in bookmarkIn
	if err := readJSON(w, r, &in); err != nil {
		jsonErr(w, http.StatusBadRequest, "bad request")
		return
	}
	if err := a.cleanBookmark(who.ID, &in); err != nil {
		jsonErr(w, http.StatusBadRequest, err.Error())
		return
	}
	if err := a.duplicateOf(who.ID, in.URL, in.FolderID, 0); err != nil {
		jsonErr(w, http.StatusConflict, err.Error())
		return
	}
	// Room for the text and for the thumbnail and favicon that follow.
	if a.storageFull(w, who.ID, int64(len(in.Name)+len(in.URL)+len(in.Description))+a.perCrumbReserve(who.ID)) {
		return
	}
	now := time.Now().Unix()
	res, err := a.db.Exec(`INSERT INTO bookmarks(user_id, folder_id, name, url, description, tags, created_at, updated_at)
		VALUES (?, ?, ?, ?, ?, ?, ?, ?)`, who.ID, nullID(in.FolderID), in.Name, in.URL, in.Description, joinTags(in.Tags), now, now)
	if err != nil {
		jsonErr(w, http.StatusInternalServerError, err.Error())
		return
	}
	id, _ := res.LastInsertId()
	b, err := a.getBookmark(who.ID, id)
	if err != nil {
		jsonErr(w, http.StatusInternalServerError, err.Error())
		return
	}
	a.queueCopy(who.ID, id)
	writeJSON(w, http.StatusCreated, b)
}

func (a *App) handleUpdateBookmark(w http.ResponseWriter, r *http.Request, who *Who) {
	id, err := pathID(r)
	if err != nil {
		jsonErr(w, http.StatusNotFound, "no such bookmark")
		return
	}
	r.Body = http.MaxBytesReader(w, r.Body, 64<<10)
	body, err := io.ReadAll(r.Body)
	var in bookmarkIn
	var sent map[string]json.RawMessage
	if err != nil || json.Unmarshal(body, &in) != nil || json.Unmarshal(body, &sent) != nil {
		jsonErr(w, http.StatusBadRequest, "bad request")
		return
	}
	// Fields a client leaves out keep their saved value (e.g. an older
	// browser extension that doesn't know about tags must not wipe them).
	oldURL := ""
	if old, err := a.getBookmark(who.ID, id); err == nil {
		oldURL = old.URL
		if _, ok := sent["tags"]; !ok {
			in.Tags = old.Tags
		}
		if _, ok := sent["folderId"]; !ok {
			in.FolderID = old.FolderID
		}
		if _, ok := sent["description"]; !ok {
			in.Description = old.Description
		}
	}
	if err := a.cleanBookmark(who.ID, &in); err != nil {
		jsonErr(w, http.StatusBadRequest, err.Error())
		return
	}
	if err := a.duplicateOf(who.ID, in.URL, in.FolderID, id); err != nil {
		jsonErr(w, http.StatusConflict, err.Error())
		return
	}
	res, err := a.db.Exec(`UPDATE bookmarks SET folder_id = ?, name = ?, description = ?, tags = ?, updated_at = ?,
			link_status = CASE WHEN url = ? THEN link_status ELSE 0 END, url = ?
		WHERE id = ? AND user_id = ?`, nullID(in.FolderID), in.Name, in.Description, joinTags(in.Tags), time.Now().Unix(), in.URL, in.URL, id, who.ID)
	if err != nil {
		jsonErr(w, http.StatusInternalServerError, err.Error())
		return
	}
	if n, _ := res.RowsAffected(); n == 0 {
		jsonErr(w, http.StatusNotFound, "no such bookmark")
		return
	}
	if in.URL != oldURL {
		a.queueCopy(who.ID, id) // a new link gets a new copy
	}
	b, err := a.getBookmark(who.ID, id)
	if err != nil {
		jsonErr(w, http.StatusInternalServerError, err.Error())
		return
	}
	writeJSON(w, http.StatusOK, b)
}

// handleSavePrefs stores the user's look settings so every device signed in
// to the account gets them. The browser decides what is in it.
func (a *App) handleSavePrefs(w http.ResponseWriter, r *http.Request, who *Who) {
	if who.Guest {
		jsonErr(w, http.StatusForbidden, "sign in to keep settings in your account")
		return
	}
	r.Body = http.MaxBytesReader(w, r.Body, 32<<10)
	body, err := io.ReadAll(r.Body)
	var obj map[string]json.RawMessage
	if err != nil || json.Unmarshal(body, &obj) != nil {
		jsonErr(w, http.StatusBadRequest, "settings must be a JSON object under 32 KB")
		return
	}
	if _, err := a.db.Exec(`UPDATE users SET prefs = ? WHERE id = ?`, string(body), who.ID); err != nil {
		jsonErr(w, http.StatusInternalServerError, err.Error())
		return
	}
	writeJSON(w, http.StatusOK, map[string]bool{"ok": true})
}

// handleDeleteBookmark moves a bookmark to the trash. With ?forever=1, or
// when it is already in the trash, it is deleted for good.
func (a *App) handleDeleteBookmark(w http.ResponseWriter, r *http.Request, who *Who) {
	id, err := pathID(r)
	var deleted int64
	if err == nil {
		err = a.db.QueryRow(`SELECT deleted_at FROM bookmarks WHERE id = ? AND user_id = ?`, id, who.ID).Scan(&deleted)
	}
	if err != nil {
		jsonErr(w, http.StatusNotFound, "no such bookmark")
		return
	}
	if deleted == 0 && r.URL.Query().Get("forever") != "1" {
		if _, err := a.db.Exec(`UPDATE bookmarks SET deleted_at = ? WHERE id = ? AND user_id = ?`, time.Now().Unix(), id, who.ID); err != nil {
			jsonErr(w, http.StatusInternalServerError, err.Error())
			return
		}
		writeJSON(w, http.StatusOK, map[string]bool{"trashed": true})
		return
	}
	if _, err := a.db.Exec(`DELETE FROM bookmarks WHERE id = ? AND user_id = ?`, id, who.ID); err != nil {
		jsonErr(w, http.StatusInternalServerError, err.Error())
		return
	}
	a.removeImages(id)
	writeJSON(w, http.StatusOK, map[string]bool{"ok": true})
}

func (a *App) handleRestoreBookmark(w http.ResponseWriter, r *http.Request, who *Who) {
	id, err := pathID(r)
	if err != nil {
		jsonErr(w, http.StatusNotFound, "no such bookmark")
		return
	}
	if b, err := a.getBookmark(who.ID, id); err == nil && b.Deleted > 0 {
		if err := a.duplicateOf(who.ID, b.URL, b.FolderID, id); err != nil {
			jsonErr(w, http.StatusConflict, err.Error())
			return
		}
	}
	res, err := a.db.Exec(`UPDATE bookmarks SET deleted_at = 0 WHERE id = ? AND user_id = ?`, id, who.ID)
	if err != nil {
		jsonErr(w, http.StatusInternalServerError, err.Error())
		return
	}
	if n, _ := res.RowsAffected(); n == 0 {
		jsonErr(w, http.StatusNotFound, "no such bookmark")
		return
	}
	writeJSON(w, http.StatusOK, map[string]bool{"ok": true})
}

// purgeTrash deletes the whole trash of one user (uid > 0) or, with uid 0, what
// has been in anyone's trash for longer than that user wants to keep it.
func (a *App) purgeTrash(uid, now int64) int {
	q := `SELECT id FROM bookmarks WHERE deleted_at > 0 AND user_id = ?`
	args := []any{uid}
	if uid == 0 {
		q = `SELECT b.id FROM bookmarks b JOIN users u ON u.id = b.user_id
			WHERE b.deleted_at > 0 AND u.trash_days > 0 AND b.deleted_at < ? - u.trash_days * 86400`
		args = []any{now}
	}
	var ids []int64
	rows, err := a.db.Query(q, args...)
	if err != nil {
		return 0
	}
	for rows.Next() {
		var id int64
		if rows.Scan(&id) == nil {
			ids = append(ids, id)
		}
	}
	rows.Close()
	n := 0
	for _, id := range ids {
		// A row that could not be deleted keeps its pictures.
		if _, err := a.db.Exec(`DELETE FROM bookmarks WHERE id = ?`, id); err != nil {
			continue
		}
		a.removeImages(id)
		n++
	}
	return n
}

func (a *App) handleEmptyTrash(w http.ResponseWriter, r *http.Request, who *Who) {
	n := a.purgeTrash(who.ID, time.Now().Unix())
	writeJSON(w, http.StatusOK, map[string]int{"deleted": n})
}

// ---- images (thumbnails and favicons, stored on the Pi) ----
//
// The browser downloads, crops and compresses the images, then uploads the
// finished JPEG/PNG here. The Pi only stores and serves the bytes.

func imgCol(kind string) string {
	switch kind {
	case "thumb":
		return "thumb_ver"
	case "icon":
		return "icon_ver"
	}
	return ""
}

func (a *App) imgPath(id int64, kind string) string {
	return filepath.Join(a.imgDir, fmt.Sprintf("%d_%s", id, kind))
}

func (a *App) removeImages(ids ...int64) {
	for _, id := range ids {
		os.Remove(a.imgPath(id, "thumb"))
		os.Remove(a.imgPath(id, "icon"))
	}
}

// readImageUpload reads a request body and accepts only JPEG, PNG or WebP.
func readImageUpload(w http.ResponseWriter, r *http.Request, max int64) ([]byte, int, error) {
	r.Body = http.MaxBytesReader(w, r.Body, max)
	data, err := io.ReadAll(r.Body)
	if err != nil {
		return nil, http.StatusRequestEntityTooLarge, fmt.Errorf("image is too large (max %d MB)", max>>20)
	}
	switch http.DetectContentType(data) {
	case "image/jpeg", "image/png", "image/webp":
		return data, 0, nil
	}
	return nil, http.StatusUnsupportedMediaType, errors.New("only JPEG, PNG or WebP images")
}

// writeFileAtomic writes to a temp file next to dst and renames it into place.
func writeFileAtomic(dst string, data []byte) error {
	tmp, err := os.CreateTemp(filepath.Dir(dst), ".upload-*")
	if err != nil {
		return err
	}
	_, werr := tmp.Write(data)
	cerr := tmp.Close()
	if werr != nil || cerr != nil {
		os.Remove(tmp.Name())
		return errors.New("could not save image")
	}
	if err := os.Rename(tmp.Name(), dst); err != nil {
		os.Remove(tmp.Name())
		return err
	}
	return nil
}

// serveImageFile serves a stored image. URLs carry a version (?v=...), so
// the browser may cache them forever.
func serveImageFile(w http.ResponseWriter, r *http.Request, path string) {
	f, err := os.Open(path)
	if err != nil {
		http.NotFound(w, r)
		return
	}
	defer f.Close()
	head := make([]byte, 512)
	n, _ := io.ReadFull(f, head)
	if _, err := f.Seek(0, io.SeekStart); err != nil {
		http.Error(w, "read error", http.StatusInternalServerError)
		return
	}
	st, err := f.Stat()
	if err != nil {
		http.Error(w, "read error", http.StatusInternalServerError)
		return
	}
	w.Header().Set("Content-Type", http.DetectContentType(head[:n]))
	w.Header().Set("Cache-Control", "private, max-age=31536000, immutable")
	http.ServeContent(w, r, "", st.ModTime(), f)
}

func (a *App) handlePutImage(w http.ResponseWriter, r *http.Request, who *Who) {
	id, err := pathID(r)
	kind := r.PathValue("kind")
	col := imgCol(kind)
	if err != nil || col == "" {
		jsonErr(w, http.StatusNotFound, "not found")
		return
	}
	if _, err := a.getBookmark(who.ID, id); err != nil {
		jsonErr(w, http.StatusNotFound, "no such bookmark")
		return
	}
	data, code, err := readImageUpload(w, r, 3<<20)
	if err != nil {
		jsonErr(w, code, err.Error())
		return
	}
	sizeCol := kind + "_size"
	var oldSize int64
	a.db.QueryRow(`SELECT `+sizeCol+` FROM bookmarks WHERE id = ?`, id).Scan(&oldSize)
	if a.storageFull(w, who.ID, int64(len(data))-oldSize) {
		return
	}
	if err := writeFileAtomic(a.imgPath(id, kind), data); err != nil {
		jsonErr(w, http.StatusInternalServerError, err.Error())
		return
	}
	manual := boolInt(kind == "thumb" && r.URL.Query().Get("manual") == "1")
	// ?manual=1: the user uploaded or pasted this thumbnail, so "Refresh all previews" keeps it.
	if !a.mustExec(w, `UPDATE bookmarks SET `+col+` = ?, `+sizeCol+` = ?, thumb_manual = CASE WHEN ? = 'thumb' THEN ? ELSE thumb_manual END
		WHERE id = ? AND user_id = ?`, time.Now().UnixMilli(), len(data), kind, manual, id, who.ID) {
		return
	}
	b, err := a.getBookmark(who.ID, id)
	if err != nil {
		jsonErr(w, http.StatusInternalServerError, err.Error())
		return
	}
	writeJSON(w, http.StatusOK, b)
}

func (a *App) handleDeleteImage(w http.ResponseWriter, r *http.Request, who *Who) {
	id, err := pathID(r)
	kind := r.PathValue("kind")
	col := imgCol(kind)
	if err != nil || col == "" {
		jsonErr(w, http.StatusNotFound, "not found")
		return
	}
	res, err := a.db.Exec(`UPDATE bookmarks SET `+col+` = 0, `+kind+`_size = 0, thumb_manual = CASE WHEN ? = 'thumb' THEN 0 ELSE thumb_manual END WHERE id = ? AND user_id = ?`, kind, id, who.ID)
	if err != nil {
		jsonErr(w, http.StatusInternalServerError, err.Error())
		return
	}
	if n, _ := res.RowsAffected(); n == 0 {
		jsonErr(w, http.StatusNotFound, "no such bookmark")
		return
	}
	os.Remove(a.imgPath(id, kind))
	b, _ := a.getBookmark(who.ID, id)
	writeJSON(w, http.StatusOK, b)
}

func (a *App) handleGetImage(w http.ResponseWriter, r *http.Request, who *Who) {
	id, err := pathID(r)
	kind := r.PathValue("kind")
	if err != nil || imgCol(kind) == "" {
		http.NotFound(w, r)
		return
	}
	b, err := a.getBookmark(who.ID, id)
	if err != nil || (kind == "thumb" && b.Thumb == "") || (kind == "icon" && b.Icon == "") {
		http.NotFound(w, r)
		return
	}
	serveImageFile(w, r, a.imgPath(id, kind))
}
