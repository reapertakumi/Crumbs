<p align="center">
  <img src="web/icon.svg" width="96" alt="Crumbs logo: a bitten cookie and its crumbs">
</p>

<h1 align="center">Crumbs</h1>

<p align="center">
  <b>A self-hosted bookmark manager that shows your links as pictures.</b><br>
  Save from any browser or phone, find it again in seconds, keep it all on your own server.
</p>

<p align="center">
  <a href="https://github.com/reapertakumi/Crumbs/releases/latest"><img src="https://img.shields.io/github/v/release/reapertakumi/Crumbs?label=release" alt="Latest release"></a>
  <a href="https://github.com/reapertakumi/Crumbs/pkgs/container/crumbs"><img src="https://img.shields.io/badge/docker-ghcr.io-2496ed?logo=docker&logoColor=white" alt="Docker image on ghcr.io"></a>
  <img src="https://img.shields.io/badge/runs%20on-Raspberry%20Pi%20%C2%B7%20NAS%20%C2%B7%20PC-c51a4a" alt="Runs on a Raspberry Pi, NAS or PC">
</p>

<p align="center">
  <a href="https://reapertakumi.github.io/Crumbs/"><b>▶ Live demo</b></a> ·
  <a href="#install"><b>Install</b></a> ·
  <a href="https://github.com/reapertakumi/Crumbs-Android"><b>Android app</b></a> ·
  <a href="https://chromewebstore.google.com/detail/crumbs/jaibbgbglgbajgpdafmfnfjebjomhobo"><b>Chrome extension</b></a> ·
  <a href="#guides">Guides</a> ·
  <a href="CHANGELOG.md">Changelog</a>
</p>

<p align="center">
  <img src="docs/screenshots/home.png" alt="Crumbs, a self-hosted bookmark manager: folders on the left, statistics, the newest bookmarks and a grid of picture cards" width="900">
</p>

Looking for a private place for your links after Pocket, or an alternative to Raindrop.io that runs at home? Crumbs is
one small Docker container with an encrypted database. No cloud, no tracking, no subscription. It was made for a
Raspberry Pi and runs just as well on a NAS, a server or your PC.

## Why Crumbs

- **You recognise links by sight.** Every bookmark gets its preview picture, title and icon by itself.
- **Pages stay readable.** Crumbs keeps a text copy of each page. If the site dies, you open the copy, and search
  finds words inside it.
- **It's everywhere you are.** A web app for every screen, a [Chrome extension](#browser-extension) and a native
  [Android app](#android-app) that works offline.
- **It's yours.** Encrypted database, daily encrypted backups, HTTPS from the first start, and export to formats
  every browser reads.
- **It looks how you like it.** 19 app styles, day and night, any color, and four layouts for phones.
- **It's tiny.** One Go program with SQLite, capped at 128 MB of memory.

## See it

<p align="center">
  <img src="docs/screenshots/styles.png" alt="Nine of the 19 app styles: Studio, Dashboard, Reader, Cinema, Album, Timeline, Start page, Bento and Numbers" width="900"><br>
  <sub>Nine of the 19 app styles. The pen on each one changes its colors, font, corners and cards.</sub>
</p>

<p align="center">
  <img src="docs/screenshots/phones.png" alt="Four phone layouts: bottom bar, search at the bottom, compact list and side menu" width="900"><br>
  <sub>Four layouts on phones: bottom bar, search at the bottom, compact list with swipes, side menu.</sub>
</p>

| | |
| --- | --- |
| <img src="docs/screenshots/folder.png" alt="A folder of bookmarks as picture cards"> | <img src="docs/screenshots/saved-text.png" alt="The saved text copy of a page"> |
| A folder | The saved copy of a page |
| <img src="docs/screenshots/light.png" alt="The Google style by day"> | <img src="docs/screenshots/settings.png" alt="Settings with small drawings of every app style"> |
| By day, in the Google style | Settings |

Try all of it in the **[live demo](https://reapertakumi.github.io/Crumbs/)**. It runs in your browser and sends nothing
anywhere. Admin, backups and import need a real install.

## Install

You need [Docker](https://docs.docker.com/engine/install/).

```bash
git clone https://github.com/reapertakumi/Crumbs.git && cd Crumbs
docker compose up -d
```

Open `https://<server-address>:9443` (your browser asks once about the self-made certificate) or
`http://<server-address>:9099`. Choose a database key, then create your account. The first account is the admin.

**Start without typing the key.** Put it in `.env` before the first start, and keep a copy somewhere safe:

```bash
KEY=$(openssl rand -base64 32); printf 'CRUMBS_DB_KEY=%s\n' "$KEY" > .env; chmod 600 .env; echo "$KEY"
```

**Update:**

```bash
docker compose pull && docker compose up -d
```

| Runs on | |
| --- | --- |
| Raspberry Pi 3, 4, 5 and other 64-bit ARM boards, Apple Silicon | Docker image |
| PCs, servers and NAS (x86-64) | Docker image |
| Older Pis (ARMv6, ARMv7), 32-bit PCs, RISC-V | Docker image, with a slower database |
| Windows, macOS, Linux without Docker | Program from the [latest release](https://github.com/reapertakumi/Crumbs/releases/latest) |

Step by step, with every option: **[docs/install.md](docs/install.md)**.

## Browser extension

One click saves the page you're on, with its picture, icon, title, folder and description.
**[Add to Chrome](https://chromewebstore.google.com/detail/crumbs/jaibbgbglgbajgpdafmfnfjebjomhobo)**
([source](https://github.com/reapertakumi/Crumbs-Extension)). Other browsers can use the
[bookmarklet](docs/using.md).

## Android app

**[Crumbs for Android](https://github.com/reapertakumi/Crumbs-Android)** is a native app. Share a link from any app
and it's in Crumbs. It keeps a full copy on the phone, so everything works offline and syncs when your server is
reachable, at home or over Tailscale. **[Download the APK](https://github.com/reapertakumi/Crumbs-Android/releases/latest)**.

On an iPhone, open Crumbs in Safari and choose **Share → Add to Home Screen**.

## Everything it does

**Saving**
- Paste a link: title, description, icon and preview picture are filled in. YouTube links get the video's title,
  channel and thumbnail. Saved searches look like searches.
- Your own pictures: upload, paste or drag in any image.
- Import from any browser, Chrome, Pocket, Raindrop, `.csv`, Markdown or a plain list of links, with folders and tags.
- Duplicate rules: a link only once everywhere, or once per folder.

**Keeping order**
- Folders in folders, each with its own color and icon. Drag to sort and nest.
- Tags with colors, favorites, and smart folders that fill themselves from a search.
- Select many at once, then move, copy, tag, edit or refresh them together.
- Undo for your last 10 changes, and a Trash that empties when you say so.

**Finding**
- Instant search over names, links, descriptions, folders and the text of saved pages. Press `/` anywhere.
- A Home you build yourself from panels: statistics, newest crumbs, favorites, rediscover, top sites and more.
- Broken link check, by hand or by itself every week or month.

**Safety**
- The whole database is encrypted (Adiantum). [How it works](docs/encryption.md)
- HTTP and HTTPS side by side, with a self-made or your own certificate. [More](docs/https.md)
- Encrypted backups every day, at the time and for as many days as you choose. [More](docs/backups.md)
- Sign-ups are closed after the first account. Sign-ins are rate limited, and you choose when unused devices are
  signed out.

**For families and teams**
- Every user has their own crumbs, look and picture.
- Admins open registration, set storage limits, block or reset accounts, and can allow using Crumbs without signing in
  on a home network.

## Guides

| | |
| --- | --- |
| [Install](docs/install.md) | Docker, the database key, first start |
| [Using Crumbs](docs/using.md) | Adding crumbs, phones, the extension, the bookmarklet, thumbnails |
| [Backups & updates](docs/backups.md) | Restoring, exporting, updating, going back a version |
| [Configuration](docs/configuration.md) | `.env` settings, ports, memory |
| [HTTPS](docs/https.md) · [Encryption](docs/encryption.md) | Certificates; what is encrypted and how the key works |
| [Troubleshooting](docs/troubleshooting.md) | When something doesn't work |
| [API](docs/api.md) | Every endpoint, for your own scripts |
| [Security](SECURITY.md) | Reporting a problem privately |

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

<details>
<summary><b>For developers: how the project is laid out</b></summary>

Run `go mod tidy` once, then `go build` and `go test ./...`. The front end is plain HTML, CSS and JavaScript, with nothing to
compile.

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

</details>

<p align="center"><sub>Made for people with too many tabs.</sub></p>
