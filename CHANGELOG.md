# Changelog

## v1.3.0 – 19 app styles, phone layouts and new settings

**Update:** `docker compose pull && docker compose up -d`. Image: `ghcr.io/reapertakumi/crumbs:1.3.0` (also `:latest`).
Your crumbs, folders and settings carry over.

- **Four layouts for phones** (on the phone: Settings → Appearance → Phone layout). Each phone keeps its own choice, and computers don't have the setting. They go with every app style, theme and color; computers and tablets stay as they are:
  - **Bottom bar** (new default): Home, Folders, Add, Search and You within thumb reach.
  - **Search at the bottom:** menu, search and Add in one bar, your folders as buttons on top.
  - **Compact list:** the most crumbs per screen. Swipe a row to the left for Star, Move and Trash.
  - **Side menu:** the layout from before, with the search on its own row.
- On phones, hold a crumb for its menu (also on the iPhone). Windows come up from the bottom, Save stays in reach, and the numbers on Home take one line.
- **New settings:**
  - Admin → Backups: the time of the daily backup and how many to keep.
  - Settings → Behavior: when the Trash empties (1 day to 1 year, or never), and after how long without use you are signed out.
  - Settings → Maintenance: check for broken links by itself, weekly or monthly.
- **Fixed:**
  - Signing in on `http://` works again after you used `https://` on the same address.
  - Big backups download completely on slow connections instead of stopping after a minute.
  - The Crumbs `.json` export and import keep favorites, folder colors, icons and order, tag colors, smart folders and saved page text. `.csv` and `.html` keep favorites, and a folder called "A/B" stays one folder in `.csv`.
  - Remove duplicates keeps the favorite, and `app#/mail` and `app#/calendar` are different links. Restoring from the Trash follows the duplicate rule.
  - Bulk edit removes tags with spaces (separate tags with commas). Undo brings favorites back and leaves tags alone that were there before.
  - Reset all settings really resets all of them, also after a reload. Esc in the bookmark editor asks before throwing changes away.
  - Pressing "Save text" twice no longer does the work twice. Importing tens of thousands of links stays far below the memory limit.
  - `ALLOW_LOCAL_FETCH` in `.env` reaches the container (update your `docker-compose.yml` too). Tailscale addresses (`100.64.x.x`) count as your own network.
  - Demo: smart folders, removing tags, nesting and deleting folders work like in the real app.
- A settings change made right before closing or reloading the page is no longer lost.
- **Security:** previews, saved copies and link checks no longer reach addresses on your own network (`192.168.x.x`, `localhost` and so on). Bookmarks to them still save, without a preview; `ALLOW_LOCAL_FETCH=1` brings the old behavior back.
- **Security:** copying many crumbs at once can no longer go past a user's storage limit.
- Fixed: a crumb was added twice when its picture failed to upload and you pressed Save again.
- Fixed: a change that couldn't be written to the database is reported instead of shown as saved.
- Fixed: curly quotes, dashes and euro signs in titles and saved copies of older pages.
- **App styles** (Settings → Appearance), picked from small drawings. Classic (the default) and Studio stay; the new ones have their own colors for day and night:
  - **Classic** has a new layout: the profile is at the bottom of the side menu, a solid Add button is at the far right of the header, the search bar grows wide when you click it, and folders and tags are made right in the side menu. Edit Home to drag panels into a column on the right.
  - **Google**: a side menu, tonal surfaces, a wide search bar and Google Sans. On wide screens Home has a side column; edit Home to drag panels between it, the top and the bottom.
  - **Dashboard**: tabs and folders in the header, a short list of what needs attention, and one-click folder buttons in Uncategorized.
  - **15 more**, each with its own font and its own Home, which you can edit as usual:
    - Menu on the side: Harbor, Two columns, Tree.
    - Menu in the header: Mono, Floating bar, Start page.
    - Lists and reading: Table (columns you can sort, with filters), Timeline (sorted by day), Reader.
    - Pictures first: Wall, Cinema, Mosaic, Album.
    - Overviews: Bento, Numbers.
  - Media, Bold, Editorial and Soft are gone; accounts using one go back to Classic.
- **Customize a style:** the pen on each style changes its colors (day and night apart), font, corners, cards and spacing. Kept per style and in
  your account, with Reset to get the original back.
- **New Home panels:** Spotlight (the newest crumb with a picture, large) and Uncategorized, for every style.
- **Home panels** have four looks: Quiet, Pictures, Overview and Tabs. Pick one in Settings → Appearance, or while editing Home; each app style remembers its own.
- Editing Home: a panel dropped on the crumbs goes above them, not to the end of the page. Below has its own marked spot.
- Side menu: switching between Folders and Tags no longer makes it jump.
- **Live demo** on GitHub Pages: the real app with sample crumbs, running entirely in your browser.
- **Health check:** `GET /healthz` and a Docker `HEALTHCHECK`, so `docker ps` and Portainer show *healthy*.
- **SECURITY.md:** how to report a security problem privately.
- README with screenshots.
- Saved text: numbered lists show as lists.
- **Edit the header with Home:** the pen now edits the header too. Drag Search, Add, Sort, View, Day / Night and
  your profile between the left, middle and right, remove them with ×, and add them back from the bar at the bottom.
- **Header items as Home panels:** drag one into Home (or add it from the bar) to get a big search box, a quick-add box
  for links, sort buttons, layout buttons or a Day / Night switch. Drag it back up to return it to the header. You can
  have the same item in both, like a search in the header and one in Home.
- Sidebar: an opened Uncategorized lists all its crumbs; the sidebar scrolls as one.

## v1.2.0 – Home, saved page text, tabbed Settings and more devices

**Update:** `docker compose pull && docker compose up -d`. Image: `ghcr.io/reapertakumi/crumbs:1.2.0` (also `:latest`).
Your crumbs, folders and settings carry over; the database adds its new columns and the page text table by itself.

### Home
- **All crumbs is now Home:** stats and panels on top, your crumbs below. It's the start page (Settings → Behavior → Open Crumbs at).
- **Edit Home with the pen:** press and drag stats and panels to move them, × to remove, and add more from the bar at the bottom.
  You can move the crumbs block higher or lower, or remove it to show only panels. The layout follows your account.
- Panels: Added lately (a chart of the last 12 months), Newest crumbs, Favorites, Top sites, Biggest folders, Top tags and
  Rediscover (older crumbs, new ones each day). Up to 8 stats, centered: crumbs, folders, tags, favorites, saved text,
  added this week or month, different sites, uncategorized, without tags, broken links, duplicates and trash.

### Saved page text
- When you add a crumb, the server keeps the **page's text as Markdown** (headings, lists, links, bold, quotes, code).
- **Search finds words from inside the pages**, not just the name, link, note, folder or tags.
- **Read the saved text** from a crumb's menu. A broken link that has saved text opens it instead of the dead site.
- Settings → Maintenance: a switch for keeping text of new crumbs, and **Save text of older crumbs** for crumbs that don't have it yet.
- Saved text counts toward storage limits. Admins can turn it off per user. Imports don't save text.

### Settings
- **Tabs on the left:** Appearance, Behavior, Maintenance, Shortcuts and Reset, with a marker that slides to the open tab.
  On phones the tabs sit along the top.
- **Settings follow your account:** look and behavior come with you to every browser. Card size, sidebar width and where
  you were stay on each device.
- **Keyboard shortcuts** live in Settings → Shortcuts (`?` opens it).
- **Reduce motion** turns off sliding, fading and other animations.
- New installs start with the **Midnight** colors and the sidebar open.

### Selecting and editing
- The selection bar fits on **one line**: Move / copy to…, Edit…, Refresh, Trash and Select all.
- **Copy to a folder:** the folder picker has Move, Copy and Cancel. Copies keep their pictures, and copying can be undone.
- **Edit many at once:** folder, add or remove tags, description, and **add or remove favorites**.
- **Undo history:** your last 10 changes, from the profile menu. After a change, an undo button slides in next to your
  profile for 30 seconds.
- **Favorites** show a white outline star at the top right of the card.

### More devices
- Docker images for **64-bit Pis and PCs, 32-bit Pis (armv7, armv6), old 32-bit PCs and RISC-V**.
- Releases also come with **plain programs** for Windows, macOS, Linux and FreeBSD.

### Admin
- **Delete a single backup** with the trash button next to it.

### Also
- Backgrounds: **Checks** replaces Paper, and **Plain** can have a color of its own (pen to pick, × to reset, no lag while picking).
- An opened Uncategorized scrolls in its own space, so folders and tags stay reachable.
- Messages say "server" instead of "Pi".
- Builds use newer GitHub Actions (Node 20 is retired).

### Fixes
- A blank page after an update (code had landed in the wrong spot).
- Selection bar buttons no longer get cut off.

**Experimental:** app styles (Media, Bold, Editorial, Soft) are only in `ghcr.io/reapertakumi/crumbs:experimental`.

## v1.1.0 – colors, a new sidebar and a right-click menu

**Update:** `docker compose pull && docker compose up -d`. Image: `ghcr.io/reapertakumi/crumbs:1.1.0` (also `:latest`).
Your crumbs, folders and settings carry over; the database gets two new columns by itself.

### Look
- **Day / Night / System** button at the far right of the header, with a circle animation that spreads from the button.
- **18 color themes** in Settings → Colors: Black & white, Cappuccino, Paper, Forest, Ocean, Nord, Rose, Midnight, Matcha,
  Lavender, Sakura, Sand, Slate, Solarized, Gruvbox, Dracula, High contrast and AMOLED black, each with a day and night look.
- **Accent color** for buttons, selection, toggles and focus rings.
- **Color rows** everywhere (accent, folders, tags): no color, a color picker for any color, then your 9 recent colors.
- **Folder colors on cards:** a thin stripe in the folder's color (can be turned off).
- Search links (Google, YouTube, Bing, DuckDuckGo, Amazon, Reddit, GitHub, …) show a search card with the site's icon and
  the words searched instead of a blank tile.

### Sidebar
- One big **Add** button: bookmark, folder or tag.
- **Folders / Tags** switch with a sliding underline. The top stays pinned; only the list scrolls.
- **Resize** the sidebar by dragging its right edge (double-click resets).
- With the sidebar closed, resting the mouse at the left edge **slides it out** for a moment.
- **Tags** can exist before any crumb has them, and get **colors** like folders (shown in the sidebar and on cards).
- Edit folder: the icon sits next to the name and opens a small icon menu. Clicking outside the folder or tag window closes it.

### Crumbs
- **View** menu in the header: layout, card size and **visible fields** (image, title, URL, folder, tags, description,
  created and updated date). Layout and card size moved here from Settings.
- **Right-click menu** on crumbs: open in new tab, copy link, edit, move, add tag, refresh, select, delete (restore and
  delete forever in the Trash). Works on a whole selection too.
- Titles come from the page's own `<title>`, the one the browser tab shows. YouTube titles end in " - YouTube".

### Fixes
- Opening a window (Settings, Profile, Admin, …) no longer makes the cards behind it jump.
- Accent swatches and folder stripes now show their colors with the page's security policy on.
- Icons in the folder window no longer show up black.

**Going back:** the tag `restore-before-sidebar-tabs` is the version before the new sidebar; `v1.0.0` is the first release.

## v1.0.0 – first release

Crumbs is a visual, black-and-white bookmark manager that runs on a Raspberry Pi 5 in one small Docker container.

**Install:** see [docs/install.md](docs/install.md). Image: `ghcr.io/reapertakumi/crumbs:1.0.0` (also `:latest`),
for the Pi (arm64) and x86.

### Bookmarks
- Visual grid with thumbnails, favicons, names, sites, descriptions and tags; four layouts (Grid, Gallery, List,
  Compact) and a card scale slider (or Ctrl + scroll).
- Paste a link and the title, description, favicon and preview picture are filled in; YouTube links get the video
  title, channel and thumbnail. Your browser makes the thumbnails, the Pi stores them.
- Upload, paste or drop your own picture.
- Folders and subfolders with colors and icons, drag to reorder; **Uncategorized** for the rest.
- Tags with their own sidebar list, rename and remove; search with `#tag`.
- Instant search, sorting by title, created, updated, URL, description or folder.
- Select several crumbs (drag a box, check boxes, Shift-click, Ctrl+A) and move, tag, refresh, export or trash them;
  drag selected crumbs onto folders, tags or the Trash.
- Trash with Undo; emptied after 30 days.
- Optional duplicate rule: a link only once everywhere, or only once per folder.
- Broken link checker and *Refresh all previews* (keeps thumbnails you set yourself); refresh the preview, title
  or description of selected crumbs.

### Import & export
- Browser bookmark files (.html), Crumbs / Chrome / Firefox .json, .csv (Pocket, Raindrop, …), Markdown and plain
  link lists, keeping folders and tags. Export to the same formats.
- After an import, thumbnails and favicons are fetched automatically (failed ones retried 3 times), and skipped links
  can be reviewed: save a copy of a duplicate in any folder, or fix links that aren't web links.
- A Chrome extension saves the page you're on: [Crumbs-Extension](https://github.com/reapertakumi/Crumbs-Extension).

### Accounts & admin
- Usernames and passwords (salted PBKDF2-SHA256), display names, profile pictures (29 icons or your own photo,
  positioned in a circle).
- The first account is the admin. Optional open registration, optional "no login" mode.
- Per user: rename, change picture, storage limit, make admin, block, reset password, import/export, delete.

### Security
- **Encrypted database** (Adiantum, pure Go): the key comes from `.env` or is typed on an Unlock page after each
  start. Older unencrypted databases are converted after an admin sign-in, with the row counts checked.
- **HTTP and HTTPS side by side** (`:9099` and `:9443`), self-signed certificate or your own, optional redirect to
  HTTPS.
- API tokens for the browser extension (one year, revoked on Disconnect or a password change); cross-site requests
  are refused.

### Running it
- Nightly encrypted backups at 3:00 (newest 7), *Back up now* and downloads in Admin.
- Settings to reset everything or delete all crumbs, folders and tags.
- Image built by GitHub Actions on every push; `docker compose pull` to update.

**Going back:** the tag `restore-before-encryption` is the last version before the encrypted database.
