// The parts of an app style that need more than CSS: a preview pane, groups in
// the grid, folder tiles, a tab bar and quick folder pickers. Loaded after
// app.js, which calls skinRefresh() whenever the crumbs on screen change.
// Classic, Studio and Google use none of it.

const SKIN_UI = {
  preview: { pane: true },
  finder: { pane: true },
  fast: { pane: true, group: 'month' },
  shelves: { group: 'folder', hero: true, file: 'uncat' },
  wall: { nav: true, filer: true, file: 'uncat' },
  table: { head: true, file: 'all' },
  dashboard: { nav: true, attention: true, file: 'buttons' },
  folders: { tiles: true, file: 'uncat' },
};
const skinUI = () => SKIN_UI[prefs.skin] || {};
const PANE_MQ = matchMedia('(min-width: 1100px)');
const isUncat = (b) => !b.folderId || !S.fmap.has(b.folderId);
const crumbById = (id) => S.list.find((b) => b.id === id) || S.trash.find((b) => b.id === id);
const plural = (n) => `${n} crumb${n === 1 ? '' : 's'}`;
const topFolders = () => S.kids.get(0) || [];
// Every folder, subfolders right below their parent.
function folderList(parent = 0, out = []) {
  for (const f of S.kids.get(parent) || []) { out.push(f); folderList(f.id, out); }
  return out;
}
const moveTo = (ids, folderId) => bulk('move', { folderId }, ids);

const skinTop = h('section', { id: 'skin-top', hidden: true });
const skinNav = h('nav', { id: 'skin-nav', 'aria-label': 'Views', hidden: true });
const skinPane = h('aside', { id: 'skin-pane', 'aria-label': 'Preview', hidden: true });
$('#main').prepend(skinTop);
$('#main').before(skinNav);
$('#main').after(skinPane);

// ---------- pictures ----------

function crumbPic(b) {
  const host = hostOf(b.url);
  return h('div', { class: 'thumb' }, b.thumb ? h('img', { src: b.thumb, alt: '', loading: 'lazy', draggable: 'false' })
    : searchOf(b.url) ? searchThumb(searchOf(b.url), b.icon)
    : h('div', { class: 'thumb-empty' }, b.icon ? h('img', { src: b.icon, alt: '', loading: 'lazy' }) : h('span', { text: firstLetter(b.name || host) })));
}
function picsOf(f, n) {
  const ids = subtree(f.id);
  return S.list.filter((b) => ids.has(b.folderId)).slice(0, n).map(crumbPic);
}

// ---------- groups in the grid (by month or by folder) ----------

let grouped = false;
function monthOf(b) {
  return new Date((b.created || 0) * 1000).toLocaleString(undefined, { month: 'long', year: 'numeric' });
}
function rootFolder(id) {
  let f = S.fmap.get(id);
  for (let i = 0; f && f.parentId && S.fmap.has(f.parentId) && i < 50; i++) f = S.fmap.get(f.parentId);
  return f;
}
function groupGrid(mode) {
  const all = sorted([...S.list, ...S.trash]);
  const grid = $('#grid');
  if (!mode) {
    if (grouped) grid.replaceChildren(...all.map((b) => cards.get(b.id)));
    grouped = false;
    return;
  }
  const groups = new Map(), rest = [];
  if (mode === 'folder') for (const f of topFolders()) groups.set(f.id, { title: f.name, view: f.id, items: [] });
  for (const b of all) {
    const el = cards.get(b.id);
    if (el.hidden) { rest.push(el); continue; }
    let key, title, view;
    if (mode === 'folder') { const f = b.folderId && rootFolder(b.folderId); key = f ? f.id : 0; title = f ? f.name : 'Uncategorized'; view = key; }
    else { key = title = b.pinned ? 'Favorites' : monthOf(b); }
    if (!groups.has(key)) groups.set(key, { title, view, items: [] });
    groups.get(key).items.push(el);
  }
  grid.replaceChildren(...[...groups.values()].filter((g) => g.items.length).map((g) => h('section', { class: 'group' },
    h('div', { class: 'group-head' }, h('h3', { text: g.title }), h('span', { class: 'muted small', text: String(g.items.length) }),
      g.view !== undefined ? h('button', { type: 'button', class: 'linkish', text: 'Show all', 'aria-label': `Show all in ${g.title}`, onclick: () => selectView(g.view) }) : null),
    h('div', { class: 'group-items' }, ...g.items))), ...rest);
  grouped = true;
}

// ---------- filing a crumb from its card ----------

function fileSelect(b) {
  const f = S.fmap.get(b.folderId);
  const none = f ? 'Uncategorized' : prefs.skin === 'table' ? 'Choose folder' : 'Move to a folder';
  const sel = h('select', { class: 'file-pick' + (f ? '' : ' none'), 'aria-label': `Folder of ${b.name}` },
    h('option', { value: f ? String(f.id) : '', text: f ? f.name : none }));
  if (f && f.color) sel.style.setProperty('--fc', f.color);
  // The full list is only built when it's needed (there can be thousands of rows).
  const fill = () => {
    if (sel.dataset.full) return;
    sel.dataset.full = '1';
    folderOptions(sel, { selected: f ? f.id : null, rootLabel: none });
  };
  sel.addEventListener('pointerdown', fill);
  sel.addEventListener('focus', fill);
  sel.addEventListener('change', () => moveTo([b.id], sel.value ? Number(sel.value) : null));
  return sel;
}
function fileButtons(b) {
  const list = folderList();
  const btns = list.slice(0, 5).map((f) => {
    const el = h('button', { type: 'button', class: 'file-btn-f', title: `Move to ${folderPath(f.id)}`, onclick: () => moveTo([b.id], f.id) }, h('i'), f.name);
    if (f.color) el.style.setProperty('--fc', f.color);
    return el;
  });
  return [...btns, list.length > 5 || !list.length ? fileSelect(b) : null];
}
function fileControls(mode) {
  const uncat = S.view === 0;
  const on = !!mode && S.view !== 'trash' && (mode === 'all' || uncat);
  for (const [id, el] of cards) {
    const old = el.querySelector(':scope > .file-bar');
    if (!on || el.hidden) { old?.remove(); continue; }
    if (old && old.dataset.mode === mode) continue;
    old?.remove();
    const b = crumbById(id);
    if (!b) continue;
    const bar = h('div', { class: 'file-bar' }, mode === 'buttons' ? fileButtons(b) : fileSelect(b));
    bar.dataset.mode = mode;
    el.append(bar);
  }
}

// ---------- tab bar (Wall, Dashboard) ----------

function renderNav(on) {
  skinNav.hidden = !on;
  if (!on) return;
  const tab = (view, label, n) => h('button', { type: 'button', class: 'nav-tab' + (S.view === view ? ' on' : ''), 'aria-current': S.view === view ? 'page' : null, onclick: () => selectView(view) },
    label, n ? h('span', { class: 'count', text: String(n) }) : null);
  const trash = tab('trash', 'Trash', S.trash.length);
  dropBookmarksOn(trash, (ids) => bulk('trash', {}, ids));
  const broken = S.list.filter((b) => b.link === 2).length;
  const chips = folderList().map((f) => {
    const el = h('button', { type: 'button', class: 'nav-chip' + (S.view === f.id ? ' on' : ''), title: folderPath(f.id), onclick: () => selectView(f.id) },
      h('i'), f.name, h('span', { class: 'count', text: String(S.totals.get(f.id) || 0) }));
    if (f.color) el.style.setProperty('--fc', f.color);
    dropBookmarksOn(el, (ids) => moveTo(ids, f.id));
    return el;
  });
  skinNav.replaceChildren(
    h('div', { class: 'nav-tabs' }, tab(null, 'Home'), tab(0, 'Uncategorized', S.list.filter(isUncat).length),
      broken ? tab('broken', 'Broken links', broken) : null, trash),
    chips.length ? h('div', { class: 'nav-chips' }, ...chips) : '');
}

// ---------- above the crumbs: folder tiles, a big title, things to do ----------

function folderTile(f) {
  const inside = (S.kids.get(f.id) || []).length;
  const el = h('button', { type: 'button', class: 'ftile', onclick: () => selectView(f.id) },
    h('span', { class: 'ftile-pics' }, ...picsOf(f, 3)),
    h('strong', { text: f.name }),
    h('span', { class: 'small', text: plural(S.totals.get(f.id) || 0) + (inside ? `, ${inside} folder${inside === 1 ? '' : 's'} inside` : '') }));
  if (f.color) el.style.setProperty('--fc', f.color);
  dropBookmarksOn(el, (ids) => moveTo(ids, f.id));
  return el;
}
function renderTop(ui) {
  const parts = [];
  const plain = !S.q.trim() && !homeEdit;
  if (ui.tiles && plain && (S.view === null || S.view > 0)) {
    const list = S.view ? S.kids.get(S.view) || [] : topFolders();
    if (list.length) parts.push(h('h2', { text: 'Folders' }), h('div', { class: 'ftiles' }, ...list.map(folderTile)));
  }
  if (ui.hero && plain && S.view !== null && S.view !== 'trash') {
    const list = S.list.filter(inView);
    if (list.length) {
      parts.push(h('div', { class: 'hero' },
        h('div', { class: 'hero-pics' + (list.length < 4 ? ' one' : '') }, ...list.slice(0, list.length < 4 ? 1 : 4).map(crumbPic)),
        h('div', {}, h('h2', { text: viewTitle() }),
          h('p', { class: 'muted', text: S.view === 0 ? `${plural(list.length)} without a folder` : plural(list.length) }),
          h('button', { type: 'button', class: 'btn', text: 'Select all', onclick: selectAllVisible }))));
    }
  }
  if (ui.attention && plain && S.view === null) {
    const loose = S.list.filter(isUncat).length, broken = S.list.filter((b) => b.link === 2).length, dupes = duplicateIds().size;
    const row = (ic, title, text, label, view) => h('div', { class: 'todo' }, icon(ic), h('div', {}, h('strong', { text: title }), h('p', { class: 'muted small', text })),
      h('button', { type: 'button', class: 'btn small', text: label, onclick: () => selectView(view) }));
    const rows = [
      loose ? row('inbox', `${plural(loose)} without a folder`, 'Give each one a place', 'Sort', 0) : null,
      broken ? row('alert', `${broken} broken link${broken === 1 ? '' : 's'}`, 'The page didn’t answer', 'Check', 'broken') : null,
      dupes ? row('copy', `${plural(dupes)} saved twice`, 'Keep one of each', 'Look', 'dupes') : null,
    ].filter(Boolean);
    if (rows.length) parts.push(h('div', { class: 'todos' }, ...rows));
  }
  skinTop.replaceChildren(...parts);
  skinTop.hidden = !parts.length;
}

// ---------- the column headings of Table ----------

function renderHead(on) {
  $('#grid > .thead')?.remove();
  if (!on) return;
  const col = (cls, label, key) => {
    if (!key) return h('span', { class: cls, text: label });
    const cur = prefs.sort.key === key;
    return h('button', { type: 'button', class: `${cls}${cur ? ' on' : ''}${cur && prefs.sort.dir === 'desc' ? ' desc' : ''}`, title: `Sort by ${label.toLowerCase()}`, onclick: () => setSort(SORTS.find((s) => s.key === key)) },
      label, cur ? icon('arrowUp') : null);
  };
  $('#grid').prepend(h('div', { class: 'thead' }, col('c-name', 'Name', 'title'), col('c-folder', 'Folder', 'folder'), col('c-tags', 'Tags'), col('c-site', 'Site', 'url'), col('c-date', 'Added', 'created')));
}

// ---------- the pane: the open crumb, or what to do with the selection ----------

let openId = null, paneFor = '';
const paneOn = () => !!skinUI().pane && PANE_MQ.matches && !homeEdit;

function paneFolders(ids, current) {
  const list = folderList();
  return h('div', { class: 'pane-folders' }, ...list.map((f, i) => {
    const el = h('button', { type: 'button', class: 'pane-folder' + (f.id === current ? ' on' : ''), title: folderPath(f.id), disabled: f.id === current, onclick: () => moveTo(ids, f.id) },
      folderIcon(f), h('span', { text: f.name }), i < 9 ? h('kbd', { text: String(i + 1) }) : null);
    return el;
  }), list.length ? null : h('p', { class: 'muted small', text: 'No folders yet. Use “Add” to make one.' }));
}
const paneBtn = (ic, label, fn, on) => h('button', { type: 'button', class: 'icon-btn' + (on ? ' on' : ''), title: label, 'aria-label': label, onclick: fn }, icon(ic));

function paneCrumb(b) {
  const open = h('a', { class: 'btn primary', href: b.url, target: prefs.newTab ? '_blank' : null, rel: 'noopener noreferrer' }, icon('link'), 'Open page');
  const text = h('div', { class: 'pane-text' });
  if (b.copied && !b.deleted) {
    text.append(h('h3', { text: 'Saved text' }), h('p', { class: 'muted small', text: 'Loading…' }));
    api('GET', `/api/bookmarks/${b.id}/copy`)
      .then((c) => text.replaceChildren(h('h3', { text: 'Saved text' }), h('div', { class: 'copy-text' }, ...renderMarkdown(c.text))))
      .catch((err) => text.replaceChildren(h('h3', { text: 'Saved text' }), h('p', { class: 'muted small', text: err.message })));
  }
  const tags = b.tags || [];
  return [
    h('div', { class: 'pane-bar' }, open, h('span', { class: 'spacer' }),
      b.deleted ? paneBtn('restore', 'Restore', () => restoreBookmark(b)) : paneBtn('star', b.pinned ? 'Unfavorite' : 'Favorite', () => bulk(b.pinned ? 'unpin' : 'pin', {}, [b.id]), b.pinned),
      b.deleted ? null : paneBtn('edit', 'Edit', () => openEditor(b)),
      b.deleted ? paneBtn('trash', 'Delete forever', () => deleteForever(b)) : paneBtn('trash', 'Move to the Trash', () => bulk('trash', {}, [b.id])),
      paneBtn('close', 'Close', () => openInPane(null))),
    crumbPic(b),
    h('h2', { text: b.name }),
    h('p', { class: 'muted pane-host', text: `${hostOf(b.url)}, added ${shortDate(b.created)}` }),
    b.description ? h('p', { class: 'pane-note', text: b.description }) : null,
    tags.length ? h('div', { class: 'pane-tags' }, ...tags.map((t) => h('button', { type: 'button', class: 'hash', text: '#' + t, onclick: () => selectView('tag:' + t) }))) : null,
    b.deleted ? null : h('h3', { text: isUncat(b) ? 'Move to a folder' : 'Folder' }),
    b.deleted ? null : paneFolders([b.id], b.folderId),
    text,
  ];
}
function paneSelection(list) {
  const ids = list.map((b) => b.id);
  return [
    h('div', { class: 'pane-bar' }, h('h2', { text: `${plural(list.length)} selected` }), h('span', { class: 'spacer' }),
      paneBtn('tag', 'Add a tag', bulkTag), paneBtn('star', pinLabel(), togglePinSelection), paneBtn('trash', 'Move to the Trash', () => bulk('trash')), paneBtn('close', 'Clear the selection', clearSelection)),
    h('div', { class: 'pane-stack' }, ...list.slice(0, 6).map((b) => h('div', {}, crumbPic(b), h('span', { text: b.name })))),
    list.length > 6 ? h('p', { class: 'muted small', text: `and ${list.length - 6} more` }) : null,
    h('h3', { text: 'Move to a folder' }), paneFolders(ids),
  ];
}
function renderPane() {
  const on = paneOn();
  if (openId != null && (!crumbById(openId) || cards.get(openId)?.hidden)) openId = null;
  const picked = on && S.view !== 'trash' ? selectedCrumbs() : [];
  const b = on && openId != null ? crumbById(openId) : null;
  const root = document.body.classList;
  root.toggle('pane-on', on);
  // With nothing open, Home's stats and panels sit where the pane would be.
  root.toggle('pane-home', on && !b && !picked.length && !$('#home-top').hidden);
  for (const [id, el] of cards) el.classList.toggle('open', !!b && id === openId);
  skinPane.hidden = !on || root.contains('pane-home');
  if (skinPane.hidden) { paneFor = ''; skinPane.replaceChildren(); return; }
  // Redraw only when something changed, so the scroll position and text stay.
  const key = JSON.stringify([prefs.skin, picked.map((x) => x.id), picked.length ? 0 : b, S.folders]);
  if (key === paneFor) return;
  paneFor = key;
  skinPane.scrollTop = 0;
  skinPane.replaceChildren(...(picked.length ? paneSelection(picked) : b ? paneCrumb(b)
    : [h('div', { class: 'pane-none' }, icon('book'), h('p', { text: 'Pick a crumb to see it here.' }), h('p', { class: 'small', text: 'Double-click opens the page.' }))]).filter(Boolean));
}
function openInPane(id) {
  openId = id;
  renderPane();
  if (id != null) cards.get(id)?.scrollIntoView({ block: 'nearest' });
}

// A click shows the crumb in the pane; a double click, or Ctrl / Shift, opens it.
$('#grid').addEventListener('click', (e) => {
  const link = e.target.closest('.card-link');
  if (!link || !paneOn() || S.sel.size || e.button || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
  e.preventDefault();
  e.stopPropagation();
  openInPane(Number(link.closest('.card').dataset.id));
}, true);
$('#grid').addEventListener('dblclick', (e) => {
  const link = e.target.closest('.card-link');
  if (!link || !paneOn() || S.sel.size) return;
  if (prefs.newTab) open(link.href, '_blank', 'noopener,noreferrer'); else location.href = link.href;
});
document.addEventListener('keydown', (e) => {
  if (!paneOn() || e.ctrlKey || e.metaKey || e.altKey || document.querySelector('dialog[open], .dd.open') || $('#app').hidden) return;
  if (/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName)) return;
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
    if (skinPane.contains(document.activeElement)) return; // the pane scrolls
    const ids = visibleIds();
    if (!ids.length) return;
    const at = ids.indexOf(openId);
    e.preventDefault();
    openInPane(ids[at < 0 ? 0 : Math.min(ids.length - 1, Math.max(0, at + (e.key === 'ArrowDown' ? 1 : -1)))]);
  } else if (e.key === 'Escape' && openId != null && !S.sel.size) {
    openInPane(null);
  } else if (/^[1-9]$/.test(e.key) && S.view !== 'trash') {
    const f = folderList()[Number(e.key) - 1];
    const ids = S.sel.size ? [...S.sel] : openId != null ? [openId] : [];
    if (!f || !ids.length) return;
    e.preventDefault();
    if (!S.sel.size) { // the next one opens by itself, so a whole list can be filed with the number keys
      const all = visibleIds(), at = all.indexOf(openId);
      if (S.view === 0) openId = all[at + 1] ?? all[at - 1] ?? null;
    }
    moveTo(ids, f.id);
  }
});
PANE_MQ.addEventListener('change', renderPane);

// ---------- folder panel next to Uncategorized (Wall) ----------

function renderFiler(on) {
  document.querySelector('#skin-filer')?.remove();
  document.body.classList.toggle('filer-on', on);
  if (!on) return;
  $('#main').append(h('aside', { id: 'skin-filer', 'aria-label': 'Folders' }, h('h3', { text: 'Folders' }),
    h('p', { class: 'muted small', text: 'Select crumbs, then click a folder or drag them here.' }),
    ...folderList().map((f) => {
      const el = h('button', { type: 'button', class: 'filer-row', title: folderPath(f.id), onclick: () => (S.sel.size ? moveTo([...S.sel], f.id) : selectView(f.id)) },
        h('span', { class: 'filer-pics' }, ...picsOf(f, 2)), h('span', {}, h('strong', { text: f.name }), h('span', { class: 'muted small', text: plural(S.totals.get(f.id) || 0) })));
      dropBookmarksOn(el, (ids) => moveTo(ids, f.id));
      return el;
    }),
    h('button', { type: 'button', class: 'btn', onclick: () => runAction('add-folder') }, icon('plus'), 'New folder')));
}

// ---------- everything together ----------

function skinRefresh() {
  const ui = skinUI();
  const y = scrollY;
  const searching = !!S.q.trim();
  const v = S.view;
  document.documentElement.dataset.view = v === null ? 'home' : v === 0 ? 'uncat' : v === 'trash' ? 'trash' : 'other';
  const byMonth = ui.group === 'month' && prefs.sort.key === 'created' && v !== 'trash' && v !== 'dupes' && !searching;
  const byFolder = ui.group === 'folder' && v === null && !searching;
  groupGrid(byMonth ? 'month' : byFolder ? 'folder' : null);
  document.documentElement.toggleAttribute('data-shelved', byFolder);
  renderHead(!!ui.head);
  fileControls(ui.file);
  renderNav(!!ui.nav);
  renderTop(ui);
  document.body.classList.toggle('hero-on', !!skinTop.querySelector('.hero'));
  renderFiler(!!ui.filer && v === 0 && S.folders.length > 0);
  renderPane();
  if (y === 0 && scrollY) scrollTo(0, 0); // things added on top shouldn't push the page down
}

// The first crumbs can arrive before this file has run.
if (cards.size || S.folders.length) skinRefresh();
