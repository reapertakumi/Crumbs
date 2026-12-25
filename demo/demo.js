// Crumbs demo: the real web app with a pretend server that lives in the
// browser. Loaded before app.js on the GitHub Pages demo only (never in the
// Docker image). Every /api call is answered here; changes are kept in this
// browser's localStorage, and "Reset demo" puts the sample crumbs back.
(() => {
  'use strict';
  const KEY = 'crumbs-demo-v2'; // v2: quiet sample covers
  const now = () => Math.floor(Date.now() / 1000);
  const DAY = 86400;

  // ---------- sample data ----------
  // Quiet, paper-like tones: the sample covers stand in for real page
  // previews, so they look like a page (a heading and text lines), not art.
  const PALETTE = ['#d9cfbf', '#c9d2dc', '#cfd6c4', '#d8cbd3', '#c4d4d0', '#ddc9be', '#cdd0d9', '#d6d0bd'];
  function art(i, title, h) {
    const tone = PALETTE[i % PALETTE.length];
    const height = h || 180;
    const lines = [0, 1, 2, 3].map((n) => {
      const w = [210, 236, 180, 120][(n + i) % 4];
      return `<rect x='40' y='${92 + n * 16}' width='${w}' height='6' rx='3' fill='#1b1a17' fill-opacity='.14'/>`;
    }).join('');
    const svg = `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 320 ${height}'>` +
      `<rect width='320' height='${height}' fill='${tone}'/>` +
      `<rect x='24' y='24' width='272' height='${height}' rx='8' fill='#fbfaf7'/>` +
      `<rect x='40' y='44' width='${120 + (i % 3) * 30}' height='14' rx='3' fill='#1b1a17' fill-opacity='.72'/>` +
      `<rect x='40' y='66' width='70' height='6' rx='3' fill='#1b1a17' fill-opacity='.28'/>` + lines + `</svg>`;
    return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  }

  function seed() {
    const t = now();
    const folders = [
      { id: 1, name: 'Recipes', parentId: null, color: '#f76b15', icon: '', position: 1, created: t - 60 * DAY },
      { id: 2, name: 'Dev', parentId: null, color: '#3e63dd', icon: '', position: 2, created: t - 60 * DAY },
      { id: 3, name: 'Go', parentId: 2, color: '#12a594', icon: '', position: 1, created: t - 50 * DAY },
      { id: 4, name: 'Travel', parentId: null, color: '#30a46c', icon: '', position: 3, created: t - 40 * DAY },
      { id: 5, name: 'Reading', parentId: null, color: '#8e4ec6', icon: '', position: 4, created: t - 30 * DAY },
    ];
    const rows = [
      ['Sunday lasagna, the slow way', 'recipes.example.com/sunday-lasagna', 1, ['dinner'], true, 'Ragu needs three hours. Worth it.'],
      ['Sourdough starter in 7 days', 'bread.example.org/starter', 1, ['baking'], false, ''],
      ['Ramen broth at home', 'recipes.example.com/ramen-broth', 1, ['dinner', 'weekend'], false, 'Tonkotsu-style, pressure cooker version.'],
      ['Why your doorknob is that shape', 'video.example.net/doorknobs', 5, ['fun'], false, ''],
      ['A tiny Go repo that fixes it', 'code.example.dev/tiny/fixit', 3, ['go'], true, 'The answer after two hours of searching.'],
      ['Context cancellation, explained', 'blog.example.dev/go-context', 3, ['go'], false, ''],
      ['CSS grid cheat sheet', 'css.example.dev/grid', 2, ['css', 'reference'], false, 'Keep open while laying out cards.'],
      ['SQLite internals: the B-tree', 'db.example.org/sqlite-btree', 2, ['reference'], false, ''],
      ['Raspberry Pi 5 benchmarks', 'hardware.example.com/pi5', 2, ['server'], false, ''],
      ['Coastal hike, 14 km loop', 'trails.example.com/coastal-loop', 4, ['weekend'], true, 'Start early, the car park fills up.'],
      ['Night trains of Europe', 'travel.example.org/night-trains', 4, [], false, ''],
      ['Mechanical keyboard switches', 'keys.example.com/switch-guide', null, ['fun'], false, ''],
      ['The long read on lighthouses', 'magazine.example.org/lighthouses', 5, [], false, 'Saved for a rainy Sunday.'],
      ['Colour palettes from paintings', 'design.example.com/palettes', null, ['reference'], false, ''],
      ['Stack answer from 2019 that still works', 'qa.example.com/q/2019', 2, [], false, ''],
      ['Lemon olive oil cake', 'bread.example.org/lemon-cake', 1, ['baking'], false, ''],
    ];
    const bookmarks = rows.map(([name, url, folderId, tags, pinned, description], i) => ({
      id: i + 1, folderId, name, url: 'https://' + url, description, thumb: art(i, name), icon: '',
      created: t - i * 19 * DAY - 3600, updated: t - i * 3600, deleted: 0, tags, thumbManual: false,
      link: i === 14 ? 2 : (i % 3 === 0 ? 1 : 0), linkError: i === 14 ? '404 Not Found' : '', linkChecked: i % 3 === 0 || i === 14 ? t - DAY : 0,
      pinned, copied: [0, 4, 9].includes(i) ? t - i * DAY : 0,
    }));
    const copies = {
      1: '# Sunday lasagna, the slow way\n\nA **three-hour ragu** is the whole secret.\n\n## You need\n\n- Pasta sheets\n- Ragu\n- Béchamel\n- Parmesan\n\n## Steps\n\n1. Brown the meat in batches.\n2. Simmer with *passata* for three hours.\n3. Layer, bake at 180 °C for 45 minutes.\n\n> Let it rest 20 minutes before cutting.',
      5: '# tiny/fixit\n\nA small Go package that retries flaky network calls with backoff.\n\n```\ngo get code.example.dev/tiny/fixit\n```\n\n- Zero dependencies\n- Context-aware\n- [Docs](https://code.example.dev/tiny/fixit/docs)',
      10: '# Coastal hike, 14 km loop\n\nA loop along the cliffs with **two beaches** and a lighthouse.\n\n- Distance: 14 km\n- Climb: 420 m\n- Time: 4–5 hours\n\nBring water: there is no café until the last kilometre.',
    };
    return {
      nextId: 100, folders, bookmarks, copies,
      tagColors: { dinner: '#f76b15', go: '#12a594', weekend: '#30a46c' },
      smart: [], prefs: null, copyNew: 'text',
      user: { id: 1, username: 'demo', displayName: 'Demo', admin: true, avatar: '' },
    };
  }

  // ---------- storage ----------
  let db;
  try { db = JSON.parse(localStorage.getItem(KEY)); } catch { db = null; }
  if (!db || !db.bookmarks) db = seed();
  if (!Array.isArray(db.smart)) db.smart = (db.smart && db.smart.folders) || []; // saved by an older demo
  if (!db.options) db.options = { trashDays: 30, linkCheck: '', linkNext: 0, signOut: 2592000 };
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(db)); } catch { /* full: keep in memory */ } };
  save();

  // ---------- helpers ----------
  const json = (obj, status = 200) => new Response(JSON.stringify(obj), { status, headers: { 'Content-Type': 'application/json' } });
  const fail = (status, error) => json({ error }, status);
  const live = () => db.bookmarks.filter((b) => !b.deleted);
  const find = (id) => db.bookmarks.find((b) => b.id === Number(id));
  const allTags = () => [...new Set(db.bookmarks.flatMap((b) => b.tags || []).concat(Object.keys(db.tagColors)))].sort();
  const cleanTags = (t) => [...new Set((t || []).map((s) => String(s).trim().toLowerCase()).filter(Boolean))];
  const hostName = (u) => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return u; } };
  const blobToDataURL = (blob) => new Promise((res) => { const r = new FileReader(); r.onload = () => res(r.result); r.readAsDataURL(blob); });
  const used = () => JSON.stringify(db).length;

  function listResp() {
    const t = now();
    return {
      bookmarks: live(), trash: db.bookmarks.filter((b) => b.deleted).sort((a, b) => b.deleted - a.deleted),
      trashDays: db.options.trashDays, options: db.options, folders: db.folders, tags: allTags(), tagColors: db.tagColors, smart: db.smart,
      storage: { used: used(), limit: 0, requested: 0, answer: '', reserve: 30720 }, limitRequests: 0,
      prefs: db.prefs, pageCopies: true, copySettings: { new: db.copyNew },
      serverTime: t,
    };
  }

  function bodyOf(init) {
    if (!init || init.body == null) return {};
    if (typeof init.body === 'string') { try { return JSON.parse(init.body); } catch { return {}; } }
    return init.body; // a Blob (image upload)
  }

  function applyBookmark(b, inb) {
    if (inb.name !== undefined) b.name = String(inb.name).slice(0, 300);
    if (inb.url !== undefined) b.url = String(inb.url);
    if (inb.description !== undefined) b.description = String(inb.description);
    if (inb.folderId !== undefined) b.folderId = inb.folderId || null;
    if (inb.tags !== undefined) b.tags = cleanTags(inb.tags);
    if (inb.pinned !== undefined) b.pinned = !!inb.pinned;
    b.updated = now();
  }

  function sampleCopy(b) {
    return `# ${b.name}\n\nSaved from ${hostName(b.url)}.\n\nIn the real app this is the text of the page, kept as Markdown so you can still read it if the site goes away, and so search can find words inside it.`;
  }

  // ---------- routes ----------
  async function route(method, path, query, init) {
    const p = path.replace(/\/+$/, '') || '/';
    let m;
    const body = bodyOf(init);

    if (p === '/api/state') return json({ user: db.user, guest: false, loginRequired: true, registration: false, locked: false, setup: false, demo: true });
    if (p === '/api/logout' || p === '/api/login' || p === '/api/register' || p === '/api/setup' || p === '/api/unlock' || p === '/api/token') return json({ user: db.user });

    if (p === '/api/bookmarks' && method === 'GET') return json(listResp());
    if (p === '/api/bookmarks' && method === 'POST') {
      if (!body.url) return fail(400, 'give the crumb a link');
      const t = now();
      const b = { id: db.nextId++, folderId: null, name: '', url: '', description: '', thumb: '', icon: '', created: t, updated: t,
        deleted: 0, tags: [], thumbManual: false, link: 0, pinned: false, copied: 0 };
      applyBookmark(b, body);
      if (!b.name) b.name = hostName(b.url);
      b.thumb = art(b.id, b.name);
      if (db.copyNew !== 'none') { db.copies[b.id] = sampleCopy(b); b.copied = t; }
      db.bookmarks.unshift(b);
      save();
      return json(b);
    }
    if ((m = p.match(/^\/api\/bookmarks\/(\d+)$/))) {
      const b = find(m[1]);
      if (!b) return fail(404, 'not found');
      if (method === 'PUT') { applyBookmark(b, body); save(); return json(b); }
      if (method === 'DELETE') {
        if (query.get('forever') === '1') { db.bookmarks = db.bookmarks.filter((x) => x !== b); delete db.copies[b.id]; } else b.deleted = now();
        save();
        return json({});
      }
    }
    if ((m = p.match(/^\/api\/bookmarks\/(\d+)\/restore$/))) { const b = find(m[1]); if (b) { b.deleted = 0; save(); } return json(b || {}); }
    if ((m = p.match(/^\/api\/bookmarks\/(\d+)\/copy$/))) {
      const b = find(m[1]);
      if (!b) return fail(404, 'not found');
      if (method === 'GET') {
        const text = db.copies[b.id];
        if (!text) return fail(404, 'no saved text for this crumb');
        return json({ title: b.name, text, savedAt: b.copied, size: text.length });
      }
      if (method === 'POST') { db.copies[b.id] = db.copies[b.id] || sampleCopy(b); b.copied = now(); save(); return json({ queued: true }); }
      if (method === 'DELETE') { delete db.copies[b.id]; b.copied = 0; save(); return json({}); }
    }
    if ((m = p.match(/^\/api\/bookmarks\/(\d+)\/(thumb|icon)$/))) {
      const b = find(m[1]);
      if (!b) return fail(404, 'not found');
      if (method === 'PUT' && body instanceof Blob) { b[m[2]] = await blobToDataURL(body); if (m[2] === 'thumb') b.thumbManual = query.get('manual') === '1'; }
      if (method === 'DELETE') { b[m[2]] = m[2] === 'thumb' ? art(b.id, b.name) : ''; b.thumbManual = false; }
      save();
      return json(b);
    }
    if (p === '/api/bookmarks/bulk') {
      const ids = new Set((body.ids || []).map(Number));
      const items = db.bookmarks.filter((b) => ids.has(b.id));
      const t = now();
      const newIds = [];
      let skipped = 0;
      for (const b of items) {
        switch (body.action) {
          case 'move': if ((b.folderId || null) === (body.folderId || null)) skipped++; else b.folderId = body.folderId || null; break;
          case 'copy': { const c = { ...b, id: db.nextId++, folderId: body.folderId || null, created: t, updated: t, tags: [...(b.tags || [])] }; db.bookmarks.unshift(c); if (db.copies[b.id]) db.copies[c.id] = db.copies[b.id]; newIds.push(c.id); break; }
          case 'trash': b.deleted = t; break;
          case 'restore': b.deleted = 0; break;
          case 'delete': db.bookmarks = db.bookmarks.filter((x) => x !== b); delete db.copies[b.id]; break;
          case 'pin': b.pinned = true; break;
          case 'unpin': b.pinned = false; break;
          case 'addTag': b.tags = cleanTags([...(b.tags || []), body.tag]); break;
          case 'removeTag': b.tags = (b.tags || []).filter((x) => x !== String(body.tag).toLowerCase()); break;
          case 'describe': b.description = (body.descriptions && body.descriptions[b.id]) ?? body.description ?? b.description; break;
          default: return fail(400, 'unknown action');
        }
        if (body.action !== 'delete') b.updated = t;
      }
      save();
      return json({ changed: items.length - skipped, skipped, ids: newIds });
    }
    if (p === '/api/trash' && method === 'DELETE') {
      for (const b of db.bookmarks.filter((x) => x.deleted)) delete db.copies[b.id];
      db.bookmarks = db.bookmarks.filter((b) => !b.deleted);
      save();
      return json({});
    }

    if (p === '/api/folders' && method === 'POST') {
      const f = { id: db.nextId++, name: String(body.name || 'New folder'), parentId: body.parentId || null, color: body.color || '', icon: body.icon || '',
        position: db.folders.length + 1, created: now() };
      db.folders.push(f);
      save();
      return json(f);
    }
    if (p === '/api/folders/order' && method === 'PUT') {
      (body.ids || []).forEach((id, i) => { const x = db.folders.find((y) => y.id === Number(id)); if (x) { x.position = i; x.parentId = body.parentId || null; } });
      db.folders.sort((x, y) => x.position - y.position);
      save();
      return json({ folders: db.folders });
    }
    if ((m = p.match(/^\/api\/folders\/(\d+)$/))) {
      const id = Number(m[1]);
      const f = db.folders.find((x) => x.id === id);
      if (!f) return fail(404, 'not found');
      if (method === 'PUT') { for (const k of ['name', 'parentId', 'color', 'icon']) if (body[k] !== undefined) f[k] = body[k]; save(); return json(f); }
      if (method === 'DELETE') {
        // What's inside moves up one level, like in the real app.
        db.folders = db.folders.filter((x) => x !== f);
        for (const x of db.folders) if (x.parentId === id) x.parentId = f.parentId || null;
        for (const b of db.bookmarks) if (b.folderId === id) b.folderId = f.parentId || null;
        save();
        return json({});
      }
    }

    if (p === '/api/tags') {
      if (body.add) { db.tagColors[String(body.add).toLowerCase()] = body.color || ''; }
      if (body.from && body.to) {
        const from = String(body.from).toLowerCase(), to = String(body.to).toLowerCase();
        for (const b of db.bookmarks) if ((b.tags || []).includes(from)) b.tags = cleanTags(b.tags.map((x) => (x === from ? to : x)));
        if (from in db.tagColors) { db.tagColors[to] = db.tagColors[from]; delete db.tagColors[from]; }
      }
      if (body.tag && body.color !== undefined) db.tagColors[String(body.tag).toLowerCase()] = body.color;
      if (body.from && !body.to) {
        const t = String(body.from).toLowerCase();
        for (const b of db.bookmarks) b.tags = (b.tags || []).filter((x) => x !== t);
        delete db.tagColors[t];
      }
      save();
      return json({ tags: allTags(), tagColors: db.tagColors });
    }
    if (p === '/api/smart') { db.smart = body.folders || []; save(); return json({ folders: db.smart }); }
    if (p === '/api/me/options') { db.options = { ...db.options, ...body, linkNext: 0 }; save(); return json(db.options); }
    if (p === '/api/me/prefs') { db.prefs = body; save(); return json({}); }
    if (p === '/api/me/copies') { if (body.new) db.copyNew = body.new; save(); return json({ new: db.copyNew }); }
    if (p === '/api/me' && method === 'PUT') { if (body.dedupe !== undefined) db.user.dedupe = body.dedupe; if (body.displayName !== undefined) db.user.displayName = String(body.displayName).slice(0, 50) || 'Demo'; save(); return json(db.user); }
    if (p === '/api/me/avatar' || p === '/api/me/avatar/image') {
      if (body instanceof Blob) db.user.avatar = await blobToDataURL(body); else if (body.avatar !== undefined) db.user.avatar = body.avatar;
      save();
      return json(db.user);
    }

    if (p === '/api/copies/search') {
      const words = (query.get('q') || '').toLowerCase().split(/\s+/).filter(Boolean);
      const ids = Object.entries(db.copies).filter(([, text]) => words.every((w) => text.toLowerCase().includes(w))).map(([id]) => Number(id));
      return json({ ids });
    }
    if (p === '/api/copies/status') { const l = live(); return json({ copied: l.filter((b) => b.copied).length, total: l.length, waiting: 0, on: true }); }
    if (p === '/api/copies/all') {
      let n = 0;
      for (const b of live()) if (!db.copies[b.id]) { db.copies[b.id] = sampleCopy(b); b.copied = now(); n++; }
      save();
      return json({ queued: n });
    }
    if (p === '/api/meta') {
      const url = query.get('url') || '';
      const host = hostName(url);
      const name = host.split('.')[0].replace(/^./, (c) => c.toUpperCase());
      return json({ name, title: name, description: '', images: [], icons: [] });
    }
    if (p === '/api/linkcheck') {
      if (method === 'POST') { for (const b of live()) { b.link = b.link === 2 ? 2 : 1; b.linkChecked = now(); } save(); }
      return json({ running: false, done: live().length, total: live().length, broken: live().filter((b) => b.link === 2).length });
    }
    if (p === '/api/dedupe') {
      const groups = new Map();
      for (const b of live()) {
        const k = sameLinkKey(b.url) + (body.mode === 'folder' ? ' ' + (b.folderId || '') : ''); // app.js
        groups.set(k, [...(groups.get(k) || []), b]);
      }
      const extra = [...groups.values()].flatMap((g) => g.sort((x, y) => (y.pinned - x.pinned) || (x.created - y.created)).slice(1));
      if (query.get('dry') !== '1') { extra.forEach((b) => { b.deleted = now(); }); save(); }
      return json({ count: extra.length });
    }
    if (p === '/api/export') return json({ app: 'crumbs', version: 3, user: 'demo', folders: db.folders, tags: allTags(), tagColors: db.tagColors, smart: db.smart,
      bookmarks: live().map((b) => ({ ...b, copy: query.get('copies') === '1' && db.copies[b.id] ? { title: b.name, text: db.copies[b.id], savedAt: b.copied } : undefined })) });
    if (p === '/api/wipe') {
      const r = { bookmarks: db.bookmarks.length, folders: db.folders.length };
      Object.assign(db, { bookmarks: [], folders: [], copies: {}, tagColors: {}, smart: [] });
      save();
      return json(r);
    }
    if (p === '/api/users' && method === 'GET') return json({ users: [{ ...db.user, crumbs: live().length, storage: used(), created: now() - 60 * DAY }], loginRequired: true, registration: false });
    if (p === '/api/backups' && method === 'GET') return json({ backups: [] });

    if (p.startsWith('/api/users') || p.startsWith('/api/backups') || p === '/api/settings' || p === '/api/password' || p.startsWith('/api/import') || p.includes('/import') || p.includes('limit-request')) {
      return fail(403, 'Not available in the demo. Install Crumbs to try this.');
    }
    return json({});
  }

  // ---------- fetch hook ----------
  const realFetch = window.fetch.bind(window);
  window.fetch = async (input, init = {}) => {
    const url = new URL(typeof input === 'string' ? input : input.url, location.href);
    const base = new URL('.', location.href).pathname; // the demo may live under /Crumbs/
    let path = url.pathname;
    if (url.origin === location.origin && path.startsWith(base)) path = '/' + path.slice(base.length);
    if (url.origin === location.origin && path.startsWith('/api/')) {
      try { return await route((init.method || 'GET').toUpperCase(), path, url.searchParams, init); } catch (e) { return fail(500, String(e && e.message || e)); }
    }
    return realFetch(input, init);
  };

  // ---------- banner ----------
  function banner() {
    const bar = document.createElement('div');
    bar.className = 'demo-bar';
    const label = document.createElement('span');
    label.textContent = 'Demo: changes stay in this browser.';
    const reset = document.createElement('button');
    reset.type = 'button';
    reset.textContent = 'Reset demo';
    reset.addEventListener('click', () => { try { [KEY, 'crumbs.prefs', 'crumbs.tree', 'crumbs.bgimg'].forEach((k) => localStorage.removeItem(k)); } catch { /* storage blocked */ } location.reload(); });
    const get = document.createElement('a');
    get.href = 'https://github.com/reapertakumi/Crumbs#quick-start';
    get.textContent = 'Get Crumbs';
    get.target = '_blank';
    get.rel = 'noopener';
    bar.append(label, reset, get);
    document.body.append(bar);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', banner); else banner();
})();
