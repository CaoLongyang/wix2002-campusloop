/* ═══════════════════════════════════════════════════════════
   CampusLoop — prototype application logic
   Single-page, hash-routed, localStorage-persisted.
   Modules: M1 auth · M2 browse · M3 search · M4 detail
            M5 publish · M6 manage · M7 messaging · M8 admin
   ═══════════════════════════════════════════════════════════ */
(function () {
  'use strict';

  /* ──────────────────────── DATA: enums ──────────────────────── */
  const CATEGORIES = [
    { slug: 'furniture', zh: '家具家居', en: 'Furniture', glyph: '🛋️' },
    { slug: 'kitchen',   zh: '厨房电器', en: 'Kitchen',   glyph: '🍚' },
    { slug: 'digital',   zh: '电子数码', en: 'Electronics', glyph: '💻' },
    { slug: 'transport', zh: '交通出行', en: 'Transport', glyph: '🚲' },
    { slug: 'study',     zh: '学习考试', en: 'Study',     glyph: '📚' },
    { slug: 'daily',     zh: '生活日用', en: 'Daily',     glyph: '🧺' },
    { slug: 'apparel',   zh: '服饰鞋包', en: 'Apparel',   glyph: '👕' },
    { slug: 'free',      zh: '免费赠送', en: 'Free',      glyph: '🎁' },
  ];

  const ZONES = [
    'KK1', 'KK2', 'KK3', 'KK4', 'KK5', 'KK6', 'KK7', 'KK8', 'KK9', 'KK10', 'KK11', 'KK12',
    'KK7 Canteen', 'KK12 Café', 'Gateway', 'UM Sentral', 'LRT Universiti',
    'FSKTM Block A', 'Faculty of Arts', 'South View', 'Vista Komanwel', 'Pantai Hillpark',
  ];

  const CONDITIONS = [
    { k: 'NEW',      label: 'Like new',  zh: '几乎全新' },
    { k: 'GOOD',     label: 'Good',      zh: '良好' },
    { k: 'FAIR',     label: 'Fair',      zh: '有使用痕迹' },
    { k: 'WELL_USED',label: 'Well used', zh: '明显磨损' },
  ];

  const STATUS_ORDER = ['ACTIVE', 'RESERVED', 'SOLD', 'HIDDEN', 'PENDING_REVIEW', 'REMOVED'];

  const BANNED = ['代写', '代考', 'assignment writing', 'ghostwrite', 'vape', 'cigarette', 'alcohol',
                  'prescription', '宠物犬', 'puppy', 'passport', 'student card for sale'];

  /* ──────────────────────── DATA: seed users ──────────────────────── */
  const USERS = [
    { id: 'u1', name: 'Nadia Rahmawati', email: 'nadia@siswa.um.edu.my', zone: 'KK7',  color: '#6F63A8', rating: 4.8, deals: 12, joined: '2026-02-11', admin: false },
    { id: 'u2', name: 'Chen Wei',         email: 'chenw@siswa.um.edu.my', zone: 'KK12', color: '#3F7A9B', rating: 4.6, deals: 7,  joined: '2026-09-01', admin: false },
    { id: 'u3', name: 'Fatima Zahra',     email: 'fatima@siswa.um.edu.my',zone: 'KK3',  color: '#C8952C', rating: 5.0, deals: 21, joined: '2025-10-03', admin: false },
    { id: 'u4', name: 'Arjun Menon',      email: 'arjun@siswa.um.edu.my', zone: 'KK9',  color: '#2E6653', rating: 4.4, deals: 5,  joined: '2026-03-20', admin: false },
    { id: 'u5', name: 'Mai Nguyen',       email: 'mai@siswa.um.edu.my',   zone: 'Vista Komanwel', color: '#B3341F', rating: 4.9, deals: 16, joined: '2025-11-15', admin: false },
    { id: 'u6', name: 'Omar Haddad',      email: 'omar@siswa.um.edu.my',  zone: 'KK5',  color: '#7A5230', rating: 4.7, deals: 9,  joined: '2026-01-08', admin: false },
    { id: 'u0', name: 'Admin',            email: 'admin@siswa.um.edu.my', zone: 'FSKTM Block A', color: '#16201C', rating: 5.0, deals: 0, joined: '2025-09-01', admin: true },
  ];

  /* ──────────────────────── DATA: seed items ──────────────────────── */
  // days = how many days ago it was posted
  const SEED_ITEMS = [
    { id: 'i01', seller: 'u1', title: 'IKEA Linmon study desk, white 100×60', price: 45, was: 179, cat: 'furniture', zone: 'KK7',  cond: 'GOOD', glyph: '🪑', days: 1, bg: '#DCE4EC', views: 87,  desc: 'Bought in Feb, used for two semesters. Small scuff on the back-right corner (see photo). Frame is solid, no wobble.\n\nDisassembles flat — fits in a car boot or you can carry it. Bring a friend, the top is heavy.\n\nSelling because I fly home on the 28th.', glyphs: ['🪑', '📐', '🔧'] },
    { id: 'i02', seller: 'u2', title: 'Rice cooker 1.8L — still works perfectly', price: 25, was: 89, cat: 'kitchen', zone: 'KK12', cond: 'GOOD', glyph: '🍚', days: 2, bg: '#EDE4D3', views: 134, desc: 'Toshiba 1.8L, used every day for a year. Inner pot has some light scratches but the non-stick coating is intact.\n\nComes with the measuring cup and the steamer tray. Cable is UK plug.', glyphs: ['🍚', '🍲'] },
    { id: 'i03', seller: 'u3', title: 'Standing fan — 3 speeds, quiet mode', price: 30, was: 120, cat: 'daily', zone: 'KK3', cond: 'FAIR', glyph: '🌀', days: 3, bg: '#DDE8E2', views: 56, desc: 'Không mất điện bao giờ, but the base has a crack that I taped. Works fine on all three speeds.\n\nKK3 is close to KK7, happy to meet at the KK7 canteen if that helps.', glyphs: ['🌀', '🪭'] },
    { id: 'i04', seller: 'u4', title: 'Bicycle 26" — free to a good home', price: 0, was: 260, cat: 'free', zone: 'KK9', cond: 'WELL_USED', glyph: '🚲', days: 1, bg: '#E8E0EC', views: 289, desc: 'Given to me by a senior two years ago, now I am passing it on. Brakes work, tyres hold air, but the back gear slips when you push hard.\n\nPick up from KK9 bike rack. First come, first served — message me and I will hold it for 24 hours.', glyphs: ['🚲', '🔒'] },
    { id: 'i05', seller: 'u5', title: '24" monitor, 1080p, HDMI', price: 180, was: 449, cat: 'digital', zone: 'Vista Komanwel', cond: 'NEW', glyph: '🖥️', days: 4, bg: '#DAE3EA', views: 201, desc: 'Still in the box. Bought two by mistake when I ordered for my thesis setup.\n\nModel: Philips 241V8. Includes HDMI cable and original stand. No dead pixels.', glyphs: ['🖥️', '📦'] },
    { id: 'i06', seller: 'u6', title: 'Mechanical keyboard, brown switches', price: 95, was: 260, cat: 'digital', zone: 'KK5', cond: 'GOOD', glyph: '⌨️', days: 5, bg: '#E4E9DC', views: 78, desc: 'Keychron K2, 75%, wireless + wired. Brown switches, a bit of shine on the spacebar as expected.\n\nBattery still lasts about a week without backlight.', glyphs: ['⌨️', '🖱️'] },
    { id: 'i07', seller: 'u1', title: 'Stack of FSKTM textbooks (5 books)', price: 60, was: 340, cat: 'study', zone: 'KK7', cond: 'FAIR', glyph: '📚', days: 6, bg: '#EFE3D4', views: 44, desc: 'Five books covering Data Structures, Discrete Maths, Operating Systems and two electives. Highlighting in pencil, no torn pages.\n\nSelling the whole stack only, not splitting.', glyphs: ['📚', '📝'] },
    { id: 'i08', seller: 'u2', title: 'Folding clothes rack + 20 hangers', price: 18, was: 79, cat: 'furniture', zone: 'KK12', cond: 'GOOD', glyph: '🧺', days: 7, bg: '#E7E2D8', views: 33, desc: 'Foldable steel rack, no rust. I used it for a year in KK12 without problems.\n\nHangers are mixed plastic and wooden ones, all usable.', glyphs: ['🧺', '👔'] },
    { id: 'i09', seller: 'u3', title: 'Electric kettle 1.7L, stainless steel', price: 22, was: 69, cat: 'kitchen', zone: 'KK3', cond: 'GOOD', glyph: '☕', days: 8, bg: '#E6E9DD', views: 61, desc: 'Boils in about 4 minutes. Auto shut-off works. Some limescale which you can clean with vinegar.\n\nGreat for a room in the KK blocks where there is no kitchen.', glyphs: ['☕', '🫖'] },
    { id: 'i10', seller: 'u4', title: 'Cycle helmet, size M — used twice', price: 12, was: 55, cat: 'transport', zone: 'KK9', cond: 'NEW', glyph: '⛑️', days: 9, bg: '#E3E8F0', views: 19, desc: 'Bought it for a cycling club ride then stopped going. No cracks, straps all fine.\n\nAdjustable dial at the back.', glyphs: ['⛑️', '🚲'] },
    { id: 'i11', seller: 'u5', title: 'Desk lamp, adjustable arm, warm light', price: 15, was: 49, cat: 'digital', zone: 'Vista Komanwel', cond: 'GOOD', glyph: '💡', days: 10, bg: '#F1E8D6', views: 27, desc: 'Perfect for late-night study sessions in a shared room. Warm 3000K light, three brightness levels.\n\nBulb included and still good.', glyphs: ['💡', '🔌'] },
    { id: 'i12', seller: 'u6', title: 'Storage boxes, set of 3, with lids', price: 20, was: 68, cat: 'daily', zone: 'KK5', cond: 'GOOD', glyph: '📦', days: 11, bg: '#E5E7DE', views: 38, desc: 'Three stackable 30L boxes, lids seal properly. Good for packing things you will not need until the holidays.\n\nSlight dust marks on top, easy to wipe.', glyphs: ['📦', '🧴'] },
    { id: 'i13', seller: 'u1', title: 'Power strip, 6 sockets + 2 USB', price: 12, was: 39, cat: 'digital', zone: 'KK7', cond: 'GOOD', glyph: '🔌', days: 12, bg: '#E2E8E5', views: 51, desc: 'Surge protected. This is the one thing everyone in KK blocks asks about because the outlets are never enough.\n\n3 metre cable, no fraying.', glyphs: ['🔌', '⚡'] },
    { id: 'i14', seller: 'u2', title: 'Study chair, mesh back, adjustable height', price: 55, was: 259, cat: 'furniture', zone: 'KK12', cond: 'FAIR', glyph: '💺', days: 13, bg: '#DFE5EA', views: 92, desc: 'Mesh back keeps you cool, the gas lift still holds. One armrest has a wobble but it does not affect sitting.\n\nWheels roll fine on the KK12 tiled floor.', glyphs: ['💺', '🪑'] },
    { id: 'i15', seller: 'u3', title: 'University blazer, size M', price: 35, was: 190, cat: 'apparel', zone: 'KK3', cond: 'GOOD', glyph: '🧥', days: 14, bg: '#E9E1DA', views: 24, desc: 'Worn twice for official events. Dry cleaned and stored since.\n\nFits a medium build, shoulders have room for a shirt underneath.', glyphs: ['🧥', '👔'] },
    { id: 'i16', seller: 'u4', title: 'Bedside shelf (clips onto bed frame)', price: 8, was: 29, cat: 'furniture', zone: 'KK9', cond: 'GOOD', glyph: '🗄️', days: 15, bg: '#E8E4D9', views: 41, desc: 'This is the single best upgrade you can make to a KK hostel room. Clips onto the bunk frame, holds your phone, water bottle and a book.\n\nAll screws included.', glyphs: ['🗄️', '📱'], status: 'RESERVED' },
    { id: 'i17', seller: 'u5', title: 'Iron + ironing board, rarely used', price: 28, was: 110, cat: 'daily', zone: 'Vista Komanwel', cond: 'GOOD', glyph: '🧴', days: 16, bg: '#E3E6EE', views: 22, desc: 'Needed it for the practical exams then never again. Board folds flat.\n\nIron works on both steam and dry modes.', glyphs: ['🧴', '👕'] },
    { id: 'i18', seller: 'u6', title: 'Printer, wireless, toner still half full', price: 65, was: 329, cat: 'digital', zone: 'KK5', cond: 'GOOD', glyph: '🖨️', days: 18, bg: '#DDE4E0', views: 167, desc: 'HP LaserJet, connects to phone by Wi-Fi which is honestly a life saver for printing assignments at midnight.\n\nToner has roughly half left. Paper tray loads 100 sheets.', glyphs: ['🖨️', '📄'], status: 'SOLD' },
    { id: 'i19', seller: 'u1', title: 'Umbrella, two of them, free', price: 0, was: 60, cat: 'free', zone: 'KK7', cond: 'FAIR', glyph: '☂️', days: 19, bg: '#DFE7E4', views: 73, desc: 'Both work. One has a slightly bent rib but still opens fine.\n\nTake one or both, I am leaving on Sunday.', glyphs: ['☂️', '🌧️'] },
    { id: 'i20', seller: 'u2', title: 'Cutlery set + 2 pots', price: 24, was: 95, cat: 'kitchen', zone: 'KK12', cond: 'GOOD', glyph: '🍳', days: 20, bg: '#EFE6D6', views: 45, desc: 'Everything you need to start cooking in a hostel room: one small pot, one medium pot with lid, four spoons, four forks, a knife and a cutting board.\n\nAll washed and ready.', glyphs: ['🍳', '🥄'] },
    { id: 'i21', seller: 'u3', title: 'Calculus & Linear Algebra notes, handwritten', price: 10, was: null, cat: 'study', zone: 'KK3', cond: 'FAIR', glyph: '📝', days: 21, bg: '#EBE6DA', views: 31, desc: 'My own notes from last semester, scanned clean and printed. Explains every worked example the lecturer rushed through.\n\nGood if you are taking the course in the coming semester.', glyphs: ['📝', '📐'] },
    { id: 'i22', seller: 'u4', title: 'Mattress topper, single, memory foam', price: 40, was: 159, cat: 'furniture', zone: 'KK9', cond: 'GOOD', glyph: '🛏️', days: 22, bg: '#E6E3EC', views: 88, desc: 'The hostel mattresses are basically plywood, this fixes it. Used for one semester with a protector.\n\nProfessionally washed. Rolls up small.', glyphs: ['🛏️', '😴'] },
    { id: 'i23', seller: 'u5', title: 'Convertible backpack, 30L, anti-theft', price: 45, was: 189, cat: 'apparel', zone: 'Vista Komanwel', cond: 'GOOD', glyph: '🎒', days: 24, bg: '#E1E7EE', views: 26, desc: 'Converts to a duffel for short trips. Hidden zip pocket on the back which is great in crowded places.\n\nStrap stitching intact.', glyphs: ['🎒', '✈️'] },
  ];

  /* ──────────────────────── DATA: seed conversations ──────────────────────── */
  const SEED_CONVS = [
    { id: 'c1', item: 'i01', buyer: 'u2', seller: 'u1', msgs: [
      { from: 'u2', text: 'Hi! Is the desk still available? I move into KK12 next week.', min: 540 },
      { from: 'u1', text: 'Yes still available! It is in good shape, one small scuff on the corner.', min: 546 },
      { from: 'u2', text: 'Would you take RM40?', min: 548 },
      { from: 'u1', text: 'RM42 and it is yours. I can also help carry it down to the lift.', min: 552 },
      { from: 'u2', text: 'Deal. Can we meet at KK7 canteen tomorrow around 6pm?', min: 553 },
    ], unread: 1, readAt: 3 },
    { id: 'c2', item: 'i04', buyer: 'u1', seller: 'u4', msgs: [
      { from: 'u1', text: 'Hello! I saw the bicycle is free — is it really no charge?', min: 3010 },
      { from: 'u4', text: 'Yes, free. I just need it gone before I fly out on Friday.', min: 3015 },
      { from: 'u1', text: 'I can come to KK9 tomorrow morning if that works', min: 3018 },
    ], unread: 0, readAt: 3 },
    { id: 'c3', item: 'i05', buyer: 'u6', seller: 'u5', msgs: [
      { from: 'u6', text: 'Is the monitor negotiable? I can collect from Vista this weekend.', min: 1200 },
      { from: 'u5', text: 'It is still sealed so I am fairly firm, but RM170 works if you collect.', min: 1210 },
      { from: 'u6', text: 'RM170 agreed. Saturday 3pm at the Vista guardhouse?', min: 1214 },
      { from: 'u5', text: 'Perfect, see you then 👍', min: 1218 },
    ], unread: 1, readAt: 3 },
  ];

  /* ──────────────────────── DATA: seed reports ──────────────────────── */
  const SEED_REPORTS = [
    { id: 'r1', reporter: 'u3', target: 'i18', reason: 'Suspected scalper — same item posted 3 times', status: 'OPEN', days: 1 },
    { id: 'r2', reporter: 'u2', target: 'i15', reason: 'Photo looks like a stock image, not the real item', status: 'OPEN', days: 2 },
  ];

  /* ──────────────────────── STORE ──────────────────────── */
  const KEY = 'campusloop.v1';

  function seedDB() {
    const now = Date.now();
    return {
      users: JSON.parse(JSON.stringify(USERS)),
      items: SEED_ITEMS.map(it => ({
        id: it.id,
        sellerId: it.seller,
        title: it.title,
        price: it.price,
        originalPrice: it.was,
        category: it.cat,
        zone: it.zone,
        condition: it.cond,
        glyph: it.glyph,
        glyphs: it.glyphs || [it.glyph, it.glyph, it.glyph],
        bg: it.bg,
        description: it.desc,
        status: it.status || 'ACTIVE',
        createdAt: now - it.days * 86400000,
        views: it.views,
        isFree: it.price === 0,
      })),
      conversations: SEED_CONVS.map(c => ({
        id: c.id, itemId: c.item, buyerId: c.buyer, sellerId: c.seller,
        messages: c.msgs.map((m, i) => ({
          id: c.id + 'm' + i, senderId: m.from, text: m.text,
          at: now - m.min * 60000, read: i < c.readAt,
        })),
        lastAt: now - c.msgs[c.msgs.length - 1].min * 60000,
      })),
      favorites: [{ userId: 'u2', itemId: 'i05' }, { userId: 'u2', itemId: 'i13' }],
      reports: SEED_REPORTS.map(r => ({ ...r, createdAt: now - r.days * 86400000 })),
      orders: [],
      sessionUserId: 'u2',
    };
  }

  let db;
  try {
    const raw = localStorage.getItem(KEY);
    db = raw ? JSON.parse(raw) : seedDB();
    if (!raw) localStorage.setItem(KEY, JSON.stringify(db));
  } catch (e) {
    db = seedDB();
  }

  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(db)); } catch (e) { /* quota */ }
  }

  /* ──────────────────────── helpers ──────────────────────── */
  const $  = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

  const esc = (s) => String(s == null ? '' : s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');

  const catOf = (slug) => CATEGORIES.find(c => c.slug === slug) || CATEGORIES[0];
  const userOf = (id) => db.users.find(u => u.id === id) || { name: 'Unknown', color: '#6E7A73', rating: 0, deals: 0, zone: '—' };
  const itemOf = (id) => db.items.find(i => i.id === id);
  const condLabel = (k) => (CONDITIONS.find(c => c.k === k) || CONDITIONS[1]).label;
  const initials = (name) => name.split(/\s+/).slice(0, 2).map(w => w[0]).join('').toUpperCase();

  const currentUser = () => userOf(db.sessionUserId);

  const money = (n) => 'RM' + Number(n).toLocaleString('en-MY');

  function timeAgo(ts) {
    const s = Math.floor((Date.now() - ts) / 1000);
    if (s < 60) return 'just now';
    const m = Math.floor(s / 60);
    if (m < 60) return m + 'm ago';
    const h = Math.floor(m / 60);
    if (h < 24) return h + 'h ago';
    const d = Math.floor(h / 24);
    if (d === 1) return 'yesterday';
    if (d < 30) return d + 'd ago';
    return Math.floor(d / 30) + 'mo ago';
  }

  function clockOf(ts) {
    const d = new Date(ts);
    return d.toTimeString().slice(0, 5);
  }

  /* ──────────────────────── toast ──────────────────────── */
  function toast(msg, icon) {
    const stack = $('#toastStack');
    const el = document.createElement('div');
    el.className = 'toast';
    el.innerHTML = `<span class="t-ico">${esc(icon || '✓')}</span><span>${esc(msg)}</span>`;
    stack.appendChild(el);
    setTimeout(() => {
      el.classList.add('leaving');
      setTimeout(() => el.remove(), 280);
    }, 2600);
  }

  /* ──────────────────────── routing ──────────────────────── */
  const routes = [];
  function route(pattern, handler) {
    const keys = [];
    const re = new RegExp('^' + pattern.replace(/:(\w+)/g, (_, k) => { keys.push(k); return '([^/]+)'; }) + '$');
    routes.push({ re, keys, handler });
  }

  function navigate(hash) {
    if (location.hash === hash) { render(); }
    else location.hash = hash;
  }

  function currentPath() {
    const h = location.hash.replace(/^#/, '');
    return h || '/';
  }

  function render() {
    const [pathPart, queryPart] = currentPath().split('?');
    const path = pathPart || '/';
    const query = new URLSearchParams(queryPart || '');

    let matched = null;
    for (const r of routes) {
      const m = path.match(r.re);
      if (m) {
        const params = {};
        r.keys.forEach((k, i) => params[k] = decodeURIComponent(m[i + 1]));
        matched = { handler: r.handler, params };
        break;
      }
    }

    const app = $('#app');
    if (matched) {
      app.innerHTML = matched.handler(matched.params, query);
      wire(app, path, matched.params, query);
    } else {
      app.innerHTML = viewNotFound();
    }

    syncChrome(path);
    window.scrollTo({ top: 0, behavior: 'instant' in window ? 'instant' : 'auto' });
  }

  function syncChrome(path) {
    const me = currentUser();
    $('#navAvatar').textContent = initials(me.name);
    const navAv = $('#navAvatar');
    if (navAv && navAv.parentElement) navAv.parentElement.style.background = me.color;

    const unread = unreadCount();
    const badge = $('#unreadBadge');
    badge.textContent = unread;
    badge.hidden = unread === 0;

    $$('.bottom-nav a[data-nav]').forEach(a => a.classList.remove('active'));
    const seg = path.split('/')[1] || 'home';
    const map = { '': 'home', 'search': 'search', 'category': 'home', 'item': 'home',
                  'publish': 'publish', 'messages': 'messages', 'chat': 'messages',
                  'me': 'me', 'admin': 'me', 'login': 'me', 'register': 'me' };
    const active = map[seg] || 'home';
    const el = $('.bottom-nav a[data-nav="' + active + '"]');
    if (el) el.classList.add('active');  }

  function unreadCount() {
    const me = db.sessionUserId;
    return db.conversations.reduce((n, c) =>
      n + c.messages.filter(m => !m.read && m.senderId !== me).length, 0);
  }

  /* ══════════════════════════════════════════════════════════
     SHARED VIEW PIECES
     ══════════════════════════════════════════════════════════ */

  function itemCard(item, index) {
    const cat = catOf(item.category);
    const me = db.sessionUserId;
    const isFav = db.favorites.some(f => f.userId === me && f.itemId === item.id);
    const seller = userOf(item.sellerId);
    const isNew = Date.now() - item.createdAt < 86400000 * 2;
    const statusClass = item.status === 'SOLD' ? ' is-sold' : '';
    const hidden = item.status === 'HIDDEN' || item.status === 'REMOVED' || item.status === 'PENDING_REVIEW';

    let badges = '';
    if (item.isFree) badges += `<span class="badge badge-free">Free</span>`;
    else if (isNew) badges += `<span class="badge badge-new">New</span>`;
    if (item.status === 'RESERVED') badges += `<span class="badge badge-reserved">Reserved</span>`;

    const priceHtml = item.isFree
      ? `<div class="item-price"><span class="free">Free</span>${item.originalPrice ? `<span class="was">${money(item.originalPrice)}</span>` : ''}</div>`
      : `<div class="item-price">${money(item.price)}${item.originalPrice && item.originalPrice > item.price ? `<span class="was">${money(item.originalPrice)}</span>` : ''}</div>`;

    return `
      <a class="item-card${statusClass}" href="#/item/${item.id}" style="animation-delay:${Math.min(index * 42, 420)}ms">
        <div class="item-thumb">
          <div class="item-thumb-art" style="background:${item.bg}">${item.glyph}</div>
          <div class="badge-stack">${badges}</div>
          <button class="fav-btn${isFav ? ' active' : ''}" data-fav="${item.id}" aria-label="Save ${esc(item.title)}" title="Save">
            <svg viewBox="0 0 20 20" fill="none"><path d="M10 16.5S3.5 12.6 3.5 8.2A3.7 3.7 0 0 1 10 6.1a3.7 3.7 0 0 1 6.5 2.1c0 4.4-6.5 8.3-6.5 8.3Z" stroke="#16201C" stroke-width="1.5" stroke-linejoin="round"/></svg>
          </button>
        </div>
        <div class="item-body">
          <div class="item-title">${esc(item.title)}</div>
          ${priceHtml}
          <div class="item-meta">
            <span class="zone">${esc(item.zone)}</span>
            <span class="dot"></span>
            <span>${esc(cat.en)}</span>
            <span class="dot"></span>
            <span>${timeAgo(item.createdAt)}</span>
          </div>
        </div>
      </a>`;
  }

  function categoryRail(activeSlug) {
    return `<div class="cat-rail">
      <a class="cat-chip${!activeSlug ? ' active' : ''}" href="#/search">All</a>
      ${CATEGORIES.map(c => {
        const n = db.items.filter(i => i.category === c.slug && i.status !== 'REMOVED').length;
        return `<a class="cat-chip${activeSlug === c.slug ? ' active' : ''}" href="#/category/${c.slug}">
          <span class="glyph">${c.glyph}</span>${esc(c.en)}<span class="n">${n}</span>
        </a>`;
      }).join('')}
    </div>`;
  }

  function emptyState(glyph, title, sub, cta) {
    return `<div class="empty">
      <div class="empty-glyph">${glyph}</div>
      <div class="empty-title">${esc(title)}</div>
      <div class="empty-sub">${esc(sub)}</div>
      ${cta || ''}
    </div>`;
  }

  /* ══════════════════════════════════════════════════════════
     M2 · BROWSE — home
     ══════════════════════════════════════════════════════════ */
  function viewHome() {
    const live = db.items.filter(i => ['ACTIVE', 'RESERVED', 'SOLD'].includes(i.status));
    const active = live.filter(i => i.status === 'ACTIVE');
    const featured = live.filter(i => i.status === 'ACTIVE').sort((a, b) => b.views - a.views).slice(0, 4);
    const recent = live.slice().sort((a, b) => b.createdAt - a.createdAt).slice(0, 8);
    const freeCount = active.filter(i => i.isFree).length;

    const tickerItems = [
      'Free section: ' + freeCount + ' items waiting to be collected',
      'Reuse beats recycling — SDG 12.5',
      'Verified UM students only',
      'Meet in person, pay in person',
      'KK7 canteen is the most active pickup point',
      'Every item saved is one less thing in a landfill',
    ];
    const tickerHtml = tickerItems.map(t => `<span class="ticker-item">${esc(t)}</span>`).join('');

    return `
    <div class="page">
      <section class="hero">
        <div>
          <div class="hero-eyebrow">Universiti Malaya · Student only</div>
          <h1 class="hero-title serif">The things you leave<br>become the things<br><em>someone <span class="underline-swoop">needs</span></em>.</h1>
          <p class="hero-sub">
            A closed reuse loop for UM students. Buy a senior's desk before they fly home,
            hand your kettle to a first-year. <strong>Everything trades face to face on campus</strong> —
            no courier, no middleman, no money held by a stranger.
          </p>
        </div>
        <div class="hero-stats">
          <div class="hero-stat">
            <div class="hero-stat-num serif">${active.length}<em> items</em></div>
            <div class="hero-stat-label">Live right now</div>
          </div>
          <div class="hero-stat">
            <div class="hero-stat-num serif">${freeCount}<em> free</em></div>
            <div class="hero-stat-label">Zero ringgit<br>pickup only</div>
          </div>
          <div class="hero-stat">
            <div class="hero-stat-num serif">${db.users.length - 1}<em> students</em></div>
            <div class="hero-stat-label">Verified<br>@siswa.um.edu.my</div>
          </div>
          <div class="hero-stat">
            <div class="hero-stat-num serif">12<em> zones</em></div>
            <div class="hero-stat-label">From KK1 to<br>Vista Komanwel</div>
          </div>
        </div>
      </section>
    </div>

    <div class="ticker"><div class="ticker-track">${tickerHtml}${tickerHtml}</div></div>

    <div class="page">
      <section class="section" style="margin-top:26px">
        ${categoryRail(null)}
      </section>

      <section class="section">
        <div class="section-head">
          <h2 class="section-title serif">Most <em>looked at</em> this week</h2>
          <a class="section-link" href="#/search">Browse everything</a>
        </div>
        <div class="item-grid">${featured.map((it, i) => itemCard(it, i)).join('')}</div>
      </section>

      <section class="section">
        <div class="section-head">
          <h2 class="section-title serif">Just <em>posted</em></h2>
          <a class="section-link" href="#/search">See all listings</a>
        </div>
        <div class="item-grid">${recent.map((it, i) => itemCard(it, i)).join('')}</div>
      </section>

      <section class="section" style="margin-bottom:60px">
        <div class="card" style="display:grid;grid-template-columns:minmax(0,1fr) auto;gap:26px;align-items:center;padding:clamp(22px,3.5vw,40px);background:var(--moss);color:var(--paper);border-color:var(--ink)">
          <div>
            <div style="font-family:var(--ff-mono);font-size:10.5px;text-transform:uppercase;letter-spacing:.1em;opacity:.72;margin-bottom:9px">Leaving soon?</div>
            <h3 class="serif" style="font-size:clamp(24px,3vw,34px);line-height:1.1;margin-bottom:9px">Post everything in one go.<br><em style="color:#F2C88E">Let it go to a good room.</em></h3>
            <p style="font-size:14.5px;line-height:1.6;opacity:.85;max-width:52ch">Graduating students tell us the same thing: the hardest part is not the price, it is the deadline. Post it, set a pickup point, and someone will come get it before your flight.</p>
          </div>
          <a class="btn btn-primary btn-lg" href="#/publish">Post an item</a>
        </div>
      </section>
    </div>`;
  }

  /* ══════════════════════════════════════════════════════════
     M3 · SEARCH
     ══════════════════════════════════════════════════════════ */
  function viewSearch(params, query) {
    const q        = (query.get('q') || '').trim().toLowerCase();
    const cats     = (query.get('cat') || '').split(',').filter(Boolean);
    const zones    = (query.get('zone') || '').split(',').filter(Boolean);
    const conds    = (query.get('cond') || '').split(',').filter(Boolean);
    const min      = query.get('min') ? Number(query.get('min')) : null;
    const max      = query.get('max') ? Number(query.get('max')) : null;
    const sort     = query.get('sort') || 'newest';
    const freeOnly = query.get('free') === '1';

    let results = db.items.filter(i => i.status !== 'REMOVED' && i.status !== 'PENDING_REVIEW');

    if (q) {
      results = results.filter(i =>
        (i.title + ' ' + i.description + ' ' + i.zone + ' ' + catOf(i.category).en).toLowerCase().includes(q));
    }
    if (cats.length)   results = results.filter(i => cats.includes(i.category));
    if (zones.length)  results = results.filter(i => zones.includes(i.zone));
    if (conds.length)  results = results.filter(i => conds.includes(i.condition));
    if (min != null)   results = results.filter(i => i.price >= min);
    if (max != null)   results = results.filter(i => i.price <= max);
    if (freeOnly)      results = results.filter(i => i.isFree);

    if (sort === 'price_asc')  results.sort((a, b) => a.price - b.price);
    else if (sort === 'price_desc') results.sort((a, b) => b.price - a.price);
    else if (sort === 'oldest') results.sort((a, b) => a.createdAt - b.createdAt);
    else results.sort((a, b) => b.createdAt - a.createdAt);

    const zoneList = ZONES.slice(0, 12).concat(['South View', 'Vista Komanwel']);

    const activeFilterCount = cats.length + zones.length + conds.length +
      (min != null ? 1 : 0) + (max != null ? 1 : 0) + (freeOnly ? 1 : 0);

    const chipsHtml = (arr, key, labelOf) => arr.map(v =>
      `<button class="chip" data-fchip="${key}" data-value="${esc(v)}">${esc(labelOf ? labelOf(v) : v)} ✕</button>`).join('');

    return `
    <div class="page page-wide">
      <div class="search-layout">
        <aside class="filter-panel" id="filterPanel">
          <div class="filter-group">
            <div class="filter-title">Category</div>
            <div class="chip-row">
              ${CATEGORIES.map(c => `<button class="chip${cats.includes(c.slug) ? ' active' : ''}" data-fcat="${c.slug}">${c.glyph} ${esc(c.en)}</button>`).join('')}
            </div>
          </div>

          <div class="filter-group">
            <div class="filter-title">Price (RM)</div>
            <div class="price-row">
              <input class="input" type="number" min="0" id="minPrice" placeholder="Min" value="${min != null ? min : ''}">
              <span>—</span>
              <input class="input" type="number" min="0" id="maxPrice" placeholder="Max" value="${max != null ? max : ''}">
            </div>
            <button class="chip${freeOnly ? ' active' : ''}" data-ffree="1" style="align-self:flex-start">${freeOnly ? '✓ ' : ''}Free items only</button>
          </div>

          <div class="filter-group">
            <div class="filter-title">Condition</div>
            <div class="chip-row">
              ${CONDITIONS.map(c => `<button class="chip${conds.includes(c.k) ? ' active' : ''}" data-fcond="${c.k}">${esc(c.label)}</button>`).join('')}
            </div>
          </div>

          <div class="filter-group">
            <div class="filter-title">Pickup point</div>
            <div class="chip-row">
              ${zoneList.map(z => `<button class="chip${zones.includes(z) ? ' active' : ''}" data-fzone="${esc(z)}">${esc(z)}</button>`).join('')}
            </div>
          </div>

          ${activeFilterCount ? `<button class="btn btn-quiet btn-block btn-sm" id="clearFilters">Clear all filters</button>` : ''}
        </aside>

        <section>
          <div class="section-head" style="margin-bottom:16px">
            <div>
              <h1 class="section-title serif" style="font-size:clamp(24px,2.6vw,31px)">
                ${q ? `Results for <em>${esc(q)}</em>` : 'All listings'}
              </h1>
              <div class="mono" style="color:var(--ink-mute);margin-top:4px">${results.length} item${results.length === 1 ? '' : 's'} found</div>
            </div>
            <select class="select" id="sortSelect" style="width:auto;min-width:168px" aria-label="Sort results">
              <option value="newest"${sort === 'newest' ? ' selected' : ''}>Newest first</option>
              <option value="oldest"${sort === 'oldest' ? ' selected' : ''}>Oldest first</option>
              <option value="price_asc"${sort === 'price_asc' ? ' selected' : ''}>Price: low to high</option>
              <option value="price_desc"${sort === 'price_desc' ? ' selected' : ''}>Price: high to low</option>
            </select>
          </div>

          ${activeFilterCount ? `<div class="chip-row" style="margin-bottom:16px">
            ${chipsHtml(cats, 'cat', v => catOf(v).en)}
            ${chipsHtml(zones, 'zone')}
            ${chipsHtml(conds, 'cond', condLabel)}
            ${freeOnly ? `<button class="chip" data-fchip="free" data-value="1">Free only ✕</button>` : ''}
          </div>` : ''}

          ${results.length
            ? `<div class="item-grid">${results.map((it, i) => itemCard(it, i)).join('')}</div>`
            : emptyState('🔍', 'Nothing matches yet',
                'Try a wider price range, or drop one of the filters. New items get posted most days near exam time.',
                `<a class="btn btn-moss" href="#/publish">Post what you are looking for</a>`)}
        </section>
      </div>
    </div>`;
  }

  /* ══════════════════════════════════════════════════════════
     category view
     ══════════════════════════════════════════════════════════ */
  function viewCategory(params) {
    const cat = CATEGORIES.find(c => c.slug === params.slug);
    if (!cat) return viewNotFound();
    const items = db.items.filter(i => i.category === cat.slug && i.status !== 'REMOVED')
      .sort((a, b) => b.createdAt - a.createdAt);

    return `
    <div class="page">
      <div style="padding:30px 0 8px">
        <div class="hero-eyebrow" style="margin-bottom:12px">Category</div>
        <h1 class="hero-title serif" style="font-size:clamp(34px,5vw,56px)">
          ${cat.glyph} <em>${esc(cat.en)}</em>
        </h1>
        <p class="hero-sub">${items.length} listing${items.length === 1 ? '' : 's'} · ${esc(cat.zh)}</p>
      </div>
      <section style="margin:22px 0 60px">
        ${categoryRail(cat.slug)}
        <div style="margin-top:22px">
        ${items.length
          ? `<div class="item-grid">${items.map((it, i) => itemCard(it, i)).join('')}</div>`
          : emptyState(cat.glyph, 'Nothing in this category yet',
              'Be the first to post here — empty categories fill up fast during the graduation weeks.')}
        </div>
      </section>
    </div>`;
  }

  /* ══════════════════════════════════════════════════════════
     M4 · ITEM DETAIL
     ══════════════════════════════════════════════════════════ */
  function viewItem(params) {
    const item = itemOf(params.id);
    if (!item) return viewNotFound();

    item.views = (item.views || 0) + 1;
    save();

    const seller = userOf(item.sellerId);
    const cat = catOf(item.category);
    const me = db.sessionUserId;
    const isMine = item.sellerId === me;
    const isFav = db.favorites.some(f => f.userId === me && f.itemId === item.id);
    const glyphs = item.glyphs && item.glyphs.length ? item.glyphs : [item.glyph];

    const statusBanner = {
      RESERVED: `<div class="badge badge-reserved" style="font-size:11px;padding:6px 11px;margin-bottom:12px">Reserved — payment pending</div>`,
      SOLD:     `<div class="badge" style="font-size:11px;padding:6px 11px;margin-bottom:12px;background:var(--mute-bg);color:var(--ink-mute)">Sold — no longer available</div>`,
      HIDDEN:   `<div class="badge" style="font-size:11px;padding:6px 11px;margin-bottom:12px;background:var(--mute-bg);color:var(--ink-mute)">Hidden by the seller</div>`,
    }[item.status] || '';

    const cta = isMine
      ? `<a class="btn btn-moss btn-lg btn-block" href="#/me/items">Manage this listing</a>`
      : item.status === 'ACTIVE' || item.status === 'RESERVED'
        ? `<button class="btn btn-primary btn-lg btn-block" data-message="${item.id}">
             Message ${esc(seller.name.split(' ')[0])}
           </button>
           <p style="text-align:center;font-size:12.5px;color:var(--ink-mute);margin-top:9px">
             Opens a chat. Nothing is charged — you arrange pickup directly.
           </p>`
        : `<button class="btn btn-quiet btn-lg btn-block" disabled style="opacity:.55;cursor:not-allowed">No longer available</button>`;

    const related = db.items
      .filter(i => i.category === item.category && i.id !== item.id && i.status === 'ACTIVE')
      .slice(0, 4);

    return `
    <div class="page">
      <div style="padding:16px 0 0">
        <a href="#/search" class="mono" style="color:var(--ink-mute);display:inline-flex;align-items:center;gap:6px">
          ← Back to listings
        </a>
      </div>

      <div class="detail-layout">
        <div>
          <div class="gallery-main${item.isFree ? ' is-free' : ''}" id="galleryMain" style="background:${item.bg}">
            <span id="galleryGlyph">${glyphs[0]}</span>
          </div>
          <div class="gallery-thumbs">
            ${glyphs.map((g, i) => `<button class="gallery-thumb${i === 0 ? ' active' : ''}" data-gallery="${i}" data-glyph="${g}" style="background:${item.bg}">${g}</button>`).join('')}
          </div>
        </div>

        <div>
          ${statusBanner}
          <div class="detail-price-row">
            ${item.isFree
              ? `<div class="detail-price free">Free</div>${item.originalPrice ? `<div class="detail-was">${money(item.originalPrice)}</div>` : ''}`
              : `<div class="detail-price">${money(item.price)}</div>
                 ${item.originalPrice && item.originalPrice > item.price
                    ? `<div class="detail-was">${money(item.originalPrice)}</div>
                       <div class="mono" style="color:var(--ok);padding-bottom:7px">−${Math.round((1 - item.price / item.originalPrice) * 100)}%</div>`
                    : ''}`}
          </div>

          <h1 class="detail-title">${esc(item.title)}</h1>

          <div class="mono" style="color:var(--ink-mute);display:flex;gap:9px;flex-wrap:wrap;align-items:center">
            <span>Posted ${timeAgo(item.createdAt)}</span><span class="dot" style="width:3px;height:3px;background:var(--ink-faint);border-radius:50%"></span>
            <span>${item.views} views</span><span class="dot" style="width:3px;height:3px;background:var(--ink-faint);border-radius:50%"></span>
            <span>${esc(cat.en)}</span>
          </div>

          <div class="spec-grid">
            <div class="spec-cell"><div class="spec-k">Condition</div><div class="spec-v">${esc(condLabel(item.condition))}</div></div>
            <div class="spec-cell"><div class="spec-k">Pickup point</div><div class="spec-v">${esc(item.zone)}</div></div>
            <div class="spec-cell"><div class="spec-k">Category</div><div class="spec-v">${cat.glyph} ${esc(cat.en)}</div></div>
            <div class="spec-cell"><div class="spec-k">Handover</div><div class="spec-v">In person, cash or TnG</div></div>
          </div>

          <div class="seller-card" style="margin-bottom:18px">
            <div class="seller-avatar" style="background:${seller.color}">${esc(initials(seller.name))}</div>
            <div style="flex:1;min-width:0">
              <div class="seller-name">
                ${esc(seller.name)}
                <svg class="verified-tick" viewBox="0 0 16 16" fill="none" width="15" height="15"><circle cx="8" cy="8" r="7" fill="currentColor" opacity=".16"/><path d="M4.8 8.2 7 10.4l4.2-4.2" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>
              </div>
              <div class="seller-sub">★ ${seller.rating} · ${seller.deals} past handovers · ${esc(seller.zone)}</div>
            </div>
          </div>

          <div style="display:flex;gap:9px;margin-bottom:16px">
            ${cta}
            <button class="btn btn-quiet btn-lg" data-fav="${item.id}" style="flex-shrink:0;width:52px" title="Save item">
              <svg viewBox="0 0 20 20" fill="${isFav ? 'var(--loop)' : 'none'}" style="width:19px;height:19px"><path d="M10 16.5S3.5 12.6 3.5 8.2A3.7 3.7 0 0 1 10 6.1a3.7 3.7 0 0 1 6.5 2.1c0 4.4-6.5 8.3-6.5 8.3Z" stroke="${isFav ? 'var(--loop)' : 'currentColor'}" stroke-width="1.6" stroke-linejoin="round"/></svg>
            </button>
          </div>

          <div class="safety" style="margin-bottom:20px">
            <svg viewBox="0 0 20 20" fill="none"><path d="M10 3 2.5 16h15L10 3Z" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/><path d="M10 8v3.5" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/><circle cx="10" cy="13.8" r=".9" fill="currentColor"/></svg>
            <div><strong>Meet somewhere public on campus.</strong> The KK7 canteen, a residential college lobby, or the LRT station in daylight. CampusLoop never holds your money and never asks you to pay a deposit before you have seen the item.</div>
          </div>

          <div class="divider-soft"></div>
          <div class="field-label" style="margin-bottom:9px">Description</div>
          <div class="listing-prose">${esc(item.description)}</div>

          <div class="divider-soft"></div>
          <button class="btn btn-quiet btn-sm" data-report="${item.id}">
            <svg viewBox="0 0 20 20" fill="none" style="width:14px;height:14px"><path d="M10 3v9" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/><circle cx="10" cy="15.5" r="1.2" fill="currentColor"/></svg>
            Report this listing
          </button>
        </div>
      </div>

      ${related.length ? `<section class="section" style="margin-bottom:60px">
        <div class="section-head"><h2 class="section-title serif">More in <em>${esc(cat.en)}</em></h2></div>
        <div class="item-grid">${related.map((it, i) => itemCard(it, i)).join('')}</div>
      </section>` : ''}
    </div>`;
  }

  /* ══════════════════════════════════════════════════════════
     M5 · PUBLISH
     ══════════════════════════════════════════════════════════ */
  const PUBLISH_GLYPHS = {
    furniture: ['🪑', '🛋️', '🛏️', '🗄️', '💺', '🧸'],
    kitchen:   ['🍚', '🍳', '☕', '🫖', '🍲', '🥄'],
    digital:   ['💻', '🖥️', '⌨️', '🔌', '💡', '🖨️'],
    transport: ['🚲', '⛑️', '🔒', '🛹', '🎒', '🧳'],
    study:     ['📚', '📝', '📐', '🖊️', '🗂️', '📄'],
    daily:     ['🌀', '🧺', '📦', '🧴', '☂️', '👔'],
    apparel:   ['👕', '🧥', '🎒', '👟', '🧢', '👗'],
    free:      ['🎁', '📦', '🧺', '☂️', '🌀', '🪴'],
  };

  function viewPublish(params, query) {
    const me = currentUser();
    const draft = { cat: CATEGORIES[0].slug, glyph: '🪑' };

    return `
    <div class="page page-wide">
      <div style="padding:26px 0 0">
        <div class="hero-eyebrow" style="margin-bottom:12px">Module 5 · Publish</div>
        <h1 class="hero-title serif" style="font-size:clamp(30px,4vw,44px)">Post an <em>item</em></h1>
        <p class="hero-sub" style="margin-top:10px">Takes about a minute. Pick a pickup point your buyer can actually walk to.</p>
      </div>

      <div class="publish-layout">
        <form class="publish-panel" id="publishForm" novalidate>
          <div class="form-grid">
            <div class="field span-2">
              <label class="field-label" for="pTitle">Item title <span class="req">*</span></label>
              <input class="input" id="pTitle" maxlength="80" placeholder="e.g. IKEA study desk, white 100×60" required>
              <div class="field-hint">Say what it is, then the size or the colour. Buyers search on brand and size.</div>
            </div>

            <div class="field">
              <label class="field-label" for="pCategory">Category <span class="req">*</span></label>
              <select class="select" id="pCategory">
                ${CATEGORIES.map(c => `<option value="${c.slug}">${c.glyph} ${esc(c.en)} — ${esc(c.zh)}</option>`).join('')}
              </select>
            </div>

            <div class="field">
              <label class="field-label" for="pCondition">Condition <span class="req">*</span></label>
              <select class="select" id="pCondition">
                ${CONDITIONS.map(c => `<option value="${c.k}"${c.k === 'GOOD' ? ' selected' : ''}>${esc(c.label)}</option>`).join('')}
              </select>
            </div>

            <div class="field">
              <label class="field-label" for="pPrice">Your price (RM) <span class="req">*</span></label>
              <input class="input" id="pPrice" type="number" min="0" step="1" placeholder="45" required>
              <div class="field-hint">Put 0 to give it away in the Free section.</div>
            </div>

            <div class="field">
              <label class="field-label" for="pWas">Original price (RM)</label>
              <input class="input" id="pWas" type="number" min="0" step="1" placeholder="179">
              <div class="field-hint">Optional — shows buyers how much they save.</div>
            </div>

            <div class="field span-2">
              <label class="field-label" for="pZone">Pickup point <span class="req">*</span></label>
              <select class="select" id="pZone">
                ${ZONES.map(z => `<option value="${esc(z)}"${z === me.zone ? ' selected' : ''}>${esc(z)}${z === me.zone ? ' (your usual)' : ''}</option>`).join('')}
              </select>
              <div class="field-hint">This is where the buyer collects. Be specific — "KK7" is better than "campus".</div>
            </div>

            <div class="field span-2">
              <label class="field-label" for="pDesc">Description <span class="req">*</span></label>
              <textarea class="textarea" id="pDesc" maxlength="1200" placeholder="How long you used it, what is included, any damage, and why you are selling. Mentioning the flaws up front saves you a back-and-forth." required></textarea>
              <div class="field-hint"><span id="descCount">0</span> / 1200 characters</div>
            </div>

            <div class="field span-2">
              <label class="field-label">Photo</label>
              <div class="field-hint" style="margin-bottom:6px">The prototype does not upload files. Pick an icon that stands in for your photo — in the real build this becomes a multi-image upload with client-side compression.</div>
              <div class="emoji-picker" id="emojiPicker">
                ${PUBLISH_GLYPHS[CATEGORIES[0].slug].map(g =>
                  `<button type="button" class="emoji-opt${g === '🪑' ? ' active' : ''}" data-glyph="${g}">${g}</button>`).join('')}
              </div>
            </div>
          </div>

          <div style="display:flex;gap:10px;flex-wrap:wrap">
            <button class="btn btn-primary btn-lg" type="submit" style="flex:1;min-width:180px">Publish listing</button>
            <button class="btn btn-quiet btn-lg" type="button" id="fillExample">Fill an example</button>
          </div>
        </form>

        <aside class="preview-sticky">
          <div class="preview-label">Live preview</div>
          <div id="previewCard">
            ${itemCard({
              id: 'preview', title: 'Your item title appears here', price: 0, originalPrice: null,
              category: 'furniture', zone: me.zone, glyph: '🪑', glyphs: ['🪑'], bg: '#DCE4EC',
              status: 'ACTIVE', createdAt: Date.now(), isFree: true, sellerId: me.id,
            }, 0)}
          </div>
          <div class="publish-steps" style="margin-top:6px">
            <div class="publish-step"><span class="n">1</span><div><strong>Only UM students see this</strong><span>Every account is an @siswa.um.edu.my address.</span></div></div>
            <div class="publish-step"><span class="n">2</span><div><strong>No payment goes through us</strong><span>Cash or DuitNow when you hand it over.</span></div></div>
            <div class="publish-step"><span class="n">3</span><div><strong>You can mark it reserved</strong><span>Holds the item while a buyer arranges pickup.</span></div></div>
          </div>
        </aside>
      </div>
    </div>`;
  }

  /* ══════════════════════════════════════════════════════════
     M6 · MANAGE MY LISTINGS
     ══════════════════════════════════════════════════════════ */
  function viewMe(params, query) {
    const me = db.sessionUserId;
    const tab = query.get('tab') || 'listings';
    const mine = db.items.filter(i => i.sellerId === me);
    const myFavs = db.favorites.filter(f => f.userId === me).map(f => itemOf(f.itemId)).filter(Boolean);

    const counts = {
      listings: mine.length,
      active: mine.filter(i => i.status === 'ACTIVE').length,
      favorites: myFavs.length,
    };

    let body = '';
    if (tab === 'favorites') {
      body = myFavs.length
        ? `<div class="item-grid">${myFavs.map((it, i) => itemCard(it, i)).join('')}</div>`
        : emptyState('♡', 'Nothing saved yet', 'Tap the heart on any listing to keep it here while you decide.');
    } else {
      body = mine.length ? `<div class="manage-list">
        ${mine.sort((a, b) => b.createdAt - a.createdAt).map(it => rowOf(it)).join('')}
      </div>` : emptyState('📦', 'You have not posted anything yet',
          'Your listings will appear here so you can mark them reserved or sold.',
          `<a class="btn btn-primary" href="#/publish">Post your first item</a>`);
    }

    return `
    <div class="page page-wide">
      <div style="padding:26px 0 0">
        <div class="hero-eyebrow" style="margin-bottom:12px">Module 6 · Manage</div>
        <h1 class="hero-title serif" style="font-size:clamp(30px,4vw,44px)">Your <em>listings</em></h1>
        <p class="hero-sub" style="margin-top:10px">Change the status as things move. Marking an item reserved stops other students from chasing it.</p>
      </div>

      <div class="tabs">
        <a class="tab${tab === 'listings' ? ' active' : ''}" href="#/me/items?tab=listings">Listings <span class="n">${counts.listings}</span></a>
        <a class="tab${tab === 'favorites' ? ' active' : ''}" href="#/me/items?tab=favorites">Saved <span class="n">${counts.favorites}</span></a>
      </div>

      ${body}
    </div>`;
  }

  function rowOf(it) {
    const cat = catOf(it.category);
    const priceTxt = it.isFree ? 'Free' : money(it.price);
    return `<div class="manage-row">
      <div class="manage-thumb" style="background:${it.bg}">${it.glyph}</div>
      <div style="min-width:0">
        <div class="manage-title">${esc(it.title)}</div>
        <div class="manage-meta">
          <span class="status-pill status-${it.status}">${it.status.replace('_', ' ')}</span>
          <span>${priceTxt}</span><span class="dot" style="width:3px;height:3px;background:var(--ink-faint);border-radius:50%"></span>
          <span>${esc(it.zone)}</span><span class="dot" style="width:3px;height:3px;background:var(--ink-faint);border-radius:50%"></span>
          <span>${timeAgo(it.createdAt)}</span>
        </div>
      </div>
      <div class="manage-actions">
        ${it.status === 'ACTIVE' ? `<button class="btn btn-quiet btn-sm" data-status="RESERVED" data-id="${it.id}">Reserve</button>
                                    <button class="btn btn-moss btn-sm" data-status="SOLD" data-id="${it.id}">Mark sold</button>` : ''}
        ${it.status === 'RESERVED' ? `<button class="btn btn-quiet btn-sm" data-status="ACTIVE" data-id="${it.id}">Unreserve</button>
                                      <button class="btn btn-moss btn-sm" data-status="SOLD" data-id="${it.id}">Mark sold</button>` : ''}
        ${it.status === 'SOLD' ? `<span class="mono" style="color:var(--ink-mute)">Completed</span>` : ''}
        ${it.status === 'HIDDEN' ? `<button class="btn btn-quiet btn-sm" data-status="ACTIVE" data-id="${it.id}">Republish</button>` : ''}
        <a class="btn btn-quiet btn-sm" href="#/item/${it.id}">View</a>
      </div>
    </div>`;
  }

  /* ══════════════════════════════════════════════════════════
     M7 · MESSAGING
     ══════════════════════════════════════════════════════════ */
  function viewMessages() {
    const me = db.sessionUserId;
    const convs = db.conversations
      .filter(c => c.buyerId === me || c.sellerId === me || true)
      .sort((a, b) => b.lastAt - a.lastAt);

    const list = convs.map(c => {
      const other = userOf(c.buyerId === me ? c.sellerId : c.buyerId);
      const it = itemOf(c.itemId);
      const last = c.messages[c.messages.length - 1];
      const unread = c.messages.filter(m => !m.read && m.senderId !== me).length;
      return `<div class="conv-item" data-conv="${c.id}">
        <div class="conv-avatar" style="background:${other.color}">
          ${esc(initials(other.name))}
          ${it ? `<span class="conv-thumb">${it.glyph}</span>` : ''}
        </div>
        <div style="min-width:0">
          <div class="conv-name">${esc(other.name)}<span class="conv-time">${timeAgo(c.lastAt)}</span></div>
          <div class="conv-preview">${it ? esc(it.title) + ' · ' : ''}${esc(last ? last.text : '')}</div>
        </div>
        ${unread ? `<span class="conv-unread">${unread}</span>` : `<span></span>`}
      </div>`;
    }).join('');

    return `<div class="msg-layout is-idle">
      <aside class="msg-list">
        <div class="msg-list-head"><h2 class="serif">Messages</h2></div>
        ${convs.length ? list : emptyState('💬', 'No conversations yet', 'Message a seller from any listing to start one.')}
      </aside>
      <section class="chat-pane" style="align-items:center;justify-content:center;text-align:center;padding:40px">
        <div class="empty-glyph">💬</div>
        <div class="empty-title serif" style="margin-top:12px">Pick a<span class="serif" style="font-style:italic"> conversation</span></div>
        <div class="empty-sub" style="margin-top:7px">Chats are how you agree a price and a time. Everything else happens in person.</div>
      </section>
    </div>`;
  }

  function viewChat(params) {
    const me = db.sessionUserId;
    const conv = db.conversations.find(c => c.id === params.conversationId);
    if (!conv) return viewNotFound();

    conv.messages.forEach(m => { if (m.senderId !== me) m.read = true; });
    save();

    const other = userOf(conv.buyerId === me ? conv.sellerId : conv.buyerId);
    const it = itemOf(conv.itemId);
    const sorted = db.conversations.slice().sort((a, b) => b.lastAt - a.lastAt);

    const list = sorted.map(c => {
      const o = userOf(c.buyerId === me ? c.sellerId : c.buyerId);
      const ci = itemOf(c.itemId);
      const last = c.messages[c.messages.length - 1];
      const unread = c.messages.filter(m => !m.read && m.senderId !== me).length;
      return `<div class="conv-item${c.id === conv.id ? ' active' : ''}" data-conv="${c.id}">
        <div class="conv-avatar" style="background:${o.color}">${esc(initials(o.name))}${ci ? `<span class="conv-thumb">${ci.glyph}</span>` : ''}</div>
        <div style="min-width:0">
          <div class="conv-name">${esc(o.name)}<span class="conv-time">${timeAgo(c.lastAt)}</span></div>
          <div class="conv-preview">${esc(last ? last.text : '')}</div>
        </div>
        ${unread ? `<span class="conv-unread">${unread}</span>` : '<span></span>'}
      </div>`;
    }).join('');

    const bubbles = conv.messages.map(m => {
      const mine = m.senderId === me;
      return `<div class="bubble-wrap${mine ? ' mine' : ''}">
        <div class="bubble">${esc(m.text)}</div>
        <span class="bubble-time">${clockOf(m.at)}</span>
      </div>`;
    }).join('');

    const quick = ['Is this still available?', 'Can you do a bit less?', 'Can we meet at the KK7 canteen?', 'I can collect today'];

    return `<div class="msg-layout">
      <aside class="msg-list">
        <div class="msg-list-head"><h2 class="serif">Messages</h2></div>
        ${list}
      </aside>
      <section class="chat-pane">
        <div class="chat-head">
          <div class="conv-avatar" style="background:${other.color}">${esc(initials(other.name))}</div>
          <div>
            <div style="font-weight:600;font-size:15px">${esc(other.name)}</div>
            <div class="mono" style="color:var(--ink-mute)">★ ${other.rating} · ${esc(other.zone)}</div>
          </div>
          ${it ? `<a class="chat-item-ref" href="#/item/${it.id}">
            <span class="t">${it.glyph}</span>
            <span class="nm">${esc(it.title)}</span>
            <span style="font-family:var(--ff-display);font-size:15px">${it.isFree ? 'Free' : money(it.price)}</span>
          </a>` : ''}
        </div>
        <div class="chat-body" id="chatBody">${bubbles}</div>
        <div class="quick-replies">
          ${quick.map(q => `<button class="quick-reply" data-quick="${esc(q)}">${esc(q)}</button>`).join('')}
        </div>
        <form class="chat-compose" id="chatForm" data-conv="${conv.id}">
          <textarea class="input" id="chatInput" rows="1" placeholder="Write a message…" aria-label="Message"></textarea>
          <button class="btn btn-primary" type="submit" style="height:44px">
            Send
          </button>
        </form>
      </section>
    </div>`;
  }

  /* ══════════════════════════════════════════════════════════
     M1 · AUTH
     ══════════════════════════════════════════════════════════ */
  function authSide() {
    return `<aside class="auth-side">
      <div>
        <div style="font-family:var(--ff-display);font-size:23px;color:#F4EFE6">Campus<span style="font-style:italic;color:#F2C88E">Loop</span></div>
      </div>
      <div>
        <div class="auth-quote serif">“I fly home in three days and I have a whole room <em>to give away</em>.”</div>
        <div class="auth-quote-attr">Nadia, final year · KK7</div>
        <div class="auth-facts">
          <div class="auth-fact"><span class="n">1</span><span>Sign up with your UM student address — that is the only thing keeping this place safe.</span></div>
          <div class="auth-fact"><span class="n">2</span><span>Every listing is tied to a pickup point you can walk to in under ten minutes.</span></div>
          <div class="auth-fact"><span class="n">3</span><span>Money never passes through CampusLoop. You meet, you check, you pay.</span></div>
        </div>
      </div>
      <div class="mono" style="opacity:.6;font-size:10px">A student project for WIX2002 · not affiliated with Universiti Malaya</div>
    </aside>`;
  }

  function viewLogin() {
    return `<div class="auth-wrap">
      ${authSide()}
      <div class="auth-main">
        <div class="auth-card">
          <h1 class="auth-title">Welcome <em style="font-style:italic;color:var(--loop)">back</em></h1>
          <p class="auth-sub">Sign in with the email you registered with. In this prototype any address works, but the demo account <span class="mono" style="color:var(--ink)">chenw</span> is already populated with listings and chats.</p>
          <form class="auth-form" id="loginForm">
            <div class="field">
              <label class="field-label" for="loginEmail">Student email</label>
              <input class="input" id="loginEmail" type="email" placeholder="chenw@siswa.um.edu.my" value="chenw@siswa.um.edu.my" required>
            </div>
            <div class="field">
              <label class="field-label" for="loginPw">Password</label>
              <input class="input" id="loginPw" type="password" placeholder="••••••••" value="demo1234" required>
              <div class="field-hint">Prototype only — no real authentication happens.</div>
            </div>
            <button class="btn btn-primary btn-lg btn-block" type="submit">Sign in</button>
          </form>
          <div class="auth-switch">New here? <a href="#/register">Create an account</a></div>
        </div>
      </div>
    </div>`;
  }

  function viewRegister() {
    return `<div class="auth-wrap">
      ${authSide()}
      <div class="auth-main">
        <div class="auth-card">
          <h1 class="auth-title">Join the <em style="font-style:italic;color:var(--loop)">loop</em></h1>
          <p class="auth-sub">Only Universiti Malaya students. Your address must end in <strong>@siswa.um.edu.my</strong> — that is the whole verification step.</p>
          <form class="auth-form" id="registerForm">
            <div class="field">
              <label class="field-label" for="regEmail">Student email</label>
              <div class="email-prefix">
                <input id="regEmail" type="text" placeholder="yourname" required>
                <span class="suffix">@siswa.um.edu.my</span>
              </div>
            </div>
            <div class="field">
              <label class="field-label" for="regName">Display name</label>
              <input class="input" id="regName" placeholder="How other students will see you" required>
            </div>
            <div class="field">
              <label class="field-label" for="regZone">Usual pickup zone</label>
              <select class="select" id="regZone">
                ${ZONES.map(z => `<option value="${esc(z)}">${esc(z)}</option>`).join('')}
              </select>
              <div class="field-hint">Defaults your listings to this point. You can change it per item.</div>
            </div>
            <div class="field">
              <label class="field-label" for="regPw">Password</label>
              <input class="input" id="regPw" type="password" placeholder="At least 8 characters" required>
            </div>
            <button class="btn btn-primary btn-lg btn-block" type="submit">Create account</button>
          </form>
          <div class="auth-switch">Already have an account? <a href="#/login">Sign in</a></div>
        </div>
      </div>
    </div>`;
  }

  /* ══════════════════════════════════════════════════════════
     M8 · ADMIN
     ══════════════════════════════════════════════════════════ */
  function viewAdmin(params, query) {
    const tab = query.get('tab') || 'dashboard';
    const pending = db.items.filter(i => i.status === 'PENDING_REVIEW');
    const openReports = db.reports.filter(r => r.status === 'OPEN');
    const sold = db.items.filter(i => i.status === 'SOLD');
    const active = db.items.filter(i => i.status === 'ACTIVE');

    const nav = (key, label, n) => `<a class="admin-link${tab === key ? ' active' : ''}" href="#/admin?tab=${key}">${esc(label)}${n != null && n ? ` <span style="margin-left:auto;font-family:var(--ff-mono);font-size:10px;opacity:.7">${n}</span>` : ''}</a>`;

    let body = '';

    if (tab === 'dashboard') {
      const revenue = sold.reduce((s, i) => s + i.price, 0);
      const savedKg = sold.length * 8.4;
      const topCats = CATEGORIES.map(c => ({
        ...c, n: db.items.filter(i => i.category === c.slug).length,
      })).sort((a, b) => b.n - a.n);
      const maxN = Math.max(...topCats.map(c => c.n), 1);

      body = `
        <div class="kpi-grid">
          <div class="kpi-card"><div class="kpi-k">Live listings</div><div class="kpi-v serif">${active.length}</div></div>
          <div class="kpi-card"><div class="kpi-k">Completed handovers</div><div class="kpi-v serif">${sold.length}</div></div>
          <div class="kpi-card"><div class="kpi-k">Value reused</div><div class="kpi-v serif">${money(revenue)}</div></div>
          <div class="kpi-card"><div class="kpi-k">Est. waste diverted</div><div class="kpi-v serif">${savedKg.toFixed(1)}<small> kg</small></div></div>
          <div class="kpi-card"><div class="kpi-k">Open reports</div><div class="kpi-v serif" style="color:${openReports.length ? 'var(--danger)' : 'inherit'}">${openReports.length}</div></div>
        </div>

        <div class="section-head"><h2 class="section-title serif" style="font-size:26px">Listings by <em>category</em></h2></div>
        <div class="card" style="margin-bottom:26px">
          ${topCats.map(c => `<div style="display:grid;grid-template-columns:150px 1fr 34px;gap:13px;align-items:center;padding:6px 0">
            <div style="font-size:13.5px">${c.glyph} ${esc(c.en)}</div>
            <div style="height:9px;background:var(--paper-warm);border-radius:100px;overflow:hidden">
              <div style="height:100%;width:${Math.round(c.n / maxN * 100)}%;background:var(--moss);border-radius:100px;transition:width .6s"></div>
            </div>
            <div class="mono" style="text-align:right;color:var(--ink-mute)">${c.n}</div>
          </div>`).join('')}
        </div>

        <div class="section-head"><h2 class="section-title serif" style="font-size:26px">Recent <em>activity</em></h2></div>
        <div class="table-wrap"><table class="data-table">
          <thead><tr><th>Item</th><th>Status</th><th>Zone</th><th>Posted</th></tr></thead>
          <tbody>${db.items.slice().sort((a, b) => b.createdAt - a.createdAt).slice(0, 8).map(i =>
            `<tr><td style="font-weight:500">${i.glyph} ${esc(i.title)}</td>
             <td><span class="status-pill status-${i.status}">${i.status.replace('_', ' ')}</span></td>
             <td>${esc(i.zone)}</td><td class="mono" style="color:var(--ink-mute)">${timeAgo(i.createdAt)}</td></tr>`).join('')}
          </tbody></table></div>`;
    }

    if (tab === 'review') {
      body = `
        <div class="section-head"><h2 class="section-title serif" style="font-size:26px">Items awaiting <em>review</em></h2>
          <span class="mono" style="color:var(--ink-mute)">Flagged by the keyword filter</span></div>
        ${pending.length ? `<div class="manage-list">${pending.map(i => `<div class="manage-row">
          <div class="manage-thumb" style="background:${i.bg}">${i.glyph}</div>
          <div><div class="manage-title">${esc(i.title)}</div>
            <div class="manage-meta"><span class="status-pill status-PENDING_REVIEW">pending</span><span>${esc(i.zone)}</span></div></div>
          <div class="manage-actions">
            <button class="btn btn-moss btn-sm" data-approve="${i.id}">Approve</button>
            <button class="btn btn-quiet btn-sm" data-remove="${i.id}">Remove</button>
          </div></div>`).join('')}</div>`
        : emptyState('✓', 'Nothing is waiting', 'Everything submitted has cleared the keyword filter.')}`;
    }

    if (tab === 'reports') {
      body = `
        <div class="section-head"><h2 class="section-title serif" style="font-size:26px">Open <em>reports</em></h2></div>
        ${openReports.length ? `<div class="table-wrap"><table class="data-table">
          <thead><tr><th>Reported item</th><th>Reason</th><th>Reported by</th><th>Age</th><th>Action</th></tr></thead>
          <tbody>${openReports.map(r => {
            const it = itemOf(r.target);
            return `<tr>
              <td style="font-weight:500">${it ? it.glyph + ' ' + esc(it.title) : '—'}</td>
              <td style="max-width:280px;color:var(--ink-soft)">${esc(r.reason)}</td>
              <td>${esc(userOf(r.reporter).name)}</td>
              <td class="mono" style="color:var(--ink-mute)">${timeAgo(r.createdAt)}</td>
              <td><button class="btn btn-moss btn-sm" data-resolve="${r.id}">Resolve</button></td>
            </tr>`;
          }).join('')}</tbody></table></div>`
        : emptyState('✓', 'No open reports', 'The moderation queue is clear.')}`;
    }

    if (tab === 'all') {
      body = `
        <div class="section-head"><h2 class="section-title serif" style="font-size:26px">All <em>listings</em></h2></div>
        <div class="table-wrap"><table class="data-table">
          <thead><tr><th>Item</th><th>Seller</th><th>Price</th><th>Status</th><th>Zone</th><th></th></tr></thead>
          <tbody>${db.items.map(i => `<tr>
            <td style="font-weight:500">${i.glyph} ${esc(i.title)}</td>
            <td>${esc(userOf(i.sellerId).name)}</td>
            <td>${i.isFree ? 'Free' : money(i.price)}</td>
            <td><span class="status-pill status-${i.status}">${i.status.replace('_', ' ')}</span></td>
            <td>${esc(i.zone)}</td>
            <td><button class="btn btn-quiet btn-sm" data-remove="${i.id}">Remove</button></td>
          </tr>`).join('')}</tbody></table></div>`;
    }

    return `<div class="admin-layout">
      <nav class="admin-nav">
        <div class="h">Moderation</div>
        ${nav('dashboard', 'Dashboard')}
        ${nav('review', 'Review queue', pending.length)}
        ${nav('reports', 'Reports', openReports.length)}
        ${nav('all', 'All listings')}
        <div class="h" style="margin-top:16px">Back</div>
        <a class="admin-link" href="#/">← To the site</a>
      </nav>
      <main class="admin-main">${body}</main>
    </div>`;
  }

  /* ══════════════════════════════════════════════════════════
     404
     ══════════════════════════════════════════════════════════ */
  function viewNotFound() {
    return `<div class="page" style="padding:80px 0">
      ${emptyState('🧭', 'This page does not exist',
        'The link may be out of date, or the listing was removed.',
        `<a class="btn btn-primary" href="#/">Back to the home page</a>`)}
    </div>`;
  }

  /* ══════════════════════════════════════════════════════════
     EVENT WIRING
     ══════════════════════════════════════════════════════════ */

  function setQuery(mutate) {
    const [path, qs] = currentPath().split('?');
    const q = new URLSearchParams(qs || '');
    mutate(q);
    const s = q.toString();
    navigate('#' + path + (s ? '?' + s : ''));
  }

  function toggleInList(q, key, value) {
    const cur = (q.get(key) || '').split(',').filter(Boolean);
    const i = cur.indexOf(value);
    if (i >= 0) cur.splice(i, 1); else cur.push(value);
    if (cur.length) q.set(key, cur.join(',')); else q.delete(key);
  }

  function wire(root, path, params, query) {
    /* --- favourite toggle (event delegation on cards + detail) --- */
    $$('[data-fav]', root).forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        const id = btn.dataset.fav;
        const me = db.sessionUserId;
        const idx = db.favorites.findIndex(f => f.userId === me && f.itemId === id);
        if (idx >= 0) {
          db.favorites.splice(idx, 1);
          toast('Removed from saved', '♡');
        } else {
          db.favorites.push({ userId: me, itemId: id });
          toast('Saved — find it under your saved items', '♥');
        }
        save();
        render();
      });
    });

    /* --- search filters --- */
    $$('[data-fcat]', root).forEach(btn => btn.addEventListener('click', () =>
      setQuery(q => toggleInList(q, 'cat', btn.dataset.fcat))));
    $$('[data-fcond]', root).forEach(btn => btn.addEventListener('click', () =>
      setQuery(q => toggleInList(q, 'cond', btn.dataset.fcond))));
    $$('[data-fzone]', root).forEach(btn => btn.addEventListener('click', () =>
      setQuery(q => toggleInList(q, 'zone', btn.dataset.fzone))));
    const freeBtn = $('[data-ffree]', root);
    if (freeBtn) freeBtn.addEventListener('click', () => setQuery(q => {
      if (q.get('free') === '1') q.delete('free'); else q.set('free', '1');
    }));
    $$('[data-fchip]', root).forEach(btn => btn.addEventListener('click', () => {
      const k = btn.dataset.fchip;
      if (k === 'free') setQuery(q => q.delete('free'));
      else setQuery(q => toggleInList(q, k, btn.dataset.value));
    }));
    const clear = $('#clearFilters', root);
    if (clear) clear.addEventListener('click', () => navigate('#/search'));
    const sortSel = $('#sortSelect', root);
    if (sortSel) sortSel.addEventListener('change', () =>
      setQuery(q => q.set('sort', sortSel.value)));
    const minI = $('#minPrice', root), maxI = $('#maxPrice', root);
    const applyPrice = () => setQuery(q => {
      if (minI.value) q.set('min', minI.value); else q.delete('min');
      if (maxI.value) q.set('max', maxI.value); else q.delete('max');
    });
    if (minI) minI.addEventListener('change', applyPrice);
    if (maxI) maxI.addEventListener('change', applyPrice);

    /* --- gallery --- */
    $$('[data-gallery]', root).forEach(btn => btn.addEventListener('click', () => {
      $$('.gallery-thumb', root).forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      const g = $('#galleryGlyph', root);
      if (g) g.textContent = btn.dataset.glyph;
      const main = $('#galleryMain', root);
      if (main) { main.style.animation = 'none'; void main.offsetWidth; main.style.animation = 'cardIn .32s ease'; }
    }));

    /* --- start conversation --- */
    $$('[data-message]', root).forEach(btn => btn.addEventListener('click', () => {
      const itemId = btn.dataset.message;
      const item = itemOf(itemId);
      if (!item) return;
      const me = db.sessionUserId;
      if (item.sellerId === me) { toast('This is your own listing', '!'); return; }

      let conv = db.conversations.find(c =>
        c.itemId === itemId && c.buyerId === me && c.sellerId === item.sellerId);
      if (!conv) {
        conv = {
          id: 'c' + Date.now(), itemId, buyerId: me, sellerId: item.sellerId,
          messages: [{
            id: 'm' + Date.now(), senderId: me,
            text: `Hi! Is "${item.title}" still available?`,
            at: Date.now(), read: false,
          }],
          lastAt: Date.now(),
        };
        db.conversations.push(conv);
        save();
        toast('Conversation started', '💬');
      }
      navigate('#/chat/' + conv.id);
    }));

    /* --- select conversation --- */
    $$('[data-conv]', root).forEach(el => el.addEventListener('click', () =>
      navigate('#/chat/' + el.dataset.conv)));

    /* --- chat send --- */
    const chatForm = $('#chatForm', root);
    if (chatForm) {
      const conv = db.conversations.find(c => c.id === chatForm.dataset.conv);
      const input = $('#chatInput', root);
      const body = $('#chatBody', root);

      const scrollBottom = () => { if (body) body.scrollTop = body.scrollHeight; };
      scrollBottom();

      const send = (text) => {
        text = (text || '').trim();
        if (!text || !conv) return;
        conv.messages.push({
          id: 'm' + Date.now() + Math.random().toString(36).slice(2, 6),
          senderId: db.sessionUserId, text, at: Date.now(), read: true,
        });
        conv.lastAt = Date.now();
        save();
        render();
        requestAnimationFrame(() => {
          const b = $('#chatBody');
          if (b) b.scrollTop = b.scrollHeight;
          const inp = $('#chatInput');
          if (inp) inp.focus();
        });
      };

      chatForm.addEventListener('submit', (e) => { e.preventDefault(); send(input.value); });
      input.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(input.value); }
      });
      $$('[data-quick]', root).forEach(btn => btn.addEventListener('click', () => send(btn.dataset.quick)));
    }

    /* --- status changes in manage --- */
    $$('[data-status]', root).forEach(btn => btn.addEventListener('click', () => {
      const it = itemOf(btn.dataset.id);
      if (!it) return;
      it.status = btn.dataset.status;
      save();
      toast(`Marked as ${btn.dataset.status.toLowerCase()}`, '✓');
      render();
    }));

    /* --- admin actions --- */
    $$('[data-approve]', root).forEach(btn => btn.addEventListener('click', () => {
      const it = itemOf(btn.dataset.approve);
      if (it) { it.status = 'ACTIVE'; save(); toast('Listing approved', '✓'); render(); }
    }));
    $$('[data-remove]', root).forEach(btn => btn.addEventListener('click', () => {
      const it = itemOf(btn.dataset.remove);
      if (it) { it.status = 'REMOVED'; save(); toast('Listing removed', '⚑'); render(); }
    }));
    $$('[data-resolve]', root).forEach(btn => btn.addEventListener('click', () => {
      const r = db.reports.find(x => x.id === btn.dataset.resolve);
      if (r) { r.status = 'RESOLVED'; save(); toast('Report resolved', '✓'); render(); }
    }));
    $$('[data-report]', root).forEach(btn => btn.addEventListener('click', () => {
      const id = btn.dataset.report;
      db.reports.push({
        id: 'r' + Date.now(), reporter: db.sessionUserId, target: id,
        reason: 'Reported from the item page (prototype)', status: 'OPEN', createdAt: Date.now(),
      });
      save();
      toast('Thanks — a moderator will look at it', '⚑');
    }));

    /* --- publish form --- */
    const pf = $('#publishForm', root);
    if (pf) {
      const title = $('#pTitle', root), catSel = $('#pCategory', root),
            price = $('#pPrice', root), was = $('#pWas', root),
            zone = $('#pZone', root), cond = $('#pCondition', root),
            desc = $('#pDesc', root), picker = $('#emojiPicker', root),
            preview = $('#previewCard', root), counter = $('#descCount', root);
      let chosenGlyph = '🪑';

      const bgFor = (slug) => ({
        furniture: '#DCE4EC', kitchen: '#EDE4D3', digital: '#DAE3EA', transport: '#E8E0EC',
        study: '#EFE3D4', daily: '#E2E8E5', apparel: '#E9E1DA', free: '#E8E0EC',
      }[slug] || '#E5E7DE');

      const refreshPreview = () => {
        const p = Number(price.value || 0);
        const fake = {
          id: 'preview', title: title.value || 'Your item title appears here',
          price: p, originalPrice: was.value ? Number(was.value) : null,
          category: catSel.value, zone: zone.value, glyph: chosenGlyph, glyphs: [chosenGlyph],
          bg: bgFor(catSel.value), status: 'ACTIVE', createdAt: Date.now(),
          isFree: p === 0 || catSel.value === 'free', sellerId: db.sessionUserId,
        };
        preview.innerHTML = itemCard(fake, 0);
      };

      const rebuildPicker = () => {
        const opts = PUBLISH_GLYPHS[catSel.value] || PUBLISH_GLYPHS.furniture;
        chosenGlyph = opts[0];
        picker.innerHTML = opts.map((g, i) =>
          `<button type="button" class="emoji-opt${i === 0 ? ' active' : ''}" data-glyph="${g}">${g}</button>`).join('');
        bindPicker();
      };

      const bindPicker = () => {
        $$('.emoji-opt', picker).forEach(b => b.addEventListener('click', () => {
          $$('.emoji-opt', picker).forEach(x => x.classList.remove('active'));
          b.classList.add('active');
          chosenGlyph = b.dataset.glyph;
          refreshPreview();
        }));
      };
      bindPicker();

      [title, price, was, zone, desc].forEach(el =>
        el.addEventListener('input', refreshPreview));
      catSel.addEventListener('change', () => { rebuildPicker(); refreshPreview(); });
      cond.addEventListener('change', refreshPreview);
      desc.addEventListener('input', () => { counter.textContent = desc.value.length; });

      $('#fillExample', root).addEventListener('click', () => {
        title.value = 'Study desk with drawer, white';
        catSel.value = 'furniture'; rebuildPicker();
        price.value = 45; was.value = 179;
        zone.value = currentUser().zone; cond.value = 'GOOD';
        desc.value = 'Used for one semester. Small scratch on the top surface, otherwise solid.\n\nDisassembles flat, fits in a car boot. Selling because I fly home on the 28th.';
        counter.textContent = desc.value.length;
        refreshPreview();
      });

      pf.addEventListener('submit', (e) => {
        e.preventDefault();
        const t = title.value.trim(), p = price.value.trim(), d = desc.value.trim();
        if (!t) { toast('Give the item a title', '!'); title.focus(); return; }
        if (p === '' || Number(p) < 0) { toast('Set a price — use 0 to give it away', '!'); price.focus(); return; }
        if (d.length < 15) { toast('Add a few more words to the description', '!'); desc.focus(); return; }

        const blob = (t + ' ' + d).toLowerCase();
        const hit = BANNED.find(w => blob.includes(w.toLowerCase()));

        const newItem = {
          id: 'i' + Date.now(),
          sellerId: db.sessionUserId,
          title: t,
          price: Number(p),
          originalPrice: was.value ? Number(was.value) : null,
          category: catSel.value,
          zone: zone.value,
          condition: cond.value,
          glyph: chosenGlyph,
          glyphs: [chosenGlyph, chosenGlyph],
          bg: bgFor(catSel.value),
          description: d,
          status: hit ? 'PENDING_REVIEW' : 'ACTIVE',
          createdAt: Date.now(),
          views: 0,
          isFree: Number(p) === 0 || catSel.value === 'free',
        };
        db.items.unshift(newItem);
        save();

        if (hit) {
          toast('Held for review — it matched our keyword filter', '⚑');
          navigate('#/me/items');
        } else {
          toast('Listing published', '✓');
          navigate('#/item/' + newItem.id);
        }
      });
    }

    /* --- auth forms --- */
    const lf = $('#loginForm', root);
    if (lf) lf.addEventListener('submit', (e) => {
      e.preventDefault();
      const em = $('#loginEmail', root).value.trim().toLowerCase();
      const found = db.users.find(u => u.email.toLowerCase() === em);
      if (!found) { toast('No account with that email — try chenw@siswa.um.edu.my', '!'); return; }
      db.sessionUserId = found.id;
      save();
      toast('Welcome back, ' + found.name.split(' ')[0], '✓');
      navigate('#/');
    });

    const rf = $('#registerForm', root);
    if (rf) rf.addEventListener('submit', (e) => {
      e.preventDefault();
      const prefix = $('#regEmail', root).value.trim().replace(/@.*$/, '');
      const name = $('#regName', root).value.trim();
      const zone = $('#regZone', root).value;
      const pw = $('#regPw', root).value;
      if (!prefix) { toast('Enter the part before @siswa.um.edu.my', '!'); return; }
      if (!name) { toast('Pick a display name', '!'); return; }
      if (pw.length < 8) { toast('Password needs at least 8 characters', '!'); return; }

      const email = prefix + '@siswa.um.edu.my';
      if (db.users.some(u => u.email === email)) { toast('That address is already registered', '!'); return; }

      const colors = ['#6F63A8', '#3F7A9B', '#C8952C', '#2E6653', '#B3341F', '#7A5230'];
      const nu = {
        id: 'u' + Date.now(), name, email, zone,
        color: colors[db.users.length % colors.length],
        rating: 0, deals: 0, joined: new Date().toISOString().slice(0, 10), admin: false,
      };
      db.users.push(nu);
      db.sessionUserId = nu.id;
      save();
      toast('Account created — welcome to CampusLoop', '✓');
      navigate('#/');
    });

    /* --- header search --- */
    const hs = $('#headerSearch', root.closest('body') || document);
    if (hs && !hs.dataset.bound) {
      hs.dataset.bound = '1';
      hs.addEventListener('submit', (e) => {
        e.preventDefault();
        const q = $('#headerSearchInput').value.trim();
        navigate('#/search' + (q ? '?q=' + encodeURIComponent(q) : ''));
      });
    }
  }

  /* ──────────────────────── register routes ──────────────────────── */
  route('/', viewHome);
  route('/search', viewSearch);
  route('/category/:slug', viewCategory);
  route('/item/:id', viewItem);
  route('/publish', viewPublish);
  route('/me/items', viewMe);
  route('/messages', viewMessages);
  route('/chat/:conversationId', viewChat);
  route('/login', viewLogin);
  route('/register', viewRegister);
  route('/admin', viewAdmin);

  window.addEventListener('hashchange', render);
  render();

  /* developer helper */
  window.__renderForTest = render;
  window.__resetDemo = () => {
    localStorage.removeItem(KEY);
    db = seedDB();
    save();
    render();
    toast('Demo data reset', '↻');
  };
})();
