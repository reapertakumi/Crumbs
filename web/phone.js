// The four layouts for phones: the bar at the bottom, the folder chips, the round Add button
// and swiping a row. The looks are in phone.css; app.js calls phoneRefresh() whenever the
// crumbs on screen or the settings change. Does nothing on wide screens.

const PHONES = {
  bar: ['Bottom bar', 'Home, Folders, Add, Search and You within thumb reach'],
  dock: ['Search at the bottom', 'Menu, search and Add in one bar, folders on top'],
  compact: ['Compact list', 'The most crumbs per screen. Swipe a row for quick actions'],
  menu: ['Side menu', 'Menu, search and Add at the top'],
};
const phoneBar = h('nav', { id: 'phone-bar', 'aria-label': 'Main' });
const phoneChips = h('nav', { id: 'phone-chips', 'aria-label': 'Folders' });
const phoneAdd = h('button', { type: 'button', id: 'phone-add', 'aria-label': 'Add bookmark', onclick: () => openEditor() }, icon('plus'));
const phoneYou = h('dialog', { id: 'phone-you', 'aria-label': 'You' });
const phoneAvatar = h('button', { type: 'button', id: 'phone-you-btn', 'aria-label': 'You', onclick: () => openYou() });
$('#main').before(phoneChips);
$('#app').append(phoneBar, phoneAdd);
$('.top-right').after(phoneAvatar);
document.body.append(phoneYou);
phoneYou.addEventListener('click', (e) => { if (e.target === phoneYou || e.target.closest('button')) phoneYou.close(); });

const phoneNow = () => document.documentElement.dataset.phone || '';
const sideOpen = () => document.body.classList.contains('side-open');

function openYou() {
  // the profile menu itself, moved into a window
  phoneYou.replaceChildren($('#me-menu'));
  if (!phoneYou.open) phoneYou.showModal();
}
phoneYou.addEventListener('close', () => { $('#me-dd').append($('#me-menu')); drawPhoneBar(); });

let phoneDrawn = '';
function drawPhoneBar() {
  const kind = phoneNow();
  if (kind !== phoneDrawn) {
    phoneDrawn = kind;
    const btn = (name, ic, label, fn, cls = '') => h('button', { type: 'button', class: cls, 'data-p': name, 'aria-label': label, onclick: fn }, h('i', {}, icon(ic)), cls ? null : label);
    phoneBar.replaceChildren(...(kind === 'bar' ? [
      btn('home', 'home', 'Home', () => { setSidebar(false); if (S.view === null && !S.q) scrollTo({ top: 0, behavior: prefs.reduceMotion ? 'auto' : 'smooth' }); phoneSearchOff(); selectView(null); }),
      btn('folders', 'folder', 'Folders', () => setSidebar(!sideOpen())),
      btn('add', 'plus', 'Add bookmark', () => openEditor(), 'add'),
      btn('search', 'search', 'Search', () => { setSidebar(false); if (S.view !== null) selectView(null); $('#q').focus(); }),
      btn('you', 'user', 'You', openYou),
    ] : kind === 'dock' ? [
      h('button', { type: 'button', 'aria-label': 'Menu', onclick: () => setSidebar(true) }, icon('menu')),
      h('button', { type: 'button', class: 'add', 'aria-label': 'Add bookmark', onclick: () => openEditor() }, icon('plus')),
    ] : []));
    setSidebar(sideOpen() && wide(), false);
    if (kind !== 'compact') for (const el of cards.values()) closeSwipe(el, true);
  }
  if (kind !== 'bar') return;
  const at = phoneYou.open ? 'you' : sideOpen() ? 'folders' : $('#search').classList.contains('open') || S.q ? 'search' : S.view === null ? 'home' : 'folders';
  for (const b of phoneBar.children) {
    b.classList.toggle('on', b.dataset.p === at);
    if (b.dataset.p === at) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
  }
}
function phoneSearchOff() {
  const q = $('#q');
  if (q.value) { q.value = ''; q.dispatchEvent(new Event('input', { bubbles: true })); }
  q.blur();
}
new MutationObserver(drawPhoneBar).observe(document.body, { attributes: true, attributeFilter: ['class'] });
new MutationObserver(drawPhoneBar).observe($('#search'), { attributes: true, attributeFilter: ['class'] });
new MutationObserver(drawPhoneBar).observe(phoneYou, { attributes: true, attributeFilter: ['open'] });

function drawChips() {
  if (phoneNow() !== 'dock') { phoneChips.replaceChildren(); return; }
  // the chip of the top folder of the one you're in
  let top = S.fmap.get(S.view);
  for (let i = 0; top && S.fmap.get(top.parentId) && i < 40; i++) top = S.fmap.get(top.parentId);
  const chip = (label, on, view, color) => {
    const el = h('button', { type: 'button', class: on ? 'on' : '', 'aria-current': on ? 'page' : null, onclick: () => selectView(view) }, color === undefined ? null : h('i'), label);
    if (color) el.style.setProperty('--fc', color);
    return el;
  };
  const loose = S.list.filter((b) => !b.folderId || !S.fmap.has(b.folderId)).length;
  phoneChips.replaceChildren(...[chip('Home', S.view === null, null), loose ? chip(`To sort ${loose}`, S.view === 0, 0) : null,
    ...(S.kids.get(0) || []).map((f) => chip(f.name, top?.id === f.id, f.id, f.color || ''))].filter(Boolean));
  const on = phoneChips.querySelector('.on');
  if (on) phoneChips.scrollLeft = on.offsetLeft - 60;
}

function phoneRefresh() {
  drawPhoneBar();
  drawChips();
  phoneAvatar.replaceChildren(S.me ? avatarEl(S.guest ? { ...S.me, guest: true } : S.me) : '');
}
matchMedia(PHONE_QUERY).addEventListener('change', () => { applyPrefs(); layoutHeader(); phoneRefresh(); });

// The search box at the bottom stays above the keyboard.
if (window.visualViewport) {
  const kb = () => {
    const gap = phoneNow() === 'dock' ? innerHeight - visualViewport.height - visualViewport.offsetTop : 0;
    document.documentElement.style.setProperty('--kb', (gap > 80 ? Math.round(gap) : 0) + 'px');
  };
  visualViewport.addEventListener('resize', kb);
  visualViewport.addEventListener('scroll', kb);
}

// ---------- compact list: swipe a row to the left ----------

const SWIPE = 204;
let swipedEl = null;
function closeSwipe(el, now) {
  if (!el || (!el.classList.contains('swiped') && !el.classList.contains('swiping'))) return;
  el.classList.remove('swiped', 'swiping');
  if (swipedEl === el) swipedEl = null;
  el.style.transition = now ? '' : 'transform .2s cubic-bezier(.2,.8,.2,1)';
  el.style.transform = '';
  const acts = el.querySelector('.swipe-acts');
  setTimeout(() => { el.style.transition = ''; if (!el.classList.contains('swiped') && !el.classList.contains('swiping')) acts?.remove(); }, now ? 0 : 220);
}
function swipeActs(el) {
  if (el.querySelector('.swipe-acts')) return;
  const b = S.list.find((x) => x.id === Number(el.dataset.id));
  if (!b) return;
  const act = (ic, label, fn) => h('button', { type: 'button', onclick: () => { closeSwipe(el); fn(); } }, icon(ic), label);
  el.append(h('div', { class: 'swipe-acts' },
    act('star', b.pinned ? 'Unstar' : 'Star', () => bulk(b.pinned ? 'unpin' : 'pin', {}, [b.id])),
    act('folder', 'Move', () => { clearSelection(); toggleSelect(b.id); bulkMove(); }),
    act('trash', 'Trash', () => trashBookmark(b))));
}
{
  let el = null, x = 0, y = 0, from = 0, dx = 0, t = 0, going = false;
  const grid = $('#grid');
  grid.addEventListener('touchstart', (e) => {
    el = null;
    if (phoneNow() !== 'compact' || e.touches.length !== 1 || S.sel.size) return;
    const c = e.target.closest('.card');
    if (swipedEl && swipedEl !== c) closeSwipe(swipedEl);
    if (!c || c.classList.contains('trashed') || e.target.closest('.swipe-acts')) return;
    [el, x, y, t, going] = [c, e.touches[0].clientX, e.touches[0].clientY, e.timeStamp, false];
    from = c.classList.contains('swiped') ? -SWIPE : 0;
    dx = from;
  }, { passive: true });
  grid.addEventListener('touchmove', (e) => {
    if (!el) return;
    const mx = e.touches[0].clientX - x, my = e.touches[0].clientY - y;
    if (!going) {
      if (Math.abs(mx) < 10 && Math.abs(my) < 10) return;
      if (Math.abs(my) > Math.abs(mx) || (mx > 0 && !from)) { el = null; return; }
      going = true;
      swipeActs(el);
      el.classList.add('swiping');
    }
    if (e.cancelable) e.preventDefault();
    dx = Math.max(-SWIPE * 1.06, Math.min(0, from + mx));
    el.style.transform = `translateX(${dx}px)`;
  }, { passive: false });
  const end = (e) => {
    if (!el || !going) { el = null; return; }
    const speed = (dx - from) / Math.max(1, e.timeStamp - t), c = el;
    el = null;
    if (Math.abs(speed) > .5 ? speed < 0 : dx < -SWIPE / 2) {
      c.classList.replace('swiping', 'swiped');
      swipedEl = c;
      c.style.transition = 'transform .2s cubic-bezier(.2,.8,.2,1)';
      c.style.transform = `translateX(-${SWIPE}px)`;
    } else closeSwipe(c);
  };
  grid.addEventListener('touchend', end);
  grid.addEventListener('touchcancel', end);
  // a tap on an open row closes it instead of opening the page
  grid.addEventListener('click', (e) => {
    if (!swipedEl || e.target.closest('.swipe-acts')) return;
    e.preventDefault(); e.stopPropagation();
    closeSwipe(swipedEl);
  }, true);
}

// ---------- hold a crumb for its menu (Safari on the iPhone has no event for that) ----------

{
  let timer = 0, held = false, sx = 0, sy = 0;
  const grid = $('#grid'), stop = () => clearTimeout(timer);
  grid.addEventListener('touchstart', (e) => {
    stop(); held = false;
    const c = e.target.closest('.card');
    if (!phoneNow() || !c || e.touches.length !== 1 || e.target.closest('button')) return;
    [sx, sy] = [e.touches[0].clientX, e.touches[0].clientY];
    timer = setTimeout(() => {
      const b = [...S.list, ...S.trash].find((x) => x.id === Number(c.dataset.id));
      if (!b || document.querySelector('.ctx-dd')) return;
      held = true;
      cardMenu({ clientX: sx, clientY: sy, shiftKey: false, preventDefault() {} }, b);
    }, 620);
  }, { passive: true });
  grid.addEventListener('touchmove', (e) => { if (Math.hypot(e.touches[0].clientX - sx, e.touches[0].clientY - sy) > 10) stop(); }, { passive: true });
  grid.addEventListener('contextmenu', () => stop());
  grid.addEventListener('touchcancel', stop);
  // lifting the finger must not open the crumb, or close the menu again
  grid.addEventListener('touchend', (e) => { stop(); if (held && e.cancelable) e.preventDefault(); held = false; }, { passive: false });
}

// ---------- choosing one, in Settings ----------

function drawPhonePick() {
  const box = $('#set-phone');
  if (!box) return;
  const r = (x, y, w, hh, a) => `<rect x="${x}" y="${y}" width="${w}" height="${hh}" rx="2"${a ? ' class="a"' : ''}/>`;
  const art = {
    bar: r(20, 6, 60, 8) + r(20, 18, 28, 20) + r(52, 18, 28, 20) + r(20, 42, 60, 12) + r(22, 72, 7, 6) + r(35, 72, 7, 6) + r(46, 69, 10, 11, 1) + r(60, 72, 7, 6) + r(72, 72, 7, 6),
    dock: r(20, 6, 14, 6, 1) + r(37, 6, 14, 6) + r(54, 6, 14, 6) + r(20, 16, 60, 22) + r(20, 42, 28, 18) + r(52, 42, 28, 18) + r(20, 70, 9, 9) + r(32, 70, 36, 9) + r(71, 70, 9, 9, 1),
    compact: [6, 20, 34, 48, 62].map((y) => r(20, y, 13, 10) + r(37, y + 1, 32, 3) + r(37, y + 6, 20, 2)).join('') + r(67, 66, 13, 13, 1),
    menu: r(20, 6, 8, 2) + r(20, 10, 8, 2) + r(71, 5, 9, 8, 1) + r(20, 18, 60, 9) + r(20, 32, 28, 20) + r(52, 32, 28, 20) + r(20, 57, 28, 20) + r(52, 57, 28, 20),
  };
  box.replaceChildren(...Object.entries(PHONES).map(([k, [name, note]]) => {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 100 84'); svg.setAttribute('aria-hidden', 'true');
    svg.innerHTML = art[k];
    const on = prefs.phone === k;
    return h('button', { type: 'button', class: on ? 'on' : '', 'aria-pressed': String(on), onclick: () => {
      prefs.phone = k; savePrefs(); applyPrefs(); layoutHeader(); renderTree(); phoneRefresh(); drawPhonePick();
    } }, svg, h('b', { text: name }), h('small', { text: note }));
  }));
}

if (cards.size || S.folders.length || S.me) phoneRefresh();
