/* ═══════════════════════════════════════════════════════════
   CampusLoop — prototype application logic
   Single-page, hash-routed, localStorage-persisted.
   Modules: M1 auth (Google sign-in) · M2 browse · M3 search · M4 detail
            M5 publish · M6 manage · M7 messaging · M8 admin
            M9 orders (confirm → despatch → receipt, 7-day auto rules)
   ═══════════════════════════════════════════════════════════ */
(function () {
  'use strict';

  /* ──────────────────────── DATA: enums ──────────────────────── */
  const CATEGORIES = [
    { slug: 'furniture', zh: '家具家居', en: 'Furniture', glyph: '🛋️' },
    { slug: 'kitchen',   zh: '厨房用品', en: 'Kitchen',   glyph: '🍚' },
    { slug: 'digital',   zh: '电子数码', en: 'Electronics', glyph: '💻' },
    { slug: 'transport', zh: '交通出行', en: 'Transport', glyph: '🚲' },
    { slug: 'study',     zh: '学习考试', en: 'Study',     glyph: '📚' },
    { slug: 'daily',     zh: '生活日用', en: 'Daily',     glyph: '🧺' },
    { slug: 'apparel',   zh: '衣服服饰', en: 'Apparel',   glyph: '👕' },
    { slug: 'bags',      zh: '包和鞋',   en: 'Bags & Shoes', glyph: '👜' },
    { slug: 'appliances', zh: '小家电',  en: 'Appliances', glyph: '🔌' },
    { slug: 'beauty',    zh: '美妆个护', en: 'Beauty',    glyph: '💄' },
    { slug: 'games',     zh: '游戏爱好', en: 'Games & Hobbies', glyph: '🎮' },
    { slug: 'music',     zh: '乐器',     en: 'Musical Instruments', glyph: '🎸' },
    { slug: 'sports',    zh: '运动户外', en: 'Sports & Outdoors', glyph: '🏸' },
    { slug: 'pets',      zh: '宠物用品', en: 'Pet Supplies', glyph: '🐾' },
    { slug: 'tickets',   zh: '门票',     en: 'Tickets',   glyph: '🎫' },
    { slug: 'food_halal',    zh: '清真食品（未拆封）',   en: 'Halal Food (unopened)',     glyph: '🥫' },
    { slug: 'food_nonhalal', zh: '非清真食品（未拆封）', en: 'Non-halal Food (unopened)', glyph: '🍜' },
    { slug: 'others',    zh: '其他',     en: 'Others',    glyph: '📦' },
    { slug: 'free',      zh: '免费赠送', en: 'Free',      glyph: '🎁' },
  ];

  // Pickup areas, grouped the way they are shown in the menus and the filter.
  // To add a place, put its name in the right group. Do not rename one that is
  // already in use: listings store the name itself.
  const ZONE_GROUPS = [
    { label: 'Residential colleges', zones: [
      'KK1', 'KK2', 'KK3', 'KK4', 'KK5', 'KK6', 'KK7', 'KK8', 'KK9', 'KK10', 'KK11', 'KK12',
      'International House' ] },
    { label: 'Around campus', zones: [
      'KK7 Canteen', 'KK12 Café', 'Gateway', 'UM Sentral', 'LRT Universiti',
      'FSKTM Block A', 'Faculty of Arts' ] },
    { label: 'Petaling Jaya side', zones: [
      'Centrestage', 'Ryan & Miho', 'Pacific 63', 'Pacific Star', 'PJ Midtown', 'Atwater',
      "Avenue D'Vogue", 'Seventeen Residences', 'Tiara Damansara', 'Jasmine Tower',
      'University Tower', 'Mahsa Avenue' ] },
    { label: 'Bangsar South & Pantai', zones: [
      'South View', 'Southlink', 'Vista Komanwel', 'Vista Angkasa', 'KL Gateway Residences',
      'Residence Kerinchi', 'Camellia', 'Novum', 'Laurel Residence', 'Komune Living',
      'Pantai Hillpark', 'Pantai Panorama' ] },
  ];
  const ZONES = ZONE_GROUPS.flatMap(g => g.zones);
  const zoneOptions = (chosen, note = '') => ZONE_GROUPS.map(g =>
    `<optgroup label="${esc(g.label)}">${g.zones.map(z =>
      `<option value="${esc(z)}"${z === chosen ? ' selected' : ''}>${esc(z)}${z === chosen ? note : ''}</option>`).join('')}</optgroup>`).join('');

  const CONDITIONS = [
    { k: 'NEW',      label: 'Like new',  zh: '几乎全新' },
    { k: 'GOOD',     label: 'Good',      zh: '良好' },
    { k: 'FAIR',     label: 'Fair',      zh: '有使用痕迹' },
    { k: 'WELL_USED',label: 'Well used', zh: '明显磨损' },
  ];

  const STATUS_ORDER = ['ACTIVE', 'RESERVED', 'SOLD', 'HIDDEN', 'PENDING_REVIEW', 'REMOVED'];

  /* order lifecycle:
       AWAITING_BOTH     one side has confirmed, the other has not
       AWAITING_DESPATCH both confirmed -> seller has 7 days to hand over
       AWAITING_RECEIPT  seller confirmed despatch -> buyer has 7 days to confirm
       COMPLETED         buyer confirmed receipt
       AUTO_COMPLETED    buyer did nothing for 7 days -> auto receipt
       CANCELLED         seller did nothing for 7 days -> auto cancel            */
  const ORDER_STATES = {
    AWAITING_BOTH:     { en: 'Waiting for both sides', zh: '等待双方确认', cls: 'pending' },
    AWAITING_DESPATCH: { en: 'Awaiting despatch',      zh: '待发货',       cls: 'warn' },
    AWAITING_RECEIPT:  { en: 'Awaiting receipt',       zh: '待收货',       cls: 'info' },
    COMPLETED:         { en: 'Completed',              zh: '已完成',       cls: 'done' },
    AUTO_COMPLETED:    { en: 'Auto-received',          zh: '自动收货',     cls: 'done' },
    CANCELLED:         { en: 'Cancelled',              zh: '已取消',       cls: 'dead' },
  };

  const DAY = 86400000;
  const DESPATCH_WINDOW = 7 * DAY;
  const RECEIPT_WINDOW = 7 * DAY;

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
  /* No demo listings. The site opens empty on purpose: a reviewer should see
     their own photos and their own words, not twenty-three invented ones that
     have to be explained away. Accounts stay, because a trade needs two sides
     and nobody wants to register three logins to try the flow. */
  const SEED_ITEMS = [];

  /* ──────────────────────── DATA: seed conversations ──────────────────────── */
  /* Empty too. A conversation only exists because somebody asked about a real
     listing, and there are no listings until a student posts one. */
  const SEED_CONVS = [];

  /* ──────────────────────── DATA: seed reports ──────────────────────── */
  const SEED_REPORTS = [];

  /* ──────────────────────── DATA: seed orders ──────────────────────── */
  /* A trade needs a listing, so nothing to seed. */
  const SEED_ORDERS = [];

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
        })).sort((a, b) => a.at - b.at),
        lastAt: now - Math.min(...c.msgs.map(m => m.min)) * 60000,
      })),
      favorites: [],
      reports: SEED_REPORTS.map(r => ({ ...r, createdAt: now - r.days * 86400000 })),
      orders: SEED_ORDERS.map(o => ({
        id: o.id,
        itemId: o.item,
        buyerId: o.buyer,
        sellerId: o.seller,
        buyerOk: o.buyerOk,
        sellerOk: o.sellerOk,
        state: o.state,
        createdAt: now - o.days * DAY,
        // deadlines are derived from the moment both sides confirmed
        confirmAt: o.sellerOk || o.buyerOk ? now - o.days * DAY : null,
        despatchAt: o.despatchAt != null ? now - o.despatchAt * DAY : null,
        receiptAt: null,
        cancelledReason: null,
        history: [],
      })),
      otp: {},
      // nobody is signed in on a fresh browser: the seed users own the seed
      // listings and chats, but you have to prove you are one of them first.
      sessionUserId: null,
      // stamp the shape, or the very next load reads schema 0 and migrates
      // again — which would sign the student out on every refresh
      schema: SCHEMA,
    };
  }

  /* Bring any previously saved payload up to the current schema.
     A browser that ran an earlier build still holds the old shape (no
     `orders`, no `otp`), and every consumer assumes those arrays exist —
     so a missing key would throw on the very first render. */
  const SCHEMA = 4;

  function migrate(data) {
    if (!data || typeof data !== 'object') return seedDB();
    const cameFrom = Number(data.schema) || 0;

    if (!Array.isArray(data.users)) data.users = [];
    if (!Array.isArray(data.items)) data.items = [];
    if (!Array.isArray(data.conversations)) data.conversations = [];
    if (!Array.isArray(data.favorites)) data.favorites = [];
    if (!Array.isArray(data.reports)) data.reports = [];
    if (!Array.isArray(data.orders)) data.orders = [];
    if (!data.otp || typeof data.otp !== 'object') data.otp = {};

    // items gained a couple of optional fields; normalise them
    data.items.forEach(it => {
      if (!Array.isArray(it.glyphs) || !it.glyphs.length) it.glyphs = [it.glyph || '📦'];
      if (!it.glyph) it.glyph = it.glyphs[0];
      if (typeof it.isFree !== 'boolean') it.isFree = Number(it.price) === 0 || it.category === 'free';
      if (!it.status) it.status = 'ACTIVE';
      if (!it.bg) it.bg = '#E5E7DE';
      if (typeof it.views !== 'number') it.views = 0;
      if (!it.viewLog || typeof it.viewLog !== 'object') it.viewLog = {};
      // schema 3: listings may carry real photos; `photo` mirrors the cover
      if (!Array.isArray(it.photos)) it.photos = [];
      it.photos = it.photos.filter(p => typeof p === 'string' && p);
      if (!it.photos.length && typeof it.photo === 'string' && it.photo) it.photos = [it.photo];
      if (it.photos.length) it.photo = it.photos[0];
      else if (typeof it.photo !== 'string') it.photo = null;
    });

    // conversations: drop threads whose item or participants vanished,
    // and make sure messages are in chronological order
    data.conversations = data.conversations.filter(c =>
      c && Array.isArray(c.messages) && Array.isArray(data.items) &&
      data.items.some(i => i.id === c.itemId));
    data.conversations.forEach(c => {
      if (!Array.isArray(c.messages)) c.messages = [];
      c.messages.sort((a, b) => (a.at || 0) - (b.at || 0));
      if (typeof c.lastAt !== 'number') {
        c.lastAt = c.messages.length ? c.messages[c.messages.length - 1].at : Date.now();
      }
    });

    // orders: keep only well-formed ones pointing at a known item
    data.orders = data.orders.filter(o => o && o.id && o.itemId && o.state &&
      data.items.some(i => i.id === o.itemId));
    data.orders.forEach(o => {
      if (!Array.isArray(o.history)) o.history = [];
      if (!ORDER_STATES[o.state]) o.state = 'AWAITING_BOTH';
      if (typeof o.createdAt !== 'number') o.createdAt = Date.now();
      if (typeof o.buyerOk !== 'boolean') o.buyerOk = false;
      if (typeof o.sellerOk !== 'boolean') o.sellerOk = false;
    });

    // a session id that no longer resolves would blank the whole chrome.
    // null is a legitimate value: it means "signed out", not "broken".
    if (!('sessionUserId' in data)) {
      data.sessionUserId = null;
    } else if (data.sessionUserId && !data.users.some(u => u.id === data.sessionUserId)) {
      data.sessionUserId = null;
    }

    /* Schema 4 removed the free pass: earlier builds opened with u2 already
       signed in, and a browser carrying that payload would never see the
       login screen. One migration drops the borrowed session. */
    if (cameFrom < 4) {
      data.sessionUserId = null;
      data.otp = {};
    }

    data.schema = SCHEMA;
    return data;
  }

  let db;

  /* ── where the data lives ────────────────────────────────────────────────
     Over http we share one world with every other browser on the same server,
     so a listing posted on one laptop shows up on the other. From a file, or
     when the server is not answering, the browser keeps its own copy.

     The signed-in id is the exception: it stays in this browser. Two students
     using one shared world are still two different people. */
  const SESSION_KEY = KEY + '.session';
  const WORLD_API = '/api/world';
  const POLL_MS = 4000;

  let worldRev = 0;         // 0 until a server copy is in play
  let worldOn = false;      // true once the server answered
  let pushTimer = null;     // pending debounced upload
  let polling = null;

  function storedSession() {
    try { return localStorage.getItem(SESSION_KEY) || null; } catch (e) { return null; }
  }
  function rememberSession(id) {
    try {
      if (id) localStorage.setItem(SESSION_KEY, id);
      else localStorage.removeItem(SESSION_KEY);
    } catch (e) { /* private mode: the session simply does not persist */ }
  }
  function cacheLocally() {
    try { localStorage.setItem(KEY, JSON.stringify(db)); } catch (e) { /* quota */ }
  }

  try {
    const raw = localStorage.getItem(KEY);
    db = raw ? migrate(JSON.parse(raw)) : seedDB();
    if (!raw) cacheLocally();
  } catch (e) {
    db = seedDB();
  }
  /* a browser that already had a world stored keeps its own session */
  if (!db.sessionUserId) db.sessionUserId = storedSession();

  /* Photos live in the same localStorage bucket as everything else, so a
     handful of large images can fill it. Swallowing the error would let a
     student publish a listing and silently lose it on the next reload. */
  let quotaWarned = false;
  function save() {
    let ok = true;
    try {
      localStorage.setItem(KEY, JSON.stringify(db));
      rememberSession(db.sessionUserId);
    } catch (e) {
      ok = false;
      if (!quotaWarned) {
        quotaWarned = true;
        toast('Browser storage is full — this change was not saved. Remove a photo or an old listing.', '!');
      }
    }
    if (worldOn) schedulePush();
    return ok;
  }

  /* the world travels without the session, so two browsers never share a login */
  function shareable() {
    const copy = JSON.parse(JSON.stringify(db));
    delete copy.sessionUserId;
    return copy;
  }

  function schedulePush() {
    if (pushTimer) clearTimeout(pushTimer);
    pushTimer = setTimeout(pushWorld, 350);
  }

  async function pushWorld() {
    pushTimer = null;
    try {
      const res = await fetch(WORLD_API, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ data: shareable() }),
      });
      if (!res.ok) return;
      const out = await res.json();
      if (out && out.rev) worldRev = out.rev;
    } catch (e) { /* offline: the local copy is still the truth for this browser */ }
  }

  /* adopt a server payload, keeping whoever is signed in here */
  function adopt(payload, rev) {
    const mine = db.sessionUserId;
    db = migrate(payload);
    db.sessionUserId = db.users.some(u => u.id === mine) ? mine : null;
    rememberSession(db.sessionUserId);
    worldRev = rev;
    cacheLocally();
  }

  async function bootWorld() {
    if (!/^https?:$/.test(location.protocol)) return;   // file:// stays local
    try {
      const res = await fetch(WORLD_API, { headers: { Accept: 'application/json' } });
      if (!res.ok) return;
      const out = await res.json();
      worldOn = true;
      if (out && out.data) {
        adopt(out.data, out.rev || 0);
      } else {
        await pushWorld();                              // first visitor seeds the server
      }
      renderInBackground();
    } catch (e) {
      worldOn = false;
    }
  }

  async function pollWorld() {
    if (!worldOn || pushTimer) return;                  // a local edit is on its way; it wins
    if (document.hidden) return;
    try {
      const res = await fetch(WORLD_API + '?rev=' + worldRev, { headers: { Accept: 'application/json' } });
      if (!res.ok) return;
      const out = await res.json();
      if (!out || !out.data) return;
      if ((out.rev || 0) <= worldRev) return;           // nothing new
      adopt(out.data, out.rev);
      renderInBackground();
    } catch (e) { /* a blip is not worth a console error */ }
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

  /* Google hands back a picture, so a student who signed in that way should
     see their own face rather than two letters. referrerpolicy is required:
     googleusercontent refuses hotlinked images that carry a referrer. */
  const avatarHtml = (user) => (user && user.picture)
    ? `<img class="avatar-img" src="${esc(user.picture)}" alt="" referrerpolicy="no-referrer" loading="lazy">`
    : esc(initials((user && user.name) || '?'));

  const currentUser = () => userOf(db.sessionUserId);

  /* money takes cents now: 45 stays "RM45", 45.5 becomes "RM45.50" so the
     column of prices still lines up */
  const money = (n) => {
    const v = Number(n) || 0;
    const cents = Math.round(v * 100) % 100 !== 0;
    return 'RM' + v.toLocaleString('en-MY', {
      minimumFractionDigits: cents ? 2 : 0,
      maximumFractionDigits: 2,
    });
  };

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

  /* ──────────────────────── orders: state machine ──────────────────────── */
  const orderOf = (id) => db.orders.find(o => o.id === id);

  const orderForConv = (itemId, buyerId, sellerId) =>
    db.orders.find(o => o.itemId === itemId && o.buyerId === buyerId &&
      o.sellerId === sellerId && !['CANCELLED'].includes(o.state));

  const orderDeadline = (o) => {
    if (o.state === 'AWAITING_DESPATCH') return o.confirmAt + DESPATCH_WINDOW;
    if (o.state === 'AWAITING_RECEIPT') {
      const from = o.despatchAt || o.confirmAt;
      return from + RECEIPT_WINDOW;
    }
    return null;
  };

  const daysLeft = (ts) => {
    if (ts == null) return null;
    return Math.max(0, Math.ceil((ts - Date.now()) / DAY));
  };

  /* Sweep every open order and apply the two automatic rules:
     - seven days after both confirm with no despatch  -> cancelled
     - seven days after despatch with no confirmation  -> auto-received        */
  function sweepOrders(silent) {
    let changed = false;
    const now = Date.now();

    db.orders.forEach(o => {
      if (o.state !== 'AWAITING_DESPATCH' && o.state !== 'AWAITING_RECEIPT') return;
      const due = orderDeadline(o);
      if (due == null || now < due) return;

      if (o.state === 'AWAITING_DESPATCH') {
        o.state = 'CANCELLED';
        o.cancelledReason = 'SELLER_NO_DESPATCH';
        o.resolvedAt = now;
        o.history.push({ at: now, kind: 'system', text: 'Cancelled automatically: the seller did not despatch within 7 days of both sides confirming.' });
        const it = itemOf(o.itemId);
        if (it && it.status === 'RESERVED') { it.status = 'ACTIVE'; it.reservedFor = null; }
      } else {
        o.state = 'AUTO_COMPLETED';
        o.receiptAt = now;
        o.resolvedAt = now;
        o.history.push({ at: now, kind: 'system', text: 'Receipt confirmed automatically: the buyer did not respond within 7 days of despatch.' });
        settleItem(o);
      }
      changed = true;
    });

    if (changed) {
      save();
      if (!silent) toast('Overdue orders updated', '⏱');
    }
    return changed;
  }

  function settleItem(o) {
    const it = itemOf(o.itemId);
    if (!it) return;
    it.status = 'SOLD';
    it.reservedFor = null;
    it.soldTo = o.buyerId;
    it.soldAt = o.receiptAt || Date.now();
  }

  function confirmTrade(o) {
    const it = itemOf(o.itemId);
    if (!it) return false;
    if (!o.confirmAt) o.confirmAt = Date.now();
    if (o.buyerOk && o.sellerOk) {
      o.state = 'AWAITING_DESPATCH';
      o.despatchDeadline = o.confirmAt + DESPATCH_WINDOW;
      it.status = 'RESERVED';
      it.reservedFor = o.buyerId;
      o.history.push({ at: Date.now(), kind: 'system', text: 'Both sides confirmed the trade. The seller has 7 days to despatch.' });
    } else {
      o.state = 'AWAITING_BOTH';
    }
    return true;
  }

  function sellerDespatch(o) {
    if (o.state !== 'AWAITING_DESPATCH') return false;
    o.state = 'AWAITING_RECEIPT';
    o.despatchAt = Date.now();
    o.receiptDeadline = o.despatchAt + RECEIPT_WINDOW;
    o.history.push({ at: Date.now(), kind: 'seller', text: 'Seller confirmed despatch. The buyer has 7 days to confirm receipt.' });
    return true;
  }

  function buyerConfirmReceipt(o, auto) {
    if (o.state !== 'AWAITING_RECEIPT') return false;
    o.state = auto ? 'AUTO_COMPLETED' : 'COMPLETED';
    o.receiptAt = Date.now();
    o.resolvedAt = Date.now();
    o.history.push({ at: Date.now(), kind: auto ? 'system' : 'buyer',
      text: auto ? 'Receipt confirmed automatically after 7 days.' : 'Buyer confirmed receipt. Trade complete.' });
    settleItem(o);
    return true;
  }

  function orderOpen(o) {
    return !['COMPLETED', 'AUTO_COMPLETED', 'CANCELLED'].includes(o.state);
  }

  const orderLabel = (o) => (ORDER_STATES[o.state] || ORDER_STATES.AWAITING_BOTH).en;

  /* apiPost reports the server's own words. Throwing a bare "HTTP 403" is what
     made a refused endpoint look like a page with no server behind it. */
  async function apiPost(path, body) {
    const res = await fetch(path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    if (!res.ok) {
      let why = '';
      try { const bad = await res.json(); why = bad.msg || bad.error || ''; } catch (e) { /* not json */ }
      const err = new Error(why || ('HTTP ' + res.status));
      err.status = res.status;
      err.serverSaid = why;
      throw err;
    }
    return res.json();
  }

  /* ── Google sign-in ──
     A UM student's @siswa.um.edu.my mailbox is a Google account, so Google
     vouches for the address — there is no password and no mailed code. The
     button is only drawn when server.py reports a client id; the token is
     verified there, not here, because this file is the caller and a caller can
     lie. */
  const GOOGLE_ENDPOINT = '/api/google';
  let googleCfg = { enabled: false, client_id: '', domains: [], demo: false, origins: [],
                    known: null, note: '' };
  let googleScript = null;        // promise, so the script loads once
  let googleError = '';           // why the real button could not be drawn

  async function probeGoogle() {
    if (!/^https?:$/.test(location.protocol)) {
      googleCfg = { enabled: false, client_id: '', domains: [], demo: false, origins: [], known: null, note: '' };
      return;
    }
    try {
      const res = await fetch(GOOGLE_ENDPOINT, { headers: { Accept: 'application/json' } });
      if (!res.ok) return;
      const out = await res.json();
      googleCfg = out.google || googleCfg;
    } catch (e) { /* static server: no button, the code path still works */ }
  }

  function loadGoogleScript() {
    if (googleScript) return googleScript;
    googleScript = new Promise((resolve, reject) => {
      const el = document.createElement('script');
      /* hl keeps Google's button in the page's language; without it the button
         follows the browser locale and a Chinese Windows shows Chinese text
         in the middle of an English sign-in card. */
      el.src = 'https://accounts.google.com/gsi/client?hl=en';
      el.async = true;
      el.defer = true;
      el.onload = () => resolve(true);
      el.onerror = () => { googleScript = null; reject(new Error('Google script blocked')); };
      document.head.appendChild(el);
    });
    return googleScript;
  }

  /* One place decides what a verified Google profile means. Google has already
     proved the address, so there is nothing left to ask: a stranger becomes an
     account on the spot, using the name and face Google supplied. Those are a
     starting point, not a decision — /me/edit changes both. */
  function afterGoogle(g) {
    const email = String(g.email || '').toLowerCase();
    if (!email) { toast('Google did not return an address', '!'); return; }
    const picture = String(g.picture || '');
    const sub = String(g.sub || '');
    const existing = db.users.find(u => u.email.toLowerCase() === email);
    if (existing) {
      /* The face can change after a student changes it in their Google
         account, so a returning visitor gets the fresh one — unless they
         picked a photo here, which the draft saved on this account wins. */
      if (picture && !existing.photoSet && existing.picture !== picture) {
        existing.picture = picture;
        save();
      }
      existing.provider = 'google';
      if (sub) existing.googleSub = sub;
      finishLogin(existing);
      return;
    }

    /* Two students can share a display name; the id is what has to be unique,
       so a clash just gets a different colour and a numeric tail. */
    const colors = ['#6F63A8', '#3F7A9B', '#C8952C', '#2E6653', '#B3341F', '#7A5230'];
    const handed = String(g.name || '').trim().replace(/\s+/g, ' ');
    let name = (handed || email.split('@')[0]).slice(0, 24).trim();
    if (name.length < 2) name = email.split('@')[0].slice(0, 24) || 'Student';
    const taken = db.users.some(u => u.name.toLowerCase() === name.toLowerCase());
    if (taken) {
      const base = name.replace(/\s+\d+$/, '');
      let n = 2;
      while (db.users.some(u => u.name.toLowerCase() === `${base} ${n}`.toLowerCase())) n += 1;
      name = `${base} ${n}`;
    }

    const nu = {
      id: 'u' + Date.now(),
      name,
      email,
      zone: ZONES[0],
      color: colors[db.users.length % colors.length],
      rating: 0, deals: 0,
      joined: new Date().toISOString().slice(0, 10),
      admin: false,
      provider: 'google',
    };
    if (picture) nu.picture = picture;
    if (sub) nu.googleSub = sub;
    db.users.push(nu);
    save();
    db.sessionUserId = nu.id;
    save();
    toast('Welcome to CampusLoop, ' + name.split(' ')[0], '✓');
    navigate('#/me/edit');   // first stop: check the name and face Google handed over
  }

  async function signInWithGoogleCredential(credential) {
    try {
      const out = await apiPost(GOOGLE_ENDPOINT, { credential });
      if (!out.ok || !out.profile) { toast(out.msg || 'Google sign-in failed', '!'); return; }
      afterGoogle(out.profile);
    } catch (e) {
      /* the server refuses with a sentence worth repeating - a bare
         "could not reach" hides whether the network or the check failed */
      toast(e && e.serverSaid ? e.serverSaid : 'Could not reach the server to check that Google account', '!');
    }
  }

  /* The demo doorway, used only while no client id is configured AND the page
     is served from this machine: the server refuses this endpoint the moment a
     real client id exists, and refuses it to anyone arriving through a tunnel. */
  async function signInWithGoogleDemo() {
    try {
      const out = await apiPost(GOOGLE_ENDPOINT + '/simulate', {});
      if (!out.ok || !out.profile) { toast(out.msg || 'Demo sign-in failed', '!'); return; }
      afterGoogle(out.profile);
    } catch (e) {
      if (e && e.status === 403) {
        toast('This stand-in only works on the machine running the server', 'i');
      } else if (e && e.serverSaid) {
        toast(e.serverSaid, '!');
      } else {
        toast('The page could not reach its server — reload and try again', 'i');
      }
    }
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

  /* Screens that need an identity to mean anything. Without a session the
     account, publish, chat and order pages would render as empty shells. */
  const AUTH_PREFIXES = ['/me', '/publish', '/messages', '/chat', '/order', '/admin'];
  function needsAuth(path) {
    return AUTH_PREFIXES.some(p => path === p || path.startsWith(p + '/'));
  }

  /* A redraw replaces the whole page, so one that nobody asked for (another
     student's change arriving, the order timer) must not land while a form is
     being filled in: it would wipe the text and the photos. The new data is
     already in `db`; the page simply catches up on the next navigation. */
  const LONG_FORMS = '#publishForm, #profileEditForm';
  let formTouched = false;
  ['focusin', 'pointerdown', 'input', 'change', 'drop'].forEach(ev =>
    document.addEventListener(ev, (e) => {
      if (e.target && e.target.closest && e.target.closest(LONG_FORMS)) formTouched = true;
    }, true));

  function renderInBackground() {
    if (formTouched && db.sessionUserId && $(LONG_FORMS)) return;
    render();
  }

  function render() {
    formTouched = false;
    const [pathPart, queryPart] = currentPath().split('?');
    const path = pathPart || '/';
    const query = new URLSearchParams(queryPart || '');

    /* Signed out is a real state, not a broken one. Send people to the door
       rather than showing a page they cannot use. */
    if (!db.sessionUserId && needsAuth(path)) {
      if (location.hash !== '#/login') location.hash = '#/login';
      return render();
    }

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

    /* A full re-render throws the composer away. If the user was mid-message,
       that silently loses both the typed text and the caret — so carry the
       draft (and the focus) across the swap. */
    const oldInput = $('#chatInput');
    const draft = oldInput && oldInput === document.activeElement
      ? { value: oldInput.value, start: oldInput.selectionStart, end: oldInput.selectionEnd }
      : null;

    if (matched) {
      app.innerHTML = matched.handler(matched.params, query);
      wire(app, path, matched.params, query);
    } else {
      app.innerHTML = viewNotFound();
    }

    if (draft) {
      const next = $('#chatInput');
      if (next) {
        next.value = draft.value;
        next.focus();
        try { next.setSelectionRange(draft.start, draft.end); } catch (e) { /* not supported */ }
        const b = $('#chatBody');
        if (b) b.scrollTop = b.scrollHeight;
      }
    }

    syncChrome(path);
    window.scrollTo({ top: 0, behavior: 'instant' in window ? 'instant' : 'auto' });
  }

  function syncChrome(path) {
    /* userOf() falls back to a placeholder object, so it is truthy even when
       nobody is signed in — resolve the id first, then the person. */
    const me = db.sessionUserId ? userOf(db.sessionUserId) : null;
    const signedIn = !!me;
    const navMe = $('#navMe');
    const navAvatar = $('#navAvatar');
    const signInBtn = $('#navSignIn');

    /* the button would point at the page you are already on */
    if (signInBtn) signInBtn.hidden = signedIn || path === '/login';
    if (navMe) navMe.hidden = !signedIn;

    if (signedIn) {
      navAvatar.innerHTML = avatarHtml(me);
      if (navAvatar.parentElement) navAvatar.parentElement.style.background = me.color;
      if (navMe) navMe.title = me.name + ' · my account';
    } else {
      if (navAvatar) navAvatar.textContent = '';
    }

    const unread = unreadCount();
    const badge = $('#unreadBadge');
    badge.textContent = unread;
    badge.hidden = unread === 0;

    $$('.bottom-nav a[data-nav]').forEach(a => a.classList.remove('active'));
    const seg = path.split('/')[1] || 'home';
    const map = { '': 'home', 'search': 'search', 'category': 'home', 'item': 'home',
                  'publish': 'publish', 'messages': 'messages', 'chat': 'messages',
                  'me': 'me', 'order': 'me', 'admin': 'me', 'login': 'me', 'register': 'me' };
    const active = map[seg] || 'home';
    const el = $('.bottom-nav a[data-nav="' + active + '"]');
    if (el) el.classList.add('active');

    // the message views own the full viewport height on phones and already
    // clear the fixed bottom nav, so the global body padding must not double up
    document.body.classList.toggle('is-msg-view', seg === 'messages' || seg === 'chat');

    // the login page is a doorway, not a tab: the phone bar would only
    // highlight "Me" and eat the bottom of the sign-in card
    document.body.classList.toggle('is-auth-view', seg === 'login' || seg === 'register');
  }

  function unreadCount() {
    const me = db.sessionUserId;
    return db.conversations
      .filter(c => c.buyerId === me || c.sellerId === me)
      .reduce((n, c) => n + c.messages.filter(m => !m.read && m.senderId !== me).length, 0);
  }

  /* ══════════════════════════════════════════════════════════
     SHARED VIEW PIECES
     ══════════════════════════════════════════════════════════ */

  /* A listing carries either an uploaded photo or a stand-in icon. `photos`
     is the source of truth; `photo` mirrors the cover so older payloads and
     simple consumers keep working. */
  function photoList(item) {
    if (!item) return [];
    if (Array.isArray(item.photos) && item.photos.length) return item.photos.filter(Boolean);
    return item.photo ? [item.photo] : [];
  }

  function photoOf(item) {
    const list = photoList(item);
    return list.length ? list[0] : null;
  }

  function thumbArt(item) {
    const photo = photoOf(item);
    return photo
      ? `<img class="thumb-photo" src="${photo}" alt="${esc(item.title)}">`
      : item.glyph;
  }

  function itemCard(item, index, opts) {
    const optsSafe = opts || {};
    const cat = catOf(item.category);
    const me = db.sessionUserId;
    const isFav = !optsSafe.static &&
      db.favorites.some(f => f.userId === me && f.itemId === item.id);
    const seller = userOf(item.sellerId);
    const isNew = Date.now() - item.createdAt < 86400000 * 2;
    const statusClass = item.status === 'SOLD' ? ' is-sold' : '';
    const hidden = item.status === 'HIDDEN' || item.status === 'REMOVED' || item.status === 'PENDING_REVIEW';

    let badges = '';
    if (item.isFree) badges += `<span class="badge badge-free">Free</span>`;
    else if (isNew) badges += `<span class="badge badge-new">New</span>`;
    if (item.status === 'RESERVED') badges += `<span class="badge badge-reserved">Reserved</span>`;

    /* a null price means "nothing typed yet" — the publish preview uses it
       so an empty box does not read as a giveaway */
    const noPrice = item.price === null || item.price === undefined;
    const priceHtml = noPrice
      ? `<div class="item-price"><span class="was">Set a price</span></div>`
      : item.isFree
      ? `<div class="item-price"><span class="free">Free</span>${item.originalPrice ? `<span class="was">${money(item.originalPrice)}</span>` : ''}</div>`
      : `<div class="item-price">${money(item.price)}${item.originalPrice && item.originalPrice > item.price ? `<span class="was">${money(item.originalPrice)}</span>` : ''}</div>`;

    // The publish page renders this card as a preview. It must not be a link:
    // `#/item/preview` resolves to nothing and drops the user on a dead page.
    const inner = `
        <div class="item-thumb">
          <div class="item-thumb-art" style="background:${item.bg}">${thumbArt(item)}</div>
          <div class="badge-stack">${badges}</div>
          ${optsSafe.static ? '' : `<button class="fav-btn${isFav ? ' active' : ''}" data-fav="${item.id}" aria-label="Save ${esc(item.title)}" title="Save">
            <svg viewBox="0 0 20 20" fill="none"><path d="M10 16.5S3.5 12.6 3.5 8.2A3.7 3.7 0 0 1 10 6.1a3.7 3.7 0 0 1 6.5 2.1c0 4.4-6.5 8.3-6.5 8.3Z" stroke="#16201C" stroke-width="1.5" stroke-linejoin="round"/></svg>
          </button>`}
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
        </div>`;

    if (optsSafe.static) {
      return `<div class="item-card is-static${statusClass}" aria-disabled="true" style="animation-delay:${Math.min(index * 42, 420)}ms">${inner}</div>`;
    }
    return `
      <a class="item-card${statusClass}" href="#/item/${item.id}" style="animation-delay:${Math.min(index * 42, 420)}ms">${inner}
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
      'Free section: ' + freeCount + (freeCount === 1 ? ' item' : ' items') + ' waiting to be collected',
      'Reuse beats recycling — SDG 12.5',
      'Verified UM students only',
      'Meet in person, pay in person',
      'KK7 canteen is the most active pickup point',
      'Every item saved is one less thing in a landfill',
    ];
    const tickerHtml = tickerItems.map(t => `<span class="ticker-item">${t}</span>`).join('');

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
            <div class="hero-stat-num serif">${ZONES.length}<em> zones</em></div>
            <div class="hero-stat-label">On campus<br>and nearby</div>
          </div>
        </div>
      </section>
    </div>

    <div class="ticker"><div class="ticker-track">${tickerHtml}${tickerHtml}</div></div>

    <div class="page">
      <section class="section" style="margin-top:26px">
        ${categoryRail(null)}
      </section>

      ${live.length ? `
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
      </section>` : `
      <section class="section">
        ${emptyState('🌱', 'Nothing on the shelf yet',
          'CampusLoop opens empty on purpose — every listing here is a real thing a student is actually parting with. Post the first one and it appears for everyone on this server within a few seconds.',
          '<a class="btn btn-primary" href="#/publish">Post an item</a>')}
      </section>`}

      <section class="section">
        <div class="card" style="display:grid;grid-template-columns:minmax(0,1fr) auto;gap:26px;align-items:center;padding:clamp(22px,3.5vw,40px);background:var(--moss);color:var(--paper);border-color:var(--ink)">
          <div>
            <div style="font-family:var(--ff-mono);font-size:10.5px;text-transform:uppercase;letter-spacing:.1em;opacity:.72;margin-bottom:9px">Leaving soon?</div>
            <h3 class="serif" style="font-size:clamp(24px,3vw,34px);line-height:1.1;margin-bottom:9px">Post everything in one go.<br><em style="color:#F2C88E">Let it go to a good room.</em></h3>
            <p style="font-size:14.5px;line-height:1.6;opacity:.85;max-width:52ch">Graduating students tell us the same thing: the hardest part is not the price, it is the deadline. Post it, set a pickup point, and someone will come get it before your flight.</p>
          </div>
          <a class="btn btn-primary btn-lg" href="#/publish">Post an item</a>
        </div>
      </section>

      <!-- Collaboration partner: Karun Hijau -->
      <section class="section" style="margin-bottom:60px">
        <div class="card" style="display:flex;flex-wrap:wrap;gap:20px 26px;align-items:center;justify-content:space-between;padding:clamp(20px,3vw,32px)">
          <div style="flex:1 1 280px;min-width:0">
            <div class="hero-eyebrow" style="margin-bottom:9px">Our collaborator</div>
            <h3 class="serif" style="font-size:clamp(22px,2.6vw,30px);line-height:1.15;margin:0 0 8px">In collaboration with <em style="color:var(--moss)">Karun Hijau</em></h3>
            <p style="font-size:14.5px;line-height:1.6;color:var(--ink-soft);max-width:56ch;margin:0">Got something nobody wants to buy or collect? Our partner Karun Hijau offers a door-to-door pickup service for unwanted items.</p>
          </div>
          <a class="btn btn-ghost" href="https://www.karunhijau.com/" target="_blank" rel="noopener noreferrer">Visit Karun Hijau ↗</a>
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

    const activeFilterCount = cats.length + zones.length + conds.length +
      (min != null ? 1 : 0) + (max != null ? 1 : 0) + (freeOnly ? 1 : 0);

    const chipsHtml = (arr, key, labelOf) => arr.map(v =>
      `<button class="chip" data-fchip="${key}" data-value="${esc(v)}">${esc(labelOf ? labelOf(v) : v)} ✕</button>`).join('');

    return `
    <div class="page page-wide">
      <div class="search-layout">
        <button class="filter-toggle" id="filterToggle" type="button" aria-expanded="${filterOpen}" aria-controls="filterPanel">
          <span>Filters${activeFilterCount ? ` · ${activeFilterCount} active` : ''}</span>
          <svg class="chev" viewBox="0 0 20 20" fill="none" aria-hidden="true"><path d="m5 8 5 5 5-5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>
        </button>
        <aside class="filter-panel${filterOpen ? ' is-open' : ''}" id="filterPanel">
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
            ${ZONE_GROUPS.map(g => `<div class="zone-group-label">${esc(g.label)}</div>
            <div class="chip-row">
              ${g.zones.map(z => `<button class="chip${zones.includes(z) ? ' active' : ''}" data-fzone="${esc(z)}">${esc(z)}</button>`).join('')}
            </div>`).join('')}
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
  /* One person is one view per ten minutes, however often they reopen the
     page. A person is their account, or this browser while signed out. The log
     travels with the listing, so the rule holds across a phone and a laptop. */
  const VIEW_WINDOW = 10 * 60 * 1000;
  const VISITOR_KEY = KEY + '.visitor';
  let viewPending = true;      // a page was opened and has not been counted yet

  function visitorId() {
    try {
      let id = localStorage.getItem(VISITOR_KEY);
      if (!id) {
        id = 'guest-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
        localStorage.setItem(VISITOR_KEY, id);
      }
      return id;
    } catch (e) { return 'guest'; }
  }

  function countView(item) {
    /* Redraws are not visits: only opening the page sets viewPending. Over
       http, wait for the shared copy, or it would overwrite the count. */
    if (!viewPending) return;
    if (/^https?:$/.test(location.protocol) && !worldOn) return;
    viewPending = false;

    const now = Date.now();
    const log = item.viewLog || (item.viewLog = {});
    const recent = (id) => log[id] && Math.abs(now - log[id]) < VIEW_WINDOW;
    const guest = visitorId();
    /* someone who looked and then signed in is still the same person */
    if (recent(db.sessionUserId) || recent(guest)) return;

    Object.keys(log).forEach(id => { if (!recent(id)) delete log[id]; });
    log[db.sessionUserId || guest] = now;
    item.views = (item.views || 0) + 1;
    save();
  }

  function viewItem(params) {
    const item = itemOf(params.id);
    if (!item) return viewNotFound();

    countView(item);

    const seller = userOf(item.sellerId);
    const cat = catOf(item.category);
    const me = db.sessionUserId;
    const isMine = item.sellerId === me;
    const isFav = db.favorites.some(f => f.userId === me && f.itemId === item.id);
    const glyphs = item.glyphs && item.glyphs.length ? item.glyphs : [item.glyph];
    const photos = photoList(item);

    const statusBanner = {
      RESERVED: `<div class="badge badge-reserved" style="font-size:11px;padding:6px 11px;margin-bottom:12px">Reserved — a trade is in progress</div>`,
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
            ${photos.length
              ? `<img class="gallery-img" id="galleryImg" src="${photos[0]}" alt="${esc(item.title)}">`
              : `<span id="galleryGlyph">${glyphs[0]}</span>`}
          </div>
          <div class="gallery-thumbs">
            ${photos.length
              ? photos.map((src, i) => `<button class="gallery-thumb${i === 0 ? ' active' : ''}" data-gallery="${i}" data-photo="${src}"><img src="${src}" alt="Photo ${i + 1}"></button>`).join('')
              : glyphs.map((g, i) => `<button class="gallery-thumb${i === 0 ? ' active' : ''}" data-gallery="${i}" data-glyph="${g}" style="background:${item.bg}">${g}</button>`).join('')}
          </div>
          ${photos.length ? '<div class="gallery-hint">Double-click the photo to see it full screen</div>' : ''}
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
            <span>${item.views} ${item.views === 1 ? 'view' : 'views'}</span><span class="dot" style="width:3px;height:3px;background:var(--ink-faint);border-radius:50%"></span>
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
    bags:      ['👜', '🎒', '👟', '👠', '🧳', '👛'],
    appliances: ['🔌', '🌀', '🧊', '🧹', '🔥', '💡'],
    beauty:    ['💄', '🧴', '🪞', '💅', '🧼', '🌸'],
    games:     ['🎮', '🎲', '🧩', '🃏', '🎨', '📷'],
    music:     ['🎸', '🎹', '🎻', '🥁', '🎤', '🎺'],
    sports:    ['🏸', '⚽', '🏀', '🏋️', '⛺', '🎾'],
    pets:      ['🐾', '🐱', '🐶', '🦴', '🐟', '🐹'],
    tickets:   ['🎫', '🎵', '🎬', '🎭', '🎡', '🏟️'],
    food_halal:    ['🥫', '🍪', '🍫', '🍜', '🧃', '🍵'],
    food_nonhalal: ['🍜', '🥫', '🍪', '🍫', '🧃', '🍵'],
    others:    ['📦', '🪴', '🧸', '🖼️', '🔧', '✨'],
    free:      ['🎁', '📦', '🧺', '☂️', '🌀', '🪴'],
  };

  /* Shown under the category menu once one of these is picked. */
  const CATEGORY_HINTS = {
    food_halal: 'Sealed packs only, with a halal logo on the pack. Add a photo of the logo and write the expiry date in the description.',
    food_nonhalal: 'Sealed packs only. Write the expiry date in the description. Not sure whether it is halal? List it here. No alcohol.',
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
              <div class="field-hint" id="catHint" aria-live="polite"></div>
            </div>

            <div class="field">
              <label class="field-label" for="pCondition">Condition <span class="req">*</span></label>
              <select class="select" id="pCondition">
                ${CONDITIONS.map(c => `<option value="${c.k}"${c.k === 'GOOD' ? ' selected' : ''}>${esc(c.label)}</option>`).join('')}
              </select>
            </div>

            <div class="field">
              <label class="field-label" for="pPrice">Your price (RM) <span class="req">*</span></label>
              <input class="input" id="pPrice" type="text" inputmode="decimal" autocomplete="off"
                     maxlength="11" placeholder="45" required>
              <div class="field-hint">Up to RM10,000,000. Cents are fine — 45.50 or 45. Put 0 to give it away in the Free section.</div>
            </div>

            <div class="field">
              <label class="field-label" for="pWas">Original price (RM)</label>
              <input class="input" id="pWas" type="text" inputmode="decimal" autocomplete="off"
                     maxlength="11" placeholder="179">
              <div class="field-hint">Optional — shows buyers how much they save.</div>
            </div>

            <div class="field span-2">
              <label class="field-label" for="pZone">Pickup point <span class="req">*</span></label>
              <select class="select" id="pZone">
                ${zoneOptions(me.zone, ' (your usual)')}
              </select>
              <div class="field-hint">This is where the buyer collects. Be specific — "KK7" is better than "campus".</div>
            </div>

            <div class="field span-2">
              <label class="field-label" for="pDesc">Description <span class="req">*</span></label>
              <textarea class="textarea" id="pDesc" maxlength="1200" placeholder="How long you used it, what is included, any damage, and why you are selling. Mentioning the flaws up front saves you a back-and-forth." required></textarea>
              <div class="field-hint"><span id="descCount">0</span> / 1200 characters</div>
            </div>

            <div class="field span-2">
              <label class="field-label" for="pPhoto">Photos <span class="opt">optional · up to 3</span></label>
              <div class="field-hint" style="margin-bottom:8px">Listings with a real photo get far more replies. Photos are saved on the CampusLoop server so buyers can see them. Leave out faces, addresses and ID cards.</div>
              <label class="photo-drop" id="photoDrop">
                <input class="photo-input" id="pPhoto" type="file" accept="image/*" multiple>
                <span class="photo-drop-glyph" aria-hidden="true">📷</span>
                <span class="photo-drop-text">
                  <strong>Add photos</strong>
                  <span>Click to choose, or drop images here</span>
                </span>
              </label>
              <div class="photo-strip" id="photoStrip"></div>
              <div class="field-hint" id="photoHint">JPG, PNG or WebP · scaled down to 900 px before it is saved</div>
            </div>

            <div class="field span-2" id="iconField">
              <label class="field-label">Icon <span class="opt">shown only when there is no photo</span></label>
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
              id: 'preview', title: 'Your item title appears here', price: null, originalPrice: null,
              category: 'furniture', zone: me.zone, glyph: '🪑', glyphs: ['🪑'], bg: '#DCE4EC',
              status: 'ACTIVE', createdAt: Date.now(), isFree: false, sellerId: me.id,
              photo: null, photos: [],
            }, 0, { static: true })}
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
     M6a · ACCOUNT — who you are, and the way out
     ══════════════════════════════════════════════════════════ */
  function viewAccount() {
    const me = db.sessionUserId;
    const user = userOf(me);
    sweepOrders(true);
    const mine = db.items.filter(i => i.sellerId === me);
    const onSale = mine.filter(i => i.status === 'ACTIVE').length;
    const saved = db.favorites.filter(f => f.userId === me).length;
    const openOrders = db.orders.filter(o => (o.buyerId === me || o.sellerId === me) && orderOpen(o)).length;

    const stat = (n, label, href) => `<a class="account-stat" href="${href}">
        <span class="n">${n}</span><span class="l">${esc(label)}</span></a>`;

    return `
    <div class="page">
      <div style="padding:26px 0 0">
        <div class="hero-eyebrow" style="margin-bottom:14px">My account</div>
      </div>

      <div class="account-head">
        <div class="account-avatar" style="background:${user.color}">${avatarHtml(user)}</div>
        <div class="account-id">
          <h1 class="account-name serif">${esc(user.name)}</h1>
          <div class="account-mail mono">${esc(user.email)}</div>
          <div class="account-facts">
            <span>★ ${user.rating}</span>
            <span class="dot" style="width:3px;height:3px;background:var(--ink-faint);border-radius:50%"></span>
            <span>${user.deals} past handovers</span>
            <span class="dot" style="width:3px;height:3px;background:var(--ink-faint);border-radius:50%"></span>
            <span>Usually at ${esc(user.zone)}</span>
            <span class="dot" style="width:3px;height:3px;background:var(--ink-faint);border-radius:50%"></span>
            <span>Joined ${esc(user.joined)}</span>
            ${user.provider === 'google' ? `<span class="dot" style="width:3px;height:3px;background:var(--ink-faint);border-radius:50%"></span>
            <span class="account-provider" title="Google verified this address">Google account</span>` : ''}
          </div>
        </div>
      </div>

      <div class="account-stats">
        ${stat(onSale, 'On sale', '#/me/items')}
        ${stat(openOrders, 'Open orders', '#/me/orders')}
        ${stat(saved, 'Saved', '#/me/items?tab=favorites')}
      </div>

      <div class="account-links">
        <a class="account-link" href="#/me/edit">
          <span class="t">Edit your profile</span>
          <span class="s">Change the name and the photo other students see</span>
        </a>
        <a class="account-link" href="#/publish">
          <span class="t">Post an item</span>
          <span class="s">Takes about a minute</span>
        </a>
      </div>

      <div class="account-danger">
        <div>
          <div class="account-danger-t">Sign out</div>
          <div class="account-danger-s">Google is the only door, so signing back in is one tap -
            nothing to remember, nothing to type.</div>
        </div>
        <button class="btn btn-quiet" id="signOutBtn" data-signout="1">Sign out</button>
      </div>
    </div>`;
  }

  /* ══════════════════════════════════════════════════════════
     M6b · EDIT PROFILE — the name and the face other students see
     ══════════════════════════════════════════════════════════ */

  /* The publish form shrinks photos to 900px because a listing photo is
     looked at closely. An avatar is drawn at 42px in the header and 76px on
     this page, so 256px is already more than any screen will ask for — and
     localStorage is the only storage there is, so every byte counts. */
  const AVATAR_MAX_EDGE = 256;
  const AVATAR_QUALITY = 0.85;

  const loadPhoto = (file) => new Promise((resolve, reject) => {
    if (!file || !/^image\//.test(file.type)) { reject(new Error('not an image')); return; }
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('unreadable'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('unreadable'));
      img.onload = () => (img.naturalWidth && img.naturalHeight)
        ? resolve(img) : reject(new Error('unreadable'));
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });

  /* The student chooses which part of the photo becomes the avatar: drag to
     move, slider / wheel / pinch to zoom. Lives on <body>, not in #app, so a
     background render cannot wipe it half-way through. */
  const CROP_MAX_ZOOM = 5;
  let closeCropper = null;

  function openCropper(img) {
    if (closeCropper) closeCropper();
    return new Promise((resolve) => {
      const back = document.activeElement;
      const box = document.createElement('div');
      box.className = 'cropper';
      box.setAttribute('role', 'dialog');
      box.setAttribute('aria-modal', 'true');
      box.setAttribute('aria-labelledby', 'cropTitle');
      box.innerHTML = `
        <div class="cropper-card">
          <h2 class="serif cropper-title" id="cropTitle">Position your photo</h2>
          <div class="cropper-stage" tabindex="0" role="group" aria-label="Photo position. Use the arrow keys to move it.">
            <div class="cropper-ring"></div>
          </div>
          <label class="cropper-zoom"><span>Zoom</span>
            <input type="range" min="1" max="${CROP_MAX_ZOOM}" step="0.01" value="1"></label>
          <div class="field-hint">Drag the photo to choose what shows inside the circle.</div>
          <div class="cropper-actions">
            <button type="button" class="btn btn-quiet" data-crop="cancel">Cancel</button>
            <button type="button" class="btn btn-primary" data-crop="use">Use photo</button>
          </div>
        </div>`;
      const stage = $('.cropper-stage', box);
      const slider = $('input[type="range"]', box);
      img.className = 'cropper-img';
      img.alt = '';
      img.draggable = false;
      stage.prepend(img);
      document.body.appendChild(box);
      document.body.classList.add('has-lightbox');

      const iw = img.naturalWidth;
      const ih = img.naturalHeight;
      const size = stage.clientWidth;
      const fit = size / Math.min(iw, ih);   // zoom 1 = short edge fills the circle
      let zoom = 1;
      let x = (size - iw * fit) / 2;
      let y = (size - ih * fit) / 2;

      const paint = () => {
        const k = fit * zoom;
        /* never let an edge of the photo come inside the frame */
        x = Math.min(0, Math.max(size - iw * k, x));
        y = Math.min(0, Math.max(size - ih * k, y));
        img.style.width = iw * k + 'px';
        img.style.height = ih * k + 'px';
        img.style.transform = `translate(${x}px, ${y}px)`;
        slider.value = zoom;
      };
      /* zoom while keeping the point (px, py) of the frame where it is */
      const zoomTo = (next, px = size / 2, py = size / 2) => {
        next = Math.min(CROP_MAX_ZOOM, Math.max(1, next));
        const r = next / zoom;
        x = px - (px - x) * r;
        y = py - (py - y) * r;
        zoom = next;
        paint();
      };

      const fingers = new Map();
      const middle = () => {
        const p = [...fingers.values()];
        const r = stage.getBoundingClientRect();
        return {
          x: p.reduce((n, q) => n + q.x, 0) / p.length - r.left - stage.clientLeft,
          y: p.reduce((n, q) => n + q.y, 0) / p.length - r.top - stage.clientTop,
          gap: p.length > 1 ? Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y) : 0,
        };
      };
      stage.addEventListener('pointerdown', (e) => {
        if (e.button || fingers.size > 1) return;
        stage.setPointerCapture(e.pointerId);
        fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      });
      stage.addEventListener('pointermove', (e) => {
        if (!fingers.has(e.pointerId)) return;
        const was = middle();
        fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
        const now = middle();
        x += now.x - was.x;
        y += now.y - was.y;
        if (was.gap && now.gap) zoomTo(zoom * now.gap / was.gap, now.x, now.y);
        else paint();
      });
      const lift = (e) => fingers.delete(e.pointerId);
      stage.addEventListener('pointerup', lift);
      stage.addEventListener('pointercancel', lift);
      stage.addEventListener('wheel', (e) => {
        e.preventDefault();
        const r = stage.getBoundingClientRect();
        zoomTo(zoom * Math.exp(-e.deltaY * 0.0015), e.clientX - r.left, e.clientY - r.top);
      }, { passive: false });
      slider.addEventListener('input', () => zoomTo(Number(slider.value)));

      const finish = (result) => {
        document.removeEventListener('keydown', onKey);
        box.remove();
        document.body.classList.remove('has-lightbox');
        closeCropper = null;
        if (back && back.isConnected) back.focus();
        resolve(result);
      };
      const onKey = (e) => {
        if (e.key === 'Escape') { finish(null); return; }
        if (e.key === 'Tab') {   // keep the keyboard inside the dialog
          const stops = [stage, slider, ...$$('button', box)];
          const at = stops.indexOf(document.activeElement);
          e.preventDefault();
          stops[(at + (e.shiftKey ? -1 : 1) + stops.length) % stops.length].focus();
          return;
        }
        if (document.activeElement !== stage) return;
        const step = { ArrowLeft: [-8, 0], ArrowRight: [8, 0], ArrowUp: [0, -8], ArrowDown: [0, 8] }[e.key];
        if (!step) return;
        e.preventDefault();
        x += step[0];
        y += step[1];
        paint();
      };
      document.addEventListener('keydown', onKey);
      $('[data-crop="cancel"]', box).addEventListener('click', () => finish(null));
      $('[data-crop="use"]', box).addEventListener('click', () => {
        const k = fit * zoom;
        const side = size / k;   // the frame, measured in the photo's own pixels
        const edge = Math.max(1, Math.min(AVATAR_MAX_EDGE, Math.round(side)));
        const canvas = document.createElement('canvas');
        canvas.width = edge;
        canvas.height = edge;
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = '#fff';   // JPEG has no transparency; without this a PNG turns black
        ctx.fillRect(0, 0, edge, edge);
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(img, -x / k, -y / k, side, side, 0, 0, edge, edge);
        finish(canvas.toDataURL('image/jpeg', AVATAR_QUALITY));
      });
      closeCropper = () => finish(null);
      paint();
      stage.focus();
    });
  }

  /* Held outside the DOM so a re-render does not throw away a chosen photo
     before the student presses Save. */
  let avatarDraft = null;   // data URL, or null to fall back to the initials

  function viewAccountEdit() {
    const user = currentUser();
    const shown = avatarDraft !== null ? avatarDraft : (user.picture || '');

    return `
    <div class="page">
      <div style="padding:26px 0 0">
        <a href="#/me" class="back-link">← Back to account</a>
        <div class="hero-eyebrow" style="margin-bottom:12px">My account · Edit</div>
        <h1 class="hero-title serif" style="font-size:clamp(28px,4vw,40px)">What other students <em>see</em></h1>
        <p class="hero-sub" style="margin-top:10px">Your name and photo sit on every listing and in every chat.
          Google fills them in the first time you sign in — change them here whenever you like.</p>
      </div>

      <form class="profile-form" id="profileEditForm">
        <div class="profile-face">
          <div class="profile-face-img" id="avatarPreview">${avatarHtml({ name: user.name, picture: shown })}</div>
          <div class="profile-face-actions">
            <label class="btn btn-quiet btn-sm" for="avatarInput">Choose a photo</label>
            <input type="file" id="avatarInput" accept="image/*" hidden>
            <button class="btn btn-quiet btn-sm" type="button" id="avatarClear"${shown ? '' : ' hidden'}>Use my initials</button>
            <div class="field-hint">Drag and zoom to choose what shows. Saved on the CampusLoop server and shown next to your name.</div>
          </div>
        </div>

        <div class="field">
          <label class="field-label" for="editName">Display name</label>
          <input class="input" id="editName" maxlength="24" value="${esc(user.name)}" required>
          <div class="field-hint">Two to 24 characters. This is the only name other students ever see — your email stays private.</div>
        </div>

        <div class="field">
          <label class="field-label" for="editZone">Usual pickup zone</label>
          <select class="select" id="editZone">
            ${zoneOptions(user.zone)}
          </select>
          <div class="field-hint">Defaults your listings to this point. You can still change it per item.</div>
        </div>

        <div class="profile-actions">
          <button class="btn btn-primary" type="submit">Save changes</button>
          <a class="btn btn-quiet" href="#/me">Cancel</a>
        </div>
      </form>
    </div>`;
  }


  /* ══════════════════════════════════════════════════════════
     M6 · MANAGE MY LISTINGS
     ══════════════════════════════════════════════════════════ */
  const STATUS_LABEL = {
    ACTIVE: 'On sale', RESERVED: 'Reserved', SOLD: 'Sold',
    HIDDEN: 'Hidden', PENDING_REVIEW: 'In review', REMOVED: 'Removed',
  };
  const statusLabel = (s) => STATUS_LABEL[s] || String(s || '').replace('_', ' ');

  function viewMe(params, query) {
    const me = db.sessionUserId;
    const tab = query.get('tab') || 'listings';
    const mine = db.items.filter(i => i.sellerId === me);
    const myFavs = db.favorites.filter(f => f.userId === me).map(f => itemOf(f.itemId)).filter(Boolean);
    sweepOrders(true);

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
        <a href="#/me" class="back-link">← Back to account</a>
        <div class="hero-eyebrow" style="margin-bottom:12px">Module 6 · Manage</div>
        <h1 class="hero-title serif" style="font-size:clamp(30px,4vw,44px)">Your <em>listings</em></h1>
        <p class="hero-sub" style="margin-top:10px">Hide a listing to take it out of browse, mark it sold once the handover is done, relist it if the deal falls through — or delete it if you posted it by mistake. Anything that already traded keeps its order history, so it can only be hidden.</p>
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
    // an open order owns the item's status; manual buttons would fight it
    const openOrder = db.orders.find(o => o.itemId === it.id && orderOpen(o));
    const locked = !!openOrder;
    /* a listing that already traded keeps its order for both sides, so it can
       be hidden but not deleted — the other student's history would vanish */
    const canDelete = !db.orders.some(o => o.itemId === it.id);
    const confirming = pendingDelete === it.id;

    const manageBtns = confirming
      ? `<span class="confirm-q">Delete for good?</span>
         <button class="btn btn-danger btn-sm" data-del-yes="${it.id}">Yes, delete</button>
         <button class="btn btn-quiet btn-sm" data-del-no="${it.id}">Cancel</button>`
      : locked
        ? `<a class="btn btn-quiet btn-sm" href="#/order/${openOrder.id}">Track order</a>`
        : it.status === 'SOLD'
          /* sold is the end of the line — the only verb left is to put it back up */
          ? `<button class="btn btn-quiet btn-sm" data-status="ACTIVE" data-id="${it.id}">Relist</button>`
          : `${it.status === 'HIDDEN'
                ? `<button class="btn btn-quiet btn-sm" data-visibility="show" data-id="${it.id}">Show</button>`
                : `<button class="btn btn-quiet btn-sm" data-visibility="hide" data-id="${it.id}">Hide</button>`}
             <button class="btn btn-moss btn-sm" data-status="SOLD" data-id="${it.id}">Mark sold</button>`;

    return `<div class="manage-row${confirming ? ' is-confirming' : ''}">
      <div class="manage-thumb" style="background:${it.bg}">${thumbArt(it)}</div>
      <div style="min-width:0">
        <div class="manage-title">${esc(it.title)}</div>
        <div class="manage-meta">
          <span class="status-pill status-${it.status}">${esc(statusLabel(it.status))}</span>
          <span>${priceTxt}</span><span class="dot" style="width:3px;height:3px;background:var(--ink-faint);border-radius:50%"></span>
          <span>${esc(it.zone)}</span><span class="dot" style="width:3px;height:3px;background:var(--ink-faint);border-radius:50%"></span>
          <span>${timeAgo(it.createdAt)}</span>
        </div>
      </div>
      <div class="manage-actions">
        ${manageBtns}
        ${confirming ? '' : `<a class="btn btn-quiet btn-sm" href="#/item/${it.id}">View</a>`}
        ${!confirming && canDelete ? `<button class="btn btn-quiet btn-sm btn-del" data-del="${it.id}" title="Delete this listing">Delete</button>` : ''}
      </div>
    </div>`;
  }

  /* ══════════════════════════════════════════════════════════
     M7 · MESSAGING
     ══════════════════════════════════════════════════════════ */
  function viewMessages() {
    const me = db.sessionUserId;
    const convs = db.conversations
      .filter(c => c.buyerId === me || c.sellerId === me)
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

  function tradeBar(conv, it) {
    if (!it) return '';
    const me = db.sessionUserId;
    const isBuyer = conv.buyerId === me;
    const isSeller = conv.sellerId === me;
    if (!isBuyer && !isSeller) return '';

    const live = orderForConv(conv.itemId, conv.buyerId, conv.sellerId);
    const closed = db.orders.find(o => o.itemId === conv.itemId && o.buyerId === conv.buyerId &&
      o.sellerId === conv.sellerId && ['COMPLETED', 'AUTO_COMPLETED'].includes(o.state));
    // another buyer may already hold this item
    const otherDeal = db.orders.find(o => o.itemId === conv.itemId && orderOpen(o) &&
      o.buyerId !== conv.buyerId);

    if (it.status === 'SOLD' || closed) {
      return `<div class="trade-bar is-done">
        <span class="trade-dot"></span>
        <div class="trade-text"><strong>Trade completed</strong><span class="trade-sub">This listing has been handed over.</span></div>
        ${closed ? `<a class="btn btn-quiet btn-sm" href="#/order/${closed.id}">View order</a>` : ''}
      </div>`;
    }

    if (otherDeal) {
      return `<div class="trade-bar is-done">
        <span class="trade-dot"></span>
        <div class="trade-text">
          <strong>Another student is already mid-trade on this item</strong>
          <span class="trade-sub">A listing can only carry one open order. This one will free up if that trade is cancelled.</span>
        </div>
      </div>`;
    }

    if (!live) {
      return `<div class="trade-bar">
        <span class="trade-dot"></span>
        <div class="trade-text">
          <strong>Agree on this trade?</strong>
          <span class="trade-sub">Both of you must confirm. That opens an order and starts the 7-day clock.</span>
        </div>
        <button class="btn btn-primary btn-sm" data-trade-start="${conv.id}">Confirm trade</button>
      </div>`;
    }

    const mineOk = isBuyer ? live.buyerOk : live.sellerOk;
    const otherOk = isBuyer ? live.sellerOk : live.buyerOk;
    const st = ORDER_STATES[live.state] || ORDER_STATES.AWAITING_BOTH;
    const due = orderDeadline(live);
    const dl = daysLeft(due);
    const clock = dl != null
      ? `<span class="trade-clock${dl <= 1 ? ' is-urgent' : ''}">${dl === 0 ? 'deadline today' : dl + ' day' + (dl === 1 ? '' : 's') + ' left'}</span>`
      : '';

    let action = '';
    if (!mineOk) {
      action = `<button class="btn btn-primary btn-sm" data-trade-confirm="${live.id}">Confirm trade</button>`;
    } else if (!otherOk) {
      action = `<span class="trade-wait">Waiting for the other side</span>`;
    } else if (isSeller && live.state === 'AWAITING_DESPATCH') {
      action = `<button class="btn btn-primary btn-sm" data-despatch="${live.id}">Confirm despatch</button>`;
    } else if (isBuyer && live.state === 'AWAITING_RECEIPT') {
      action = `<button class="btn btn-primary btn-sm" data-receipt="${live.id}">Confirm receipt</button>`;
    }

    return `<div class="trade-bar is-live" data-order="${live.id}">
      <span class="trade-dot"></span>
      <div class="trade-text">
        <strong>${esc(st.en)} ${clock}</strong>
        <span class="trade-sub">${mineOk ? 'You confirmed' : 'You have not confirmed'} · ${otherOk ? 'the other side confirmed' : 'waiting for the other side'}</span>
      </div>
      <a class="btn btn-quiet btn-sm" href="#/order/${live.id}">Details</a>
      ${action}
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
    const sorted = db.conversations.filter(c => c.buyerId === me || c.sellerId === me)
      .slice().sort((a, b) => b.lastAt - a.lastAt);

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
        ${tradeBar(conv, it)}
        <div class="chat-body" id="chatBody">${bubbles}</div>
        <div class="quick-replies">
          ${quick.map(q => `<button class="quick-reply" data-quick="${esc(q)}">${esc(q)}</button>`).join('')}
        </div>
        <form class="chat-compose" id="chatForm" data-chat="${conv.id}">
          <textarea class="input" id="chatInput" rows="1" placeholder="Write a message…" aria-label="Message"></textarea>
          <button class="btn btn-primary" type="submit" style="height:44px">
            Send
          </button>
        </form>
      </section>
    </div>`;
  }

  /* ══════════════════════════════════════════════════════════
     M9 · ORDERS — selling / buying
     ══════════════════════════════════════════════════════════ */
  function orderRow(o, side) {
    const it = itemOf(o.itemId);
    const st = ORDER_STATES[o.state] || ORDER_STATES.AWAITING_BOTH;
    const other = userOf(side === 'sell' ? o.buyerId : o.sellerId);
    const due = orderDeadline(o);
    const dl = daysLeft(due);
    const live = orderOpen(o);

    const deadlineHtml = live && dl != null
      ? (dl === 0
          ? `<span class="order-due urgent">deadline today</span>`
          : `<span class="order-due">${dl} day${dl === 1 ? '' : 's'} left</span>`)
      : '';

    let actions = `<a class="btn btn-quiet btn-sm" href="#/order/${o.id}">View details</a>`;

    if (side === 'sell' && o.state === 'AWAITING_DESPATCH') {
      actions = `<button class="btn btn-primary btn-sm" data-despatch="${o.id}">Confirm despatch</button>` + actions;
    }
    if (side === 'buy' && o.state === 'AWAITING_RECEIPT') {
      actions = `<button class="btn btn-primary btn-sm" data-receipt="${o.id}">Confirm receipt</button>` + actions;
    }
    if (!live) {
      actions = `<a class="btn btn-quiet btn-sm" href="#/order/${o.id}">View details</a>`;
    }

    return `<div class="manage-row order-row">
      <div class="manage-thumb" style="background:${it ? it.bg : '#EEE'}">${it ? it.glyph : '📦'}</div>
      <div style="min-width:0">
        <div class="manage-title">${esc(it ? it.title : 'Listing removed')}</div>
        <div class="manage-meta">
          <span class="status-pill order-pill is-${st.cls}">${esc(st.en)}</span>
          <span>${side === 'sell' ? 'Buyer' : 'Seller'} ${esc(other.name.split(' ')[0])}</span>
          <span class="dot" style="width:3px;height:3px;background:var(--ink-faint);border-radius:50%"></span>
          <span>${it ? (it.isFree ? 'Free' : money(it.price)) : '—'}</span>
          ${deadlineHtml}
        </div>
      </div>
      <div class="manage-actions">${actions}</div>
    </div>`;
  }

  function viewMyOrders(params, query) {
    sweepOrders(true);
    const me = db.sessionUserId;
    const tab = query.get('tab') === 'buy' ? 'buy' : 'sell';

    const selling = db.orders.filter(o => o.sellerId === me)
      .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
    const buying = db.orders.filter(o => o.buyerId === me)
      .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));

    const list = tab === 'sell' ? selling : buying;
    const live = list.filter(orderOpen);
    const closed = list.filter(o => !orderOpen(o));

    const body = list.length
      ? `${live.length ? `<div class="order-group-label">In progress <span>${live.length}</span></div>
          <div class="manage-list">${live.map(o => orderRow(o, tab)).join('')}</div>` : ''}
         ${closed.length ? `<div class="order-group-label" style="margin-top:26px">Closed <span>${closed.length}</span></div>
          <div class="manage-list is-closed">${closed.map(o => orderRow(o, tab)).join('')}</div>` : ''}`
      : emptyState('🧾', tab === 'sell' ? 'No sell orders yet' : 'No purchase orders yet',
          tab === 'sell'
            ? 'When a buyer agrees to trade in a chat and you both confirm, the order appears here.'
            : 'Open a listing, message the seller, then press “Confirm trade” at the top of the chat.');

    return `
    <div class="page page-wide">
      <div style="padding:26px 0 0">
        <a href="#/me" class="back-link">← Back to account</a>
        <div class="hero-eyebrow" style="margin-bottom:12px">My account · Orders</div>
        <h1 class="hero-title serif" style="font-size:clamp(30px,4vw,44px)">Ongoing <em>orders</em></h1>
        <p class="hero-sub" style="margin-top:10px">A trade only starts when both sides press confirm in the chat. After that the platform watches the clock so nobody waits forever.</p>
      </div>

      <div class="tabs">
        <a class="tab${tab === 'sell' ? ' active' : ''}" href="#/me/orders?tab=sell">Sell orders <span class="n">${selling.length}</span></a>
        <a class="tab${tab === 'buy' ? ' active' : ''}" href="#/me/orders?tab=buy">Purchase orders <span class="n">${buying.length}</span></a>
      </div>

      <div style="margin-bottom:60px">${body}</div>

      <div class="order-rules">
        <div class="order-rule"><span class="n">1</span><div><strong>Both sides confirm</strong><span>Buyer and seller each press confirm in the chat before anything moves.</span></div></div>
        <div class="order-rule"><span class="n">2</span><div><strong>7 days to despatch</strong><span>If the seller has not confirmed despatch seven days after confirmation, the order is cancelled automatically and the listing returns to the market.</span></div></div>
        <div class="order-rule"><span class="n">3</span><div><strong>7 days to confirm receipt</strong><span>Once the seller despatches, the buyer has seven days to confirm receipt. Silence past the deadline counts as received and completes the trade.</span></div></div>
      </div>
    </div>`;
  }

  function viewOrderDetail(params) {
    sweepOrders(true);
    const o = orderOf(params.id);
    if (!o) return viewNotFound();

    const me = db.sessionUserId;
    const it = itemOf(o.itemId);
    const buyer = userOf(o.buyerId);
    const seller = userOf(o.sellerId);
    const st = ORDER_STATES[o.state] || ORDER_STATES.AWAITING_BOTH;
    const due = orderDeadline(o);
    const dl = daysLeft(due);
    const isBuyer = o.buyerId === me;
    const isSeller = o.sellerId === me;
    const live = orderOpen(o);

    const line = (label, value) => `<div class="spec-cell"><div class="spec-k">${esc(label)}</div><div class="spec-v">${value}</div></div>`;

    const timeline = [
      { at: o.createdAt, text: 'Order opened from the chat.' },
      o.buyerOk ? { at: o.buyerOkAt || o.createdAt, text: 'Buyer confirmed the trade.' } : null,
      o.sellerOk ? { at: o.sellerOkAt || o.createdAt, text: 'Seller confirmed the trade.' } : null,
      ...(o.history || []).map(h => ({ at: h.at, text: h.text })),
    ].filter(Boolean).sort((a, b) => a.at - b.at);

    let cta = '';
    if (live && isSeller && o.state === 'AWAITING_DESPATCH') {
      cta = `<button class="btn btn-primary btn-lg" data-despatch="${o.id}">Confirm despatch</button>`;
    } else if (live && isBuyer && o.state === 'AWAITING_RECEIPT') {
      cta = `<button class="btn btn-primary btn-lg" data-receipt="${o.id}">Confirm receipt</button>`;
    } else if (live) {
      cta = `<span class="mono" style="color:var(--ink-mute)">Waiting for the other side</span>`;
    }

    const deadlineRow = live && dl != null
      ? line(isSeller ? 'Despatch by' : 'Confirm receipt by',
             `<strong style="color:${dl <= 1 ? 'var(--danger)' : 'var(--ink)'}">${new Date(due).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}</strong> · ${dl} day${dl === 1 ? '' : 's'} left`)
      : '';

    return `
    <div class="page">
      <div style="padding:16px 0 0">
        <a href="#/me/orders?tab=${isSeller ? 'sell' : 'buy'}" class="mono" style="color:var(--ink-mute)">← Back to orders</a>
      </div>

      <div class="section-head" style="margin:22px 0 18px">
        <div>
          <div class="hero-eyebrow" style="margin-bottom:8px">Order ${esc(o.id.toUpperCase())}</div>
          <h1 class="section-title serif" style="font-size:clamp(26px,3.4vw,38px)">${esc(it ? it.title : 'Listing removed')}</h1>
        </div>
        <span class="status-pill order-pill is-${st.cls}" style="font-size:11px;padding:6px 12px">${esc(st.en)}</span>
      </div>

      <div class="order-detail-grid">
        <div>
          <div class="card" style="margin-bottom:16px">
            <div class="spec-grid" style="margin:0">
              ${line('Price', it ? (it.isFree ? 'Free' : money(it.price)) : '—')}
              ${line('Pickup point', esc(it ? it.zone : '—'))}
              ${line('Buyer', esc(buyer.name))}
              ${line('Seller', esc(seller.name))}
              ${line('Opened', new Date(o.createdAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }))}
              ${deadlineRow}
            </div>
          </div>

          <div class="card" style="margin-bottom:16px">
            <div class="field-label" style="margin-bottom:12px">Timeline</div>
            <ol class="order-timeline">
              ${timeline.map(t => `<li><span class="t">${clockOf(t.at)}</span><span>${esc(t.text)}</span></li>`).join('')}
            </ol>
          </div>

          <div style="display:flex;gap:10px;flex-wrap:wrap;align-items:center">
            ${cta}
            <a class="btn btn-quiet btn-lg" href="#/item/${o.itemId}">Open listing</a>
          </div>
        </div>

        <aside>
          <div class="card order-summary">
            <div class="mono" style="color:var(--ink-mute);text-transform:uppercase;letter-spacing:.08em;font-size:10px">${isBuyer ? 'Your purchase' : isSeller ? 'Your sale' : 'Order'}</div>
            <div class="order-sum-mark" style="background:${it ? it.bg : '#EEE'}">${it ? it.glyph : '📦'}</div>
            <div class="order-sum-title">${esc(it ? it.title : 'Listing removed')}</div>
            <div class="order-sum-price serif">${it ? (it.isFree ? 'Free' : money(it.price)) : '—'}</div>
            <div class="divider-soft"></div>
            <div class="order-flag"><span>Buyer confirmed</span><strong>${o.buyerOk ? '✓' : '—'}</strong></div>
            <div class="order-flag"><span>Seller confirmed</span><strong>${o.sellerOk ? '✓' : '—'}</strong></div>
            <div class="order-flag"><span>Despatched</span><strong>${o.despatchAt ? '✓' : '—'}</strong></div>
            <div class="order-flag"><span>Received</span><strong>${o.receiptAt ? '✓' : '—'}</strong></div>
          </div>
        </aside>
      </div>
    </div>`;
  }

  /* ══════════════════════════════════════════════════════════
     M1 · AUTH — Google sign-in only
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

  /* Deleting a listing cannot be undone, so the row asks twice: the first
     click only arms this id, the second one is the one that removes it.
     Any other action or a route change clears it. */
  let pendingDelete = null;

  /* On phones the filter panel is folded behind a "Filters" button; on a
     desktop it is always shown. Kept outside render() so picking a chip
     (which re-renders) does not slam the panel shut in your face. */
  let filterOpen = false;

  /* ─────────────────────── login screen ─────────────────────── */

  /* A UM student's @siswa.um.edu.my mailbox *is* a Google account, so Google
     is the only door: it proves the address, hands back a name and a face, and
     there is no password and no code to type. A stranger's first sign-in
     creates the account from that profile, which is why there is no separate
     "your details" step. Display name and photo are editable afterwards on
     /me. */

  /* The Google block on the sign-in card, and the only door in. Each state
     says plainly why there is no button rather than drawing one that cannot
     work: no server behind the page, a server with no client id reached from
     this machine (the demo doorway), a server with no client id reached over a
     tunnel (the server would refuse it), a script Google never delivered, a
     client id Google does not recognise, and an origin the client id was not
     registered for. */
  function googleBlock() {
    if (!/^https?:$/.test(location.protocol)) return '';

    const domains = (googleCfg.domains && googleCfg.domains.length)
      ? googleCfg.domains.join(', ')
      : '@siswa.um.edu.my';

    if (!googleCfg.enabled) {
      if (googleCfg.demo) {
        return `<div class="google-block">
        <button class="btn btn-google btn-block" type="button" id="googleDemo">
          ${googleMark()}Continue with Google
        </button>
        <div class="field-hint google-hint">
          Demo doorway: no Google client ID is configured yet, so this signs in a
          sample student without one. Add a client ID on <b>/setup-mail</b> to make
          it verify a real Google account.
        </div>
      </div>`;
      }
      /* A tunnel visitor sees a server that has no client id and will not run
         the stand-in for them. Saying so beats a button that fails on click. */
      return `<div class="google-block">
        <p class="auth-note"><strong>Google sign-in is not set up on this server.</strong>
          There is no other way in: paste a client ID on <b>/setup-mail</b> while
          the page is open on the machine that runs the server.</p>
      </div>`;
    }

    if (googleError) {
      return `<div class="google-block">
        <p class="auth-note warn"><strong>Google could not be loaded.</strong>
          ${esc(googleError)} Reload the page to try again.</p>
      </div>`;
    }

    /* Google was asked whether it knows this client ID. A typo in the ID is
       invisible until the popup opens and says "The OAuth client was not
       found", which reads as this page's bug rather than a config slip, so the
       verdict is shown here before anyone clicks. */
    if (googleCfg.known === false) {
      return `<div class="google-block">
        <p class="auth-note warn"><strong>Google does not recognise this client ID.</strong>
          ${esc(googleCfg.note || 'Check it for a typo.')}
          Paste the ID again on <b>/setup-mail</b>.</p>
      </div>`;
    }

    /* Google only accepts the button from origins typed into the Cloud
       Console, and it compares them character for character - a quick tunnel
       gets a new hostname on every run, so it is never on that list until
       someone adds it. The button is still drawn: the owner may have just
       added this address and a reload is all it needs. The note spells out the
       exact string to paste, because Google's own popup says only
       "origin_mismatch", which reads as a bug in this page. */
    if (!googleOriginOk()) {
      return `<div class="google-block">
        <div id="googleButton" class="google-slot"></div>
        <p class="auth-note warn">
          <strong>This address is not registered with Google yet.</strong>
          If the button above does nothing, add
          <span class="mono">${esc(location.origin)}</span>
          to <b>Authorised JavaScript origins</b> of this client ID
          (<a href="https://console.cloud.google.com/apis/credentials" target="_blank" rel="noopener">Credentials</a>),
          save it, wait a minute, then reload this page. A public quick tunnel
          gets a new hostname every run, so this has to be repeated each session.
        </p>
        <button class="btn btn-quiet btn-sm" type="button" id="copyOrigin">Copy this address</button>
        <div class="field-hint google-hint">Only ${esc(domains)} can sign in this way.</div>
      </div>`;
    }

    return `<div class="google-block">
      <div id="googleButton" class="google-slot"></div>
      <div class="field-hint google-hint">Only ${esc(domains)} can sign in this way.</div>
    </div>`;
  }

  /* An empty list means the server does not know, so we let Google decide;
     a list means the server knows exactly what was registered. */
  function googleOriginOk() {
    const list = googleCfg.origins;
    if (!list || !list.length) return true;
    const here = String(location.origin || '').replace(/\/$/, '').toLowerCase();
    return list.some((o) => String(o).replace(/\/$/, '').toLowerCase() === here);
  }

  function googleMark() {
    return `<svg class="g-mark" viewBox="0 0 18 18" aria-hidden="true">
      <path fill="#4285F4" d="M17.64 9.2c0-.64-.06-1.25-.16-1.84H9v3.48h4.84a4.14 4.14 0 0 1-1.8 2.72v2.26h2.92c1.7-1.57 2.68-3.88 2.68-6.62Z"/>
      <path fill="#34A853" d="M9 18c2.43 0 4.47-.8 5.96-2.18l-2.92-2.26c-.8.54-1.84.86-3.04.86-2.34 0-4.32-1.58-5.03-3.7H.96v2.33A9 9 0 0 0 9 18Z"/>
      <path fill="#FBBC05" d="M3.97 10.72a5.4 5.4 0 0 1 0-3.44V4.95H.96a9 9 0 0 0 0 8.1l3.01-2.33Z"/>
      <path fill="#EA4335" d="M9 3.58c1.32 0 2.5.45 3.44 1.35l2.58-2.58C13.46.9 11.43 0 9 0A9 9 0 0 0 .96 4.95l3.01 2.33C4.68 5.16 6.66 3.58 9 3.58Z"/>
    </svg>`;
  }
  function viewLogin() {
    /* One card, one door. The old wizard had three steps - email, code,
       details - and two of them existed only because we had to prove the
       address ourselves. Google does that now, so the only thing left to
       decide is whether this address already has an account. */
    const card = `
      <h1 class="auth-title">Sign in with your <em style="font-style:italic;color:var(--loop)">student email</em></h1>
      <p class="auth-sub">CampusLoop only lets Universiti Malaya students in, so the door is your
        <span class="mono">@siswa.um.edu.my</span> Google account. No password to remember, and no
        code to copy — Google has already checked who you are.</p>
      ${googleBlock()}
      <div class="auth-switch">First time here? <span class="mono">The same button creates your
        account</span> — it takes the name and photo from Google, and you can change both later.</div>`;

    return `<div class="auth-wrap">
      ${authSide()}
      <div class="auth-main">
        <div class="auth-card">${card}</div>
      </div>
    </div>`;
  }

  function finishLogin(user) {
    db.sessionUserId = user.id;
    save();
    toast('Welcome back, ' + user.name.split(' ')[0], '✓');
    navigate('#/');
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
    const filterToggle = $('#filterToggle', root);
    if (filterToggle) filterToggle.addEventListener('click', () => {
      filterOpen = !filterOpen;
      render();
    });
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
      const main = $('#galleryMain', root);
      if (btn.dataset.photo) {
        if (main) main.innerHTML = `<img class="gallery-img" id="galleryImg" src="${btn.dataset.photo}" alt="">`;
      } else {
        const g = $('#galleryGlyph', root);
        if (g) g.textContent = btn.dataset.glyph;
      }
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

    /* --- select conversation ---
       Scoped to the message list on purpose. The composer used to carry a
       `data-conv` attribute as well, which made this handler fire whenever
       somebody clicked the textarea: navigate() re-rendered the page, the
       focused textarea was replaced by a fresh one, and typing was lost. */
    $$('.msg-list [data-conv]', root).forEach(el =>
      el.addEventListener('click', () => navigate('#/chat/' + el.dataset.conv)));

    /* --- chat send --- */
    const chatForm = $('#chatForm', root);
    if (chatForm) {
      const conv = db.conversations.find(c => c.id === chatForm.dataset.chat);
      const input = $('#chatInput', root);
      const body = $('#chatBody', root);

      const scrollBottom = () => { if (body) body.scrollTop = body.scrollHeight; };
      scrollBottom();

      const send = (text) => {
        text = (text || '').trim();
        if (!text || !conv) return;
        const refocus = document.activeElement === input;
        // clear before render(): render() carries whatever is still in the
        // composer across the swap, so leaving the text here would put the
        // just-sent message straight back into the box.
        input.value = '';
        conv.messages.push({
          id: 'm' + Date.now() + Math.random().toString(36).slice(2, 6),
          senderId: db.sessionUserId, text, at: Date.now(), read: true,
        });
        conv.lastAt = Date.now();
        save();
        render();
        // render() restores the draft it snapshotted (empty, in this case) and
        // the focus, so nothing else is needed here.
        const b = $('#chatBody');
        if (b) b.scrollTop = b.scrollHeight;
        const inp = $('#chatInput');
        if (inp && refocus) inp.focus();
      };

      chatForm.addEventListener('submit', (e) => { e.preventDefault(); send(input.value); });
      input.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(input.value); }
      });
      $$('[data-quick]', root).forEach(btn => btn.addEventListener('click', () => send(btn.dataset.quick)));
    }

    /* --- orders: confirm trade from the chat bar --- */
    $$('[data-trade-start]', root).forEach(btn => btn.addEventListener('click', () => {
      const conv = db.conversations.find(c => c.id === btn.dataset.tradeStart);
      if (!conv) return;
      const me = db.sessionUserId;
      const isBuyer = conv.buyerId === me;

      if (db.orders.some(o => o.itemId === conv.itemId && orderOpen(o))) {
        toast('This listing already has an open order', '!');
        render();
        return;
      }

      let o = orderForConv(conv.itemId, conv.buyerId, conv.sellerId);
      if (!o) {
        o = {
          id: 'o' + Date.now(),
          itemId: conv.itemId,
          buyerId: conv.buyerId,
          sellerId: conv.sellerId,
          buyerOk: isBuyer,
          sellerOk: !isBuyer,
          buyerOkAt: isBuyer ? Date.now() : null,
          sellerOkAt: !isBuyer ? Date.now() : null,
          state: 'AWAITING_BOTH',
          createdAt: Date.now(),
          confirmAt: null,
          despatchAt: null,
          receiptAt: null,
          resolvedAt: null,
          cancelledReason: null,
          history: [{ at: Date.now(), kind: isBuyer ? 'buyer' : 'seller',
            text: (isBuyer ? 'Buyer' : 'Seller') + ' opened the order and confirmed the trade.' }],
        };
        db.orders.push(o);
        save();
        toast('Trade confirmed — waiting for the other side', '🤝');
      }
      render();
    }));

    $$('[data-trade-confirm]', root).forEach(btn => btn.addEventListener('click', () => {
      const o = orderOf(btn.dataset.tradeConfirm);
      if (!o) return;
      const me = db.sessionUserId;
      const isBuyer = o.buyerId === me;
      if (isBuyer && !o.buyerOk) { o.buyerOk = true; o.buyerOkAt = Date.now(); }
      if (!isBuyer && !o.sellerOk) { o.sellerOk = true; o.sellerOkAt = Date.now(); }
      o.history.push({ at: Date.now(), kind: isBuyer ? 'buyer' : 'seller',
        text: (isBuyer ? 'Buyer' : 'Seller') + ' confirmed the trade.' });
      confirmTrade(o);
      save();
      toast(o.state === 'AWAITING_DESPATCH'
        ? 'Both confirmed — the seller has 7 days to despatch'
        : 'Confirmed — waiting for the other side', '🤝');
      render();
    }));

    /* --- orders: seller despatches --- */
    $$('[data-despatch]', root).forEach(btn => btn.addEventListener('click', () => {
      const o = orderOf(btn.dataset.despatch);
      if (!o || !sellerDespatch(o)) return;
      save();
      toast('Despatch confirmed — the buyer has 7 days to confirm receipt', '📦');
      render();
    }));

    /* --- orders: buyer confirms receipt --- */
    $$('[data-receipt]', root).forEach(btn => btn.addEventListener('click', () => {
      const o = orderOf(btn.dataset.receipt);
      if (!o || !buyerConfirmReceipt(o, false)) return;
      save();
      toast('Receipt confirmed — trade complete', '✓');
      render();
    }));

    /* --- status changes in manage --- */
    $$('[data-status]', root).forEach(btn => btn.addEventListener('click', () => {
      const it = itemOf(btn.dataset.id);
      if (!it) return;
      if (db.orders.some(o => o.itemId === it.id && orderOpen(o))) {
        toast('This listing is tied to an open order — use the order page', '!');
        return;
      }
      const was = it.status;
      it.status = btn.dataset.status;
      save();
      if (it.status === 'SOLD') toast('Marked as sold — you can relist it any time', '✓');
      else if (was === 'SOLD' && it.status === 'ACTIVE') toast('Back on the market', '↻');
      else toast(`Marked as ${statusLabel(it.status).toLowerCase()}`, '✓');
      render();
    }));

    /* --- hide / show a listing ---
       Hiding is not a status change the seller sees as final: the item keeps
       its price, photos and history, it just drops out of browse and search. */
    $$('[data-visibility]', root).forEach(btn => btn.addEventListener('click', () => {
      const it = itemOf(btn.dataset.id);
      if (!it) return;
      if (db.orders.some(o => o.itemId === it.id && orderOpen(o))) {
        toast('This listing is tied to an open order — use the order page', '!');
        return;
      }
      const hide = btn.dataset.visibility === 'hide';
      it.status = hide ? 'HIDDEN' : 'ACTIVE';
      save();
      toast(hide ? 'Hidden — only you can see it now' : 'Visible again in browse', hide ? '◌' : '◉');
      render();
    }));

    /* --- delete a listing ---
       Two steps on purpose: the first click only arms the row, so a mis-aimed
       press never destroys a listing. Anything else on the page clears it. */
    $$('[data-del]', root).forEach(btn => btn.addEventListener('click', () => {
      const it = itemOf(btn.dataset.del);
      if (!it) return;
      if (db.orders.some(o => o.itemId === it.id)) {
        toast('This listing has an order attached — hide it instead of deleting', '!');
        return;
      }
      pendingDelete = it.id;
      render();
    }));

    $$('[data-del-no]', root).forEach(btn => btn.addEventListener('click', () => {
      pendingDelete = null;
      render();
    }));

    $$('[data-del-yes]', root).forEach(btn => btn.addEventListener('click', () => {
      const id = btn.dataset.delYes;
      const it = itemOf(id);
      if (!it) { pendingDelete = null; render(); return; }
      if (db.orders.some(o => o.itemId === id)) {
        pendingDelete = null;
        toast('This listing has an order attached — hide it instead of deleting', '!');
        render();
        return;
      }
      db.items = db.items.filter(i => i.id !== id);
      /* the chat and the saved-item marks die with the listing, otherwise the
         inbox would keep a thread pointing at nothing */
      db.conversations = db.conversations.filter(c => c.itemId !== id);
      db.favorites = db.favorites.filter(f => f.itemId !== id);
      pendingDelete = null;
      save();
      toast('Listing deleted', '🗑');
      render();
    }));

    /* --- sign out --- */
    $$('[data-signout]', root).forEach(btn => btn.addEventListener('click', () => {
      db.sessionUserId = null;
      save();
      avatarDraft = null;   // a half-chosen photo must not follow the next student
      toast('Signed out', '↩');
      navigate('#/login');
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
            preview = $('#previewCard', root), counter = $('#descCount', root),
            photoInput = $('#pPhoto', root), photoDrop = $('#photoDrop', root),
            photoStrip = $('#photoStrip', root), photoHint = $('#photoHint', root),
            iconField = $('#iconField', root);
      let chosenGlyph = '🪑';
      let photos = [];

      /* Price fields accept cents, up to ten million ringgit. Keep the text a
         valid prefix of a decimal number as it is typed: one dot, at most two
         decimals, eight integer digits. */
      const PRICE_MAX = 10000000;
      const tidyPrice = (el) => {
        if (!el) return;
        el.addEventListener('input', () => {
          let v = String(el.value).replace(/[^0-9.]/g, '');
          const dot = v.indexOf('.');
          if (dot !== -1) v = v.slice(0, dot + 1) + v.slice(dot + 1).replace(/\./g, '');
          let [whole, frac] = v.split('.');
          whole = whole.slice(0, 8);
          if (whole && Number(whole) > PRICE_MAX) whole = String(PRICE_MAX);
          /* a leading "." reads as 0.5, not .5 */
          if (!whole && v.includes('.')) whole = '0';
          const out = v.includes('.') ? whole + '.' + (frac || '').slice(0, 2) : whole;
          if (out !== el.value) el.value = out;
        });
        el.addEventListener('blur', () => {
          /* "45." or "45.0" become 45 / 45.0 — never leave a dangling dot */
          if (/\.$/.test(el.value)) el.value = el.value.slice(0, -1);
        });
      };
      tidyPrice(price);
      tidyPrice(was);

      const MAX_PHOTOS = 3;
      const PHOTO_MAX_EDGE = 900;

      const bgFor = (slug) => ({
        furniture: '#DCE4EC', kitchen: '#EDE4D3', digital: '#DAE3EA', transport: '#E8E0EC',
        study: '#EFE3D4', daily: '#E2E8E5', apparel: '#E9E1DA', free: '#E8E0EC',
        bags: '#EADFD6', appliances: '#DDE6E6', beauty: '#F0DEE0', games: '#DFDDEC',
        music: '#EBDFCB', sports: '#DCE8DA', pets: '#EBE3D2', tickets: '#F0E3CF',
        food_halal: '#DDE9DC', food_nonhalal: '#F0E1D2', others: '#E5E7DE',
      }[slug] || '#E5E7DE');

      /* Files never leave the page: draw into a canvas, scale the long edge to
         PHOTO_MAX_EDGE and re-encode as JPEG so localStorage has room for it. */
      const readPhoto = (file) => new Promise((resolve, reject) => {
        if (!file || !/^image\//.test(file.type || '')) { reject(new Error('not an image')); return; }
        const url = URL.createObjectURL(file);
        const img = new Image();
        img.onload = () => {
          try {
            const w0 = img.naturalWidth || img.width;
            const h0 = img.naturalHeight || img.height;
            if (!w0 || !h0) throw new Error('empty image');
            const scale = Math.min(1, PHOTO_MAX_EDGE / Math.max(w0, h0));
            const w = Math.max(1, Math.round(w0 * scale));
            const h = Math.max(1, Math.round(h0 * scale));
            const canvas = document.createElement('canvas');
            canvas.width = w; canvas.height = h;
            const ctx = canvas.getContext('2d');
            ctx.drawImage(img, 0, 0, w, h);
            URL.revokeObjectURL(url);
            resolve(canvas.toDataURL('image/jpeg', 0.72));
          } catch (err) { URL.revokeObjectURL(url); reject(err); }
        };
        img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('unreadable')); };
        img.src = url;
      });

      const refreshPreview = () => {
        const priced = price.value !== '';
        const p = priced ? Number(price.value) : null;
        const fake = {
          id: 'preview', title: title.value || 'Your item title appears here',
          price: p, originalPrice: was.value ? Number(was.value) : null,
          category: catSel.value, zone: zone.value, glyph: chosenGlyph, glyphs: [chosenGlyph],
          bg: bgFor(catSel.value), status: 'ACTIVE', createdAt: Date.now(),
          isFree: catSel.value === 'free' || (priced && p === 0), sellerId: db.sessionUserId,
          photo: photos[0] || null, photos: photos.slice(),
        };
        preview.innerHTML = itemCard(fake, 0, { static: true });
      };

      const renderPhotos = () => {
        photoStrip.innerHTML = photos.map((src, i) => `
          <div class="photo-tile">
            <img src="${src}" alt="Photo ${i + 1}">
            ${i === 0 ? `<span class="photo-cover">Cover</span>` : ''}
            <button type="button" class="photo-remove" data-remove-photo="${i}" aria-label="Remove photo ${i + 1}">×</button>
          </div>`).join('');
        photoDrop.classList.toggle('is-full', photos.length >= MAX_PHOTOS);
        // the icon is a fallback, so it stops mattering once a real photo exists
        if (iconField) iconField.hidden = photos.length > 0;
        photoHint.textContent = photos.length
          ? photos.length + ' of ' + MAX_PHOTOS + ' photos · the first one is the cover'
          : 'JPG, PNG or WebP · scaled down to 900 px before it is saved';
        // re-bound after every render because the strip's innerHTML is replaced
        $$('[data-remove-photo]', photoStrip).forEach(btn => btn.addEventListener('click', (e) => {
          e.preventDefault();
          photos.splice(Number(btn.dataset.removePhoto), 1);
          renderPhotos();
          refreshPreview();
        }));
      };

      const addPhotos = async (fileList) => {
        const files = Array.from(fileList || []);
        if (!files.length) return;
        const room = MAX_PHOTOS - photos.length;
        if (room <= 0) { toast('Three photos is the limit', '!'); return; }
        const images = files.filter(f => /^image\//.test(f.type || ''));
        if (!images.length) { toast('That file is not an image', '!'); return; }
        const picked = images.slice(0, room);
        if (images.length > room) toast(`Only the first ${room} were added`, '!');
        for (const f of picked) {
          try {
            const src = await readPhoto(f);
            if (photos.length < MAX_PHOTOS) photos.push(src);
          } catch (err) {
            toast('Could not read ' + (f.name || 'that file'), '!');
          }
        }
        renderPhotos();
        refreshPreview();
      };

      if (photoInput) {
        photoInput.addEventListener('change', () => {
          addPhotos(photoInput.files);
          photoInput.value = '';
        });
      }
      if (photoDrop) {
        ['dragenter', 'dragover'].forEach(ev => photoDrop.addEventListener(ev, (e) => {
          e.preventDefault();
          photoDrop.classList.add('is-over');
        }));
        ['dragleave', 'dragend', 'drop'].forEach(ev => photoDrop.addEventListener(ev, () => {
          photoDrop.classList.remove('is-over');
        }));
        photoDrop.addEventListener('drop', (e) => {
          e.preventDefault();
          if (e.dataTransfer) addPhotos(e.dataTransfer.files);
        });
      }
      renderPhotos();

      const rebuildPicker = () => {
        const opts = PUBLISH_GLYPHS[catSel.value] || PUBLISH_GLYPHS.furniture;
        $('#catHint', root).textContent = CATEGORY_HINTS[catSel.value] || '';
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
        if (!/^\d+(\.\d{1,2})?$/.test(p)) { toast('Price is a number with at most two decimals — 45 or 45.50', '!'); price.focus(); return; }
        if (Number(p) > 10000000) { toast('Keep the price under RM10,000,000', '!'); price.focus(); return; }
        const w = was.value.trim();
        if (w && !/^\d+(\.\d{1,2})?$/.test(w)) { toast('Original price is a number with at most two decimals', '!'); was.focus(); return; }
        if (w && Number(w) > 10000000) { toast('Keep the original price under RM10,000,000', '!'); was.focus(); return; }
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
          photo: photos[0] || null,
          photos: photos.slice(),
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

    /* --- auth: Google --- */
    const gDemo = $('#googleDemo', root);
    if (gDemo) gDemo.addEventListener('click', () => {
      gDemo.disabled = true;
      signInWithGoogleDemo().then(() => { gDemo.disabled = false; });
    });

    /* The origin has to be pasted into Google character for character, and a
       quick tunnel's hostname is 40-odd characters of unrelated words - reading
       it off the screen and retyping it is how people end up with a client that
       never works. Copy it instead. */
    const copyOrigin = $('#copyOrigin', root);
    if (copyOrigin) copyOrigin.addEventListener('click', async () => {
      const here = location.origin;
      if (navigator.clipboard && window.isSecureContext) {
        try { await navigator.clipboard.writeText(here); toast('Copied ' + here, '✓'); return; }
        catch (e) { /* fall through to the textarea trick */ }
      }
      const ta = document.createElement('textarea');
      ta.value = here;
      ta.setAttribute('readonly', '');
      ta.style.cssText = 'position:fixed;top:-1000px;opacity:0';
      document.body.appendChild(ta);
      ta.select();
      let ok = false;
      try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
      document.body.removeChild(ta);
      toast(ok ? 'Copied ' + here : here, ok ? '✓' : 'i');
    });

    const gSlot = $('#googleButton', root);
    if (gSlot && googleCfg.enabled) {
      /* Google draws its own button inside our slot. The prompt() callback
         fires when the popup closes, which is how a dismissed popup stops
         looking like a hung page. */
      loadGoogleScript().then(() => {
        if (!window.google || !google.accounts || !google.accounts.id) {
          googleError = 'accounts.google.com did not load in this browser.';
          render();
          return;
        }
        google.accounts.id.initialize({
          client_id: googleCfg.client_id,
          callback: (res) => { if (res && res.credential) signInWithGoogleCredential(res.credential); },
          cancel_on_tap_outside: true,
        });
        /* Google draws at the pixel width you ask for, so ask for the card's.
           400 is its documented ceiling; below it we match the email field so
           the two doors line up instead of one looking bolted on. */
        const slotWidth = Math.min(400, Math.max(200, Math.floor(gSlot.getBoundingClientRect().width)));
        google.accounts.id.renderButton(gSlot, {
          type: 'standard', theme: 'outline', size: 'large',
          text: 'continue_with', shape: 'rectangular', logo_alignment: 'left',
          width: slotWidth,
        });
        /* The One Tap card would fail here for the same reason the button
           might - Google does not know this address yet - and a failed prompt
           leaves nothing on screen to click, so only ask for it once the
           address is one Google was told about. */
        if (googleOriginOk()) google.accounts.id.prompt(() => {});
      }).catch((err) => {
        googleError = (err && err.message) ? err.message : 'the script was blocked';
        render();
      });
    }

    /* --- profile editing ---
       The draft photo lives outside the DOM, so choosing a file only repaints
       the preview and pressing Save is what commits it. */
    const avatarInput = $('#avatarInput', root);
    /* re-query every time: render() replaces #app wholesale, so a node caught
       before the swap points at markup the browser has already thrown away */
    const repaintAvatar = () => {
      const box = $('#avatarPreview', root);
      if (!box) return;
      const u = currentUser();
      const typed = $('#editName', root);
      box.innerHTML = avatarHtml({
        name: (typed && typed.value) || u.name,
        picture: avatarDraft !== null ? avatarDraft : u.picture,
      });
      const clear = $('#avatarClear', root);
      if (clear) clear.hidden = !(avatarDraft !== null ? avatarDraft : u.picture);
    };

    if (avatarInput) avatarInput.addEventListener('change', async () => {
      const file = avatarInput.files && avatarInput.files[0];
      avatarInput.value = '';   // so picking the same photo again still counts as a change
      if (!file) return;
      let img;
      try {
        img = await loadPhoto(file);
      } catch (e) {
        toast('That file is not an image we can read', '!');
        return;
      }
      if (currentPath() !== '/me/edit') return;
      const cropped = await openCropper(img);
      if (!cropped) return;   // cancelled: keep the photo they had
      avatarDraft = cropped;
      /* repaint only the preview - a full render() would undo a half-typed name */
      repaintAvatar();
    });

    const avatarClear = $('#avatarClear', root);
    if (avatarClear) avatarClear.addEventListener('click', () => {
      avatarDraft = '';
      repaintAvatar();
    });
    repaintAvatar();

    const nameBox = $('#editName', root);
    if (nameBox) nameBox.addEventListener('input', repaintAvatar);

    const profileEdit = $('#profileEditForm', root);
    if (profileEdit) profileEdit.addEventListener('submit', (e) => {
      e.preventDefault();
      const user = currentUser();
      const name = ($('#editName', root).value || '').trim().replace(/\s+/g, ' ');
      const zone = $('#editZone', root).value;
      if (name.length < 2) { toast('Give other students at least two characters to call you', '!'); return; }
      if (name.length > 24) { toast('Keep it under 24 characters', '!'); return; }
      if (db.users.some(u => u.id !== user.id && u.name.toLowerCase() === name.toLowerCase())) {
        toast('That name is taken — pick another', '!'); return;
      }

      user.name = name;
      user.zone = zone;
      if (avatarDraft === '') delete user.picture;
      else if (avatarDraft) user.picture = avatarDraft;
      /* they chose, so the next Google sign-in must not put its own photo back */
      if (avatarDraft !== null) user.photoSet = true;
      save();
      avatarDraft = null;
      toast('Profile updated', '✓');
      navigate('#/me');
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
  route('/me', viewAccount);
  route('/me/edit', viewAccountEdit);
  route('/me/items', viewMe);
  route('/me/orders', viewMyOrders);
  route('/order/:id', viewOrderDetail);
  route('/messages', viewMessages);
  route('/chat/:conversationId', viewChat);
  route('/login', viewLogin);
  route('/register', viewLogin);
  route('/admin', viewAdmin);

  /* ──────────────────────── full-screen photos ──────────────────────── */
  /* Lives outside #app, so a redraw underneath does not close it. */
  let lightbox = null;

  function closeLightbox() {
    if (!lightbox) return;
    lightbox.remove();
    lightbox = null;
    document.body.classList.remove('has-lightbox');
  }

  function openLightbox(photos, start) {
    closeLightbox();
    if (!photos.length) return;
    let at = Math.max(0, start);
    const many = photos.length > 1;
    const box = document.createElement('div');
    box.className = 'lightbox';
    box.setAttribute('role', 'dialog');
    box.setAttribute('aria-modal', 'true');
    box.setAttribute('aria-label', 'Photo');
    box.innerHTML = `
      <img class="lightbox-img" alt="">
      <button type="button" class="lightbox-btn lightbox-close" aria-label="Close">×</button>
      ${many ? `<button type="button" class="lightbox-btn lightbox-prev" aria-label="Previous photo">‹</button>
      <button type="button" class="lightbox-btn lightbox-next" aria-label="Next photo">›</button>
      <div class="lightbox-count"></div>` : ''}`;
    const show = (step) => {
      at = (at + step + photos.length) % photos.length;
      $('.lightbox-img', box).src = photos[at];
      if (many) $('.lightbox-count', box).textContent = (at + 1) + ' / ' + photos.length;
    };
    show(0);
    const openedAt = Date.now();
    box.addEventListener('click', (e) => {
      if (e.target.closest('.lightbox-prev')) return show(-1);
      if (e.target.closest('.lightbox-next')) return show(1);
      if (Date.now() - openedAt > 350) closeLightbox();   // a third fast click is not "close"
    });
    box.step = show;
    document.body.appendChild(box);
    document.body.classList.add('has-lightbox');
    lightbox = box;
    $('.lightbox-close', box).focus();
  }

  document.addEventListener('keydown', (e) => {
    if (!lightbox) return;
    if (e.key === 'Escape') closeLightbox();
    else if (e.key === 'ArrowLeft') lightbox.step(-1);
    else if (e.key === 'ArrowRight') lightbox.step(1);
  });

  /* Two quick clicks or taps on a photo open it. Timed by hand because phones
     do not send dblclick reliably. On a card the first click is also a link,
     so it waits a moment to see whether a second one follows. */
  const DOUBLE_MS = 320;
  let lastPhotoClick = { key: null, at: 0 };
  let cardTimer = null;

  document.addEventListener('click', (e) => {
    if (!e.target.closest || e.target.closest('.fav-btn')) return;
    /* cards lay a sheen over the picture, so look inside the whole frame */
    const frame = e.target.closest('.item-thumb, .gallery-main');
    const img = frame && $('.thumb-photo, .gallery-img', frame);
    if (!img || e.button || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
    const card = img.closest('a.item-card');
    const key = card ? card.getAttribute('href') : img.src;
    const now = Date.now();
    const isDouble = lastPhotoClick.key === key && now - lastPhotoClick.at < DOUBLE_MS;
    lastPhotoClick = isDouble ? { key: null, at: 0 } : { key, at: now };
    if (card) e.preventDefault();
    clearTimeout(cardTimer);

    if (!isDouble) {
      if (card) cardTimer = setTimeout(() => navigate(key), DOUBLE_MS);
      return;
    }
    const itemPath = (card ? key.slice(1) : currentPath()).match(/^\/item\/([^?/]+)/);
    const item = itemPath && itemOf(decodeURIComponent(itemPath[1]));
    const photos = item ? photoList(item) : [img.src];
    openLightbox(photos, photos.indexOf(img.getAttribute('src')));
  });

  window.addEventListener('hashchange', () => {
    clearTimeout(cardTimer);
    closeLightbox();
    if (closeCropper) closeCropper();
    viewPending = true;
    render();
  });
  sweepOrders(true);
  render();

  /* share one world with every browser on this server, and keep watching for
     changes made on the other laptop */
  bootWorld().then(() => {
    if (!worldOn) return;
    polling = setInterval(pollWorld, POLL_MS);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) pollWorld(); });
    window.addEventListener('focus', () => pollWorld());
  });

  /* the Google button only exists when the server has a client id, so ask */
  probeGoogle().then(() => {
    if (!db.sessionUserId) render();
  });

  // the 7-day rules must fire even if nobody navigates
  setInterval(() => { if (sweepOrders(false)) renderInBackground(); }, 60000);

  /* developer helper */
  window.__renderForTest = render;
  window.__test = {
    state: () => db,
    syncState: () => ({ worldOn, worldRev, polling: !!polling, pendingPush: !!pushTimer }),
    google: () => ({ ...googleCfg, error: googleError }),
    /* test-only: lets a suite pretend the page was reached through a tunnel,
       where the server withholds the stand-in doorway */
    setGoogle(patch) { googleCfg = { ...googleCfg, ...(patch || {}) }; render(); },
    signInWithGoogleDemo, afterGoogle, signInWithGoogleCredential,
    avatarHtml,
    sweepOrders, confirmTrade, sellerDespatch, buyerConfirmReceipt,
    orderOf, orderDeadline, orderOpen, orderForConv,
    DESPATCH_WINDOW, RECEIPT_WINDOW,
    /* the suite needs a way in that does not depend on an inbox */
    signIn(id) {
      const u = db.users.find(x => x.id === (id || 'u2'));
      if (!u) return null;
      db.sessionUserId = u.id;
      save();
      render();
      return u.id;
    },
    signOut() {
      db.sessionUserId = null;
      save();
      render();
      return db.sessionUserId;
    },
    addUser(fields) {
      const colors = ['#6F63A8', '#3F7A9B', '#C8952C', '#2E6653', '#B3341F', '#7A5230'];
      const nu = Object.assign({
        id: 'u' + Date.now(), name: 'Test Student', email: 'test@siswa.um.edu.my',
        zone: 'KK12', color: colors[db.users.length % colors.length],
        rating: 0, deals: 0, joined: new Date().toISOString().slice(0, 10), admin: false,
      }, fields || {});
      db.users.push(nu);
      save();
      render();
      return nu;
    },
    /* The site ships with no listings, so a suite that needs one has to make
       it. Returns the stored item so a test can read the id it was given. */
    addItem(fields) {
      const f = fields || {};
      const it = {
        id: 'i' + Date.now() + Math.floor(Math.random() * 1000),
        sellerId: f.sellerId || db.sessionUserId || 'u2',
        title: f.title || 'Test item',
        price: f.price != null ? f.price : 20,
        originalPrice: f.originalPrice != null ? f.originalPrice : null,
        category: f.category || 'furniture',
        zone: f.zone || 'KK12',
        condition: f.condition || 'GOOD',
        glyph: f.glyph || '🪑',
        glyphs: [f.glyph || '🪑', f.glyph || '🪑', f.glyph || '🪑'],
        bg: '#DCE4EC',
        description: f.description || 'Made by a test.',
        status: f.status || 'ACTIVE',
        createdAt: f.createdAt != null ? f.createdAt : Date.now(),
        views: f.views != null ? f.views : 0,
        isFree: (f.price != null ? f.price : 20) === 0,
      };
      if (f.photos) { it.photos = f.photos; it.photo = f.photos[0]; }
      db.items.push(it);
      save();
      render();
      return it;
    },
    addConv(fields) {
      const f = fields || {};
      const now = Date.now();
      const msgs = (f.messages || [{ from: f.buyerId || 'u2', text: f.text || 'Hello', at: now }])
        .slice().sort((a, b) => a.at - b.at);
      const c = {
        id: f.id || 'c' + Date.now(),
        itemId: f.itemId,
        buyerId: f.buyerId || 'u2',
        sellerId: f.sellerId || 'u1',
        messages: msgs,
        /* the message list is the source of truth for sorting the inbox, so
           derive it rather than trusting a caller to keep two fields in step */
        lastAt: msgs.length ? msgs[msgs.length - 1].at : now,
      };
      db.conversations.push(c);
      save();
      render();
      return c;
    },
  };
  window.__resetDemo = () => {
    localStorage.removeItem(KEY);
    db = seedDB();
    save();
    render();
    toast('Demo data reset', '↻');
  };
})();
