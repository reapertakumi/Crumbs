package main

// End-to-end tests: each one starts a real Crumbs server on a temporary,
// encrypted database and talks to it over HTTP the way the web app does.
// Run with: go test ./...

import (
	"bytes"
	"crypto/tls"
	"encoding/json"
	"fmt"
	"io"
	"io/fs"
	"net/http"
	"net/http/cookiejar"
	"net/http/httptest"
	"net/url"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"
)

// ---------- harness ----------

type testServer struct {
	t   *testing.T
	app *App
	srv *httptest.Server
}

func newTestServer(t *testing.T) *testServer {
	t.Helper()
	// The test pages run on 127.0.0.1, which Crumbs refuses to fetch by default.
	allowLocalFetch = true
	t.Cleanup(func() { allowLocalFetch = false })
	dir := t.TempDir()
	app := &App{dataDir: dir, imgDir: filepath.Join(dir, "img"), avatarDir: filepath.Join(dir, "avatars"),
		limiter: newLimiter(), links: &linkJobs{jobs: map[int64]*linkJob{}}}
	for _, d := range []string{app.imgDir, app.avatarDir} {
		if err := os.MkdirAll(d, 0o755); err != nil {
			t.Fatal(err)
		}
	}
	if err := app.unlock("test-database-key"); err != nil {
		t.Fatalf("unlock: %v", err)
	}
	static, err := fs.Sub(webFS, "web")
	if err != nil {
		t.Fatal(err)
	}
	mux := http.NewServeMux()
	app.routes(mux, static)
	srv := httptest.NewServer(app.secure(app.lockGate(mux)))
	t.Cleanup(func() {
		srv.Close()
		if app.db != nil {
			app.db.Close()
		}
	})
	return &testServer{t: t, app: app, srv: srv}
}

// client is one signed-in browser (its own cookie jar).
type client struct {
	ts  *testServer
	hc  *http.Client
	who string
}

func (ts *testServer) newClient(who string) *client {
	jar, _ := cookiejar.New(nil)
	return &client{ts: ts, hc: &http.Client{Jar: jar}, who: who}
}

// do sends a request and decodes a JSON answer into out (when out is not nil).
// It returns the status code.
func (c *client) do(method, path string, body any, out any) int {
	c.ts.t.Helper()
	var rd io.Reader
	if body != nil {
		b, _ := json.Marshal(body)
		rd = bytes.NewReader(b)
	}
	req, _ := http.NewRequest(method, c.ts.srv.URL+path, rd)
	if body != nil {
		req.Header.Set("Content-Type", "application/json")
	}
	res, err := c.hc.Do(req)
	if err != nil {
		c.ts.t.Fatalf("%s %s %s: %v", c.who, method, path, err)
	}
	defer res.Body.Close()
	data, _ := io.ReadAll(res.Body)
	if out != nil && len(data) > 0 {
		if err := json.Unmarshal(data, out); err != nil {
			c.ts.t.Fatalf("%s %s %s: bad JSON %q: %v", c.who, method, path, data, err)
		}
	}
	return res.StatusCode
}

// must is do, but fails the test unless the status is 2xx.
func (c *client) must(method, path string, body any, out any) {
	c.ts.t.Helper()
	var raw json.RawMessage
	code := c.do(method, path, body, &raw)
	if code < 200 || code > 299 {
		c.ts.t.Fatalf("%s %s %s: status %d: %s", c.who, method, path, code, raw)
	}
	if out != nil && len(raw) > 0 {
		if err := json.Unmarshal(raw, out); err != nil {
			c.ts.t.Fatalf("%s %s %s: %v", c.who, method, path, err)
		}
	}
}

// setup makes the first account (the admin) and a normal user, both signed in.
func (ts *testServer) setup() (admin, user *client, userID int64) {
	admin = ts.newClient("admin")
	admin.must("POST", "/api/setup", map[string]string{"username": "admin", "password": "admin-pass"}, nil)
	var u User
	admin.must("POST", "/api/users", map[string]any{"username": "alice", "password": "alice-pass"}, &u)
	user = ts.newClient("alice")
	user.must("POST", "/api/login", map[string]string{"username": "alice", "password": "alice-pass"}, nil)
	return admin, user, u.ID
}

type listResp struct {
	Bookmarks []Bookmark `json:"bookmarks"`
	Trash     []Bookmark `json:"trash"`
	Folders   []struct {
		ID   int64  `json:"id"`
		Name string `json:"name"`
	} `json:"folders"`
	Tags      []string          `json:"tags"`
	TagColors map[string]string `json:"tagColors"`
	Smart     []SmartFolder     `json:"smart"`
	Storage   struct {
		Used      int64  `json:"used"`
		Limit     int64  `json:"limit"`
		Requested int64  `json:"requested"`
		Answer    string `json:"answer"`
	} `json:"storage"`
	LimitRequests int64 `json:"limitRequests"`
}

func (c *client) list() listResp {
	c.ts.t.Helper()
	var l listResp
	c.must("GET", "/api/bookmarks", nil, &l)
	return l
}

func (c *client) addBookmark(name, url string, folder *int64) Bookmark {
	c.ts.t.Helper()
	var b Bookmark
	c.must("POST", "/api/bookmarks", map[string]any{"name": name, "url": url, "folderId": folder}, &b)
	return b
}

func (c *client) addFolder(name string) int64 {
	c.ts.t.Helper()
	var f struct {
		ID int64 `json:"id"`
	}
	c.must("POST", "/api/folders", map[string]any{"name": name}, &f)
	return f.ID
}

func ptr[T any](v T) *T { return &v }

// ---------- accounts and access ----------

func TestUsersSeeOnlyTheirOwnCrumbs(t *testing.T) {
	ts := newTestServer(t)
	admin, alice, _ := ts.setup()
	a := alice.addBookmark("Alice's", "https://alice.example/", nil)
	admin.addBookmark("Admin's", "https://admin.example/", nil)

	if l := alice.list(); len(l.Bookmarks) != 1 || l.Bookmarks[0].ID != a.ID {
		t.Fatalf("alice should see only her own crumb, got %+v", l.Bookmarks)
	}
	// Changing, trashing or moving someone else's crumb must not work.
	if code := admin.do("PUT", fmt.Sprintf("/api/bookmarks/%d", a.ID), map[string]any{"name": "hacked", "url": "https://x.example/"}, nil); code < 400 {
		t.Fatalf("admin edited alice's crumb through the normal API: %d", code)
	}
	admin.do("POST", "/api/bookmarks/bulk", map[string]any{"ids": []int64{a.ID}, "action": "trash"}, nil)
	if l := alice.list(); len(l.Bookmarks) != 1 || l.Bookmarks[0].Name != "Alice's" {
		t.Fatalf("alice's crumb was changed by another user: %+v", l.Bookmarks)
	}
}

func TestSignedOutAndNonAdminAreRefused(t *testing.T) {
	ts := newTestServer(t)
	_, alice, aliceID := ts.setup()
	anon := ts.newClient("anon")
	if code := anon.do("GET", "/api/bookmarks", nil, nil); code != http.StatusUnauthorized {
		t.Fatalf("signed out list: want 401, got %d", code)
	}
	for _, r := range []struct{ method, path string }{
		{"GET", "/api/users"},
		{"DELETE", fmt.Sprintf("/api/users/%d", aliceID)},
		{"PATCH", fmt.Sprintf("/api/users/%d", aliceID)},
		{"POST", fmt.Sprintf("/api/users/%d/limit-request", aliceID)},
		{"GET", "/api/backups"},
	} {
		if code := alice.do(r.method, r.path, map[string]any{"approve": true, "storageLimit": 0}, nil); code != http.StatusForbidden {
			t.Errorf("non-admin %s %s: want 403, got %d", r.method, r.path, code)
		}
	}
}

func TestCrossSiteWritesAreBlocked(t *testing.T) {
	ts := newTestServer(t)
	_, alice, _ := ts.setup()
	req, _ := http.NewRequest("POST", ts.srv.URL+"/api/bookmarks", strings.NewReader(`{"name":"x","url":"https://x.example/"}`))
	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("Sec-Fetch-Site", "cross-site")
	res, err := alice.hc.Do(req)
	if err != nil {
		t.Fatal(err)
	}
	res.Body.Close()
	if res.StatusCode != http.StatusForbidden {
		t.Fatalf("cross-site write: want 403, got %d", res.StatusCode)
	}
	if l := alice.list(); len(l.Bookmarks) != 0 {
		t.Fatalf("a cross-site write saved a crumb")
	}
}

func TestDeletingAUserRemovesEverything(t *testing.T) {
	ts := newTestServer(t)
	admin, alice, aliceID := ts.setup()
	f := alice.addFolder("Work")
	alice.addBookmark("Doc", "https://doc.example/", &f)

	admin.must("DELETE", fmt.Sprintf("/api/users/%d", aliceID), nil, nil)
	var n int
	for _, q := range []string{
		`SELECT COUNT(*) FROM bookmarks WHERE user_id = ?`,
		`SELECT COUNT(*) FROM folders WHERE user_id = ?`,
		`SELECT COUNT(*) FROM sessions WHERE user_id = ?`,
		`SELECT COUNT(*) FROM users WHERE id = ?`,
	} {
		ts.app.db.QueryRow(q, aliceID).Scan(&n)
		if n != 0 {
			t.Errorf("%s: %d rows left after deleting the user", q, n)
		}
	}
	// Her session no longer works.
	if code := alice.do("GET", "/api/bookmarks", nil, nil); code != http.StatusUnauthorized {
		t.Fatalf("deleted user's session still works: %d", code)
	}
	// The admin cannot delete themselves.
	if code := admin.do("DELETE", "/api/users/1", nil, nil); code < 400 {
		t.Fatalf("admin deleted their own account: %d", code)
	}
}

// ---------- crumbs: trash, move, tags, smart folders ----------

func TestTrashRestoreAndMove(t *testing.T) {
	ts := newTestServer(t)
	_, alice, _ := ts.setup()
	work := alice.addFolder("Work")
	home := alice.addFolder("Home")
	b1 := alice.addBookmark("One", "https://one.example/", &work)
	b2 := alice.addBookmark("Two", "https://two.example/", &home)

	// Move both to Work, then undo by moving each back (what the app's Undo does).
	alice.must("POST", "/api/bookmarks/bulk", map[string]any{"ids": []int64{b1.ID, b2.ID}, "action": "move", "folderId": work}, nil)
	alice.must("POST", "/api/bookmarks/bulk", map[string]any{"ids": []int64{b2.ID}, "action": "move", "folderId": home}, nil)
	for _, b := range alice.list().Bookmarks {
		want := work
		if b.ID == b2.ID {
			want = home
		}
		if b.FolderID == nil || *b.FolderID != want {
			t.Errorf("%s: folder %v, want %d", b.Name, b.FolderID, want)
		}
	}
	// Moving into a folder that isn't yours is refused.
	if code := alice.do("POST", "/api/bookmarks/bulk", map[string]any{"ids": []int64{b1.ID}, "action": "move", "folderId": 9999}, nil); code != http.StatusBadRequest {
		t.Fatalf("move to unknown folder: want 400, got %d", code)
	}
	// Uncategorized.
	alice.must("POST", "/api/bookmarks/bulk", map[string]any{"ids": []int64{b1.ID}, "action": "move", "folderId": nil}, nil)

	alice.must("POST", "/api/bookmarks/bulk", map[string]any{"ids": []int64{b1.ID}, "action": "trash"}, nil)
	l := alice.list()
	if len(l.Bookmarks) != 1 || len(l.Trash) != 1 {
		t.Fatalf("after trash: %d crumbs, %d in trash", len(l.Bookmarks), len(l.Trash))
	}
	alice.must("POST", "/api/bookmarks/bulk", map[string]any{"ids": []int64{b1.ID}, "action": "restore"}, nil)
	if l := alice.list(); len(l.Bookmarks) != 2 || len(l.Trash) != 0 {
		t.Fatalf("after restore: %d crumbs, %d in trash", len(l.Bookmarks), len(l.Trash))
	}
}

func TestTagsAddColorRenameRemove(t *testing.T) {
	ts := newTestServer(t)
	_, alice, _ := ts.setup()
	b := alice.addBookmark("Pasta", "https://pasta.example/", nil)

	alice.must("POST", "/api/tags", map[string]any{"add": "#Recipes", "color": "#30a46c"}, nil)
	l := alice.list()
	if len(l.Tags) != 1 || l.Tags[0] != "recipes" || l.TagColors["recipes"] != "#30a46c" {
		t.Fatalf("empty tag with color: tags %v colors %v", l.Tags, l.TagColors)
	}
	if code := alice.do("POST", "/api/tags", map[string]any{"tag": "recipes", "color": "red;}"}, nil); code != http.StatusBadRequest {
		t.Fatalf("bad color accepted: %d", code)
	}
	alice.must("POST", "/api/bookmarks/bulk", map[string]any{"ids": []int64{b.ID}, "action": "addTag", "tag": "recipes"}, nil)
	alice.must("POST", "/api/tags", map[string]any{"from": "recipes", "to": "food"}, nil)
	l = alice.list()
	if l.Bookmarks[0].Tags[0] != "food" || l.TagColors["food"] != "#30a46c" || l.TagColors["recipes"] != "" {
		t.Fatalf("rename: tags %v colors %v saved %v", l.Bookmarks[0].Tags, l.TagColors, l.Tags)
	}
	alice.must("POST", "/api/tags", map[string]any{"from": "food", "to": ""}, nil)
	l = alice.list()
	if len(l.Bookmarks[0].Tags) != 0 || len(l.Tags) != 0 || len(l.TagColors) != 0 {
		t.Fatalf("remove: tags %v saved %v colors %v", l.Bookmarks[0].Tags, l.Tags, l.TagColors)
	}
}

func TestSmartFolders(t *testing.T) {
	ts := newTestServer(t)
	_, alice, _ := ts.setup()
	alice.must("PUT", "/api/smart", map[string]any{"folders": []SmartFolder{{ID: 1, Name: "Videos", Query: "youtube #fun", Color: "#3e63dd"}}}, nil)
	if s := alice.list().Smart; len(s) != 1 || s[0].Query != "youtube #fun" {
		t.Fatalf("smart folders: %+v", s)
	}
	for _, bad := range []SmartFolder{{ID: 2, Name: "", Query: "x"}, {ID: 2, Name: "x", Query: ""}, {ID: 0, Name: "x", Query: "y"}, {ID: 2, Name: "x", Query: "y", Color: "blue"}} {
		if code := alice.do("PUT", "/api/smart", map[string]any{"folders": []SmartFolder{bad}}, nil); code != http.StatusBadRequest {
			t.Errorf("bad smart folder %+v accepted: %d", bad, code)
		}
	}
	if s := alice.list().Smart; len(s) != 1 {
		t.Fatalf("a refused save changed the list: %+v", s)
	}
}

// ---------- storage limits ----------

func TestStorageLimitBlocksAndRequestFlow(t *testing.T) {
	ts := newTestServer(t)
	admin, alice, aliceID := ts.setup()

	// Three crumbs without pictures use only a few hundred bytes. A new crumb
	// needs room for 30 KB of pictures (the reserve), so a 20 KB limit refuses it.
	for i := 0; i < 3; i++ {
		alice.addBookmark(fmt.Sprintf("C%d", i), fmt.Sprintf("https://c%d.example/", i), nil)
	}
	admin.must("PATCH", fmt.Sprintf("/api/users/%d", aliceID), map[string]any{"storageLimit": 20 << 10}, nil)
	var full map[string]any
	if code := alice.do("POST", "/api/bookmarks", map[string]any{"name": "C4", "url": "https://c4.example/"}, &full); code != http.StatusInsufficientStorage {
		t.Fatalf("4th crumb over the limit: want 507, got %d", code)
	}
	if full["storageFull"] != true || full["limit"].(float64) != 20<<10 {
		t.Fatalf("507 body: %+v", full)
	}

	// An import that can't fit is refused as a whole.
	items := []map[string]any{}
	for i := 0; i < 10; i++ {
		items = append(items, map[string]any{"name": "I", "url": fmt.Sprintf("https://i%d.example/", i)})
	}
	if code := alice.do("POST", "/api/import", map[string]any{"items": items}, nil); code != http.StatusInsufficientStorage {
		t.Fatalf("import over the limit: want 507, got %d", code)
	}
	if n := len(alice.list().Bookmarks); n != 3 {
		t.Fatalf("a refused import saved crumbs: %d", n)
	}

	// Asking: must be more than the current limit.
	if code := alice.do("POST", "/api/me/limit-request", map[string]any{"bytes": 10 << 10}, nil); code != http.StatusBadRequest {
		t.Fatalf("asking for less: want 400, got %d", code)
	}
	alice.must("POST", "/api/me/limit-request", map[string]any{"bytes": 5 << 20}, nil)
	if l := alice.list(); l.Storage.Requested != 5<<20 {
		t.Fatalf("request not stored: %+v", l.Storage)
	}
	if l := admin.list(); l.LimitRequests != 1 {
		t.Fatalf("admin doesn't see the waiting request: %d", l.LimitRequests)
	}

	// Deny, then ask again and approve.
	admin.must("POST", fmt.Sprintf("/api/users/%d/limit-request", aliceID), map[string]any{"approve": false}, nil)
	if l := alice.list(); l.Storage.Answer != "denied" || l.Storage.Limit != 20<<10 {
		t.Fatalf("after deny: %+v", l.Storage)
	}
	alice.must("POST", "/api/me/limit-request", map[string]any{"seen": true}, nil)
	alice.must("POST", "/api/me/limit-request", map[string]any{"bytes": 5 << 20}, nil)
	admin.must("POST", fmt.Sprintf("/api/users/%d/limit-request", aliceID), map[string]any{"approve": true}, nil)
	l := alice.list()
	if l.Storage.Limit != 5<<20 || l.Storage.Requested != 0 || l.Storage.Answer != "approved" {
		t.Fatalf("after approve: %+v", l.Storage)
	}
	alice.addBookmark("C4", "https://c4.example/", nil)
	if code := alice.do("POST", "/api/import", map[string]any{"items": items}, nil); code != http.StatusOK {
		t.Fatalf("import after approval: %d", code)
	}

	// Answering when nothing is waiting is refused.
	if code := admin.do("POST", fmt.Sprintf("/api/users/%d/limit-request", aliceID), map[string]any{"approve": true}, nil); code != http.StatusBadRequest {
		t.Fatalf("answering no request: want 400, got %d", code)
	}
}

func TestBulkCopyRespectsStorageLimit(t *testing.T) {
	ts := newTestServer(t)
	admin, alice, aliceID := ts.setup()
	b := alice.addBookmark("Long", "https://long.example/", nil)
	alice.must("PUT", fmt.Sprintf("/api/bookmarks/%d", b.ID), map[string]any{"name": "Long", "url": "https://long.example/", "description": strings.Repeat("x", 2000)}, nil)
	// Room for the one crumb, not for a second copy of its 2 KB note.
	admin.must("PATCH", fmt.Sprintf("/api/users/%d", aliceID), map[string]any{"storageLimit": 3000}, nil)
	if code := alice.do("POST", "/api/bookmarks/bulk", map[string]any{"ids": []int64{b.ID}, "action": "copy"}, nil); code != http.StatusInsufficientStorage {
		t.Fatalf("copy over the limit: want 507, got %d", code)
	}
	if n := len(alice.list().Bookmarks); n != 1 {
		t.Fatalf("want 1 crumb after the refused copy, got %d", n)
	}
}

func TestRaisingLimitByHandAnswersRequest(t *testing.T) {
	ts := newTestServer(t)
	admin, alice, aliceID := ts.setup()
	admin.must("PATCH", fmt.Sprintf("/api/users/%d", aliceID), map[string]any{"storageLimit": 100 << 10}, nil)
	alice.must("POST", "/api/me/limit-request", map[string]any{"bytes": 1 << 20}, nil)
	admin.must("PATCH", fmt.Sprintf("/api/users/%d", aliceID), map[string]any{"storageLimit": 2 << 20}, nil)
	if l := alice.list(); l.Storage.Requested != 0 || l.Storage.Answer != "approved" {
		t.Fatalf("raising the limit by hand should answer the request: %+v", l.Storage)
	}
}

// ---------- import ----------

func TestImportKeepsFoldersAndSkipsDuplicates(t *testing.T) {
	ts := newTestServer(t)
	_, alice, _ := ts.setup()
	items := []map[string]any{
		{"name": "A", "url": "https://a.example/", "path": []string{"Work", "Projects"}, "tags": []string{"x"}},
		{"name": "B", "url": "https://b.example/", "path": []string{"Work"}},
		{"name": "A again", "url": "https://a.example/", "path": []string{"Work", "Projects"}},
		{"name": "Not a link", "url": "javascript:alert(1)"},
	}
	var r struct {
		Added   int `json:"added"`
		Skipped []struct {
			Reason string `json:"reason"`
		} `json:"skippedItems"`
	}
	alice.must("POST", "/api/import", map[string]any{"items": items, "skipDuplicates": true}, &r)
	l := alice.list()
	if len(l.Bookmarks) != 2 {
		t.Fatalf("want 2 crumbs, got %d (%+v)", len(l.Bookmarks), r)
	}
	if len(l.Folders) != 2 {
		t.Fatalf("want folders Work and Work/Projects, got %+v", l.Folders)
	}
	reasons := map[string]int{}
	for _, s := range r.Skipped {
		reasons[s.Reason]++
	}
	if reasons["duplicate"] != 1 || reasons["invalid"] != 1 {
		t.Fatalf("skipped: %+v", r.Skipped)
	}
}

// ---------- wipe ----------

func TestWipeClearsTagsSmartFoldersAndCrumbs(t *testing.T) {
	ts := newTestServer(t)
	_, alice, _ := ts.setup()
	alice.addFolder("Work")
	alice.addBookmark("A", "https://a.example/", nil)
	alice.must("POST", "/api/tags", map[string]any{"add": "x", "color": "#e5484d"}, nil)
	alice.must("PUT", "/api/smart", map[string]any{"folders": []SmartFolder{{ID: 1, Name: "S", Query: "a"}}}, nil)
	alice.must("POST", "/api/wipe", nil, nil)
	l := alice.list()
	if len(l.Bookmarks)+len(l.Trash)+len(l.Folders)+len(l.Tags)+len(l.Smart)+len(l.TagColors) != 0 {
		t.Fatalf("wipe left data: %+v", l)
	}
}

// ---------- security headers ----------

func TestSecurityHeaders(t *testing.T) {
	ts := newTestServer(t)
	res, err := http.Get(ts.srv.URL + "/")
	if err != nil {
		t.Fatal(err)
	}
	res.Body.Close()
	csp := res.Header.Get("Content-Security-Policy")
	for _, want := range []string{"script-src 'self'", "frame-ancestors 'none'", "frame-src https://www.youtube-nocookie.com"} {
		if !strings.Contains(csp, want) {
			t.Errorf("CSP missing %q: %s", want, csp)
		}
	}
	if res.Header.Get("X-Frame-Options") != "DENY" {
		t.Errorf("X-Frame-Options: %q", res.Header.Get("X-Frame-Options"))
	}
}

// ---------- favorites ----------

func TestPinAndUnpin(t *testing.T) {
	ts := newTestServer(t)
	_, alice, _ := ts.setup()
	a := alice.addBookmark("A", "https://a.example/", nil)
	b := alice.addBookmark("B", "https://b.example/", nil)
	alice.must("POST", "/api/bookmarks/bulk", map[string]any{"ids": []int64{a.ID}, "action": "pin"}, nil)
	for _, x := range alice.list().Bookmarks {
		if x.Pinned != (x.ID == a.ID) {
			t.Fatalf("%s pinned=%v", x.Name, x.Pinned)
		}
	}
	alice.must("POST", "/api/bookmarks/bulk", map[string]any{"ids": []int64{a.ID, b.ID}, "action": "unpin"}, nil)
	for _, x := range alice.list().Bookmarks {
		if x.Pinned {
			t.Fatalf("%s still pinned", x.Name)
		}
	}
}

func TestLocalAddressesAreNotFetched(t *testing.T) {
	page := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		fmt.Fprint(w, `<html><head><title>Router admin</title></head></html>`)
	}))
	defer page.Close()
	ts := newTestServer(t)
	_, alice, _ := ts.setup()
	allowLocalFetch = false

	var m Meta
	alice.must("GET", "/api/meta?url="+url.QueryEscape(page.URL), nil, &m)
	if m.Title != "" || !strings.Contains(m.Error, "local network") {
		t.Fatalf("meta of a local page: want no title and a local-network error, got %+v", m)
	}
	if code := alice.do("GET", "/api/fetch?url="+url.QueryEscape(page.URL+"/a.png"), nil, nil); code != http.StatusBadGateway {
		t.Fatalf("image relay to a local address: want 502, got %d", code)
	}
	if st, _ := checkLink(page.URL); st != linkUnknown {
		t.Fatalf("link check of a local address: want not checked, got %d", st)
	}
	// Saving a bookmark to a local address still works; only fetching is refused.
	alice.addBookmark("Router", page.URL, nil)
}

// ---------- saved page copies ----------

func TestPageCopySaveReadSearchAndStorage(t *testing.T) {
	page := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "text/html; charset=utf-8")
		fmt.Fprint(w, `<html><head><title>Best Lasagna</title><style>.x{}</style></head><body>
			<nav>Home | About</nav><article><h1>Lasagna</h1><p>Layer the b&eacute;chamel twice.</p>
			<ul><li>Pasta</li><li>Ragu</li></ul><script>alert(1)</script></article></body></html>`)
	}))
	defer page.Close()
	ts := newTestServer(t)
	admin, alice, aliceID := ts.setup()
	b := alice.addBookmark("Lasagna", page.URL+"/recipe", nil)
	before := alice.list().Storage.Used

	if code := alice.do("GET", fmt.Sprintf("/api/bookmarks/%d/copy", b.ID), nil, nil); code != http.StatusNotFound {
		t.Fatalf("copy before saving: want 404, got %d", code)
	}
	alice.must("POST", fmt.Sprintf("/api/bookmarks/%d/copy", b.ID), nil, nil)
	var c struct {
		Title, Text string
		SavedAt     int64
	}
	alice.must("GET", fmt.Sprintf("/api/bookmarks/%d/copy", b.ID), nil, &c)
	if c.Title != "Best Lasagna" || !strings.Contains(c.Text, "Layer the béchamel twice.") || !strings.Contains(c.Text, "# Lasagna") || !strings.Contains(c.Text, "- Pasta\n- Ragu") {
		t.Fatalf("copy: %+v", c)
	}
	if strings.Contains(c.Text, "alert") || strings.Contains(c.Text, "Home | About") {
		t.Fatalf("scripts or menus kept: %q", c.Text)
	}
	l := alice.list()
	if l.Bookmarks[0].Copied == 0 {
		t.Fatal("list doesn't say the crumb has a copy")
	}
	if l.Storage.Used <= before {
		t.Fatalf("copy not counted in storage: %d -> %d", before, l.Storage.Used)
	}

	// Search finds words that are only in the copy.
	var hits struct{ IDs []int64 }
	alice.must("GET", "/api/copies/search?q=b%C3%A9chamel+ragu", nil, &hits)
	if len(hits.IDs) != 1 || hits.IDs[0] != b.ID {
		t.Fatalf("search: %+v", hits)
	}
	alice.must("GET", "/api/copies/search?q=pizza", nil, &hits)
	if len(hits.IDs) != 0 {
		t.Fatalf("search for a missing word: %+v", hits)
	}

	// Other users can't read it.
	if code := admin.do("GET", fmt.Sprintf("/api/bookmarks/%d/copy", b.ID), nil, nil); code != http.StatusNotFound {
		t.Fatalf("someone else's copy: want 404, got %d", code)
	}

	// An admin turning copies off removes them and refuses new ones.
	admin.must("PATCH", fmt.Sprintf("/api/users/%d", aliceID), map[string]any{"pageCopies": false}, nil)
	if code := alice.do("GET", fmt.Sprintf("/api/bookmarks/%d/copy", b.ID), nil, nil); code != http.StatusNotFound {
		t.Fatalf("copy after turning off: want 404, got %d", code)
	}
	if code := alice.do("POST", fmt.Sprintf("/api/bookmarks/%d/copy", b.ID), nil, nil); code != http.StatusForbidden {
		t.Fatalf("saving while off: want 403, got %d", code)
	}

	// Deleting the crumb for good deletes its copy.
	admin.must("PATCH", fmt.Sprintf("/api/users/%d", aliceID), map[string]any{"pageCopies": true}, nil)
	alice.must("POST", fmt.Sprintf("/api/bookmarks/%d/copy", b.ID), nil, nil)
	alice.must("DELETE", fmt.Sprintf("/api/bookmarks/%d?forever=1", b.ID), nil, nil)
	var n int
	ts.app.db.QueryRow(`SELECT COUNT(*) FROM page_copies`).Scan(&n)
	if n != 0 {
		t.Fatalf("copy left behind after delete: %d", n)
	}
}

func TestPageCopyRespectsStorageLimit(t *testing.T) {
	page := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "text/plain")
		fmt.Fprint(w, strings.Repeat("words ", 20000)) // ~120 KB
	}))
	defer page.Close()
	ts := newTestServer(t)
	admin, alice, aliceID := ts.setup()
	b := alice.addBookmark("Long", page.URL, nil)
	admin.must("PATCH", fmt.Sprintf("/api/users/%d", aliceID), map[string]any{"storageLimit": 50 << 10}, nil)
	if code := alice.do("POST", fmt.Sprintf("/api/bookmarks/%d/copy", b.ID), nil, nil); code != http.StatusInsufficientStorage {
		t.Fatalf("copy over the limit: want 507, got %d", code)
	}
}

// ---------- settings in the account ----------

func TestPrefsFollowTheAccount(t *testing.T) {
	ts := newTestServer(t)
	_, alice, _ := ts.setup()
	alice.must("PUT", "/api/me/prefs", map[string]any{"skin": "dashboard", "theme": "dark"}, nil)
	other := ts.newClient("alice-phone")
	other.must("POST", "/api/login", map[string]string{"username": "alice", "password": "alice-pass"}, nil)
	var l struct {
		Prefs map[string]any `json:"prefs"`
	}
	other.must("GET", "/api/bookmarks", nil, &l)
	if l.Prefs["skin"] != "dashboard" || l.Prefs["theme"] != "dark" {
		t.Fatalf("prefs on the second device: %+v", l.Prefs)
	}
	if code := alice.do("PUT", "/api/me/prefs", []int{1, 2}, nil); code != http.StatusBadRequest {
		t.Fatalf("non-object prefs: want 400, got %d", code)
	}
}

// ---------- bulk description (and its undo) ----------

func TestBulkDescribeAndUndo(t *testing.T) {
	ts := newTestServer(t)
	_, alice, _ := ts.setup()
	a := alice.addBookmark("A", "https://a.example/", nil)
	b := alice.addBookmark("B", "https://b.example/", nil)
	alice.must("POST", "/api/bookmarks/bulk", map[string]any{"ids": []int64{a.ID, b.ID}, "action": "describe", "description": "  read later  "}, nil)
	for _, x := range alice.list().Bookmarks {
		if x.Description != "read later" {
			t.Fatalf("describe: %+v", x)
		}
	}
	// Undo puts back each crumb's own old text.
	alice.must("POST", "/api/bookmarks/bulk", map[string]any{"ids": []int64{a.ID, b.ID}, "action": "describe",
		"descriptions": map[string]string{fmt.Sprint(a.ID): "first", fmt.Sprint(b.ID): ""}}, nil)
	got := map[int64]string{}
	for _, x := range alice.list().Bookmarks {
		got[x.ID] = x.Description
	}
	if got[a.ID] != "first" || got[b.ID] != "" {
		t.Fatalf("per-crumb describe: %+v", got)
	}
}

func TestHealthz(t *testing.T) {
	ts := newTestServer(t)
	var out struct {
		OK     bool `json:"ok"`
		Locked bool `json:"locked"`
	}
	if code := ts.newClient("probe").do("GET", "/healthz", nil, &out); code != http.StatusOK || !out.OK || out.Locked {
		t.Fatalf("healthz: code %d, %+v", code, out)
	}
	addr := strings.TrimPrefix(ts.srv.URL, "http://")
	if healthcheck(addr) != 0 {
		t.Fatal("healthcheck command reported unhealthy")
	}
	if healthcheck("127.0.0.1:1") != 1 {
		t.Fatal("healthcheck should fail when nothing listens")
	}
}

func TestDecodeBodyWindows1252(t *testing.T) {
	got := decodeBody([]byte("\x93Caf\xe9\x94 \x80 5 \x96 6"), "text/html; charset=windows-1252")
	if want := "“Café” € 5 – 6"; got != want {
		t.Fatalf("got %q, want %q", got, want)
	}
	if got := decodeBody([]byte("Café"), "text/html; charset=utf-8"); got != "Café" {
		t.Fatalf("utf-8 changed: %q", got)
	}
}

// ---------- fixes and options ----------

func (c *client) statusOf(token, name string) int {
	req, _ := http.NewRequest("GET", c.ts.srv.URL+"/api/bookmarks", nil)
	req.AddCookie(&http.Cookie{Name: name, Value: token})
	res, err := http.DefaultClient.Do(req)
	if err != nil {
		c.ts.t.Fatal(err)
	}
	res.Body.Close()
	return res.StatusCode
}

func TestHTTPAndHTTPSKeepTheirOwnSignIn(t *testing.T) {
	ts := newTestServer(t)
	ts.setup()
	login := func(https bool) *http.Cookie {
		req := httptest.NewRequest("POST", "/api/login", strings.NewReader(`{"username":"alice","password":"alice-pass"}`))
		if https {
			req.TLS = &tls.ConnectionState{}
		}
		rec := httptest.NewRecorder()
		ts.app.handleLogin(rec, req)
		return rec.Result().Cookies()[0]
	}
	h, s := login(false), login(true)
	if h.Name == s.Name || h.Secure || !s.Secure {
		t.Fatalf("http %s secure=%v, https %s secure=%v", h.Name, h.Secure, s.Name, s.Secure)
	}
	c := ts.newClient("x")
	if c.statusOf(h.Value, h.Name) != 200 || c.statusOf(s.Value, cookieName) != 200 {
		t.Fatal("both sign-ins must work")
	}
}

func TestBackupSettings(t *testing.T) {
	ts := newTestServer(t)
	admin, alice, _ := ts.setup()
	var r struct {
		Time    string
		Keep    int
		Backups []backupInfo
	}
	admin.must("GET", "/api/backups", nil, &r)
	if r.Time != "03:00" || r.Keep != 7 {
		t.Fatalf("defaults: %+v", r)
	}
	admin.must("PUT", "/api/backups", map[string]any{"time": "22:30", "keep": 2}, &r)
	admin.must("PUT", "/api/backups", map[string]any{"keep": 3}, &r)
	if r.Time != "22:30" || r.Keep != 3 {
		t.Fatalf("saved: %+v", r)
	}
	for _, bad := range []map[string]any{{"time": "24:00"}, {"time": "9:00"}, {"keep": 0}, {"keep": 999}} {
		if c := admin.do("PUT", "/api/backups", bad, nil); c != 400 {
			t.Fatalf("%v: status %d", bad, c)
		}
	}
	if c := alice.do("PUT", "/api/backups", map[string]any{"keep": 1}, nil); c != 403 {
		t.Fatalf("not an admin: status %d", c)
	}
	os.MkdirAll(ts.app.backupDir(), 0o755)
	for i := 1; i <= 5; i++ {
		os.WriteFile(filepath.Join(ts.app.backupDir(), fmt.Sprintf("crumbs-2020-01-0%d-030000.zip", i)), []byte("x"), 0o600)
	}
	admin.must("POST", "/api/backups", nil, &r)
	if len(r.Backups) != 3 || r.Backups[2].Name != "crumbs-2020-01-04-030000.zip" {
		t.Fatalf("kept: %+v", r.Backups)
	}

	at := func(h, m int) time.Time { return time.Date(2026, 5, 31, h, m, 0, 0, time.UTC) }
	if n := nextBackup("22:30", at(21, 0)); !n.Equal(at(22, 30)) {
		t.Fatal(n)
	}
	if n := nextBackup("22:30", at(22, 30)); !n.Equal(at(22, 30).AddDate(0, 0, 1)) {
		t.Fatal(n)
	}
}

func TestOptionsTrashAndSignOut(t *testing.T) {
	ts := newTestServer(t)
	_, alice, uid := ts.setup()
	b := alice.addBookmark("Old", "https://old.example/", nil)
	alice.must("DELETE", fmt.Sprintf("/api/bookmarks/%d", b.ID), nil, nil)
	now := time.Now().Unix()
	ts.app.db.Exec(`UPDATE bookmarks SET deleted_at = ? WHERE id = ?`, now-10*86400, b.ID)
	purge := func() int { ts.app.purgeTrash(0, now); return len(alice.list().Trash) }
	if purge() != 1 {
		t.Fatal("10 days old, kept 30: must stay")
	}
	alice.must("PUT", "/api/me/options", map[string]any{"trashDays": 0}, nil)
	ts.app.db.Exec(`UPDATE bookmarks SET deleted_at = 5 WHERE id = ?`, b.ID)
	if purge() != 1 {
		t.Fatal("never empty: must stay")
	}
	alice.must("PUT", "/api/me/options", map[string]any{"trashDays": 7}, nil)
	if purge() != 0 {
		t.Fatal("must be gone")
	}

	// Signing out: the time counts from the last use; API tokens keep theirs.
	var tok struct{ Token string }
	alice.must("POST", "/api/token", map[string]string{"username": "alice", "password": "alice-pass"}, &tok)
	alice.must("PUT", "/api/me/options", map[string]any{"signOut": 3600}, nil)
	left := func(where string) (n int64) {
		ts.app.db.QueryRow(`SELECT expires_at - ? FROM sessions WHERE user_id = ? AND `+where, now, uid).Scan(&n)
		return n
	}
	if n := left("ttl > 0"); n < 3590 || n > 3660 {
		t.Fatalf("browser: %d s left", n)
	}
	if n := left("ttl = 0"); n < 300*86400 {
		t.Fatalf("API token: %d s left", n)
	}
	ts.app.db.Exec(`UPDATE sessions SET expires_at = ? WHERE ttl > 0`, now+60)
	touched.Clear()
	alice.list()
	if n := left("ttl > 0"); n < 3590 {
		t.Fatalf("not renewed by using it: %d", n)
	}
	ts.app.db.Exec(`UPDATE sessions SET expires_at = ? WHERE ttl > 0`, now-1)
	if c := alice.do("GET", "/api/bookmarks", nil, nil); c != 401 {
		t.Fatalf("idle too long: status %d", c)
	}
	for _, bad := range []map[string]any{{"signOut": 5}, {"trashDays": -1}, {"linkCheck": "daily"}} {
		alice.must("POST", "/api/login", map[string]string{"username": "alice", "password": "alice-pass"}, nil)
		if c := alice.do("PUT", "/api/me/options", bad, nil); c != 400 {
			t.Fatalf("%v: status %d", bad, c)
		}
	}
}

func TestAutomaticLinkCheck(t *testing.T) {
	ts := newTestServer(t)
	_, alice, _ := ts.setup()
	site := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.URL.Path == "/gone" {
			w.WriteHeader(404)
		}
	}))
	alice.addBookmark("Gone", site.URL+"/gone", nil)
	ok := alice.addBookmark("Fine", site.URL+"/fine", nil)
	links := func() map[string]int {
		m := map[string]int{}
		for _, b := range alice.list().Bookmarks {
			m[b.Name] = b.Link
		}
		return m
	}
	now := time.Now()
	ts.app.dueLinkChecks(now)
	if m := links(); m["Gone"] != 0 {
		t.Fatalf("off by default: %v", m)
	}
	alice.must("PUT", "/api/me/options", map[string]any{"linkCheck": "weekly"}, nil)
	ts.app.dueLinkChecks(now)
	if m := links(); m["Gone"] != linkBroken || m["Fine"] != linkOK {
		t.Fatalf("checked: %v", m)
	}
	// Not again before a week, and an offline server doesn't mark everything broken.
	ts.app.db.Exec(`UPDATE bookmarks SET link_status = 0`)
	ts.app.dueLinkChecks(now.Add(6 * day))
	if m := links(); m["Fine"] != 0 {
		t.Fatalf("too early: %v", m)
	}
	site.Close()
	ts.app.dueLinkChecks(now.Add(8 * day))
	if m := links(); m["Fine"] != 0 || m["Gone"] != 0 {
		t.Fatalf("offline: %v", m)
	}
	_ = ok
}

func TestDuplicatesKeepFavoritesAndAppRoutes(t *testing.T) {
	same := [][2]string{{"https://www.a.example/x/#top", "http://a.example/x"}, {"https://a.example/x#:~:text=a/b", "https://a.example/x"}}
	for _, p := range same {
		if normURL(p[0]) != normURL(p[1]) {
			t.Errorf("%v must be the same", p)
		}
	}
	if normURL("https://a.example/#/mail") == normURL("https://a.example/#/calendar") {
		t.Error("app routes must differ")
	}
	ts := newTestServer(t)
	_, alice, _ := ts.setup()
	a := alice.addBookmark("First", "https://a.example/", nil)
	b := alice.addBookmark("Starred", "https://a.example/#top", nil)
	alice.must("POST", "/api/bookmarks/bulk", map[string]any{"ids": []int64{b.ID}, "action": "pin"}, nil)
	alice.must("POST", "/api/dedupe", map[string]string{"mode": "all"}, nil)
	if l := alice.list(); len(l.Bookmarks) != 1 || l.Bookmarks[0].Name != "Starred" {
		t.Fatalf("kept %+v", l.Bookmarks)
	}
	// With the rule on, the extra copy can't come back from the trash.
	alice.must("PUT", "/api/me", map[string]string{"dedupe": "all"}, nil)
	if c := alice.do("POST", fmt.Sprintf("/api/bookmarks/%d/restore", a.ID), nil, nil); c != 409 {
		t.Fatalf("restore: status %d", c)
	}
	var r struct{ Changed, Skipped int }
	alice.must("POST", "/api/bookmarks/bulk", map[string]any{"ids": []int64{a.ID}, "action": "restore"}, &r)
	if r.Changed != 0 || r.Skipped != 1 {
		t.Fatalf("bulk restore: %+v", r)
	}
}

func TestExportAndImportKeepEverything(t *testing.T) {
	ts := newTestServer(t)
	admin, alice, uid := ts.setup()
	b := alice.addBookmark("A", "https://a.example/", nil)
	alice.addBookmark("B", "https://b.example/", nil)
	alice.must("POST", "/api/bookmarks/bulk", map[string]any{"ids": []int64{b.ID}, "action": "pin"}, nil)
	alice.must("POST", "/api/tags", map[string]any{"add": "red", "color": "#ff0000"}, nil)
	alice.must("PUT", "/api/smart", map[string]any{"folders": []SmartFolder{{ID: 1, Name: "S", Query: "x"}}}, nil)
	ts.app.db.Exec(`INSERT INTO page_copies(bookmark_id, user_id, title, body, size, saved_at) VALUES (?, ?, 'T', 'the "text"', 11, 5)`, b.ID, uid)
	var ex struct {
		Tags      []string
		TagColors map[string]string
		Smart     []SmartFolder
		Bookmarks []exportBookmark
	}
	alice.must("GET", "/api/export", nil, &ex)
	if ex.Bookmarks[0].Copy != nil {
		t.Fatal("page text only when asked for")
	}
	alice.must("GET", "/api/export?copies=1", nil, &ex)
	if len(ex.Bookmarks) != 2 || !ex.Bookmarks[0].Pinned || ex.Bookmarks[0].Copy == nil || len(ex.Smart) != 1 || ex.TagColors["red"] != "#ff0000" {
		t.Fatalf("export: %+v", ex)
	}
	in := map[string]any{"items": ex.Bookmarks, "savedTags": ex.Tags, "tagColors": ex.TagColors, "smart": ex.Smart,
		"folders": []map[string]any{{"path": []string{"Zoo"}, "color": "#00ff00", "icon": "star"}, {"path": []string{"Art"}, "color": "bad"}}}
	for range 2 { // a second import adds no second smart folder
		admin.must("POST", "/api/import", in, nil)
	}
	l := admin.list()
	var text string
	ts.app.db.QueryRow(`SELECT c.body FROM page_copies c JOIN bookmarks b ON b.id = c.bookmark_id WHERE b.user_id <> ? LIMIT 1`, uid).Scan(&text)
	var color, icon string
	ts.app.db.QueryRow(`SELECT color, icon FROM folders WHERE name = 'Zoo'`).Scan(&color, &icon)
	if len(l.Smart) != 1 || l.TagColors["red"] != "#ff0000" || len(l.Tags) != 1 || text != `the "text"` || color != "#00ff00" || icon != "star" ||
		len(l.Folders) != 2 || l.Folders[0].Name != "Zoo" {
		t.Fatalf("import: %+v text %q color %q icon %q", l, text, color, icon)
	}
	pinned := 0
	for _, b := range l.Bookmarks {
		if b.Pinned {
			pinned++
		}
	}
	if pinned != 2 {
		t.Fatalf("%d favorites", pinned)
	}
}

func TestCopyQueueHoldsEachCrumbOnce(t *testing.T) {
	ts := newTestServer(t)
	_, alice, uid := ts.setup()
	alice.addBookmark("A", "https://a.example/", nil)
	alice.addBookmark("B", "https://b.example/", nil)
	ts.app.copies = newCopyQueue() // nobody works on it: everything stays waiting
	var r struct{ Queued, Waiting int }
	alice.must("POST", "/api/copies/all", nil, &r)
	if r.Queued != 2 {
		t.Fatalf("first: %+v", r)
	}
	alice.must("POST", "/api/copies/all", nil, &r)
	if r.Queued != 0 || r.Waiting != 2 {
		t.Fatalf("second: %+v", r)
	}
	j := <-ts.app.copies.ch
	ts.app.copies.next(j)
	if n := ts.app.copies.left(uid); n != 2 {
		t.Fatalf("the one being saved still counts: %d", n)
	}
	ts.app.copies.next(copyJob{})
	if n := ts.app.copies.left(uid); n != 1 {
		t.Fatalf("left %d", n)
	}
}

func TestSharedNetworkIsNotFetched(t *testing.T) {
	allowLocalFetch = false
	for _, a := range []string{"100.64.0.1:80", "100.127.1.1:80", "0.1.2.3:80", "[64:ff9b::a00:1]:80"} {
		if publicOnly("tcp", a, nil) == nil {
			t.Errorf("%s must be refused", a)
		}
	}
	for _, a := range []string{"100.128.0.1:80", "1.1.1.1:443", "[2606:4700::1111]:443"} {
		if err := publicOnly("tcp", a, nil); err != nil {
			t.Errorf("%s: %v", a, err)
		}
	}
}
