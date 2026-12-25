package main

import (
	"bufio"
	"database/sql"
	"encoding/json"
	"fmt"
	"net/http"
	"strings"
	"time"
)

// Import and export. The browser converts between file formats (browser
// HTML, JSON, CSV, Markdown, plain text); the Pi speaks one simple JSON shape.

type exportBookmark struct {
	Name        string `json:"name"`
	URL         string `json:"url"`
	Description string `json:"description"`
	FolderID    *int64 `json:"folderId"`
	Created     int64  `json:"created"`
	Updated     int64  `json:"updated"`
	Tags        []string `json:"tags"`
	Pinned      bool     `json:"pinned,omitempty"`
	Copy        *pageCopy `json:"copy,omitempty"`

	id     int64
	copied bool
}

// pageCopy is the saved text of a page inside an export.
type pageCopy struct {
	Title   string `json:"title"`
	Text    string `json:"text"`
	SavedAt int64  `json:"savedAt"`
}

// exportFor writes the export piece by piece: with every saved page text in it
// (?copies=1), it can be far bigger than the memory Crumbs may use.
func (a *App) exportFor(w http.ResponseWriter, r *http.Request, uid int64) {
	u := a.getUser(uid)
	if u == nil {
		jsonErr(w, http.StatusNotFound, "no such user")
		return
	}
	rows, err := a.db.Query(`SELECT id, name, url, description, folder_id, created_at, updated_at, tags, pinned,
		EXISTS (SELECT 1 FROM page_copies c WHERE c.bookmark_id = bookmarks.id)
		FROM bookmarks WHERE user_id = ? AND deleted_at = 0 ORDER BY created_at, id`, uid)
	if err != nil {
		jsonErr(w, http.StatusInternalServerError, err.Error())
		return
	}
	list := []exportBookmark{}
	for rows.Next() {
		var b exportBookmark
		var f *int64
		var tags string
		if err := rows.Scan(&b.id, &b.Name, &b.URL, &b.Description, &f, &b.Created, &b.Updated, &tags, &b.Pinned, &b.copied); err != nil {
			rows.Close()
			jsonErr(w, http.StatusInternalServerError, err.Error())
			return
		}
		b.FolderID = f
		b.Tags = splitTags(tags)
		list = append(list, b)
	}
	rows.Close()
	folders, err := a.listFolders(uid)
	if err != nil {
		jsonErr(w, http.StatusInternalServerError, err.Error())
		return
	}
	var saved, colors, smart string
	a.db.QueryRow(`SELECT saved_tags, tag_colors, smart_folders FROM users WHERE id = ?`, uid).Scan(&saved, &colors, &smart)
	head, err := json.Marshal(map[string]any{
		"app": "crumbs", "version": 3, "exported": time.Now().Unix(), "user": u.Username, "folders": folders,
		"tags": splitTags(saved), "tagColors": tagColorMap(colors), "smart": smartList(smart),
	})
	if err != nil {
		jsonErr(w, http.StatusInternalServerError, err.Error())
		return
	}
	withCopies := r.URL.Query().Get("copies") == "1"
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	w.Header().Set("Cache-Control", "no-store")
	out := bufio.NewWriterSize(patient(w), 64<<10)
	out.Write(head[:len(head)-1]) // the bookmarks go in before the closing }
	out.WriteString(`,"bookmarks":[`)
	enc := json.NewEncoder(out)
	for i, b := range list {
		if i > 0 {
			out.WriteByte(',')
		}
		if withCopies && b.copied {
			var c pageCopy
			if a.db.QueryRow(`SELECT title, body, saved_at FROM page_copies WHERE bookmark_id = ?`, b.id).Scan(&c.Title, &c.Text, &c.SavedAt) == nil {
				b.Copy = &c
			}
		}
		if enc.Encode(b) != nil {
			return // the visitor is gone
		}
	}
	out.WriteString("]}")
	out.Flush()
}

type importItem struct {
	Name        string   `json:"name"`
	URL         string   `json:"url"`
	Description string   `json:"description"`
	Path        []string `json:"path"` // folder names from the top, e.g. ["Work", "Projects"]
	FolderID    *int64   `json:"folderId"` // an existing folder; wins over Path (used by "save a copy in…")
	Created     int64    `json:"created"`
	Tags        []string `json:"tags"`
	Updated     int64     `json:"updated"`
	Pinned      bool      `json:"pinned"`
	Copy        *pageCopy `json:"copy"`
}

// importFolder is a folder of a Crumbs export: where it goes and how it looks.
type importFolder struct {
	Path  []string `json:"path"`
	Color string   `json:"color"`
	Icon  string   `json:"icon"`
}

type importReq struct {
	Items          []importItem `json:"items"`
	SkipDuplicates bool         `json:"skipDuplicates"`
	// AllowDuplicates: the user reviewed these and wants them saved even if
	// the link is already there (the "save a copy" choice).
	AllowDuplicates bool `json:"allowDuplicates"`
	// The rest of a Crumbs export. What the account already has stays as it is.
	Folders   []importFolder    `json:"folders"`
	SavedTags []string          `json:"savedTags"`
	TagColors map[string]string `json:"tagColors"`
	Smart     []SmartFolder     `json:"smart"`
	// The browser sends a big import in pieces. The first one says how much is
	// still to come, so it's refused before anything is saved if it won't fit.
	MoreItems int64 `json:"moreItems"`
	MoreBytes int64 `json:"moreBytes"`
}

// skippedItem tells the browser why an item was not imported, so the user
// can review it ("Show" next to "skipped 6").
type skippedItem struct {
	Index          int    `json:"index"`  // position in the request's items
	Reason         string `json:"reason"` // "invalid" or "duplicate"
	Message        string `json:"message,omitempty"`
	ExistingName   string `json:"existingName,omitempty"`
	ExistingFolder string `json:"existingFolder,omitempty"` // "" = Uncategorized
	InImport       bool   `json:"inImport,omitempty"`       // the other copy is earlier in this same import
}

func (a *App) importFor(w http.ResponseWriter, r *http.Request, uid int64) {
	if a.getUser(uid) == nil {
		jsonErr(w, http.StatusNotFound, "no such user")
		return
	}
	var in importReq
	moreTime(w, 15*time.Minute) // slow Wi-Fi
	r.Body = http.MaxBytesReader(w, r.Body, 32<<20)
	if err := json.NewDecoder(r.Body).Decode(&in); err != nil {
		jsonErr(w, http.StatusBadRequest, "could not read the import (max 32 MB)")
		return
	}
	if len(in.Items) > 50000 || len(in.Folders) > 5000 {
		jsonErr(w, http.StatusBadRequest, "too many bookmarks in one import (max 50,000)")
		return
	}

	// Existing folders, keyed by parent + lower-case name, so imports merge into them.
	folders, err := a.listFolders(uid)
	if err != nil {
		jsonErr(w, http.StatusInternalServerError, err.Error())
		return
	}
	key := func(parent int64, name string) string { return fmt.Sprintf("%d\x00%s", parent, strings.ToLower(name)) }
	folderID := map[string]int64{}
	folderName := map[int64]string{}
	folderParent := map[int64]int64{}
	plain := map[int64]bool{}     // no color or icon yet
	lastPos := map[int64]int64{} // parent -> highest position in it
	for _, f := range folders {
		var p int64
		if f.ParentID != nil {
			p = *f.ParentID
		}
		folderID[key(p, f.Name)] = f.ID
		folderName[f.ID] = f.Name
		folderParent[f.ID] = p
		plain[f.ID] = f.Color == "" && f.Icon == ""
		lastPos[p] = max(lastPos[p], f.Position)
	}
	pathOf := func(id *int64) string {
		if id == nil {
			return ""
		}
		var parts []string
		for cur, n := *id, 0; cur != 0 && n < 100; cur, n = folderParent[cur], n+1 {
			parts = append([]string{folderName[cur]}, parts...)
		}
		return strings.Join(parts, " / ")
	}

	// Duplicates: the user's own rule wins; the "skip" checkbox alone means "same link anywhere".
	mode := a.userDedupe(uid)
	if mode == "" && in.SkipDuplicates {
		mode = "all"
	}
	if in.AllowDuplicates {
		mode = ""
	}
	type dupInfo struct {
		name     string
		folder   *int64
		inImport bool
	}
	seen := map[string]dupInfo{}
	if mode != "" {
		for _, d := range a.activeBookmarks(uid) {
			seen[dupKey(mode, d.url, d.folder)] = dupInfo{name: d.name, folder: d.folder}
		}
	}

	// Clean everything up front and check the storage limit once.
	type clean struct {
		bookmarkIn
		index   int
		path    []string
		folder  *int64
		created int64
		updated int64
		pinned  bool
		copy    *pageCopy
	}
	copiesOn := a.copiesOn(uid)
	var items []clean
	var skipped []skippedItem
	var textBytes int64
	for i, it := range in.Items {
		c := clean{bookmarkIn: bookmarkIn{Name: it.Name, URL: it.URL, Description: it.Description, Tags: it.Tags}, index: i, created: it.Created, updated: it.Updated, pinned: it.Pinned}
		if err := a.cleanBookmark(uid, &c.bookmarkIn); err != nil {
			skipped = append(skipped, skippedItem{Index: i, Reason: "invalid", Message: err.Error()})
			continue
		}
		if it.FolderID != nil {
			if _, ok := folderName[*it.FolderID]; ok {
				c.folder = it.FolderID
			}
		}
		c.path = cleanPath(it.Path)
		if it.Copy != nil && copiesOn && strings.TrimSpace(it.Copy.Text) != "" {
			c.copy = &pageCopy{Title: clip(it.Copy.Title, 300), Text: clip(it.Copy.Text, maxCopyText), SavedAt: it.Copy.SavedAt}
			textBytes += int64(len(c.copy.Title) + len(c.copy.Text))
		}
		textBytes += int64(len(c.Name) + len(c.URL) + len(c.Description))
		items = append(items, c)
	}
	// The text plus the thumbnails and favicons fetched right after the import.
	if a.storageFull(w, uid, textBytes+max(0, in.MoreBytes)+(int64(len(items))+max(0, in.MoreItems))*a.perCrumbReserve(uid)) {
		return
	}

	tx, err := a.db.Begin()
	if err != nil {
		jsonErr(w, http.StatusInternalServerError, err.Error())
		return
	}
	defer tx.Rollback()
	now := time.Now().Unix()
	newFolders := 0
	ids := []int64{}
	// folderAt finds the folder at a path and makes what's missing.
	folderAt := func(path []string, ordered bool) (int64, error) {
		var parent int64
		for _, name := range path {
			k := key(parent, name)
			id, ok := folderID[k]
			if !ok {
				var pos int64
				if ordered { // keep the order of the file, after the folders already there
					pos = lastPos[parent] + 1
					lastPos[parent] = pos
				}
				res, err := tx.Exec(`INSERT INTO folders(user_id, parent_id, name, position, created_at) VALUES (?, ?, ?, ?, ?)`,
					uid, nullID(ptrIf(parent)), name, pos, now)
				if err != nil {
					return 0, err
				}
				id, _ = res.LastInsertId()
				folderID[k] = id
				folderName[id] = name
				folderParent[id] = parent
				plain[id] = true
				newFolders++
			}
			parent = id
		}
		return parent, nil
	}
	for _, f := range in.Folders {
		id, err := folderAt(cleanPath(f.Path), true)
		if err == nil && id != 0 && plain[id] && okColor(f.Color) && (f.Icon == "" || reFolderIcon.MatchString(f.Icon)) && f.Color+f.Icon != "" {
			_, err = tx.Exec(`UPDATE folders SET color = ?, icon = ? WHERE id = ?`, f.Color, f.Icon, id)
		}
		if err != nil {
			jsonErr(w, http.StatusInternalServerError, err.Error())
			return
		}
	}
	if err := importLooks(tx, uid, &in); err != nil {
		jsonErr(w, http.StatusInternalServerError, err.Error())
		return
	}
	for _, it := range items {
		var parent int64
		if it.folder != nil {
			parent = *it.folder
		} else if parent, err = folderAt(it.path, false); err != nil {
			jsonErr(w, http.StatusInternalServerError, err.Error())
			return
		}
		if mode != "" {
			k := dupKey(mode, it.URL, ptrIf(parent))
			if d, dup := seen[k]; dup {
				skipped = append(skipped, skippedItem{
					Index: it.index, Reason: "duplicate",
					ExistingName: d.name, ExistingFolder: pathOf(d.folder), InImport: d.inImport,
				})
				continue
			}
			seen[k] = dupInfo{name: it.Name, folder: ptrIf(parent), inImport: true}
		}
		created := it.created
		if created <= 0 || created > now {
			created = now
		}
		updated := it.updated
		if updated <= 0 || updated > now {
			updated = now
		}
		res, err := tx.Exec(`INSERT INTO bookmarks(user_id, folder_id, name, url, description, tags, pinned, created_at, updated_at)
			VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`, uid, nullID(ptrIf(parent)), it.Name, it.URL, it.Description, joinTags(it.Tags), boolInt(it.pinned), created, updated)
		if err != nil {
			jsonErr(w, http.StatusInternalServerError, err.Error())
			return
		}
		id, _ := res.LastInsertId()
		ids = append(ids, id)
		if c := it.copy; c != nil {
			if c.SavedAt <= 0 || c.SavedAt > now {
				c.SavedAt = now
			}
			if _, err := tx.Exec(`INSERT INTO page_copies(bookmark_id, user_id, title, body, size, saved_at) VALUES (?, ?, ?, ?, ?, ?)`,
				id, uid, c.Title, c.Text, len(c.Title)+len(c.Text), c.SavedAt); err != nil {
				jsonErr(w, http.StatusInternalServerError, err.Error())
				return
			}
		}
	}
	if err := tx.Commit(); err != nil {
		jsonErr(w, http.StatusInternalServerError, err.Error())
		return
	}
	// Imports fetch no page copies; the ones in a Crumbs export came along.
	if skipped == nil {
		skipped = []skippedItem{}
	}
	writeJSON(w, http.StatusOK, map[string]any{
		"added": len(ids), "ids": ids, "folders": newFolders,
		"skipped": len(skipped), "skippedItems": skipped,
	})
}

func cleanPath(in []string) []string {
	var out []string
	for _, p := range in {
		if p = clip(oneLine(p), 100); p != "" && len(out) < 20 {
			out = append(out, p)
		}
	}
	return out
}

// importLooks adds the tags, tag colors and smart folders of a Crumbs export
// to the ones the account has.
func importLooks(tx *sql.Tx, uid int64, in *importReq) error {
	if len(in.SavedTags)+len(in.TagColors)+len(in.Smart) == 0 {
		return nil
	}
	var savedStr, colorStr, smartStr string
	if err := tx.QueryRow(`SELECT saved_tags, tag_colors, smart_folders FROM users WHERE id = ?`, uid).Scan(&savedStr, &colorStr, &smartStr); err != nil {
		return err
	}
	saved, colors, smart := splitTags(savedStr), tagColorMap(colorStr), smartList(smartStr)
	for _, t := range in.SavedTags {
		if len(saved) < 500 {
			saved = append(saved, t)
		}
	}
	for t, c := range in.TagColors {
		if t = cleanTag(t); t != "" && c != "" && okColor(c) && colors[t] == "" && len(colors) < 1000 {
			colors[t] = strings.ToLower(c)
		}
	}
	have, last := map[string]bool{}, int64(0)
	for _, f := range smart {
		have[f.Name+"\x00"+f.Query] = true
		last = max(last, f.ID)
	}
	for _, f := range in.Smart {
		f.Name, f.Query = clip(oneLine(f.Name), 100), clip(oneLine(f.Query), 300)
		if f.Name == "" || f.Query == "" || !okColor(f.Color) || have[f.Name+"\x00"+f.Query] || len(smart) >= 200 {
			continue
		}
		last++
		f.ID = last
		have[f.Name+"\x00"+f.Query] = true
		smart = append(smart, f)
	}
	colorJSON, _ := json.Marshal(colors)
	smartJSON, _ := json.Marshal(smart)
	_, err := tx.Exec(`UPDATE users SET saved_tags = ?, tag_colors = ?, smart_folders = ? WHERE id = ?`,
		joinSavedTags(saved), string(colorJSON), string(smartJSON), uid)
	return err
}

// ptrIf returns nil for 0 (no folder) and a pointer otherwise.
func ptrIf(id int64) *int64 {
	if id == 0 {
		return nil
	}
	return &id
}

func (a *App) handleExportMe(w http.ResponseWriter, r *http.Request, who *Who) { a.exportFor(w, r, who.ID) }
func (a *App) handleImportMe(w http.ResponseWriter, r *http.Request, who *Who) { a.importFor(w, r, who.ID) }

func (a *App) handleExportUser(w http.ResponseWriter, r *http.Request, who *Who) {
	id, err := pathID(r)
	if err != nil {
		jsonErr(w, http.StatusNotFound, "no such user")
		return
	}
	a.exportFor(w, r, id)
}

func (a *App) handleImportUser(w http.ResponseWriter, r *http.Request, who *Who) {
	id, err := pathID(r)
	if err != nil {
		jsonErr(w, http.StatusNotFound, "no such user")
		return
	}
	a.importFor(w, r, id)
}
