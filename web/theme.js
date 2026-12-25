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

  table: { name: 'Table', note: 'Columns and filters', group: 'Lists and reading', pal: 'sk-table', nav: 'side', look: 'overview', own: 'Table', art: 'side table', home: { panels: ['crumbs'] } },
  timeline: { name: 'Timeline', note: 'Sorted by day', group: 'Lists and reading', pal: 'sk-timeline', nav: 'side', look: 'quiet', own: 'Timeline', art: 'side line', home: { panels: ['crumbs'] } },
  reader: { name: 'Reader', note: 'Like a magazine', group: 'Lists and reading', pal: 'sk-reader', nav: 'bar', look: 'quiet', own: 'Magazine', art: 'top read', home: { panels: ['crumbs'] } },

  wall: { name: 'Wall', note: 'Pictures in all heights', group: 'Pictures first', pal: 'sk-wall', nav: 'bar', look: 'pictures', own: 'Wall', art: 'top wall', home: { panels: ['crumbs'] } },
  cinema: { name: 'Cinema', note: 'One big crumb, then rows', group: 'Pictures first', pal: 'sk-cinema', nav: 'bar', look: 'pictures', art: 'top cinema', home: { panels: ['spotlight', 'newest', 'uncat', 'crumbs'] } },
  mosaic: { name: 'Mosaic', note: 'Big and small tiles', group: 'Pictures first', pal: 'sk-mosaic', nav: 'bar', look: 'quiet', own: 'Mosaic', art: 'top mosaic', home: { panels: ['crumbs'] } },
  album: { name: 'Album', note: 'Square covers', group: 'Pictures first', pal: 'sk-album', nav: 'side', look: 'pictures', own: 'Covers', art: 'side album', home: { panels: ['favorites', 'newest', 'rediscover', 'crumbs'] } },

  bento: { name: 'Bento', note: 'Boxes in all sizes', group: 'Overviews', pal: 'sk-bento', nav: 'bar', look: 'quiet', art: 'top bento', home: { panels: ['stats', 'added', 'h-add', 'spotlight', 'folders', 'tags', 'newest', 'uncat', 'crumbs'] } },
  numbers: { name: 'Numbers', note: 'A big chart on top', group: 'Overviews', pal: 'sk-numbers', nav: 'side', col: true, look: 'overview', art: 'side chart', home: { panels: ['stats', 'added', 'newest', 'uncat', 'folders', 'crumbs'] } },
};
// What you changed with a style's pen (prefs.myLook[style]): colors for day and night, font,
// corners, cards and spacing. Gives the CSS variables, and the words for html[data-own] that
// switch on the matching rules in styles.css. Used here, by app.js and by the style picker.
var CRUMBS_FONTS = {
  'public-sans': ['Public Sans', 'sans-serif'], 'dm-sans': ['DM Sans', 'sans-serif'], inter: ['Inter', 'sans-serif'], jakarta: ['Plus Jakarta Sans', 'sans-serif'],
  outfit: ['Outfit', 'sans-serif'], plex: ['IBM Plex Sans', 'sans-serif'], instrument: ['Instrument Sans', 'sans-serif'], figtree: ['Figtree', 'sans-serif'],
  sora: ['Sora', 'sans-serif'], bricolage: ['Bricolage Grotesque', 'sans-serif'], manrope: ['Manrope', 'sans-serif'], geist: ['Geist', 'sans-serif'],
  google: ['Google Sans', 'sans-serif'], serif: ['Source Serif 4', 'serif'], mono: ['JetBrains Mono', 'monospace'],
};
var CRUMBS_LOOK_VARS = ['--bg', '--soft', '--fg', '--muted', '--line', '--hover', '--side', '--own-bg-fg', '--own-side', '--own-side-fg', '--own-top', '--own-top-fg', '--own-font', '--r', '--r-sm', '--own-gap'];
function crumbsBright(hex) { var n = parseInt(hex.slice(1), 16); return 0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255); }
function crumbsLook(skin, look, dark) {
  look = look || {};
  var hex = /^#[0-9a-f]{6}$/i, c = {}, v = {}, own = [], from = look[dark ? 'night' : 'day'] || {};
  for (var k in from) if (hex.test(from[k])) c[k] = from[k];
  var textOn = function (bg) { return crumbsBright(bg) > 140 ? '#17181c' : '#ffffff'; };
  var mix = function (a, n, b) { return 'color-mix(in srgb, var(' + a + ') ' + n + '%, var(' + b + '))'; };
  // A light page at night (or the other way round) needs the other text color.
  if (c.bg && !c.fg && (crumbsBright(c.bg) > 140) === dark) c.fg = textOn(c.bg);
  if (c.bg || c.soft || c.fg) {
    if (c.bg) { v['--bg'] = v['--side'] = c.bg; v['--own-bg-fg'] = textOn(c.bg); own.push('bg'); }
    if (c.fg) v['--fg'] = c.fg;
    if (c.soft || c.bg) v['--soft'] = c.soft || mix('--fg', 6, '--bg');
    v['--hover'] = mix('--fg', 9, '--soft');
    v['--line'] = mix('--fg', 15, '--bg');
    v['--muted'] = mix('--fg', 64, '--bg');
  }
  if (c.accent) { v['--accent'] = c.accent; v['--accent-fg'] = crumbsBright(c.accent) > 160 ? '#000' : '#fff'; }
  if (c.side) { v['--side'] = v['--own-side'] = c.side; v['--own-side-fg'] = textOn(c.side); own.push('side'); }
  if (c.top) { v['--own-top'] = c.top; v['--own-top-fg'] = textOn(c.top); own.push('top'); }
  if (Object.prototype.hasOwnProperty.call(CRUMBS_FONTS, look.font)) { var ff = CRUMBS_FONTS[look.font]; v['--own-font'] = '"' + ff[0] + ' Crumbs", ' + (ff[1] === 'sans-serif' ? 'system-ui, ' : '') + ff[1]; own.push('font'); }
  else if (look.font === 'system') { v['--own-font'] = 'system-ui, sans-serif'; own.push('font'); }
  var round = { square: [0, 0], small: [7, 5], round: [14, 10], big: [24, 18] }[look.round];
  if (round) { v['--r'] = round[0] + 'px'; v['--r-sm'] = round[1] + 'px'; own.push('round'); }
  if (['filled', 'outline', 'shadow', 'plain'].indexOf(look.cards) >= 0 && crumbsCan(skin, 'cards')) own.push('cards', look.cards);
  var gap = { tight: 8, wide: 32 }[look.gap];
  if (gap && crumbsCan(skin, 'gap')) { v['--own-gap'] = gap + 'px'; own.push('gap'); }
  return { vars: v, own: own.join(' '), bg: !!c.bg, accent: !!c.accent };
}
// Rows, tables and tiles have no card box or gap to change.
function crumbsCan(skin, what) { return (what === 'gap' ? ['tree', 'table', 'reader', 'wall'] : ['tree', 'table', 'reader', 'mosaic']).indexOf(skin) < 0; }

// Only phones get the phone layouts and their setting (phone.css, phone.js), not a small window on a computer.
var PHONE_QUERY = '(max-width: 640px) and (pointer: coarse)';

// Applies saved look-and-feel settings before the page paints (no flash).
try {
  var p = JSON.parse(localStorage.getItem('crumbs.prefs') || '{}');
  var r = document.documentElement;
  if (p.theme === 'light' || p.theme === 'dark') r.dataset.theme = p.theme;
  // Same rules as applyPrefs() in app.js.
  var skin = Object.prototype.hasOwnProperty.call(CRUMBS_STYLES, p.skin) ? p.skin : 'classic', st = CRUMBS_STYLES[skin], pal = p.palette || 'midnight';
  if (['ink', 'grove', 'blush', 'notebook', 'graphite', 'indigo', 'harbor', 'sk-tabs', 'sk-mail', 'sk-posters'].indexOf(pal) >= 0) pal = st.pal || p.paletteBefore || 'midnight';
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
  if (matchMedia(PHONE_QUERY).matches) {
    r.dataset.phone = ['dock', 'compact', 'menu'].indexOf(p.phone) >= 0 ? p.phone : 'bar';
    if (p.phone === 'compact') r.dataset.layout = 'list';
  }
  r.dataset.skin = skin;
  if (st.nav) r.dataset.nav = st.nav;
  if (p.reduceMotion) r.setAttribute('data-calm', '');
  if (p.bg === 'paper') p.bg = 'checks';
  var look = crumbsLook(skin, (p.myLook || {})[skin], r.hasAttribute('data-dark'));
  for (var v in look.vars) r.style.setProperty(v, look.vars[v]);
  if (look.own) r.dataset.own = look.own;
  if (p.bgColor && !look.bg) { r.style.setProperty('--plain-bg', p.bgColor); r.setAttribute('data-bgcolor', ''); }
  var img = p.bg === 'image' ? localStorage.getItem('crumbs.bgimg') : '';
  if (p.bg && (p.bg !== 'image' || img)) r.dataset.bg = p.bg;
  if (img) r.style.setProperty('--bg-img', 'url("' + img + '")');
  if (p.bgBW !== false) r.setAttribute('data-bgbw', '');
  if (p.bgStrength) r.style.setProperty('--bg-strength', String(p.bgStrength / 100));
} catch (e) { /* storage blocked: defaults */ }
