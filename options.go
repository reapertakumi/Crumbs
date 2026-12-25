package main

import (
	"net/http"
	"sync"
	"time"
)

// Options an account sets for itself in Settings: how long the Trash keeps
// crumbs, whether links are checked by themselves, and how long a device stays
// signed in without being used.

const (
	trashDaysDefault = 30
	trashDaysMax     = 3650
	day              = 24 * time.Hour
	signOutDefault   = 30 * day
	// The browser may keep the cookie this long; the server decides when a
	// sign-in is over.
	cookieTTL = 400 * day
)

// signOutChoices are the times you can pick (the same list is in web/index.html).
var signOutChoices = []time.Duration{time.Hour, day, 7 * day, 30 * day, 90 * day, 365 * day}

var linkEvery = map[string]time.Duration{"weekly": 7 * day, "monthly": 30 * day}

type options struct {
	TrashDays int64  `json:"trashDays"` // 0 = never emptied
	LinkCheck string `json:"linkCheck"` // "", "weekly" or "monthly"
	LinkNext  int64  `json:"linkNext"`  // when the next automatic check is due (0 = soon, or off)
	SignOut   int64  `json:"signOut"`   // seconds without use
}

func (a *App) userOptions(uid int64) options {
	o := options{TrashDays: trashDaysDefault, SignOut: int64(signOutDefault / time.Second)}
	var last int64
	a.db.QueryRow(`SELECT trash_days, link_check, link_last, sign_out FROM users WHERE id = ?`, uid).
		Scan(&o.TrashDays, &o.LinkCheck, &last, &o.SignOut)
	if every := linkEvery[o.LinkCheck]; every > 0 && last > 0 {
		o.LinkNext = last + int64(every/time.Second)
	}
	return o
}

// PUT /api/me/options: only the fields that are sent change.
func (a *App) handleOptions(w http.ResponseWriter, r *http.Request, who *Who) {
	if who.Guest {
		jsonErr(w, http.StatusForbidden, "sign in to change this")
		return
	}
	var in struct {
		TrashDays *int64  `json:"trashDays"`
		LinkCheck *string `json:"linkCheck"`
		SignOut   *int64  `json:"signOut"`
	}
	if err := readJSON(w, r, &in); err != nil {
		jsonErr(w, http.StatusBadRequest, "bad request")
		return
	}
	o := a.userOptions(who.ID)
	if in.TrashDays != nil {
		if *in.TrashDays < 0 || *in.TrashDays > trashDaysMax {
			jsonErr(w, http.StatusBadRequest, "pick 1 to 3650 days, or never")
			return
		}
		o.TrashDays = *in.TrashDays
	}
	if in.LinkCheck != nil {
		if *in.LinkCheck != "" && linkEvery[*in.LinkCheck] == 0 {
			jsonErr(w, http.StatusBadRequest, "pick off, weekly or monthly")
			return
		}
		o.LinkCheck = *in.LinkCheck
	}
	if in.SignOut != nil {
		ok := false
		for _, d := range signOutChoices {
			ok = ok || *in.SignOut == int64(d/time.Second)
		}
		if !ok {
			jsonErr(w, http.StatusBadRequest, "pick one of the times in the list")
			return
		}
		o.SignOut = *in.SignOut
	}
	if !a.mustExec(w, `UPDATE users SET trash_days = ?, link_check = ?, sign_out = ? WHERE id = ?`, o.TrashDays, o.LinkCheck, o.SignOut, who.ID) {
		return
	}
	if in.SignOut != nil {
		// Every signed-in browser follows the new time. API tokens (ttl 0) don't,
		// and neither does a sign-in from before this setting, except this one.
		token := ""
		if _, isAPI := bearerToken(r); !isAPI {
			token = a.currentToken(r)
		}
		if !a.mustExec(w, `UPDATE sessions SET ttl = ?, expires_at = ? WHERE user_id = ? AND (ttl > 0 OR token_hash = ?)`,
			o.SignOut, time.Now().Unix()+o.SignOut, who.ID, tokenHash(token)) {
			return
		}
		if token != "" {
			setSessionCookie(w, r, token)
		}
	}
	writeJSON(w, http.StatusOK, a.userOptions(who.ID))
}

// touched remembers when a sign-in was last renewed, so a page full of
// thumbnails doesn't renew it a hundred times.
var touched sync.Map // token hash -> unix seconds

// touchSession starts the "signed out after" time over, because it's in use.
func (a *App) touchSession(token string) {
	h, now := tokenHash(token), time.Now().Unix()
	if last, ok := touched.Load(h); ok && now-last.(int64) < 60 {
		return
	}
	touched.Store(h, now)
	a.db.Exec(`UPDATE sessions SET expires_at = ? + ttl WHERE token_hash = ? AND ttl > 0 AND expires_at < ? + ttl`, now, h, now)
}

// linkLoop runs the automatic link checks, one account after the other.
func (a *App) linkLoop() {
	for wait := time.Minute; ; wait = 15 * time.Minute {
		time.Sleep(wait)
		a.dueLinkChecks(time.Now())
	}
}

func (a *App) dueLinkChecks(now time.Time) {
	type due struct {
		uid, last int64
		every     string
	}
	var list []due
	rows, err := a.db.Query(`SELECT id, link_check, link_last FROM users WHERE link_check <> '' AND blocked = 0`)
	if err != nil {
		return
	}
	for rows.Next() {
		var d due
		if rows.Scan(&d.uid, &d.every, &d.last) == nil && linkEvery[d.every] > 0 && now.Unix() >= d.last+int64(linkEvery[d.every]/time.Second) {
			list = append(list, d)
		}
	}
	rows.Close()
	for _, d := range list {
		a.checkLinks(d.uid, true)
	}
}
