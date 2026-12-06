package main

import (
	"context"
	"encoding/base64"
	"errors"
	"io"
	"mime"
	"net/http"
	"net/url"
	"os"
	"os/exec"
	"path/filepath"
	"regexp"
	"strings"
	"sync"
	"time"
)

// Full page saves: besides the readable text, a crumb can keep the whole
// page (one self-contained HTML file with its styles and pictures packed
// inside, scripts removed) or a screenshot of it. Which one is saved is a
// per-account setting, separately for new crumbs and for imports.

const (
	copyNone = "none"
	copyText = "text"
	copyPage = "page"
	copyShot = "shot"
)

func validCopyMode(m string) bool {
	return m == copyNone || m == copyText || m == copyPage || m == copyShot
}

// Limits for one full page save, so a heavy site can't fill the Pi.
const (
	maxArchiveTotal  = 12 << 20 // whole saved file
	maxArchiveAsset  = 2 << 20  // one picture or font
	maxArchiveCSS    = 1 << 20  // one stylesheet
	maxArchiveImages = 80
	maxArchiveSheets = 12
	maxShotBytes     = 6 << 20
)

var (
	reScriptBlock = regexp.MustCompile(`(?is)<(script|noscript|iframe|object|embed|frame|frameset|applet)\b.*?</(script|noscript|iframe|object|embed|frame|frameset|applet)\s*>`)
	reScriptOne   = regexp.MustCompile(`(?is)<(script|iframe|object|embed|frame|base|link\s[^>]*rel=["']?(?:preload|prefetch|modulepreload|manifest|dns-prefetch|preconnect)["']?)[^>]*/?>`)
	reOnAttr      = regexp.MustCompile(`(?is)\s+on[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)`)
	reJSURL       = regexp.MustCompile(`(?i)(href|src|action)\s*=\s*(["']?)\s*javascript:[^"'>\s]*`)
	reMetaRefresh = regexp.MustCompile(`(?is)<meta[^>]+http-equiv=["']?(refresh|content-security-policy)["']?[^>]*>`)
	reStylesheet  = regexp.MustCompile(`(?is)<link\b[^>]*>`)
	reImgTag      = regexp.MustCompile(`(?is)<(img|source|input|video)\b[^>]*>`)
	reAttr        = regexp.MustCompile(`(?is)\s([a-z:-]+)\s*=\s*("([^"]*)"|'([^']*)'|([^\s>]+))`)
	reCSSURL      = regexp.MustCompile(`(?i)url\(\s*(["']?)([^"')]+)(["']?)\s*\)`)
	reCSSImport   = regexp.MustCompile(`(?i)@import\s+(?:url\()?\s*["']?([^"')\s;]+)["']?\s*\)?[^;]*;`)
	reStyleBlock  = regexp.MustCompile(`(?is)(<style\b[^>]*>)(.*?)(</style\s*>)`)
	reStyleAttr   = regexp.MustCompile(`(?is)\sstyle\s*=\s*("([^"]*)"|'([^']*)')`)
	reHeadOpen    = regexp.MustCompile(`(?is)<head\b[^>]*>`)
)

// archiver packs one page and keeps a running total of what it added.
type archiver struct {
	ctx    context.Context
	base   *url.URL
	total  int
	images int
	cache  map[string]string // url -> data: URI ("" when skipped)
}

func attrs(tag string) map[string]string {
	m := map[string]string{}
	for _, a := range reAttr.FindAllStringSubmatch(tag, -1) {
		v := a[3]
		if v == "" {
			v = a[4]
		}
		if v == "" {
			v = a[5]
		}
		m[strings.ToLower(a[1])] = v
	}
	return m
}

func (ar *archiver) resolve(ref string) (*url.URL, bool) {
	ref = strings.TrimSpace(htmlUnescapeAttr(ref))
	if ref == "" || strings.HasPrefix(ref, "data:") || strings.HasPrefix(ref, "#") {
		return nil, false
	}
	u, err := ar.base.Parse(ref)
	if err != nil || (u.Scheme != "http" && u.Scheme != "https") {
		return nil, false
	}
	return u, true
}

// firstSrc is the first link in a srcset ("a.jpg 1x, b.jpg 2x").
func firstSrc(set string) string {
	for _, part := range strings.Split(set, ",") {
		if f := strings.Fields(part); len(f) > 0 {
			return f[0]
		}
	}
	return ""
}

func htmlUnescapeAttr(s string) string { return strings.ReplaceAll(s, "&amp;", "&") }

// fetch gets one asset, or nil when it is too big or the budget is spent.
func (ar *archiver) fetch(u *url.URL, limit int, accept string) ([]byte, string) {
	if ar.total >= maxArchiveTotal {
		return nil, ""
	}
	if _, err := parseHTTPURL(u.String()); err != nil {
		return nil, ""
	}
	ctx, cancel := context.WithTimeout(ar.ctx, 10*time.Second)
	defer cancel()
	req, err := newGet(ctx, u.String(), accept)
	if err != nil {
		return nil, ""
	}
	resp, err := fetchClient.Do(req)
	if err != nil {
		return nil, ""
	}
	defer resp.Body.Close()
	if resp.StatusCode >= 400 {
		return nil, ""
	}
	body, err := io.ReadAll(io.LimitReader(resp.Body, int64(limit)+1))
	if err != nil || len(body) > limit || len(body) == 0 {
		return nil, ""
	}
	ct, _, _ := mime.ParseMediaType(resp.Header.Get("Content-Type"))
	if ct == "" || ct == "application/octet-stream" {
		ct = http.DetectContentType(body)
		if i := strings.Index(ct, ";"); i > 0 {
			ct = ct[:i]
		}
	}
	return body, ct
}

// dataURI packs a picture or font; SVGs are kept too (they can't run
// scripts inside an <img> or a CSS url()).
func (ar *archiver) dataURI(u *url.URL) string {
	key := u.String()
	if v, ok := ar.cache[key]; ok {
		return v
	}
	ar.cache[key] = ""
	body, ct := ar.fetch(u, maxArchiveAsset, "image/avif,image/webp,image/*,font/*,*/*;q=0.5")
	if body == nil {
		return ""
	}
	ok := strings.HasPrefix(ct, "image/") || strings.HasPrefix(ct, "font/") || strings.Contains(ct, "font")
	if !ok {
		return ""
	}
	v := "data:" + ct + ";base64," + base64.StdEncoding.EncodeToString(body)
	if ar.total+len(v) > maxArchiveTotal {
		return ""
	}
	ar.total += len(v)
	ar.cache[key] = v
	return v
}

// css packs the url()s inside a stylesheet (relative to where it came from).
func (ar *archiver) css(sheet string, from *url.URL, depth int) string {
	sheet = reCSSImport.ReplaceAllStringFunc(sheet, func(m string) string {
		sub := reCSSImport.FindStringSubmatch(m)
		u, err := from.Parse(sub[1])
		if err != nil || depth > 1 {
			return ""
		}
		body, _ := ar.fetch(u, maxArchiveCSS, "text/css,*/*;q=0.1")
		if body == nil {
			return ""
		}
		ar.total += len(body)
		return ar.css(string(body), u, depth+1)
	})
	return reCSSURL.ReplaceAllStringFunc(sheet, func(m string) string {
		sub := reCSSURL.FindStringSubmatch(m)
		ref := strings.TrimSpace(sub[2])
		if strings.HasPrefix(ref, "data:") || strings.HasPrefix(ref, "#") {
			return m
		}
		u, err := from.Parse(ref)
		if err != nil || (u.Scheme != "http" && u.Scheme != "https") {
			return "url()"
		}
		if v := ar.dataURI(u); v != "" {
			return `url("` + v + `")`
		}
		return "url()"
	})
}

// archivePage turns a fetched page into one self-contained HTML file.
func archivePage(ctx context.Context, doc string, pageURL *url.URL) string {
	ar := &archiver{ctx: ctx, base: pageURL, cache: map[string]string{}}
	s := reComment.ReplaceAllString(doc, "")
	s = reScriptBlock.ReplaceAllString(s, "")
	s = reScriptOne.ReplaceAllString(s, "")
	s = reMetaRefresh.ReplaceAllString(s, "")
	s = reOnAttr.ReplaceAllString(s, "")
	s = reJSURL.ReplaceAllString(s, `$1=$2#`)

	// Stylesheets become <style> blocks.
	sheets := 0
	s = reStylesheet.ReplaceAllStringFunc(s, func(tag string) string {
		a := attrs(tag)
		rel := strings.ToLower(a["rel"])
		if strings.Contains(rel, "icon") {
			if u, ok := ar.resolve(a["href"]); ok {
				if v := ar.dataURI(u); v != "" {
					return `<link rel="icon" href="` + v + `">`
				}
			}
			return ""
		}
		if !strings.Contains(rel, "stylesheet") || sheets >= maxArchiveSheets {
			return ""
		}
		u, ok := ar.resolve(a["href"])
		if !ok {
			return ""
		}
		body, _ := ar.fetch(u, maxArchiveCSS, "text/css,*/*;q=0.1")
		if body == nil {
			return ""
		}
		sheets++
		ar.total += len(body)
		media := ""
		if m := a["media"]; m != "" {
			media = ` media="` + strings.ReplaceAll(m, `"`, "") + `"`
		}
		return "<style" + media + ">" + strings.ReplaceAll(ar.css(string(body), u, 0), "</style", "<\\/style") + "</style>"
	})
	s = reStyleBlock.ReplaceAllStringFunc(s, func(m string) string {
		p := reStyleBlock.FindStringSubmatch(m)
		return p[1] + ar.css(p[2], pageURL, 0) + p[3]
	})
	s = reStyleAttr.ReplaceAllStringFunc(s, func(m string) string {
		if !strings.Contains(strings.ToLower(m), "url(") {
			return m
		}
		p := reStyleAttr.FindStringSubmatch(m)
		v := p[2]
		if v == "" {
			v = p[3]
		}
		return ` style="` + strings.ReplaceAll(ar.css(htmlUnescapeAttr(v), pageURL, 0), `"`, "'") + `"`
	})

	// Pictures become data: URIs (lazy-loaded ones too).
	s = reImgTag.ReplaceAllStringFunc(s, func(tag string) string {
		a := attrs(tag)
		src := a["src"]
		for _, k := range []string{"data-src", "data-lazy-src", "data-original", "data-url"} {
			if a[k] != "" && (src == "" || strings.HasPrefix(src, "data:")) {
				src = a[k]
			}
		}
		if src == "" {
			src = firstSrc(a["srcset"])
		}
		if src == "" {
			src = firstSrc(a["data-srcset"])
		}
		name := strings.ToLower(tag[1:strings.IndexAny(tag, " \t\r\n/>")])
		// Rebuild the tag with only safe, useful attributes.
		keep := []string{"alt", "width", "height", "class", "id", "style", "title", "type", "media", "sizes"}
		var b strings.Builder
		b.WriteString("<" + name)
		for _, k := range keep {
			if v, ok := a[k]; ok {
				b.WriteString(" " + k + `="` + strings.ReplaceAll(v, `"`, "&quot;") + `"`)
			}
		}
		if name == "video" || name == "input" {
			b.WriteString(">")
			return b.String()
		}
		if u, ok := ar.resolve(src); ok && ar.images < maxArchiveImages {
			if v := ar.dataURI(u); v != "" {
				ar.images++
				attr := "src"
				if name == "source" {
					attr = "srcset"
				}
				b.WriteString(" " + attr + `="` + v + `"`)
			}
		} else if strings.HasPrefix(src, "data:image/") {
			b.WriteString(` src="` + strings.ReplaceAll(src, `"`, "") + `"`)
		}
		b.WriteString(` loading="eager">`)
		return b.String()
	})

	// A small note at the top says what this is.
	note := `<meta charset="utf-8"><meta name="crumbs-saved" content="` + time.Now().UTC().Format(time.RFC3339) + `">` +
		`<style>a[href]{cursor:pointer}</style>`
	if loc := reHeadOpen.FindStringIndex(s); loc != nil {
		s = s[:loc[1]] + note + s[loc[1]:]
	} else {
		s = note + s
	}
	return s
}

// ---- screenshots (needs Chromium in the image; optional) ----

var (
	chromeOnce sync.Once
	chromePath string
	shotMu     sync.Mutex // one browser at a time on a Pi
)

func findChrome() string {
	chromeOnce.Do(func() {
		if p := os.Getenv("CRUMBS_CHROME"); p != "" {
			chromePath = p
			return
		}
		for _, name := range []string{"chromium", "chromium-browser", "google-chrome", "chrome", "headless-shell"} {
			if p, err := exec.LookPath(name); err == nil {
				chromePath = p
				return
			}
		}
	})
	return chromePath
}

func shotsAvailable() bool { return findChrome() != "" }

var errNoChrome = errors.New("screenshots need Chromium, which isn't installed in this image")

// screenshot opens the page in headless Chromium and returns a PNG of its
// top part (1280 px wide, up to 3000 px tall).
func screenshot(ctx context.Context, pageURL string) ([]byte, error) {
	bin := findChrome()
	if bin == "" {
		return nil, errNoChrome
	}
	if _, err := parseHTTPURL(pageURL); err != nil {
		return nil, err
	}
	shotMu.Lock()
	defer shotMu.Unlock()
	dir, err := os.MkdirTemp("", "crumbs-shot-")
	if err != nil {
		return nil, err
	}
	defer os.RemoveAll(dir)
	out := filepath.Join(dir, "shot.png")
	ctx, cancel := context.WithTimeout(ctx, 60*time.Second)
	defer cancel()
	cmd := exec.CommandContext(ctx, bin,
		"--headless=new", "--no-sandbox", "--disable-gpu", "--disable-dev-shm-usage", "--hide-scrollbars",
		"--mute-audio", "--no-first-run", "--disable-extensions", "--disable-background-networking",
		"--user-data-dir="+filepath.Join(dir, "profile"),
		"--user-agent="+userAgent,
		"--window-size=1280,3000", "--virtual-time-budget=10000",
		"--screenshot="+out, pageURL)
	cmd.Env = append(os.Environ(), "HOME="+dir)
	if b, err := cmd.CombinedOutput(); err != nil {
		msg := strings.TrimSpace(string(b))
		if len(msg) > 200 {
			msg = msg[len(msg)-200:]
		}
		return nil, errors.New("chromium failed: " + err.Error() + " " + msg)
	}
	png, err := os.ReadFile(out)
	if err != nil {
		return nil, err
	}
	if len(png) > maxShotBytes {
		return nil, errors.New("the screenshot is too big")
	}
	return png, nil
}

// archiveCtx gives a full page save up to two minutes for all its pictures.
func archiveCtx() context.Context {
	ctx, cancel := context.WithTimeout(context.Background(), 2*time.Minute)
	time.AfterFunc(2*time.Minute, cancel)
	return ctx
}
