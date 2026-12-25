// The parts of the Dashboard style that need more than CSS: tabs and folder
// chips under the header, a list of what needs attention, and folder buttons in
// Uncategorized. Loaded after app.js, which calls skinRefresh() whenever the
// crumbs on screen change. The other styles use none of it.

const isUncat = (b) => !b.folderId || !S.fmap.has(b.folderId);
const plural = (n) => `${n} crumb${n === 1 ? '' : 's'}`;
// Every folder, subfolders right below their parent.
function folderList(parent = 0, out = []) {
  for (const f of S.kids.get(parent) || []) { out.push(f); folderList(f.id, out); }
  return out;
}
const moveTo = (ids, folderId) => bulk('move', { folderId }, ids);

const skinTop = h('section', { id: 'skin-top', hidden: true });
const skinNav = h('nav', { id: 'skin-nav', 'aria-label': 'Views', hidden: true });
$('#main').prepend(skinTop);
$('#main').before(skinNav);

// ---------- filing a crumb from its card ----------

function fileSelect(b) {
  const f = S.fmap.get(b.folderId);
  const none = f ? 'Uncategorized' : 'Move to a folder';
  const sel = h('select', { class: 'file-pick' + (f ? '' : ' none'), 'aria-label': `Folder of ${b.name}` },
    h('option', { value: f ? String(f.id) : '', text: f ? f.name : none }));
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
function fileControls(on) {
  const key = JSON.stringify(S.folders); // new, renamed or recolored folders: draw the buttons again
  for (const [id, el] of cards) {
    const old = el.querySelector(':scope > .file-bar');
    if (!on || el.hidden) { old?.remove(); continue; }
    if (old && old.key === key) continue;
    old?.remove();
    const b = S.list.find((x) => x.id === id);
    if (!b) continue;
    const bar = h('div', { class: 'file-bar' }, fileButtons(b));
    bar.key = key;
    el.append(bar);
  }
}

// ---------- tabs and folder chips ----------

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

// ---------- what needs attention, on Home ----------

function renderTodos(on) {
  const rows = [];
  if (on && S.view === null && !S.q.trim() && !homeEdit) {
    const loose = S.list.filter(isUncat).length, broken = S.list.filter((b) => b.link === 2).length, dupes = duplicateIds().size;
    const row = (ic, title, text, label, view) => h('div', { class: 'todo' }, icon(ic), h('div', {}, h('strong', { text: title }), h('p', { class: 'muted small', text })),
      h('button', { type: 'button', class: 'btn small', text: label, onclick: () => selectView(view) }));
    rows.push(...[
      loose ? row('inbox', `${plural(loose)} without a folder`, 'Give each one a place', 'Sort', 0) : null,
      broken ? row('alert', `${broken} broken link${broken === 1 ? '' : 's'}`, 'The page didn’t answer', 'Check', 'broken') : null,
      dupes ? row('copy', `${plural(dupes)} saved twice`, 'Keep one of each', 'Look', 'dupes') : null,
    ].filter(Boolean));
  }
  skinTop.replaceChildren(rows.length ? h('div', { class: 'todos' }, ...rows) : '');
  skinTop.hidden = !rows.length;
}

// ---------- everything together ----------

function skinRefresh() {
  const on = prefs.skin === 'dashboard';
  const y = scrollY;
  document.documentElement.dataset.view = S.view === null ? 'home' : S.view === 0 ? 'uncat' : 'other';
  fileControls(on && S.view === 0);
  renderNav(on);
  renderTodos(on);
  styleRefresh(); // styles.js
  if (typeof phoneRefresh === 'function') phoneRefresh(); // phone.js, loaded last
  if (y === 0 && scrollY) scrollTo(0, 0); // things added on top shouldn't push the page down
}

// The first crumbs can arrive before this file has run.
if (cards.size || S.folders.length) skinRefresh();
