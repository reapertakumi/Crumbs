'use strict';

/* Crumbs front end. No framework, no build step.
 *
 * Thumbnails, favicons and profile photos are downloaded/resized here in the
 * browser, then uploaded to the Pi as small JPEG/PNG files. The Pi only
 * stores them. */

const $ = (sel, root = document) => root.querySelector(sel);

function h(tag, props = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v == null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k === 'text') el.textContent = v;
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const kid of kids.flat()) if (kid != null && kid !== false) el.append(kid);
  return el;
}

// ---------- icons (24x24 line icons) ----------

const UI_ICONS = {
  chevron: '<path d="M6 9l6 6 6-6"/>',
  folder: '<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
  inbox: '<path d="M3 13l2.5-7.5A2 2 0 0 1 7.4 4h9.2a2 2 0 0 1 1.9 1.5L21 13v5a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><path d="M3 13h5l1.5 2.5h5L16 13h5"/>',
  all: '<rect x="4" y="4" width="7" height="7" rx="1.5"/><rect x="13" y="4" width="7" height="7" rx="1.5"/><rect x="4" y="13" width="7" height="7" rx="1.5"/><rect x="13" y="13" width="7" height="7" rx="1.5"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/>',
  menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
  edit: '<path d="M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16v4z"/><path d="M13.5 6.5l4 4"/>',
  arrowUp: '<path d="M12 19V5M6 11l6-6 6 6"/>',
  shield: '<path d="M12 3l8 3v6c0 4.5-3.4 8-8 9-4.6-1-8-4.5-8-9V6z"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
  logout: '<path d="M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3M10 17l5-5-5-5M15 12H3"/>',
  swap: '<path d="M7 4L3 8l4 4M3 8h14M17 20l4-4-4-4M21 16H7"/>',
  trash: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13a1 1 0 0 0 1 1h8a1 1 0 0 0 1-1l1-13M9 7V4h6v3"/>',
  restore: '<path d="M3.5 12a8.5 8.5 0 1 0 2.6-6.1L3.5 8.5"/><path d="M3.5 3.5v5h5"/>',
  check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
  star: '<path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z"/>',
  keyboard: '<rect x="2.5" y="6" width="19" height="12" rx="2"/><path d="M6 10h.01M10 10h.01M14 10h.01M18 10h.01M7 14h10"/>',
  smart: '<circle cx="10.5" cy="10.5" r="6"/><path d="M15 15l5 5M10.5 7.5v6M7.5 10.5h6"/>',
  link: '<path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/>',
  history: '<path d="M4 12a8 8 0 1 0 2.4-5.7L4 8.7"/><path d="M4 4v4.7h4.7M12 8v4l3 2"/>',
  home: '<path d="M3.5 11L12 4l8.5 7v9a1 1 0 0 1-1 1H15v-6H9v6H4.5a1 1 0 0 1-1-1z"/>',
  close: '<path d="M6 6l12 12M18 6L6 18"/>',
  clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
  book: '<path d="M5 4.5h5.5A2.5 2.5 0 0 1 13 7v13a2 2 0 0 0-2-2H5zM19 4.5h-3.5A2.5 2.5 0 0 0 13 7v13a2 2 0 0 1 2-2h4z"/>',
  copy: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3"/>',
  alert: '<path d="M12 3.5L2.5 20h19z"/><path d="M12 10v4.5M12 17.2v.1"/>',
  tag: '<path d="M3 12V4a1 1 0 0 1 1-1h8l9 9-9 9z"/><circle cx="7.5" cy="7.5" r="1.4"/>',
  download: '<path d="M12 4v11M7 10.5l5 5 5-5M4.5 20h15"/>',
};

// Profile picture choices: solid black & white glyphs (holes are cut out).
const AVATAR_ICONS = {
  cookie: '<path fill-rule="evenodd" d="M12 3a9 9 0 1 0 9 9 3 3 0 0 0-3.5-3A3 3 0 0 0 14 5.5 3 3 0 0 0 12 3zM7.3 9.5a1.4 1.4 0 1 0 2.8 0 1.4 1.4 0 1 0-2.8 0zm5 5.5a1.5 1.5 0 1 0 3 0 1.5 1.5 0 1 0-3 0zm-5.1.5a1 1 0 1 0 2 0 1 1 0 1 0-2 0zm4.3-4a.9.9 0 1 0 1.8 0 .9.9 0 1 0-1.8 0z"/>',
  cat: '<path fill-rule="evenodd" d="M4 3.5l4.6 3.8h6.8L20 3.5v10C20 18 16.4 21 12 21s-8-3-8-7.5zM7.8 13a1.3 1.3 0 1 0 2.6 0 1.3 1.3 0 1 0-2.6 0zm5.8 0a1.3 1.3 0 1 0 2.6 0 1.3 1.3 0 1 0-2.6 0zM11 16h2l-1 1.3z"/>',
  fox: '<path fill-rule="evenodd" d="M3 3l5.5 4.5h7L21 3l-1.3 9.5L12 21l-7.7-8.5zM7.6 12a1.3 1.3 0 1 0 2.6 0 1.3 1.3 0 1 0-2.6 0zm6.2 0a1.3 1.3 0 1 0 2.6 0 1.3 1.3 0 1 0-2.6 0zM10.8 16.2h2.4L12 17.8z"/>',
  bear: '<path fill-rule="evenodd" d="M4 7.5a3 3 0 0 1 5-2.2 8 8 0 0 1 6 0 3 3 0 1 1 4.4 3.9A8 8 0 1 1 4.6 9.2 3 3 0 0 1 4 7.5zM8.2 12a1.2 1.2 0 1 0 2.4 0 1.2 1.2 0 1 0-2.4 0zm5.2 0a1.2 1.2 0 1 0 2.4 0 1.2 1.2 0 1 0-2.4 0zM9.5 16a2.5 1.8 0 1 0 5 0 2.5 1.8 0 1 0-5 0z"/><ellipse cx="12" cy="15.6" rx="1" ry=".7"/>',
  owl: '<path fill-rule="evenodd" d="M5 4l3 2.2a7.5 7.5 0 0 1 8 0L19 4v9a7 7 0 0 1-14 0zM7 11a2.4 2.4 0 1 0 4.8 0 2.4 2.4 0 1 0-4.8 0zm5.2 0a2.4 2.4 0 1 0 4.8 0 2.4 2.4 0 1 0-4.8 0zM11 14.5h2L12 16z"/><circle cx="9.4" cy="11" r=".9"/><circle cx="14.6" cy="11" r=".9"/>',
  ghost: '<path fill-rule="evenodd" d="M5 21V11a7 7 0 0 1 14 0v10l-2.33-2-2.34 2L12 19l-2.33 2-2.34-2zM8.2 10.5a1.3 1.5 0 1 0 2.6 0 1.3 1.5 0 1 0-2.6 0zm5 0a1.3 1.5 0 1 0 2.6 0 1.3 1.5 0 1 0-2.6 0z"/>',
  robot: '<path fill-rule="evenodd" d="M11 2.5h2V5h3.5A3.5 3.5 0 0 1 20 8.5v7a3.5 3.5 0 0 1-3.5 3.5h-9A3.5 3.5 0 0 1 4 15.5v-7A3.5 3.5 0 0 1 7.5 5H11zM7.5 11a1.5 1.5 0 1 0 3 0 1.5 1.5 0 1 0-3 0zm6 0a1.5 1.5 0 1 0 3 0 1.5 1.5 0 1 0-3 0zM9 15h6v1.5H9z"/><rect x="1.5" y="10" width="2" height="4" rx="1"/><rect x="20.5" y="10" width="2" height="4" rx="1"/>',
  alien: '<path fill-rule="evenodd" d="M12 2.5c4.7 0 8 3.3 8 7.6 0 5.3-5 11.4-8 11.4s-8-6.1-8-11.4c0-4.3 3.3-7.6 8-7.6zM6.6 11.2c.3 2 2 3.3 3.8 3.1-.2-2-1.9-3.4-3.8-3.1zm10.8 0c-1.9-.3-3.6 1.1-3.8 3.1 1.8.2 3.5-1.1 3.8-3.1z"/>',
  rocket: '<path fill-rule="evenodd" d="M12 1.5c3.6 2.6 5.2 6.6 5.2 10.8L15.3 17H8.7l-1.9-4.7C6.8 8.1 8.4 4.1 12 1.5zM10.2 9.5a1.8 1.8 0 1 0 3.6 0 1.8 1.8 0 1 0-3.6 0z"/><path d="M6.6 13.2L3.5 17v2.5l4.3-1.7zM17.4 13.2l3.1 3.8v2.5l-4.3-1.7zM10 18.3h4L12 22.5z"/>',
  planet: '<circle cx="12" cy="12" r="6.2"/><path d="M3.3 16.8c-1-1.8 1.4-4.2 4.6-5.9l.1 1.6c-2.4 1.4-3.6 2.8-3.2 3.6.7 1.3 5.4.2 9.9-2.4s7.8-6.1 7-7.4c-.4-.8-2.2-.7-4.8.3l-1.2-1.1c3.9-1.6 7-1.8 7.9-.1 1.6 2.8-2.6 7.6-8.3 10.9s-11.4 4.3-12 1.5z"/>',
  moon: '<path d="M20.5 14.5A9 9 0 0 1 9.5 3.5a9 9 0 1 0 11 11z"/><path d="M17 3l.7 1.6L19.3 5.3l-1.6.7L17 7.6l-.7-1.6-1.6-.7 1.6-.7z"/>',
  star: '<path d="M12 2.5l2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.4l-5.9 3.1 1.2-6.5-4.8-4.6 6.6-.9z"/>',
  bolt: '<path d="M14 1.5L4.5 13.5H11L9.5 22.5 19.5 10H13z"/>',
  flame: '<path fill-rule="evenodd" d="M12 22c-4.3 0-7.5-3-7.5-7.1 0-5 4.3-7.4 5.2-12.4 4 2.3 9.8 6.7 9.8 12.4 0 4.1-3.2 7.1-7.5 7.1zm0-1.8c1.9 0 3.2-1.4 3.2-3.2 0-2.3-1.9-4.3-3.8-5.5-.5 2.4-2.6 3.4-2.6 5.5 0 1.8 1.3 3.2 3.2 3.2z"/>',
  heart: '<path d="M12 21.2S2.5 15.6 2.5 9.1A5 5 0 0 1 12 6.6a5 5 0 0 1 9.5 2.5c0 6.5-9.5 12.1-9.5 12.1z"/>',
  crown: '<path d="M2.5 7.5l5 4.3L12 4.5l4.5 7.3 5-4.3-2 10H4.5zM4.5 19h15v2h-15z"/>',
  gem: '<path fill-rule="evenodd" d="M6.5 3h11l4.5 6.2L12 21.5 2 9.2zM8 9.5l4 8 4-8z"/>',
  leaf: '<path fill-rule="evenodd" d="M4 20.5C3.5 10.5 9.5 3.5 21 3c.3 11.5-6.7 17.5-16.3 17.6l-.3.4-1-.6zm2.3-1.6l.9.5c2.6-4.6 5.7-8 9.8-10.6-4.6 1.7-8.2 5.3-10.7 10.1z"/>',
  tree: '<path d="M12 1.5l6.5 8.5H15l4.5 6.5H13.2V22h-2.4v-5.5H4.5L9 10H5.5z"/>',
  mountain: '<path d="M1.5 20.5l7.2-12.5 4.3 7.2 2.8-4.2 6.7 9.5z"/><circle cx="17.5" cy="5.5" r="2.5"/>',
  wave: '<path d="M2 15c2.7 0 2.7-2 5.3-2s2.7 2 5.4 2 2.6-2 5.3-2 2.7 2 4 2v6.5H2zM2 8.5c2.7 0 2.7-2 5.3-2s2.7 2 5.4 2 2.6-2 5.3-2 2.7 2 4 2v3c-1.3 0-1.3-2-4-2s-2.6 2-5.3 2-2.7-2-5.4-2S4.7 11.5 2 11.5z"/>',
  coffee: '<path fill-rule="evenodd" d="M3.5 8.5h13V14a6 6 0 0 1-6 6h-1a6 6 0 0 1-6-6zM16.5 9.5h1.3a3.2 3.2 0 0 1 0 6.4h-1.6c.2-.6.3-1.2.3-1.9h1.3a1.3 1.3 0 0 0 0-2.6h-1.3z"/><rect x="6.5" y="2.5" width="1.8" height="4.2" rx=".9"/><rect x="10.7" y="2.5" width="1.8" height="4.2" rx=".9"/>',
  music: '<path d="M8.5 6.2L20.5 3.5v12.3a3 3 0 1 1-1.9-2.8V7.1l-8.2 1.8v9.3a3 3 0 1 1-1.9-2.8z"/>',
  game: '<path fill-rule="evenodd" d="M7 7h10a5 5 0 0 1 5 5v3.6a2.9 2.9 0 0 1-5 2L15.2 16H8.8L7 17.6a2.9 2.9 0 0 1-5-2V12a5 5 0 0 1 5-5zM6 11.3h1.3V10h1.4v1.3H10v1.4H8.7V14H7.3v-1.3H6zm8.3.1a1 1 0 1 0 2 0 1 1 0 1 0-2 0zm2 2a1 1 0 1 0 2 0 1 1 0 1 0-2 0z"/>',
  camera: '<path fill-rule="evenodd" d="M8.5 4h7l1.5 2.5h3A2 2 0 0 1 22 8.5V18a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V8.5a2 2 0 0 1 2-2h3zM8 13a4 4 0 1 0 8 0 4 4 0 1 0-8 0zm2 0a2 2 0 1 0 4 0 2 2 0 1 0-4 0z"/>',
  code: '<path d="M8.3 6.2L9.7 7.6 5.3 12l4.4 4.4-1.4 1.4L2.5 12zM15.7 6.2l5.8 5.8-5.8 5.8-1.4-1.4 4.4-4.4-4.4-4.4zM13.2 3.6l1.9.5-4.3 16.3-1.9-.5z"/>',
  book: '<path d="M3 4.5c3-.8 6-.4 8 1.3V21c-2-1.6-5-2-8-1.3zM21 4.5c-3-.8-6-.4-8 1.3V21c2-1.6 5-2 8-1.3z"/>',
  anchor: '<path fill-rule="evenodd" d="M12 2a2.8 2.8 0 0 1 1 5.4V9h3v2h-3v8.4c2.7-.4 4.8-2.4 5.3-5H16l3.5-4 3.5 4h-2.6c-.6 4.4-4.3 7.6-8.4 7.6s-7.8-3.2-8.4-7.6H1l3.5-4 3.5 4H5.7c.5 2.6 2.6 4.6 5.3 5V11H8V9h3V7.4A2.8 2.8 0 0 1 12 2zm0 1.8a1 1 0 1 0 0 2 1 1 0 1 0 0-2z"/>',
};

function icon(name, cls = '', set = UI_ICONS) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  if (set === AVATAR_ICONS) cls = (cls + ' fill').trim();
  if (cls) svg.setAttribute('class', cls);
  svg.innerHTML = set[name] || '';
  return svg;
}

// ---------- preferences (saved in this browser) ----------

function readStore(key, def) {
  try { const v = JSON.parse(localStorage.getItem(key)); return v && typeof v === 'object' ? v : def; } catch { return def; }
}
function writeStore(key, val) {
  try { localStorage.setItem(key, JSON.stringify(val)); } catch { /* storage blocked */ }
}

// App styles (the list is in theme.js) and the colors they come with (Classic and Studio use the ones you picked).
const STYLES = CRUMBS_STYLES;
const SKINS = Object.fromEntries(Object.entries(STYLES).map(([k, s]) => [k, s.pal || '']));
const topNav = (skin) => skin === 'dashboard' || ['bar', 'tabs'].includes(STYLES[skin].nav); // the menu is in the header
const sideMenuHome = () => prefs.skin === 'classic' || STYLES[prefs.skin].nav === 'side'; // profile, and making folders, in the side menu
const PALETTES_GONE = ['ink', 'grove', 'blush', 'notebook', 'graphite', 'indigo', 'harbor', 'sk-tabs', 'sk-mail', 'sk-posters'];
const prefDefaults = () => ({
  theme: 'system', palette: 'midnight', accent: '', accentFg: '', folderTint: true, size: 'm', scale: 250, layout: 'grid', skin: 'classic', phone: 'bar', bg: 'plain', bgBW: true, bgStrength: 35,
  newTab: true, sort: { key: 'created', dir: 'desc' }, sideOpen: true, sideTab: 'folders',
  peek: false, peekDelay: 1500, startAt: 'all', lastView: null,
});
const prefs = Object.assign(prefDefaults(), readStore('crumbs.prefs', {}));
if (prefs.startAt === 'home') prefs.startAt = 'all'; // Home and All crumbs are one page now
if (prefs.lastView === 'home' || prefs.lastView === 'later') prefs.lastView = null;
// Look settings follow the account: saved here and, a moment later, on the Pi.
// Card size, sidebar width, the phone layout and where you were stay on this device.
const LOCAL_PREFS = new Set(['scale', 'size', 'sideW', 'sideOpen', 'lastView', 'recentFolders', 'phone']);
let prefsUpload = 0, prefsFromServer = false;
const syncedPrefs = () => Object.fromEntries(Object.entries(prefs).filter(([k]) => !LOCAL_PREFS.has(k)));
const savePrefs = () => {
  writeStore('crumbs.prefs', prefs);
  if (!prefsFromServer) return; // not before the account's own settings arrived
  clearTimeout(prefsUpload);
  prefsUpload = setTimeout(() => { prefsUpload = 0; if (S.me && !S.guest) api('PUT', '/api/me/prefs', syncedPrefs()).catch(() => {}); }, 800);
};
// Closing or reloading right after a change: send it now, or the account's older settings would come back.
addEventListener('pagehide', () => {
  if (!prefsUpload || !S.me || S.guest) return;
  clearTimeout(prefsUpload);
  prefsUpload = 0;
  fetch('/api/me/prefs', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(syncedPrefs()), keepalive: true }).catch(() => {});
});

// What a card shows. Image, title, link, folder and tags by default.
const FIELDS = [
  ['image', 'Image', true], ['title', 'Title', true], ['url', 'URL', true], ['folder', 'Folder', true],
  ['tags', 'Tags', true], ['desc', 'Description', false], ['created', 'Created date', false], ['updated', 'Updated date', false],
];
prefs.fields = Object.assign(Object.fromEntries(FIELDS.map(([k, , on]) => [k, on])), prefs.fields || {});

// The background photo is kept separately (it can be a few hundred KB).
function readBgImage() { try { return localStorage.getItem('crumbs.bgimg') || ''; } catch { return ''; } }

const SIZE_PRESETS = { s: 190, m: 250, l: 330 }; // card scale presets, smallest card width in px
const SCALE_MIN = 150, SCALE_MAX = 450;
// Settings saved before the slider existed only have Small/Medium/Large.
if (prefs.bg === 'paper') prefs.bg = 'checks'; // Paper was replaced by Checks
if (!readStore('crumbs.prefs', {}).scale) prefs.scale = SIZE_PRESETS[prefs.size] || 250;

// ---- day / night / system toggle in the header ----
const DARK_MQ = matchMedia('(prefers-color-scheme: dark)');
const THEME_ORDER = ['system', 'light', 'dark'];
const THEME_ICONS = {
  system: '<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8M12 16v4"/>',
  light: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  dark: '<path d="M20.5 14.5A8.5 8.5 0 0 1 9.5 3.5a8.5 8.5 0 1 0 11 11z"/>',
};
const THEME_NAMES = { system: 'System', light: 'Day', dark: 'Night' };
function renderThemeBtn() {
  const btn = document.getElementById('theme-btn');
  if (!btn) return;
  const t = THEME_ORDER.includes(prefs.theme) ? prefs.theme : 'system';
  btn.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true">${THEME_ICONS[t]}</svg>`;
  const next = THEME_NAMES[THEME_ORDER[(THEME_ORDER.indexOf(t) + 1) % 3]];
  btn.title = `Theme: ${THEME_NAMES[t]} (click for ${next})`;
  btn.setAttribute('aria-label', btn.title);
}

let lookMode = ''; // 'light' or 'dark' while the pen's window shows the day or the night colors
function applyPrefs() {
  const root = document.documentElement, theme = lookMode || prefs.theme;
  if (theme === 'light' || theme === 'dark') root.dataset.theme = theme;
  else delete root.dataset.theme;
  const dark = theme === 'dark' || (theme !== 'light' && DARK_MQ.matches);
  root.toggleAttribute('data-dark', dark);
  if (!Object.hasOwn(SKINS, prefs.skin)) { // a style that no longer exists
    prefs.skin = 'classic';
    if (prefs.layoutBefore) { prefs.layout = prefs.layoutBefore; delete prefs.layoutBefore; }
  }
  if (PALETTES_GONE.includes(prefs.paletteBefore)) delete prefs.paletteBefore;
  if (PALETTES_GONE.includes(prefs.palette)) prefs.palette = SKINS[prefs.skin] || prefs.paletteBefore || 'midnight';
  if (prefs.palette && prefs.palette !== 'mono') root.dataset.palette = prefs.palette;
  else delete root.dataset.palette;
  renderThemeBtn();
  if (prefs.accent) {
    root.style.setProperty('--accent', prefs.accent);
    root.style.setProperty('--accent-fg', prefs.accentFg || '#fff');
  } else { root.style.removeProperty('--accent'); root.style.removeProperty('--accent-fg'); }
  const look = crumbsLook(prefs.skin, prefs.myLook?.[prefs.skin], dark);
  for (const v of CRUMBS_LOOK_VARS) if (!(v in look.vars)) root.style.removeProperty(v);
  for (const [v, val] of Object.entries(look.vars)) root.style.setProperty(v, val);
  if (look.own) root.dataset.own = look.own; else delete root.dataset.own;
  root.toggleAttribute('data-ftint', prefs.folderTint !== false);
  root.dataset.hide = FIELDS.filter(([k]) => !prefs.fields[k]).map(([k]) => k).join(' ');
  renderViewMenu();
  if (prefs.sideW) root.style.setProperty('--side-w', prefs.sideW + 'px');
  // Card scale: the smallest card width in px (Small/Medium/Large are 190/250/330).
  const px = Number(prefs.scale) || SIZE_PRESETS[prefs.size] || 250;
  root.style.setProperty('--card-min', px + 'px');
  root.dataset.size = px < 210 ? 's' : px > 300 ? 'l' : 'm';
  // On a phone one of four layouts of its own (phone.css); the compact one is always a list.
  const phone = matchMedia(PHONE_QUERY).matches ? (['dock', 'compact', 'menu'].includes(prefs.phone) ? prefs.phone : 'bar') : '';
  if (phone) root.dataset.phone = phone; else delete root.dataset.phone;
  root.dataset.layout = phone === 'compact' ? 'list' : prefs.layout;
  root.dataset.skin = prefs.skin;
  if (STYLES[prefs.skin].nav) root.dataset.nav = STYLES[prefs.skin].nav; else delete root.dataset.nav;
  root.toggleAttribute('data-calm', !!prefs.reduceMotion);
  const img = prefs.bg === 'image' ? readBgImage() : '';
  root.dataset.bg = prefs.bg === 'image' && !img ? 'plain' : prefs.bg;
  root.toggleAttribute('data-bgbw', !!prefs.bgBW);
  const plain = prefs.bgColor && !look.bg; // a style's own page color goes first
  root.toggleAttribute('data-bgcolor', !!plain);
  if (plain) root.style.setProperty('--plain-bg', prefs.bgColor);
  else root.style.removeProperty('--plain-bg');
  root.style.setProperty('--bg-strength', String(prefs.bgStrength / 100));
  if (img) root.style.setProperty('--bg-img', `url("${img}")`);
  else root.style.removeProperty('--bg-img');
}
applyPrefs();

// Which folders are expanded in the sidebar. Folders start collapsed,
// Uncategorized starts open.
const treeState = (() => {
  const t = readStore('crumbs.tree', {});
  return { open: new Set(Array.isArray(t.open) ? t.open : []), uncatClosed: !!t.uncatClosed };
})();
const saveTree = () => writeStore('crumbs.tree', { open: [...treeState.open], uncatClosed: treeState.uncatClosed });

// ---------- state ----------

const S = {
  me: null, guest: false, loginRequired: true, registration: false,
  list: [], trash: [], trashDays: 30, folders: [], sel: new Set(),
  fmap: new Map(),     // id -> folder
  kids: new Map(),     // parent id (0 = top) -> child folders
  totals: new Map(),   // folder id -> crumbs inside, including subfolders
  view: prefs.startAt === 'last' && prefs.lastView !== undefined ? prefs.lastView : null, // null = all, 0 = Uncategorized, n = folder id
  q: '',
};
let cards = new Map();

const coll = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' });

// ---------- small helpers ----------

async function api(method, path, body) {
  const opt = { method, headers: {} };
  if (body instanceof Blob) {
    opt.body = body;
    opt.headers['Content-Type'] = body.type || 'application/octet-stream';
  } else if (body !== undefined) {
    opt.body = JSON.stringify(body);
    opt.headers['Content-Type'] = 'application/json';
  }
  const res = await fetch(path, opt);
  const data = (res.headers.get('Content-Type') || '').includes('json') ? await res.json() : null;
  if (!res.ok) {
    const err = new Error((data && data.error) || `${res.status} ${res.statusText}`);
    err.status = res.status;
    err.data = data;
    if ((res.status === 401 && path !== '/api/login') || res.status === 423) boot(); // 423: the database is locked
    throw err;
  }
  return data;
}

function normalizeUrl(s) {
  s = (s || '').trim();
  if (!s) return '';
  if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(s)) s = 'https://' + s;
  return s;
}
function hostOf(url) {
  try { return new URL(url).hostname.replace(/^www\./, ''); } catch { return url; }
}
const firstLetter = (s) => ([...(s || '?').trim()][0] || '?').toUpperCase();

function showError(sel, msg) {
  const el = $(sel);
  el.textContent = msg || '';
  el.hidden = !msg;
}

let toastTimer;
// toast('Saved') or toast('Moved to the trash', { label: 'Undo', fn })
function toast(msg, action = null) {
  const t = $('#toast');
  t.replaceChildren(h('span', { text: msg }));
  if (action) {
    t.append(h('button', {
      type: 'button', class: 'toast-btn', text: action.label,
      onclick: () => { t.hidden = true; action.fn(); },
    }));
  }
  t.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { t.hidden = true; }, action ? 6000 : 2600);
}

function busy(btn, on, label) {
  if (on) {
    btn.dataset.label = btn.textContent;
    if (label) btn.textContent = label;
    btn.disabled = true;
  } else {
    if (btn.dataset.label) btn.textContent = btn.dataset.label;
    btn.disabled = false;
  }
}

const field = (form, name) => form.elements.namedItem(name);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const wide = () => matchMedia('(min-width: 1000px)').matches;
const narrow = () => matchMedia('(max-width: 820px)').matches;

// Small confirm / prompt dialog. Resolves to true, the typed value, or null.
// input: 'password', or { type, value, min, step, placeholder }.
function ask({ title, text = '', ok = 'OK', input = null }) {
  const d = $('#ask'), inp = $('#ask-input');
  $('#ask-title').textContent = title;
  $('#ask-text').textContent = text;
  $('#ask-ok').textContent = ok;
  const opt = typeof input === 'string' ? { type: input } : input;
  inp.hidden = !opt;
  inp.value = '';
  inp.required = !!opt;
  for (const a of ['min', 'step', 'placeholder', 'minLength']) inp.removeAttribute(a);
  if (opt) {
    inp.type = opt.type || 'text';
    if (opt.type === 'password') { inp.minLength = 6; inp.autocomplete = 'new-password'; }
    if (opt.min != null) inp.min = opt.min;
    if (opt.step != null) inp.step = opt.step;
    if (opt.placeholder) inp.placeholder = opt.placeholder;
    if (opt.value != null) inp.value = opt.value;
  }
  d.returnValue = '';
  d.showModal();
  (input ? inp : $('#ask-ok')).focus();
  return new Promise((resolve) => {
    d.addEventListener('close', () => {
      resolve(d.returnValue === 'ok' ? (input ? inp.value : true) : null);
    }, { once: true });
  });
}

function fillAvatar(el, u) {
  const av = (u && u.avatar) || '';
  if (av.startsWith('/avatar/')) {
    el.replaceChildren(h('img', { src: av, alt: '' }));
  } else if (av.startsWith('icon:') && AVATAR_ICONS[av.slice(5)]) {
    el.replaceChildren(icon(av.slice(5), '', AVATAR_ICONS));
  } else {
    el.replaceChildren(document.createTextNode(firstLetter(u && nameOf(u))));
  }
  return el;
}
const avatarEl = (u, cls = '') => fillAvatar(h('span', { class: 'avatar ' + cls }), u);
const nameOf = (u) => (u && (u.displayName || u.username)) || '';

function formatBytes(n) {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(n < 10240 ? 1 : 0)} KB`;
  if (n < 1024 ** 3) return `${(n / 1024 / 1024).toFixed(n < 10 * 1024 * 1024 ? 1 : 0)} MB`;
  return `${(n / 1024 ** 3).toFixed(1)} GB`;
}

// ---------- the encrypted database: unlock it, or choose its key ----------

let lockMode = null; // { setup, plain }

function showLock(s) {
  lockMode = s;
  document.querySelectorAll('dialog[open]').forEach((d) => d.close());
  $('#app').hidden = true;
  $('#auth').hidden = true;
  $('#lock').hidden = false;
  const f = $('#lock-form');
  f.reset();
  showError('#lock-error', '');
  $('#lock-title').textContent = s.setup ? 'Choose a database key' : 'Crumbs is locked';
  $('#lock-sub').textContent = s.setup
    ? (s.plain
        ? 'Crumbs now encrypts its database. Sign in as an admin and choose a key; your bookmarks are encrypted with it right away.'
        : 'Your bookmarks and logins are stored encrypted. Choose the key that unlocks them.')
    : 'Enter the database key to open Crumbs.';
  $('#lock-note').textContent = s.setup
    ? 'At least 8 characters. Write it down: without the key nobody, not even you, can open your bookmarks or backups. To unlock automatically when the server starts, put it in .env as CRUMBS_DB_KEY.'
    : 'Tip: put the key in .env as CRUMBS_DB_KEY and Crumbs unlocks itself whenever the server starts.';
  $('#lock-admin').hidden = !s.plain;
  $('#lock-confirm').hidden = !s.setup;
  field(f, 'confirm').required = !!s.setup;
  field(f, 'username').required = !!s.plain;
  field(f, 'password').required = !!s.plain;
  $('#lock-submit').textContent = s.setup ? (s.plain ? 'Encrypt and open' : 'Set key and open') : 'Unlock';
  field(f, s.plain ? 'username' : 'key').focus();
}

$('#lock-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const f = e.currentTarget;
  const key = field(f, 'key').value;
  if (lockMode && lockMode.setup && key !== field(f, 'confirm').value) return showError('#lock-error', 'The two keys do not match.');
  const btn = $('#lock-submit');
  busy(btn, true, lockMode && lockMode.plain ? 'Encrypting…' : 'Unlocking…');
  try {
    await api('POST', '/api/unlock', { key, username: field(f, 'username').value.trim(), password: field(f, 'password').value });
    $('#lock').hidden = true;
    await boot();
  } catch (err) {
    showError('#lock-error', err.message);
  } finally {
    busy(btn, false);
  }
});

// ---------- boot & auth ----------

async function boot() {
  let s;
  try { s = await api('GET', '/api/state'); }
  catch (e) { toast('Cannot reach Crumbs: ' + e.message); return; }
  if (s.locked) return showLock(s);
  $('#lock').hidden = true;
  S.me = s.user; S.guest = s.guest; S.loginRequired = s.loginRequired; S.registration = s.registration;
  if (s.setup) return showAuth('setup');
  if (!s.user) return showAuth('login');
  showApp();
  try { await loadBookmarks(); } catch (e) { toast(e.message); }
  handleAddParam();
}

// Auth modes: 'login', 'register' (when the admin allows it), 'setup' (first run).
let authMode = 'login';
let authCanGoBack = false;
function showAuth(mode, canGoBack = authCanGoBack) {
  authMode = mode;
  authCanGoBack = canGoBack;
  document.querySelectorAll('dialog[open]').forEach((d) => d.close());
  closeMenus();
  $('#app').hidden = true;
  $('#auth').hidden = false;
  const f = $('#auth-form');
  f.reset();
  const creating = mode !== 'login';
  $('#auth-sub').textContent = {
    setup: 'Welcome! Create the first account. It becomes the admin.',
    register: 'Create your account.',
    login: 'Sign in to see your crumbs.',
  }[mode];
  $('#auth-confirm').hidden = !creating;
  $('#auth-display').hidden = !creating;
  field(f, 'confirm').required = creating;
  field(f, 'password').autocomplete = creating ? 'new-password' : 'current-password';
  $('#auth-submit').textContent = { setup: 'Create admin account', register: 'Create account', login: 'Sign in' }[mode];
  const sw = $('#auth-switch');
  sw.hidden = mode === 'setup' || !S.registration;
  sw.textContent = mode === 'register' ? 'I already have an account' : 'Create an account';
  $('#auth-back').hidden = !canGoBack;
  showError('#auth-error', '');
  field(f, creating ? 'displayName' : 'username').focus();
}

$('#auth-switch').addEventListener('click', () => showAuth(authMode === 'register' ? 'login' : 'register'));

$('#auth-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const f = e.currentTarget;
  const username = field(f, 'username').value.trim();
  const password = field(f, 'password').value;
  const displayName = field(f, 'displayName').value.trim();
  if (authMode !== 'login' && password !== field(f, 'confirm').value) {
    return showError('#auth-error', 'The passwords do not match.');
  }
  const btn = $('#auth-submit');
  busy(btn, true, authMode === 'login' ? 'Signing in…' : 'Creating…');
  try {
    const path = { setup: '/api/setup', register: '/api/register', login: '/api/login' }[authMode];
    await api('POST', path, { username, password, displayName });
    authCanGoBack = false;
    await boot();
  } catch (err) {
    showError('#auth-error', err.message);
  } finally {
    busy(btn, false);
  }
});
$('#auth-back').addEventListener('click', () => { authCanGoBack = false; boot(); });

function showApp() {
  $('#auth').hidden = true;
  $('#app').hidden = false;
  renderMe();
  renderSortMenu();
  setSidebar(prefs.sideOpen && wide(), false);
}

async function signOut() {
  try { await api('POST', '/api/logout'); } catch { /* ignore */ }
  boot();
}

// ---------- header: dropdown menus ----------

function closeMenus(except) {
  document.querySelectorAll('.dd.open').forEach((dd) => {
    if (dd === except) return;
    dd.classList.remove('open');
    dd.querySelector('[data-dd]')?.setAttribute('aria-expanded', 'false');
  });
  document.querySelectorAll('.more-btn[aria-expanded="true"]').forEach((b) => b.setAttribute('aria-expanded', 'false'));
}

document.addEventListener('click', (e) => {
  const trigger = e.target.closest('[data-dd]');
  if (trigger) {
    const dd = trigger.closest('.dd');
    const open = !dd.classList.contains('open');
    closeMenus(dd);
    dd.classList.toggle('open', open);
    trigger.setAttribute('aria-expanded', String(open));
    return;
  }
  // Sort options keep the menu open so a second click can flip the order.
  // (composedPath, because the sort menu redraws itself during the click.)
  // The View menu stays open too, so several fields can be ticked in a row.
  const path = e.composedPath();
  if (!path.includes($('#sort-menu')) && !path.includes($('#view-menu'))) closeMenus();

  const act = e.target.closest('[data-act]');
  if (act) runAction(act.dataset.act);

  const close = e.target.closest('[data-close]');
  if (close) close.closest('dialog').close();
});

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && document.querySelector('.dd.open')) { closeMenus(); return; }
  if (e.key === 'Escape' && document.body.classList.contains('side-open') && !wide() && !document.querySelector('dialog[open]')) {
    setSidebar(false);
    return;
  }
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (document.querySelector('dialog[open]') || $('#app').hidden) return;
  if (/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName) || document.activeElement.isContentEditable) return;
  const fn = SHORTCUTS[e.key] || SHORTCUTS[e.key.toLowerCase()];
  if (!fn) return;
  e.preventDefault();
  fn.run();
});

// ---- keyboard shortcuts (press ? for the list) ----
let hoverCardId = null;
$('#grid').addEventListener('mouseover', (e) => { const c = e.target.closest('.card'); hoverCardId = c ? Number(c.dataset.id) : null; });
$('#grid').addEventListener('mouseleave', () => { hoverCardId = null; });
// The crumb a shortcut acts on: the one under the mouse, or the only selected one.
function targetCrumb() {
  const id = hoverCardId ?? (S.sel.size === 1 ? [...S.sel][0] : null);
  return S.list.find((b) => b.id === id) || null;
}
const SHORTCUTS = {
  '/': { keys: '/', label: 'Search', run: () => q.focus() },
  n: { keys: 'N', label: 'New bookmark', run: () => openEditor() },
  f: { keys: 'F', label: 'New folder', run: () => runAction('add-folder') },
  e: { keys: 'E', label: 'Edit the crumb under the mouse (or the selected one)', run: () => { const b = targetCrumb(); if (b) openEditor(b); } },
  p: { keys: 'P', label: 'Favorite / unfavorite (selection or crumb under the mouse)', run: () => {
    if (S.sel.size) return togglePinSelection();
    const b = targetCrumb(); if (b) bulk(b.pinned ? 'unpin' : 'pin', {}, [b.id]);
  } },
  Delete: { keys: 'Delete', label: 'Move the selection to the Trash', run: () => { if (S.sel.size && S.view !== 'trash') bulk('trash'); } },
  t: { keys: 'T', label: 'Switch Day / Night / System', run: () => $('#theme-btn').click() },
  b: { keys: 'B', label: 'Show or hide the sidebar', run: () => $('#menu-btn').click() },
  '?': { keys: '?', label: 'This list', run: () => showShortcuts() },
};
// ---- saved page copies ----
// Shows saved Markdown safely: elements are built one by one, never as HTML.
function mdInline(text) {
  const out = [];
  const re = /\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)|\*\*([^*]+)\*\*|\*([^*\s][^*]*)\*|`([^`]+)`/g;
  let last = 0, m;
  while ((m = re.exec(text))) {
    if (m.index > last) out.push(text.slice(last, m.index));
    if (m[1]) out.push(h('a', { href: m[2], target: '_blank', rel: 'noopener noreferrer', text: m[1] }));
    else if (m[3]) out.push(h('strong', { text: m[3] }));
    else if (m[4]) out.push(h('em', { text: m[4] }));
    else out.push(h('code', { text: m[5] }));
    last = re.lastIndex;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}
function renderMarkdown(md) {
  const lines = (md || '').split('\n');
  const out = [];
  const special = /^(#{1,6} |- |• |> |```|\d{1,3}[.)] )/;
  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    if (line.startsWith('```')) {
      const code = [];
      for (i++; i < lines.length && !lines[i].startsWith('```'); i++) code.push(lines[i]);
      i++;
      out.push(h('pre', {}, h('code', { text: code.join('\n') })));
      continue;
    }
    const hd = /^(#{1,6}) (.*)/.exec(line);
    if (hd) { out.push(h('h' + Math.min(6, hd[1].length + 2), {}, ...mdInline(hd[2]))); i++; continue; }
    if (/^(- |• )/.test(line)) {
      const items = [];
      for (; i < lines.length && /^(- |• )/.test(lines[i]); i++) items.push(h('li', {}, ...mdInline(lines[i].slice(2))));
      out.push(h('ul', {}, ...items));
      continue;
    }
    if (/^\d{1,3}[.)] /.test(line)) {
      const items = [];
      for (; i < lines.length && /^\d{1,3}[.)] /.test(lines[i]); i++) items.push(h('li', {}, ...mdInline(lines[i].replace(/^\d{1,3}[.)] /, ''))));
      out.push(h('ol', {}, ...items));
      continue;
    }
    if (line.startsWith('> ')) {
      const q = [];
      for (; i < lines.length && lines[i].startsWith('> '); i++) q.push(lines[i].slice(2));
      out.push(h('blockquote', {}, ...mdInline(q.join(' '))));
      continue;
    }
    if (!line.trim()) { i++; continue; }
    const para = [];
    for (; i < lines.length && lines[i].trim() && !special.test(lines[i]); i++) para.push(lines[i]);
    out.push(h('p', {}, ...mdInline(para.join(' '))));
  }
  return out;
}
async function openCopy(b) {
  try {
    const c = await api('GET', `/api/bookmarks/${b.id}/copy`);
    $('#copy-title').textContent = c.title || b.name;
    $('#copy-meta').textContent = `Saved ${new Date(c.savedAt * 1000).toLocaleString()} · ${formatBytes(c.size)}` + (b.link === 2 ? ' · the site seems to be gone' : '');
    const open = $('#copy-open');
    open.href = b.url;
    $('#copy-text').replaceChildren(...renderMarkdown(c.text));
    $('#copy-again').onclick = () => saveCopyNow(b, true);
    $('#copy-dlg').showModal();
    $('#copy-text').scrollTop = 0;
  } catch (err) { toast(err.message); }
}
async function saveCopyNow(b, reopen = false) {
  toast('Saving a copy of the page…');
  try {
    await api('POST', `/api/bookmarks/${b.id}/copy`);
    await loadBookmarks();
    toast('Copy saved', { label: 'Read', fn: () => openCopy(S.list.find((x) => x.id === b.id) || b) });
    if (reopen) openCopy(S.list.find((x) => x.id === b.id) || b);
  } catch (err) {
    if (err.data && err.data.storageFull) askForSpace(err.data, 'this page copy');
    else toast(err.message);
  }
}

function renderShortcuts() {
  const rows = [
    ...Object.values(SHORTCUTS).map((s) => [s.keys, s.label]),
    ['Ctrl + A', 'Select every crumb shown'], ['Esc', 'Clear the selection, close a menu or window'],
    ['Ctrl + scroll', 'Make the cards bigger or smaller'], ['Right-click', 'Menu for a crumb'],
  ];
  $('#keys-list').replaceChildren(...rows.map(([k, l]) => h('div', { class: 'key-row' }, h('kbd', { text: k }), h('span', { text: l }))));
}
function showShortcuts() { openSettings('shortcuts'); }

function runAction(name) {
  switch (name) {
    case 'add-bookmark': return openEditor();
    case 'add-folder': return makeInSide() ? startMaker('folder', S.view > 0 ? S.view : 0) : openFolderDialog(null, S.view > 0 ? S.view : null);
    case 'add-tag': return makeInSide() ? startMaker('tag') : addTag();
    case 'add-smart': return openSmartDialog(null);
    case 'admin': return openAdmin();
    case 'profile': return openProfile();
    case 'settings': return openSettings();
    case 'shortcuts': return showShortcuts();
    case 'undo': renderUndoMenu(); return $('#undo-dlg').showModal();
    case 'signout': return signOut();
    case 'signin': return showAuth('login', true);
    case 'io': return openIO(null);
  }
}

// Storage bar under the name: used on the left, the limit on the right.
// ---- asking an admin for a bigger storage limit ----
const MB = 1024 * 1024;
function suggestLimit(needed) {
  // Just enough, rounded up to a friendly size.
  for (const step of [5, 10, 25, 50, 100, 250, 500, 1000, 2500, 5000]) if (step * MB >= needed * 1.1) return step * MB;
  return Math.ceil(needed / (1000 * MB)) * 1000 * MB;
}
async function askForSpace(info, what) {
  if (S.guest) { toast('Storage limit reached. Ask the owner for more space.'); return; }
  const need = Math.max(0, info.needed - info.limit);
  if (info.requested > 0) {
    toast(`You already asked for ${formatBytes(info.requested)}. Waiting for an admin.`);
    return;
  }
  const suggested = suggestLimit(info.needed);
  const ans = await ask({
    title: 'This goes over your storage limit',
    text: `Saving ${what} needs about ${formatBytes(need)} more than your limit (${formatBytes(info.used)} of ${formatBytes(info.limit)} used). `
      + 'Ask an admin for a bigger limit (in MB):',
    ok: 'Ask admin',
    input: { type: 'number', value: String(Math.round(suggested / MB)), min: String(Math.ceil(info.limit / MB) + 1), step: '1' },
  });
  if (!ans) return;
  const bytes = Math.round(Number(ans) * MB);
  try {
    await api('POST', '/api/me/limit-request', { bytes });
    await loadBookmarks();
    toast(`Asked for ${formatBytes(bytes)}. You'll see the answer here.`);
  } catch (err) { toast(err.message); }
}
let answerShown = '';
function showLimitAnswer() {
  const a = S.storage && S.storage.answer;
  if (!a || answerShown === a + S.storage.limit) return;
  answerShown = a + S.storage.limit;
  toast(a === 'approved' ? `More space granted: your limit is now ${formatBytes(S.storage.limit)}.` : 'Your request for more space was declined.');
  api('POST', '/api/me/limit-request', { seen: true }).catch(() => {});
}
async function answerLimit(u, approve) {
  try {
    await api('POST', `/api/users/${u.id}/limit-request`, { approve });
    toast(approve ? `${nameOf(u)} now has ${formatBytes(u.limitRequest)}` : `Declined ${nameOf(u)}'s request`);
    await loadUsers();
    await loadBookmarks();
  } catch (err) { toast(err.message); }
}

function meStorage() {
  const st = S.storage;
  if (!st || S.guest) return null;
  const bar = h('span', { class: 'bar' }, h('i'));
  const pct = st.limit > 0 ? Math.min(100, (st.used / st.limit) * 100) : 0;
  bar.firstChild.style.setProperty('width', pct.toFixed(1) + '%');
  if (pct >= 90) bar.classList.add('full');
  return h('div', { class: 'me-storage', title: st.limit > 0 ? `${pct.toFixed(0)}% of your space used` : 'No storage limit' },
    st.limit > 0 ? bar : null,
    h('div', { class: 'me-storage-nums' },
      h('span', { text: formatBytes(st.used) + (st.limit > 0 ? '' : ' used') }),
      h('span', { text: st.limit > 0 ? formatBytes(st.limit) : 'no limit' })),
    st.requested > 0 ? h('div', { class: 'me-request', text: `Asked for ${formatBytes(st.requested)} · waiting for an admin` }) : null);
}

function renderMe() {
  const guestUser = { username: 'Guest', avatar: '' };
  const u = S.guest ? guestUser : S.me;
  $('#me-name').textContent = nameOf(u);
  fillAvatar($('#me-avatar'), u);
  $('#me-dd').classList.toggle('has-notice', !S.guest && !!S.me?.isAdmin && S.limitRequests > 0);
  $('#me-dd [data-dd]').title = S.limitRequests > 0 && S.me?.isAdmin ? `${S.limitRequests} user${S.limitRequests === 1 ? '' : 's'} asked for more space` : '';
  const item = (act, ic, label) => h('button', { type: 'button', role: 'menuitem', 'data-act': act }, icon(ic), label);
  const head = h('div', { class: 'menu-head' }, avatarEl(u, 'sm'),
    h('div', {}, h('strong', { text: nameOf(u) }),
      h('span', { class: 'muted small', text: S.guest ? `Using ${nameOf(S.me)}'s crumbs` : `@${S.me.username}${S.me.isAdmin ? ' · Admin' : ''}` })),
    meStorage());
  const items = S.guest
    ? [item('undo', 'history', 'Undo history'), item('settings', 'gear', 'Settings'), h('hr'), item('signin', 'logout', 'Sign in')]
    : [S.me.isAdmin ? item('admin', 'shield', 'Admin') : null,
       item('profile', 'user', 'Profile'),
       item('io', 'swap', 'Import / export'),
       item('undo', 'history', 'Undo history'),
       item('settings', 'gear', 'Settings'),
       h('hr'),
       item('signout', 'logout', 'Sign out')];
  $('#me-menu').replaceChildren(head, h('hr'), ...items.filter(Boolean));
}

// ---------- sorting ----------

const SORTS = [
  { key: 'title', label: 'Title', def: 'asc', get: (b) => b.name },
  { key: 'created', label: 'Created', def: 'desc', num: true, get: (b) => b.created },
  { key: 'updated', label: 'Updated', def: 'desc', num: true, get: (b) => b.updated },
  { key: 'url', label: 'URL', def: 'asc', get: (b) => b.url.replace(/^https?:\/\/(www\.)?/i, '') },
  { key: 'description', label: 'Description', def: 'asc', get: (b) => b.description },
  { key: 'folder', label: 'Folder', def: 'asc', get: (b) => folderPath(b.folderId) },
];
const currentSort = () => SORTS.find((s) => s.key === prefs.sort.key) || SORTS[1];
const dirText = (s, dir) => (s.num ? (dir === 'asc' ? 'Oldest first' : 'Newest first') : (dir === 'asc' ? 'A to Z' : 'Z to A'));

function sorted(list) {
  if (S.view === 'dupes') return [...list].sort((a, b) => coll.compare(sameLinkKey(a.url), sameLinkKey(b.url)) || (a.created - b.created));
  const s = currentSort();
  const dir = prefs.sort.dir === 'asc' ? 1 : -1;
  return [...list].sort((a, b) => {
    if (!!a.pinned !== !!b.pinned && !a.deleted && !b.deleted) return a.pinned ? -1 : 1; // favorites stay on top
    let c;
    if (s.num) {
      c = (s.get(a) - s.get(b)) * dir;
    } else {
      const x = s.get(a) || '', y = s.get(b) || '';
      if (!x !== !y) return x ? -1 : 1; // empty values always go last
      c = coll.compare(x, y) * dir;
    }
    return c || (b.created - a.created) || (b.id - a.id);
  });
}

function renderSortMenu() {
  const cur = currentSort();
  $('#sort-menu').replaceChildren(
    h('div', { class: 'menu-cap', text: 'Sort by' }),
    ...SORTS.map((s) => {
      const active = s.key === cur.key;
      const desc = active && prefs.sort.dir === 'desc';
      return h('button', {
        type: 'button', role: 'menuitemradio', 'aria-checked': String(active),
        class: 'sort-item' + (active ? ' active' : '') + (desc ? ' desc' : ''),
        onclick: () => setSort(s),
      }, s.label, icon('arrowUp', 'dir'));
    }));
  // The header button just says what it sorts by, plus an up/down arrow.
  const desc = prefs.sort.dir === 'desc';
  const btn = $('#sort-btn');
  btn.replaceChildren(h('span', { class: 'lbl', text: cur.label }), icon('arrowUp', 'sort-dir' + (desc ? ' desc' : '')));
  btn.title = `Sorted by ${cur.label.toLowerCase()}, ${dirText(cur, prefs.sort.dir).toLowerCase()}`;
  btn.setAttribute('aria-label', btn.title);
}

function setSort(s) {
  if (prefs.sort.key === s.key) prefs.sort.dir = prefs.sort.dir === 'asc' ? 'desc' : 'asc';
  else prefs.sort = { key: s.key, dir: s.def };
  savePrefs();
  renderSortMenu();
  orderGrid();
  renderTree();
}

// ---------- search (expands when used) ----------

const q = $('#q');
const searchBox = $('#search');
function setSearchOpen(open) {
  searchBox.classList.toggle('open', open);
  $('#top').classList.toggle('searching', open && narrow());
}
q.addEventListener('focus', () => setSearchOpen(true));
q.addEventListener('blur', () => { if (!q.value || narrow()) setSearchOpen(false); });
q.addEventListener('input', () => { searchFrom = 'header'; S.q = q.value; filterGrid(); searchCopiesSoon(); });
// Words found only inside saved page copies (asked from the Pi, a moment after typing stops).
let copyHits = new Set(), copyHitsFor = '', copyTimer = 0;
function searchCopiesSoon() {
  clearTimeout(copyTimer);
  const words = S.q.toLowerCase().split(/\s+/).filter((t) => t && !t.startsWith('#')).join(' ');
  if (words.length < 3) { if (copyHits.size) { copyHits = new Set(); copyHitsFor = ''; filterGrid(); } return; }
  copyTimer = setTimeout(async () => {
    try {
      const r = await api('GET', '/api/copies/search?q=' + encodeURIComponent(words));
      if (S.q.toLowerCase().split(/\s+/).filter((t) => t && !t.startsWith('#')).join(' ') !== words) return;
      copyHits = new Set(r.ids || []); copyHitsFor = words;
      filterGrid();
    } catch { /* search still works on names and links */ }
  }, 350);
}
q.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') { q.value = ''; S.q = ''; filterGrid(); q.blur(); }
});

// ---------- folders (data) ----------

function indexFolders() {
  S.fmap = new Map(S.folders.map((f) => [f.id, f]));
  S.kids = new Map();
  for (const f of S.folders) {
    const p = f.parentId && S.fmap.has(f.parentId) ? f.parentId : 0;
    if (!S.kids.has(p)) S.kids.set(p, []);
    S.kids.get(p).push(f);
  }
  for (const list of S.kids.values()) list.sort((a, b) => (a.position - b.position) || coll.compare(a.name, b.name));
  S.totals = new Map();
  for (const b of S.list) {
    for (let id = b.folderId, guard = 0; id && S.fmap.has(id) && guard < 100; id = S.fmap.get(id).parentId, guard++) {
      S.totals.set(id, (S.totals.get(id) || 0) + 1);
    }
  }
}

function folderPath(id) {
  const parts = [];
  for (let cur = id, guard = 0; cur && S.fmap.has(cur) && guard < 100; cur = S.fmap.get(cur).parentId, guard++) {
    parts.unshift(S.fmap.get(cur).name);
  }
  return parts.join(' / ');
}

function subtree(id) {
  const out = new Set([id]);
  const walk = (pid) => (S.kids.get(pid) || []).forEach((f) => { out.add(f.id); walk(f.id); });
  walk(id);
  return out;
}

// Fill a <select> with the folder tree.
function folderOptions(select, { selected = null, exclude = new Set(), rootLabel, allowNew = false }) {
  const opts = [h('option', { value: '', text: rootLabel })];
  const walk = (pid, depth) => {
    for (const f of S.kids.get(pid) || []) {
      if (exclude.has(f.id)) continue;
      opts.push(h('option', { value: String(f.id), text: ' '.repeat(depth) + f.name }));
      walk(f.id, depth + 1);
    }
  };
  walk(0, 0);
  if (allowNew) opts.push(h('option', { value: '__new', text: '+ New folder…' }));
  select.replaceChildren(...opts);
  select.value = selected == null ? '' : String(selected);
}

// ---------- folder looks: color + icon ----------

const FOLDER_COLORS = ['', '#8e8e93', '#e5484d', '#f76b15', '#f5b400', '#30a46c', '#12a594', '#3e63dd', '#8e4ec6', '#d6409f', '#a07553'];

// ---- color rows (folders, tags, accent): no color, a picker, then recent colors ----
const RECENT_MAX = 9;
const RECENT_START = ['#e5484d', '#f76b15', '#f5b400', '#30a46c', '#12a594', '#3e63dd', '#8e4ec6', '#d6409f', '#a07553'];
function recentColors() {
  const list = readStore('crumbs.recentColors', null);
  return Array.isArray(list) && list.length ? list.slice(0, RECENT_MAX) : RECENT_START.slice();
}
// A color picked with the picker goes first; the oldest drops off the end.
function rememberColor(c) {
  if (!c) return;
  c = c.toLowerCase();
  const list = recentColors();
  if (list.includes(c)) return;
  writeStore('crumbs.recentColors', [c, ...list].slice(0, RECENT_MAX));
}
// Builds the swatches for one row. onPick(color) gets '' for "no color".
function colorRow(current, onPick, noneLabel = 'No color') {
  current = (current || '').toLowerCase();
  const swatch = (c) => {
    const b = h('button', {
      type: 'button', class: 'swatch' + (c ? '' : ' none') + (current === c ? ' on' : ''),
      title: c || noneLabel, 'aria-label': c ? `Color ${c}` : noneLabel, 'aria-pressed': String(current === c),
      onclick: () => onPick(c),
    });
    if (c) b.style.setProperty('--sw', c); // style="" text is blocked by the page's security policy
    return b;
  };
  const recent = recentColors();
  const custom = current && !recent.includes(current);
  const input = h('input', { type: 'color', 'aria-label': 'Pick any color', value: current || '#3e63dd',
    onchange: (e) => { rememberColor(e.target.value); onPick(e.target.value.toLowerCase()); } });
  const picker = h('label', { class: 'swatch picker' + (custom ? ' on' : ''), title: 'Pick any color' }, input);
  if (custom) picker.style.setProperty('--sw', current);
  return [swatch(''), picker, ...recent.map(swatch)];
}
const FOLDER_ICONS = {
  folder: UI_ICONS.folder,
  star: '<path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z"/>',
  heart: '<path d="M12 20s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7a4.3 4.3 0 0 1 7.5 2.8C19.5 15.4 12 20 12 20z"/>',
  work: '<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M9 7V5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2M3 12.5h18"/>',
  home: '<path d="M3.5 11L12 4l8.5 7v9a1 1 0 0 1-1 1H15v-6H9v6H4.5a1 1 0 0 1-1-1z"/>',
  code: '<path d="M8 7l-5 5 5 5M16 7l5 5-5 5"/>',
  book: '<path d="M4 4.5h6a2 2 0 0 1 2 2V20a1.5 1.5 0 0 0-1.5-1.5H4zM20 4.5h-6a2 2 0 0 0-2 2V20a1.5 1.5 0 0 1 1.5-1.5H20z"/>',
  music: '<path d="M9 18V5l11-2v13"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="17.5" cy="16" r="2.5"/>',
  film: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M7.5 4v16M16.5 4v16M3 9h4.5M3 15h4.5M16.5 9H21M16.5 15H21"/>',
  camera: '<path d="M4 7h3l2-3h6l2 3h3a1 1 0 0 1 1 1v11a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V8a1 1 0 0 1 1-1z"/><circle cx="12" cy="13" r="3.8"/>',
  game: '<rect x="2.5" y="7" width="19" height="11" rx="5.5"/><path d="M7 10.5v4M5 12.5h4"/><circle cx="15.5" cy="11.5" r=".6"/><circle cx="17.8" cy="13.7" r=".6"/>',
  cart: '<circle cx="9" cy="20" r="1.4"/><circle cx="18" cy="20" r="1.4"/><path d="M2.5 3.5h3l2.5 12.5h11l2-8.5H6.4"/>',
  travel: '<path d="M21 3L3 10.5l7.5 3L13.5 21z"/><path d="M10.5 13.5L21 3"/>',
  idea: '<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.6 10.8c.6.5 1 1.2 1 2V16h5.2v-.2c0-.8.4-1.5 1-2A6 6 0 0 0 12 3z"/>',
  coffee: '<path d="M4 9h12v5a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5z"/><path d="M16 10.5h1.5a2.5 2.5 0 0 1 0 5H16M8 3.5V6M12 3.5V6"/>',
  leaf: '<path d="M5 19C5 10 11 5 20 4c-.5 9-6 15-15 15z"/><path d="M5 19l8-8"/>',
  bolt: '<path d="M13 2.5L5 14h6l-1 7.5L18 10h-6z"/>',
  flag: '<path d="M5 21V4M5 4h12l-2.5 4.5L17 13H5"/>',
  box: '<path d="M3 7.5l9-4.5 9 4.5v9L12 21l-9-4.5z"/><path d="M3 7.5l9 4.5 9-4.5M12 12v9"/>',
  globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/>',
  tag: '<path d="M3 12V4a1 1 0 0 1 1-1h8l9 9-9 9z"/><circle cx="7.5" cy="7.5" r="1.4"/>',
  link: '<path d="M10 14a4.5 4.5 0 0 0 6.4 0l3-3a4.5 4.5 0 0 0-6.4-6.4L11.5 6"/><path d="M14 10a4.5 4.5 0 0 0-6.4 0l-3 3a4.5 4.5 0 0 0 6.4 6.4l1.5-1.5"/>',
  school: '<path d="M2 9l10-5 10 5-10 5z"/><path d="M6 11v5c2 2 10 2 12 0v-5M22 9v5"/>',
  money: '<rect x="2.5" y="6" width="19" height="12" rx="2"/><circle cx="12" cy="12" r="2.8"/><path d="M6 9v6M18 9v6"/>',
};

function folderIcon(f, cls = 'ico') {
  const name = f && f.icon && FOLDER_ICONS[f.icon] ? f.icon : 'folder';
  const svg = icon(name, cls, FOLDER_ICONS);
  if (f && f.color) svg.style.setProperty('color', f.color);
  return svg;
}

// ---------- bookmarks list ----------

async function loadBookmarks() {
  const data = await api('GET', '/api/bookmarks');
  S.list = data.bookmarks || [];
  S.trash = data.trash || [];
  S.trashDays = data.trashDays ?? 30;
  S.options = data.options || null;
  S.folders = data.folders || [];
  hayCache = new Map();
  S.savedTags = data.tags || [];
  S.tagColors = data.tagColors || {};
  S.smart = data.smart || [];
  S.storage = data.storage || null;
  S.limitRequests = data.limitRequests || 0;
  S.pageCopies = data.pageCopies !== false;
  S.copySettings = data.copySettings || { new: 'text' };
  if (!prefsFromServer) {
    prefsFromServer = true;
    if (data.prefs && typeof data.prefs === 'object' && !Array.isArray(data.prefs)) {
      // The account has settings: they win over this browser's (except the per-device ones).
      for (const [k, v] of Object.entries(data.prefs)) if (!LOCAL_PREFS.has(k)) prefs[k] = v;
      writeStore('crumbs.prefs', prefs);
      applyPrefs();
      layoutHeader();
    } else if (S.me && !S.guest) {
      savePrefs(); // first time: this browser's settings become the account's
    }
  }
  showLimitAnswer();
  if (S.me) renderMe();
  if (typeof S.view === 'string' && S.view.startsWith('smart:') && !smartById(S.view)) S.view = null;
  indexFolders();
  if (S.view > 0 && !S.fmap.has(S.view)) S.view = null;
  buildCards();
  renderTree();
}

// Search-result links (Google, YouTube, …) have no page picture worth taking,
// so their card shows a drawn search box with the words that were searched.
const SEARCHES = [
  [/(^|\.)google\.[a-z.]+$/, '/search', 'q', 'Google'],
  [/(^|\.)youtube\.com$/, '/results', 'search_query', 'YouTube'],
  [/(^|\.)bing\.com$/, '/search', 'q', 'Bing'],
  [/(^|\.)duckduckgo\.com$/, '/', 'q', 'DuckDuckGo'],
  [/(^|\.)search\.brave\.com$/, '/search', 'q', 'Brave'],
  [/(^|\.)ecosia\.org$/, '/search', 'q', 'Ecosia'],
  [/(^|\.)search\.yahoo\.com$/, '/search', 'p', 'Yahoo'],
  [/(^|\.)startpage\.com$/, '/', 'query', 'Startpage'],
  [/(^|\.)reddit\.com$/, '/search', 'q', 'Reddit'],
  [/(^|\.)amazon\.[a-z.]+$/, '/s', 'k', 'Amazon'],
  [/(^|\.)github\.com$/, '/search', 'q', 'GitHub'],
];
function searchOf(url) {
  let u;
  try { u = new URL(url); } catch { return null; }
  const host = u.hostname.replace(/^www\./, '');
  for (const [re, path, param, site] of SEARCHES) {
    if (!re.test(host) || !u.pathname.startsWith(path)) continue;
    const q = (u.searchParams.get(param) || '').trim();
    if (q) return { site, q, icon: `${u.origin}/favicon.ico` };
  }
  return null;
}
function searchThumb(s, icon) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  svg.innerHTML = '<path fill-rule="evenodd" d="M10.5 3a7.5 7.5 0 0 1 6 12l4.8 4.8-1.5 1.5-4.8-4.8A7.5 7.5 0 1 1 10.5 3zm0 2a5.5 5.5 0 1 0 0 11 5.5 5.5 0 0 0 0-11z"/>';
  return h('div', { class: 'thumb-search' },
    h('div', { class: 'ts-site' },
      h('img', { src: icon || s.icon, alt: '', loading: 'lazy', draggable: 'false', onerror: (e) => e.target.remove() }),
      h('span', { text: s.site })),
    h('div', { class: 'ts-box' }, svg, h('span', { text: s.q })));
}

function buildCards() {
  cards = new Map([...S.list, ...S.trash].map((b) => [b.id, card(b)]));
  orderGrid();
}

const DATE_FMT = new Intl.DateTimeFormat(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
const shortDate = (sec) => DATE_FMT.format(new Date(sec * 1000));

function card(b) {
  const host = hostOf(b.url);
  const noDrag = { draggable: 'false' };
  const thumb = h('div', { class: 'thumb' },
    b.thumb
      ? h('img', { src: b.thumb, alt: '', loading: 'lazy', decoding: 'async', ...noDrag })
      : searchOf(b.url) ? searchThumb(searchOf(b.url), b.icon)
      : h('div', { class: 'thumb-empty' },
          b.icon ? h('img', { src: b.icon, alt: '', loading: 'lazy', ...noDrag }) : h('span', { text: firstLetter(b.name || host) })),
    b.link === 2 && !b.deleted ? h('span', { class: 'badge-broken', title: b.linkError || 'This link seems broken' }, icon('alert'), 'Broken') : null,
    b.pinned && !b.deleted ? h('span', { class: 'badge-pin', title: 'Favorite (kept at the top)' }, icon('star')) : null);
  const folder = b.folderId && S.fmap.get(b.folderId);
  let tag = null;
  if (folder) {
    tag = h('span', { class: 'tag', title: folderPath(folder.id) }, folderIcon(folder, 'tag-ico'), folder.name);
  }
  const body = h('div', { class: 'card-body' },
    h('div', { class: 'card-title' },
      b.icon ? h('img', { class: 'fav', src: b.icon, alt: '', loading: 'lazy', ...noDrag }) : null,
      h('span', { text: b.name })),
    h('div', { class: 'card-meta' }, h('span', { class: 'card-host', text: host }), tag),
    b.description ? h('p', { class: 'card-desc', text: b.description }) : null,
    h('span', { class: 'card-age', text: shortAge(b.created) }), // these two only show in the row styles
    h('span', { class: 'card-state' + (b.link === 2 ? ' bad' : ''), text: b.link === 2 ? 'Broken' : b.link === 1 ? 'OK' : '–' }),
    h('div', { class: 'card-dates' },
      b.created ? h('span', { class: 'd-created', text: 'Created ' + shortDate(b.created) }) : null,
      b.updated ? h('span', { class: 'd-updated', text: 'Updated ' + shortDate(b.updated) }) : null));

  const tags = b.tags && b.tags.length
    ? h('div', { class: 'card-tags' }, ...b.tags.slice(0, 5).map((t) => {
        const c = (S.tagColors || {})[t];
        const el = h('button', { type: 'button', class: 'hash' + (c ? ' colored' : ''), text: '#' + t, title: `Show #${t}`, onclick: () => selectView('tag:' + t) });
        if (c) el.style.setProperty('--tc', c);
        return el;
      }))
    : null;

  const actions = b.deleted
    ? h('div', { class: 'card-actions' },
        h('button', { class: 'card-edit', type: 'button', title: 'Restore', 'aria-label': `Restore ${b.name}`, onclick: () => restoreBookmark(b) }, icon('restore')),
        h('button', { class: 'card-edit', type: 'button', title: 'Delete forever', 'aria-label': `Delete ${b.name} forever`, onclick: () => deleteForever(b) }, icon('trash')))
    : h('button', { class: 'card-edit', type: 'button', title: 'Edit', 'aria-label': `Edit ${b.name}`, onclick: () => openEditor(b) }, icon('edit'));

  const check = h('button', {
    type: 'button', class: 'card-check', role: 'checkbox', 'aria-checked': 'false',
    title: 'Select (Shift-click selects a range)', 'aria-label': `Select ${b.name}`,
    onclick: (e) => toggleSelect(b.id, e.shiftKey),
  }, icon('check'));

  const fc = folder && folder.color;
  const el = h('article', { class: 'card' + (b.deleted ? ' trashed' : '') + (fc ? ' has-fc' : ''), draggable: 'false' },
    h('a', { class: 'card-link', href: b.url, target: prefs.newTab ? '_blank' : null, rel: 'noopener noreferrer', title: b.url, draggable: 'false' }, thumb, body),
    tags, check, actions);
  el.dataset.id = b.id;
  if (fc) el.style.setProperty('--fc', fc);
  // While something is selected, clicking a card selects instead of opening it.
  el.querySelector('.card-link').addEventListener('click', (e) => {
    if (S.sel.size) { e.preventDefault(); toggleSelect(b.id, e.shiftKey); return; }
    // The site is gone but Crumbs kept a copy: show that instead.
    if (b.link === 2 && b.copied && !e.ctrlKey && !e.metaKey && !e.shiftKey) { e.preventDefault(); openCopy(b); }
  });
  bookmarkDrag(el, b);
  el.addEventListener('contextmenu', (e) => cardMenu(e, b));
  return el;
}

let viewSet = new Set();
function inView(b) {
  if (S.view === 'trash') return !!b.deleted;
  if (b.deleted) return false;
  if (S.view === null) return true;
  if (S.view === 0) return !b.folderId || !S.fmap.has(b.folderId);
  if (S.view === 'broken') return b.link === 2;
  if (S.view === 'fav') return !!b.pinned;
  if (S.view === 'dupes') return duplicateIds().has(b.id);
  if (typeof S.view === 'string' && S.view.startsWith('tag:')) return (b.tags || []).includes(S.view.slice(4));
  if (typeof S.view === 'string' && S.view.startsWith('smart:')) { const f = smartById(S.view); return !!f && matchesSearch(b, smartTerms(f.query)); }
  return viewSet.has(b.folderId);
}

function viewTitle() {
  if (S.view === null) return 'All crumbs';
  if (S.view === 0) return 'Uncategorized';
  if (S.view === 'trash') return 'Trash';
  if (S.view === 'broken') return 'Broken links';
  if (S.view === 'fav') return 'Favorites';
  if (S.view === 'dupes') return 'Duplicates';
  if (typeof S.view === 'string' && S.view.startsWith('tag:')) return '#' + S.view.slice(4);
  if (typeof S.view === 'string' && S.view.startsWith('smart:')) return smartById(S.view)?.name || 'Smart folder';
  return folderPath(S.view);
}

// Put the cards in sort order (only needed when data or sort changes).
function orderGrid() {
  $('#grid').replaceChildren(...sorted([...S.list, ...S.trash]).map((b) => cards.get(b.id)));
  filterGrid();
}

// Each crumb's search text is built once per load, not on every key press or
// smart-folder count (that matters with thousands of crumbs).
let hayCache = new Map();

// Duplicates: the same link saved more than once (with or without www., https,
// a trailing / or a #section, like the server's duplicate rule). A # part that is
// an address inside a web app (#/mail, #inbox/12, #id=5) makes it another link.
function sameLinkKey(url) {
  try {
    const u = new URL(url);
    return u.hostname.toLowerCase().replace(/^www\./, '') + u.pathname.replace(/\/+$/, '') + (u.search.length > 1 ? u.search : '')
      + (/[/!=]/.test(u.hash) && !u.hash.startsWith('#:~:') ? u.hash : '');
  } catch { return (url || '').trim().toLowerCase(); }
}
let dupeCache = null, dupeFor = null;
function duplicateIds() {
  if (dupeFor === S.list) return dupeCache;
  const groups = new Map();
  for (const b of S.list) {
    const k = sameLinkKey(b.url);
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k).push(b.id);
  }
  dupeCache = new Set([...groups.values()].filter((g) => g.length > 1).flat());
  dupeFor = S.list;
  return dupeCache;
}
function matchesSearch(b, terms) {
  let hay = hayCache.get(b);
  if (hay === undefined) {
    hay = `${b.name} ${b.url} ${b.description} ${folderPath(b.folderId)}`.toLowerCase();
    hayCache.set(b, hay);
  }
  const tags = b.tags || [];
  return terms.every((t) => (t.startsWith('#') && t.length > 1
    ? tags.some((x) => x.startsWith(t.slice(1)))
    : hay.includes(t) || tags.some((x) => x.includes(t))));
}

function filterGrid() {
  viewSet = S.view > 0 ? subtree(S.view) : new Set();
  const terms = S.q.toLowerCase().split(/\s+/).filter(Boolean);
  let shown = 0;
  for (const b of [...S.list, ...S.trash]) {
    const ok = inView(b) && (typeof styleFilter !== 'function' || styleFilter(b)) && (!terms.length || matchesSearch(b, terms) || (copyHits.has(b.id) && terms.every((t) => !t.startsWith('#'))));
    cards.get(b.id).hidden = !ok;
    if (ok) shown++;
  }
  // A selection only makes sense for what's on screen.
  for (const id of [...S.sel]) if (cards.get(id)?.hidden !== false) S.sel.delete(id);
  updateSelection();

  const trash = S.view === 'trash';
  $('#view-title').textContent = viewTitle();
  $('#view-clear').hidden = S.view === null;
  $('#view-empty').hidden = !trash || !S.trash.length;
  $('#view-count').textContent = (S.q.trim()
    ? `${shown} result${shown === 1 ? '' : 's'} for “${S.q.trim()}”`
    : `${shown} crumb${shown === 1 ? '' : 's'}`) + (trash ? (S.trashDays ? ` · deleted for good after ${S.trashDays} day${S.trashDays === 1 ? '' : 's'}` : ' · kept until you empty it') : '');
  const crumbs = layoutHome();
  $('#grid').hidden = !crumbs;
  $('.view-head').hidden = !crumbs;
  const empty = $('#empty');
  empty.hidden = shown > 0 || !crumbs;
  empty.textContent = trash ? (S.q.trim() ? 'Nothing in the trash matches that.' : 'The trash is empty.')
    : S.view === 'broken' ? 'No broken links. Nice.'
    : !S.list.length ? 'No crumbs yet. Hit “Add” and drop your first one.'
    : S.q.trim() ? 'No crumbs match that.' : 'Nothing here yet.';
  if (typeof skinRefresh === 'function') skinRefresh(); // skins.js
}

function selectView(v) {
  S.view = v;
  // Remembered for "Open Crumbs at: Last place visited" (not the Trash or Broken links).
  if (v !== 'trash' && v !== 'broken' && prefs.lastView !== v) { prefs.lastView = v; savePrefs(); }
  filterGrid();
  renderTree();
  if (!wide()) setSidebar(false);
}
$('#view-clear').addEventListener('click', () => selectView(null));

// ---------- home ----------
// All crumbs is Home: a row of stats and panels above (or below) the crumbs.
// The pen makes everything wobble so you can remove, add and reorder pieces.

const HOME_TILES = {
  crumbs: { icon: 'all', label: 'crumbs', n: () => S.list.length },
  folders: { icon: 'folder', label: 'folders', n: () => S.folders.length },
  tags: { icon: 'tag', label: 'tags', n: () => allTags().length },
  favorites: { icon: 'star', label: 'favorites', n: () => S.list.filter((b) => b.pinned).length },
  copies: { icon: 'book', label: 'saved copies', n: () => S.list.filter((b) => b.copied).length },
  month: { icon: 'history', label: 'added this month', n: () => addedSince(new Date(new Date().getFullYear(), new Date().getMonth(), 1)) },
  week: { icon: 'history', label: 'added this week', n: () => addedSince(new Date(Date.now() - 7 * 864e5)) },
  sites: { icon: 'link', label: 'different sites', n: () => new Set(S.list.map((b) => hostOf(b.url))).size },
  uncategorized: { icon: 'inbox', label: 'uncategorized', n: () => S.list.filter((b) => !b.folderId || !S.fmap.has(b.folderId)).length, view: 0 },
  untagged: { icon: 'tag', label: 'without tags', n: () => S.list.filter((b) => !(b.tags || []).length).length },
  broken: { icon: 'alert', label: 'broken links', n: () => S.list.filter((b) => b.link === 2).length, view: 'broken' },
  dupes: { icon: 'copy', label: 'duplicates', n: () => duplicateIds().size, view: 'dupes' },
  trash: { icon: 'trash', label: 'in the trash', n: () => S.trash.length, view: 'trash' },
};
const HOME_PANELS = {
  stats: 'Stats', crumbs: 'All crumbs', added: 'Added lately', newest: 'Newest crumbs', favorites: 'Favorites',
  uncat: 'Uncategorized', spotlight: 'Spotlight', sites: 'Top sites', folders: 'Biggest folders', tags: 'Top tags', rediscover: 'Rediscover',
  // Header items as panels (they can be dragged between the header and Home).
  'h-search': 'Search', 'h-add': 'Quick add', 'h-sort': 'Sort', 'h-view': 'View', 'h-theme': 'Day / Night',
};
const HOME_DEFAULT = { tiles: ['crumbs', 'folders', 'tags', 'favorites', 'copies', 'trash'], panels: ['stats', 'added', 'newest', 'crumbs'] };
let homeEdit = false;
const HOME_MAX_TILES = 6;

// The styles with a Home of their own remember it apart; the first four share one.
const homeStore = () => (STYLES[prefs.skin].home ? prefs.homeBy?.[prefs.skin] : prefs.home) || {};
const homeDefault = () => ({ tiles: HOME_DEFAULT.tiles, panels: STYLES[prefs.skin].home?.panels || HOME_DEFAULT.panels });
function homeLayout() {
  const l = homeStore();
  const ok = (list, known, def) => (Array.isArray(list) ? list.filter((x, i) => known[x] && list.indexOf(x) === i) : def.slice());
  const out = { tiles: ok(l.tiles, HOME_TILES, homeDefault().tiles).slice(0, HOME_MAX_TILES), panels: ok(l.panels, HOME_PANELS, homeDefault().panels) };
  const side = homeSides()[prefs.skin];
  if (Array.isArray(side)) out.side = side.filter((x) => x !== 'crumbs' && out.panels.includes(x));
  return out;
}
// On wide screens some styles (col in theme.js) have a second column on the right of Home.
// l.side says which panels are in it. Until you move one, that's everything above the
// crumbs in Google and what the style starts with in the others. Each remembers its own.
const SIDE_MQ = matchMedia('(min-width: 1200px)');
const sideSkin = () => !!STYLES[prefs.skin].col;
const homeHasSide = () => sideSkin() && SIDE_MQ.matches;
SIDE_MQ.addEventListener('change', () => { if (sideSkin()) filterGrid(); });
const homeSides = () => homeStore().sides || (Array.isArray(homeStore().side) ? { google: homeStore().side } : {}); // .side: before Classic had one
function keepHome(l) {
  const sides = { ...homeSides() };
  if (l.side) sides[prefs.skin] = l.side; else delete sides[prefs.skin];
  const home = { tiles: l.tiles, panels: l.panels, sides };
  if (STYLES[prefs.skin].home) prefs.homeBy = { ...prefs.homeBy, [prefs.skin]: home }; else prefs.home = home;
}
function sidePanels(l) {
  if (l.side) return l.side;
  if (prefs.skin === 'google') return l.panels.slice(0, Math.max(0, l.panels.indexOf('crumbs')));
  return (STYLES[prefs.skin].home?.side || []).filter((p) => l.panels.includes(p));
}
// Adds a panel where you see it: in Google's side column, or right above the crumbs.
function addPanel(l, id) {
  if (id !== 'crumbs' && homeHasSide() && prefs.skin === 'google') { placeInHome(l, id, { ref: null, col: 'side' }); return; }
  const at = id === 'crumbs' ? -1 : l.panels.indexOf('crumbs');
  l.panels.splice(at < 0 ? l.panels.length : at, 0, id);
}
function saveHome(l) { keepHome(l); savePrefs(); filterGrid(); }
function addedSince(d) { const t = d.getTime() / 1000; return S.list.filter((b) => (b.created || 0) >= t).length; }

// Shows or hides Home. Returns whether the crumbs grid shows too.
function layoutHome() {
  const l = homeLayout();
  document.documentElement.dataset.panels = panelLook();
  document.documentElement.toggleAttribute('data-homecol', sideSkin());
  const typed = !!S.q.trim();
  // Words typed in Home's own search panel keep Home on screen, results below it.
  const on = S.view === null && (!typed || (searchFrom === 'home' && l.panels.includes('h-search')));
  if (!on && homeEdit) { homeEdit = false; layoutHeader(); }
  $('#home-top').hidden = !on;
  $('#home-bottom').hidden = !on || homeEdit;
  const side = on && homeHasSide() ? sidePanels(l) : [];
  const withSide = side.length > 0 && !homeEdit;
  $('#home-side').hidden = !withSide;
  $('#main').classList.toggle('with-side', withSide);
  if (!withSide) $('#home-side').replaceChildren();
  if (!on) return true;
  const main = l.panels.filter((p) => !side.includes(p));
  const at = main.indexOf('crumbs');
  // Rebuilding the panels must not steal the cursor from a panel's search box.
  const ae = document.activeElement;
  const keep = ae?.dataset?.hpanel ? { k: ae.dataset.hpanel, s: ae.selectionStart, e: ae.selectionEnd } : null;
  const refocus = () => {
    if (!keep) return;
    const n = document.querySelector(`[data-hpanel="${keep.k}"]`);
    if (!n || n === document.activeElement) return;
    n.focus();
    try { n.setSelectionRange(keep.s, keep.e); } catch { /* not a text box */ }
  };
  const hdr = h('div', { class: 'home-head' + (homeEdit ? ' edit-banner' : '') },
    homeEdit ? h('strong', { text: 'Editing Home' }) : null,
    homeEdit ? h('span', { class: 'small', text: homeHasSide()
      ? 'Hold and drag to move: up, down, to the side column, or into the header. × removes, add more at the bottom.'
      : 'Hold and drag to move, also in the header and between the header and Home. × removes, add more at the bottom.' }) : null,
    h('span', { class: 'spacer' }),
    homeEdit ? h('button', { type: 'button', class: 'btn small', text: 'Reset', onclick: () => {
      delete prefs.header;
      saveLayouts(null, { tiles: homeDefault().tiles.slice(), panels: homeDefault().panels.slice() });
    } }) : null,
    homeEdit
      ? h('button', { type: 'button', class: 'btn small primary', text: 'Done', onclick: () => { homeEdit = false; layoutHeader(); filterGrid(); } })
      : h('button', { type: 'button', class: 'icon-btn', title: 'Edit Home and the header', 'aria-label': 'Edit Home and the header', onclick: () => { homeEdit = true; layoutHeader(); filterGrid(); } }, icon('edit')));
  const top = h('div', { class: 'home' + (homeEdit ? ' editing' : '') }, withSide ? null : hdr);
  if (homeEdit) {
    if (homeHasSide()) {
      const mainCol = h('div', { class: 'home-col', 'data-col': 'main' }), sideCol = h('div', { class: 'home-col home-side', 'data-col': 'side' });
      placeBlocks(mainCol, main, l);
      placeBlocks(sideCol, l.panels.filter((p) => side.includes(p)), l);
      dropSpots(mainCol, main);
      if (!main.length) mainCol.append(h('p', { class: 'col-empty', text: 'Drop panels here' }));
      if (!side.length) sideCol.append(h('p', { class: 'col-empty', text: 'Drop panels here to put them on the side' }));
      top.append(h('div', { class: 'home-cols' }, mainCol, sideCol));
    } else {
      const col = h('div', { class: 'home-col' });
      placeBlocks(col, l.panels, l);
      dropSpots(col, l.panels);
      top.append(col);
    }
    top.append(addBar(l));
    $('#home-top').replaceChildren(top);
    $('#home-bottom').replaceChildren();
    return false;
  }
  placeBlocks(top, at < 0 ? main : main.slice(0, at), l);
  $('#home-top').hidden = withSide && !top.children.length;
  if (withSide) {
    const col = h('div', { class: 'home home-side' }, hdr);
    placeBlocks(col, l.panels.filter((p) => side.includes(p)), l);
    $('#home-side').replaceChildren(col);
  }
  const bottom = h('div', { class: 'home' });
  if (at >= 0) placeBlocks(bottom, main.slice(at + 1), l);
  $('#home-top').replaceChildren(top);
  $('#home-bottom').replaceChildren(bottom);
  refocus();
  return at >= 0 || typed;
}

// While editing: marked places right above and below the crumbs, when no panel is there yet.
function dropSpots(col, ids) {
  const at = ids.indexOf('crumbs'), block = col.querySelector('[data-kind="panel"][data-id="crumbs"]');
  if (at < 0 || !block) return;
  if (at === 0) block.before(h('p', { class: 'drop-spot', 'data-spot': 'above', text: 'Drop panels here to show them above your crumbs' }));
  if (at === ids.length - 1) block.after(h('p', { class: 'drop-spot', 'data-spot': 'below', text: 'Drop here for the very bottom, below all your crumbs' }));
}

// Full-width blocks (stats, crumbs) stand alone; the others share rows.
function placeBlocks(into, ids, l) {
  const look = panelLook();
  if (look !== 'original') return placeLook(into, ids, l, look);
  let row = null;
  for (const id of ids) {
    const el = homeBlock(id, l);
    if (id === 'stats' || id === 'crumbs') { row = null; into.append(el); continue; }
    if (!row) { row = h('div', { class: 'panels' }); into.append(row); }
    row.append(el);
  }
}

function editable(el, kind, id, l) {
  if (!homeEdit) return el;
  const list = kind === 'tile' ? l.tiles : l.panels;
  el.classList.add('wobble');
  el.dataset.kind = kind;
  el.dataset.id = id;
  // Press and drag to move (mouse, pen or finger). A ghost follows the
  // pointer; the piece under it shows where the dragged one will land.
  // Search, Add, Sort, View and Day / Night panels can go back into the header.
  el.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || e.target.closest('.edit-x')) return;
    e.stopPropagation();
    dragWithGhost(el, e,
      (x, y) => {
        if (kind === 'tile') {
          const under = document.elementFromPoint(x, y)?.closest('[data-kind="tile"]');
          if (!under || under === el) return null;
          const r = under.getBoundingClientRect();
          return { where: 'home', ref: under.dataset.id, after: x > r.left + r.width / 2, el: under };
        }
        const ho = homeDrop(x, y);
        if (ho && ho.ref !== id && (ho.ref || ho.col) && !(id === 'crumbs' && ho.col === 'side')) return { ...ho, where: 'home' };
        if (PANEL_HEADER[id]) {
          const hd = headerDrop(x, y);
          if (hd) return { ...hd, where: 'header' };
        }
        return null;
      },
      (spot) => {
        if (spot.where === 'header') {
          l.panels = l.panels.filter((p) => p !== id);
          if (l.side) l.side = l.side.filter((p) => p !== id);
          return saveLayouts(placeInHeader(headerLayout(), PANEL_HEADER[id], spot), l);
        }
        if (kind === 'panel') return saveHome(placeInHome(l, id, spot));
        list.splice(list.indexOf(id), 1);
        list.splice(list.indexOf(spot.ref) + (spot.after ? 1 : 0), 0, id);
        saveHome(l);
      });
  });
  el.append(h('button', { type: 'button', class: 'edit-x', title: 'Remove', 'aria-label': 'Remove', onclick: (e) => {
    e.stopPropagation(); list.splice(list.indexOf(id), 1); saveHome(l);
  } }, icon('close')));
  return el;
}

function addBar(l) {
  const chip = (label, fn) => h('button', { type: 'button', class: 'add-chip', onclick: fn }, '+ ' + label);
  const panels = Object.keys(HOME_PANELS).filter((p) => !l.panels.includes(p));
  const tiles = Object.keys(HOME_TILES).filter((t) => !l.tiles.includes(t));
  const missing = Object.keys(HEADER_PANEL).filter((id) => !headerHas(id));
  const look = panelLook();
  return h('div', { class: 'add-bar' },
    h('div', { class: 'add-group' }, h('strong', { text: 'Panel look' }),
      ...looksHere().map((k) => h('button', { type: 'button', class: 'add-chip' + (k === look ? ' on' : ''), 'aria-pressed': String(k === look), text: PANEL_LOOKS[k], onclick: () => setPanelLook(k) }))),
    missing.length ? h('div', { class: 'add-group' }, h('strong', { text: 'Add to the header' }),
      ...missing.map((id) => chip(HEADER_ITEMS[id], () => addToHeader(id)))) : null,
    panels.length ? h('div', { class: 'add-group' }, h('strong', { text: 'Add a panel' }),
      ...panels.map((p) => chip(HOME_PANELS[p], () => { addPanel(l, p); saveHome(l); }))) : null,
    tiles.length && l.tiles.length >= HOME_MAX_TILES ? h('div', { class: 'add-group' }, h('strong', { text: 'Add a stat' }),
      h('span', { class: 'muted small', text: `Up to ${HOME_MAX_TILES} stats. Remove one to add another.` })) : null,
    tiles.length && l.tiles.length < HOME_MAX_TILES ? h('div', { class: 'add-group' }, h('strong', { text: 'Add a stat' }),
      ...tiles.map((t) => chip(HOME_TILES[t].label, () => { l.tiles.push(t); if (!l.panels.includes('stats')) { l.panels.unshift('stats'); if (l.side && prefs.skin === 'google') l.side.push('stats'); } saveHome(l); }))) : null);
}

function homeBlock(id, l) {
  const look = panelLook(), own = look === 'original';
  const link = (b) => h('a', { class: 'home-link', href: b.url, target: prefs.newTab ? '_blank' : null, rel: 'noopener' },
    b.icon ? h('img', { src: b.icon, alt: '', loading: 'lazy' }) : h('span', { class: 'home-dot', text: firstLetter(b.name || hostOf(b.url)) }),
    h('span', { class: 'home-name', text: b.name || b.url }),
    h('span', { class: 'muted small', text: hostOf(b.url) }));
  const row = (label, n, fn) => h('button', { type: 'button', class: 'site-row', onclick: fn },
    h('span', { class: 'home-name', text: label }), h('span', { class: 'muted small', text: String(n) }));
  const crumbs = (list) => (own ? list.map(link) : crumbRows(id, list, look));
  const counts = (items) => (own ? items.map((it) => row(it.label, it.n, it.fn)) : countRows(id, items, look));
  const none = (t) => h('p', { class: 'muted small', text: t });
  const panel = (title, more, ...kids) => editable(h('div', { class: own ? 'panel' : 'pnl', 'data-p': id },
    h('div', { class: 'panel-head' }, h('h3', { text: title }), homeEdit ? null : more), ...kids), 'panel', id, l);
  const moreBtn = (label, view) => h('button', { type: 'button', class: 'linkish', text: label, onclick: () => selectView(view) });

  switch (id) {
    case 'stats': {
      const tiles = l.tiles.map((t) => {
        const d = HOME_TILES[t];
        const el = h('button', {
          type: 'button', class: (own ? 'stat' : 'pst') + (d.view === undefined ? ' still' : ''),
          onclick: d.view === undefined || homeEdit ? null : () => selectView(d.view),
        }, icon(d.icon), h('strong', { text: d.n().toLocaleString() }), h('span', { text: d.label }));
        return editable(el, 'tile', t, l);
      });
      const el = h('div', { class: own ? 'stats' : 'pstats' }, ...(tiles.length ? tiles : [none('No stats. Add some below.')]));
      return homeEdit ? editable(h('div', { class: 'stats-wrap' }, h('div', { class: 'stats-grip', text: 'Stats' }), el), 'panel', id, l) : el;
    }
    case 'crumbs':
      return editable(h('div', { class: 'panel crumbs-block' }, icon('all'),
        h('div', {}, h('h3', { text: 'All crumbs' }), h('span', { class: 'muted small', text: `${S.list.length} crumbs show here` }))), 'panel', id, l);
    case 'added': {
      const now = new Date();
      const months = [];
      for (let i = 11; i >= 0; i--) {
        const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
        months.push({ key: d.getFullYear() * 12 + d.getMonth(), label: d.toLocaleString(undefined, { month: 'short' }), n: 0 });
      }
      const byKey = new Map(months.map((m) => [m.key, m]));
      for (const b of S.list) {
        const d = new Date((b.created || 0) * 1000);
        const m = byKey.get(d.getFullYear() * 12 + d.getMonth());
        if (m) m.n++;
      }
      const more = h('span', { class: 'muted small', text: `${months[11].n} this month` });
      if (!own) return panel('Added lately', more, monthBars(months));
      const most = Math.max(1, ...months.map((m) => m.n));
      const bars = h('div', { class: 'bars' }, ...months.map((m) => {
        const bar = h('span', { class: 'bar' });
        bar.style.setProperty('--h', Math.round((m.n / most) * 100) + '%');
        return h('div', { class: 'bar-col', title: `${m.n} added` }, h('span', { class: 'bar-n', text: m.n ? String(m.n) : '' }), bar, h('span', { class: 'bar-l', text: m.label }));
      }));
      return panel('Added lately', more, bars);
    }
    case 'newest': {
      const list = [...S.list].sort((a, b) => (b.created || 0) - (a.created || 0)).slice(0, 6);
      return panel('Newest crumbs', null, ...(list.length ? crumbs(list) : [none('No crumbs yet. Hit “Add” and drop your first one.')]));
    }
    case 'favorites': {
      const list = S.list.filter((b) => b.pinned).slice(0, 6);
      return panel('Favorites', null, ...(list.length ? crumbs(list) : [none('Right-click a crumb and pick “Add to favorites”.')]));
    }
    case 'uncat': {
      const list = S.list.filter((b) => !b.folderId || !S.fmap.has(b.folderId)).sort((a, b) => (b.created || 0) - (a.created || 0));
      return panel('Uncategorized', list.length ? moreBtn(`All ${list.length}`, 0) : null, ...(list.length ? crumbs(list.slice(0, 6)) : [none('Every crumb has a folder. Nice.')]));
    }
    case 'spotlight': return editable(spotlight(own ? 'panel' : 'pnl'), 'panel', id, l);
    case 'sites': {
      const sites = new Map();
      for (const b of S.list) { const s = hostOf(b.url); if (s) sites.set(s, (sites.get(s) || 0) + 1); }
      const top = [...sites].sort((a, b) => b[1] - a[1]).slice(0, 6);
      return panel('Top sites', null, ...(top.length ? counts(top.map(([s, n]) => ({ label: s, n, fn: () => { $('#q').value = s; $('#q').dispatchEvent(new Event('input')); } }))) : [none('No sites yet.')]));
    }
    case 'folders': {
      // The Pictures look shows shares of the whole, so subfolders (counted in their parent) stay out.
      const top = S.folders.filter((f) => look !== 'pictures' || !f.parentId).map((f) => [f, S.totals.get(f.id) || 0]).sort((a, b) => b[1] - a[1]).slice(0, 6);
      return panel('Biggest folders', null, ...(top.length ? counts(top.map(([f, n]) => ({ label: f.name, n, fn: () => selectView(f.id), color: f.color, folder: f }))) : [none('No folders yet.')]));
    }
    case 'tags': {
      const top = allTags().filter(([, n]) => n > 0).sort((a, b) => b[1] - a[1]).slice(0, own ? 6 : 12);
      return panel('Top tags', null, ...(top.length ? counts(top.map(([t, n]) => ({ label: '#' + t, n, fn: () => selectView('tag:' + t), color: (S.tagColors || {})[t] }))) : [none('No tags yet.')]));
    }
    case 'h-search': {
      const input = h('input', { type: 'search', class: 'hp-input', placeholder: 'Search crumbs...', autocomplete: 'off',
        'aria-label': 'Search crumbs', 'data-hpanel': 'search', disabled: homeEdit,
        oninput: (e) => { searchFrom = 'home'; S.q = e.target.value; q.value = S.q; filterGrid(); searchCopiesSoon(); },
        onkeydown: (e) => { if (e.key === 'Escape') { e.target.value = ''; S.q = ''; q.value = ''; filterGrid(); } } });
      input.value = S.q;
      return panel('Search', null, h('label', { class: 'hp-search' }, icon('search'), input));
    }
    case 'h-add': {
      const input = h('input', { type: 'text', inputmode: 'url', class: 'hp-input', placeholder: 'Paste a link', autocomplete: 'off',
        'aria-label': 'Link to add', 'data-hpanel': 'add', disabled: homeEdit });
      const form = h('form', { class: 'hp-add', onsubmit: (e) => {
        e.preventDefault();
        const v = input.value.trim();
        input.value = '';
        openEditor(null, v ? normalizeUrl(v) : '');
      } }, input, h('button', { type: 'submit', class: 'btn primary', disabled: homeEdit }, icon('plus'), h('span', { text: 'Add' })));
      return panel('Quick add', null, form,
        h('div', { class: 'hp-row' },
          h('button', { type: 'button', class: 'add-chip', text: '+ Folder', disabled: homeEdit, onclick: () => runAction('add-folder') }),
          h('button', { type: 'button', class: 'add-chip', text: '+ Tag', disabled: homeEdit, onclick: () => runAction('add-tag') })));
    }
    case 'h-sort': {
      const cur = currentSort();
      return panel('Sort', null, h('div', { class: 'hp-row' }, ...SORTS.map((s) => h('button', {
        type: 'button', class: 'add-chip' + (s.key === cur.key ? ' on' : ''), disabled: homeEdit,
        onclick: () => { setSort(s); filterGrid(); },
      }, s.label, s.key === cur.key ? icon('arrowUp', 'sort-dir' + (prefs.sort.dir === 'desc' ? ' desc' : '')) : null))));
    }
    case 'h-view': {
      const seg = (key, opts, after) => h('div', { class: 'seg' }, ...opts.map(([v, label]) => h('button', {
        type: 'button', class: prefs[key] === v ? 'on' : null, 'aria-pressed': String(prefs[key] === v), text: label, disabled: homeEdit,
        onclick: () => { prefs[key] = v; savePrefs(); applyPrefs(); after?.(); filterGrid(); },
      })));
      return panel('View', null, seg('layout', [['grid', STYLES[prefs.skin].own || 'Grid'], ['gallery', 'Gallery'], ['list', 'List'], ['compact', 'Compact']]));
    }
    case 'h-theme': {
      const cur = THEME_ORDER.includes(prefs.theme) ? prefs.theme : 'system';
      return panel('Day / Night', null, h('div', { class: 'seg' }, ...THEME_ORDER.map((t) => h('button', {
        type: 'button', class: cur === t ? 'on' : null, 'aria-pressed': String(cur === t), disabled: homeEdit,
        onclick: () => { prefs.theme = t; savePrefs(); applyPrefs(); renderThemeBtn(); filterGrid(); },
      }, h('span', { text: THEME_NAMES[t] })))));
    }
    case 'rediscover': {
      // A handful of older crumbs, new ones each day.
      const day = Math.floor(Date.now() / 864e5);
      const old = S.list.filter((b) => (b.created || 0) < Date.now() / 1000 - 30 * 86400);
      const pick = old.map((b) => [b, ((b.id * 2654435761 + day * 40503) >>> 0) % 100003]).sort((a, b) => a[1] - b[1]).slice(0, 5).map(([b]) => b);
      return panel('Rediscover', own ? null : h('span', { class: 'muted small', text: 'New ones daily' }), ...(pick.length ? crumbs(pick) : [none('Crumbs older than a month show up here.')]));
    }
  }
  return h('div');
}

// ---------- header layout ----------
// The header has three zones (left, center, right). While Home is being
// edited, header items wobble too: drag them between zones, remove them,
// or drag them into Home, where they become panels (and back again).

const HEADER_ITEMS = { search: 'Search', add: 'Add', sort: 'Sort', view: 'View', theme: 'Day / Night', me: 'Profile' };
const HEADER_DEFAULT = { left: [], center: ['search'], right: ['add', 'sort', 'view', 'me', 'theme'] };
const ZONES = ['left', 'center', 'right'];
// Header item -> its Home panel, and back.
const HEADER_PANEL = { search: 'h-search', add: 'h-add', sort: 'h-sort', view: 'h-view', theme: 'h-theme' };
const PANEL_HEADER = Object.fromEntries(Object.entries(HEADER_PANEL).map(([k, v]) => [v, k]));
let searchFrom = 'header'; // which search box the words were typed in
let hdrDragging = false;

function headerLayout() {
  const l = prefs.header && typeof prefs.header === 'object' ? prefs.header : null;
  const seen = new Set();
  const out = {};
  for (const z of ZONES) {
    const list = l ? (Array.isArray(l[z]) ? l[z] : []) : HEADER_DEFAULT[z];
    out[z] = list.filter((x) => HEADER_ITEMS[x] && !seen.has(x) && seen.add(x));
  }
  if (!seen.has('me')) out.right.push('me'); // the profile menu (and Settings) is always reachable
  return out;
}
// How the header shows it. In Classic and the styles with the menu on the side, the profile
// sits at the bottom of the side menu and Add is always the last thing on the right.
function shownHeader() {
  const l = headerLayout();
  if (!sideMenuHome()) return l;
  const add = headerHas('add');
  withoutItem(withoutItem(l, 'me'), 'add');
  if (add) l.right.push('add');
  return l;
}
function headerHas(id) { const l = headerLayout(); return ZONES.some((z) => l[z].includes(id)); }
function withoutItem(l, id) { for (const z of ZONES) l[z] = l[z].filter((x) => x !== id); return l; }
function saveLayouts(header, home) {
  if (header) prefs.header = header;
  if (home) keepHome(home);
  savePrefs();
  layoutHeader();
  filterGrid();
}
// Adds a header item back: search to the middle when it's free, the rest on the right.
function addToHeader(id) {
  const l = withoutItem(headerLayout(), id);
  if (id === 'search' && !l.center.length) l.center.push(id);
  else l.right.splice(Math.max(0, l.right.indexOf('me')), 0, id);
  saveLayouts(l);
}

function layoutHeader() {
  if (hdrDragging) return;
  const l = shownHeader(), inSide = sideMenuHome();
  const top = $('#top');
  top.classList.toggle('hedit', homeEdit);
  const placed = new Set();
  for (const z of ZONES) {
    const zone = top.querySelector(`.hzone[data-zone="${z}"]`);
    for (const id of l[z]) { zone.append(document.querySelector(`[data-hitem="${id}"]`)); placed.add(id); }
  }
  $('#side-foot').hidden = !inSide;
  $('#sidebar').classList.toggle('add-in-header', inSide && placed.has('add'));
  if (inSide) { $('#side-foot').prepend($('#me-wrap')); placed.add('me'); }
  for (const id of Object.keys(HEADER_ITEMS)) if (!placed.has(id)) $('#h-parked').append(document.querySelector(`[data-hitem="${id}"]`));
  for (const el of document.querySelectorAll('[data-hitem]')) {
    el.querySelector(':scope > .edit-x')?.remove();
    const fixed = inSide && el.dataset.hitem === 'me';
    el.classList.toggle('hitem-edit', homeEdit && !fixed);
    if (!homeEdit || fixed) { if (fixed) el.removeAttribute('title'); continue; }
    el.title = el.dataset.hitem === 'me' ? 'Profile: drag to move (it stays in the header)' : `${HEADER_ITEMS[el.dataset.hitem]}: drag to move`;
    if (el.dataset.hitem === 'me') continue;
    el.append(h('button', { type: 'button', class: 'edit-x', title: 'Remove from the header', 'aria-label': 'Remove from the header', onclick: (e) => {
      e.stopPropagation();
      saveLayouts(withoutItem(headerLayout(), el.dataset.hitem));
    } }, icon('close')));
  }
  if (!homeEdit) for (const el of document.querySelectorAll('[data-hitem][title]')) if (el.classList.contains('dd') || el.classList.contains('hwrap') || el.id === 'search') el.removeAttribute('title');
  closeMenus();
}

// Where a drop at (x, y) lands in the header: a zone, and the item it goes next to.
function headerDrop(x, y) {
  const under = document.elementFromPoint(x, y);
  if (!under || !under.closest('#top')) return null;
  const item = under.closest('.hzone [data-hitem]');
  if (item) {
    const r = item.getBoundingClientRect();
    return { zone: item.closest('.hzone').dataset.zone, ref: item.dataset.hitem, after: x > r.left + r.width / 2, el: item };
  }
  let zone = under.closest('.hzone');
  if (!zone) {
    // Anywhere else in the header: the nearest zone.
    let best = Infinity;
    for (const z of document.querySelectorAll('#top .hzone')) {
      const r = z.getBoundingClientRect();
      const d = Math.abs(x - (r.left + r.width / 2));
      if (d < best) { best = d; zone = z; }
    }
  }
  return zone ? { zone: zone.dataset.zone, ref: null, after: true, el: zone } : null;
}
function placeInHeader(l, id, hd) {
  withoutItem(l, id);
  const list = l[hd.zone];
  if (hd.ref === 'add' && sideMenuHome()) hd = { ...hd, ref: null }; // Add stays last
  const i = hd.ref ? list.indexOf(hd.ref) : -1;
  if (i < 0) list.push(id); else list.splice(i + (hd.after ? 1 : 0), 0, id);
  return l;
}
// Where a drop at (x, y) lands in Home (only while editing): next to a panel, or at the end.
function homeDrop(x, y) {
  const under = document.elementFromPoint(x, y);
  const home = under?.closest('#home-top .home.editing');
  if (!home) return null;
  const box = under.closest('[data-col]'), col = box?.dataset.col || (homeHasSide() ? 'main' : undefined);
  const spot = under.closest('[data-spot]');
  if (spot) return { ref: 'crumbs', after: spot.dataset.spot === 'below', col, el: spot, spot: true };
  let p = under.closest('[data-kind="panel"]');
  if (!p && box) { // a gap or the space below: the nearest panel of that column
    const off = (el) => { const r = el.getBoundingClientRect(); return Math.max(r.top - y, y - r.bottom, 0) + Math.max(r.left - x, x - r.right, 0); };
    p = [...box.querySelectorAll('[data-kind="panel"]')].sort((a, b) => off(a) - off(b))[0];
  }
  // On the crumbs, or in the empty space under them, means above them: below is the end of
  // a long page, where a panel seems gone. There's a marked spot for that.
  const crumbs = home.querySelector('[data-kind="panel"][data-id="crumbs"]');
  if (crumbs && (p === crumbs || (!p && col !== 'side'))) return { ref: 'crumbs', after: false, col, el: crumbs };
  if (!p) return { ref: null, after: true, col, el: box || home };
  const r = p.getBoundingClientRect();
  // Next to each other in a row: left or right half. Everything else: upper or lower half.
  const alone = col === 'side' || p.dataset.id === 'stats';
  const after = r.height < 120 && !alone ? x > r.left + r.width / 2 : y > r.top + r.height / 2;
  return { ref: p.dataset.id, after, col, el: p };
}
function placeInHome(l, panel, hd) {
  if (hd.col) {
    l.side = sidePanels(l).filter((p) => p !== panel);
    if (hd.col === 'side') l.side.push(panel);
  }
  l.panels = l.panels.filter((p) => p !== panel);
  if (!hd.ref && hd.col === 'side') { // the end of the side column, above the crumbs where there's one column
    const last = Math.max(...l.side.map((p) => l.panels.indexOf(p))), at = l.panels.indexOf('crumbs');
    l.panels.splice(last >= 0 ? last + 1 : at < 0 ? l.panels.length : at, 0, panel);
    return l;
  }
  const i = hd.ref ? l.panels.indexOf(hd.ref) : -1;
  if (i < 0) l.panels.push(panel); else l.panels.splice(i + (hd.after ? 1 : 0), 0, panel);
  return l;
}
function markDrop(hd) {
  document.querySelectorAll('.drop-before, .drop-after, .drop-zone').forEach((x) => x.classList.remove('drop-before', 'drop-after', 'drop-zone'));
  if (!hd) return;
  if (hd.ref && !hd.spot) hd.el.classList.add(hd.after ? 'drop-after' : 'drop-before');
  else hd.el.classList.add('drop-zone');
}

// Press and drag with a ghost that follows the pointer. find(x, y) says where
// it would land (and is marked); drop(landing) runs on release.
function dragWithGhost(el, e, find, drop) {
  const start = { x: e.clientX, y: e.clientY };
  const r0 = el.getBoundingClientRect();
  let ghost = null, spot = null;
  const move = (ev) => {
    if (!ghost) {
      if (Math.hypot(ev.clientX - start.x, ev.clientY - start.y) < 6) return;
      ghost = el.cloneNode(true);
      ghost.classList.add('drag-ghost', 'ghost-copy');
      ghost.style.setProperty('width', r0.width + 'px');
      ghost.style.setProperty('height', r0.height + 'px');
      document.body.append(ghost);
      el.classList.add('dragging');
      hdrDragging = true;
    }
    ghost.style.setProperty('transform', `translate(${ev.clientX - start.x + r0.left}px, ${ev.clientY - start.y + r0.top}px)`);
    ghost.hidden = true;
    spot = find(ev.clientX, ev.clientY);
    ghost.hidden = false;
    markDrop(spot);
    ev.preventDefault();
  };
  const up = () => {
    removeEventListener('pointermove', move);
    removeEventListener('pointerup', up);
    removeEventListener('pointercancel', up);
    markDrop(null);
    el.classList.remove('dragging');
    ghost?.remove();
    hdrDragging = false;
    if (ghost && spot) drop(spot);
  };
  addEventListener('pointermove', move, { passive: false });
  addEventListener('pointerup', up);
  addEventListener('pointercancel', up);
}

// Header items: drag within the header, or into Home.
$('#top').addEventListener('pointerdown', (e) => {
  if (!homeEdit || e.button !== 0 || e.target.closest('.edit-x')) return;
  const el = e.target.closest('.hzone [data-hitem]');
  if (!el) return;
  e.preventDefault();
  const id = el.dataset.hitem;
  dragWithGhost(el, e,
    (x, y) => {
      const hd = headerDrop(x, y);
      if (hd) return { ...hd, where: 'header' };
      const ho = id !== 'me' && homeDrop(x, y);
      return ho ? { ...ho, where: 'home' } : null;
    },
    (spot) => {
      if (spot.where === 'header') return saveLayouts(placeInHeader(headerLayout(), id, spot));
      saveLayouts(withoutItem(headerLayout(), id), placeInHome(homeLayout(), HEADER_PANEL[id], spot));
    });
});
// While editing, header items don't open, type or switch anything.
$('#top').addEventListener('click', (e) => {
  if (homeEdit && e.target.closest('.hzone [data-hitem]') && !e.target.closest('.edit-x')) { e.preventDefault(); e.stopPropagation(); }
}, true);
layoutHeader();

// ---------- trash ----------

async function trashBookmark(b) {
  try {
    await api('DELETE', `/api/bookmarks/${b.id}`);
    await loadBookmarks();
  } catch (err) { toast(err.message); return; }
  const entry = recordUndo(`Moved “${b.name}” to the trash`, () => restoreBookmark(b, true));
  toast('Moved to the trash', undoAction(entry));
}

async function restoreBookmark(b, quiet = false) {
  try {
    await api('POST', `/api/bookmarks/${b.id}/restore`);
    await loadBookmarks();
    if (!quiet) toast('Crumb restored', { label: 'Show', fn: () => selectView(b.folderId && S.fmap.has(b.folderId) ? b.folderId : 0) });
  } catch (err) { if (quiet) throw err; toast(err.message); }
}

async function deleteForever(b) {
  if (!(await ask({ title: 'Delete forever?', text: `“${b.name}” and its thumbnail will be gone for good.`, ok: 'Delete forever' }))) return;
  try {
    await api('DELETE', `/api/bookmarks/${b.id}?forever=1`);
    await loadBookmarks();
    toast('Deleted forever');
  } catch (err) { toast(err.message); }
}

$('#view-empty').addEventListener('click', async () => {
  const n = S.trash.length;
  if (!(await ask({ title: 'Empty the trash?', text: `${n} crumb${n === 1 ? '' : 's'} will be deleted for good. This can't be undone.`, ok: 'Empty trash' }))) return;
  try {
    await api('DELETE', '/api/trash');
    await loadBookmarks();
    toast('Trash emptied');
  } catch (err) { toast(err.message); }
});

// Bookmarklet support: http://pi:9099/?add=<url>
function handleAddParam() {
  const params = new URLSearchParams(location.search);
  const url = params.get('add');
  if (!url) return;
  history.replaceState(null, '', '/');
  openEditor(null, url);
}

// ---------- selecting several crumbs ----------

let lastPicked = null;

function visibleIds() {
  return [...$('#grid').querySelectorAll('.card')].filter((el) => !el.hidden).map((el) => Number(el.dataset.id));
}

function toggleSelect(id, range = false) {
  if (range && lastPicked != null) {
    const ids = visibleIds();
    const [a, b] = [ids.indexOf(lastPicked), ids.indexOf(id)].sort((x, y) => x - y);
    if (a >= 0 && b >= 0) ids.slice(a, b + 1).forEach((x) => S.sel.add(x));
  } else if (S.sel.has(id)) {
    S.sel.delete(id);
  } else {
    S.sel.add(id);
  }
  lastPicked = id;
  updateSelection();
}

function clearSelection() {
  S.sel.clear();
  lastPicked = null;
  updateSelection();
}

function selectAllVisible() {
  visibleIds().forEach((id) => S.sel.add(id));
  updateSelection();
}

let selbarTimer = 0;
function updateSelection() {
  const n = S.sel.size;
  document.body.classList.toggle('selecting', n > 0);
  for (const [id, el] of cards) {
    const on = S.sel.has(id);
    el.classList.toggle('selected', on);
    el.draggable = on; // only selected cards drag into folders; others start a selection box
    el.querySelector('.card-check')?.setAttribute('aria-checked', String(on));
  }
  const bar = $('#selbar');
  // Slides up from the bottom edge, and back down when the selection is cleared.
  clearTimeout(selbarTimer);
  if (!n) {
    if (!bar.hidden && !bar.classList.contains('leaving')) {
      bar.classList.add('leaving');
      selbarTimer = setTimeout(() => { bar.hidden = true; bar.classList.remove('leaving'); }, 260);
    }
    return;
  }
  bar.classList.remove('leaving');
  bar.hidden = false;
  $('#sel-count').textContent = `${n} selected`;
  const btn = (label, fn, ic) => h('button', { type: 'button', class: 'btn small', onclick: fn }, ic ? icon(ic) : null, label);
  const trash = S.view === 'trash';
  $('#sel-actions').replaceChildren(...(trash
    ? [btn('Restore', () => bulk('restore'), 'restore'), btn('Delete forever', bulkDeleteForever, 'trash')]
    : [
        btn('Move / copy to…', bulkMove, 'folder'),
        btn('Edit…', openBulkEdit, 'edit'),
        refreshMenu(),
        btn('Trash', () => bulk('trash'), 'trash'),
      ]).filter(Boolean),
    btn(n === visibleIds().length ? 'Select none' : 'Select all', () => (n === visibleIds().length ? clearSelection() : selectAllVisible())));
}
$('#sel-clear').addEventListener('click', clearSelection);

const selectedCrumbs = () => [...S.list, ...S.trash].filter((b) => S.sel.has(b.id));

// Folders you moved crumbs into lately, newest first (for one-click moves).
function rememberFolder(id) {
  if (!id) return;
  prefs.recentFolders = [id, ...(prefs.recentFolders || []).filter((x) => x !== id)].slice(0, 5);
  savePrefs();
}
function recentFolderItems(b) {
  return (prefs.recentFolders || [])
    .filter((id) => S.fmap.has(id) && id !== b.folderId).slice(0, 3)
    .map((id) => [S.fmap.get(id), () => bulk('move', { folderId: id })]);
}
const selectedAllPinned = () => S.sel.size > 0 && [...S.sel].every((id) => S.list.find((b) => b.id === id)?.pinned);
const pinLabel = () => (selectedAllPinned() ? 'Unfavorite' : 'Favorite');
const togglePinSelection = () => bulk(selectedAllPinned() ? 'unpin' : 'pin');

// ---- undo history: the last 10 actions, each undoable once ----
const undoLog = [];
function recordUndo(label, fn) {
  const entry = { label, at: Date.now(), fn, done: false };
  undoLog.unshift(entry);
  undoLog.length = Math.min(undoLog.length, 10);
  renderUndoMenu();
  flashUndo();
  return entry;
}
// After a change the undo icon slides in (the profile moves left) and slides
// away again after 30 seconds. Undo history in the profile menu has them all.
let undoTimer = 0;
function flashUndo() {
  clearTimeout(undoTimer);
  // Wait for the page to finish redrawing, so the slide isn't choppy.
  requestAnimationFrame(() => setTimeout(() => $('#undo-dd').classList.add('show'), 60));
  const hide = () => {
    if ($('#undo-dd').classList.contains('open')) { undoTimer = setTimeout(hide, 2000); return; }
    $('#undo-dd').classList.remove('show');
  };
  undoTimer = setTimeout(hide, 30000);
}
async function runUndo(entry) {
  if (!entry || entry.done) return;
  entry.done = true;
  renderUndoMenu();
  try { await entry.fn(); toast('Undone: ' + entry.label); }
  catch (err) { entry.done = false; renderUndoMenu(); toast(err.message); }
}
const undoAction = (entry) => (entry ? { label: 'Undo', fn: () => runUndo(entry) } : null);
function renderUndoMenu() {
  const btn = $('#undo-btn'), menu = $('#undo-menu');
  if (!btn || !menu) return;
  const open = undoLog.filter((u) => !u.done).length;
  btn.classList.toggle('has-undo', open > 0);
  btn.title = open ? `Recent actions (${open} can be undone)` : 'Recent actions';
  const ago = (t) => { const s = Math.round((Date.now() - t) / 1000); return s < 60 ? 'just now' : s < 3600 ? `${Math.round(s / 60)} min ago` : `${Math.round(s / 3600)} h ago`; };
  const rows = () => undoLog.map((u) => h('div', { class: 'undo-row' + (u.done ? ' done' : '') },
    h('div', { class: 'undo-what' }, h('span', { text: u.label }), h('small', { class: 'muted', text: ago(u.at) })),
    u.done ? h('span', { class: 'muted small', text: 'Undone' })
      : h('button', { type: 'button', class: 'btn small', text: 'Undo', onclick: () => { closeMenus(); runUndo(u); } })));
  menu.replaceChildren(h('div', { class: 'menu-cap', text: 'Recent actions' }), ...rows());
  $('#undo-list').replaceChildren(...(undoLog.length ? rows() : [h('p', { class: 'muted small', text: 'Nothing to undo yet. Changes you make here show up in this list.' })]));
}

// Puts crumbs back exactly as they were (folder, tags, description, name, link, favorite).
async function restoreSnapshot(snap) {
  for (const s of snap) {
    await api('PUT', `/api/bookmarks/${s.id}`, { name: s.name, url: s.url, description: s.description, folderId: s.folderId || null, tags: s.tags || [] });
  }
  for (const fav of [true, false]) { // favorites that changed since
    const ids = snap.filter((s) => s.pinned === fav && !!S.list.find((b) => b.id === s.id)?.pinned !== fav).map((s) => s.id);
    if (ids.length) await api('POST', '/api/bookmarks/bulk', { ids, action: fav ? 'pin' : 'unpin' });
  }
  await loadBookmarks();
}
const snapshotOf = (ids) => ids.map((id) => S.list.find((b) => b.id === id)).filter(Boolean)
  .map((b) => ({ id: b.id, name: b.name, url: b.url, description: b.description, folderId: b.folderId || null, tags: [...(b.tags || [])], pinned: !!b.pinned }));

async function bulk(action, extra = {}, ids = [...S.sel], record = true) {
  if (action === 'move' && record) rememberFolder(extra.folderId);
  if (extra.tag) extra = { ...extra, tag: normTag(extra.tag) }; // as the server saves it, so Undo compares like with like
  // What each crumb looked like before, so Undo can put it back.
  const byId = new Map([...S.list, ...S.trash].map((b) => [b.id, b]));
  const prior = ids.map((id) => byId.get(id)).filter(Boolean);
  // Remember where moved crumbs were, so Undo can put each one back.
  const before = action === 'move'
    ? new Map(ids.map((id) => [id, (S.list.find((b) => b.id === id) || {}).folderId || null])) : null;
  try {
    const r = await api('POST', '/api/bookmarks/bulk', { ids, action, ...extra });
    clearSelection();
    await loadBookmarks();
    const n = r.changed;
    const what = { move: 'Moved', trash: 'Moved to the trash:', restore: 'Restored', delete: 'Deleted', addTag: 'Tagged', removeTag: 'Untagged', pin: 'Added to favorites:', unpin: 'Removed from favorites:', describe: 'New description on', copy: 'Copied' }[action];
    const msg = `${what} ${n} crumb${n === 1 ? '' : 's'}` + (r.skipped && action === 'move' ? ` (${r.skipped} skipped: already in that folder)`
      : r.skipped && action === 'restore' ? ` (${r.skipped} stayed in the trash: ${r.skipped === 1 ? 'its link is' : 'their links are'} already saved)` : '');
    const undoFn = action === 'copy'
      ? async () => { if (r.ids?.length) await api('POST', '/api/bookmarks/bulk', { ids: r.ids, action: 'delete' }); await loadBookmarks(); }
      : undoFor(action, extra, prior, before);
    const entry = record && n && undoFn ? recordUndo(msg, undoFn) : null;
    if (record) toast(msg, undoAction(entry));
  } catch (err) { toast(err.message); }
}

// ---- bulk edit: folder, tags and description of many crumbs at once ----
function openBulkEdit() {
  const ids = [...S.sel];
  if (!ids.length) return;
  const f = $('#bulk-form');
  f.reset();
  $('#bulk-title').textContent = `Edit ${ids.length} crumb${ids.length === 1 ? '' : 's'}`;
  const sel = f.elements.folder;
  sel.replaceChildren(h('option', { value: '', text: 'Keep each crumb’s folder' }), h('option', { value: '0', text: 'Uncategorized' }),
    ...S.folders.map((x) => h('option', { value: String(x.id), text: folderPath(x.id) })));
  f.elements.description.disabled = true;
  showError('#bulk-error', '');
  $('#bulk-dlg').showModal();
}
$('#bulk-form').elements.setDesc.addEventListener('change', (e) => {
  const d = $('#bulk-form').elements.description;
  d.disabled = !e.target.checked;
  if (e.target.checked) d.focus();
});
$('#bulk-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const f = e.currentTarget, ids = [...S.sel];
  const tagsOf = (v) => [...new Set(v.split(',').map(normTag).filter(Boolean))]; // commas only: a tag can have spaces
  const add = tagsOf(f.elements.addTags.value), remove = tagsOf(f.elements.removeTags.value);
  const folder = f.elements.folder.value, setDesc = f.elements.setDesc.checked, fav = f.elements.fav.value;
  if (!folder && !add.length && !remove.length && !setDesc && !fav) { showError('#bulk-error', 'Nothing to change yet.'); return; }
  const snap = snapshotOf(ids);
  const btn = $('#bulk-save');
  busy(btn, true, 'Saving…');
  try {
    const call = (action, extra) => api('POST', '/api/bookmarks/bulk', { ids, action, ...extra });
    if (folder) await call('move', { folderId: folder === '0' ? null : Number(folder) });
    for (const tag of add) await call('addTag', { tag });
    for (const tag of remove) await call('removeTag', { tag });
    if (setDesc) await call('describe', { description: f.elements.description.value });
    if (fav) await call(fav, {});
    $('#bulk-dlg').close();
    clearSelection();
    await loadBookmarks();
    const msg = `Edited ${ids.length} crumb${ids.length === 1 ? '' : 's'}`;
    toast(msg, undoAction(recordUndo(msg, () => restoreSnapshot(snap))));
  } catch (err) { showError('#bulk-error', err.message); }
  finally { busy(btn, false); }
});

// ---- right-click menu on a card ----
// Acts on the whole selection when the card is part of it, otherwise on that card alone.
function cardMenu(e, b) {
  if (e.shiftKey) return; // Shift + right-click keeps the browser's own menu
  e.preventDefault();
  closeMenus();
  document.querySelector('.ctx-dd')?.remove();
  const many = S.sel.has(b.id) && S.sel.size > 1;
  const only = (fn) => () => {
    if (!S.sel.has(b.id)) { clearSelection(); toggleSelect(b.id); }
    fn();
  };
  const item = (ic, label, fn, cls = '') => h('button', { type: 'button', role: 'menuitem', class: cls, onclick: () => { menu.remove(); fn(); } }, icon(ic), label);
  const sep = () => h('hr');
  const n = many ? ` ${S.sel.size} crumbs` : '';
  const items = b.deleted ? [
    item('restore', 'Restore' + n, many ? () => bulk('restore') : () => restoreBookmark(b)),
    item('trash', 'Delete forever' + n, many ? bulkDeleteForever : () => deleteForever(b), 'danger'),
  ] : [
    many ? null : item('link', 'Open in new tab', () => window.open(b.url, '_blank', 'noopener')),
    many ? null : item('copy', 'Copy link', async () => {
      try { await navigator.clipboard.writeText(b.url); toast('Link copied'); } catch { toast("Couldn't copy the link"); }
    }),
    many ? null : sep(),
    many ? null : item('edit', 'Edit', () => openEditor(b)),
    item('star', b.pinned ? 'Remove from favorites' : 'Add to favorites', only(() => bulk(b.pinned ? 'unpin' : 'pin'))),
    item('folder', 'Move to…' + (many ? n : ''), only(bulkMove)),
    ...recentFolderItems(b).map(([f, fn]) => item('folder', `Move to ${f.name}`, only(fn), 'recent')),
    item('tag', 'Add tag…', only(bulkTag)),
    item('restore', 'Refresh preview', only(bulkRefresh)),
    item('restore', 'Refresh title', only(() => bulkRefreshText('name'))),
    many ? null : (b.copied ? item('book', 'Read saved copy', () => openCopy(b)) : null),
    many || !S.pageCopies ? null : item('download', b.copied ? 'Save the page again' : 'Save a copy of the page', () => saveCopyNow(b)),
    many ? null : item('check', S.sel.has(b.id) ? 'Unselect' : 'Select', () => toggleSelect(b.id)),
    sep(),
    item('trash', 'Delete' + n, many ? () => bulk('trash') : () => trashBookmark(b), 'danger'),
  ];
  const menu = h('div', { class: 'dd ctx-dd open' }, h('div', { class: 'menu', role: 'menu' }, ...items.filter(Boolean)));
  document.body.append(menu);
  // Keep it on screen.
  const r = menu.firstChild.getBoundingClientRect();
  menu.style.left = Math.min(e.clientX, innerWidth - r.width - 8) + 'px';
  menu.style.top = Math.min(e.clientY, innerHeight - r.height - 8) + 'px';
  menu.firstChild.querySelector('button')?.focus({ preventScroll: true });
}
addEventListener('scroll', () => document.querySelector('.ctx-dd')?.remove(), { passive: true });
addEventListener('resize', () => document.querySelector('.ctx-dd')?.remove());

// The opposite of a bulk action, for the crumbs it really changed.
function undoFor(action, extra, prior, before) {
  const ids = prior.map((b) => b.id);
  const quiet = (act, ex, list) => (list.length ? api('POST', '/api/bookmarks/bulk', { ids: list, action: act, ...ex }) : null);
  switch (action) {
    case 'move': return () => undoMove(before, true);
    case 'trash': return async () => {
      const r = await quiet('restore', {}, ids);
      await loadBookmarks();
      if (r?.skipped) throw new Error(`${r.skipped} stayed in the trash: already saved again (duplicates are turned off in Settings)`);
    };
    case 'restore': return async () => { await quiet('trash', {}, ids); await loadBookmarks(); };
    case 'pin': return async () => { await quiet('unpin', {}, prior.filter((b) => !b.pinned).map((b) => b.id)); await loadBookmarks(); };
    case 'unpin': return async () => { await quiet('pin', {}, prior.filter((b) => b.pinned).map((b) => b.id)); await loadBookmarks(); };
    case 'addTag': return async () => { await quiet('removeTag', { tag: extra.tag }, prior.filter((b) => !(b.tags || []).includes(extra.tag)).map((b) => b.id)); await loadBookmarks(); };
    case 'removeTag': return async () => { await quiet('addTag', { tag: extra.tag }, prior.filter((b) => (b.tags || []).includes(extra.tag)).map((b) => b.id)); await loadBookmarks(); };
    case 'describe': return async () => {
      await quiet('describe', { descriptions: Object.fromEntries(prior.map((b) => [String(b.id), b.description || ''])) }, ids);
      await loadBookmarks();
    };
    default: return null; // deleting for good can't be undone
  }
}

async function undoMove(before, quiet = false) {
  const groups = new Map();
  for (const [id, f] of before) {
    if (!groups.has(f)) groups.set(f, []);
    groups.get(f).push(id);
  }
  try {
    for (const [f, ids] of groups) await api('POST', '/api/bookmarks/bulk', { ids, action: 'move', folderId: f });
    await loadBookmarks();
    if (!quiet) toast('Move undone');
  } catch (err) { if (quiet) throw err; toast(err.message); }
}

// ---- smart folders: saved searches in the sidebar ----
const smartById = (v) => (S.smart || []).find((f) => 'smart:' + f.id === v);
const smartTerms = (q) => q.toLowerCase().split(/\s+/).filter(Boolean);
function smartRows() {
  return (S.smart || []).map((f) => {
    const n = S.list.filter((b) => matchesSearch(b, smartTerms(f.query))).length;
    const ic = icon('smart', 'ico');
    if (f.color) ic.style.setProperty('color', f.color);
    return h('div', { class: 'ti smartrow' + (S.view === 'smart:' + f.id ? ' active' : ''), title: f.query },
      h('span', { class: 'twisty none' }), ic,
      h('button', { type: 'button', class: 'label', text: f.name, onclick: () => selectView('smart:' + f.id) }),
      h('span', { class: 'count', text: String(n) }),
      h('span', { class: 'acts' },
        actBtn('edit', 'Edit smart folder', () => openSmartDialog(f)),
        actBtn('trash', 'Delete smart folder', () => deleteSmart(f))));
  });
}
async function saveSmart(list) {
  const r = await api('PUT', '/api/smart', { folders: list });
  S.smart = r.folders || list;
  filterGrid();
  renderTree();
}
let sd = null;
function openSmartDialog(f) {
  sd = { f, color: f ? f.color || '' : '' };
  const form = $('#smart-form');
  $('#smart-title').textContent = f ? 'Edit smart folder' : 'Add smart folder';
  form.elements.name.value = f ? f.name : '';
  form.elements.query.value = f ? f.query : (S.q || '').trim();
  $('#smart-error').hidden = true;
  $('#smart-delete').hidden = !f;
  renderSmartColors();
  smartHint();
  $('#smart-dlg').showModal();
  form.elements.name.focus();
}
function renderSmartColors() {
  $('#smart-colors').replaceChildren(...colorRow(sd.color, (c) => { sd.color = c; renderSmartColors(); }));
}
function smartHint() {
  const q = $('#smart-form').elements.query.value.trim();
  const n = q ? S.list.filter((b) => matchesSearch(b, smartTerms(q))).length : 0;
  $('#smart-hint').textContent = q ? `${n} crumb${n === 1 ? '' : 's'} match right now. New crumbs that match show up by themselves.`
    : 'Words match the name, link, description and folder; #tag matches a tag. All of them must match.';
}
$('#smart-form').elements.query.addEventListener('input', smartHint);
$('#smart-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const form = $('#smart-form');
  const name = form.elements.name.value.trim(), query = form.elements.query.value.trim();
  const err = $('#smart-error');
  if (!name || !query) { err.textContent = 'Give it a name and a search.'; err.hidden = false; return; }
  const list = (S.smart || []).slice();
  let id;
  if (sd.f) { id = sd.f.id; const i = list.findIndex((x) => x.id === id); list[i] = { ...list[i], name, query, color: sd.color }; }
  else { id = Math.max(0, ...list.map((x) => x.id)) + 1; list.push({ id, name, query, color: sd.color }); }
  try {
    await saveSmart(list);
    $('#smart-dlg').close();
    selectView('smart:' + id);
    toast(sd.f ? 'Smart folder saved' : `Smart folder “${name}” added`);
  } catch (ex) { err.textContent = ex.message; err.hidden = false; }
});
$('#smart-delete').addEventListener('click', () => { const f = sd.f; $('#smart-dlg').close(); deleteSmart(f); });
async function deleteSmart(f) {
  const before = (S.smart || []).slice();
  try {
    await saveSmart(before.filter((x) => x.id !== f.id));
    if (S.view === 'smart:' + f.id) selectView(null);
    toast(`Deleted “${f.name}”`, { label: 'Undo', fn: () => saveSmart(before).catch((e) => toast(e.message)) });
  } catch (err) { toast(err.message); }
}

async function bulkDeleteForever() {
  const n = S.sel.size;
  if (await ask({ title: `Delete ${n} crumb${n === 1 ? '' : 's'} forever?`, text: "This can't be undone.", ok: 'Delete forever' })) bulk('delete');
}

function bulkMove() {
  const d = $('#move-dlg');
  $('#move-title').textContent = `Move or copy ${S.sel.size} crumb${S.sel.size === 1 ? '' : 's'} to…`;
  $('#move-text').textContent = 'Pick a folder. Copy keeps the crumbs where they are and adds them there too.';
  folderOptions($('#move-folder'), { selected: S.view > 0 ? S.view : null, rootLabel: 'Uncategorized' });
  d.returnValue = '';
  d.showModal();
  d.addEventListener('close', () => {
    if (d.returnValue !== 'ok' && d.returnValue !== 'copy') return;
    const v = $('#move-folder').value;
    bulk(d.returnValue === 'copy' ? 'copy' : 'move', { folderId: v ? Number(v) : null });
  }, { once: true });
}

async function bulkTag() {
  const t = await ask({ title: `Tag ${S.sel.size} crumb${S.sel.size === 1 ? '' : 's'}`, text: 'Type a tag (new or existing).', ok: 'Add tag', input: { type: 'text', placeholder: 'e.g. recipes' } });
  if (t && t.trim()) bulk('addTag', { tag: t.trim() });
}

// "Refresh" in the selection bar opens a small menu: preview, title or description.
function refreshMenu() {
  const item = (label, fn) => h('button', { type: 'button', role: 'menuitem', text: label, onclick: fn });
  return h('div', { class: 'dd sel-dd' },
    h('button', { type: 'button', class: 'btn small', 'data-dd': '', 'aria-haspopup': 'menu', 'aria-expanded': 'false' }, icon('restore'), 'Refresh'),
    h('div', { class: 'menu', role: 'menu' },
      item('Refresh preview', bulkRefresh),
      item('Refresh title', () => bulkRefreshText('name')),
      item('Refresh description', () => bulkRefreshText('description'))));
}

// Fetch the page again and take its current title or description.
// Crumbs where the page has none (or the same one) stay as they are.
async function bulkRefreshText(field) {
  const list = selectedCrumbs().filter((b) => !b.deleted);
  clearSelection();
  const label = field === 'name' ? 'titles' : 'descriptions';
  let done = 0, changed = 0;
  const queue = [...list];
  const worker = async () => {
    while (queue.length) {
      const b = queue.shift();
      try {
        const m = await api('GET', '/api/meta?url=' + encodeURIComponent(b.url));
        const v = ((field === 'name' ? m.title : m.description) || '').trim();
        if (v && v !== b[field]) {
          await api('PUT', `/api/bookmarks/${b.id}`, {
            url: b.url,
            name: field === 'name' ? v : b.name,
            description: field === 'description' ? v : b.description,
          });
          changed++;
        }
      } catch { /* skip this one */ }
      done++;
      toast(`Refreshing ${label}… ${done} of ${list.length}`);
    }
  };
  await Promise.all([worker(), worker(), worker()]); // 3 at a time keeps the Pi relaxed
  await loadBookmarks();
  const same = list.length - changed;
  toast(`Updated ${changed} ${changed === 1 ? label.slice(0, -1) : label}` + (same ? ` · ${same} already up to date or not found` : ''));
}

async function bulkRefresh() {
  const list = selectedCrumbs();
  clearSelection();
  await refreshPreviews(list, { keepManual: false, status: (s) => toast(s) });
}

document.addEventListener('keydown', (e) => {
  if ($('#app').hidden || document.querySelector('dialog[open]')) return;
  if (/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName)) return;
  if (e.key === 'Escape' && S.sel.size) { clearSelection(); e.preventDefault(); }
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'a') { e.preventDefault(); selectAllVisible(); }
});

// ---- drag a box across the grid to select ----
// Press anywhere in the grid (on a card or between cards) and drag: every card
// the box touches gets selected. Shift / Ctrl / Cmd adds to the current selection.
// Selected cards are the ones that drag into a folder.

const lasso = { on: false, x0: 0, y0: 0, x: 0, y: 0, base: new Set(), box: null, raf: 0, moved: false };

function lassoRect() {
  // Page coordinates, so scrolling while dragging keeps the start point fixed.
  const l = Math.min(lasso.x0, lasso.x), t = Math.min(lasso.y0, lasso.y);
  return { left: l, top: t, right: Math.max(lasso.x0, lasso.x), bottom: Math.max(lasso.y0, lasso.y) };
}

function lassoUpdate() {
  const r = lassoRect();
  lasso.box.style.setProperty('left', `${r.left - scrollX}px`);
  lasso.box.style.setProperty('top', `${r.top - scrollY}px`);
  lasso.box.style.setProperty('width', `${r.right - r.left}px`);
  lasso.box.style.setProperty('height', `${r.bottom - r.top}px`);
  const picked = new Set(lasso.base);
  for (const el of $('#grid').querySelectorAll('.card')) {
    if (el.hidden) continue;
    const c = el.getBoundingClientRect();
    const cl = c.left + scrollX, ct = c.top + scrollY;
    if (cl < r.right && cl + c.width > r.left && ct < r.bottom && ct + c.height > r.top) picked.add(Number(el.dataset.id));
  }
  S.sel = picked;
  updateSelection();
}

// Scroll the page while the pointer sits near the top or bottom edge.
function lassoScroll() {
  if (!lasso.on) return;
  const y = lasso.y - scrollY, edge = 60;
  const dy = y < edge + 64 ? -12 : y > innerHeight - edge ? 12 : 0;
  if (dy) { scrollBy(0, dy); lasso.y += dy; lassoUpdate(); }
  lasso.raf = requestAnimationFrame(lassoScroll);
}

$('#main').addEventListener('pointerdown', (e) => {
  if (e.button !== 0 || e.pointerType !== 'mouse') return;
  // Buttons and fields keep working; a selected card drags into a folder instead.
  if (e.target.closest('button, input, select, textarea, .view-head, .card-tags, .card.selected')) return;
  e.preventDefault(); // no text selection and no "dragging the picture" while drawing the box
  Object.assign(lasso, { on: true, moved: false, onCard: !!e.target.closest('.card'), x0: e.pageX, y0: e.pageY, x: e.pageX, y: e.pageY });
  lasso.base = e.shiftKey || e.ctrlKey || e.metaKey ? new Set(S.sel) : new Set();
});
// After drawing a box that started on a card, the release must not open the link.
document.addEventListener('click', (e) => {
  if (!lasso.justDrew) return;
  lasso.justDrew = false;
  e.preventDefault();
  e.stopPropagation();
}, true);
document.addEventListener('pointermove', (e) => {
  if (!lasso.on) return;
  lasso.x = e.pageX;
  lasso.y = e.pageY;
  if (!lasso.moved) {
    if (Math.hypot(lasso.x - lasso.x0, lasso.y - lasso.y0) < 5) return; // a plain click
    lasso.moved = true;
    lasso.box = h('div', { class: 'lasso' });
    document.body.append(lasso.box);
    document.body.classList.add('lassoing');
    lasso.raf = requestAnimationFrame(lassoScroll);
  }
  lassoUpdate();
});
document.addEventListener('pointerup', () => {
  if (!lasso.on) return;
  lasso.on = false;
  cancelAnimationFrame(lasso.raf);
  if (lasso.moved) {
    lasso.box.remove();
    document.body.classList.remove('lassoing');
    lastPicked = null;
    lasso.justDrew = true;
    setTimeout(() => { lasso.justDrew = false; }, 0); // only the click that ends this drag
  } else if (!lasso.base.size && !lasso.onCard) {
    clearSelection(); // a click on empty space clears the selection
  }
});

// ---------- sidebar ----------

// Smoothly move the cards when the layout jumps (sidebar opening/closing):
// remember where every visible card was, change the layout in one go, then
// animate each card from its old box to its new one (FLIP).
function flipLayout(change) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) { change(); return; }
  const vh = innerHeight;
  const first = new Map();
  for (const el of document.querySelectorAll('#grid .card:not([hidden]), .view-head')) {
    const r = el.getBoundingClientRect();
    if (r.bottom > -100 && r.top < vh + 100) first.set(el, r);
  }
  change();
  for (const [el, a] of first) {
    const b = el.getBoundingClientRect();
    const dx = a.left - b.left, dy = a.top - b.top;
    const sx = el.classList.contains('card') ? a.width / b.width : 1;
    const sy = el.classList.contains('card') ? a.height / b.height : 1;
    if (Math.abs(dx) < 1 && Math.abs(dy) < 1 && Math.abs(sx - 1) < 0.01 && Math.abs(sy - 1) < 0.01) continue;
    el.animate([
      { transformOrigin: '0 0', transform: `translate(${dx}px, ${dy}px) scale(${sx}, ${sy})` },
      { transformOrigin: '0 0', transform: 'none' },
    ], { duration: 320, easing: 'cubic-bezier(.2, .8, .2, 1)' });
  }
}

function setSidebar(open, remember = true) {
  const apply = () => {
    document.body.classList.toggle('side-open', open);
    $('#scrim').hidden = !open;
  };
  if (remember && wide()) flipLayout(apply); else apply();
  $('#menu-btn').setAttribute('aria-expanded', String(open));
  $('#menu-btn').setAttribute('aria-label', open ? 'Hide folders' : 'Show folders');
  if (remember && wide()) { prefs.sideOpen = open; savePrefs(); }
}
$('#menu-btn').addEventListener('click', () => setSidebar(!document.body.classList.contains('side-open')));
$('#scrim').addEventListener('click', () => setSidebar(false));

// ---- sidebar width: drag its right edge ----
const SIDE_MIN = 220, SIDE_MAX = 480;
function setSideWidth(px, save) {
  px = Math.round(Math.min(SIDE_MAX, Math.max(SIDE_MIN, px)));
  document.documentElement.style.setProperty('--side-w', px + 'px');
  prefs.sideW = px;
  if (save) savePrefs();
  sizeEdge();
}
if (prefs.sideW) setSideWidth(prefs.sideW, false);
$('#side-resize').addEventListener('pointerdown', (e) => {
  e.preventDefault();
  const bar = e.currentTarget;
  bar.setPointerCapture(e.pointerId);
  document.body.classList.add('side-resizing');
  const move = (ev) => setSideWidth(ev.clientX - $('#sidebar').getBoundingClientRect().left, false);
  const up = () => {
    bar.removeEventListener('pointermove', move);
    document.body.classList.remove('side-resizing');
    savePrefs();
  };
  bar.addEventListener('pointermove', move);
  bar.addEventListener('pointerup', up, { once: true });
  bar.addEventListener('pointercancel', up, { once: true });
});
$('#side-resize').addEventListener('dblclick', () => setSideWidth(296, true));

// The hover zone reaches from the window edge to the first column of crumbs.
function sizeEdge() {
  const g = document.getElementById('grid');
  const first = g && g.querySelector('.card');
  const left = first ? first.getBoundingClientRect().left
    : g ? g.getBoundingClientRect().left + parseFloat(getComputedStyle(g).paddingLeft) : 0;
  document.documentElement.style.setProperty('--edge-w', Math.max(10, Math.min(120, Math.round(left))) + 'px');
}
addEventListener('resize', sizeEdge);

// While the sidebar is closed, resting the mouse on the left edge slides it
// out over the crumbs for a moment; it hides again when the mouse leaves.
let peekTimer = 0, peekClosing = false;
const peek = (on) => {
  if (!on && peekClosing) return; // already on its way out
  clearTimeout(peekTimer);
  peekClosing = !on;
  if (on && (document.body.classList.contains('side-open') || document.querySelector('dialog[open]'))) return;
  if (on) peekTimer = setTimeout(() => document.body.classList.add('side-peek'), 120);
  else peekTimer = setTimeout(() => { peekClosing = false; document.body.classList.remove('side-peek'); }, 200);
};
$('#side-edge').addEventListener('mouseenter', () => { sizeEdge(); peek(true); });
$('#side-edge').addEventListener('mouseleave', () => { if (!document.body.classList.contains('side-peek')) clearTimeout(peekTimer); });
// While peeking, follow the mouse: inside the sidebar keeps it, past its right edge hides it.
document.addEventListener('mousemove', (e) => {
  if (!document.body.classList.contains('side-peek')) return;
  const inside = e.clientX <= $('#sidebar').getBoundingClientRect().right + 8 || $('#sidebar').querySelector('.dd.open');
  if (inside) { clearTimeout(peekTimer); peekClosing = false; } else peek(false);
}, { passive: true });
document.documentElement.addEventListener('mouseleave', () => { if (document.body.classList.contains('side-peek')) peek(false); });
$('#menu-btn').addEventListener('click', () => { clearTimeout(peekTimer); document.body.classList.remove('side-peek'); });

const actBtn = (ic, label, fn) => h('button', { type: 'button', title: label, 'aria-label': label, onclick: fn }, icon(ic));

function twisty(hasKids, collapsed, onToggle) {
  if (!hasKids) return h('span', { class: 'twisty none' });
  return h('button', {
    type: 'button', class: 'twisty',
    'aria-label': collapsed ? 'Expand' : 'Collapse', 'aria-expanded': String(!collapsed),
    onclick: onToggle,
  }, icon('chevron'));
}

function toggleNode(node, btn, onChange) {
  const collapsed = node.classList.toggle('collapsed');
  btn.setAttribute('aria-expanded', String(!collapsed));
  btn.setAttribute('aria-label', collapsed ? 'Expand' : 'Collapse');
  onChange(collapsed);
  saveTree();
}

function allTags() {
  const counts = new Map();
  for (const t of S.savedTags || []) counts.set(t, 0);
  for (const b of S.list) for (const t of b.tags || []) counts.set(t, (counts.get(t) || 0) + 1);
  return [...counts.entries()].sort((a, b) => coll.compare(a[0], b[0]));
}

let lastSideTab = null;
function renderTree() {
  if (maker && (!makeInSide() || (maker.parent && !S.fmap.has(maker.parent)))) maker = null;
  const typing = maker?.el.contains(document.activeElement) ? document.activeElement : null;
  const tabsIn = new Map();
  for (const b of sorted(S.list)) {
    const key = b.folderId && S.fmap.has(b.folderId) ? b.folderId : 0;
    if (!tabsIn.has(key)) tabsIn.set(key, []);
    tabsIn.get(key).push(b);
  }
  const simpleRow = (view, ic, label, count) => h('div', { class: 'ti' + (S.view === view ? ' active' : ''), 'data-go': String(view) },
    h('span', { class: 'twisty none' }),
    icon(ic, 'ico'),
    h('button', { type: 'button', class: 'label', text: label, onclick: () => selectView(view) }),
    h('span', { class: 'count', text: String(count) }));

  const trashRow = simpleRow('trash', 'trash', 'Trash', S.trash.length);
  dropBookmarksOn(trashRow, (ids) => bulk('trash', {}, ids));
  const broken = S.list.filter((b) => b.link === 2).length;
  const dupes = duplicateIds().size;

  const top = (S.kids.get(0) || []).map((f) => folderNode(f, 0, tabsIn));
  const parts = [
    simpleRow(null, 'home', 'Home', S.list.length),
    uncategorizedNode(tabsIn.get(0) || []),
    STYLES[prefs.skin].home ? simpleRow('fav', 'star', 'Favorites', S.list.filter((b) => b.pinned).length) : null,
    ...smartRows(),
    trashRow,
    broken ? simpleRow('broken', 'alert', 'Broken links', broken) : null,
    dupes ? simpleRow('dupes', 'copy', 'Duplicates', dupes) : null,
    h('div', { class: 'tree-sep' }),
  ];
  const tags = allTags();
  const tab = prefs.sideTab === 'tags' ? 'tags' : 'folders';
  const tabBtn = (v, label, n) => h('button', {
    type: 'button', role: 'tab', class: tab === v ? 'on' : '', 'aria-selected': String(tab === v),
    onclick: () => { prefs.sideTab = v; savePrefs(); switchSideTab(); },
  }, label, h('span', { class: 'count', text: String(n) }));
  // The underline starts where it was and slides to the chosen tab.
  const from = lastSideTab || tab;
  const tabsEl = h('div', { class: 'side-tabs' + (from === 'tags' ? ' at-tags' : ''), role: 'tablist' },
    tabBtn('folders', 'Folders', S.folders.length), tabBtn('tags', 'Tags', tags.length));
  if (from !== tab) requestAnimationFrame(() => requestAnimationFrame(() => tabsEl.classList.toggle('at-tags', tab === 'tags')));
  lastSideTab = tab;
  parts.push(tabsEl);

  if (makeInSide()) parts.push(maker && !maker.parent && maker.kind === (tab === 'tags' ? 'tag' : 'folder') ? maker.el : makerRow(tab));
  if (tab === 'folders') {
    parts.push(...top);
    if (makeInSide()) { /* the New row says it all */ } else if (!top.length) parts.push(h('div', { class: 'tree-empty', text: 'No folders yet. Use “Add”.' }));
  } else {
    if (!tags.length && !makeInSide()) parts.push(h('div', { class: 'tree-empty', text: 'No tags yet. Use “Add”, or give a crumb a tag.' }));
    for (const [t, n] of tags) {
      const row = h('div', { class: 'ti tagrow' + (S.view === 'tag:' + t ? ' active' : '') },
        h('span', { class: 'twisty none' }),
        tagIcon(t),
        h('button', { type: 'button', class: 'label', text: t, onclick: () => selectView('tag:' + t) }),
        h('span', { class: 'count', text: String(n) }),
        h('span', { class: 'acts' },
          actBtn('edit', 'Edit tag', () => openTagDialog(t)),
          actBtn('trash', 'Remove tag everywhere', () => removeTag(t))));
      dropBookmarksOn(row, (ids) => bulk('addTag', { tag: t }, ids));
      parts.push(row);
    }
  }
  // Everything up to the Folders / Tags switch stays pinned; only the list scrolls.
  const cut = parts.indexOf(tabsEl) + 1;
  $('#tree-top').replaceChildren(...parts.slice(0, cut).filter(Boolean));
  $('#tree').replaceChildren(...parts.slice(cut).filter(Boolean));
  $('#tag-list').replaceChildren(...tags.map(([t]) => h('option', { value: t })));
  if (typing?.isConnected) typing.focus();
}

// ---- Classic and the side menu styles: folders and tags are made right in the side menu ----
// A "New folder" / "New tag" row on top of the list turns into a name field with
// colors. Enter saves, Esc cancels.
let maker = null; // { kind, parent, color, el }
const makeInSide = sideMenuHome;
function makerRow(tab) {
  const kind = tab === 'tags' ? 'tag' : 'folder';
  return h('div', { class: 'ti new-row' },
    h('span', { class: 'twisty none' }), icon('plus', 'ico'),
    h('button', { type: 'button', class: 'label', text: `New ${kind}`, onclick: () => startMaker(kind) }));
}
function stopMaker() { maker = null; renderTree(); }
function startMaker(kind, parent = 0) {
  const m = { kind, parent: S.fmap.has(parent) ? parent : 0, color: '' };
  const input = h('input', { type: 'text', maxlength: kind === 'tag' ? '200' : '100', autocomplete: 'off',
    placeholder: kind === 'tag' ? 'Tag name, or several, with commas' : 'Folder name', 'aria-label': kind === 'tag' ? 'Tag names' : 'Folder name' });
  const mark = h('span', { class: 'maker-ico' }), colors = h('div', { class: 'swatches' });
  const err = h('p', { class: 'maker-err', role: 'alert', hidden: true });
  const save = h('button', { type: 'submit', class: 'btn primary', text: 'Create' });
  const look = () => {
    mark.replaceChildren(kind === 'tag' ? icon('tag', 'ico') : folderIcon({ color: m.color }));
    if (m.color) mark.firstChild.style.setProperty('color', m.color);
    colors.replaceChildren(...colorRow(m.color, (c) => { m.color = c; look(); input.focus(); }));
  };
  look();
  m.el = h('form', { class: 'maker', novalidate: true, 'aria-label': `New ${kind}`,
    onsubmit: async (e) => {
      e.preventDefault();
      const names = kind === 'tag' ? [...new Set(input.value.split(',').map((t) => t.trim().replace(/^#/, '').toLowerCase()).filter(Boolean))] : [input.value.trim()].filter(Boolean);
      if (!names.length) { input.focus(); return; }
      const long = kind === 'tag' && names.find((t) => t.length > 40);
      if (long) { err.textContent = 'A tag can have up to 40 characters.'; err.hidden = false; return; }
      save.disabled = true;
      err.hidden = true;
      try {
        if (kind === 'folder') await api('POST', '/api/folders', { name: names[0], parentId: m.parent || null, color: m.color, icon: '' });
        else for (const t of names) await api('POST', '/api/tags', { add: t, color: m.color });
        if (maker === m) maker = null;
        await loadBookmarks();
        toast(kind === 'folder' ? 'Folder added' : names.length > 1 ? `${names.length} tags added` : `Tag #${names[0]} added`);
      } catch (ex) { err.textContent = ex.message; err.hidden = false; } finally { save.disabled = false; }
    },
    onkeydown: (e) => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); stopMaker(); } } },
  h('div', { class: 'maker-name' }, mark, input), colors, err,
  h('div', { class: 'maker-row' },
    kind === 'folder' ? h('button', { type: 'button', class: 'maker-more', text: 'More…', title: 'Choose an icon or another place', onclick: () => {
      const name = input.value;
      stopMaker();
      openFolderDialog(null, m.parent || null);
      field(fform, 'name').value = name;
      fd.color = m.color;
      renderFolderLook();
    } }) : null,
    h('span', { class: 'spacer' }),
    h('button', { type: 'button', class: 'btn', text: 'Cancel', onclick: stopMaker }), save));
  maker = m;
  prefs.sideTab = kind === 'tag' ? 'tags' : 'folders';
  savePrefs();
  for (let p = m.parent; p; p = S.fmap.get(p)?.parentId || 0) treeState.open.add(p);
  saveTree();
  if (!document.body.classList.contains('side-open')) setSidebar(true);
  renderTree();
  input.focus();
  m.el.scrollIntoView({ block: 'nearest' });
}

function tagIcon(t) {
  const svg = icon('tag', 'ico');
  const c = (S.tagColors || {})[t];
  if (c) svg.style.setProperty('color', c);
  return svg;
}

// Folders / Tags: a shorter list must not pull a scrolled side menu back up, so the
// switch you just clicked stays under the pointer.
function switchSideTab() {
  const box = $('#tree').closest('.side-scroll'), tree = $('#tree'), at = box.scrollTop;
  tree.style.minHeight = '';
  renderTree();
  if (box.scrollTop === at && box.scrollHeight - box.clientHeight >= at) return;
  tree.style.minHeight = `${tree.offsetHeight + at - (box.scrollHeight - box.clientHeight)}px`;
  box.scrollTop = at;
}

const addTag = () => openTagDialog(null);

// Add a tag, or rename / recolor / remove one.
let td = null;
function openTagDialog(tag) {
  td = { tag, color: tag ? (S.tagColors || {})[tag] || '' : '' };
  $('#tag-title').textContent = tag ? `Edit #${tag}` : 'Add tag';
  $('#tag-form').elements.name.value = tag || '';
  $('#tag-error').hidden = true;
  $('#tag-delete').hidden = !tag;
  renderTagColors();
  $('#tag-dlg').showModal();
  $('#tag-form').elements.name.focus();
}
function renderTagColors() {
  $('#tag-colors').replaceChildren(...colorRow(td.color, (c) => { td.color = c; renderTagColors(); }));
}
$('#tag-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const name = $('#tag-form').elements.name.value.trim().replace(/^#/, '').toLowerCase();
  const err = $('#tag-error');
  if (!name) { err.textContent = 'Type a tag name.'; err.hidden = false; return; }
  try {
    if (!td.tag) {
      await api('POST', '/api/tags', { add: name, color: td.color });
      prefs.sideTab = 'tags'; savePrefs();
    } else {
      let cur = td.tag;
      if (name !== cur) {
        await api('POST', '/api/tags', { from: cur, to: name });
        if (S.view === 'tag:' + cur) S.view = 'tag:' + name;
        cur = name;
      }
      if (td.color !== ((S.tagColors || {})[td.tag] || '')) await api('POST', '/api/tags', { tag: cur, color: td.color });
    }
    $('#tag-dlg').close();
    await loadBookmarks();
    toast(td.tag ? 'Tag saved' : `Tag #${name} added`);
  } catch (ex) { err.textContent = ex.message; err.hidden = false; }
});
$('#tag-delete').addEventListener('click', () => { const t = td.tag; $('#tag-dlg').close(); removeTag(t); });

async function removeTag(t) {
  if (!(await ask({ title: `Remove #${t}?`, text: 'The tag is taken off every crumb. The crumbs themselves stay.', ok: 'Remove tag' }))) return;
  try {
    await api('POST', '/api/tags', { from: t, to: '' });
    if (S.view === 'tag:' + t) S.view = null;
    await loadBookmarks();
    toast('Tag removed');
  } catch (err) { toast(err.message); }
}

function folderNode(f, depth, tabsIn) {
  const subs = S.kids.get(f.id) || [];
  const tabs = tabsIn.get(f.id) || [];
  const hasKids = subs.length + tabs.length > 0;
  const collapsed = !treeState.open.has(f.id);
  const node = h('div', { class: 'node' + (collapsed ? ' collapsed' : '') });
  node.style.setProperty('--depth', depth);

  const tw = twisty(hasKids, collapsed, () => toggleNode(node, tw, (c) => {
    if (c) treeState.open.delete(f.id); else { treeState.open.add(f.id); fillTabs(); }
  }));
  const row = h('div', { class: 'ti folder' + (S.view === f.id ? ' active' : ''), title: 'Drag to move' },
    tw,
    folderIcon(f),
    h('button', { type: 'button', class: 'label', text: f.name, title: folderPath(f.id), onclick: () => selectView(f.id) }),
    h('span', { class: 'count', text: String(S.totals.get(f.id) || 0) }),
    h('span', { class: 'acts' },
      actBtn('plus', 'New folder inside', () => (makeInSide() ? startMaker('folder', f.id) : openFolderDialog(null, f.id))),
      actBtn('edit', 'Edit folder', () => openFolderDialog(f))));
  folderDrag(row, f);

  // A folder's crumb rows are built when it is first opened, not for every
  // closed folder on every redraw (that was slow with thousands of crumbs).
  const inner = h('div', { class: 'inner' }, maker?.kind === 'folder' && maker.parent === f.id ? maker.el : null, ...subs.map((s) => folderNode(s, depth + 1, tabsIn)));
  let filled = false;
  const fillTabs = () => { if (!filled) { filled = true; inner.append(...tabs.map((b) => tabRow(b, depth + 1))); } };
  if (!collapsed) fillTabs();
  node.append(row, h('div', { class: 'kids' }, inner));
  return node;
}

function uncategorizedNode(tabs) {
  const collapsed = treeState.uncatClosed;
  const node = h('div', { class: 'node' + (collapsed ? ' collapsed' : '') });
  node.style.setProperty('--depth', 0);
  const tw = twisty(tabs.length > 0, collapsed, () => toggleNode(node, tw, (c) => { treeState.uncatClosed = c; if (!c) fillTabs(); }));
  const row = h('div', { class: 'ti folder' + (S.view === 0 ? ' active' : '') },
    tw,
    icon('inbox', 'ico'),
    h('button', { type: 'button', class: 'label', text: 'Uncategorized', onclick: () => selectView(0) }),
    h('span', { class: 'count', text: String(tabs.length) }));
  dropBookmarksOn(row, (ids) => bulk('move', { folderId: null }, ids));
  const inner = h('div', { class: 'inner' });
  let filled = false;
  const fillTabs = () => { if (!filled) { filled = true; inner.append(...tabs.map((b) => tabRow(b, 1))); } };
  if (!collapsed) fillTabs();
  node.append(row, h('div', { class: 'kids' }, inner));
  return node;
}

function tabRow(b, depth) {
  const row = h('div', { class: 'ti tab', draggable: 'true' },
    h('span', { class: 'twisty none' }),
    b.icon ? h('img', { class: 'fav', src: b.icon, alt: '', loading: 'lazy', draggable: 'false' }) : h('span', { class: 'dot', text: firstLetter(b.name) }),
    h('a', { class: 'label', href: b.url, target: prefs.newTab ? '_blank' : null, rel: 'noopener noreferrer', text: b.name, title: b.url, draggable: 'false' }),
    h('span', { class: 'acts' }, actBtn('edit', 'Edit bookmark', () => openEditor(b))));
  row.style.setProperty('--depth', depth);
  bookmarkDrag(row, b);
  return row;
}

// ---- drag & drop ----
// Folders: drop on the top part of a folder = put it above, bottom part =
// below, middle = inside. Crumbs (cards or sidebar rows): drop on a folder,
// Uncategorized, Trash or a tag. A selected crumb drags the whole selection.

let dragFolder = null;
let dragCrumbs = null;

function clearDropMarks() {
  document.querySelectorAll('.drop-before, .drop-after, .drop-into')
    .forEach((el) => el.classList.remove('drop-before', 'drop-after', 'drop-into'));
}

function bookmarkDrag(el, b) {
  el.addEventListener('dragstart', (e) => {
    if (e.target !== el) return;
    dragCrumbs = S.sel.has(b.id) ? [...S.sel] : [b.id];
    e.dataTransfer.effectAllowed = 'copyMove';
    e.dataTransfer.setData('text/uri-list', b.url);
    e.dataTransfer.setData('text/plain', b.url);
    if (dragCrumbs.length > 1) {
      const ghost = h('div', { class: 'drag-ghost', text: `${dragCrumbs.length} crumbs` });
      document.body.append(ghost);
      e.dataTransfer.setDragImage(ghost, 20, 20);
      setTimeout(() => ghost.remove(), 0);
    }
    // Dim every crumb that is coming along (the whole selection), not only
    // the one under the pointer.
    const moving = [el, ...dragCrumbs.map((id) => cards.get(id)).filter(Boolean)];
    // (after the browser has taken its drag picture, so that stays bright)
    setTimeout(() => moving.forEach((x) => x.classList.add('dragging')), 0);
    document.body.classList.add('dragging-crumbs');
    if (!wide() && !document.body.classList.contains('side-open')) setSidebar(true, false);
  });
  el.addEventListener('dragend', () => {
    dragCrumbs = null;
    document.querySelectorAll('.dragging').forEach((x) => x.classList.remove('dragging'));
    document.body.classList.remove('dragging-crumbs');
    clearDropMarks();
  });
}

function dropBookmarksOn(row, onDrop) {
  row.addEventListener('dragover', (e) => {
    if (!dragCrumbs) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    if (!row.classList.contains('drop-into')) { clearDropMarks(); row.classList.add('drop-into'); }
  });
  row.addEventListener('dragleave', (e) => {
    if (!row.contains(e.relatedTarget)) row.classList.remove('drop-into');
  });
  row.addEventListener('drop', (e) => {
    if (!dragCrumbs) return;
    e.preventDefault();
    const ids = dragCrumbs;
    dragCrumbs = null;
    clearDropMarks();
    onDrop(ids);
  });
}

function folderDrag(row, f) {
  row.draggable = true;
  row.addEventListener('dragstart', (e) => {
    dragFolder = f.id;
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', f.name);
    requestAnimationFrame(() => row.classList.add('dragging'));
  });
  row.addEventListener('dragend', () => {
    dragFolder = null;
    row.classList.remove('dragging');
    clearDropMarks();
  });
  row.addEventListener('dragover', (e) => {
    if (dragCrumbs) {
      e.preventDefault();
      e.dataTransfer.dropEffect = 'move';
      if (!row.classList.contains('drop-into')) { clearDropMarks(); row.classList.add('drop-into'); }
      row.dataset.zone = 'crumbs';
      return;
    }
    if (dragFolder == null || subtree(dragFolder).has(f.id)) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    const r = row.getBoundingClientRect();
    const y = (e.clientY - r.top) / r.height;
    const zone = y < 0.3 ? 'before' : y > 0.7 ? 'after' : 'into';
    if (!row.classList.contains('drop-' + zone)) { clearDropMarks(); row.classList.add('drop-' + zone); }
    row.dataset.zone = zone;
  });
  row.addEventListener('dragleave', (e) => {
    if (!row.contains(e.relatedTarget)) row.classList.remove('drop-before', 'drop-after', 'drop-into');
  });
  row.addEventListener('drop', (e) => {
    e.preventDefault();
    const zone = row.dataset.zone;
    clearDropMarks();
    if (dragCrumbs) {
      const ids = dragCrumbs;
      dragCrumbs = null;
      bulk('move', { folderId: f.id }, ids);
      return;
    }
    if (dragFolder != null && dragFolder !== f.id) moveFolder(dragFolder, f, zone);
  });
}

async function moveFolder(id, target, zone) {
  let parentId, ids;
  if (zone === 'into') {
    parentId = target.id;
    ids = [...(S.kids.get(target.id) || []).map((x) => x.id).filter((x) => x !== id), id];
    treeState.open.add(target.id);
    saveTree();
  } else {
    parentId = target.parentId && S.fmap.has(target.parentId) ? target.parentId : null;
    ids = (S.kids.get(parentId || 0) || []).map((x) => x.id).filter((x) => x !== id);
    ids.splice(ids.indexOf(target.id) + (zone === 'after' ? 1 : 0), 0, id);
  }
  try {
    await api('PUT', '/api/folders/order', { parentId, ids });
    await loadBookmarks();
  } catch (err) { toast(err.message); }
}

// ---------- image handling (runs in the browser) ----------

// Download an image. Try the site directly first; most sites block that with
// CORS, so fall back to the Pi's relay, which just passes the bytes through.
async function grab(url) {
  let res = null;
  try {
    res = await fetch(url, { mode: 'cors', credentials: 'omit', referrerPolicy: 'no-referrer', signal: AbortSignal.timeout(8000) });
  } catch { res = null; }
  if (res) {
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const blob = await res.blob();
    if (blob.size) return blob;
  }
  res = await fetch('/api/fetch?url=' + encodeURIComponent(url), { signal: AbortSignal.timeout(15000) });
  if (!res.ok) throw new Error('relay ' + res.status);
  return res.blob();
}

function loadImage(blob) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => resolve({ img, done: () => URL.revokeObjectURL(url) });
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('not an image')); };
    img.src = url;
  });
}

function canvasBlob(c, type, quality) {
  return new Promise((resolve, reject) =>
    c.toBlob((b) => (b ? resolve(b) : reject(new Error('encode failed'))), type, quality));
}

// Make a 640x360 JPEG thumbnail.
//   mode 'auto': crop wide images, letterbox square/tall ones (logos)
//   mode 'top' : always fill, anchored to the top (good for screenshots)
async function makeThumb(blob, mode = 'auto') {
  const { img, done } = await loadImage(blob);
  try {
    const w = img.naturalWidth || 640, hgt = img.naturalHeight || 360;
    if (mode === 'auto' && (w < 100 || hgt < 60)) throw new Error('too small');
    const W = 640, H = 360;
    const c = document.createElement('canvas');
    c.width = W; c.height = H;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, W, H);
    ctx.imageSmoothingQuality = 'high';
    const ratio = w / hgt;
    const cover = mode === 'top' || (ratio > 1.25 && ratio < 2.4);
    const scale = cover ? Math.max(W / w, H / hgt) : Math.min(W / w, H / hgt, 3);
    const dw = w * scale, dh = hgt * scale;
    const y = mode === 'top' ? 0 : (H - dh) / 2;
    ctx.drawImage(img, (W - dw) / 2, y, dw, dh);
    return await canvasBlob(c, 'image/jpeg', 0.85);
  } finally { done(); }
}

// Make a 64x64 PNG favicon.
async function makeIcon(blob) {
  const { img, done } = await loadImage(blob);
  try {
    const w = img.naturalWidth || 64, hgt = img.naturalHeight || 64;
    const N = 64;
    const c = document.createElement('canvas');
    c.width = N; c.height = N;
    const ctx = c.getContext('2d');
    ctx.imageSmoothingQuality = 'high';
    const scale = Math.min(N / w, N / hgt);
    const dw = w * scale, dh = hgt * scale;
    ctx.drawImage(img, (N - dw) / 2, (N - dh) / 2, dw, dh);
    return await canvasBlob(c, 'image/png');
  } finally { done(); }
}

// Make a 256x256 JPEG profile photo (center crop).
async function makeSquare(blob) {
  const { img, done } = await loadImage(blob);
  try {
    const w = img.naturalWidth, hgt = img.naturalHeight;
    if (!w || !hgt) throw new Error('not an image');
    const N = 256, side = Math.min(w, hgt);
    const c = document.createElement('canvas');
    c.width = N; c.height = N;
    const ctx = c.getContext('2d');
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, (w - side) / 2, (hgt - side) / 2, side, side, 0, 0, N, N);
    return await canvasBlob(c, 'image/jpeg', 0.88);
  } finally { done(); }
}

async function firstOk(urls, convert) {
  for (const u of urls || []) {
    try { return await convert(await grab(u)); } catch { /* try the next one */ }
  }
  return null;
}

// ---------- bookmark editor ----------

const dlg = $('#edit');
const form = $('#edit-form');
const F = (n) => field(form, n);
let ed = null;

function newEditorState(b) {
  return {
    id: b ? b.id : null,
    seq: 0,
    fetched: b ? b.url : '',
    autoName: '', autoDesc: '',
    thumb: undefined, // undefined = unchanged, null = remove, Blob = new image
    icon: undefined,
    manualThumb: false,
    pending: null,
    urls: [],
    folderPrev: '',
    tags: b ? [...(b.tags || [])] : [],
  };
}

function openEditor(b = null, presetUrl = '') {
  if (ed) cleanupEditor();
  form.reset();
  ed = newEditorState(b);
  $('#edit-title').textContent = b ? 'Edit bookmark' : 'Add bookmark';
  $('#edit-delete').hidden = !b;
  $('#tp-refetch').textContent = b ? 'Refetch preview' : 'Fetch preview';
  showError('#edit-error', '');
  const folderId = b ? b.folderId : (S.view > 0 ? S.view : null);
  folderOptions(F('folder'), { selected: folderId && S.fmap.has(folderId) ? folderId : null, rootLabel: 'Uncategorized', allowNew: true });
  ed.folderPrev = F('folder').value;
  if (!b && typeof S.view === 'string' && S.view.startsWith('tag:')) ed.tags = [S.view.slice(4)];
  $('#tag-entry').value = '';
  renderTagChips();
  if (b) {
    F('url').value = b.url;
    F('name').value = b.name;
    F('description').value = b.description;
  }
  setPreview(b && b.thumb ? b.thumb : null);
  setStatus(b ? (b.thumb ? '' : 'No thumbnail yet') : 'Paste a link to fetch a preview');
  setFav(b && b.icon ? b.icon : null);
  dlg.showModal();
  ed.snapshot = editorSnapshot(); // to notice unsaved changes
  if (presetUrl) {
    F('url').value = presetUrl;
    fetchPreview();
    F('name').focus();
  } else {
    (b ? F('name') : F('url')).focus();
  }
}

F('folder').addEventListener('change', async () => {
  const sel = F('folder');
  if (sel.value !== '__new') { ed.folderPrev = sel.value; return; }
  const cur = ed;
  const created = await openFolderDialog(null, ed.folderPrev ? Number(ed.folderPrev) : null);
  if (ed !== cur) return;
  const value = created ? String(created.id) : cur.folderPrev;
  folderOptions(sel, { selected: value ? Number(value) : null, rootLabel: 'Uncategorized', allowNew: true });
  cur.folderPrev = sel.value;
});

function cleanupEditor() {
  if (!ed) return;
  ed.seq++; // cancel anything in flight
  ed.urls.forEach((u) => URL.revokeObjectURL(u));
  ed.urls = [];
}
dlg.addEventListener('close', cleanupEditor);
// Esc asks first when something was changed, like clicking outside does.
dlg.addEventListener('cancel', async (e) => {
  if (e.target !== dlg || !editorChanged()) return; // (closing the file picker is a "cancel" too)
  e.preventDefault();
  if (await discardOK()) dlg.close();
});

function objURL(blob) {
  const u = URL.createObjectURL(blob);
  ed.urls.push(u);
  return u;
}

function setPreview(src) {
  const img = $('#tp-img');
  img.hidden = !src;
  if (src) img.src = src; else img.removeAttribute('src');
  $('#tp-remove').hidden = !src;
}
function setStatus(text) { $('#tp-status').textContent = text || ''; }
function setFav(src) {
  const img = $('#fav-img');
  img.hidden = !src;
  if (src) img.src = src; else img.removeAttribute('src');
}
function setThumb(blob) {
  ed.thumb = blob;
  setPreview(blob ? objURL(blob) : null);
}

function fillAuto(name, value, key) {
  if (!value) return;
  const el = F(name);
  if (!el.value.trim() || el.value === ed[key]) {
    el.value = value;
    ed[key] = value;
  }
}

async function fetchPreview(force = false) {
  const url = normalizeUrl(F('url').value);
  if (!url) return;
  F('url').value = url;
  if (!force && url === ed.fetched) return;
  ed.fetched = url;
  if (force) ed.manualThumb = false;
  const cur = ed, seq = ++cur.seq;
  const alive = () => ed === cur && cur.seq === seq;

  const run = (async () => {
    setStatus('Fetching preview…');
    let meta;
    try {
      meta = await api('GET', '/api/meta?url=' + encodeURIComponent(url));
    } catch (e) {
      if (alive()) setStatus('Could not fetch: ' + e.message);
      return;
    }
    if (!alive()) return;
    fillAuto('name', meta.title, 'autoName');
    fillAuto('description', meta.description, 'autoDesc');

    const [thumb, ico] = await Promise.all([
      cur.manualThumb ? null : firstOk(meta.images, (b) => makeThumb(b)),
      firstOk(meta.icons, makeIcon),
    ]);
    if (!alive()) return;
    if (ico) { cur.icon = ico; setFav(objURL(ico)); }
    if (cur.manualThumb) { setStatus(''); return; }
    if (thumb) {
      setThumb(thumb);
      setStatus('');
    } else if ($('#tp-img').hidden) {
      setStatus(meta.images.length
        ? 'The preview image could not be loaded. Upload or paste one.'
        : meta.error
          ? 'The site could not be reached. Upload or paste a thumbnail.'
          : 'No preview image on this page. Upload or paste one.');
    } else {
      setStatus('');
    }
  })();
  cur.pending = run;
  await run;
}

F('url').addEventListener('change', () => fetchPreview());
F('url').addEventListener('paste', () => setTimeout(() => fetchPreview(), 0));
$('#tp-refetch').addEventListener('click', () => {
  if (!normalizeUrl(F('url').value)) { F('url').focus(); return; }
  fetchPreview(true);
});

async function useUserImage(file) {
  if (!file || !ed) return;
  ed.manualThumb = true;
  try {
    setThumb(await makeThumb(file, 'top'));
    setStatus('');
  } catch {
    setStatus('That file is not an image Crumbs can read.');
  }
}

$('#tp-file').addEventListener('change', (e) => {
  const file = e.target.files[0];
  e.target.value = '';
  useUserImage(file);
});
$('#tp-remove').addEventListener('click', () => {
  ed.manualThumb = true;
  setThumb(null);
  setStatus('No thumbnail');
});

document.addEventListener('paste', (e) => {
  if (!dlg.open) return;
  const item = [...(e.clipboardData ? e.clipboardData.items : [])].find((i) => i.type.startsWith('image/'));
  if (!item) return;
  e.preventDefault();
  useUserImage(item.getAsFile());
});

const tp = $('#tp');
tp.addEventListener('dragover', (e) => { e.preventDefault(); tp.classList.add('drag'); });
tp.addEventListener('dragleave', () => tp.classList.remove('drag'));
tp.addEventListener('drop', (e) => {
  e.preventDefault();
  tp.classList.remove('drag');
  const file = [...e.dataTransfer.files].find((f) => f.type.startsWith('image/'));
  if (file) useUserImage(file);
});

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  const url = normalizeUrl(F('url').value);
  if (!url) { showError('#edit-error', 'Please enter a URL.'); F('url').focus(); return; }
  const cur = ed, isNew = !cur.id;
  const btn = $('#edit-save');
  busy(btn, true, 'Saving…');
  showError('#edit-error', '');
  try {
    if (isNew && url !== cur.fetched) fetchPreview();
    if (cur.pending) await Promise.race([cur.pending, sleep(15000)]);
    const folder = F('folder').value;
    const body = {
      url: F('url').value,
      name: F('name').value,
      description: F('description').value,
      folderId: folder && folder !== '__new' ? Number(folder) : null,
      tags: takeTagEntry(),
    };
    const snap = isNew ? null : snapshotOf([cur.id]);
    const b = isNew
      ? await api('POST', '/api/bookmarks', body)
      : await api('PUT', `/api/bookmarks/${cur.id}`, body);
    // If a picture upload below fails, Save again edits this crumb instead of adding a second one.
    if (isNew) cur.id = b.id;
    const entry = isNew
      ? recordUndo(`Saved “${b.name}”`, async () => { await api('DELETE', `/api/bookmarks/${b.id}`); await loadBookmarks(); })
      : recordUndo(`Edited “${b.name}”`, () => restoreSnapshot(snap));
    if (cur.thumb instanceof Blob) await api('PUT', `/api/bookmarks/${b.id}/thumb${cur.manualThumb ? '?manual=1' : ''}`, cur.thumb);
    else if (cur.thumb === null && !isNew) await api('DELETE', `/api/bookmarks/${b.id}/thumb`);
    if (cur.icon instanceof Blob) await api('PUT', `/api/bookmarks/${b.id}/icon`, cur.icon);
    if (b.folderId) { treeState.open.add(b.folderId); saveTree(); }
    dlg.close();
    await loadBookmarks();
    toast(isNew ? 'Crumb saved' : 'Changes saved', undoAction(entry));
  } catch (err) {
    if (err.data && err.data.storageFull) { dlg.close(); askForSpace(err.data, 'this crumb'); }
    else showError('#edit-error', err.message);
  } finally {
    busy(btn, false);
  }
});

// ---- tags field: type a tag, Enter or comma adds it, Backspace removes the last ----

const tagEntry = $('#tag-entry');
const normTag = (t) => t.trim().replace(/^#/, '').replace(/,/g, ' ').replace(/\s+/g, ' ').toLowerCase().slice(0, 40);

function renderTagChips() {
  const box = $('#tag-input');
  box.querySelectorAll('.chip-tag').forEach((c) => c.remove());
  for (const t of ed.tags) {
    box.insertBefore(h('span', { class: 'chip-tag' }, '#' + t,
      h('button', { type: 'button', title: `Remove #${t}`, 'aria-label': `Remove tag ${t}`, onclick: () => { ed.tags = ed.tags.filter((x) => x !== t); renderTagChips(); } }, '×')),
    tagEntry);
  }
}

function addTagFromEntry() {
  const t = normTag(tagEntry.value);
  tagEntry.value = '';
  if (t && !ed.tags.includes(t) && ed.tags.length < 20) { ed.tags.push(t); renderTagChips(); }
}

// Whatever is still typed in the field counts too when saving.
function takeTagEntry() {
  if (tagEntry.value.trim()) addTagFromEntry();
  return ed.tags;
}

tagEntry.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' || e.key === ',') {
    if (tagEntry.value.trim()) { e.preventDefault(); addTagFromEntry(); }
    else if (e.key === ',') e.preventDefault();
  } else if (e.key === 'Backspace' && !tagEntry.value && ed.tags.length) {
    ed.tags.pop();
    renderTagChips();
  }
});
tagEntry.addEventListener('blur', () => { if (tagEntry.value.trim()) addTagFromEntry(); });
// Picking a suggestion from the list adds it right away.
tagEntry.addEventListener('input', (e) => {
  const picked = !e.inputType || e.inputType === 'insertReplacementText';
  if (picked && [...$('#tag-list').options].some((o) => o.value === tagEntry.value)) addTagFromEntry();
});
$('#tag-input').addEventListener('click', (e) => { if (e.target === e.currentTarget) tagEntry.focus(); });

// Delete = move to the trash (with Undo); nothing is lost right away.
$('#edit-delete').addEventListener('click', async () => {
  const b = S.list.find((x) => x.id === ed.id);
  if (!b) return;
  try {
    dlg.close();
    await trashBookmark(b);
  } catch (err) {
    toast(err.message);
  }
});

// ---------- folder dialog ----------

const fdlg = $('#folder-dlg');
const fform = $('#folder-form');
let fd = null;

// Resolves to the created/updated folder, or null when cancelled.
function openFolderDialog(folder = null, parentId = null) {
  if (fd) fd.resolve(null);
  return new Promise((resolve) => {
    fd = { folder, resolve, result: null, color: folder ? folder.color || '' : '', icon: folder ? folder.icon || '' : '' };
    fform.reset();
    showError('#folder-error', '');
    $('#folder-title').textContent = folder ? 'Edit folder' : 'Add folder';
    $('#folder-delete').hidden = !folder;
    field(fform, 'name').value = folder ? folder.name : '';
    const parent = folder ? folder.parentId : parentId;
    folderOptions($('#folder-parent'), {
      selected: parent && S.fmap.has(parent) ? parent : null,
      exclude: folder ? subtree(folder.id) : new Set(),
      rootLabel: 'Top level',
    });
    renderFolderLook();
    fdlg.showModal();
    field(fform, 'name').focus();
  });
}
fdlg.addEventListener('close', () => { if (fd) { fd.resolve(fd.result); fd = null; } });

// Color swatches and icon choices in the folder dialog.
function renderFolderLook() {
  $('#folder-colors').replaceChildren(...colorRow(fd.color, (c) => { fd.color = c; renderFolderLook(); }));
  $('#folder-icons').replaceChildren(...Object.keys(FOLDER_ICONS).map((k) => h('button', {
    type: 'button', class: 'icon-opt' + ((fd.icon || 'folder') === k ? ' on' : ''),
    title: k, 'aria-label': `Icon ${k}`, 'aria-pressed': String((fd.icon || 'folder') === k),
    onclick: () => { fd.icon = k === 'folder' ? '' : k; showIconPop(false); renderFolderLook(); },
  }, folderIcon({ icon: k, color: fd.color }, ''))));
  $('#folder-icon-btn').replaceChildren(folderIcon({ icon: fd.icon || 'folder', color: fd.color }, ''));
}

// The icon next to the name opens a small menu with every icon.
function showIconPop(open) {
  $('#folder-icon-pop').hidden = !open;
  $('#folder-icon-btn').setAttribute('aria-expanded', String(open));
}
$('#folder-icon-btn').addEventListener('click', () => showIconPop($('#folder-icon-pop').hidden));
$('#folder-dlg').addEventListener('click', (e) => {
  if (!$('#folder-icon-pop').hidden && !e.target.closest('#folder-icon-pop, #folder-icon-btn')) showIconPop(false);
});
$('#folder-dlg').addEventListener('close', () => showIconPop(false));

// Clicking the dimmed area outside the folder or tag window closes it.
for (const id of ['#folder-dlg', '#tag-dlg', '#smart-dlg', '#peek-dlg']) {
  const dlg = $(id);
  let downOutside = false;
  const outside = (e) => {
    const r = dlg.getBoundingClientRect();
    return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
  };
  // Both press and release must be outside, so selecting text that ends outside doesn't close it.
  dlg.addEventListener('pointerdown', (e) => { downOutside = e.target === dlg && outside(e); });
  dlg.addEventListener('click', (e) => { if (downOutside && e.target === dlg && outside(e)) dlg.close(); downOutside = false; });
}

fform.addEventListener('submit', async (e) => {
  e.preventDefault();
  const name = field(fform, 'name').value.trim();
  if (!name) { showError('#folder-error', 'Give the folder a name.'); return; }
  const p = $('#folder-parent').value;
  const body = { name, parentId: p ? Number(p) : null, color: fd.color, icon: fd.icon };
  const btn = $('#folder-save');
  const isNew = !fd.folder;
  busy(btn, true, 'Saving…');
  try {
    let saved;
    if (!isNew) {
      await api('PUT', `/api/folders/${fd.folder.id}`, body);
      saved = { ...fd.folder, ...body };
    } else {
      saved = await api('POST', '/api/folders', body);
    }
    if (body.parentId) treeState.open.add(body.parentId);
    saveTree();
    fd.result = saved;
    await loadBookmarks();
    fdlg.close();
    toast(isNew ? 'Folder added' : 'Folder saved');
  } catch (err) {
    showError('#folder-error', err.message);
  } finally {
    busy(btn, false);
  }
});

$('#folder-delete').addEventListener('click', async () => {
  const f = fd.folder;
  const parent = f.parentId && S.fmap.get(f.parentId);
  const ok = await ask({
    title: `Delete “${f.name}”?`,
    text: `Its crumbs and subfolders move to ${parent ? `“${parent.name}”` : 'Uncategorized'}. Nothing else is deleted.`,
    ok: 'Delete folder',
  });
  if (!ok) return;
  try {
    await api('DELETE', `/api/folders/${f.id}`);
    if (S.view === f.id) S.view = parent ? parent.id : null;
    fdlg.close();
    await loadBookmarks();
    filterGrid();
    toast('Folder deleted');
  } catch (err) {
    showError('#folder-error', err.message);
  }
});

// ---------- profile ----------

function openProfile() {
  $('#pw-form').reset();
  showError('#pw-error', '');
  field($('#name-form'), 'displayName').value = S.me.displayName || '';
  $('#avatar-lib').hidden = true; // the icon library only shows after "Choose from library"
  renderProfile();
  $('#profile').showModal();
}

// Clicking the big profile picture opens a small menu: library or upload.
$('#avatar-pick-lib').addEventListener('click', () => {
  $('#avatar-lib').hidden = false;
  $('#avatar-lib').scrollIntoView({ block: 'nearest', behavior: 'smooth' });
});
$('#avatar-pick-upload').addEventListener('click', () => $('#avatar-file').click());
$('#avatar-lib-close').addEventListener('click', () => { $('#avatar-lib').hidden = true; });

// Built-in choices: the first letter, then every icon. A current photo comes first.
function avatarChoices(u) {
  const cur = u.avatar || '';
  const opts = [{ v: '', label: 'First letter' }, ...Object.keys(AVATAR_ICONS).map((k) => ({ v: 'icon:' + k, label: k }))];
  if (cur.startsWith('/avatar/')) opts.unshift({ v: cur, label: 'Uploaded photo', photo: true });
  return opts.map((o) => ({ ...o, active: o.v === cur }));
}

function avatarGrid(u, onPick) {
  return avatarChoices(u).map((o) => h('button', {
    type: 'button', class: 'avatar-opt' + (o.active ? ' active' : ''),
    title: o.label, 'aria-label': o.label, 'aria-pressed': String(o.active),
    onclick: () => { if (!o.photo) onPick(o.v); },
  }, avatarEl({ username: u.username, displayName: u.displayName, avatar: o.v })));
}

function renderProfile() {
  fillAvatar($('#profile-avatar'), S.me);
  $('#profile-name').textContent = nameOf(S.me);
  $('#profile-role').textContent = `@${S.me.username}${S.me.isAdmin ? ' · Admin' : ''}`;
  $('#avatar-grid').replaceChildren(...avatarGrid(S.me, setAvatar));
}

function refreshMe(u) {
  S.me = u;
  renderMe();
  if ($('#profile').open) renderProfile();
}

async function setAvatar(v) {
  try { refreshMe(await api('PUT', '/api/me/avatar', { avatar: v })); }
  catch (err) { toast(err.message); }
}

$('#name-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  try {
    refreshMe(await api('PUT', '/api/me', { displayName: field(e.currentTarget, 'displayName').value }));
    toast('Display name saved');
  } catch (err) { toast(err.message); }
});

$('#avatar-file').addEventListener('change', (e) => {
  const file = e.target.files[0];
  e.target.value = '';
  if (file) openCropper(file);
});

$('#pw-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const f = e.currentTarget;
  if (field(f, 'new').value !== field(f, 'confirm').value) return showError('#pw-error', 'The new passwords do not match.');
  try {
    await api('POST', '/api/password', { current: field(f, 'current').value, new: field(f, 'new').value });
    f.reset();
    showError('#pw-error', '');
    toast('Password updated');
  } catch (err) {
    showError('#pw-error', err.message);
  }
});

// ---------- photo cropper: drag to move, scroll / pinch / slider to zoom ----------

const crop = { url: '', w: 0, h: 0, V: 0, s: 1, min: 1, x: 0, y: 0, pointers: new Map(), pinch: null };
const cropDlg = $('#crop-dlg'), cropStage = $('#crop-stage'), cropImg = $('#crop-img'), cropZoom = $('#crop-zoom');

function openCropper(file) {
  if (crop.url) URL.revokeObjectURL(crop.url);
  crop.url = URL.createObjectURL(file);
  cropImg.onload = () => {
    crop.w = cropImg.naturalWidth;
    crop.h = cropImg.naturalHeight;
    crop.V = cropStage.clientWidth;
    crop.min = crop.V / Math.min(crop.w, crop.h);
    crop.s = crop.min;
    crop.x = (crop.V - crop.w * crop.s) / 2;
    crop.y = (crop.V - crop.h * crop.s) / 2;
    cropImg.style.width = crop.w + 'px';
    cropZoom.value = '1';
    renderCrop();
  };
  cropImg.onerror = () => { cropDlg.close(); toast('That file is not an image Crumbs can read.'); };
  cropImg.removeAttribute('style');
  cropDlg.showModal();
  cropImg.src = crop.url;
}

function renderCrop() {
  const { V, w, h, s } = crop;
  crop.x = Math.min(0, Math.max(V - w * s, crop.x));
  crop.y = Math.min(0, Math.max(V - h * s, crop.y));
  cropImg.style.transform = `translate(${crop.x}px, ${crop.y}px) scale(${s})`;
}

// Zoom around a point (cx, cy) inside the stage so that point stays put.
function zoomTo(next, cx = crop.V / 2, cy = crop.V / 2) {
  next = Math.min(crop.min * 5, Math.max(crop.min, next));
  const px = (cx - crop.x) / crop.s, py = (cy - crop.y) / crop.s;
  crop.s = next;
  crop.x = cx - px * next;
  crop.y = cy - py * next;
  cropZoom.value = String(next / crop.min);
  renderCrop();
}

const stagePoint = (e) => {
  const r = cropStage.getBoundingClientRect();
  return { x: e.clientX - r.left, y: e.clientY - r.top };
};

cropZoom.addEventListener('input', () => zoomTo(crop.min * Number(cropZoom.value)));
cropStage.addEventListener('wheel', (e) => {
  e.preventDefault();
  const p = stagePoint(e);
  zoomTo(crop.s * Math.exp(-e.deltaY * 0.0015), p.x, p.y);
}, { passive: false });

cropStage.addEventListener('pointerdown', (e) => {
  cropStage.setPointerCapture(e.pointerId);
  crop.pointers.set(e.pointerId, stagePoint(e));
  cropStage.classList.add('dragging');
  if (crop.pointers.size === 2) {
    const [a, b] = [...crop.pointers.values()];
    crop.pinch = { dist: Math.hypot(a.x - b.x, a.y - b.y), s: crop.s };
  }
});
cropStage.addEventListener('pointermove', (e) => {
  const prev = crop.pointers.get(e.pointerId);
  if (!prev) return;
  const p = stagePoint(e);
  crop.pointers.set(e.pointerId, p);
  if (crop.pointers.size === 1) {
    crop.x += p.x - prev.x;
    crop.y += p.y - prev.y;
    renderCrop();
  } else if (crop.pinch && crop.pointers.size === 2) {
    const [a, b] = [...crop.pointers.values()];
    const dist = Math.hypot(a.x - b.x, a.y - b.y);
    zoomTo(crop.pinch.s * (dist / crop.pinch.dist), (a.x + b.x) / 2, (a.y + b.y) / 2);
  }
});
const endPointer = (e) => {
  crop.pointers.delete(e.pointerId);
  if (crop.pointers.size < 2) crop.pinch = null;
  if (!crop.pointers.size) cropStage.classList.remove('dragging');
};
cropStage.addEventListener('pointerup', endPointer);
cropStage.addEventListener('pointercancel', endPointer);
cropDlg.addEventListener('close', () => {
  crop.pointers.clear();
  if (crop.url) { URL.revokeObjectURL(crop.url); crop.url = ''; }
});

$('#crop-save').addEventListener('click', async () => {
  const btn = $('#crop-save');
  busy(btn, true, 'Saving…');
  try {
    const N = 256, c = document.createElement('canvas');
    c.width = N; c.height = N;
    const ctx = c.getContext('2d');
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(cropImg, -crop.x / crop.s, -crop.y / crop.s, crop.V / crop.s, crop.V / crop.s, 0, 0, N, N);
    const blob = await canvasBlob(c, 'image/jpeg', 0.9);
    refreshMe(await api('PUT', '/api/me/avatar/image', blob));
    cropDlg.close();
    toast('Profile picture updated');
  } catch (err) {
    toast(err.message);
  } finally {
    busy(btn, false);
  }
});

// ---------- import / export ----------

let ioUser = null; // null = me, otherwise the admin's target user

function openIO(user) {
  ioUser = user;
  $('#io-title').textContent = user ? `Import & export: ${nameOf(user)}` : 'Import & export';
  $('#io-previews').hidden = !!user;
  $('#io-result').hidden = true;
  // With "Remove duplicates" on in Settings, imports always skip duplicates.
  const forced = !user && !!dupMode();
  $('#io-skip').disabled = forced;
  if (forced) $('#io-skip').checked = true;
  $('#io-skip').parentElement.title = forced ? 'Always on: Remove duplicates is turned on in Settings' : '';
  updatePreviewCount();
  $('#io-dlg').showModal();
}

function updatePreviewCount() {
  const missing = S.list.filter((b) => !b.thumb).length;
  $('#io-fetch').disabled = !missing || previewJob;
  if (!previewJob) $('#io-fetch-status').textContent = missing ? `${missing} crumb${missing === 1 ? ' has' : 's have'} no thumbnail.` : 'Every crumb has a thumbnail.';
}

function download(text, filename, mime) {
  const url = URL.createObjectURL(new Blob([text], { type: mime }));
  const a = h('a', { href: url, download: filename });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

$('#io-export').addEventListener('click', async () => {
  const btn = $('#io-export');
  busy(btn, true, 'Preparing…');
  try {
    const fmt = $('#io-format').value;
    // The Crumbs format also takes the saved text of pages along.
    const data = await api('GET', (ioUser ? `/api/users/${ioUser.id}/export` : '/api/export') + (fmt === 'json' ? '?copies=1' : ''));
    const out = EXPORTERS[fmt](data);
    const day = new Date().toISOString().slice(0, 10);
    download(out.text, `crumbs-${data.user}-${day}.${out.ext}`, out.mime);
  } catch (err) {
    toast(err.message);
  } finally {
    busy(btn, false);
  }
});

// What the last import skipped, so "Show" can open a review of it.
let review = null; // { items, skipped, user }

// Import, or, when it doesn't fit the user's own limit, offer to ask for more space.
async function importOrAsk(body) {
  try {
    return await importInParts(body);
  } catch (err) {
    if (err.data && err.data.storageFull && !ioUser) {
      askForSpace(err.data, `these ${body.items.length} crumb${body.items.length === 1 ? '' : 's'}`);
      return null;
    }
    throw err;
  }
}

// A big file goes over in parts, so it never fills the memory of a small server.
// Answers like one import would.
const IMPORT_ITEMS = 2000, IMPORT_BYTES = 4e6;
async function importInParts({ items, ...opt }) {
  const enc = new TextEncoder(), len = (t) => enc.encode(t || '').length;
  const parts = [];
  let part = null, bytes = 0;
  for (const [i, it] of items.entries()) {
    const text = len(it.name) + len(it.url) + len(it.description) + len(it.copy?.title) + len(it.copy?.text);
    if (!part || part.items.length >= IMPORT_ITEMS || part.bytes + text > IMPORT_BYTES) { part = { at: i, items: [], bytes: 0 }; parts.push(part); }
    part.items.push(it);
    part.bytes += text;
    bytes += text;
  }
  if (!parts.length) parts.push({ at: 0, items: [], bytes: 0 }); // only folders
  const extra = items.extra || {}; // folders, tags and smart folders of a Crumbs export
  const sum = { added: 0, ids: [], folders: 0, skipped: 0, skippedItems: [] };
  const before = new Set(); // links in the parts already sent
  for (const [n, p] of parts.entries()) {
    const first = n === 0 ? { ...extra, moreItems: items.length - p.items.length, moreBytes: bytes - p.bytes } : {};
    let r;
    try { r = await api('POST', importPath(), { ...opt, ...first, items: p.items }); }
    catch (err) {
      if (!sum.added) throw err;
      throw new Error(`${err.message}. ${sum.added} crumbs were added before that; import the file again to add the rest.`);
    }
    sum.added += r.added; sum.folders += r.folders; sum.skipped += r.skipped;
    for (const id of r.ids) sum.ids.push(id);
    for (const s of r.skippedItems) sum.skippedItems.push({ ...s, index: s.index + p.at, inImport: s.inImport || before.has(sameLinkKey(p.items[s.index].url)) });
    for (const it of p.items) before.add(sameLinkKey(it.url));
  }
  return sum;
}

function importPath() { return ioUser ? `/api/users/${ioUser.id}/import` : '/api/import'; }

function describeImport(r, prefix = 'Added') {
  const dups = r.skippedItems.filter((s) => s.reason === 'duplicate').length;
  const bad = r.skippedItems.length - dups;
  const parts = [];
  if (dups) parts.push(`${dups} already saved`);
  if (bad) parts.push(`${bad} not a web link`);
  return `${prefix} ${r.added} crumb${r.added === 1 ? '' : 's'}`
    + (r.folders ? ` and ${r.folders} folder${r.folders === 1 ? '' : 's'}` : '')
    + (r.skipped ? `. Skipped ${r.skipped}: ${parts.join(', ')}. ` : '.');
}

function showImportResult(r, items, prefix) {
  const res = $('#io-result');
  res.hidden = false;
  res.replaceChildren(describeImport(r, prefix));
  review = r.skipped ? { items, skipped: r.skippedItems, user: ioUser } : null;
  if (review) res.append(h('button', { type: 'button', class: 'linkish', text: 'Show', onclick: openReview }));
}

// Right after an import: fetch thumbnails and favicons for the new crumbs,
// and try the ones that fail up to 3 more times.
async function previewsAfterImport(ids) {
  if (!ids || !ids.length) return;
  const set = new Set(ids);
  const status = $('#io-fetch-status');
  const r = await refreshPreviews(S.list.filter((b) => set.has(b.id)), {
    onlyMissing: true, retries: 3, status: (s) => { status.textContent = s; },
  });
  updatePreviewCount();
  if (r && !$('#io-dlg').open) toast(r.msg);
}

$('#io-file').addEventListener('change', async (e) => {
  const file = e.target.files[0];
  e.target.value = '';
  if (!file) return;
  const res = $('#io-result');
  res.hidden = false;
  res.textContent = `Reading ${file.name}…`;
  try {
    const items = parseImport(await file.text(), file.name);
    if (!items.length && !items.extra?.folders.length) { res.textContent = 'No links found in that file.'; return; }
    res.textContent = `Importing ${items.length} links…`;
    const r = await importOrAsk({ items, skipDuplicates: $('#io-skip').checked });
    if (!r) return;
    showImportResult(r, items);
    if (ioUser) { if ($('#admin').open) await loadUsers(); return; }
    await loadBookmarks();
    updatePreviewCount();
    previewsAfterImport(r.ids);
  } catch (err) {
    res.textContent = 'Import failed: ' + err.message;
  }
});

// ---- review what was skipped ----

const reviewDlg = $('#review-dlg');

// <option>s for "save a copy in …": Uncategorized ("u") and every folder (its id).
function copyTargetOptions() {
  const out = [h('option', { value: 'u', text: 'Uncategorized' })];
  const walk = (pid, depth) => {
    for (const f of S.kids.get(pid) || []) {
      out.push(h('option', { value: String(f.id), text: ' '.repeat(depth + 1) + f.name }));
      walk(f.id, depth + 1);
    }
  };
  walk(0, 0);
  return out;
}

function dupChoiceSelect(item) {
  const fileFolder = (item.path || []).join(' / ') || 'Uncategorized';
  const sel = h('select', { class: 'review-choice', 'aria-label': 'What to do with this link' },
    h('option', { value: 'skip', text: "Don't import" }),
    h('option', { value: 'file', text: `Save a copy in ${fileFolder} (from the file)` }),
    // Folders belong to the signed-in user; an admin importing for someone
    // else can only use the folders from the file.
    review.user ? null : h('optgroup', { label: 'Save a copy in…' }, ...copyTargetOptions()));
  sel.addEventListener('change', updateReviewCount);
  return sel;
}

function openReview() {
  if (!review) return;
  const dups = review.skipped.filter((s) => s.reason === 'duplicate');
  const bad = review.skipped.filter((s) => s.reason !== 'duplicate');
  showError('#review-error', '');

  $('#review-dups').hidden = !dups.length;
  $('#review-dup-count').textContent = `(${dups.length})`;
  $('#review-dup-list').replaceChildren(...dups.map((s) => {
    const it = review.items[s.index];
    const where = s.inImport
      ? 'This link is in the file more than once.'
      : `Already saved as “${s.existingName}” in ${s.existingFolder || 'Uncategorized'}.`;
    const row = h('li', { class: 'review-row' },
      h('div', { class: 'review-what' },
        h('strong', { text: it.name || hostOf(it.url) }),
        h('span', { class: 'muted small review-url', text: it.url }),
        h('span', { class: 'small', text: where })),
      dupChoiceSelect(it));
    row.dataset.index = s.index;
    return row;
  }));
  const all = $('#review-dup-all');
  all.replaceChildren(...[
    h('option', { value: '', text: 'Set all to…' }),
    h('option', { value: 'skip', text: "Don't import" }),
    h('option', { value: 'file', text: 'Save copies where the file had them' }),
    review.user ? null : h('optgroup', { label: 'Save copies in…' }, ...copyTargetOptions()),
  ].filter(Boolean));
  all.value = '';

  $('#review-bad').hidden = !bad.length;
  $('#review-bad-count').textContent = `(${bad.length})`;
  $('#review-bad-list').replaceChildren(...bad.map((s) => {
    const it = review.items[s.index];
    const name = h('input', { class: 'review-name', value: it.name || '', placeholder: 'Name', 'aria-label': 'Name' });
    const url = h('input', { class: 'review-link', value: it.url || '', placeholder: 'https://…', spellcheck: 'false', 'aria-label': 'Link' });
    const keep = h('div', { class: 'seg small-seg' },
      h('button', { type: 'button', 'data-v': 'keep', text: 'Keep' }),
      h('button', { type: 'button', 'data-v': 'remove', text: 'Remove', class: 'on' }));
    const row = h('li', { class: 'review-row bad' },
      h('div', { class: 'review-what' }, name, url,
        h('span', { class: 'muted small review-msg', text: (s.message || 'not a web link').replace(/^./, (c) => c.toUpperCase()) })),
      keep);
    row.dataset.index = s.index;
    keep.addEventListener('click', (e) => {
      const b = e.target.closest('button[data-v]');
      if (b) setKeep(row, b.dataset.v === 'keep');
    });
    // Fixing the link means "keep it".
    url.addEventListener('input', () => setKeep(row, true));
    return row;
  }));

  updateReviewCount();
  reviewDlg.showModal();
}

function setKeep(row, on) {
  row.classList.toggle('keep', on);
  for (const b of row.querySelectorAll('.seg button')) b.classList.toggle('on', (b.dataset.v === 'keep') === on);
  row.querySelector('.review-msg').classList.remove('error-text');
  updateReviewCount();
}

$('#review-dup-all').addEventListener('change', (e) => {
  const v = e.target.value;
  if (!v) return;
  for (const s of document.querySelectorAll('#review-dup-list .review-choice')) {
    if ([...s.querySelectorAll('option')].some((o) => o.value === v)) s.value = v;
  }
  e.target.value = '';
  updateReviewCount();
});
$('#review-bad-keep').addEventListener('click', () => document.querySelectorAll('#review-bad-list .review-row').forEach((r) => setKeep(r, true)));
$('#review-bad-remove').addEventListener('click', () => document.querySelectorAll('#review-bad-list .review-row').forEach((r) => setKeep(r, false)));

function updateReviewCount() {
  const n = [...document.querySelectorAll('#review-dup-list .review-choice')].filter((s) => s.value !== 'skip').length
    + document.querySelectorAll('#review-bad-list .review-row.keep').length;
  const btn = $('#review-import');
  btn.textContent = n ? `Import ${n}` : 'Import';
  btn.disabled = !n;
}

$('#review-import').addEventListener('click', async () => {
  const items = [];
  let invalid = 0;
  for (const row of document.querySelectorAll('#review-dup-list .review-row')) {
    const v = row.querySelector('.review-choice').value;
    if (v === 'skip') continue;
    const it = { ...review.items[Number(row.dataset.index)] };
    if (v === 'u') { it.path = []; delete it.folderId; }
    else if (v !== 'file') { it.folderId = Number(v); }
    items.push(it);
  }
  for (const row of document.querySelectorAll('#review-bad-list .review-row.keep')) {
    const url = normalizeUrl(row.querySelector('.review-link').value);
    let ok = false;
    try { ok = /^https?:$/.test(new URL(url).protocol); } catch { ok = false; }
    if (!ok) {
      invalid++;
      const msg = row.querySelector('.review-msg');
      msg.textContent = 'Still not a web link: it must start with http:// or https://';
      msg.classList.add('error-text');
      continue;
    }
    items.push({ ...review.items[Number(row.dataset.index)], url, name: row.querySelector('.review-name').value.trim() });
  }
  if (invalid) { showError('#review-error', `${invalid} link${invalid === 1 ? ' is' : 's are'} still not valid. Fix ${invalid === 1 ? 'it' : 'them'} or choose Remove.`); return; }
  if (!items.length) return;
  const btn = $('#review-import');
  busy(btn, true, 'Importing…');
  try {
    const r = await importOrAsk({ items, allowDuplicates: true });
    if (!r) return;
    reviewDlg.close();
    const res = $('#io-result');
    res.hidden = false;
    res.replaceChildren(describeImport(r, 'From the review: added'));
    review = null;
    if (ioUser) { if ($('#admin').open) await loadUsers(); }
    else { await loadBookmarks(); updatePreviewCount(); previewsAfterImport(r.ids); }
  } catch (err) {
    showError('#review-error', err.message);
  } finally {
    busy(btn, false);
    updateReviewCount();
  }
});

// Fetch thumbnails and favicons in the browser and upload them to the Pi.
// Used after an import, for "Fetch missing previews", "Refresh all previews"
// (Settings) and "Refresh previews" on a selection. 3 at a time keeps the Pi relaxed.
//   keepManual: skip crumbs whose thumbnail the user picked by hand
//   onlyMissing: only crumbs without a thumbnail
//   retries: try the ones that got no thumbnail again, this many times
let previewJob = false;

async function refreshPreviews(list, { keepManual = true, onlyMissing = false, retries = 0, status = () => {} } = {}) {
  if (previewJob) { status('Already fetching previews, one moment…'); return null; }
  let todo = list.filter((b) => !b.deleted && (!onlyMissing || !b.thumb));
  const total = todo.length;
  if (!total) { status('Nothing to refresh.'); return { done: 0, found: 0, msg: 'Nothing to refresh.' }; }
  previewJob = true;
  let found = 0;
  const gotIcon = new Set();
  try {
    for (let attempt = 0; attempt <= retries && todo.length; attempt++) {
      if (attempt) {
        status(`Retrying ${todo.length} that got no picture (try ${attempt} of ${retries})…`);
        await sleep([0, 2000, 5000, 10000][attempt] || 10000);
      }
      const failed = [];
      let done = 0;
      const step = async (b) => {
        let ok = false;
        try {
          const meta = await api('GET', '/api/meta?url=' + encodeURIComponent(b.url));
          const skipThumb = keepManual && b.thumbManual;
          const [thumb, ico] = await Promise.all([
            skipThumb ? null : firstOk(meta.images, (x) => makeThumb(x)),
            gotIcon.has(b.id) ? null : firstOk(meta.icons, makeIcon),
          ]);
          if (thumb) { await api('PUT', `/api/bookmarks/${b.id}/thumb`, thumb); found++; }
          if (ico) { await api('PUT', `/api/bookmarks/${b.id}/icon`, ico); gotIcon.add(b.id); }
          ok = skipThumb || !!thumb;
        } catch { ok = false; }
        if (!ok) failed.push(b);
        done++;
        status(attempt
          ? `Retrying… ${done} of ${todo.length} (try ${attempt} of ${retries})`
          : `Fetching previews… ${done} of ${todo.length}`);
      };
      const queue = [...todo];
      const worker = async () => { while (queue.length) await step(queue.shift()); };
      await Promise.all([worker(), worker(), worker()]);
      todo = failed;
    }
  } finally {
    previewJob = false;
  }
  await loadBookmarks();
  const msg = `Done: new thumbnails for ${found} of ${total} crumb${total === 1 ? '' : 's'}.`
    + (todo.length ? ` ${todo.length} still ${todo.length === 1 ? 'has' : 'have'} none (the site has no picture or didn't answer).` : '');
  status(msg);
  return { done: total, found, failed: todo.length, msg };
}

$('#io-fetch').addEventListener('click', async () => {
  $('#io-fetch').disabled = true;
  const r = await refreshPreviews(S.list, { onlyMissing: true, status: (s) => { $('#io-fetch-status').textContent = s; } });
  $('#io-fetch').disabled = !S.list.some((b) => !b.thumb);
  if (r && !$('#io-dlg').open) toast(r.msg);
});

// Keep a text copy of new crumbs, or not. Full pages and screenshots come
// from the browser extension.
// Save text of every older crumb that has none, then show how far it got.
let copyPoll = 0;
async function showCopyStatus() {
  clearTimeout(copyPoll);
  const el = $('#copy-all-status');
  try {
    const st = await api('GET', '/api/copies/status');
    $('#copy-all-row').hidden = !st.on;
    el.textContent = st.on ? `${st.copied} of ${st.total} crumbs have saved text` + (st.waiting ? ` · ${st.waiting} still waiting` : '') : '';
    if (st.waiting && $('#settings').open) copyPoll = setTimeout(showCopyStatus, 3000);
  } catch { el.textContent = ''; }
}
$('#copy-all').addEventListener('click', async () => {
  try {
    const r = await api('POST', '/api/copies/all');
    toast(r.queued ? `Saving the text of ${r.queued} crumb${r.queued === 1 ? '' : 's'} in the background` : r.waiting ? 'Already on it: the rest is still waiting' : 'Every crumb already has saved text');
    showCopyStatus();
  } catch (err) { toast(err.message); }
});
function renderCopyModes() {
  $('#copy-new-on').checked = ((S.copySettings || {}).new || 'text') !== 'none';
}
$('#copy-new-on').addEventListener('change', async (e) => {
  try { S.copySettings = await api('PUT', '/api/me/copies', { new: e.target.checked ? 'text' : 'none' }); }
  catch (err) { e.target.checked = !e.target.checked; toast(err.message); }
});

$('#refresh-all').addEventListener('click', async () => {
  const keep = S.list.filter((b) => b.thumbManual).length;
  const ok = await ask({
    title: 'Refresh all previews?',
    text: `Your browser fetches fresh thumbnails and icons for ${S.list.length} crumbs. `
      + (keep ? `${keep} thumbnail${keep === 1 ? '' : 's'} you set yourself stay as they are. ` : '')
      + 'This can take a while; you can keep using Crumbs meanwhile.',
    ok: 'Refresh',
  });
  if (!ok) return;
  $('#refresh-all').disabled = true;
  const r = await refreshPreviews(S.list, { keepManual: true, status: (s) => { $('#refresh-status').textContent = s; } });
  $('#refresh-all').disabled = false;
  if (r && !$('#settings').open) toast(r.msg);
});

// ---- broken link check (runs on the Pi, only when asked) ----

let linkPoll = null;

function showLinkStatus(j) {
  const el = $('#check-status');
  if (j.running) {
    el.textContent = `Checking links… ${j.done} of ${j.total}` + (j.broken ? ` · ${j.broken} broken so far` : '');
  } else if (j.finished) {
    el.replaceChildren(`Checked ${j.total} link${j.total === 1 ? '' : 's'}: ${j.broken ? `${j.broken} broken.` : 'all working.'} `);
    if (j.broken) el.append(h('button', { type: 'button', class: 'linkish', text: 'Show them', onclick: () => { $('#settings').close(); selectView('broken'); } }));
  }
  $('#check-links').disabled = !!j.running;
}

async function watchLinkCheck() {
  clearTimeout(linkPoll);
  let j;
  try { j = await api('GET', '/api/linkcheck'); } catch { return; }
  showLinkStatus(j);
  if (j.running) { linkPoll = setTimeout(watchLinkCheck, 1500); return; }
  await loadBookmarks();
  if (j.finished && !$('#settings').open) {
    toast(j.broken ? `Link check done: ${j.broken} broken` : 'Link check done: all links work',
      j.broken ? { label: 'Show', fn: () => selectView('broken') } : null);
  }
}

$('#check-links').addEventListener('click', async () => {
  try {
    showLinkStatus(await api('POST', '/api/linkcheck'));
    linkPoll = setTimeout(watchLinkCheck, 800);
  } catch (err) { toast(err.message); }
});

// ---- exporters ----

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

function exportTree(data) {
  const fmap = new Map(data.folders.map((f) => [f.id, f]));
  const kids = new Map();
  for (const f of data.folders) {
    const p = f.parentId && fmap.has(f.parentId) ? f.parentId : 0;
    if (!kids.has(p)) kids.set(p, []);
    kids.get(p).push(f);
  }
  const marks = new Map();
  for (const b of data.bookmarks) {
    const k = b.folderId && fmap.has(b.folderId) ? b.folderId : 0;
    if (!marks.has(k)) marks.set(k, []);
    marks.get(k).push(b);
  }
  const path = (id) => {
    const out = [];
    for (let cur = id, g = 0; cur && fmap.has(cur) && g < 100; cur = fmap.get(cur).parentId, g++) out.unshift(fmap.get(cur).name);
    return out;
  };
  return { kids: (id) => kids.get(id) || [], marks: (id) => marks.get(id) || [], path };
}

const csvCell = (v) => (/[",\n\r]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : String(v));
const iso = (t) => (t ? new Date(t * 1000).toISOString() : '');

const EXPORTERS = {
  html(data) {
    const t = exportTree(data);
    const lines = [
      '<!DOCTYPE NETSCAPE-Bookmark-file-1>',
      '<!-- This is an automatically generated file. It will be read and overwritten. DO NOT EDIT! -->',
      '<META HTTP-EQUIV="Content-Type" CONTENT="text/html; charset=UTF-8">',
      '<TITLE>Bookmarks</TITLE>',
      '<H1>Bookmarks</H1>',
      '<DL><p>',
    ];
    const walk = (id, pad) => {
      for (const f of t.kids(id)) {
        lines.push(`${pad}<DT><H3 ADD_DATE="${f.created || ''}">${esc(f.name)}</H3>`, `${pad}<DL><p>`);
        walk(f.id, pad + '    ');
        lines.push(`${pad}</DL><p>`);
      }
      for (const b of t.marks(id)) {
        lines.push(`${pad}<DT><A HREF="${esc(b.url)}" ADD_DATE="${b.created || ''}" LAST_MODIFIED="${b.updated || ''}"${(b.tags || []).length ? ` TAGS="${esc(b.tags.join(','))}"` : ''}${b.pinned ? ' DATA-IMPORTANT="true"' : ''}>${esc(b.name)}</A>`);
        if (b.description) lines.push(`${pad}<DD>${esc(b.description)}`);
      }
    };
    walk(0, '    ');
    lines.push('</DL><p>');
    return { text: lines.join('\n') + '\n', ext: 'html', mime: 'text/html' };
  },
  json(data) {
    return { text: JSON.stringify(data, null, 2), ext: 'json', mime: 'application/json' };
  },
  csv(data) {
    const t = exportTree(data);
    const rows = [['name', 'url', 'description', 'folder', 'tags', 'created', 'updated', 'favorite']];
    for (const b of data.bookmarks) rows.push([b.name, b.url, b.description, joinPath(t.path(b.folderId)), (b.tags || []).join(', '), iso(b.created), iso(b.updated), b.pinned ? 'true' : 'false']);
    return { text: rows.map((r) => r.map(csvCell).join(',')).join('\r\n') + '\r\n', ext: 'csv', mime: 'text/csv' };
  },
  md(data) {
    const t = exportTree(data);
    const lines = ['# Crumbs', ''];
    const link = (b) => `- [${b.name.replace(/([\[\]])/g, '\\$1')}](${b.url.replace(/\)/g, '%29')})${b.description ? ' — ' + b.description.replace(/\s+/g, ' ') : ''}`;
    const top = t.marks(0);
    if (top.length) lines.push('## Uncategorized', '', ...top.map(link), '');
    const walk = (id, depth) => {
      for (const f of t.kids(id)) {
        lines.push(`${'#'.repeat(Math.min(depth, 6))} ${f.name}`, '');
        const ms = t.marks(f.id);
        if (ms.length) lines.push(...ms.map(link), '');
        walk(f.id, depth + 1);
      }
    };
    walk(0, 2);
    return { text: lines.join('\n'), ext: 'md', mime: 'text/markdown' };
  },
  txt(data) {
    return { text: data.bookmarks.map((b) => b.url).join('\n') + '\n', ext: 'txt', mime: 'text/plain' };
  },
};

// ---- importers: everything becomes { name, url, description, path, created } ----

function toSeconds(v) {
  if (v == null || v === '') return 0;
  const n = Number(v);
  if (Number.isFinite(n) && n > 0) {
    if (n > 1e16) return Math.floor(n / 1e6) - 11644473600; // Chrome: µs since 1601
    if (n > 1e14) return Math.floor(n / 1e6);             // Firefox: µs since 1970
    if (n > 1e11) return Math.floor(n / 1e3);             // ms
    return Math.floor(n);                                  // s
  }
  const d = Date.parse(v);
  return Number.isFinite(d) ? Math.floor(d / 1000) : 0;
}

// The folder column of our own .csv: "Work / Projects". A " / " in a name gets a \ in front.
const joinPath = (path) => path.map((n) => n.replace(/ \/ /g, ' \\/ ')).join(' / ');
const splitOwnPath = (s) => (s || '').split(' / ').map((x) => x.replace(/ \\\/ /g, ' / ').trim()).filter(Boolean);
const splitPath = (s) => (s ? String(s).split(String(s).includes(' / ') ? ' / ' : /\s*[\/>]\s*/).map((x) => x.trim()).filter(Boolean) : []);

function parseImport(text, filename = '') {
  const ext = (filename.split('.').pop() || '').toLowerCase();
  const head = text.slice(0, 2000);
  if (ext === 'json' || /^\s*[\[{]/.test(head)) return importJSON(JSON.parse(text));
  if (ext === 'html' || ext === 'htm' || /<!DOCTYPE NETSCAPE|<dl[\s>]|<a\s+href/i.test(head)) return importHTML(text);
  if (ext === 'csv') return importCSV(text);
  if (ext === 'md' || ext === 'markdown' || /\]\(https?:\/\//.test(head)) return importMarkdown(text);
  return importText(text);
}

// Tags come as an array, "a,b", "a, b", "a|b" (Pocket) or "a;b".
function splitTagList(v) {
  if (!v) return [];
  const list = Array.isArray(v) ? v : String(v).split(/[,|;]/);
  return list.map((t) => String(t).trim().replace(/^#/, '')).filter(Boolean);
}

function importHTML(text) {
  const doc = new DOMParser().parseFromString(text, 'text/html');
  const items = [];
  const walk = (dl, path) => {
    for (const dt of dl.children) {
      if (dt.tagName !== 'DT') continue;
      const h3 = dt.querySelector(':scope > h3');
      const a = dt.querySelector(':scope > a');
      if (h3) {
        const next = dt.nextElementSibling;
        const sub = dt.querySelector(':scope > dl') || (next && next.tagName === 'DL' ? next : null);
        if (sub) walk(sub, [...path, h3.textContent.trim()]);
      } else if (a && a.getAttribute('href')) {
        const next = dt.nextElementSibling;
        const dd = next && next.tagName === 'DD' ? next : dt.querySelector(':scope > dd');
        items.push({
          name: a.textContent.trim(), url: a.getAttribute('href'),
          description: dd ? dd.textContent.trim() : '', path, created: toSeconds(a.getAttribute('add_date')),
          tags: splitTagList(a.getAttribute('tags')), pinned: a.getAttribute('data-important') === 'true',
        });
      }
    }
  };
  const root = doc.querySelector('dl');
  if (root) walk(root, []);
  if (!items.length) {
    for (const a of doc.querySelectorAll('a[href]')) items.push({ name: a.textContent.trim(), url: a.getAttribute('href'), description: '', path: [], created: 0 });
  }
  // Links that aren't http(s) are kept: the server skips them and the user can review them.
  return items.filter((i) => i.url);
}

function importJSON(data) {
  const items = [];
  // Crumbs backup
  if (data && Array.isArray(data.bookmarks)) {
    const t = exportTree({ folders: data.folders || [], bookmarks: [] });
    for (const b of data.bookmarks) {
      items.push({ name: b.name || b.title || '', url: b.url || '', description: b.description || '', path: t.path(b.folderId), created: toSeconds(b.created), tags: splitTagList(b.tags),
        updated: toSeconds(b.updated), pinned: !!b.pinned, copy: b.copy?.text ? b.copy : undefined });
    }
    items.extra = {
      folders: (data.folders || []).map((f) => ({ path: t.path(f.id), color: f.color || '', icon: f.icon || '' })),
      savedTags: Array.isArray(data.tags) ? data.tags : [], tagColors: data.tagColors || {}, smart: Array.isArray(data.smart) ? data.smart : [],
    };
    return items;
  }
  // Chrome / Edge "Bookmarks" file, Firefox .json backup, or any tree with children
  const walk = (node, path) => {
    if (!node || typeof node !== 'object') return;
    if (Array.isArray(node)) { node.forEach((n) => walk(n, path)); return; }
    const url = node.url || node.uri || node.href || node.link;
    if (typeof url === 'string' && url.trim()) {
      const folder = node.folder || node.path || node.collection || node.category;
      items.push({
        name: node.name || node.title || '', url,
        description: node.description || node.note || node.excerpt || '',
        tags: splitTagList(node.tags),
        path: folder ? (Array.isArray(folder) ? folder : splitPath(folder)) : path,
        created: toSeconds(node.created || node.date_added || node.dateAdded || node.created_at || node.time_added),
      });
      return;
    }
    const kids = node.children || (node.roots && Object.values(node.roots));
    if (kids) {
      const name = node.name || node.title;
      walk(kids, name && !node.roots ? [...path, name] : path);
    }
  };
  walk(data, []);
  return items;
}

function parseCSV(text) {
  const rows = [];
  let row = [], cell = '', quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') { cell += '"'; i++; }
      else if (c === '"') quoted = false;
      else cell += c;
    } else if (c === '"') quoted = true;
    else if (c === ',' || c === ';' && !text.slice(0, 500).includes(',')) { row.push(cell); cell = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      row.push(cell); rows.push(row); row = []; cell = '';
    } else cell += c;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  return rows.filter((r) => r.some((x) => x.trim()));
}

function importCSV(text) {
  const rows = parseCSV(text.replace(/^﻿/, ''));
  if (!rows.length) return [];
  const header = rows[0].map((x) => x.trim().toLowerCase());
  const col = (...names) => header.findIndex((x) => names.includes(x));
  const iu = col('url', 'link', 'href', 'uri', 'address');
  const items = [];
  if (iu >= 0) {
    const iname = col('name', 'title'), idesc = col('description', 'note', 'notes', 'excerpt', 'comment');
    const ifold = col('folder', 'path', 'collection', 'category'), icreated = col('created', 'created_at', 'time_added', 'date_added', 'added', 'date');
    const itags = col('tags', 'tag', 'labels', 'keywords'), ifav = col('favorite');
    const path = header.join().startsWith('name,url,description,folder,tags,created,updated') ? splitOwnPath : splitPath;
    for (const r of rows.slice(1)) {
      items.push({
        name: iname >= 0 ? r[iname] || '' : '', url: (r[iu] || '').trim(),
        description: idesc >= 0 ? r[idesc] || '' : '', path: ifold >= 0 ? path(r[ifold]) : [],
        tags: itags >= 0 ? splitTagList(r[itags]) : [], pinned: ifav >= 0 && /^true$/i.test((r[ifav] || '').trim()),
        created: icreated >= 0 ? toSeconds(r[icreated]) : 0,
      });
    }
  } else {
    for (const r of rows) {
      const url = r.find((x) => /^https?:\/\//i.test(x.trim()));
      if (url) items.push({ name: r.find((x) => x.trim() && x !== url) || '', url: url.trim(), description: '', path: [], created: 0 });
    }
  }
  // Links that aren't http(s) are kept: the server skips them and the user can review them.
  return items.filter((i) => i.url);
}

function importMarkdown(text) {
  const items = [];
  let path = [];
  for (const line of text.split(/\r?\n/)) {
    const hd = /^(#{1,6})\s+(.+?)\s*#*\s*$/.exec(line);
    if (hd) {
      const level = hd[1].length;
      if (level === 1) { path = []; continue; } // the document title
      path = path.slice(0, level - 2);
      path[level - 2] = hd[2].trim();
      if (/^uncategori[sz]ed$/i.test(hd[2].trim()) && level === 2) path = [];
      continue;
    }
    const re = /\[((?:\\.|[^\]])*)\]\((https?:\/\/[^)\s]+)\)/g;
    let m, any = false;
    while ((m = re.exec(line))) {
      any = true;
      const rest = line.slice(m.index + m[0].length);
      const desc = /^\s*[—–-]\s*(.+)$/.exec(rest);
      items.push({ name: m[1].replace(/\\(.)/g, '$1'), url: m[2], description: desc ? desc[1].trim() : '', path: path.filter(Boolean), created: 0 });
    }
    if (!any) {
      const u = /(https?:\/\/[^\s<>()]+)/.exec(line);
      if (u) items.push({ name: '', url: u[1], description: '', path: path.filter(Boolean), created: 0 });
    }
  }
  return items;
}

function importText(text) {
  const items = [];
  for (const line of text.split(/\r?\n/)) {
    const m = /(https?:\/\/[^\s<>"']+)/.exec(line);
    if (!m) continue;
    const name = line.replace(m[1], '').replace(/^[\s\-*•|:,]+|[\s\-*•|:,]+$/g, '');
    items.push({ name, url: m[1], description: '', path: [], created: 0 });
  }
  return items;
}

// ---------- settings (this browser) ----------

// Settings tabs: the white marker slides to the tab that's open.
let setTab = 'appearance';
function showSetTab(name, instant = false) {
  setTab = name;
  for (const b of document.querySelectorAll('.set-tabs [data-tab]')) {
    const on = b.dataset.tab === name;
    b.classList.toggle('on', on);
    b.setAttribute('aria-selected', String(on));
  }
  for (const p of document.querySelectorAll('.set-pane')) p.hidden = p.dataset.pane !== name;
  $('.set-panes').scrollTop = 0;
  const tab = document.querySelector(`.set-tabs [data-tab="${name}"]`);
  const m = $('.set-marker');
  if (!tab || !m) return;
  m.classList.toggle('instant', instant);
  m.style.setProperty('--y', tab.offsetTop + 'px');
  m.style.setProperty('--x', tab.offsetLeft + 'px');
  m.style.setProperty('--h', tab.offsetHeight + 'px');
  m.style.setProperty('--w', tab.offsetWidth + 'px');
}
for (const b of document.querySelectorAll('.set-tabs [data-tab]')) b.addEventListener('click', () => showSetTab(b.dataset.tab));
addEventListener('resize', () => { if ($('#settings').open) showSetTab(setTab, true); });

function openSettings(tab) {
  if (typeof tab !== 'string') tab = '';
  closeLookEditor();
  renderSettings();
  renderShortcuts();
  const own = S.list.filter((b) => b.thumbManual).length;
  if (!previewJob) $('#refresh-status').textContent = own ? `${own} thumbnail${own === 1 ? '' : 's'} you set yourself will be kept.` : '';
  api('GET', '/api/linkcheck').then(showLinkStatus).catch(() => {});
  $('#settings').showModal();
  showSetTab(tab || setTab, true);
}

const SEGMENTS = [['#set-theme', 'theme'], ['#set-layout', 'layout'], ['#set-skin', 'skin'], ['#set-bg', 'bg'], ['#set-start', 'startAt']];

// ---- Trash, automatic link check and signing out: saved to the account ----
const OPTIONS = { '#set-trash': 'trashDays', '#set-linkauto': 'linkCheck', '#set-signout': 'signOut' };
function renderOptions() {
  const o = S.options;
  for (const [id, key] of Object.entries(OPTIONS)) {
    const sel = $(id);
    sel.disabled = !o || S.guest;
    if (!o) continue;
    const v = String(o[key]);
    if (![...sel.options].some((x) => x.value === v)) sel.append(h('option', { value: v, text: `${v} days` })); // set over the API
    sel.value = v;
  }
  $('#linkauto-note').textContent = !o?.linkCheck ? '' : o.linkNext * 1000 > Date.now()
    ? `Next check: ${new Date(o.linkNext * 1000).toLocaleDateString()}` : 'The next check starts by itself in a few minutes.';
}
for (const [id, key] of Object.entries(OPTIONS)) {
  $(id).addEventListener('change', async (e) => {
    const v = key === 'linkCheck' ? e.target.value : Number(e.target.value);
    const old = key === 'trashDays' && v ? S.trash.filter((b) => b.deleted < Date.now() / 1000 - v * 86400).length : 0;
    if (old && !(await ask({ title: `Empty the Trash after ${v} day${v === 1 ? '' : 's'}?`,
      text: `${old} crumb${old === 1 ? ' has' : 's have'} been in it for longer and will be deleted for good within the hour.`, ok: 'Change' }))) { renderOptions(); return; }
    try {
      S.options = await api('PUT', '/api/me/options', { [key]: v });
      S.trashDays = S.options.trashDays;
      if (S.view === 'trash') filterGrid();
      toast('Saved');
    } catch (err) { toast(err.message); }
    renderOptions();
  });
}

// Signs the page out on screen too when it wasn't used for that long. Using it
// (also just scrolling) keeps you signed in, here and on the server.
let lastUsed = Date.now(), lastAsked = Date.now();
for (const t of ['pointerdown', 'keydown', 'wheel', 'touchmove']) addEventListener(t, () => { lastUsed = Date.now(); }, { passive: true, capture: true });
async function watchSignOut() {
  if (!S.me || S.guest || !S.options || $('#app').hidden) return;
  const limit = S.options.signOut * 1000, now = Date.now();
  const used = lastUsed > lastAsked && now - lastAsked > Math.min(limit / 10, 36e5);
  if (!used && now - Math.max(lastUsed, lastAsked) < limit + 5000) return;
  lastAsked = now;
  try { if (!(await api('GET', '/api/state')).user) boot(); } catch { /* not reachable: try again later */ }
}
setInterval(watchSignOut, 60000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) watchSignOut(); });

function renderSettings() {
  drawPhonePick();
  renderOptions();
  renderCopyModes();
  showCopyStatus();
  renderStylePicker();
  for (const [id, key] of SEGMENTS) {
    for (const b of $(id).querySelectorAll('button[data-v]')) {
      b.classList.toggle('on', b.dataset.v === prefs[key]);
      b.setAttribute('aria-pressed', String(b.dataset.v === prefs[key]));
    }
  }
  $('#set-panels').replaceChildren(...looksHere().map((k) => h('button', {
    type: 'button', class: k === panelLook() ? 'on' : null, 'aria-pressed': String(k === panelLook()), 'data-v': k, text: PANEL_LOOKS[k],
    onclick: () => { setPanelLook(k); renderSettings(); $(`#set-panels [data-v="${k}"]`).focus(); },
  })));
  $('#bg-image-opts').hidden = prefs.bg !== 'image';
  $('#bg-bw').checked = !!prefs.bgBW;
  $('#bg-color').value = prefs.bgColor || '#ffffff';
  $('#bg-color-reset').hidden = !prefs.bgColor;
  $('#bg-strength').value = String(prefs.bgStrength);
  $('#set-newtab').checked = prefs.newTab;
  $('#set-motion').checked = !!prefs.reduceMotion;
  $('#set-peek').checked = !!prefs.peek;
  $('#peek-range').hidden = !prefs.peek;
  $('#set-peek-delay').value = String(prefs.peekDelay || 1500);
  $('#peek-delay-val').textContent = `${(prefs.peekDelay || 1500) / 1000} s`;
  $('#set-scale').value = String(prefs.scale);
  $('#set-palette').value = prefs.palette || 'mono';
  $('#set-ftint').checked = prefs.folderTint !== false;
  renderAccent();
  $('#scale-val').textContent = Math.round((prefs.scale / 250) * 100) + '%';
  renderDup();
}

// ---- card scale: a slider in Settings, or Ctrl + scroll over the crumbs ----

// ---- the View menu in the header: layout, card size, visible fields ----
function renderViewMenu() {
  const menu = document.getElementById('view-menu');
  if (!menu) return;
  for (const b of menu.querySelectorAll('#set-layout button[data-v]')) {
    if (b.dataset.v === 'grid') b.textContent = STYLES[prefs.skin].own || 'Grid';
    b.classList.toggle('on', b.dataset.v === prefs.layout);
    b.setAttribute('aria-pressed', String(b.dataset.v === prefs.layout));
  }
  $('#set-scale').value = String(prefs.scale);
  $('#scale-val').textContent = Math.round((prefs.scale / 250) * 100) + '%';
  $('#view-fields').replaceChildren(...FIELDS.map(([k, label]) => h('button', {
    type: 'button', role: 'menuitemcheckbox', class: 'field' + (prefs.fields[k] ? ' on' : ''),
    'aria-checked': String(!!prefs.fields[k]),
    onclick: () => { prefs.fields[k] = !prefs.fields[k]; savePrefs(); applyPrefs(); },
  }, icon('check'), label)));
}

function setScale(px) {
  px = Math.min(SCALE_MAX, Math.max(SCALE_MIN, Math.round(px / 10) * 10));
  if (px === prefs.scale) return;
  prefs.scale = px;
  // Light up Small / Medium / Large only when the scale sits exactly on one.
  prefs.size = Object.keys(SIZE_PRESETS).find((k) => SIZE_PRESETS[k] === px) || 'custom';
  savePrefs();
  applyPrefs();
  if ($('#settings').open) renderSettings();
}

$('#set-scale').addEventListener('input', (e) => setScale(Number(e.target.value)));
$('#theme-btn').addEventListener('click', (e) => {
  closeLookEditor();
  const t = THEME_ORDER.includes(prefs.theme) ? prefs.theme : 'system';
  prefs.theme = THEME_ORDER[(THEME_ORDER.indexOf(t) + 1) % 3];
  savePrefs();
  const btn = e.currentTarget;
  const root = document.documentElement;
  const spin = () => { btn.classList.remove('spin'); void btn.offsetWidth; btn.classList.add('spin'); };
  const swap = () => { applyPrefs(); if ($('#settings').open) renderSettings(); };
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!document.startViewTransition || calm) {
    // No circle: one quick color fade.
    root.classList.add('theme-fade');
    swap(); spin();
    setTimeout(() => root.classList.remove('theme-fade'), 300);
    return;
  }
  // The circle shows the finished new look. Every other transition is frozen
  // while it grows, so the browser only moves one picture.
  const r = btn.getBoundingClientRect();
  const x = r.left + r.width / 2, y = r.top + r.height / 2;
  const end = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
  root.classList.add('theme-switching');
  const vt = document.startViewTransition(swap);
  vt.ready.then(() => {
    root.animate(
      { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${end}px at ${x}px ${y}px)`] },
      { duration: 650, easing: 'cubic-bezier(.22, .9, .25, 1)', pseudoElement: '::view-transition-new(root)' });
  }).catch(() => {});
  vt.finished.finally(() => { root.classList.remove('theme-switching'); spin(); });
});
DARK_MQ.addEventListener('change', () => { if (prefs.theme === 'system') applyPrefs(); });
$('#set-palette').addEventListener('change', (e) => { dropLook(); prefs.palette = e.target.value; savePrefs(); applyPrefs(); renderSettings(); });

// ---- accent color: buttons, selection, toggles, focus rings ----
// Black or white text, whichever reads better on the accent.
function textOn(hex) {
  const n = parseInt(hex.slice(1), 16), r = n >> 16, g = (n >> 8) & 255, b = n & 255;
  return (0.299 * r + 0.587 * g + 0.114 * b) > 160 ? '#000' : '#fff';
}
function setAccent(c) {
  dropLook('accent');
  prefs.accent = c; prefs.accentFg = c ? textOn(c) : '';
  savePrefs(); applyPrefs(); renderAccent();
}
function renderAccent() {
  $('#set-accent').replaceChildren(...colorRow(prefs.accent, setAccent, 'Theme default'));
}
$('#set-ftint').addEventListener('change', (e) => { prefs.folderTint = e.target.checked; savePrefs(); applyPrefs(); });
$('#main').addEventListener('wheel', (e) => {
  if (!e.ctrlKey) return; // plain scrolling stays scrolling
  e.preventDefault();     // instead of zooming the whole page
  setScale(prefs.scale + (e.deltaY < 0 ? 10 : -10));
}, { passive: false });

for (const [id, key] of SEGMENTS) {
  $(id).addEventListener('click', (e) => {
    const b = e.target.closest('button[data-v]');
    if (!b) return;
    if (key === 'bg' && b.dataset.v === 'image' && !readBgImage()) { $('#bg-file').click(); return; }
    if (key === 'size') prefs.scale = SIZE_PRESETS[b.dataset.v];
    if (key === 'skin' && b.dataset.v !== prefs.skin) {
      // Most styles come with their own colors; the ones from before return with Classic and Studio.
      const own = Object.values(SKINS).filter(Boolean), next = SKINS[b.dataset.v];
      if (!own.includes(prefs.palette)) prefs.paletteBefore = prefs.palette;
      if (next) prefs.palette = next;
      else if (own.includes(prefs.palette)) prefs.palette = prefs.paletteBefore || 'midnight';
      // A style with its own way to lay out the crumbs starts with it; the layout from before returns afterwards.
      const lays = !!STYLES[b.dataset.v].own;
      if (lays && !prefs.layoutBefore) { prefs.layoutBefore = prefs.layout; prefs.layout = 'grid'; }
      else if (lays) prefs.layout = 'grid';
      else if (prefs.layoutBefore) { prefs.layout = prefs.layoutBefore; delete prefs.layoutBefore; }
      // With the menu in the header the side menu starts closed (the menu button still opens it).
      if (wide() && topNav(b.dataset.v) !== topNav(prefs.skin)) setSidebar(!topNav(b.dataset.v));
      S.view = S.view === 'fav' && !STYLES[b.dataset.v].home ? null : S.view;
    }
    prefs[key] = b.dataset.v;
    savePrefs();
    applyPrefs();
    if (key === 'skin') { layoutHeader(); renderTree(); filterGrid(); }
    renderSettings();
  });
}

$('#bg-file').addEventListener('change', async (e) => {
  const file = e.target.files[0];
  e.target.value = '';
  if (!file) return;
  try {
    // Shrink the photo so it fits in browser storage.
    const { img, done } = await loadImage(file);
    let url;
    try {
      const scale = Math.min(1, 1920 / Math.max(img.naturalWidth, img.naturalHeight));
      const c = document.createElement('canvas');
      c.width = Math.round(img.naturalWidth * scale);
      c.height = Math.round(img.naturalHeight * scale);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      url = c.toDataURL('image/jpeg', 0.78);
    } finally { done(); }
    try { localStorage.setItem('crumbs.bgimg', url); }
    catch { toast('That photo is too big to keep in this browser. Try a smaller one.'); return; }
    prefs.bg = 'image';
    savePrefs();
    applyPrefs();
    renderSettings();
  } catch {
    toast('That file is not an image Crumbs can read.');
  }
});
// Dragging in the color picker only repaints (once per frame); the choice is
// saved when the picker closes. Saving on every move made it laggy.
let bgColorFrame = 0;
$('#bg-color').addEventListener('input', (e) => {
  const v = e.target.value;
  cancelAnimationFrame(bgColorFrame);
  bgColorFrame = requestAnimationFrame(() => {
    const root = document.documentElement;
    root.style.setProperty('--plain-bg', v);
    root.setAttribute('data-bgcolor', '');
    if (root.dataset.bg !== 'plain') root.dataset.bg = 'plain';
  });
});
$('#bg-color').addEventListener('change', (e) => {
  dropLook('bg');
  prefs.bgColor = e.target.value; prefs.bg = 'plain';
  savePrefs(); applyPrefs(); renderSettings();
});
$('#bg-color-reset').addEventListener('click', () => { prefs.bgColor = ''; savePrefs(); applyPrefs(); renderSettings(); });
$('#bg-bw').addEventListener('change', (e) => { prefs.bgBW = e.target.checked; savePrefs(); applyPrefs(); });
$('#bg-strength').addEventListener('input', (e) => { prefs.bgStrength = Number(e.target.value); savePrefs(); applyPrefs(); });

$('#set-peek').addEventListener('change', (e) => { prefs.peek = e.target.checked; savePrefs(); renderSettings(); });
$('#set-peek-delay').addEventListener('input', (e) => { prefs.peekDelay = Number(e.target.value); savePrefs(); renderSettings(); });

// ---- hover preview: rest the mouse on a crumb to see it big, and play videos ----
let peekCardTimer = 0;
function youTubeId(url) {
  try {
    const u = new URL(url);
    const host = u.hostname.replace(/^(www|m|music)\./, '');
    const ok = (id) => (/^[\w-]{11}$/.test(id || '') ? id : '');
    if (host === 'youtu.be') return ok(u.pathname.slice(1, 12));
    if (host === 'youtube.com' || host === 'youtube-nocookie.com') {
      if (u.searchParams.get('v')) return ok(u.searchParams.get('v').slice(0, 11));
      const m = u.pathname.match(/^\/(shorts|embed|live)\/([\w-]{11})/);
      if (m) return m[2];
    }
  } catch { /* not a link */ }
  return '';
}
function canPeek() {
  return prefs.peek && !document.querySelector('dialog[open]') && !document.querySelector('.dd.open')
    && !document.body.classList.contains('dragging-crumbs') && !lasso.on && !S.sel.size;
}
$('#grid').addEventListener('mouseover', (e) => {
  const el = e.target.closest('.card');
  if (!el || el.contains(e.relatedTarget)) return;
  clearTimeout(peekCardTimer);
  if (!prefs.peek) return;
  peekCardTimer = setTimeout(() => {
    const b = [...S.list, ...S.trash].find((x) => x.id === Number(el.dataset.id));
    if (b && canPeek() && el.matches(':hover')) openPeek(b, el);
  }, prefs.peekDelay || 1500);
});
$('#grid').addEventListener('mouseout', (e) => {
  const el = e.target.closest('.card');
  if (el && !el.contains(e.relatedTarget)) clearTimeout(peekCardTimer);
});
['mousedown', 'wheel', 'keydown'].forEach((t) => addEventListener(t, () => clearTimeout(peekCardTimer), { passive: true }));

let peekB = null;
function openPeek(b, fromEl) {
  peekB = b;
  const yt = youTubeId(b.url);
  const media = $('#peek-media');
  if (yt) {
    media.replaceChildren(h('iframe', {
      src: `https://www.youtube-nocookie.com/embed/${yt}?rel=0`, title: b.name,
      allow: 'accelerometer; autoplay; encrypted-media; gyroscope; picture-in-picture; fullscreen', allowfullscreen: true,
      referrerpolicy: 'strict-origin-when-cross-origin',
    }));
  } else if (b.thumb) {
    media.replaceChildren(h('img', { src: b.thumb, alt: '' }));
  } else {
    const s = searchOf(b.url);
    media.replaceChildren(s ? searchThumb(s, b.icon) : h('div', { class: 'thumb-empty' },
      b.icon ? h('img', { src: b.icon, alt: '' }) : h('span', { text: firstLetter(b.name || hostOf(b.url)) })));
  }
  media.classList.toggle('video', !!yt);
  $('#peek-fav').hidden = !b.icon;
  if (b.icon) $('#peek-fav').src = b.icon;
  $('#peek-name').textContent = b.name || hostOf(b.url);
  $('#peek-url').textContent = b.url;
  $('#peek-url').href = b.url;
  $('#peek-open').href = b.url;
  const folder = b.folderId && S.fmap.get(b.folderId);
  $('#peek-meta').replaceChildren(...[
    folder ? h('span', { class: 'tag', title: folderPath(folder.id) }, folderIcon(folder, 'tag-ico'), folderPath(folder.id)) : null,
    ...(b.tags || []).map((t) => {
      const c = (S.tagColors || {})[t];
      const el = h('span', { class: 'hash' + (c ? ' colored' : ''), text: '#' + t });
      if (c) el.style.setProperty('--tc', c);
      return el;
    }),
  ].filter(Boolean));
  $('#peek-desc').textContent = b.description || '';
  $('#peek-desc').hidden = !b.description;
  $('#peek-dates').textContent = [b.created ? 'Created ' + shortDate(b.created) : '', b.updated ? 'Updated ' + shortDate(b.updated) : ''].filter(Boolean).join(' · ');
  $('#peek-edit').hidden = !!b.deleted;
  // Grow out of the card it came from.
  const dlg = $('#peek-dlg');
  if (fromEl) {
    const r = fromEl.getBoundingClientRect();
    dlg.style.setProperty('--from-x', (r.left + r.width / 2 - innerWidth / 2) + 'px');
    dlg.style.setProperty('--from-y', (r.top + r.height / 2 - innerHeight / 2) + 'px');
  }
  dlg.showModal();
  $('#peek-open').focus({ preventScroll: true });
}
$('#peek-dlg').addEventListener('close', () => $('#peek-media').replaceChildren()); // stops the video
$('#peek-edit').addEventListener('click', () => { const b = peekB; $('#peek-dlg').close(); openEditor(b); });
$('#peek-open').addEventListener('click', () => $('#peek-dlg').close());

$('#set-motion').addEventListener('change', (e) => { prefs.reduceMotion = e.target.checked; savePrefs(); applyPrefs(); });
$('#set-newtab').addEventListener('change', (e) => {
  prefs.newTab = e.target.checked;
  savePrefs();
  buildCards();
  renderTree();
});

// ---- reset ----

$('#reset-settings').addEventListener('click', async () => {
  const ok = await ask({
    title: 'Reset all settings?',
    text: 'Theme, the styles you customized, Home and the header, card size, layout, background (and its photo), sort order, start page, hover preview, sidebar and folder open/closed state go back to the defaults, and the duplicate rule is turned off. Your bookmarks, folders and account stay as they are, and so do the Trash, link check and sign-out times.',
    ok: 'Reset settings',
  });
  if (!ok) return;
  try { ['crumbs.prefs', 'crumbs.tree', 'crumbs.bgimg'].forEach((k) => localStorage.removeItem(k)); } catch { /* storage blocked */ }
  for (const k of Object.keys(prefs)) delete prefs[k]; // also Home, the header, panels: everything that was changed
  Object.assign(prefs, prefDefaults(), { sideW: 296, fields: Object.fromEntries(FIELDS.map(([k, , on]) => [k, on])) });
  savePrefs();
  treeState.open.clear();
  treeState.uncatClosed = false;
  applyPrefs();
  layoutHeader();
  try {
    if (dupMode()) {
      const u = await api('PUT', '/api/me', { dedupe: '' });
      if (S.guest) S.me.dedupe = u.dedupe; else refreshMe(u);
    }
  } catch (err) { toast(err.message); }
  renderSortMenu();
  buildCards();
  renderTree();
  renderSettings();
  setSidebar(false, false);
  toast('Settings reset');
});

$('#remove-all').addEventListener('click', async () => {
  const n = S.list.length + S.trash.length, f = S.folders.length, t = allTags().length;
  if (!n && !f) { toast('There is nothing to delete'); return; }
  const ok = await ask({
    title: 'Delete everything?',
    text: `${n} crumb${n === 1 ? '' : 's'} (Trash included), ${f} folder${f === 1 ? '' : 's'} and ${t} tag${t === 1 ? '' : 's'} will be deleted for good. This can't be undone. To be sure, type DELETE below.`,
    ok: 'Delete everything',
    input: { type: 'text', placeholder: 'DELETE' },
  });
  if (ok == null) return;
  if (ok.trim().toUpperCase() !== 'DELETE') { toast('Nothing deleted: type DELETE to confirm'); return; }
  try {
    const r = await api('POST', '/api/wipe');
    $('#settings').close();
    clearSelection();
    S.view = null;
    await loadBookmarks();
    toast(`Deleted ${r.bookmarks} crumb${r.bookmarks === 1 ? '' : 's'} and ${r.folders} folder${r.folders === 1 ? '' : 's'}`);
  } catch (err) { toast(err.message); }
});

// Clicking outside Profile, Admin or Settings (on the dimmed backdrop) closes
// it. Both the press and the release must be on the backdrop, so dragging a
// text selection out of the window doesn't close it by accident.
// The bookmark editor closes on an outside click too, but asks first when
// something was changed (typed, picked a folder or tag, a new picture…).
function editorSnapshot() {
  return JSON.stringify([F('url').value, F('name').value, F('description').value, F('folder').value, ed ? ed.tags : []]);
}
const discardOK = () => ask({ title: 'Discard your changes?', text: 'You changed this bookmark but did not save it.', ok: 'Discard' });
function editorChanged() {
  return !!ed && (editorSnapshot() !== ed.snapshot || ed.thumb !== undefined || tagEntry.value.trim() !== '');
}
{
  let downOnBackdrop = false;
  dlg.addEventListener('pointerdown', (e) => { downOnBackdrop = e.target === dlg; });
  dlg.addEventListener('click', async (e) => {
    const outside = downOnBackdrop && e.target === dlg;
    downOnBackdrop = false;
    if (!outside) return;
    if (editorChanged() && !(await discardOK())) return;
    dlg.close();
  });
}

for (const id of ['#profile', '#admin', '#settings', '#undo-dlg']) {
  const d = $(id);
  let downOnBackdrop = false;
  d.addEventListener('pointerdown', (e) => { downOnBackdrop = e.target === d; });
  d.addEventListener('click', (e) => {
    if (downOnBackdrop && e.target === d) d.close();
    downOnBackdrop = false;
  });
}

// ---- duplicates (saved to the account, not the browser) ----
// "" = off, "all" = a link only once anywhere, "folder" = only once per folder.

const dupMode = () => (S.me && S.me.dedupe) || '';
const pickedDupMode = () => (document.querySelector('input[name="dup-mode"]:checked') || {}).value || 'all';

function renderDup() {
  const mode = dupMode();
  $('#dup-on').checked = !!mode;
  $('#dup-modes').hidden = !mode;
  for (const r of document.querySelectorAll('input[name="dup-mode"]')) r.checked = r.value === (mode || 'all');
}

async function setDedupe(mode) {
  const u = await api('PUT', '/api/me', { dedupe: mode });
  if (S.guest) S.me.dedupe = u.dedupe; else refreshMe(u);
  renderDup();
  if (mode) await cleanDuplicates(mode, false);
  else toast('Duplicates are allowed again');
}

// Count duplicates first, then ask before moving the extra copies to the trash.
async function cleanDuplicates(mode, sayIfNone) {
  const { count } = await api('POST', '/api/dedupe?dry=1', { mode });
  if (!count) {
    toast(sayIfNone ? 'No duplicates found' : (mode === 'all' ? 'Duplicates are now blocked everywhere' : 'Duplicates are now blocked inside each folder'));
    return;
  }
  const ok = await ask({
    title: `Found ${count} duplicate${count === 1 ? '' : 's'}`,
    text: (mode === 'all'
      ? 'Keep one copy of each link and move the other copies to the Trash?'
      : 'Keep one copy of each link per folder and move the extra copies to the Trash?')
      + ' A favorite is kept first, then a copy with a thumbnail, then the oldest one.',
    ok: 'Move to Trash',
  });
  if (!ok) return;
  const r = await api('POST', '/api/dedupe', { mode });
  await loadBookmarks();
  toast(`Moved ${r.count} duplicate${r.count === 1 ? '' : 's'} to the Trash`, { label: 'Show', fn: () => selectView('trash') });
}

$('#dup-on').addEventListener('change', async (e) => {
  try { await setDedupe(e.target.checked ? pickedDupMode() : ''); }
  catch (err) { toast(err.message); renderDup(); }
});
for (const r of document.querySelectorAll('input[name="dup-mode"]')) {
  r.addEventListener('change', async () => {
    try { await setDedupe(r.value); }
    catch (err) { toast(err.message); renderDup(); }
  });
}
$('#dup-clean').addEventListener('click', async () => {
  try { await cleanDuplicates(dupMode() || pickedDupMode(), true); }
  catch (err) { toast(err.message); }
});

// ---------- admin ----------

let ownerName = '';
let adminUsers = [];

// ---- backups (once a day, in data/backups; the admin picks the time and how many stay) ----

function renderBackups(data) {
  $('#backup-note').textContent = `Once a day Crumbs saves the database, thumbnails and photos to data/backups on the server. The server's clock says ${data.now}.`;
  if (document.activeElement !== $('#backup-time')) $('#backup-time').value = data.time;
  if (document.activeElement !== $('#backup-keep')) $('#backup-keep').value = String(data.keep);
  $('#backup-list').replaceChildren(...(data.backups.length
    ? data.backups.map((b) => h('li', { class: 'user-row' },
        icon('box', 'backup-ico', FOLDER_ICONS),
        h('div', { class: 'who' },
          h('strong', { text: new Date(b.created * 1000).toLocaleString() }),
          h('div', { class: 'handle', text: `${b.name} · ${formatBytes(b.size)}` })),
        h('a', { class: 'btn small', href: `/api/backups/${encodeURIComponent(b.name)}`, download: b.name }, icon('download'), 'Download'),
        h('button', { type: 'button', class: 'icon-btn small', title: 'Delete this backup', 'aria-label': 'Delete this backup', onclick: () => deleteBackup(b) }, icon('trash'))))
    : [h('li', { class: 'user-row muted small', text: 'No backups yet. The first one is made at the time above, or press Back up now.' })]));
}

let backupTimer = 0;
function saveBackupSettings(now) {
  clearTimeout(backupTimer);
  const go = async () => {
    const time = $('#backup-time').value, keep = Number($('#backup-keep').value), have = $('#backup-list').querySelectorAll('.backup-ico').length;
    if (!time || !Number.isInteger(keep) || keep < 1 || keep > 365) { toast(time ? 'Keep 1 to 365 backups' : 'Pick a time'); return; }
    try {
      renderBackups(await api('PUT', '/api/backups', { time, keep }));
      toast(`Backs up every day at ${time} and keeps ${keep}` + (have > keep ? `. Older ones go after the next backup.` : ''));
    } catch (err) { toast(err.message); }
  };
  if (now) go(); else backupTimer = setTimeout(go, 1200); // typing 22:30 is several changes
}
for (const id of ['#backup-time', '#backup-keep']) {
  $(id).addEventListener('change', () => saveBackupSettings(false));
  $(id).addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); saveBackupSettings(true); } });
}

async function deleteBackup(b) {
  const ok = await ask({ title: 'Delete this backup?', text: `${new Date(b.created * 1000).toLocaleString()} (${formatBytes(b.size)}) is deleted from the server for good. This can't be undone.`, ok: 'Delete' });
  if (ok == null || ok === false) return;
  try { renderBackups(await api('DELETE', `/api/backups/${encodeURIComponent(b.name)}`)); toast('Backup deleted'); }
  catch (err) { toast(err.message); }
}

async function loadBackups() {
  try { renderBackups(await api('GET', '/api/backups')); } catch (e) { $('#backup-note').textContent = e.message; }
}

$('#backup-now').addEventListener('click', async () => {
  const btn = $('#backup-now');
  busy(btn, true, 'Backing up…');
  try {
    renderBackups(await api('POST', '/api/backups'));
    toast('Backup saved');
  } catch (err) { toast(err.message); }
  finally { busy(btn, false); }
});

async function openAdmin() {
  showError('#user-error', '');
  $('#user-form').reset();
  try { await loadUsers(); } catch (e) { toast(e.message); return; }
  loadBackups();
  $('#admin').showModal();
}

async function loadUsers() {
  const data = await api('GET', '/api/users');
  adminUsers = data.users;
  ownerName = data.owner;
  S.loginRequired = data.loginRequired;
  S.registration = data.registration;
  $('#login-req').checked = data.loginRequired;
  $('#registration').checked = data.registration;
  updateLoginNote();
  updateRegNote();
  $('#user-count').textContent = `· ${data.users.length}`;
  $('#user-list').replaceChildren(...data.users.map(userRow));
}

function usageLine(u) {
  if (u.storageLimit > 0) {
    const pct = Math.min(100, (u.storageUsed / u.storageLimit) * 100);
    const bar = h('span', { class: 'bar' }, h('i'));
    bar.firstChild.style.setProperty('width', pct.toFixed(1) + '%');
    return h('div', { class: 'usage' }, bar, `${formatBytes(u.storageUsed)} of ${formatBytes(u.storageLimit)}`);
  }
  return h('div', { class: 'usage' }, `${formatBytes(u.storageUsed)} used · no limit`);
}

function userRow(u) {
  const me = u.id === S.me.id;
  const more = h('button', {
    type: 'button', class: 'more-btn', title: 'More', 'aria-label': `Actions for ${nameOf(u)}`,
    'aria-haspopup': 'menu', 'aria-expanded': 'false',
    onclick: (e) => { e.stopPropagation(); openUserMenu(u, e.currentTarget); },
  });
  more.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="5" cy="12" r="1.9"/><circle cx="12" cy="12" r="1.9"/><circle cx="19" cy="12" r="1.9"/></svg>';
  return h('li', { class: 'user-row' + (u.blocked ? ' blocked' : '') },
    avatarEl(u),
    h('div', { class: 'who' },
      h('div', { class: 'name' },
        h('strong', { text: nameOf(u) }),
        u.limitRequest > 0 ? h('span', { class: 'req-dot', title: `Asks for ${formatBytes(u.limitRequest)}` }) : null,
        u.isAdmin ? h('span', { class: 'tag', text: 'admin' }) : null,
        u.blocked ? h('span', { class: 'tag', text: 'blocked' }) : null,
        me ? h('span', { class: 'tag', text: 'you' }) : null),
      h('div', { class: 'handle', text: `@${u.username} · ${u.bookmarks} crumb${u.bookmarks === 1 ? '' : 's'}` }),
      usageLine(u),
      u.limitRequest > 0 ? h('div', { class: 'req-line' },
        h('span', { text: `Asks for ${formatBytes(u.limitRequest)}` }),
        h('button', { type: 'button', class: 'btn small primary', text: 'Approve', onclick: () => answerLimit(u, true) }),
        h('button', { type: 'button', class: 'btn small', text: 'Deny', onclick: () => answerLimit(u, false) })) : null),
    more);
}

function openUserMenu(u, btn) {
  const dd = $('#user-dd');
  const wasOpen = dd.classList.contains('open') && btn.getAttribute('aria-expanded') === 'true';
  closeMenus();
  if (wasOpen) return;
  const me = u.id === S.me.id;
  const item = (label, fn) => h('button', { type: 'button', role: 'menuitem', text: label, onclick: fn });
  // (replaceChildren would print a null as the text "null", so drop them first)
  $('#user-menu').replaceChildren(...[
    h('div', { class: 'menu-cap', text: nameOf(u) }),
    item('Change name', () => editUserName(u)),
    item('Change picture', () => pickUserPicture(u)),
    item('Storage limit…', () => setStorageLimit(u)),
    item(u.pageCopies === false ? 'Turn page copies on' : 'Turn page copies off', () => togglePageCopies(u)),
    item('Reset password', () => resetPassword(u)),
    item('Import / export bookmarks', () => openIO(u)),
    me ? null : h('hr'),
    me ? null : item(u.isAdmin ? 'Remove admin rights' : 'Make admin', () => toggleAdmin(u)),
    me ? null : item(u.blocked ? 'Unblock access' : 'Block access', () => toggleBlock(u)),
    me ? null : item('Delete user', () => deleteUser(u)),
  ].filter(Boolean));
  const r = btn.getBoundingClientRect();
  const up = r.bottom + 340 > innerHeight;
  dd.classList.toggle('up', up);
  dd.style.setProperty('left', `${r.right}px`);
  dd.style.setProperty('top', `${up ? r.top : r.bottom}px`);
  dd.classList.add('open');
  btn.setAttribute('aria-expanded', 'true');
}
$('#admin').addEventListener('scroll', () => closeMenus(), true);

async function patchUser(u, body, msg) {
  try {
    const updated = await api('PATCH', `/api/users/${u.id}`, body);
    if (u.id === S.me.id && updated) refreshMe(updated);
    await loadUsers();
    if (msg) toast(msg);
    return true;
  } catch (err) {
    toast(err.message);
    return false;
  }
}

let unameUser = null;
function editUserName(u) {
  unameUser = u;
  const f = $('#uname-form');
  field(f, 'displayName').value = u.displayName || '';
  field(f, 'username').value = u.username;
  showError('#uname-error', '');
  $('#uname-dlg').showModal();
  field(f, 'displayName').focus();
}
$('#uname-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const f = e.currentTarget;
  try {
    const updated = await api('PATCH', `/api/users/${unameUser.id}`, {
      displayName: field(f, 'displayName').value, username: field(f, 'username').value.trim(),
    });
    if (unameUser.id === S.me.id) refreshMe(updated);
    $('#uname-dlg').close();
    await loadUsers();
    toast('Name updated');
  } catch (err) {
    showError('#uname-error', err.message);
  }
});

function pickUserPicture(u) {
  $('#upic-title').textContent = `Picture for ${nameOf(u)}`;
  $('#upic-note').textContent = (u.avatar || '').startsWith('/avatar/')
    ? 'They uploaded their own photo. Picking something else removes it.'
    : 'Only they can upload a photo, from their Profile.';
  $('#upic-grid').replaceChildren(...avatarGrid(u, async (v) => {
    if (await patchUser(u, { avatar: v }, 'Picture changed')) $('#upic-dlg').close();
  }));
  $('#upic-dlg').showModal();
}

async function setStorageLimit(u) {
  const mb = await ask({
    title: `Storage limit for ${nameOf(u)}`,
    text: `They use ${formatBytes(u.storageUsed)} now (thumbnails, icons, photo and text). Enter a limit in MB, or 0 for no limit.`,
    ok: 'Save limit',
    input: { type: 'number', min: 0, step: 'any', value: u.storageLimit ? +(u.storageLimit / 1048576).toFixed(2) : 0 },
  });
  if (mb == null || mb === '') return;
  const n = Number(mb);
  if (!Number.isFinite(n) || n < 0) { toast('Enter a number of MB, or 0'); return; }
  patchUser(u, { storageLimit: Math.round(n * 1048576) }, n ? `Limit set to ${formatBytes(Math.round(n * 1048576))}` : 'Limit removed');
}

async function togglePageCopies(u) {
  const on = u.pageCopies === false;
  if (!on && !(await ask({ title: `Turn page copies off for ${nameOf(u)}?`, text: 'Their saved page copies are deleted, which frees their space. New crumbs are saved without a copy.', ok: 'Turn off' }))) return;
  patchUser(u, { pageCopies: on }, on ? 'Page copies turned on' : 'Page copies turned off');
}

async function toggleAdmin(u) {
  const ok = await ask(u.isAdmin
    ? { title: `Remove admin rights from ${nameOf(u)}?`, text: 'They keep their account and crumbs but lose the Admin menu.', ok: 'Remove admin' }
    : { title: `Make ${nameOf(u)} an admin?`, text: 'Admins can manage every user, see the Admin menu and change who can sign in.', ok: 'Make admin' });
  if (ok) patchUser(u, { isAdmin: !u.isAdmin }, u.isAdmin ? 'Admin rights removed' : `${nameOf(u)} is now an admin`);
}

async function toggleBlock(u) {
  const ok = await ask(u.blocked
    ? { title: `Unblock ${nameOf(u)}?`, text: 'They can sign in again.', ok: 'Unblock' }
    : { title: `Block ${nameOf(u)}?`, text: "They're signed out right away and can't sign in until you unblock them. Their crumbs are kept.", ok: 'Block access' });
  if (ok) patchUser(u, { blocked: !u.blocked }, u.blocked ? 'Access restored' : 'User blocked');
}

function updateLoginNote() {
  $('#login-note').textContent = S.loginRequired
    ? 'Everyone has to sign in with a username and password.'
    : `Login is off: anyone who can reach this server sees and edits ${ownerName}'s crumbs without a password. Admin and Profile still need a sign-in.`;
}

function updateRegNote() {
  $('#reg-note').textContent = S.registration
    ? 'Anyone who can open Crumbs can create their own account from the sign-in page.'
    : 'Only admins can add new users (below).';
}

$('#login-req').addEventListener('change', async (e) => {
  const on = e.target.checked;
  if (!on) {
    const ok = await ask({
      title: 'Turn off login?',
      text: `Anyone on your network will be able to open Crumbs and edit ${ownerName}'s crumbs without a password.`,
      ok: 'Turn off login',
    });
    if (!ok) { e.target.checked = true; return; }
  }
  try {
    await api('PUT', '/api/settings', { loginRequired: on });
    S.loginRequired = on;
    updateLoginNote();
    toast(on ? 'Login is now required' : 'Login is now off');
  } catch (err) {
    e.target.checked = !on;
    toast(err.message);
  }
});

$('#registration').addEventListener('change', async (e) => {
  const on = e.target.checked;
  try {
    await api('PUT', '/api/settings', { registration: on });
    S.registration = on;
    updateRegNote();
    toast(on ? 'Registration is open' : 'Registration is closed');
  } catch (err) {
    e.target.checked = !on;
    toast(err.message);
  }
});

$('#user-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const f = e.currentTarget;
  try {
    await api('POST', '/api/users', {
      username: field(f, 'username').value.trim(),
      displayName: field(f, 'displayName').value.trim(),
      password: field(f, 'password').value,
      isAdmin: field(f, 'isAdmin').checked,
    });
    f.reset();
    showError('#user-error', '');
    await loadUsers();
    toast('User added');
  } catch (err) {
    showError('#user-error', err.message);
  }
});

async function resetPassword(u) {
  const pw = await ask({ title: `New password for ${nameOf(u)}`, text: 'At least 6 characters. They will be signed out everywhere.', ok: 'Set password', input: 'password' });
  if (!pw) return;
  try {
    await api('PUT', `/api/users/${u.id}/password`, { password: pw });
    toast('Password changed');
  } catch (err) { toast(err.message); }
}

async function deleteUser(u) {
  const ok = await ask({ title: `Delete ${nameOf(u)}?`, text: `Their account, folders and all ${u.bookmarks} of their crumbs will be deleted. This can't be undone.`, ok: 'Delete user' });
  if (!ok) return;
  try {
    await api('DELETE', `/api/users/${u.id}`);
    await loadUsers();
    toast('User deleted');
  } catch (err) { toast(err.message); }
}

boot();
