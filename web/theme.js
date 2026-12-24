// Applies saved look-and-feel settings before the page paints (no flash).
try {
  var p = JSON.parse(localStorage.getItem('crumbs.prefs') || '{}');
  var r = document.documentElement;
  if (p.theme === 'light' || p.theme === 'dark') r.dataset.theme = p.theme;
  // Same rules as applyPrefs() in app.js.
  var skin = ['new', 'studio', 'google', 'dashboard'].indexOf(p.skin) >= 0 ? p.skin : 'classic', pal = p.palette || 'midnight';
  if (['ink', 'grove', 'blush', 'notebook', 'graphite', 'indigo', 'harbor'].indexOf(pal) >= 0) pal = skin === 'google' ? 'google' : skin === 'dashboard' ? 'carbon' : 'midnight';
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
  if (p.reduceMotion) r.setAttribute('data-calm', '');
  if (p.bg === 'paper') p.bg = 'checks';
  if (p.bgColor) { r.style.setProperty('--plain-bg', p.bgColor); r.setAttribute('data-bgcolor', ''); }
  var img = p.bg === 'image' ? localStorage.getItem('crumbs.bgimg') : '';
  if (p.bg && (p.bg !== 'image' || img)) r.dataset.bg = p.bg;
  if (img) r.style.setProperty('--bg-img', 'url("' + img + '")');
  if (p.bgBW !== false) r.setAttribute('data-bgbw', '');
  if (p.bgStrength) r.style.setProperty('--bg-strength', String(p.bgStrength / 100));
} catch (e) { /* storage blocked: defaults */ }
