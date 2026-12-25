// The app styles (Settings → Appearance → App style), in one list for theme.js, app.js,
// panels.js, skins.js and styles.js:
//   name, note  what the picker shows        group  the heading it is under
//   pal         the colors it comes with (a data-palette)
//   nav         where the menu is: "side", "bar" (in the header) or "tabs" (a row below it)
//   look        the Home panels it starts with        home  the Home it starts with
//   col         Home can have a second column on wide screens
//   own         what the Grid layout is called, for styles that lay the crumbs out their own way
//   art         the small drawing in the picker (styles.js)
// Styles with "home" are drawn by styles.css / styles.js and keep a Home layout of their own.
var CRUMBS_STYLES = {
  classic: { name: 'Classic', note: 'The default', group: 'Basics', col: true, art: 'side cards' },
  studio: { name: 'Studio', note: 'A quiet reading desk', group: 'Basics', art: 'side cards' },
  google: { name: 'Google', note: 'Like a Google app', group: 'Basics', pal: 'google', col: true, art: 'side cards' },
  dashboard: { name: 'Dashboard', note: 'Tabs and to-dos', group: 'Basics', pal: 'carbon', art: 'top rows' },

  harbor: { name: 'Harbor', note: 'Calm blue', group: 'Menu on the side', pal: 'sk-harbor', nav: 'side', col: true, look: 'quiet', art: 'side cards', home: { panels: ['stats', 'crumbs'] } },
  twocol: { name: 'Two columns', note: 'Icon bar, then folders', group: 'Menu on the side', pal: 'sk-twocol', nav: 'side', look: 'pictures', own: 'Wide cards', art: 'rail wide', home: { panels: ['crumbs', 'uncat'] } },
  tree: { name: 'Tree', note: 'Compact, small type', group: 'Menu on the side', pal: 'sk-tree', nav: 'side', look: 'quiet', own: 'Rows', art: 'side rows', home: { panels: ['crumbs'] } },

  mono: { name: 'Mono', note: 'Black, white, thin lines', group: 'Menu in the header', pal: 'sk-mono', nav: 'tabs', col: true, look: 'overview', art: 'top cards', home: { panels: ['stats', 'crumbs'] } },
  float: { name: 'Floating bar', note: 'The menu floats', group: 'Menu in the header', pal: 'sk-float', nav: 'bar', look: 'quiet', art: 'float hero', home: { panels: ['spotlight', 'crumbs'] } },
  start: { name: 'Start page', note: 'Search first', group: 'Menu in the header', pal: 'sk-start', nav: 'bar', look: 'quiet', art: 'top start', home: { panels: ['h-search', 'folders', 'crumbs'] } },
  tabs: { name: 'Folder tabs', note: 'Like browser tabs', group: 'Menu in the header', pal: 'sk-tabs', nav: 'tabs', col: true, look: 'quiet', art: 'tabs cards', home: { panels: ['added', 'uncat', 'favorites', 'crumbs'], side: ['added', 'uncat', 'favorites'] } },

  mail: { name: 'Mail', note: 'List, then the crumb', group: 'Lists and reading', pal: 'sk-mail', nav: 'side', look: 'quiet', own: 'List and page', art: 'side mail', home: { panels: ['crumbs'] } },
  table: { name: 'Table', note: 'Columns and filters', group: 'Lists and reading', pal: 'sk-table', nav: 'side', look: 'overview', own: 'Table', art: 'side table', home: { panels: ['crumbs'] } },
  timeline: { name: 'Timeline', note: 'Sorted by day', group: 'Lists and reading', pal: 'sk-timeline', nav: 'side', look: 'quiet', own: 'Timeline', art: 'side line', home: { panels: ['crumbs'] } },
  reader: { name: 'Reader', note: 'Like a magazine', group: 'Lists and reading', pal: 'sk-reader', nav: 'bar', look: 'quiet', own: 'Magazine', art: 'top read', home: { panels: ['crumbs'] } },

  wall: { name: 'Wall', note: 'Pictures in all heights', group: 'Pictures first', pal: 'sk-wall', nav: 'bar', look: 'pictures', own: 'Wall', art: 'top wall', home: { panels: ['crumbs'] } },
  cinema: { name: 'Cinema', note: 'One big crumb, then rows', group: 'Pictures first', pal: 'sk-cinema', nav: 'bar', look: 'pictures', art: 'top cinema', home: { panels: ['spotlight', 'newest', 'uncat', 'crumbs'] } },
  posters: { name: 'Posters', note: 'The title on the picture', group: 'Pictures first', pal: 'sk-posters', nav: 'side', col: true, look: 'quiet', own: 'Posters', art: 'side posters', home: { panels: ['crumbs'] } },
  mosaic: { name: 'Mosaic', note: 'Big and small tiles', group: 'Pictures first', pal: 'sk-mosaic', nav: 'bar', look: 'quiet', own: 'Mosaic', art: 'top mosaic', home: { panels: ['crumbs'] } },
  album: { name: 'Album', note: 'Square covers', group: 'Pictures first', pal: 'sk-album', nav: 'side', look: 'pictures', own: 'Covers', art: 'side album', home: { panels: ['favorites', 'newest', 'rediscover', 'crumbs'] } },

  bento: { name: 'Bento', note: 'Boxes in all sizes', group: 'Overviews', pal: 'sk-bento', nav: 'bar', look: 'quiet', art: 'top bento', home: { panels: ['stats', 'added', 'h-add', 'spotlight', 'folders', 'tags', 'newest', 'uncat', 'crumbs'] } },
  numbers: { name: 'Numbers', note: 'A big chart on top', group: 'Overviews', pal: 'sk-numbers', nav: 'side', col: true, look: 'overview', art: 'side chart', home: { panels: ['stats', 'added', 'newest', 'uncat', 'folders', 'crumbs'] } },
};
// Applies saved look-and-feel settings before the page paints (no flash).
try {
  var p = JSON.parse(localStorage.getItem('crumbs.prefs') || '{}');
  var r = document.documentElement;
  if (p.theme === 'light' || p.theme === 'dark') r.dataset.theme = p.theme;
  // Same rules as applyPrefs() in app.js.
  var skin = Object.prototype.hasOwnProperty.call(CRUMBS_STYLES, p.skin) ? p.skin : 'classic', st = CRUMBS_STYLES[skin], pal = p.palette || 'midnight';
  if (['ink', 'grove', 'blush', 'notebook', 'graphite', 'indigo', 'harbor'].indexOf(pal) >= 0) pal = st.pal || 'midnight';
  if (pal !== 'mono') r.dataset.palette = pal;
  if (p.theme === 'dark' || (p.theme !== 'light' && matchMedia('(prefers-color-scheme: dark)').matches)) r.setAttribute('data-dark', '');
  if (p.accent) { r.style.setProperty('--accent', p.accent); r.style.setProperty('--accent-fg', p.accentFg || '#fff'); }
  if (p.folderTint !== false) r.setAttribute('data-ftint', '');
  var f = p.fields || {}, def = { desc: 1, created: 1, updated: 1 }, hide = [];
  ['image', 'title', 'url', 'folder', 'tags', 'desc', 'created', 'updated'].forEach(function (k) {
    if (k in f ? !f[k] : k in def) hide.push(k);
  });
  r.dataset.hide = hide.join(' ');
  if (p.sideW) r.style.setProperty('--side-w', p.sideW + 'px');
  if (p.size) r.dataset.size = p.size;
  if (p.scale) { r.style.setProperty('--card-min', p.scale + 'px'); r.dataset.size = p.scale < 210 ? 's' : p.scale > 300 ? 'l' : 'm'; }
  if (p.layout) r.dataset.layout = p.layout;
  r.dataset.skin = skin;
  if (st.nav) r.dataset.nav = st.nav;
  if (p.reduceMotion) r.setAttribute('data-calm', '');
  if (p.bg === 'paper') p.bg = 'checks';
  if (p.bgColor) { r.style.setProperty('--plain-bg', p.bgColor); r.setAttribute('data-bgcolor', ''); }
  var img = p.bg === 'image' ? localStorage.getItem('crumbs.bgimg') : '';
  if (p.bg && (p.bg !== 'image' || img)) r.dataset.bg = p.bg;
  if (img) r.style.setProperty('--bg-img', 'url("' + img + '")');
  if (p.bgBW !== false) r.setAttribute('data-bgbw', '');
  if (p.bgStrength) r.style.setProperty('--bg-strength', String(p.bgStrength / 100));
} catch (e) { /* storage blocked: defaults */ }
