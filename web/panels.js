// Looks for the Home panels (Settings → Appearance → Home panels, or while editing
// Home): Quiet, Pictures, Overview and Tabs. "Original" is the look an app style
// brings along; Classic has none and uses Pictures until another one is picked.
// Only functions here: app.js, which loads after this file, builds Home with them.

const PANEL_LOOKS = { quiet: 'Quiet', pictures: 'Pictures', overview: 'Overview', tabs: 'Tabs', original: 'Original' };
const looksHere = () => Object.keys(PANEL_LOOKS).filter((k) => k !== 'original' || prefs.skin !== 'classic');
// Each app style remembers its own choice.
function panelLook() {
  const v = prefs.panelLook?.[prefs.skin];
  if (looksHere().includes(v)) return v;
  return prefs.skin === 'classic' ? 'pictures' : STYLES[prefs.skin].look || 'original';
}
function setPanelLook(v) {
  prefs.panelLook = { ...prefs.panelLook, [prefs.skin]: v };
  savePrefs();
  filterGrid();
}

function shortAge(sec) {
  const d = Math.floor((Date.now() / 1000 - (sec || 0)) / 86400);
  if (!sec) return '';
  if (d < 1) return 'today';
  if (d < 14) return `${d} d`;
  if (d < 60) return `${Math.floor(d / 7)} wk`;
  return d < 730 ? `${Math.floor(d / 30.4)} mo` : `${Math.floor(d / 365)} y`;
}
// In the Pictures look these are a row of pictures instead of a list.
const picRow = (id) => id === 'newest' || (id === 'uncat' && prefs.skin === 'cinema') || (id === 'rediscover' && prefs.skin === 'album');
const tint = (el, color) => { if (color) el.style.setProperty('--c', color); return el; };

// ---------- crumbs: newest, favorites, rediscover ----------

function crumbRows(id, list, look) {
  const row = (b, cls, ...kids) => tint(h('a', { class: cls, href: b.url, target: prefs.newTab ? '_blank' : null, rel: 'noopener noreferrer', title: b.name || b.url }, ...kids),
    S.fmap.get(b.folderId)?.color);
  const letter = (b) => h('span', { class: 'p-letter', text: firstLetter(b.name || hostOf(b.url)) });
  const mark = (b) => (b.icon ? h('span', { class: 'p-letter' }, h('img', { src: b.icon, alt: '', loading: 'lazy' })) : letter(b));
  const thumb = (b) => (b.thumb ? h('img', { class: 'p-thumb', src: b.thumb, alt: '', loading: 'lazy', decoding: 'async' }) : h('span', { class: 'p-thumb p-letter', text: firstLetter(b.name || hostOf(b.url)) }));
  const name = (b) => h('span', { class: 'p-name', text: b.name || b.url });
  const sub = (t, cls = '') => h('span', { class: 'p-sub ' + cls, text: t });
  if (look === 'pictures' && picRow(id)) {
    return [h('div', { class: 'p-pics' }, ...list.map((b) => row(b, 'p-pic', thumb(b), name(b), sub([shortAge(b.created), hostOf(b.url)].filter(Boolean).join(' · ')))))];
  }
  return list.slice(0, 5).map((b) => {
    if (look === 'pictures') return row(b, 'p-row', thumb(b), h('span', { class: 'p-two' }, name(b), sub(hostOf(b.url))));
    if (look === 'overview') return row(b, 'p-row', h('i', { class: 'p-dot' }), name(b), sub(hostOf(b.url), 'p-host'), sub(shortAge(b.created), 'p-age'));
    if (look === 'tabs') return row(b, 'p-row', mark(b), name(b), sub(S.fmap.get(b.folderId)?.name || 'Uncategorized', 'p-host'), sub(shortAge(b.created), 'p-age'));
    return row(b, 'p-row', mark(b), h('span', { class: 'p-two' }, name(b), sub(hostOf(b.url))), sub(shortAge(b.created), 'p-age'));
  });
}

// ---------- spotlight: the newest crumb with a picture, large ----------

function spotlight(cls) {
  const list = [...S.list].sort((a, b) => (b.created || 0) - (a.created || 0));
  const b = list.find((x) => x.thumb) || list[0];
  if (!b) return h('div', { class: cls + ' spot none' }, h('p', { class: 'muted', text: 'No crumbs yet. Hit “Add” and drop your first one.' }));
  const go = { href: b.url, target: prefs.newTab ? '_blank' : null, rel: 'noopener noreferrer' };
  const f = S.fmap.get(b.folderId);
  return tint(h('div', { class: cls + ' spot' },
    h('a', { class: 'spot-pic', ...go, tabindex: '-1', 'aria-hidden': 'true' }, b.thumb ? h('img', { src: b.thumb, alt: '', decoding: 'async' }) : h('span', { class: 'p-letter', text: firstLetter(b.name || hostOf(b.url)) })),
    h('div', { class: 'spot-body' },
      h('span', { class: 'spot-cap', text: 'Newest crumb' }),
      h('h3', {}, h('a', { ...go, text: b.name || b.url })),
      b.description ? h('p', { text: b.description }) : null,
      h('span', { class: 'spot-sub' }, f ? h('b', { text: f.name }) : null, hostOf(b.url)),
      h('div', { class: 'spot-acts' },
        h('a', { class: 'btn primary', ...go, text: 'Open' }),
        h('button', { type: 'button', class: 'btn', 'aria-pressed': String(!!b.pinned), onclick: () => bulk(b.pinned ? 'unpin' : 'pin', {}, [b.id]) }, icon('star'), b.pinned ? 'Favorite' : 'Add to favorites')))), f?.color);
}

// ---------- counts: folders, tags, sites ----------

// items: { label, n, fn, color, folder }
function countRows(id, items, look) {
  const btn = (it, cls, ...kids) => tint(h('button', { type: 'button', class: cls, title: it.label, onclick: it.fn }, ...kids), it.color);
  const name = (it) => h('span', { class: 'p-name', text: it.label });
  const num = (it) => h('span', { class: 'p-sub p-age', text: String(it.n) });
  const most = Math.max(1, ...items.map((it) => it.n));
  const meter = (it) => { const m = h('span', { class: 'p-meter' }, h('i')); m.firstChild.style.setProperty('width', `${(it.n / most) * 100}%`); return m; };
  const letter = (it) => h('span', { class: 'p-letter small', text: firstLetter(it.label) });

  if (id === 'tags' && look !== 'overview') {
    return [h('div', { class: 'p-chips' }, ...items.map((it) => btn(it, 'p-chip' + (it.color && look === 'pictures' ? ' tinted' : ''), it.label, h('span', { text: String(it.n) }))))];
  }
  if (id === 'sites') {
    if (look === 'pictures') return [h('div', { class: 'p-tiles' }, ...items.slice(0, 4).map((it) => btn(it, 'p-tile', letter(it), h('span', { class: 'p-two' }, name(it), h('span', { class: 'p-sub', text: `${it.n} crumb${it.n === 1 ? '' : 's'}` })))))];
    return items.slice(0, 5).map((it) => btn(it, 'p-row', look === 'overview' ? null : letter(it), name(it), num(it)));
  }
  if (look === 'overview') return items.slice(0, 5).map((it) => btn(it, 'p-row', name(it), meter(it), num(it)));
  if (look === 'tabs') return items.slice(0, 5).map((it) => btn(it, 'p-row p-meter-row', folderIcon(it.folder), name(it), num(it), meter(it)));
  if (look === 'pictures') {
    const share = h('div', { class: 'p-share', 'aria-hidden': 'true' }, ...items.filter((it) => it.n).map((it) => {
      const i = tint(h('i'), it.color);
      i.style.setProperty('flex-grow', String(it.n));
      return i;
    }));
    return [share, ...items.slice(0, 5).map((it) => btn(it, 'p-row', h('i', { class: 'p-dot' }), name(it), num(it)))];
  }
  return items.slice(0, 5).map((it) => btn(it, 'p-row', folderIcon(it.folder), name(it), num(it)));
}

// ---------- the months ----------

function monthBars(months) {
  const most = Math.max(1, ...months.map((m) => m.n));
  return h('div', { class: 'p-months' }, ...months.map((m) => {
    const bar = h('span', { class: 'p-bar' }, h('i'));
    bar.firstChild.style.setProperty('height', `${(m.n / most) * 100}%`);
    return h('div', { class: 'p-month', title: `${m.label}: ${m.n} added` }, h('span', { class: 'p-n', text: m.n ? String(m.n) : '' }), bar, h('span', { class: 'p-l', text: m.label }));
  }));
}

// ---------- placing ----------

// Tabs puts panels that belong together in one box; Overview joins the stats and
// the months. While editing, every panel stands alone so it can be moved or removed.
const TAB_GROUPS = [
  { key: 'lists', ids: ['newest', 'uncat', 'favorites', 'rediscover'] },
  { key: 'counts', ids: ['folders', 'tags', 'sites'] },
];
const TAB_NAMES = { newest: 'Newest', uncat: 'Uncategorized', favorites: 'Favorites', rediscover: 'Rediscover', folders: 'Folders', tags: 'Tags', sites: 'Sites' };

function tabBox(group, ids, l) {
  const cur = ids.includes(prefs.panelTabs?.[group.key]) ? prefs.panelTabs[group.key] : ids[0];
  const box = homeBlock(cur, l);
  box.classList.add('p-tabbox', 'p-' + group.key);
  box.querySelector('.panel-head').replaceWith(h('div', { class: 'p-tabs' }, ...ids.map((id) => h('button', {
    type: 'button', class: id === cur ? 'on' : null, 'aria-pressed': String(id === cur), text: TAB_NAMES[id],
    onclick: () => {
      prefs.panelTabs = { ...prefs.panelTabs, [group.key]: id };
      savePrefs();
      const next = tabBox(group, ids, l);
      box.replaceWith(next);
      next.querySelector('.p-tabs .on').focus();
    },
  }))));
  return box;
}
function overviewBox(l) {
  const box = homeBlock('stats', l), added = homeBlock('added', l);
  const tiles = [...box.children];
  const month = added.querySelector('.panel-head .muted');
  if (month) month.className = 'p-sub';
  return h('div', { class: 'pnl p-hero' },
    h('div', { class: 'p-hero-top' }, h('div', { class: 'p-hero-n' }, tiles[0] || null, month), added.querySelector('.p-months')),
    tiles.length > 1 ? h('div', { class: 'pstats' }, ...tiles.slice(1)) : null);
}

function placeLook(into, ids, l, look) {
  if (prefs.skin === 'bento' && !homeEdit) {
    if (ids.length) into.append(h('div', { class: 'bento' }, ...ids.map((id) => { const el = homeBlock(id, l); el.classList.add('b-' + id); return el; })));
    return;
  }
  const done = new Set();
  let row = null;
  const put = (el, full) => {
    if (full) { row = null; into.append(el); return; }
    if (!row) { row = h('div', { class: 'pnls' }); into.append(row); }
    row.append(el);
  };
  for (const id of ids) {
    if (done.has(id)) continue;
    if (!homeEdit && look === 'overview' && (id === 'stats' || id === 'added') && ids.includes('stats') && ids.includes('added')) {
      done.add('stats').add('added');
      put(overviewBox(l), true);
      continue;
    }
    if (!homeEdit && look === 'tabs') {
      const group = TAB_GROUPS.find((g) => g.ids.includes(id));
      if (group) { // both boxes next to each other, wherever the first of their panels is
        for (const g of [group, ...TAB_GROUPS.filter((x) => x !== group)]) {
          const mine = ids.filter((x) => g.ids.includes(x));
          mine.forEach((x) => done.add(x));
          if (mine.length) put(tabBox(g, mine, l));
        }
        continue;
      }
      if (PANEL_HEADER[id]) {
        const mine = ids.filter((x) => PANEL_HEADER[x]);
        mine.forEach((x) => done.add(x));
        put(h('div', { class: 'pnl p-controls' }, ...mine.map((x) => homeBlock(x, l))), true);
        continue;
      }
    }
    put(homeBlock(id, l), id === 'stats' || id === 'crumbs' || id === 'spotlight' || (picRow(id) && look === 'pictures') || (id === 'added' && look === 'tabs'));
  }
}
