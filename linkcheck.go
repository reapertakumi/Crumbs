package main

import (
	"context"
	"errors"
	"net"
	"net/http"
	"strings"
	"sync"
	"time"
)

// Broken link checker. Runs when a user presses "Check now", or every
// week or month if they turned that on:
// the Pi visits each of their links (4 at a time) and stores the result.

type linkJob struct {
	Running  bool  `json:"running"`
	Done     int   `json:"done"`
	Total    int   `json:"total"`
	Broken   int   `json:"broken"`
	Finished int64 `json:"finished,omitempty"`
}

type linkJobs struct {
	mu   sync.Mutex
	jobs map[int64]*linkJob
}

func (j *linkJobs) get(uid int64) linkJob {
	j.mu.Lock()
	defer j.mu.Unlock()
	if job := j.jobs[uid]; job != nil {
		return *job
	}
	return linkJob{}
}

const (
	linkUnknown = 0
	linkOK      = 1
	linkBroken  = 2
)

// checkLink returns linkOK or linkBroken with a short reason.
func checkLink(raw string) (int, string) {
	ctx, cancel := context.WithTimeout(context.Background(), 15*time.Second)
	defer cancel()
	do := func(method string) (*http.Response, error) {
		req, err := http.NewRequestWithContext(ctx, method, raw, nil)
		if err != nil {
			return nil, err
		}
		req.Header.Set("User-Agent", userAgent)
		req.Header.Set("Accept", "text/html,*/*;q=0.8")
		return fetchClient.Do(req)
	}
	resp, err := do(http.MethodHead)
	// Many sites don't answer HEAD properly; ask again with GET (body not read).
	if err != nil || resp.StatusCode == 400 || resp.StatusCode == 403 || resp.StatusCode == 404 ||
		resp.StatusCode == 405 || resp.StatusCode == 501 || resp.StatusCode >= 500 {
		if resp != nil {
			resp.Body.Close()
		}
		resp, err = do(http.MethodGet)
	}
	if errors.Is(err, errLocalAddr) {
		return linkUnknown, "" // not checked: the server doesn't visit its own network
	}
	if err != nil {
		return linkBroken, linkErrorText(err)
	}
	resp.Body.Close()
	switch c := resp.StatusCode; {
	case c == 404 || c == 410:
		return linkBroken, "Page not found (" + resp.Status + ")"
	case c >= 500:
		return linkBroken, "Server error (" + resp.Status + ")"
	default:
		// 2xx/3xx work; 401/403/429 mean "the site is there but won't talk to bots".
		return linkOK, ""
	}
}

func linkErrorText(err error) string {
	var dns *net.DNSError
	switch {
	case errors.As(err, &dns):
		return "Site not found"
	case errors.Is(err, context.DeadlineExceeded) || strings.Contains(err.Error(), "Timeout"):
		return "No answer (timed out)"
	case strings.Contains(err.Error(), "refused"):
		return "Connection refused"
	case strings.Contains(err.Error(), "redirects"):
		return "Too many redirects"
	case strings.Contains(err.Error(), "certificate"):
		return "Bad security certificate"
	}
	return "Can't connect"
}

func (a *App) handleLinkStatus(w http.ResponseWriter, r *http.Request, who *Who) {
	writeJSON(w, http.StatusOK, a.links.get(who.ID))
}

func (a *App) handleLinkCheck(w http.ResponseWriter, r *http.Request, who *Who) {
	started := make(chan struct{})
	go a.checkLinksThen(who.ID, false, func() { close(started) })
	<-started
	writeJSON(w, http.StatusOK, a.links.get(who.ID))
}

func (a *App) checkLinks(uid int64, auto bool) { a.checkLinksThen(uid, auto, func() {}) }

// checkLinksThen checks every link of one account and returns when that's done;
// started is called once the job shows up in its status. An automatic check
// that can't reach a single site changes nothing: that's the Pi being offline,
// not every link being broken.
func (a *App) checkLinksThen(uid int64, auto bool, started func()) {
	list := a.activeBookmarks(uid)
	a.links.mu.Lock()
	if job := a.links.jobs[uid]; job != nil && job.Running {
		a.links.mu.Unlock()
		started()
		return
	}
	job := &linkJob{Running: true, Total: len(list)}
	a.links.jobs[uid] = job
	a.links.mu.Unlock()
	started()

	type result struct {
		b      dupRow
		status int
		msg    string
	}
	save := func(r result) {
		// Not when the link was changed while it was being checked.
		a.db.Exec(`UPDATE bookmarks SET link_status = ?, link_error = ?, link_checked = ? WHERE id = ? AND url = ?`,
			r.status, r.msg, time.Now().Unix(), r.b.id, r.b.url)
	}
	var held []result // of an automatic check, until one link worked
	worked := 0
	queue := make(chan dupRow)
	var wg sync.WaitGroup
	for i := 0; i < 4; i++ {
		wg.Add(1)
		go func() {
			defer wg.Done()
			for b := range queue {
				status, msg := checkLink(b.url)
				r := result{b, status, msg}
				a.links.mu.Lock()
				job.Done++
				switch status {
				case linkBroken:
					job.Broken++
				case linkOK:
					worked++
				}
				if auto {
					held = append(held, r)
				}
				a.links.mu.Unlock()
				if !auto {
					save(r)
				}
			}
		}()
	}
	for _, b := range list {
		queue <- b
	}
	close(queue)
	wg.Wait()
	offline := auto && worked == 0 && job.Broken > 0
	if !offline {
		for _, r := range held {
			save(r)
		}
		a.db.Exec(`UPDATE users SET link_last = ? WHERE id = ?`, time.Now().Unix(), uid)
	}
	a.links.mu.Lock()
	job.Running = false
	if offline {
		delete(a.links.jobs, uid)
	} else {
		job.Finished = time.Now().Unix()
	}
	a.links.mu.Unlock()
}
