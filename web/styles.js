// What the newer app styles need beyond CSS (styles.css): the menu in the header,
// the icon bar, and the pieces around the crumbs in Mail, Table, Timeline, Reader,
// Start page and Album. Also the pictures in the style picker. skins.js calls
// styleRefresh() whenever the crumbs on screen change.

const styleNow = () => STYLES[prefs.skin];
// Mail's page on the right and Two columns' icon bar need room.
const WIDE_MQ = matchMedia('(min-width: 1000px)');
WIDE_MQ.addEventListener('change', () => { if (styleNow().home) filterGrid(); });
const ownGrid = (skin) => prefs.skin === skin && prefs.layout === 'grid';

const styleNav = h('nav', { id: 'style-nav', 'aria-label': 'Views', hidden: true });
const styleRail = h('nav', { id: 'style-rail', 'aria-label': 'Views', hidden: true });
const styleHello = h('h1', { id: 'style-hello', hidden: true });
const tableBar = h('div', { id: 'table-bar', hidden: true });
const tableHead = h('div', { id: 'table-head', hidden: true });
const pane = h('aside', { id: 'style-pane', 'aria-label': 'The chosen crumb', hidden: true });
$('#sidebar').before(styleRail);
$('#main').prepend(styleHello);
$('#grid').before(tableBar, tableHead);
$('#main').append(pane);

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
  const nav = styleNow().nav, st = prefs.skin;
  const on = nav === 'bar' || nav === 'tabs';
  styleNav.hidden = !on;
  if (!on) return;
  // In the header itself, or as a row of its own below it.
  if (nav === 'bar') { if (styleNav.previousElementSibling !== $('.brand')) $('.brand').after(styleNav); }
  else if (styleNav.nextElementSibling !== $('#main')) $('#main').before(styleNav);
  const loose = S.list.filter(isUncat).length;
  const home = goBtn('sn-item', null, S.view === null, st === 'tabs' ? icon('home') : null, 'Home');
  const uncat = goBtn('sn-item', 0, S.view === 0, st === 'tabs' ? icon('inbox') : null, 'Uncategorized', nav === 'tabs' && loose ? countOf(loose) : null);
  dropBookmarksOn(uncat, (ids) => moveTo(ids, null));
  const isTag = typeof S.view === 'string' && S.view.startsWith('tag:');
  const parts = [home, uncat];
  if (nav === 'tabs') {
    for (const f of S.kids.get(0) || []) {
      const el = goBtn('sn-item', f.id, S.view > 0 && subtree(f.id).has(S.view), st === 'tabs' ? colorDot(f.color) : null, f.name);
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

// ---------- Mail: a click shows the crumb on the right ----------

let paneId = null, paneFor = null;
const paneOn = () => ownGrid('mail') && WIDE_MQ.matches && !homeEdit && !$('#grid').hidden;
const paneCrumb = () => [...S.list, ...S.trash].find((b) => b.id === paneId);

function renderPane() {
  const on = paneOn(), list = on ? visibleCards() : [];
  $('#main').classList.toggle('with-pane', on);
  pane.hidden = !on;
  if (on && !list.some((el) => Number(el.dataset.id) === paneId)) paneId = list.length ? Number(list[0].dataset.id) : null;
  for (const el of $('#grid').querySelectorAll('.reading')) el.classList.remove('reading');
  if (!on) { paneFor = null; return; }
  cards.get(paneId)?.classList.add('reading');
  const b = paneCrumb();
  if (b && b === paneFor) return; // the same crumb: keep the text where it was scrolled to
  paneFor = b || null;
  if (!b) { pane.replaceChildren(h('p', { class: 'pane-none muted', text: 'Nothing to show here.' })); return; }
  const f = S.fmap.get(b.folderId);
  const act = (ic, label, fn, on2) => h('button', { type: 'button', class: 'icon-btn' + (on2 ? ' on' : ''), title: label, 'aria-label': label, onclick: fn }, icon(ic));
  const go = { href: b.url, target: prefs.newTab ? '_blank' : null, rel: 'noopener noreferrer' };
  const folder = h('button', { type: 'button', class: 'pane-folder', text: f ? f.name : 'Uncategorized', onclick: () => selectView(f ? f.id : 0) });
  if (f?.color) folder.style.setProperty('--fc', f.color);
  const text = h('div', { class: 'copy-text pane-text' });
  pane.replaceChildren(
    h('div', { class: 'pane-bar' }, folder, h('span', { class: 'spacer' }),
      ...(b.deleted ? [act('restore', 'Restore', () => restoreBookmark(b))] : [
        act('star', b.pinned ? 'Remove from favorites' : 'Add to favorites', () => bulk(b.pinned ? 'unpin' : 'pin', {}, [b.id]), b.pinned),
        act('edit', 'Edit', () => openEditor(b)),
        act('trash', 'Move to the trash', () => bulk('trash', {}, [b.id]))]),
      h('a', { class: 'btn primary', ...go, text: 'Open' })),
    b.thumb ? h('a', { class: 'pane-pic', ...go, tabindex: '-1', 'aria-hidden': 'true' }, h('img', { src: b.thumb, alt: '', decoding: 'async' })) : '',
    h('h1', {}, h('a', { ...go, text: b.name || b.url })),
    h('p', { class: 'muted pane-sub' }, [hostOf(b.url), b.created ? `added ${shortDate(b.created)}` : '', ...(b.tags || []).map((t) => '#' + t)].filter(Boolean).join(' · ')),
    b.link === 2 ? h('p', { class: 'pane-warn', text: b.linkError ? `This link seems broken: ${b.linkError}` : 'This link seems broken.' }) : '',
    b.description ? h('p', { class: 'pane-desc', text: b.description }) : '',
    text);
  pane.scrollTop = 0;
  if (b.copied) {
    api('GET', `/api/bookmarks/${b.id}/copy`).then((c) => { if (paneFor === b) text.replaceChildren(h('h4', { class: 'pane-cap', text: 'Saved text of the page' }), ...renderMarkdown(c.text)); }).catch(() => {});
  } else if (!b.deleted) {
    text.append(h('button', { type: 'button', class: 'btn small', text: 'Save the page’s text', onclick: () => saveCopyNow(b) }));
  }
}
$('#grid').addEventListener('click', (e) => {
  const link = e.target.closest('.card-link');
  if (!link || !paneOn() || S.sel.size || e.ctrlKey || e.metaKey || e.shiftKey) return; // with Ctrl or Cmd it still opens
  e.preventDefault();
  e.stopPropagation();
  paneId = Number(link.closest('.card').dataset.id);
  renderPane();
}, true);
$('#grid').addEventListener('dblclick', (e) => {
  if (!paneOn() || S.sel.size || !e.target.closest('.card-link')) return;
  pane.querySelector('.pane-bar .btn.primary')?.click();
});

// ---------- everything together ----------

function styleRefresh() {
  renderStyleNav();
  renderRail();
  renderHello();
  renderTable();
  renderDays();
  renderLead();
  renderPane();
}

// ---------- the style picker (Settings → Appearance) ----------

// A small drawing of each style. x, y, w, h in a 96 × 60 picture.
function styleArt(art) {
  const [menu, body] = art.split(' ');
  const out = [];
  const r = (x, y, w, ht, cls = 'a', rx = 1.5) => out.push(`<rect class="${cls}" x="${x}" y="${y}" width="${w}" height="${ht}" rx="${rx}"/>`);
  let x = 5, y = 14;
  if (menu === 'side' || menu === 'rail') {
    r(0, 0, menu === 'rail' ? 32 : 24, 60, 's', 0);
    if (menu === 'rail') { r(0, 0, 9, 60, 't', 0); for (const [i, c] of ['p', 'a', 'a', 'a'].entries()) r(2.5, 6 + i * 8, 4, 4, c); }
    const at = menu === 'rail' ? 13 : 4;
    for (let i = 0; i < 6; i++) r(at, 7 + i * 7, i % 2 ? 11 : 15, 3, i || menu === 'rail' ? 'a' : 'p');
    x = menu === 'rail' ? 36 : 28;
    r(x, 5, 20, 4, 't'); r(83, 5, 8, 4, 'p');
  } else if (menu === 'float') { r(14, 4, 68, 7, 't', 3.5); r(17, 6, 8, 3); r(28, 6, 7, 3); r(38, 6, 7, 3); r(72, 6, 7, 3, 'p'); x = 14; y = 15; } else {
    r(5, 5, 8, 3); for (let i = 0; i < 3; i++) r(17 + i * 9, 5, 7, 3); r(83, 4.5, 8, 4, 'p');
    if (menu === 'tabs') { for (let i = 0; i < 5; i++) r(5 + i * 13, 12, 12, 5, i ? 't' : 's', 1); y = 20; }
  }
  const w = (menu === 'float' ? 82 : 91) - x;
  const grid = (cols, rows, top, ht, gap = 3, cls = 'c') => { const cw = (w - gap * (cols - 1)) / cols; for (let i = 0; i < cols * rows; i++) r(x + (i % cols) * (cw + gap), top + Math.floor(i / cols) * (ht + gap), cw, ht, cls); };
  const lines = (n, top, step, left = x, len = w) => { for (let i = 0; i < n; i++) r(left, top + i * step, i % 3 === 1 ? len * .8 : len, 2.4); };
  switch (body) {
    case 'cards': grid(3, 3, y, 12); break;
    case 'wide': grid(2, 4, y, 8); break;
    case 'rows': for (let i = 0; i < 7; i++) { r(x, y + i * 6.4, 5, 4, 'c'); r(x + 8, y + 1 + i * 6.4, (w - 8) * (i % 2 ? .7 : .9), 2); } break;
    case 'hero': r(x, y, w * .55, 18, 'c'); r(x + w * .6, y + 5, w * .35, 3); r(x + w * .6, y + 11, w * .2, 3, 'p'); grid(3, 1, y + 22, 14); break;
    case 'start': r(28, 15, 40, 3); r(20, 22, 56, 6, 't', 3); grid(5, 1, 32, 7, 3, 't'); grid(4, 1, 43, 12); break;
    case 'mail': lines(6, y, 7, x, 20); r(x + 24, y, w - 24, 20, 'c'); r(x + 24, y + 24, w - 34, 3.5, 'a'); r(x + 24, y + 30, w - 24, 2); r(x + 24, y + 34, w - 28, 2); break;
    case 'table': r(x, y - 1, w, 4, 't'); for (let i = 0; i < 6; i++) { r(x, y + 6 + i * 6.2, w * .4, 2.4, i === 2 ? 'p' : 'a'); r(x + w * .48, y + 6 + i * 6.2, w * .2, 2.4); r(x + w * .75, y + 6 + i * 6.2, w * .2, 2.4); } break;
    case 'line': for (let i = 0; i < 3; i++) { r(x + 10, y + i * 14, 14, 10, 'c'); r(x + 27, y + 2 + i * 14, 22, 2.4); r(x + 27, y + 6 + i * 14, 16, 2); } break;
    case 'read': r(x, y, 48, 26, 'c'); r(x, y + 30, 44, 4); r(x, y + 37, 34, 2.4); lines(6, y, 7, x + 54, 30); break;
    case 'wall': { const hs = [[18, 12, 10], [11, 20, 9], [22, 14, 4], [14, 9, 17]], cw = (w - 9) / 4; hs.forEach((col, i) => { let t = y; for (const ht of col) { r(x + i * (cw + 3), t, cw, ht, 'c'); t += ht + 2.5; } }); break; }
    case 'cinema': out.length = 0; r(0, 0, 96, 32, 'c', 0); r(5, 5, 8, 3); r(17, 5, 7, 3); r(27, 5, 7, 3); r(5, 15, 28, 4); r(5, 23, 10, 4, 'p'); grid(6, 2, 36, 9); break;
    case 'posters': grid(2, 2, y, 19); r(x + 3, y + 13, 14, 2.4); r(x + 36, y + 13, 14, 2.4); r(x + 3, y + 35, 14, 2.4); r(x + 36, y + 35, 14, 2.4); break;
    case 'mosaic': r(5, y, 30, 27, 'c'); r(38, y, 34, 12, 'c'); r(75, y, 16, 12, 'c'); r(38, y + 15, 15, 12, 'c'); r(56, y + 15, 35, 12, 'c'); r(5, y + 30, 15, 12, 'c'); r(23, y + 30, 30, 12, 'c'); r(56, y + 30, 35, 12, 'c'); break;
    case 'album': grid(3, 2, y, 5, 3, 't'); grid(4, 2, y + 18, 13); break;
    case 'bento': r(5, y, 19, 12, 't'); r(27, y, 42, 12, 't'); r(72, y, 19, 12, 'p'); r(5, y + 15, 42, 15, 'c'); r(50, y + 15, 19, 15, 't'); r(72, y + 15, 19, 15, 't'); r(5, y + 33, 42, 9, 't'); r(50, y + 33, 41, 9, 't'); break;
    case 'chart': r(x, y, w, 20, 't'); for (let i = 0; i < 8; i++) r(x + 22 + i * 5, y + 17 - [5, 8, 6, 11, 9, 13, 10, 15][i], 3.4, [5, 8, 6, 11, 9, 13, 10, 15][i], i === 7 ? 'p' : 'a', .8); r(x + 4, y + 8, 13, 7); grid(3, 1, y + 23, 18, 3, 't'); break;
  }
  return out.join('');
}
function renderStylePicker() {
  const box = $('#set-skin');
  if (box.firstChild) return;
  const groups = new Map();
  for (const [k, s] of Object.entries(STYLES)) { if (!groups.has(s.group)) groups.set(s.group, []); groups.get(s.group).push([k, s]); }
  box.append(...[...groups].map(([name, list]) => h('div', { class: 'style-group' }, h('div', { class: 'menu-cap', text: name }),
    h('div', { class: 'style-row' }, ...list.map(([k, s]) => {
      const pic = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      pic.setAttribute('viewBox', '0 0 96 60');
      pic.setAttribute('aria-hidden', 'true');
      pic.dataset.palette = s.pal || 'midnight';
      pic.innerHTML = styleArt(s.art);
      return h('button', { type: 'button', 'data-v': k }, pic, h('strong', { text: s.name }), h('span', { text: s.note }));
    })))));
}
$('#set-palette-styles').append(...Object.values(STYLES).filter((s) => s.home).map((s) => h('option', { value: s.pal, text: s.name })));
