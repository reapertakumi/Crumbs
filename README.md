<p align="center">
  <img src="web/icon.svg" width="96" alt="Crumbs logo: a bitten cookie and its crumbs">
</p>

<h1 align="center">Crumbs</h1>

<p align="center">
  Your bookmarks as a wall of pictures, kept safe on your own server.<br>
  One small Docker container · encrypted database · runs great on a Raspberry Pi
</p>

<p align="center">
  <a href="https://reapertakumi.github.io/Crumbs/"><b>▶ Try the live demo</b></a> ·
  <a href="https://github.com/reapertakumi/Crumbs/releases/latest">Download</a> ·
  <a href="https://chromewebstore.google.com/detail/crumbs/jaibbgbglgbajgpdafmfnfjebjomhobo">Chrome extension</a>
</p>

<p align="center">
  <img src="docs/screenshots/home.png" alt="Crumbs Home: stats, a chart of crumbs added each month, the newest crumbs and a grid of picture cards" width="900">
</p>

<p align="center">
  <a href="#screenshots">Screenshots</a> ·
  <a href="#quick-start">Quick start</a> ·
  <a href="#browser-extension">Browser extension</a> ·
  <a href="#android-app">Android app</a> ·
  <a href="#features">Features</a> ·
  <a href="#documentation">Documentation</a> ·
  <a href="#how-to-find-crumbs-on-the-internet">The crumb story</a> ·
  <a href="CHANGELOG.md">Changelog</a>
</p>

---

## Screenshots

| | |
| --- | --- |
| <img src="docs/screenshots/folder.png" alt="A folder of crumbs as picture cards"> | <img src="docs/screenshots/saved-text.png" alt="The saved text copy of a page, shown as formatted Markdown"> |
| A folder of crumbs | Saved text copy, readable even if the site goes away |
| <img src="docs/screenshots/light.png" alt="Crumbs in the light theme"> | <img src="docs/screenshots/settings.png" alt="Settings with tabs for Appearance, Behavior, Maintenance, Shortcuts and Reset"> |
| Light theme | Settings |

<p align="center"><img src="docs/screenshots/phone.png" alt="Crumbs Home on a phone" width="260"><br><sub>On a phone</sub></p>

The [live demo](https://reapertakumi.github.io/Crumbs/) runs entirely in your browser: nothing is sent anywhere,
and **Reset demo** brings back the sample crumbs. Admin, backups and import need a real install.

---

## Quick start

On a Raspberry Pi 5 with Raspberry Pi OS (64-bit) and Docker installed:

```bash
git clone https://github.com/reapertakumi/Crumbs.git && cd Crumbs

# Optional: a database key so Crumbs unlocks itself at start (save the printed key!)
KEY=$(openssl rand -base64 32); printf 'CRUMBS_DB_KEY=%s\n' "$KEY" > .env; chmod 600 .env; echo "$KEY"

docker compose pull
docker compose up -d
```

Then open `https://<pi-address>:9443` (accept the certificate warning once) or `http://<pi-address>:9099`.
If you skipped the key, choose one on the Unlock page. The first account you create is the admin.

**Other devices:** the same image runs on 64-bit ARM (Pi 3/4/5, Apple Silicon), regular PCs and servers
(x86-64), 32-bit Pis (ARMv6/ARMv7), old 32-bit PCs and RISC-V boards. On Windows and macOS use Docker Desktop,
or download the plain program for your system from the [latest release](https://github.com/reapertakumi/Crumbs/releases/latest)
and run it: it keeps its data in a `data` folder next to it. On 32-bit and RISC-V the database runs slower.

**Updating:** `docker compose pull && docker compose up -d`. The step-by-step guide is in
**[docs/install.md](docs/install.md)**.

---

## Browser extension

Save the page you're on with one click: thumbnail, favicon, name, link, folder and description.

<p>
  <a href="https://chromewebstore.google.com/detail/crumbs/jaibbgbglgbajgpdafmfnfjebjomhobo"><b>Add to Chrome</b></a> (Chrome Web Store) ·
  <a href="https://github.com/reapertakumi/Crumbs-Extension">Source code</a> ·
  <a href="https://github.com/reapertakumi/Crumbs-Extension/releases/latest">Latest release</a>
</p>

Connect it to your Pi once with your Crumbs address and sign-in. See
[docs/using.md](docs/using.md#browser-extension).

---

## Android app

Your Crumbs in an app, plus **Share → Crumbs** from any app on your phone (Chrome, YouTube, Reddit, …).

<p>
  <a href="https://github.com/reapertakumi/Crumbs-Android/releases/latest"><b>Download the APK</b></a> (latest release) ·
  <a href="https://github.com/reapertakumi/Crumbs-Android">Source code</a>
</p>

- Saves offline first and syncs to your Pi when it's reachable, at home or over Tailscale.
- Quick editor with thumbnail, folder, tags and description, or instant save with one tap.
- Works with the encrypted database and HTTPS, stays signed in for a year, and updates itself from GitHub.
- About 70 KB, with no tracking and no Google services.

---

## Features

### Your crumbs
- **A visual grid.** Every bookmark is a card with a thumbnail, favicon, name, site, description and tags.
- **Filled in for you.** Paste a link and Crumbs takes the page's title (the one on the browser tab), description,
  favicon and preview picture. YouTube links get the video title, channel and thumbnail.
- **Search links look like searches.** A saved Google, YouTube, Bing, DuckDuckGo, Amazon, Reddit or GitHub search
  shows the site's icon and name with the words you searched.
- **Your own pictures.** Upload, paste (Ctrl+V) or drag in any image, like a screenshot.
- **Refresh.** Get a new preview, title or description for one crumb, a selection, or everything. Pictures you set
  yourself are kept.

### Keeping them tidy
- **Folders and subfolders** in a sidebar tree, each with its own color and icon. Drag to reorder or nest them.
  Crumbs without a folder sit in **Uncategorized**.
- **Tags** with their own sidebar list. Rename or remove them, and search with `#tag`.
- **Select many at once.** Drag a box, tick cards, Shift-click a range or press Ctrl+A. Then move, copy, tag,
  refresh or trash them, or drag them onto a folder, tag or the Trash.
- **Instant search** (press `/`) across name, link, description and folder. **Sort** by title, created, updated,
  link, description or folder.
- **Trash** with Undo, emptied after 30 days, or any time you pick in Settings (or never).
- **No duplicates** (optional): a link only once everywhere, or only once per folder.
- **Broken link checker** that marks dead links with a **Broken** badge. Run it yourself, or weekly or monthly by itself.
- **Saved page copies.** When you save a crumb, the server keeps the text of the page as Markdown (headings, lists, links). Turn it off in Settings, or save the text of older crumbs later. If the site dies,
  clicking the crumb opens the copy instead. Search also finds words inside the copies. Copies count toward the
  storage limit, and an admin can turn them off per user.
- **Bulk edit:** select crumbs, then change their folder, add or remove tags and replace the description at once.
- **Undo history:** in the profile menu, your last 10 actions (moves, tags, favorites, edits,
  trash, bulk edits), each with its own Undo.

### Bringing them in and out
- **Import** from any browser's bookmark file (.html), Chrome or Crumbs .json, .csv (Pocket, Raindrop, …),
  Markdown or a plain list of links. Folders and tags are kept.
- After an import, thumbnails and favicons are fetched for you, with 3 retries. You can review anything that
  was skipped and keep it anyway.
- **Export** to the same formats. The Crumbs `.json` holds everything: favorites, folder and tag colors, smart folders and saved page text.

### Your look
- 19 **app styles**, picked from small drawings: **Classic**, **Studio**, **Google**, **Dashboard** and 15 more, from a sortable table and a timeline to picture walls. The pen on each one changes its colors, font, corners, cards and spacing. Some have a side menu, others have the menu in the header. **Light, dark or system** theme, many color palettes and accent colors.
- Four looks for the **Home panels**: Quiet, Pictures, Overview and Tabs.
- Four **layouts**: Grid, Gallery, List and Compact. A **size slider** (or Ctrl + scroll) makes cards bigger or
  smaller.
- **Backgrounds:** plain (in any color you pick), dots, grid, lines, checks or your own photo.
- **Profiles** with a display name and a picture: a letter, one of 29 icons, or your own photo.
- **Settings follow your account:** style, theme, colors and layout are the same on every device you sign in on.
  Card size and sidebar width stay per device.

### Accounts and admin
- Usernames and passwords, stored as salted PBKDF2-SHA256 hashes. Every user has their own crumbs.
- The first account is the admin. Admins can open **registration**, turn on **no-login mode** for a home network,
  and for each user rename them, change their picture, set a **storage limit**, make them admin, **block** them,
  reset their password, import or export their crumbs, or delete them.

### Safe on your Pi
- **Encrypted database** (Adiantum). The key lives in `.env`, or you type it after each start.
  See [docs/encryption.md](docs/encryption.md).
- **HTTP and HTTPS side by side**, with a self-made or your own certificate. See [docs/https.md](docs/https.md).
- **Daily encrypted backups** at 3:00 with the newest 7 kept (pick your own time and number in Admin), plus **Back up now**, downloads and deleting in Admin.
- **Sign-ups closed by default:** the first visit creates the admin, then only the admin can open registration.
  Logins and sign-ups are rate limited. Settings has how long a device stays signed in without being used.
- **Health check:** `GET /healthz`, used by the image's Docker `HEALTHCHECK`, so `docker ps` and Portainer show
  *healthy*. Point an uptime monitor at it too.
- **Light:** one Go binary and SQLite in a `scratch` container, capped at 128 MB of RAM. Thumbnails are made by
  your browser, stored on the Pi and cached by the browser for fast loading.

---

## Documentation

| Guide | What's in it |
| ----- | ------------ |
| [Install](docs/install.md) | Docker, the folder, the database key, first start |
| [Using Crumbs](docs/using.md) | Adding crumbs, the header, browser extension, bookmarklet, no-login mode, thumbnails |
| [Encryption](docs/encryption.md) | What's encrypted, the key, `.env` or unlocking by hand, converting an older database |
| [HTTPS](docs/https.md) | HTTP and HTTPS side by side, the certificate, HTTPS only |
| [Backups & updates](docs/backups.md) | Nightly backups, restoring, exporting, updating, going back to an older version |
| [Configuration](docs/configuration.md) | `.env` settings, ports, memory limit |
| [Troubleshooting](docs/troubleshooting.md) | Key not picked up, can't connect, pull denied, missing thumbnails |
| [API](docs/api.md) | Every endpoint, for scripts and the browser extension |
| [Security](SECURITY.md) | Reporting a problem privately, what Crumbs protects |

---

## How to find crumbs on the internet

Hansel and Gretel dropped breadcrumbs so they could find their way home.
Then the birds ate them. You know how that story goes.

The internet works the same way. Every day you walk through the forest and
drop crumbs everywhere:

- a recipe you will *definitely* cook on Sunday,
- a three-hour video essay about doorknobs,
- a GitHub repo with four stars that fixes exactly your problem,
- the one Stack Overflow answer that actually worked, in 2019,
- forty-seven open tabs, each one “for later”.

And then the birds come. The birds are called *“Restore pages?”*, *“Clear
browsing data”*, and the dreaded *“Your browser has been updated”*. By Monday
the trail is gone and you are lost in the woods again, googling the same
thing for the third time.

**Crumbs is the jar.** When you spot a crumb worth keeping, pick it up, drop
it in the jar, and it stays there. Each one gets its picture, its name and a
note. Your Pi keeps the jar on the shelf, so the birds can't get to it.

Finding crumbs is easy. Keeping them is the hard part. Now it isn't.

---

## Project layout

```text
main.go          server start, HTTP + HTTPS, routes
app.go           middleware, who is signed in, login rate limit
crypt.go         the encrypted database: key, unlock, converting older databases
tls.go           HTTPS certificate (self-signed or your own)
db.go            SQLite schema and upgrades
auth.go          sign-in, registration, tokens, password hashing, sessions
users.go         admin user management, storage limits, blocking
bookmarks.go     bookmark CRUD, trash and image storage
folders.go       nested folders, colors, icons, order
bulk.go          actions on many crumbs, tags, delete everything
transfer.go      import / export
dedupe.go        duplicate rules
linkcheck.go     broken link checker
backup.go        daily backups
options.go       Trash days, automatic link check, sign-out time
profile.go       profile pictures
meta.go          title, favicon and preview lookup, YouTube, image relay
copies.go        saved text copies of pages, searching inside them
markdown.go      page HTML to Markdown for the text copies
web/             the front end (plain HTML, CSS and JS, embedded into the binary)
demo/            the GitHub Pages demo: a pretend server in the browser
docs/            the guides and screenshots
.github/         GitHub Actions: tests, images, release binaries, the demo
```

---

<p align="center"><sub>Made for people with too many tabs.</sub></p>
