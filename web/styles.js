// What the newer app styles need beyond CSS (styles.css): the menu in the header,
// the icon bar, and the pieces around the crumbs in Table, Timeline, Reader and Start
// page. Also the pictures in the style picker and the pen that customizes a style. skins.js calls
// styleRefresh() whenever the crumbs on screen change.

const styleNow = () => STYLES[prefs.skin];
// Two columns' icon bar needs room.
const WIDE_MQ = matchMedia('(min-width: 1000px)');
WIDE_MQ.addEventListener('change', () => { if (styleNow().home) filterGrid(); });
const ownGrid = (skin) => prefs.skin === skin && prefs.layout === 'grid';

const styleNav = h('nav', { id: 'style-nav', 'aria-label': 'Views', hidden: true });
const styleRail = h('nav', { id: 'style-rail', 'aria-label': 'Views', hidden: true });
const styleHello = h('h1', { id: 'style-hello', hidden: true });
const tableBar = h('div', { id: 'table-bar', hidden: true });
const tableHead = h('div', { id: 'table-head', hidden: true });
$('#sidebar').before(styleRail);
$('#main').prepend(styleHello);
$('#grid').before(tableBar, tableHead);

function showSideTab(tab) {
  prefs.sideTab = tab;
  savePrefs();
  renderTree();
  if (!document.body.classList.contains('side-open')) setSidebar(true);
}

// ---------- the menu in the header ----------

const colorDot = (color) => { const i = h('i'); if (color) i.style.setProperty('--fc', color); return i; };
const goBtn = (cls, view, on, ...kids) => h('button', { type: 'button', class: cls + (on ? ' on' : ''), 'aria-current': on ? 'page' : null, onclick: () => selectView(view) }, ...kids);
const countOf = (n) => h('span', { class: 'count', text: String(n) });

function navMenu(label, on, rows, last) {
  return h('div', { class: 'dd' },
    h('button', { type: 'button', class: 'sn-item' + (on ? ' on' : ''), 'data-dd': '', 'aria-haspopup': 'menu', 'aria-expanded': 'false' }, label, icon('chevron')),
    h('div', { class: 'menu', role: 'menu' }, h('div', { class: 'sn-list' }, ...rows), h('hr'), last));
}
function renderStyleNav() {
  const nav = styleNow().nav;
  const on = nav === 'bar' || nav === 'tabs';
  styleNav.hidden = !on;
  if (!on) return;
  // In the header itself, or as a row of its own below it.
  if (nav === 'bar') { if (styleNav.previousElementSibling !== $('.brand')) $('.brand').after(styleNav); }
  else if (styleNav.nextElementSibling !== $('#main')) $('#main').before(styleNav);
  const loose = S.list.filter(isUncat).length;
  const home = goBtn('sn-item', null, S.view === null, null, 'Home');
  const uncat = goBtn('sn-item', 0, S.view === 0, null, 'Uncategorized', nav === 'tabs' && loose ? countOf(loose) : null);
  dropBookmarksOn(uncat, (ids) => moveTo(ids, null));
  const isTag = typeof S.view === 'string' && S.view.startsWith('tag:');
  const parts = [home, uncat];
  if (nav === 'tabs') {
    for (const f of S.kids.get(0) || []) {
      const el = goBtn('sn-item', f.id, S.view > 0 && subtree(f.id).has(S.view), null, f.name);
      dropBookmarksOn(el, (ids) => moveTo(ids, f.id));
      parts.push(el);
    }
    parts.push(h('button', { type: 'button', class: 'sn-item' + (isTag ? ' on' : ''), text: 'Tags', onclick: () => showSideTab('tags') }));
  } else {
    const depth = (f) => { let n = 0; for (let p = f.parentId; p && S.fmap.has(p); p = S.fmap.get(p).parentId) n++; return n; };
    const folders = folderList().map((f) => {
      const el = h('button', { type: 'button', role: 'menuitem', title: folderPath(f.id), onclick: () => selectView(f.id) }, colorDot(f.color), h('span', { class: 'sn-name', text: f.name }), countOf(S.totals.get(f.id) || 0));
      el.style.setProperty('--depth', String(depth(f)));
      return el;
    });
    const tags = allTags().map(([t, n]) => h('button', { type: 'button', role: 'menuitem', onclick: () => selectView('tag:' + t) }, colorDot((S.tagColors || {})[t]), h('span', { class: 'sn-name', text: '#' + t }), countOf(n)));
    const all = (tab, text) => h('button', { type: 'button', role: 'menuitem', text, onclick: () => showSideTab(tab) });
    parts.push(navMenu('Folders', S.view > 0, folders.length ? folders : [h('p', { class: 'muted small', text: 'No folders yet.' })], all('folders', 'Open the side menu')),
      navMenu('Tags', isTag, tags.length ? tags : [h('p', { class: 'muted small', text: 'No tags yet.' })], all('tags', 'Open the side menu')),
      goBtn('sn-item sn-fav', 'fav', S.view === 'fav', 'Favorites'));
  }
  styleNav.replaceChildren(...parts);
}

// ---------- the icon bar (Two columns) ----------

function renderRail() {
  const on = prefs.skin === 'twocol' && WIDE_MQ.matches;
  styleRail.hidden = !on;
  if (!on) return;
  const btn = (ic, label, active, fn) => h('button', { type: 'button', class: active ? 'on' : null, title: label, 'aria-label': label, 'aria-current': active ? 'page' : null, onclick: fn }, icon(ic));
  const go = (ic, label, view) => btn(ic, label, S.view === view, () => selectView(view));
  const uncat = go('inbox', 'Uncategorized', 0), trash = go('trash', 'Trash', 'trash');
  dropBookmarksOn(uncat, (ids) => moveTo(ids, null));
  dropBookmarksOn(trash, (ids) => bulk('trash', {}, ids));
  styleRail.replaceChildren(go('home', 'Home', null), uncat, go('star', 'Favorites', 'fav'),
    btn('tag', 'Tags', typeof S.view === 'string' && S.view.startsWith('tag:'), () => showSideTab('tags')), trash);
}

// ---------- a line on top of Home (Start page, Album) ----------

function renderHello() {
  const on = (prefs.skin === 'start' || prefs.skin === 'album') && S.view === null && !homeEdit && !(S.q.trim() && searchFrom !== 'home');
  styleHello.hidden = !on;
  if (!on) return;
  const t = new Date().getHours();
  styleHello.textContent = prefs.skin === 'start' ? 'What are you looking for?' : t < 5 || t >= 18 ? 'Good evening' : t < 12 ? 'Good morning' : 'Good afternoon';
}

// ---------- Table: filters and column names ----------

const tableFilter = { folder: '', tag: '', days: 0, broken: false };
function styleFilter(b) { // asked by filterGrid() for every crumb
  if (!ownGrid('table')) return true;
  const f = tableFilter;
  if (f.folder === 'none' ? !isUncat(b) : f.folder && !(b.folderId && f.set?.has(b.folderId))) return false;
  if (f.tag && !(b.tags || []).includes(f.tag)) return false;
  if (f.days && (b.created || 0) < Date.now() / 1000 - f.days * 86400) return false;
  return !f.broken || b.link === 2;
}
function renderTable() {
  const on = ownGrid('table') && !$('#grid').hidden;
  tableBar.hidden = tableHead.hidden = !on;
  if (!on) return;
  const f = tableFilter, tags = allTags();
  // A folder or tag that's gone can't stay picked.
  if (f.folder && f.folder !== 'none' && !S.fmap.has(Number(f.folder))) { f.folder = ''; f.set = null; }
  if (f.tag && !tags.some(([t]) => t === f.tag)) f.tag = '';
  const key = JSON.stringify([S.folders.map((x) => [x.id, x.name, x.parentId]), tags.map(([t]) => t)]);
  if (tableBar.key !== key) {
    tableBar.key = key;
    const pick = (name, label, opts, set) => h('select', { 'aria-label': label, 'data-f': name, onchange: (e) => { set(e.target.value); filterGrid(); } }, ...opts.map(([v, t]) => h('option', { value: v, text: t })));
    tableBar.replaceChildren(
      pick('folder', 'Folder', [['', 'Any folder'], ['none', 'Uncategorized'], ...folderList().map((x) => [String(x.id), folderPath(x.id)])], (v) => { f.folder = v; f.set = v && v !== 'none' ? subtree(Number(v)) : null; }),
      pick('tag', 'Tag', [['', 'Any tag'], ...tags.map(([t]) => [t, '#' + t])], (v) => { f.tag = v; }),
      pick('days', 'Added', [['0', 'Added any time'], ['7', 'Last 7 days'], ['31', 'Last month'], ['365', 'Last year']], (v) => { f.days = Number(v); }),
      h('button', { type: 'button', 'data-f': 'broken', text: 'Broken only', onclick: () => { f.broken = !f.broken; filterGrid(); } }),
      h('button', { type: 'button', class: 'linkish', 'data-f': 'clear', text: 'Clear', onclick: () => { Object.assign(f, { folder: '', tag: '', days: 0, broken: false, set: null }); filterGrid(); tableBar.firstChild.focus(); } }));
  }
  const at = (n) => tableBar.querySelector(`[data-f="${n}"]`);
  if (f.folder && f.folder !== 'none') f.set = subtree(Number(f.folder));
  at('folder').value = f.folder; at('tag').value = f.tag; at('days').value = String(f.days);
  for (const [n, v] of [['folder', f.folder], ['tag', f.tag], ['days', f.days], ['broken', f.broken]]) at(n).classList.toggle('on', !!v);
  at('broken').setAttribute('aria-pressed', String(f.broken));
  at('clear').hidden = !(f.folder || f.tag || f.days || f.broken);

  const focus = document.activeElement?.dataset?.col;
  const col = (key, label, cls) => {
    if (!key) return h('span', { class: cls, text: label });
    const cur = prefs.sort.key === key, s = SORTS.find((x) => x.key === key);
    return h('button', { type: 'button', class: cls + (cur ? ' on' : ''), 'data-col': key, title: `Sort by ${label.toLowerCase()}`, onclick: () => setSort(s) }, label, cur ? icon('arrowUp', 'sort-dir' + (prefs.sort.dir === 'desc' ? ' desc' : '')) : null);
  };
  tableHead.replaceChildren(col('title', 'Title', 'c-title'), col('url', 'Site', 'c-site'), col('folder', 'Folder', 'c-folder'), col('', 'Tags', 'c-tags'), col('created', 'Added', 'c-age'), col('', 'Link', 'c-state'));
  if (focus) tableHead.querySelector(`[data-col="${focus}"]`)?.focus();
}

// ---------- Timeline: a heading for each day ----------

const DAY_FMT = new Intl.DateTimeFormat(undefined, { weekday: 'long', day: 'numeric', month: 'long' });
const MONTH_FMT = new Intl.DateTimeFormat(undefined, { month: 'long', year: 'numeric' });
function dayName(sec) {
  if (!sec) return 'No date';
  const d = new Date(sec * 1000), start = new Date();
  start.setHours(0, 0, 0, 0);
  const days = Math.ceil((start - d) / 864e5);
  return days <= 0 ? 'Today' : days === 1 ? 'Yesterday' : days < 7 ? DAY_FMT.format(d) : MONTH_FMT.format(d);
}
const visibleCards = () => [...$('#grid').children].filter((el) => el.classList.contains('card') && !el.hidden);
function renderDays() {
  for (const el of $('#grid').querySelectorAll(':scope > .day')) el.remove();
  const key = prefs.sort.key;
  if (!ownGrid('timeline') || !['created', 'updated'].includes(key)) return;
  const byId = new Map([...S.list, ...S.trash].map((b) => [b.id, b]));
  let last = null;
  for (const el of visibleCards()) {
    const b = byId.get(Number(el.dataset.id));
    if (!b) continue;
    const name = b.pinned && !b.deleted ? 'Favorites' : dayName(b[key]); // favorites are kept at the top
    if (name !== last) el.before(h('h3', { class: 'day', text: name }));
    last = name;
  }
}

// ---------- Reader: the first crumb is the big story ----------

function renderLead() {
  const grid = $('#grid'), list = ownGrid('reader') ? visibleCards() : [];
  for (const el of grid.querySelectorAll('.lead')) if (el !== list[0]) el.classList.remove('lead');
  list[0]?.classList.add('lead');
  if (list.length) grid.style.setProperty('--rows', String(Math.max(1, list.length - 1))); else grid.style.removeProperty('--rows');
}

// ---------- everything together ----------

function styleRefresh() {
  renderStyleNav();
  renderRail();
  renderHello();
  renderTable();
  renderDays();
  renderLead();
}

// ---------- the style picker (Settings → Appearance) ----------

// A small drawing of each style. x, y, w, h in a 96 × 60 picture.
function styleArt(art) {
  const [menu, body] = art.split(' ');
  const out = [];
  const r = (x, y, w, ht, cls = 'a', rx = 1.5) => out.push(`<rect class="${cls}" x="${x}" y="${y}" width="${w}" height="${ht}" rx="${rx}"/>`);
  let x = 5;
  if (menu === 'side' || menu === 'rail') {
    r(0, 0, menu === 'rail' ? 32 : 24, 60, 's', 0);
    if (menu === 'rail') { r(0, 0, 9, 60, 't', 0); for (const [i, c] of ['p', 'a', 'a', 'a'].entries()) r(2.5, 6 + i * 8, 4, 4, c); }
    const at = menu === 'rail' ? 13 : 4;
    for (let i = 0; i < 6; i++) r(at, 7 + i * 7, i % 2 ? 11 : 15, 3, i || menu === 'rail' ? 'a' : 'p');
    x = menu === 'rail' ? 36 : 28;
    r(x, 5, 20, 4, 't'); r(83, 5, 8, 4, 'p');
  } else if (menu === 'float') { r(14, 4, 68, 7, 't', 3.5); r(17, 6, 8, 3); r(28, 6, 7, 3); r(38, 6, 7, 3); r(72, 6, 7, 3, 'p'); x = 14; } else {
    r(5, 5, 8, 3); for (let i = 0; i < 3; i++) r(17 + i * 9, 5, 7, 3); r(83, 4.5, 8, 4, 'p');
  }
  const y = menu === 'float' ? 15 : 14, w = (menu === 'float' ? 82 : 91) - x;
  const grid = (cols, rows, top, ht, gap = 3, cls = 'c') => { const cw = (w - gap * (cols - 1)) / cols; for (let i = 0; i < cols * rows; i++) r(x + (i % cols) * (cw + gap), top + Math.floor(i / cols) * (ht + gap), cw, ht, cls); };
  const lines = (n, top, step, left = x, len = w) => { for (let i = 0; i < n; i++) r(left, top + i * step, i % 3 === 1 ? len * .8 : len, 2.4); };
  switch (body) {
    case 'cards': grid(3, 3, y, 12); break;
    case 'wide': grid(2, 4, y, 8); break;
    case 'rows': for (let i = 0; i < 7; i++) { r(x, y + i * 6.4, 5, 4, 'c'); r(x + 8, y + 1 + i * 6.4, (w - 8) * (i % 2 ? .7 : .9), 2); } break;
    case 'hero': r(x, y, w * .55, 18, 'c'); r(x + w * .6, y + 5, w * .35, 3); r(x + w * .6, y + 11, w * .2, 3, 'p'); grid(3, 1, y + 22, 14); break;
    case 'start': r(28, 15, 40, 3); r(20, 22, 56, 6, 't', 3); grid(5, 1, 32, 7, 3, 't'); grid(4, 1, 43, 12); break;
    case 'table': r(x, y - 1, w, 4, 't'); for (let i = 0; i < 6; i++) { r(x, y + 6 + i * 6.2, w * .4, 2.4, i === 2 ? 'p' : 'a'); r(x + w * .48, y + 6 + i * 6.2, w * .2, 2.4); r(x + w * .75, y + 6 + i * 6.2, w * .2, 2.4); } break;
    case 'line': for (let i = 0; i < 3; i++) { r(x + 10, y + i * 14, 14, 10, 'c'); r(x + 27, y + 2 + i * 14, 22, 2.4); r(x + 27, y + 6 + i * 14, 16, 2); } break;
    case 'read': r(x, y, 48, 26, 'c'); r(x, y + 30, 44, 4); r(x, y + 37, 34, 2.4); lines(6, y, 7, x + 54, 30); break;
    case 'wall': { const hs = [[18, 12, 10], [11, 20, 9], [22, 14, 4], [14, 9, 17]], cw = (w - 9) / 4; hs.forEach((col, i) => { let t = y; for (const ht of col) { r(x + i * (cw + 3), t, cw, ht, 'c'); t += ht + 2.5; } }); break; }
    case 'cinema': out.length = 0; r(0, 0, 96, 32, 'c', 0); r(5, 5, 8, 3); r(17, 5, 7, 3); r(27, 5, 7, 3); r(5, 15, 28, 4); r(5, 23, 10, 4, 'p'); grid(6, 2, 36, 9); break;
    case 'mosaic': r(5, y, 30, 27, 'c'); r(38, y, 34, 12, 'c'); r(75, y, 16, 12, 'c'); r(38, y + 15, 15, 12, 'c'); r(56, y + 15, 35, 12, 'c'); r(5, y + 30, 15, 12, 'c'); r(23, y + 30, 30, 12, 'c'); r(56, y + 30, 35, 12, 'c'); break;
    case 'album': grid(3, 2, y, 5, 3, 't'); grid(4, 2, y + 18, 13); break;
    case 'bento': r(5, y, 19, 12, 't'); r(27, y, 42, 12, 't'); r(72, y, 19, 12, 'p'); r(5, y + 15, 42, 15, 'c'); r(50, y + 15, 19, 15, 't'); r(72, y + 15, 19, 15, 't'); r(5, y + 33, 42, 9, 't'); r(50, y + 33, 41, 9, 't'); break;
    case 'chart': r(x, y, w, 20, 't'); for (let i = 0; i < 8; i++) r(x + 22 + i * 5, y + 17 - [5, 8, 6, 11, 9, 13, 10, 15][i], 3.4, [5, 8, 6, 11, 9, 13, 10, 15][i], i === 7 ? 'p' : 'a', .8); r(x + 4, y + 8, 13, 7); grid(3, 1, y + 23, 18, 3, 't'); break;
  }
  return out.join('');
}
function renderStylePicker() {
  const box = $('#set-skin'), dark = document.documentElement.hasAttribute('data-dark');
  if (!box.firstChild) {
    const groups = new Map();
    for (const [k, s] of Object.entries(STYLES)) { if (!groups.has(s.group)) groups.set(s.group, []); groups.get(s.group).push([k, s]); }
    box.append(...[...groups].map(([name, list]) => h('div', { class: 'style-group' }, h('div', { class: 'menu-cap', text: name }),
      h('div', { class: 'style-row' }, ...list.map(([k, s]) => {
        const pic = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
        pic.setAttribute('viewBox', '0 0 96 60');
        pic.setAttribute('aria-hidden', 'true');
        pic.dataset.palette = s.pal || 'midnight';
        pic.innerHTML = styleArt(s.art);
        return h('div', { class: 'style-cell' },
          h('button', { type: 'button', 'data-v': k }, pic, h('strong', { text: s.name }), h('span')),
          h('button', { type: 'button', class: 'style-pen', title: `Customize ${s.name}`, 'aria-label': `Customize ${s.name}`, onclick: () => editLook(k) }, icon('edit')));
      })))));
  }
  // The drawings show your own colors.
  for (const b of box.querySelectorAll('[data-v]')) {
    const k = b.dataset.v, mine = prefs.myLook?.[k], { vars } = crumbsLook(k, mine, dark), pic = b.querySelector('svg');
    for (const v of ['--accent', ...CRUMBS_LOOK_VARS]) if (vars[v]) pic.style.setProperty(v, vars[v]); else pic.style.removeProperty(v);
    b.querySelector('span').textContent = mine ? 'Customized by you' : STYLES[k].note;
  }
}
$('#set-palette-styles').append(...Object.values(STYLES).filter((s) => s.home).map((s) => h('option', { value: s.pal, text: s.name })));

// ---------- the pen: your own colors, font and shapes for a style ----------
// Kept per style in prefs.myLook, so the original is always one Reset away.
// crumbsLook() in theme.js turns it into CSS.

const LOOK_COLORS = [['bg', 'Page'], ['soft', 'Boxes and cards'], ['fg', 'Text'], ['accent', 'Accent'], ['side', 'Side menu'], ['top', 'Header']];
const LOOK_SHAPES = [
  ['round', 'Corners', [['', 'Original'], ['square', 'Square'], ['small', 'Small'], ['round', 'Round'], ['big', 'Very round']]],
  ['cards', 'Cards', [['', 'Original'], ['filled', 'Filled'], ['outline', 'Outline'], ['shadow', 'Shadow'], ['plain', 'No box']]],
  ['gap', 'Space between crumbs', [['', 'Original'], ['tight', 'Tight'], ['wide', 'Wide']]],
];
const lookBox = h('aside', { id: 'look-edit', role: 'dialog', 'aria-label': 'Customize the style', hidden: true });
document.body.append(lookBox);
const lookSide = () => (lookMode === 'dark' ? 'night' : 'day');

// Changes one thing: part is 'day' or 'night' for a color, '' for the rest. An empty value takes it away.
function setLook(part, key, val) {
  const skin = prefs.skin, look = { ...prefs.myLook?.[skin] };
  const at = part ? { ...look[part] } : look;
  if (val) at[key] = val; else delete at[key];
  if (part) { if (Object.keys(at).length) look[part] = at; else delete look[part]; }
  putLook(skin, look);
}
function putLook(skin, look) {
  prefs.myLook = { ...prefs.myLook };
  if (look && Object.keys(look).length) prefs.myLook[skin] = look; else delete prefs.myLook[skin];
}
// Colors, Accent and Background in Settings: what was picked there last counts, so the pen's color makes room.
function dropLook(key) {
  const skin = prefs.skin, before = prefs.myLook?.[skin];
  const was = Object.fromEntries(['palette', 'accent', 'accentFg', 'bg', 'bgColor'].map((k) => [k, prefs[k]]));
  const has = ['day', 'night'].some((p) => before?.[p] && (!key || before[p][key]));
  if (!has) return;
  const look = { ...before };
  for (const p of ['day', 'night']) {
    const at = { ...look[p] };
    if (key) delete at[key];
    if (key && Object.keys(at).length) look[p] = at; else delete look[p];
  }
  putLook(skin, look);
  toast(`Replaced your own ${key === 'accent' ? 'accent' : key === 'bg' ? 'page color' : 'colors'} for ${STYLES[skin].name}`, { label: 'Undo', fn: () => {
    putLook(skin, before);
    if (prefs.skin === skin) Object.assign(prefs, was);
    savePrefs(); applyPrefs(); renderSettings();
  } });
}

// The color that is on screen now, as #rrggbb.
function shownColor(key) {
  const css = (el, prop) => { const m = getComputedStyle(el)[prop].match(/[\d.]+(e-?\d+)?/g)?.map(Number) || [0, 0, 0, 0], s = getComputedStyle(el)[prop].startsWith('color(') ? 255 : 1; return m[3] === 0 ? '' : '#' + m.slice(0, 3).map((n) => Math.round(Math.min(255, n * s)).toString(16).padStart(2, '0')).join(''); };
  if (key === 'side' || key === 'top') { const c = css($(key === 'side' ? '#sidebar' : '.top'), 'backgroundColor'); if (c) return c; key = 'bg'; }
  const probe = h('i');
  probe.style.color = `var(--${key})`;
  lookBox.append(probe);
  document.documentElement.classList.add('look-probe'); // the window itself has colors of its own
  const c = css(probe, 'color');
  document.documentElement.classList.remove('look-probe');
  probe.remove();
  return c || '#000000';
}
const contrast = (a, b) => {
  const lum = (x) => [1, 3, 5].reduce((sum, i, n) => { const c = parseInt(x.slice(i, i + 2), 16) / 255; return sum + [.2126, .7152, .0722][n] * (c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4); }, 0);
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
  return (x + .05) / (y + .05);
};

function editLook(skin) {
  if (skin !== prefs.skin) $(`#set-skin [data-v="${skin}"]`).click();
  lookMode = document.documentElement.hasAttribute('data-dark') ? 'dark' : 'light';
  $('#settings').close();
  lookBox.hidden = false;
  document.body.classList.add('look-editing');
  applyPrefs();
  renderLook();
  lookBox.scrollTop = 0;
  lookBox.querySelector('.seg .on').focus({ preventScroll: true });
}
function closeLookEditor() {
  if (lookBox.hidden) return;
  lookBox.hidden = true;
  document.body.classList.remove('look-editing');
  lookMode = '';
  applyPrefs();
}
function lookHint() {
  const el = lookBox.querySelector('.look-hint');
  el.hidden = Math.min(contrast(shownColor('fg'), shownColor('bg')), contrast(shownColor('fg'), shownColor('soft'))) >= 3;
}

function renderLook() {
  const skin = prefs.skin, name = STYLES[skin].name, look = prefs.myLook?.[skin] || {}, palette = prefs.palette, comesWith = STYLES[skin].pal || palette, mine = look[lookSide()] || {};
  // Any change: save, show it, and draw the window again with the same button focused.
  const done = (focus) => { savePrefs(); applyPrefs(); if (focus !== undefined) { const top = lookBox.scrollTop; renderLook(); lookBox.scrollTop = top; lookBox.querySelector(`[data-k="${focus}"]`)?.focus({ preventScroll: true }); } };
  const seg = (label, opts, now, pick, id) => h('div', { class: 'seg', role: 'group', 'aria-label': label }, ...opts.map(([v, text]) => h('button', {
    type: 'button', class: v === now ? 'on' : null, 'aria-pressed': String(v === now), 'data-k': `${id}-${v}`, text, onclick: () => pick(v) })));
  let frame = 0;
  const colorField = ([key, label]) => {
    const set = !!mine[key], part = lookSide();
    const input = h('input', { type: 'color', value: mine[key] || shownColor(key), 'aria-label': `${label} color`, 'data-k': `c-${key}`,
      // While you drag in the picker it only repaints, once per frame; it saves when the picker closes.
      oninput: (e) => { setLook(part, key, e.target.value.toLowerCase()); cancelAnimationFrame(frame); frame = requestAnimationFrame(() => { applyPrefs(); lookHint(); }); },
      onchange: (e) => { cancelAnimationFrame(frame); setLook(part, key, e.target.value.toLowerCase()); done(`c-${key}`); } });
    return h('div', { class: 'look-row' }, h('label', {}, input, h('span', { text: label })),
      set ? h('button', { type: 'button', class: 'look-back', text: 'Original', 'aria-label': `Original color for ${label}`, onclick: () => { setLook(part, key, ''); done(`c-${key}`); } }) : '');
  };
  const font = h('select', { 'aria-label': 'Font', 'data-k': 'font', onchange: (e) => { setLook('', 'font', e.target.value); done('font'); } },
    h('option', { value: '', text: 'Original' }), ...Object.entries(CRUMBS_FONTS).map(([k, [label]]) => h('option', { value: k, text: label })), h('option', { value: 'system', text: 'Your device’s font' }));
  font.value = look.font || '';
  const part = (label, ...kids) => h('div', { class: 'look-part' }, h('div', { class: 'menu-cap', text: label }), ...kids);
  lookBox.replaceChildren(
    h('div', { class: 'look-head' }, h('h2', { text: `Customize ${name}` }), h('button', { type: 'button', class: 'icon-btn', title: 'Close', 'aria-label': 'Close', onclick: closeLookEditor }, icon('close'))),
    h('div', { class: 'look-body' },
      part('Colors', seg('Colors for', [['light', 'Day'], ['dark', 'Night']], lookMode, (m) => { lookMode = m; applyPrefs(); renderLook(); lookBox.querySelector(`[data-k="mode-${m}"]`).focus(); }, 'mode'),
        ...LOOK_COLORS.map(colorField), h('p', { class: 'look-hint', hidden: true, text: 'The text is hard to read on these colors.' })),
      part('Font', font),
      ...LOOK_SHAPES.filter(([key]) => key === 'round' || crumbsCan(skin, key)).map(([key, label, opts]) => part(label, seg(label, opts, look[key] || '', (v) => { setLook('', key, v); done(`${key}-${v}`); }, key)))),
    h('div', { class: 'look-foot' },
      h('button', { type: 'button', class: 'btn', disabled: Object.keys(look).length || palette !== comesWith ? null : true, text: 'Reset style', onclick: () => {
        putLook(skin, null);
        prefs.palette = comesWith;
        done('mode-' + lookMode);
        toast(`${name} is back to its original look`, { label: 'Undo', fn: () => { putLook(skin, look); if (prefs.skin === skin) prefs.palette = palette; savePrefs(); applyPrefs(); if (!lookBox.hidden) renderLook(); } });
      } }),
      h('button', { type: 'button', class: 'btn primary', text: 'Done', onclick: closeLookEditor })));
  lookHint();
}
addEventListener('keydown', (e) => {
  if (e.key !== 'Escape' || lookBox.hidden || document.querySelector('dialog[open]')) return;
  e.stopPropagation();
  closeLookEditor();
}, true);
