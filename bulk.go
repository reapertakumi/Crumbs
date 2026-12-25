package main

import (
	"database/sql"
	"encoding/json"
	"net/http"
	"os"
	"strconv"
	"strings"
	"time"
)

// Actions on many bookmarks at once (multi-select, drag & drop) and on tags.

type bulkRow struct {
	id      int64
	url     string
	folder  *int64
	tags    []string
	deleted int64
}

func (a *App) ownedRows(uid int64, ids []int64) map[int64]*bulkRow {
	want := map[int64]bool{}
	for _, id := range ids {
		want[id] = true
	}
	out := map[int64]*bulkRow{}
	rows, err := a.db.Query(`SELECT id, url, folder_id, tags, deleted_at FROM bookmarks WHERE user_id = ?`, uid)
	if err != nil {
		return out
	}
	for rows.Next() {
		var b bulkRow
		var f sql.NullInt64
		var tags string
		if rows.Scan(&b.id, &b.url, &f, &tags, &b.deleted) != nil || !want[b.id] {
			continue
		}
		if f.Valid {
			v := f.Int64
			b.folder = &v
		}
		b.tags = splitTags(tags)
		out[b.id] = &b
	}
	rows.Close()
	return out
}

// handleBulk: {"ids":[...], "action":"move|trash|restore|delete|addTag|removeTag|pin|unpin|describe", "folderId":n|null, "tag":"x"}
func (a *App) handleBulk(w http.ResponseWriter, r *http.Request, who *Who) {
	var in struct {
		IDs      []int64 `json:"ids"`
		Action   string  `json:"action"`
		FolderID *int64  `json:"folderId"`
		Tag      string  `json:"tag"`
		// describe: one new description for all, or one per crumb (for undo)
		Description  string            `json:"description"`
		Descriptions map[string]string `json:"descriptions"`
	}
	r.Body = http.MaxBytesReader(w, r.Body, 2<<20)
	if err := json.NewDecoder(r.Body).Decode(&in); err != nil || len(in.IDs) == 0 || len(in.IDs) > 50000 {
		jsonErr(w, http.StatusBadRequest, "bad request")
		return
	}
	rows := a.ownedRows(who.ID, in.IDs)
	tag := cleanTag(in.Tag)
	switch in.Action {
	case "move", "copy":
		if in.FolderID != nil && !a.folderOwned(who.ID, *in.FolderID) {
			jsonErr(w, http.StatusBadRequest, "that folder does not exist")
			return
		}
	case "addTag", "removeTag":
		if tag == "" {
			jsonErr(w, http.StatusBadRequest, "give the tag a name")
			return
		}
	case "trash", "restore", "delete", "pin", "unpin", "describe":
	default:
		jsonErr(w, http.StatusBadRequest, "unknown action")
		return
	}

	// Moving into a folder must respect "Not across folders" duplicates, and
	// restoring from the trash must respect both rules.
	mode := a.userDedupe(who.ID)
	taken := map[string]bool{}
	if in.Action == "move" && mode == "folder" || in.Action == "restore" && mode != "" {
		for _, d := range a.activeBookmarks(who.ID) {
			if rows[d.id] == nil || in.Action == "restore" {
				taken[dupKey(mode, d.url, d.folder)] = true
			}
		}
	}

	// Copies take space like new crumbs: text plus their own copy of each picture.
	if in.Action == "copy" {
		var extra int64
		for id := range rows {
			var n int64
			a.db.QueryRow(`SELECT LENGTH(name) + LENGTH(url) + LENGTH(description) + thumb_size + icon_size FROM bookmarks WHERE id = ?`, id).Scan(&n)
			extra += n
		}
		if a.storageFull(w, who.ID, extra) {
			return
		}
	}

	now := time.Now().Unix()
	changed, skipped := 0, 0
	var gone []int64
	var copied [][2]int64 // old id, new id
	tx, err := a.db.Begin()
	if err != nil {
		jsonErr(w, http.StatusInternalServerError, err.Error())
		return
	}
	defer tx.Rollback()
	for _, id := range in.IDs {
		b := rows[id]
		if b == nil {
			skipped++
			continue
		}
		var err error
		switch in.Action {
		case "move":
			if mode == "folder" {
				k := dupKey(mode, b.url, in.FolderID)
				if taken[k] {
					skipped++
					continue
				}
				taken[k] = true
			}
			_, err = tx.Exec(`UPDATE bookmarks SET folder_id = ?, updated_at = ? WHERE id = ?`, nullID(in.FolderID), now, id)
		case "copy":
			// A second crumb with the same link, name, note, tags and pictures.
			var res sql.Result
			res, err = tx.Exec(`INSERT INTO bookmarks(user_id, folder_id, name, url, description, tags, thumb_ver, icon_ver,
					thumb_size, icon_size, thumb_manual, pinned, created_at, updated_at)
				SELECT user_id, ?, name, url, description, tags, thumb_ver, icon_ver, thumb_size, icon_size, thumb_manual, pinned, ?, ?
				FROM bookmarks WHERE id = ?`, nullID(in.FolderID), now, now, id)
			if err == nil {
				nid, _ := res.LastInsertId()
				copied = append(copied, [2]int64{id, nid})
			}
		case "trash":
			_, err = tx.Exec(`UPDATE bookmarks SET deleted_at = ? WHERE id = ? AND deleted_at = 0`, now, id)
		case "restore":
			if mode != "" && b.deleted > 0 {
				k := dupKey(mode, b.url, b.folder)
				if taken[k] {
					skipped++
					continue
				}
				taken[k] = true
			}
			_, err = tx.Exec(`UPDATE bookmarks SET deleted_at = 0 WHERE id = ?`, id)
		case "pin", "unpin":
			_, err = tx.Exec(`UPDATE bookmarks SET pinned = ? WHERE id = ?`, map[bool]int{true: 1}[in.Action == "pin"], id)
		case "delete":
			_, err = tx.Exec(`DELETE FROM bookmarks WHERE id = ?`, id)
			gone = append(gone, id)
		case "describe":
			d := in.Description
			if in.Descriptions != nil {
				v, ok := in.Descriptions[strconv.FormatInt(id, 10)]
				if !ok {
					skipped++
					continue
				}
				d = v
			}
			_, err = tx.Exec(`UPDATE bookmarks SET description = ?, updated_at = ? WHERE id = ?`, clip(strings.TrimSpace(d), 2000), now, id)
		case "addTag", "removeTag":
			var next []string
			if in.Action == "addTag" {
				next = cleanTags(append(append([]string{}, b.tags...), tag))
			} else {
				for _, t := range b.tags {
					if t != tag {
						next = append(next, t)
					}
				}
			}
			_, err = tx.Exec(`UPDATE bookmarks SET tags = ? WHERE id = ?`, joinTags(next), id)
		}
		if err != nil {
			jsonErr(w, http.StatusInternalServerError, err.Error())
			return
		}
		changed++
	}
	if err := tx.Commit(); err != nil {
		jsonErr(w, http.StatusInternalServerError, err.Error())
		return
	}
	a.removeImages(gone...)
	ids := []int64{}
	for _, c := range copied {
		for _, kind := range []string{"thumb", "icon"} {
			if data, err := os.ReadFile(a.imgPath(c[0], kind)); err == nil {
				os.WriteFile(a.imgPath(c[1], kind), data, 0o600)
			}
		}
		ids = append(ids, c[1])
	}
	writeJSON(w, http.StatusOK, map[string]any{"changed": changed, "skipped": skipped, "ids": ids})
}

// SmartFolder is a saved search shown in the sidebar.
type SmartFolder struct {
	ID    int64  `json:"id"`
	Name  string `json:"name"`
	Query string `json:"query"`
	Color string `json:"color"`
}

func smartList(s string) []SmartFolder {
	list := []SmartFolder{}
	if s != "" {
		json.Unmarshal([]byte(s), &list)
	}
	return list
}

// handleSmartFolders replaces the user's whole list of smart folders.
func (a *App) handleSmartFolders(w http.ResponseWriter, r *http.Request, who *Who) {
	var in struct {
		Folders []SmartFolder `json:"folders"`
	}
	if err := readJSON(w, r, &in); err != nil {
		jsonErr(w, http.StatusBadRequest, "bad request")
		return
	}
	if len(in.Folders) > 200 {
		jsonErr(w, http.StatusBadRequest, "too many smart folders")
		return
	}
	out := []SmartFolder{}
	for _, f := range in.Folders {
		f.Name = clip(oneLine(strings.TrimSpace(f.Name)), 100)
		f.Query = clip(oneLine(strings.TrimSpace(f.Query)), 300)
		if f.Name == "" || f.Query == "" || f.ID <= 0 || !okColor(f.Color) {
			jsonErr(w, http.StatusBadRequest, "every smart folder needs a name and a search")
			return
		}
		out = append(out, f)
	}
	data, _ := json.Marshal(out)
	if _, err := a.db.Exec(`UPDATE users SET smart_folders = ? WHERE id = ?`, string(data), who.ID); err != nil {
		jsonErr(w, http.StatusInternalServerError, err.Error())
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"folders": out})
}

// tagColorMap reads a user's tag colors ({"tag":"#rrggbb"}); bad data gives an empty map.
func tagColorMap(s string) map[string]string {
	m := map[string]string{}
	if s != "" {
		json.Unmarshal([]byte(s), &m)
	}
	return m
}

// okColor accepts "" (no color) or "#rrggbb".
func okColor(c string) bool {
	if c == "" {
		return true
	}
	if len(c) != 7 || c[0] != '#' {
		return false
	}
	for _, ch := range c[1:] {
		if !strings.ContainsRune("0123456789abcdefABCDEF", ch) {
			return false
		}
	}
	return true
}

func (a *App) saveTagColors(w http.ResponseWriter, userID int64, m map[string]string) bool {
	b, _ := json.Marshal(m)
	return a.mustExec(w, `UPDATE users SET tag_colors = ? WHERE id = ?`, string(b), userID)
}

// handleTagEdit makes a new, empty tag ({"add"}, optional "color"), sets a
// tag's color ({"tag","color"}), renames a tag ({"from","to"}) or removes it
// everywhere ({"from"} with an empty "to").
func (a *App) handleTagEdit(w http.ResponseWriter, r *http.Request, who *Who) {
	var in struct {
		Add   string  `json:"add"`
		Tag   string  `json:"tag"`
		Color *string `json:"color"`
		From  string  `json:"from"`
		To    string  `json:"to"`
	}
	if err := readJSON(w, r, &in); err != nil {
		jsonErr(w, http.StatusBadRequest, "bad request")
		return
	}
	if in.Color != nil && !okColor(*in.Color) {
		jsonErr(w, http.StatusBadRequest, "bad color")
		return
	}
	var saved, colorsJSON string
	a.db.QueryRow(`SELECT saved_tags, tag_colors FROM users WHERE id = ?`, who.ID).Scan(&saved, &colorsJSON)
	savedTags := splitTags(saved)
	colors := tagColorMap(colorsJSON)
	// setColor returns false when it has already answered with an error.
	setColor := func(tag string) bool {
		if in.Color == nil || tag == "" {
			return true
		}
		if *in.Color == "" {
			delete(colors, tag)
		} else {
			if _, ok := colors[tag]; !ok && len(colors) >= 1000 {
				return true // a sane cap: nobody colors more than 1000 tags
			}
			colors[tag] = strings.ToLower(*in.Color)
		}
		return a.saveTagColors(w, who.ID, colors)
	}
	if in.Add == "" && in.From == "" && in.Tag != "" {
		tag := cleanTag(in.Tag)
		if !setColor(tag) {
			return
		}
		writeJSON(w, http.StatusOK, map[string]string{"tag": tag})
		return
	}
	if in.Add != "" {
		add := cleanTag(in.Add)
		if add == "" {
			jsonErr(w, http.StatusBadRequest, "type a tag name")
			return
		}
		if len(savedTags) >= 500 {
			jsonErr(w, http.StatusBadRequest, "too many tags")
			return
		}
		next := append(savedTags, add)
		if _, err := a.db.Exec(`UPDATE users SET saved_tags = ? WHERE id = ?`, joinSavedTags(next), who.ID); err != nil {
			jsonErr(w, http.StatusInternalServerError, err.Error())
			return
		}
		if !setColor(add) {
			return
		}
		writeJSON(w, http.StatusOK, map[string]string{"tag": add})
		return
	}
	from, to := cleanTag(in.From), cleanTag(in.To)
	if from == "" {
		jsonErr(w, http.StatusBadRequest, "which tag?")
		return
	}
	type row struct {
		id   int64
		tags []string
	}
	var list []row
	q, err := a.db.Query(`SELECT id, tags FROM bookmarks WHERE user_id = ? AND tags LIKE ?`, who.ID, "%,"+from+",%")
	if err != nil {
		jsonErr(w, http.StatusInternalServerError, err.Error())
		return
	}
	for q.Next() {
		var rw row
		var t string
		if q.Scan(&rw.id, &t) == nil {
			rw.tags = splitTags(t)
			list = append(list, rw)
		}
	}
	q.Close()
	// One transaction: a tag is renamed everywhere, or nowhere.
	tx, err := a.db.Begin()
	if err != nil {
		jsonErr(w, http.StatusInternalServerError, err.Error())
		return
	}
	defer tx.Rollback()
	for _, rw := range list {
		var next []string
		for _, t := range rw.tags {
			switch {
			case t != from:
				next = append(next, t)
			case to != "":
				next = append(next, to)
			}
		}
		if _, err := tx.Exec(`UPDATE bookmarks SET tags = ? WHERE id = ?`, joinTags(cleanTags(next)), rw.id); err != nil {
			jsonErr(w, http.StatusInternalServerError, err.Error())
			return
		}
	}
	// The saved (possibly empty) tags follow the rename or removal too.
	var keep []string
	for _, t := range savedTags {
		switch {
		case t != from:
			keep = append(keep, t)
		case to != "":
			keep = append(keep, to)
		}
	}
	// So does its color.
	if c, ok := colors[from]; ok {
		delete(colors, from)
		if to != "" {
			colors[to] = c
		}
	}
	b, _ := json.Marshal(colors)
	if _, err := tx.Exec(`UPDATE users SET saved_tags = ?, tag_colors = ? WHERE id = ?`, joinSavedTags(keep), string(b), who.ID); err != nil {
		jsonErr(w, http.StatusInternalServerError, err.Error())
		return
	}
	if err := tx.Commit(); err != nil {
		jsonErr(w, http.StatusInternalServerError, err.Error())
		return
	}
	writeJSON(w, http.StatusOK, map[string]int{"changed": len(list)})
}

// joinSavedTags stores a user's own tag list: cleaned and without doubles,
// but not cut at 20 like the tags on one crumb.
func joinSavedTags(in []string) string {
	out := []string{}
	seen := map[string]bool{}
	for _, t := range in {
		if t = cleanTag(t); t != "" && !seen[t] {
			seen[t] = true
			out = append(out, t)
		}
	}
	return joinTags(out)
}


// handleWipe deletes every bookmark (trash included), every folder and with
// them every tag of the signed-in user, for good. The account stays.
func (a *App) handleWipe(w http.ResponseWriter, r *http.Request, who *Who) {
	if who.Guest {
		jsonErr(w, http.StatusForbidden, "sign in to delete everything")
		return
	}
	var ids []int64
	rows, err := a.db.Query(`SELECT id FROM bookmarks WHERE user_id = ?`, who.ID)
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
	tx, err := a.db.Begin()
	if err != nil {
		jsonErr(w, http.StatusInternalServerError, err.Error())
		return
	}
	defer tx.Rollback()
	var folders int64
	if _, err := tx.Exec(`DELETE FROM bookmarks WHERE user_id = ?`, who.ID); err != nil {
		jsonErr(w, http.StatusInternalServerError, err.Error())
		return
	}
	if _, err := tx.Exec(`UPDATE users SET saved_tags = '', tag_colors = '', smart_folders = '' WHERE id = ?`, who.ID); err != nil {
		jsonErr(w, http.StatusInternalServerError, err.Error())
		return
	}
	res, err := tx.Exec(`DELETE FROM folders WHERE user_id = ?`, who.ID)
	if err != nil {
		jsonErr(w, http.StatusInternalServerError, err.Error())
		return
	}
	folders, _ = res.RowsAffected()
	if err := tx.Commit(); err != nil {
		jsonErr(w, http.StatusInternalServerError, err.Error())
		return
	}
	a.removeImages(ids...)
	writeJSON(w, http.StatusOK, map[string]int64{"bookmarks": int64(len(ids)), "folders": folders})
}
