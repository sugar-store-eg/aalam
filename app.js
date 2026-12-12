/* عالم — النسخة الأولى
   تطبيق صفحة واحدة: خريطة، سوق بضمان، بنك، شغل، دعوات. */

const API = 'https://tyolsxitrjjbtmaguolv.supabase.co/rest/v1/rpc/';
const KEY = 'sb_publishable_TMiJ-fSauhFErc7zKwDmMw_N6FLi7nn';

const S = {
  token: localStorage.getItem('aalam_token') || null,
  me: null,
  jobs: null,
  places: [],
  players: [],
  invites: 0,
  feed: [],
  listings: [],
  orders: [],
  ledger: [],
  inv: { incoming: [], outgoing: [] },
  mapTimer: null,
  paintTimer: null,
  meTimer: null,
  seenInvite: 0,
  crimes: [],
  notices: [],
  chat: [],
  dms: [],
  chatTimer: null,
  board: { kind: 'rich', rows: [] },
  bl: null,
  event: null,
  eventRows: [],
  story: null,
  worship: null,
  wacts: [],
  kuttab: null,
  clothes: null,
  money: null,
  npcs: [],
  town: [],
  voiceList: null,
  away: null,
  home: null,
  missions: [],
  mclaim: 0,
  streak: 0,
  missAt: 0,
};

/* ---------------- helpers ---------------- */
const $ = (sel) => document.querySelector(sel);
const app = () => $('#app');
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const numberFormat = new Intl.NumberFormat('en-US', {maximumFractionDigits:2});
const fmt = (n) => numberFormat.format(Number(n || 0));
let CUR = { name: 'دولاجنيه', symbol: 'دولاجنيه', name_ar: 'دولاجنيه', per_egp: 1 };
const money = (n) => fmt(n) + ' ' + CUR.symbol;
const egp = (n) => fmt(n) + ' ج.م';
async function loadCurrency() {
  try { const c = await authed('al_currency_state', {}); if (c && c.symbol) CUR = c; } catch (e) { }
}
const clock = (d) => new Date(d).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
const dayMonth = (d) => new Date(d).toLocaleDateString('ar-EG', { day: 'numeric', month: 'short' });
const when = (d) => {
  const t = new Date(d); const diff = (Date.now() - t.getTime()) / 1000;
  if (diff < 60) return 'دلوقتي';
  if (diff < 3600) return 'قبل ' + Math.floor(diff / 60) + ' دقيقة';
  if (diff < 86400) return 'قبل ' + Math.floor(diff / 3600) + ' ساعة';
  return dayMonth(d) + ' · ' + clock(d);
};
const secsLeft = (d) => Math.max(0, Math.ceil((new Date(d).getTime() - Date.now()) / 1000));
const tierClass = (t) => (t === 'فقير' ? 't-poor' : t === 'متوسط' ? 't-mid' : t === 'ميسور' ? 't-ok' : 't-rich');
const pin = (t) => `<span class="pill ${tierClass(t)}">${esc(t)}</span>`;

function toast(msg, isErr) {
  const el = $('#toast');
  el.textContent = msg;
  el.className = 'toast' + (isErr ? ' err' : '');
  el.hidden = false;
  clearTimeout(el._t);
  el._t = setTimeout(() => { el.hidden = true; }, isErr ? 4200 : 2600);
}

function openSheet(html) {
  const sh = $('#sheet');
  sh.innerHTML = `<div class="scrim" data-close="1"></div><div class="body"><div class="grab"></div>${html}</div>`;
  sh.hidden = false;

}
function closeSheet() { const sh = $('#sheet'); sh.hidden = true; sh.innerHTML = ''; }

async function api(fn, body = {}) {
  let r;
  try { r = await fetch(API + fn, {
    method: 'POST',
    headers: { apikey: KEY, Authorization: 'Bearer ' + KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal: typeof AbortSignal.timeout === 'function' ? AbortSignal.timeout(12000) : undefined,
  }); } catch (e) {
    if (e.name === 'TimeoutError' || e.name === 'AbortError') throw new Error('الاتصال أخد وقت طويل. لو دي عملية بتغيّر حاجة، راجع النتيجة قبل ما تعيدها.');
    throw new Error('الاتصال مش مستقر. راجع النتيجة قبل ما تعيد المحاولة.');
  }
  const txt = await r.text();
  let data = null;
  try { data = txt ? JSON.parse(txt) : null; } catch (_) { }
  if (!r.ok) {
    let msg = (data && (data.message || data.error_description || data.hint)) || 'حصلت مشكلة، جرّب تاني';
    if (/الجلسة انتهت|سجّل دخول/.test(msg)) { hardLogout(); throw new Error(msg); }
    throw new Error(msg);
  }
  return data;
}
const authed = (fn, body = {}) => api(fn, { p_token: S.token, ...body });

function hardLogout() {
  localStorage.removeItem('aalam_token');
  S.token = null; S.me = null;
  stopLoops();
  location.hash = '#/welcome';
}

/* ---------------- auth ---------------- */
async function doSignup(e) {
  e.preventDefault();
  const f = e.target;
  const btn = f.querySelector('button[type=submit]');
  btn.disabled = true;
  try {
    const res = await api('al_signup', {
      p_name: f.name.value.trim(),
      p_phone: f.phone.value.trim(),
      p_pin: f.pin.value.trim(),
      p_job: f.job.value,
    });
    localStorage.setItem('aalam_token', res.token);
    localStorage.removeItem('aalam_onb');
    S.token = res.token; S.me = res.me;
    location.hash = '#/map';
    toast('أهلاً بيك في عالم، ' + res.me.name);
  } catch (err) {
    toast(err.message, true);
  } finally { btn.disabled = false; }
}

async function doLogin(e) {
  e.preventDefault();
  const f = e.target;
  const btn = f.querySelector('button[type=submit]');
  btn.disabled = true;
  try {
    const res = await api('al_login', { p_phone: f.phone.value.trim(), p_pin: f.pin.value.trim() });
    localStorage.setItem('aalam_token', res.token);
    S.token = res.token; S.me = res.me;
    location.hash = '#/map';
    toast('نورت تاني، ' + res.me.name);
  } catch (err) {
    toast(err.message, true);
  } finally { btn.disabled = false; }
}

/* ---------------- header + nav ---------------- */
function header() {
  const m = S.me;
  return `<div class="hdr">
    <div class="brand"><span class="dot"></span>عالم</div>
    <div class="spacer"></div>
    ${showBack() ? `<button type="button" class="iconbtn app-back" data-act="back" aria-label="رجوع"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14m-6-6 6 6-6 6"/></svg><span>رجوع</span></button>` : ''}
    ${m ? `<div class="chip">رصيدك <span class="amt" id="mechip">${money(m.balance)}</span></div>
    <button class="iconbtn" data-nav="#/board" aria-label="الترتيب">
      <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M8 4h8v5a4 4 0 0 1-8 0V4Z"/><path d="M8 6H5v2a3 3 0 0 0 3 3M16 6h3v2a3 3 0 0 1-3 3"/><path d="M12 13v4M9 20h6"/></svg>
    </button>
    <button class="iconbtn" data-nav="#/notices" aria-label="الإشعارات">
      <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M12 8v4l2.5 2"/></svg>
    </button>
    <button class="iconbtn" data-nav="#/invites" aria-label="الدعوات">
      <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M18 8a6 6 0 1 0-12 0c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.7 21a2 2 0 0 1-3.4 0"/></svg>
      ${S.invites ? `<span class="badge">${S.invites}</span>` : ''}
    </button>` : ''}
  </div>`;
}

const NAV = [
  ['#/map', 'الخريطة', '<path d="M9 3 3 5v16l6-2 6 2 6-2V3l-6 2-6-2Z"/><path d="M9 3v16M15 5v16"/>'],
  ['#/market', 'السوق', '<path d="M6 2 4 6v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V6l-2-4H6Z"/><path d="M4 8h16"/><path d="M9 12a3 3 0 0 0 6 0"/>'],
  ['#/bank', 'البنك', '<path d="M3 10 12 4l9 6"/><path d="M5 10v9h14v-9"/><path d="M9 19v-5h6v5"/>'],
  ['#/orders', 'طلباتي', '<path d="M8 6h13M8 12h13M8 18h13"/><circle cx="3.5" cy="6" r="1.2"/><circle cx="3.5" cy="12" r="1.2"/><circle cx="3.5" cy="18" r="1.2"/>'],
  ['#/me', 'أنا', '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 3.6-6 8-6s8 2 8 6"/>'],
];
function nav() {
  const h = location.hash || '#/map';
  return `<nav class="nav"><div class="nav-in">${NAV.map(([href, label, icon]) => {
    const on = h === href || (href === '#/map' && (h.startsWith('#/place') || h.startsWith('#/cafe')));
    return `<a href="${href}" class="${on ? 'on' : ''}"><svg viewBox="0 0 24 24">${icon}</svg>${label}</a>`;
  }).join('')}</div></nav>`;
}

/* ---------------- map art ---------------- */
/* ---------- مدينة ---------- */
const PLACE_SHORT = {
  home: 'البيت', market: 'السوق', bank: 'البنك', cafe: 'القهوة', gym: 'الجيم',
  hospital: 'المستشفى', police: 'قسم الشرطة', airport: 'المطار', bar: 'البار',
  masjid: 'الجامع', church: 'الكنيسة', temple: 'المعبد', kuttab: 'دار التحفيظ',
};
const PLACE_ACCENT = {
  home: '#e6b95f', market: '#6fd3a3', bank: '#7fb2ea', cafe: '#d9a06a',
  gym: '#a98ce0', hospital: '#ef8484', police: '#6fa8dc', airport: '#8fb6c9', bar: '#d38fc9',
  masjid: '#6fd3a3', church: '#d9b06a', temple: '#b48ce0', kuttab: '#7fb2ea',
};
const BUILD_COLORS = ['#0d151d', '#0f1820', '#0b131a', '#111a23'];

function rnd(seed) { const x = Math.sin(seed * 12.9898) * 43758.5453; return x - Math.floor(x); }

/* مبنى صغير */
function building(x, y, w, h, seed) {
  const c = BUILD_COLORS[Math.floor(rnd(seed) * BUILD_COLORS.length)];
  const lit = rnd(seed + 7) > 0.72;
  return `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${w.toFixed(1)}" height="${h.toFixed(1)}" rx="0.8" fill="${c}" stroke="#16202a" stroke-width="0.3"/>`
    + (lit ? `<rect x="${(x + w * 0.2).toFixed(1)}" y="${(y + h * 0.3).toFixed(1)}" width="${(w * 0.25).toFixed(1)}" height="${(h * 0.2).toFixed(1)}" fill="#22303c" opacity=".7"/>` : '');
}

/* بلوكات المدينة بمبانيها */
function cityBlocks() {
  const blocks = [
    [3, 3, 44, 25], [50, 3, 47, 25],
    [3, 32, 29, 23], [36, 32, 61, 23],
    [3, 59, 92, 11],
    [3, 85, 39, 16], [47, 85, 50, 16],
    [3, 107, 94, 16], [3, 129, 94, 13],
  ];
  let out = '', seed = 1;
  for (const [bx, by, bw, bh] of blocks) {
    const cols = Math.max(1, Math.round(bw / 8.4));
    const rows = Math.max(1, Math.round(bh / 8));
    const cw = bw / cols, ch = bh / rows;
    for (let i = 0; i < cols; i++) {
      for (let j = 0; j < rows; j++) {
        seed++;
        if (rnd(seed) < 0.32) continue;
        const pad = 0.9;
        const w = cw - pad * 2 - rnd(seed + 3) * 1.6;
        const h = ch - pad * 2 - rnd(seed + 5) * 1.4;
        out += building(bx + i * cw + pad, by + j * ch + pad, Math.max(2, w), Math.max(2, h), seed);
      }
    }
  }
  return out;
}

function trees() {
  let out = '';
  const spots = [[57, 92], [60, 96], [64, 91], [68, 95], [72, 92], [59, 99], [66, 99], [70, 88]];
  for (const [x, y] of spots) {
    out += `<circle cx="${x}" cy="${y}" r="2.1" fill="#0f2019" stroke="#1c3527" stroke-width=".3"/>
            <circle cx="${x - 0.6}" cy="${y - 0.7}" r="1.3" fill="#15291f"/>`;
  }
  return out;
}

/* الشارع: كاسية + خط منقط */
function roads() {
  const H = [3, 30, 57, 100, 126, 143];
  const V = [1.5, 33.5, 50, 98.5];
  let out = '<g stroke="#1a2531" stroke-width="4.4" stroke-linecap="round">';
  for (const y of H) out += `<path d="M-2 ${y}H102"/>`;
  for (const x of V) out += `<path d="M${x} -2V152"/>`;
  out += '</g><g stroke="#2c3d4d" stroke-width=".45" stroke-dasharray="2.2 2.6" opacity=".85">';
  for (const y of H) out += `<path d="M-2 ${y}H102"/>`;
  for (const x of V) out += `<path d="M${x} -2V152"/>`;
  out += '</g>';
  return out;
}

/* النهر والكوبري */
function river() {
  return `<path d="M-2 74 C 18 70, 34 79, 52 76 S 82 69, 102 73 L 102 82 C 82 78, 66 87, 48 84 S 18 79, -2 83 Z"
      fill="#0a1f2c" stroke="#123445" stroke-width=".5"/>
    <path d="M-2 77.2 C 18 73.4, 34 81.6, 52 78.6 S 82 71.8, 102 75.6" fill="none" stroke="#15435a" stroke-width=".35" opacity=".9"/>
    <rect x="45" y="71" width="11" height="14" rx="1" fill="#1b2733" stroke="#2b3b4a" stroke-width=".4"/>
    <g stroke="#33465a" stroke-width=".35"><path d="M45 73.4h11M45 82.6h11"/></g>`;
}

/* مبنى المكان */
const MAP_GLYPH = { masjid: '☪', church: '✝', temple: '☸', kuttab: '✎', hospital: '+', police: '★', bank: '▤', home: '⌂', market: '▦', cafe: '☕', gym: '≡', airport: '✈', bar: '▽', tech: '▣', clothes: '✂' };
function placeArt(p) {
  const acc = PLACE_ACCENT[p.key] || '#8fa0b3';
  const x = Number(p.x), y = Number(p.y);
  const dim = p.live ? 1 : 0.55;
  return `<g class="marker" data-place="${esc(p.key)}" opacity="${dim}">
    <circle class="hit" cx="${x}" cy="${y}" r="10"/>
    <circle cx="${x}" cy="${y - 1}" r="9.5" fill="${acc}" opacity=".07"/>
    <rect x="${x - 5.2}" y="${y - 4.8}" width="10.4" height="9" rx="2.2" fill="#0b131b" stroke="${acc}" stroke-width=".55"/>
    <path d="M${x - 5.9} ${y - 4.8} L${x} ${y - 7.9} L${x + 5.9} ${y - 4.8} Z" fill="${acc}" opacity=".28" stroke="${acc}" stroke-width=".4"/>
    <text x="${x}" y="${y + 1.4}" text-anchor="middle" font-size="4.9" fill="${acc}">${MAP_GLYPH[p.key] || p.icon}</text>
    <rect x="${x - 8.6}" y="${y + 5.4}" width="17.2" height="4.2" rx="2.1" fill="#0b1219" stroke="#233240" stroke-width=".35" opacity=".92"/>
    <text x="${x}" y="${y + 8.4}" text-anchor="middle" font-size="2.7" fill="#c6d5e4" font-weight="600" font-family="inherit">${esc(p.name)}</text>
    ${p.count ? `<g><circle cx="${x + 7.4}" cy="${y - 6.6}" r="2.6" fill="${acc}"/><text x="${x + 7.4}" y="${y - 5.6}" text-anchor="middle" font-size="2.7" font-weight="700" fill="#0b1219" font-family="inherit">${p.count}</text></g>` : ''}
  </g>`;
}

/* أفاتار اللاعب */
function avatarSVG(id, px, ring) {
  const hue = (Number(id || 1) * 53) % 360;
  const gid = 'av' + id + '_' + px;
  return `<svg width="${px}" height="${px}" viewBox="0 0 40 40" aria-hidden="true" style="display:block">
    <defs><linearGradient id="${gid}" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="hsl(${hue} 42% 34%)"/><stop offset="1" stop-color="hsl(${hue} 48% 20%)"/>
    </linearGradient></defs>
    <circle cx="20" cy="20" r="19" fill="url(#${gid})" ${ring ? `stroke="${ring}" stroke-width="2"` : ''}/>
    <circle cx="20" cy="14.6" r="6.1" fill="hsl(${hue} 55% 76%)"/>
    <path d="M7.6 34.4c1.7-6.6 6.6-9.9 12.4-9.9s10.7 3.3 12.4 9.9" fill="hsl(${hue} 55% 76%)"/>
  </svg>`;
}

function avatarGroup(id, x, y, size, ring) {
  const hue = (Number(id || 1) * 53) % 360;
  const gid = 'avg' + id;
  const k = size / 40;
  return `<g transform="translate(${(x - size / 2).toFixed(2)} ${(y - size / 2).toFixed(2)}) scale(${k.toFixed(4)})">
    <defs><linearGradient id="${gid}" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="hsl(${hue} 42% 34%)"/><stop offset="1" stop-color="hsl(${hue} 48% 20%)"/>
    </linearGradient></defs>
    <circle cx="20" cy="20" r="19" fill="url(#${gid})" ${ring ? `stroke="${ring}" stroke-width="2.6"` : ''}/>
    <circle cx="20" cy="14.6" r="6.1" fill="hsl(${hue} 55% 76%)"/>
    <path d="M7.6 34.4c1.7-6.6 6.6-9.9 12.4-9.9s10.7 3.3 12.4 9.9" fill="hsl(${hue} 55% 76%)"/>
  </g>`;
}

function placePos(key) {
  const p = S.places.find((x) => x.key === key);
  return p ? { x: Number(p.x), y: Number(p.y), p } : null;
}

function playerXY(pl) {
  const now = Date.now();
  if (pl.moving_to && pl.arrives_at) {
    const a = placePos(pl.place), b = placePos(pl.moving_to);
    if (a && b) {
      const t0 = pl.move_started ? new Date(pl.move_started).getTime() : new Date(pl.arrives_at).getTime() - 20000;
      const t1 = new Date(pl.arrives_at).getTime();
      const k = Math.min(1, Math.max(0, (now - t0) / Math.max(1, t1 - t0)));
      const curve = Math.sin(k * Math.PI) * 4;
      return { x: a.x + (b.x - a.x) * k + curve * 0.4, y: a.y + (b.y - a.y) * k - curve, moving: true, a, b, k };
    }
  }
  const a = placePos(pl.place);
  if (!a) return { x: 50, y: 120 };
  const ang = (Number(pl.id) * 137.5) * Math.PI / 180;
  const r = (S.me && pl.id === S.me.id) ? 13.4 : 12.2;
  return { x: a.x + Math.cos(ang) * r, y: a.y + Math.sin(ang) * r };
}

function npcsSVG() {
  const list = (S.npcs || []).filter((n) => n.place || n.moving_to);
  if (!list.length) return '';
  const now = Date.now();
  return list.map((n) => {
    let a = placePos(n.place);
    let b = n.moving_to ? placePos(n.moving_to) : null;
    if (!a) return '';
    let x = a.x, y = a.y, walking = false;
    if (b) {
      const t0 = n.move_started ? new Date(n.move_started).getTime() : now;
      const t1 = n.arrives_at ? new Date(n.arrives_at).getTime() : now;
      const k = t1 > t0 ? Math.max(0, Math.min(1, (now - t0) / (t1 - t0))) : 1;
      x = a.x + (b.x - a.x) * k;
      y = a.y + (b.y - a.y) * k;
      walking = true;
    } else {
      y = y + 6.4;
    }
    return `<g class="npc${walking ? ' walk' : ''}">
      <circle cx="${x}" cy="${y}" r="1.9" fill="${n.faith === 'christian' ? '#d9b06a' : n.faith === 'muslim' ? '#6fd3a3' : n.faith === 'eastern' ? '#b48ce0' : '#8fa0b3'}" opacity=".95"/>
      <circle cx="${x}" cy="${y}" r="3.4" fill="none" stroke="#0b131b" stroke-width=".5" opacity=".6"/>
      ${walking ? `<text x="${x}" y="${y - 3.4}" text-anchor="middle" font-size="2.4" fill="#c6d5e4" font-family="inherit">${esc(n.name.split(' ')[0])}</text>` : ''}
    </g>`;
  }).join('');
}

function mapSVG(opts) {
  const preview = !!(opts && opts.preview);
  const me = preview ? null : S.me;
  const moving = [];
  const byPlace = {};
  const add = (pl, isMe) => {
    if (pl.moving_to) { moving.push(Object.assign({}, pl, { isMe })); return; }
    (byPlace[pl.place] = byPlace[pl.place] || []).push(Object.assign({}, pl, { isMe }));
  };
  if (me) add(me, true);
  if (!preview) S.players.forEach((pl) => add(pl, false));

  const places = S.places.map(placeArt).join('') + (preview ? '' : npcsSVG());

  const clusters = Object.entries(byPlace).map(([key, list]) => {
    const p = placePos(key);
    if (!p) return '';
    const sorted = list.slice().sort((a, b) => (b.isMe ? 1 : 0) - (a.isMe ? 1 : 0));
    const shown = sorted.slice(0, 4);
    const extra = sorted.length - shown.length;
    const step = 7.6;
    const below = p.y + 14.4;
    const cy = (below > 70 && below < 88) ? p.y - 15 : below;
    return shown.map((pl, i) => {
      const x = p.x + (i - (shown.length - 1) / 2) * step;
      const y = cy;
      return `<g class="pl" data-player="${pl.isMe ? '' : pl.id}" style="cursor:pointer">
        ${avatarGroup(pl.id, x, y, pl.isMe ? 6.2 : 5.4, pl.isMe ? '#e8bd68' : null)}
        <text x="${x}" y="${y + (cy < p.y ? -4.4 : 4.9)}" text-anchor="middle" font-size="2.2" fill="${pl.isMe ? '#f0c469' : '#a8bacb'}" font-weight="600"
          stroke="#080b10" stroke-width=".9" paint-order="stroke" font-family="inherit">${pl.isMe ? 'أنت' : esc(pl.name || '')}</text>
      </g>`;
    }).join('') + (extra > 0 ? `<text x="${p.x + 12}" y="${p.y + 16}" font-size="2.6" fill="#8296aa" font-family="inherit">+${extra}</text>` : '');
  }).join('');

  const movers = moving.map((pl) => {
    const xy = playerXY(pl);
    const path = xy.moving ? `<path d="M${xy.a.x} ${xy.a.y} Q ${(xy.a.x + xy.b.x) / 2 + 1.6} ${(xy.a.y + xy.b.y) / 2 - 4} ${xy.b.x} ${xy.b.y}"
        fill="none" stroke="${pl.isMe ? '#e8bd68' : '#2f4356'}" stroke-width=".45" stroke-dasharray="1.4 1.8" opacity=".7"/>` : '';
    return `${path}<g class="pl" data-player="${pl.isMe ? '' : pl.id}" style="cursor:pointer">
      ${avatarGroup(pl.id, xy.x, xy.y, pl.isMe ? 6.6 : 5.8, pl.isMe ? '#e8bd68' : null)}
      <text x="${xy.x}" y="${xy.y + 5.2}" text-anchor="middle" font-size="2.4" fill="${pl.isMe ? '#f0c469' : '#a8bacb'}" font-weight="600"
        stroke="#080b10" stroke-width=".9" paint-order="stroke" font-family="inherit">${pl.isMe ? 'أنت' : esc(pl.name || '')}</text>
      <text x="${xy.x}" y="${xy.y - 4.6}" text-anchor="middle" font-size="3.2" font-family="inherit">${pl.move_mode === 'taxi' ? '🚕' : '🚶'}</text>
    </g>`;
  }).join('');

  return `<svg viewBox="0 0 100 152" ${preview ? 'preserveAspectRatio="xMidYMid slice"' : ''} role="img" aria-label="خريطة عالم">
    <defs>
      <linearGradient id="ground" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#0a1017"/><stop offset="1" stop-color="#070b10"/>
      </linearGradient>
      <radialGradient id="glow" cx="50%" cy="35%" r="70%">
        <stop offset="0" stop-color="#132030" stop-opacity=".75"/><stop offset="1" stop-color="#080b10" stop-opacity="0"/>
      </radialGradient>
    </defs>
    <rect width="100" height="152" fill="url(#ground)"/>
    <rect width="100" height="152" fill="url(#glow)"/>
    ${cityBlocks()}
    ${trees()}
    ${river()}
    ${roads()}
    ${places}
    ${clusters}
    ${movers}
  </svg>`;
}

function paintMap() {
  const box = document.getElementById('mapbox');
  if (!box) return;
  setWhileIdle(box, mapSVG());
  const me = S.me;
  if (!me) return;
  const now = document.getElementById('nowbar');
  if (now) {
    if (me.moving_to) {
      const p = placePos(me.moving_to);
      now.innerHTML = `<span>${me.move_mode === 'taxi' ? '🚕' : '🚶'}</span><div>في الطريق لـ <b>${esc(p ? p.p.name : '')}</b> · باقي ${secsLeft(me.arrives_at)} ثانية</div>`;
    } else {
      const p = placePos(me.place);
      now.innerHTML = `<span>${p ? placeIcon(p.p, 16) : ''}</span><div>انت في <b>${esc(p ? p.p.name : '')}</b></div>`;
    }
  }
  const chip = document.getElementById('mechip');
  if (chip) chip.textContent = money(me.balance);
}

/* ---------------- views ---------------- */

/* ---------------- بند العبادات ---------------- */
const WORSHIP_KEYS = ['masjid', 'church', 'temple'];
function isWorshipPlace(k) { return WORSHIP_KEYS.indexOf(k) >= 0; }

async function loadWorship() {
  try { const day = new URLSearchParams(location.search).get('day'); const r = await authed('al_worship_state', day ? { p_day: day } : {}); S.me = r.me || S.me; S.worship = r; }
  catch (e) { S.worship = null; }
}
async function loadWActs() {
  try { const r = await authed('al_worship_acts_state', {}); S.wacts = r.acts || []; }
  catch (e) { S.wacts = []; }
}
async function loadKuttab() {
  try { const r = await authed('al_kuttab_state', {}); S.kuttab = r; S.me = r.me || S.me; }
  catch (e) { S.kuttab = null; }
}
async function settleDeeds() {
  try {
    const r = await authed('al_deeds_settle', {});
    const ev = r.events || [];
    if (ev.length) {
      S.me = r.me || S.me;
      const e0 = ev[0];
      toast(e0.title + (e0.money ? ' · ' + (e0.money > 0 ? '+' : '') + money(Math.round(e0.money)) : ''));
    }
  } catch (e) { }
}

const RELIGIOSITY = {
  devout: { name: 'ملتزم', icon: 'candle', hint: 'بيحاول يداوم — ومكافأته أكبر' },
  casual: { name: 'عادي', icon: 'spark', hint: 'بين بين — يعمل لما يقدر' },
  far: { name: 'بعيد عن الحكاية', icon: 'compass', hint: 'مش مهتم — ومحدش بيجبره' },
};

function faithCardHTML() {
  const w = S.worship;
  const f = w && w.faith;
  const rel = RELIGIOSITY[(w && w.religiosity) || 'casual'] || RELIGIOSITY.casual;
  return `<div class="card" style="margin-top:12px">
    <div class="between"><div><div style="font-weight:800">${f ? faithIcon(f.key) + ' ' + esc(f.name) : ic('candle') + ' مسارك'}</div>
      <div class="tiny muted" style="margin-top:3px">${f ? esc(f.blurb) : 'اختار مسارك — كل مسار له مكانه وأوقاته وحكاياته'}</div></div>
      <button class="btn sm ghost" data-act="faith-sheet">${f ? 'تغيير' : 'اختار'}</button></div>
    <div class="divider"></div>
    <div class="between"><span class="muted small">درجة الالتزام</span><b>${ic(rel.icon)} ${esc(rel.name)}</b></div>
    <div class="tiny muted" style="margin-top:4px">${esc(rel.hint)} — ومفيش عقاب لو مبصليتش.</div>
    <div class="acts" style="margin-top:10px">
      ${Object.keys(RELIGIOSITY).map((k) => `<button class="btn sm ${((w && w.religiosity) || 'casual') === k ? 'primary' : 'ghost'}" data-act="set-rel" data-rel="${k}">${ic(RELIGIOSITY[k].icon)} ${RELIGIOSITY[k].name}</button>`).join('')}
    </div>
    ${f && w.next ? `<div class="divider"></div><div class="between"><span class="muted small">الجاي</span><b>${esc(w.next.name)} · ${esc(w.next.at)}</b></div>` : ''}
    ${w && w.streak ? `<div class="between" style="margin-top:6px"><span class="muted small">مواظبة</span><b class="gold">${w.streak} يوم ورا يوم</b></div>` : ''}
    ${f && w.total ? `<div class="between" style="margin-top:6px"><span class="muted small">حضرت قبل كده</span><b>${w.total} مرة</b></div>` : ''}
  </div>`;
}

function worshipStrip() {
  const w = S.worship;
  if (!w) return '';
  if (!w.faith) {
    return `<div class="card barentry" data-act="faith-sheet">
      <div class="between"><div><div style="font-weight:800">${ic('candle')} بند العبادات</div>
        <div class="tiny muted" style="margin-top:3px">اختار مسارك: جامع، كنيسة، معبد، أو مسار لوحدك — مفيش إجبار</div></div>
        <span class="btn sm ghost">اختار</span></div></div>`;
  }
  const nx = w.next;
  const pl = (w.places || []).find((x) => x.key === w.faith.place_key);
  const openNow = nx && nx.open;
  return `<div class="card worship${openNow ? ' open' : ''}">
    <div class="between">
      <div><div style="font-weight:800">${faithIcon(w.faith.key)} ${esc(w.faith.name)} · ${esc((RELIGIOSITY[w.religiosity] || RELIGIOSITY.casual).name)}</div>
        <div class="tiny muted" style="margin-top:3px">${nx ? (openNow ? 'دلوقتي وقت ' + esc(nx.name) : 'الجاي ' + esc(nx.name) + ' · ' + esc(nx.at) + ' · باقي ' + fmt(nx.in_min) + ' دقيقة') : ''}</div></div>
      ${pl ? `<button class="btn sm ${openNow ? 'primary' : 'ghost'}" data-act="worship-go" data-place="${esc(pl.key)}">${esc(pl.name)} · ${pl.crowd}</button>` : ''}
    </div>
    ${w.streak ? `<div class="tiny gold" style="margin-top:8px">${ic('flame')} مواظب ${w.streak} يوم ورا يوم</div>` : ''}
  </div>`;
}

function ambientPeople(key) {
  if (!isWorshipPlace(key) && key !== 'kuttab') return '';
  const w = S.worship;
  const crowd = (S.npcs || []).filter((n) => n.place === key && !n.moving_to).length;
  if (!crowd) return '';
  const seed = key.length * 7 + crowd;
  const n = Math.min(8, crowd);
  const items = [];
  for (let i = 0; i < n; i++) items.push(`<div class="mini-av" style="opacity:.5">${avatarSVG(seed + i * 13, 26)}</div>`);
  return `<div class="ambient"><div class="row">${items.join('')}</div>
    <div class="tiny muted" style="margin-top:6px">ناس المدينة في المكان دلوقتي (${crowd})</div></div>`;
}

const ICO_PATHS = {
  masjid: '<path d="M12 2.6c2.1 2.1 3.2 3.7 3.2 5.7S13.6 12 12 12 8.8 10.3 8.8 8.3 9.9 4.7 12 2.6Z"/><path d="M4 21v-6.4c0-1.5 1.1-2.6 2.6-2.6h10.8c1.5 0 2.6 1.1 2.6 2.6V21"/><path d="M4 21h16M9.5 21v-3.2a2.5 2.5 0 0 1 5 0V21"/>',
  church: '<path d="M12 2v5.5M9.5 4.8h5"/><path d="M12 7.5 6.2 11.8V21h11.6v-9.2L12 7.5Z"/><path d="M10.2 21v-3.6a1.8 1.8 0 0 1 3.6 0V21"/>',
  temple: '<circle cx="12" cy="12" r="7.2"/><path d="M12 4.8v14.4M4.8 12h14.4M7 7l10 10M17 7 7 17"/>',
  book: '<path d="M12 6.6C10.2 5.2 8 4.5 5.4 4.5v12.6c2.6 0 4.8.7 6.6 2.1 1.8-1.4 4-2.1 6.6-2.1V4.5c-2.6 0-4.8.7-6.6 2.1Z"/><path d="M12 6.6v12.6"/><path d="M8 8.6c1 0 2 .2 2.8.6M8 11.4c1 0 2 .2 2.8.6M16 8.6c-1 0-2 .2-2.8.6M16 11.4c-1 0-2 .2-2.8.6"/>',
  check: '<path d="m4.5 12.5 4.6 4.6L19.5 6.8"/>',
  flame: '<path d="M12 2.8s4.8 4.1 4.8 8.7a4.8 4.8 0 0 1-9.6 0c0-1.9 1-3.1 1-3.1s.9 1.9 1.9 1.9 1.9-1 1.9-2.9c0-1.4 0-4.6 0-4.6Z"/>',
  candle: '<path d="M12 2c1.4 1.9 1.9 2.9 1.9 3.9a1.9 1.9 0 1 1-3.8 0c0-1 .5-2 1.9-3.9Z"/><rect x="8.2" y="9.6" width="7.6" height="11.4" rx="1.6"/>',
  compass: '<circle cx="12" cy="12" r="8.6"/><path d="m15.2 8.8-2.6 5.8-5.8 2.6 2.6-5.8 5.8-2.6Z"/>',
  spark: '<path d="m12 3.4 2.5 5.4 5.9.8-4.3 4 1.1 5.8L12 16.6l-5.2 2.8 1.1-5.8-4.3-4 5.9-.8L12 3.4Z"/>',

  gift: '<rect x="3.6" y="8.6" width="16.8" height="12.4" rx="2"/><path d="M3.6 13.2h16.8M12 8.6V21"/><path d="M12 8.6C10.4 8.6 7.6 8.2 7.6 6.2a2.2 2.2 0 0 1 4.4 0c0 2-.2 2.4 0 2.4Zm0 0c1.6 0 4.4-.4 4.4-2.4a2.2 2.2 0 0 0-4.4 0c0 2 .2 2.4 0 2.4Z"/>',
  target: '<circle cx="12" cy="12" r="8.4"/><circle cx="12" cy="12" r="4.6"/><circle cx="12" cy="12" r="1.2"/>',
  flag: '<path d="M6 21V3.8"/><path d="M6 4.6h10.8l-1.8 3.6 1.8 3.6H6"/>',
  medal: '<circle cx="12" cy="15.2" r="5"/><path d="M8.4 10.6 6.4 3.4h11.2l-2 7.2"/>',
  hospital: '<rect x="3.6" y="4.6" width="16.8" height="15.4" rx="2.4"/><path d="M12 9v7M8.6 12.5h6.8"/>',
  tag: '<path d="M11.4 3.6H20v8.6l-8.6 8.6-8.4-8.4 8.4-8.8Z"/><circle cx="16.4" cy="7.6" r="1.3"/>',
  people: '<circle cx="9" cy="8.4" r="3"/><path d="M3.4 20.4c0-3 2.5-5 5.6-5s5.6 2 5.6 5"/><circle cx="17" cy="9.4" r="2.4"/><path d="M15 15.8c2.9-.4 5.6 1.4 5.6 4.6"/>',
  anger: '<path d="M4.6 6.4 9 9.4M19.4 6.4 15 9.4M8 15.6c1-1.6 2.4-2.4 4-2.4s3 .8 4 2.4"/><circle cx="12" cy="12" r="9"/>',
  chat: '<path d="M4 5.6h16v10.2H9.4L4 20V5.6Z"/><path d="M8.4 9.4h7.2M8.4 12.4h4.4"/>',
  money: '<rect x="3.2" y="7" width="17.6" height="10" rx="2"/><circle cx="12" cy="12" r="2.6"/><path d="M6.4 10v4M17.6 10v4"/>',
  briefcase: '<rect x="3.2" y="7.6" width="17.6" height="11.6" rx="2"/><path d="M9 7.6V6a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v1.6M3.2 13h17.6"/>',
  pin: '<path d="M12 21s6.4-6 6.4-10.4A6.4 6.4 0 0 0 5.6 10.6C5.6 15 12 21 12 21Z"/><circle cx="12" cy="10.4" r="2.4"/>',
  bell: '<path d="M6.4 17.4h11.2l-1.4-2.4V10a4.2 4.2 0 0 0-8.4 0v5l-1.4 2.4Z"/><path d="M10.2 20.2a2 2 0 0 0 3.6 0"/>',
  map: '<path d="M3.6 6.4 9 4l6 2.4 5.4-2.4v13.2L15 19.6 9 17.2l-5.4 2.4V6.4Z"/><path d="M9 4v13.2M15 6.4v13.2"/>',
  taxi: '<path d="M4 16.4v-4l1.8-4.4h12.4L20 12.4v4"/><path d="M4 16.4h16"/><circle cx="7.4" cy="17.6" r="1.8"/><circle cx="16.6" cy="17.6" r="1.8"/><path d="M9.6 8h4.8"/>',
  siren: '<path d="M6.6 18.4v-5a5.4 5.4 0 0 1 10.8 0v5"/><path d="M4.6 18.4h14.8"/><path d="M12 3v2.2M5.6 6.2l1.6 1.6M18.4 6.2l-1.6 1.6"/>',
  walk: '<circle cx="13" cy="4.6" r="1.8"/><path d="M11 21l2-5.4-2.2-2.6 1-4.6-3 2"/><path d="M13 15.6 16 21M12.4 8.4 15.6 12"/>',
  cart: '<circle cx="9.6" cy="19" r="1.6"/><circle cx="17.4" cy="19" r="1.6"/><path d="M3 4h2.4l2.6 10.4h10.6L21 8H6.2"/>',
  pray: '<path d="M12 3.6c1.6 1.6 2.4 2.9 2.4 4.2a2.4 2.4 0 0 1-4.8 0c0-1.3.8-2.6 2.4-4.2Z"/><path d="M6.6 20.4v-5.2c0-1.4.9-2.4 2.2-2.6l3.2-.6 3.2.6c1.3.2 2.2 1.2 2.2 2.6v5.2"/><path d="M4.4 20.4h15.2"/>',
  receipt: '<path d="M6 3.4h12v17.2l-3-1.6-3 1.6-3-1.6-3 1.6V3.4Z"/><path d="M9 8h6M9 11.6h6M9 15.2h3.4"/>',
  house: '<path d="M4 10.4 12 3.8l8 6.6V20a1 1 0 0 1-1 1h-4.6v-6.2H9.6V21H5a1 1 0 0 1-1-1v-9.6Z"/>',
  shop: '<path d="M4 8.6h16l-1.2 11.4a1 1 0 0 1-1 .9H6.2a1 1 0 0 1-1-.9L4 8.6Z"/><path d="M8.6 8.6V6.4a3.4 3.4 0 0 1 6.8 0v2.2"/>',
  bank: '<path d="M3.4 9.4 12 4l8.6 5.4"/><path d="M5.6 10.6v7.8M9.6 10.6v7.8M14.4 10.6v7.8M18.4 10.6v7.8"/><path d="M3.4 20.4h17.2"/>',
  cup: '<path d="M5 6.4h11v6.4a5.5 5.5 0 0 1-11 0V6.4Z"/><path d="M16 8.4h1.8a2.6 2.6 0 0 1 0 5.2H16"/><path d="M4 20.4h13"/>',
  gym: '<path d="M4 9.6v4.8M7 7.4v9.2M17 7.4v9.2M20 9.6v4.8M7 12h10"/>',
  shield: '<path d="M12 3.4 5.4 6v6.2c0 4 2.8 7 6.6 8.4 3.8-1.4 6.6-4.4 6.6-8.4V6L12 3.4Z"/>',
  plane: '<path d="M10.4 3.6 13 11l7 2.6v2l-7-1.4-1.2 4 2.2 1.6v1.4L12 20.4l-2 1.4v-1.4l2.2-1.6-1.2-4-7 1.4v-2L11 11.6l.4-8Z"/>',
  glass: '<path d="M5.4 4.6h13.2L12 13.4 5.4 4.6Z"/><path d="M12 13.4V19M8.6 19h6.8"/>',
  laptop: '<rect x="5" y="5.6" width="14" height="9.4" rx="1.6"/><path d="M3.4 18.4h17.2"/>',
  shirt: '<path d="M8.6 4.2 12 6.2l3.4-2 4.4 2.6-2 4.2-2-.8V20H7.6V10.2l-2 .8-2-4.2 5-2.6Z"/>',
  crown: '<path d="M4 17.4 5.4 7l4.4 4L12 5.6l2.2 5.4L18.6 7 20 17.4H4Z"/>',
};
function ic(name, size) {
  const d = ICO_PATHS[name];
  if (!d) return '';
  const s = size || 16;
  return '<svg viewBox="0 0 24 24" width="' + s + '" height="' + s + '" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" style="vertical-align:-.16em;display:inline-block">' + d + '</svg>';
}
const FAITH_ICON = { muslim: 'masjid', christian: 'church', eastern: 'temple', other: 'candle', atheist: 'compass' };
function faithIcon(key, size) { return ic(FAITH_ICON[key] || 'candle', size || 16); }
function placeIcon(p, size) {
  const m = { masjid: 'masjid', church: 'church', temple: 'temple', kuttab: 'book', home: 'house', market: 'shop', bank: 'bank', cafe: 'cup', gym: 'gym', police: 'shield', airport: 'plane', bar: 'glass', tech: 'laptop', hospital: 'hospital', clothes: 'shirt' };
  return ic(m[p.key] || 'pin', size || 20);
}

const EMOJI_ICON = {
  '🕌': 'masjid', '⛪': 'church', '🛕': 'temple', '📖': 'book', '✅': 'check', '🔥': 'flame',
  '🕯️': 'candle', '🕯': 'candle', '🧭': 'compass', '🫥': 'compass',
  '🎁': 'gift', '🎯': 'target', '🏁': 'flag', '🏅': 'medal', '🏥': 'hospital', '🏷': 'tag',
  '👥': 'people', '💢': 'anger', '💬': 'chat', '💰': 'money', '💼': 'briefcase', '📍': 'pin',
  '🔔': 'bell', '🗺': 'map', '🚕': 'taxi', '🚨': 'siren', '🚶': 'walk', '🛒': 'cart',
  '🤲': 'pray', '🥇': 'medal', '🥈': 'medal', '🥉': 'medal', '🧾': 'receipt', '🏆': 'crown',
};
const EMOJI_RE = /[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B00}-\u{2BFF}\u{FE0F}]/gu;
function swapEmojiIcons(root) {
  if (!root || !root.querySelectorAll) return;
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null);
  const nodes = [];
  while (walker.nextNode()) {
    const n = walker.currentNode;
    const par = n.parentNode;
    if (!par || (par.closest && par.closest('svg'))) continue;
    if (n.nodeValue && EMOJI_RE.test(n.nodeValue)) { EMOJI_RE.lastIndex = 0; nodes.push(n); }
    EMOJI_RE.lastIndex = 0;
  }
  nodes.forEach((n) => {
    const html = n.nodeValue.replace(EMOJI_RE, (m) => (EMOJI_ICON[m] ? ic(EMOJI_ICON[m], 16) : m));
    const span = document.createElement('span');
    span.style.display = 'inline-flex';
    span.style.alignItems = 'center';
    span.innerHTML = html;
    if (n.parentNode) n.parentNode.replaceChild(span, n);
  });
}
async function loadClothes() {
  try { const r = await authed('al_clothes_state', {}); S.clothes = r; S.me = r.me || S.me; }
  catch (e) { S.clothes = null; }
}

function npcInside(key) {
  const list = (S.npcs || []).filter((n) => n.place === key && !n.moving_to);
  const coming = (S.npcs || []).filter((n) => n.moving_to === key);
  if (!list.length && !coming.length) return '';
  return `<div class="card" style="margin-top:12px">
    <div class="between"><div><div style="font-weight:800">${ic('people')} ناس من المدينة</div>
      <div class="tiny muted" style="margin-top:3px">سكان عالم — بيدخلوا المكان وبيعملوا حاجاتهم جوه</div></div>
      <span class="pill">${list.length} جوه</span></div>
    <div class="list" style="margin-top:10px">
      ${list.map((n) => `<div class="item">
        <div class="av">${faithIcon(n.faith, 18)}</div>
        <div class="grow"><div class="t">${esc(n.name)}</div>
          <div class="s">${esc(({ muslim: 'مسلم', christian: 'مسيحي', eastern: 'ديانات شرقية', atheist: 'ملحد', other: 'ديانة تانية' })[n.faith] || '')} · ${n.religiosity === 'devout' ? 'ملتزم' : n.religiosity === 'far' ? 'بعيد' : 'عادي'}</div></div>
        <div class="end tiny ok">جوه</div>
      </div>`).join('')}
      ${coming.map((n) => `<div class="item">
        <div class="av">${faithIcon(n.faith, 18)}</div>
        <div class="grow"><div class="t">${esc(n.name)}</div><div class="s">في الطريق للمكان</div></div>
        <div class="end tiny muted">جاي</div>
      </div>`).join('')}
    </div>
  </div>`;
}

function clothesCard() {
  const c = S.clothes;
  if (!c) return '';
  const items = c.items || [];
  return `<div class="card" style="margin-top:12px">
    <div class="between"><div><div style="font-weight:800">${ic('shirt')} اللي بيتباع هنا</div>
      <div class="tiny muted" style="margin-top:3px">هدوم بتصرف عليها من ${esc(CUR.symbol)} — واللي بتشتريه بيفضل معاك</div></div>
      <span class="pill">${c.owned || 0} حاجة</span></div>
    <div class="wlist" style="margin-top:12px">
      ${items.map((i) => `<div class="wrow">
        <span>${i.owned ? ic('check') : ic('shirt')}</span>
        <b>${esc(i.name)}</b>
        <i>${money(i.price)}</i>
        ${i.owned
          ? `<span class="tiny ok">عندك</span>`
          : `<button class="btn sm ${Number(S.me.balance) >= Number(i.price) ? 'primary' : 'ghost'}" data-act="clothes-buy" data-item="${esc(i.key)}">اشتري</button>`}
      </div>`).join('')}
    </div>
  </div>`;
}

function emptyHere(key) {
  const w = S.worship;
  const nx = w && w.next;
  if (isWorshipPlace(key)) {
    return `<div class="empty"><span class="em">${ic('candle', 30)}</span>المكان هادي دلوقتي${nx ? ' — الناس بتيجي وقت ' + esc(nx.name) + ' (' + esc(nx.at) + ')' : ''}</div>`;
  }
  if (key === 'kuttab') return `<div class="empty"><span class="em">${ic('book', 30)}</span>الحلقة لسه ما بدأتش — اللي بيحضر بيلاقي مكان</div>`;
  return `<div class="empty"><span class="em">${ic('compass', 30)}</span>مفيش حد هنا دلوقتي</div>`;
}

function worshipPlaceCard(key) {
  const w = S.worship;
  if (!w) return '';
  const f = w.faith;
  const here = f && f.place_key === key;
  const nx = w.next;
  const canPray = w.can_pray && here;
  const today = w.today || [];
  const acts = S.wacts || [];
  const crowd = ((w.places || []).find((x) => x.key === key) || {}).crowd || 0;
  return `<div class="card worship" style="margin-top:12px">
    <div class="between"><div><div style="font-weight:800">${f ? faithIcon(f.key) + ' ' + esc(f.name) : 'العبادات'}${w.preview ? ' · معاينة ' + esc(w.day) : ''}</div>
      <div class="tiny muted" style="margin-top:3px">${nx ? (nx.open ? 'دلوقتي وقت ' + esc(nx.name) : 'الجاي ' + esc(nx.name) + ' · ' + esc(nx.at) + ' · باقي ' + fmt(nx.in_min) + ' دقيقة') : ''}</div></div>
      <span class="pill">${crowd} جوه دلوقتي</span></div>
    ${!f ? `<p class="small muted" style="margin:10px 0 0">اختار مسارك الأول عشان تعرف مكانك وأوقاتك — ومحدش بيجبرك على حاجة.</p>
      <button class="btn primary" style="margin-top:10px" data-act="faith-sheet">اختار مسارك</button>` : ''}
    ${f && !here ? `<p class="tiny muted" style="margin:10px 0 0">انت من مسار «${esc(f.name)}» — مكانك ${esc(f.place_name || 'أي مكان هادي')}.</p>
      ${f.place_key ? `<button class="btn ghost" style="margin-top:10px" data-act="worship-go" data-place="${esc(f.place_key)}">روح ${esc(f.place_name || '')}</button>` : ''}` : ''}
    ${f && here ? `<div class="divider"></div>
      <div class="wlist">${today.map((t) => `<div class="wrow${t.open ? ' on' : ''}">
        <span>${t.done ? ic('check') : t.open ? '🟢' : '⚪'}</span><b>${esc(t.name)}</b><i>${esc(t.at)}</i></div>`).join('')}</div>
      ${canPray ? `<button class="btn primary" style="margin-top:12px" data-act="pray">🤲 احضر ${esc(nx.name)}</button>`
        : `<button class="btn ghost" style="margin-top:12px" disabled>${nx ? 'مفيش وقت دلوقتي — الجاي ' + esc(nx.at) : 'مفيش أوقات'}</button>`}
      ${w.streak ? `<div class="tiny gold" style="margin-top:8px">${ic('flame')} مواظب ${w.streak} يوم ورا يوم · حضرت ${w.total} مرة</div>` : ''}` : ''}
    ${acts.length ? `<div class="divider"></div>
      <div class="between"><b style="font-size:14px">مواقف النهارده</b><span class="tiny muted">في المكان ده</span></div>
      ${acts.map((a) => `<div class="wact">
        <div style="font-weight:700">${esc(a.title)}</div>
        <div class="tiny muted" style="margin-top:4px">${esc(a.body)}</div>
        ${a.picked !== null && a.picked !== undefined
          ? `<div class="tiny ok" style="margin-top:8px">${ic('check')} ${esc((a.outcome && a.outcome.note) || 'خلصت')}</div>`
          : `<div class="acts">${(a.options || []).map((o, i) => `<button class="btn sm ghost" data-act="wact" data-key="${esc(a.key)}" data-idx="${i}">${esc(o)}</button>`).join('')}</div>`}
      </div>`).join('')}` : ''}
  </div>`;
}

function kuttabCard() {
  const k = S.kuttab;
  if (!k) return '';
  const rel = RELIGIOSITY[k.religiosity] || RELIGIOSITY.casual;
  return `<div class="card worship" style="margin-top:12px">
    <div class="between"><div><div style="font-weight:800">${ic('book', 18)} ${esc(k.study_name || 'حلقة علم')}</div>
      <div class="tiny muted" style="margin-top:3px">${k.faith ? faithIcon(k.faith.key) + ' ' + esc(k.faith.name) : 'اختار مسارك الأول'} · ${ic(rel.icon)} ${esc(rel.name)}</div></div>
      <span class="pill">${k.crowd} واحد جوه</span></div>
    <p class="tiny muted" style="margin:10px 0 0">حلقة كل يوم: تقعد، تسمع، وتحفظ. مش إجباري على حد، واللي يحضر بيكسب من نوع اللي عمله.</p>
    ${k.studied_today
      ? `<button class="btn ghost" style="margin-top:12px" disabled>${ic('check')} حضرت الحلقة النهارده — تعالى بكرة</button>`
      : k.faith
        ? `<button class="btn primary" style="margin-top:12px" data-act="study">${ic('book', 18)} احضر ${esc(k.study_name || 'الحلقة')} · ${money(10)} · سمعة +${(k.reward || {}).rep || 2}</button>`
        : `<button class="btn primary" style="margin-top:12px" data-act="faith-sheet">اختار مسارك الأول</button>`}
    ${k.streak ? `<div class="tiny gold" style="margin-top:8px">${ic('flame')} ${k.streak} يوم ورا يوم · حضرت ${k.total} حلقة</div>` : (k.total ? `<div class="tiny muted" style="margin-top:8px">حضرت ${k.total} حلقة قبل كده</div>` : '')}
  </div>`;
}

function sheetOffer(id) {
  const l = (S.listings || []).find((x) => String(x.id) === String(id));
  if (!l) return;
  openSheet(`<h3>${esc(l.title)}</h3>
    <div class="between" style="margin-top:6px"><span class="muted small">صاحبه</span><b>${esc(l.seller_name)}</b></div>
    <div class="between" style="margin-top:6px"><span class="muted small">السعر المطلوب</span><b class="gold">${money(l.price)}</b></div>
    <div class="divider"></div>
    <label>عرضك انت</label>
    <input id="offer-amount" inputmode="decimal" type="number" min="1" step="1" placeholder="0" style="width:100%;padding:12px;border-radius:12px;background:var(--panel3);border:1px solid var(--line);color:inherit">
    <div class="acts" style="margin-top:12px">
      <button class="btn primary" data-act="offer-send" data-id="${l.id}">ابعت العرض</button>
      <button class="btn ghost" data-close="1">بعدين</button>
    </div>
    <div id="offer-reply" class="tiny" style="margin-top:12px"></div>
    <p class="tiny muted" style="margin-top:10px">كل ساكن عنده أقل سعر بيرضى بيه وشخصية مختلفة: واحد بيفاصل كتير، واحد بيسيب بسرعة، وواحد سعره ثابت. لو زوّدت في الفصال أوي ممكن يسيبك فترة.</p>`);
}

function sheetFaith() {
  const w = S.worship;
  const list = (w && w.faiths) || [];
  openSheet(`<h3>مسارك في العبادات</h3>
    <p class="small muted">كل مسار له مكانه وأوقاته وحكاياته. مفيش مسار أحسن من التاني، ومحدش بيجبرك على حاجة — وتقدر تغيّره في أي وقت.</p>
    <div class="acts">${list.map((f) => `<button class="btn ${w && w.faith && w.faith.key === f.key ? 'primary' : 'ghost'}" data-act="set-faith" data-faith="${esc(f.key)}">${faithIcon(f.key)} ${esc(f.name)}</button>`).join('')}</div>
    <button class="btn" data-close="1">تمام</button>`);
}

function rerender() {
  const hash = location.hash || '#/map';
  const parts = hash.replace(/^#\//, '').split('/');
  if (parts[0] === 'place' && parts[1]) { app().innerHTML = viewPlace(parts[1]); bind(); paintVnote(); }
  else if (parts[0] === 'me') { app().innerHTML = viewMe(); bind(); }
  else { app().innerHTML = viewMap(); bind(); paintMap(); }
}

function viewWelcome() {
  const preview = S.places.length
    ? `<div class="hero-map">${mapSVG({ preview: true })}</div>`
    : '';
  return `${header()}
  <div class="hero">
    <div class="logo"><svg width="34" height="34" viewBox="0 0 192 192" aria-hidden="true">
      <circle cx="96" cy="96" r="52" fill="none" stroke="#e6b95f" stroke-width="9"/>
      <ellipse cx="96" cy="96" rx="24" ry="52" fill="none" stroke="#e6b95f" stroke-width="6" opacity=".6"/>
      <path d="M44 96h104" stroke="#e6b95f" stroke-width="6" opacity=".6"/>
      <path d="M52 68h88M52 124h88" stroke="#e6b95f" stroke-width="4" opacity=".35"/>
      <circle cx="140" cy="60" r="11" fill="#e6b95f"/>
    </svg></div>
    <h1>عالم</h1>
    <p>مدينة افتراضية صغيرة. كل واحد بفلوسه وشغله،<br>وكل قرار بيفرق.</p>
  </div>
  ${preview}
  <div class="grid2" style="margin-top:16px">
    <a class="btn primary" href="#/signup">افتح حساب</a>
    <a class="btn ghost" href="#/login">عندي حساب</a>
  </div>
  <div class="feat">
    <div class="f"><div class="i">🛍️</div><div class="x"><b>سوق بضمان</b>اعرض حاجتك أو اشتري من غيرك. الفلوس بتتحجز لحد ما تأكد إنك استلمت، والبايع بيدفع ٥٪ عمولة.</div></div>
    <div class="f"><div class="i">🗺️</div><div class="x"><b>ناس بتمشي على الخريطة</b>شوف مين فين، وابعتله «قابلني في المكان الفلاني».</div></div>
    <div class="f"><div class="i">🚕</div><div class="x"><b>مشي أو عربية</b>تمشي ببلاش وتاخد وقت، أو تدفع وتوصل أسرع. الفلوس بتفرق.</div></div>
    <div class="f"><div class="i">💰</div><div class="x"><b>فقير وغني</b>تبدأ برأس مال ويومية حسب شغلك، والشغل بيغيّر مستواك مع الوقت.</div></div>
  </div>
  <p class="tiny muted" style="text-align:center;margin-top:14px">فلوس عالم خيالية للعب بس — مفيش أي سحب لفلوس حقيقية.</p>`;
}

function viewSignup() {
  const jobs = S.jobs || [];
  const first = jobs[2] ? jobs[2].key : (jobs[0] ? jobs[0].key : '');
  return `${header()}
  <div class="sec-title"><h2>افتح حسابك</h2></div>
  <form id="f-signup" class="card form">
    <label>اسمك في العالم</label>
    <input name="name" required maxlength="24" placeholder="مثال: محمد" autocomplete="name">
    <label>رقم الموبايل</label>
    <input name="phone" required inputmode="tel" placeholder="01xxxxxxxxx" autocomplete="tel">
    <label>رقم سري (٤ أرقام أو أكتر)</label>
    <input name="pin" required inputmode="numeric" type="password" maxlength="12" placeholder="••••">
    <label style="margin-bottom:10px">شغلانتك (بتحدد رأس المال واليومية)</label>
    <div id="jobs">
      ${jobs.map((j) => `<button type="button" class="job ${j.key === first ? 'on' : ''}" data-job="${esc(j.key)}">
        <div class="jl"><div class="jn">${esc(j.title)}</div><div class="js">يومية ${money(j.daily_income)}</div></div>
        <div class="jp">رأس المال<b>${money(j.start_capital)}</b></div>
      </button>`).join('')}
    </div>
    <input type="hidden" name="job" value="${esc(first)}">
    <button class="btn primary" type="submit" style="margin-top:8px">ابدأ في عالم</button>
  </form>
  <p class="tiny muted" style="text-align:center;margin-top:14px">عندك حساب؟ <a href="#/login" class="gold">سجّل دخول</a></p>`;
}

function viewLogin() {
  return `${header()}
  <div class="sec-title"><h2>دخول</h2></div>
  <form id="f-login" class="card form">
    <label>رقم الموبايل</label>
    <input name="phone" required inputmode="tel" placeholder="01xxxxxxxxx" autocomplete="tel">
    <label>الرقم السري</label>
    <input name="pin" required inputmode="numeric" type="password" maxlength="12" placeholder="••••">
    <button class="btn primary" type="submit" style="margin-top:16px">ادخل</button>
  </form>
  <p class="tiny muted" style="text-align:center;margin-top:14px">لسه معندكش حساب؟ <a href="#/signup" class="gold">افتح حساب</a></p>`;
}

function peopleHTML() {
  if (!S.players.length) return `<div class="empty"><span class="em">👥</span>لسه انت لوحدك في عالم — ابعت اللينك لصحابك</div>`;
  return S.players.map((p) => {
    const ph = p.moving_to
      ? `في الطريق لـ ${(S.places.find((x) => x.key === p.moving_to) || {}).name || ''}`
      : ((S.places.find((x) => x.key === p.place) || {}).name || '');
    return `<button class="item" data-player="${p.id}">
      <div class="av">${avatarSVG(p.id, 38)}</div>
      <div class="grow"><div class="t">${esc(p.name)} ${pin(p.tier)}</div><div class="s">${esc(p.job || '')} · ${esc(ph)}</div></div>
      <div class="end tiny ${p.online ? 'green' : 'muted'}">${p.online ? 'موجود' : 'غايب'}</div>
    </button>`;
  }).join('');
}

function viewMap() {
  const me = S.me;
  if (!me) return viewWelcome();
  return `${header()}
  <div class="nowbar" id="nowbar"></div>
  <div class="ambrow"><button class="ambbtn" data-act="sound-off">صوت المكان: مقفول</button></div>
  <div id="map-event">${eventCard()}</div>
  <div id="map-home">${(S.home && (S.home.late || S.home.homeless)) ? homeCard() : ''}</div>
  <div id="map-away">${awayCard()}</div>
  <div id="map-story">${viewStoryCards()}</div>
  <div id="map-worship">${worshipStrip()}</div>
  ${VOICE_LIVE ? `<div class="card voiceentry" data-act="voice-open">
    <div class="between"><div><div style="font-weight:800">🎙️ غرف الصوت</div>
      <div class="tiny muted" style="margin-top:3px">اتكلم مع الناس بصوت متغيّر</div></div>
      <span class="btn sm ghost">ادخل</span></div>
  </div>` : ''}
  ${me.place === 'tech' ? `<div class="card barentry techcard" data-act="tech-open">
    <div class="between"><div><div style="font-weight:800">مركز التكنولوجيا</div>
      <div class="tiny muted" style="margin-top:3px">وظايف تك · مشاريع بين اللاعبين</div></div>
      <span class="btn sm ghost">ادخل</span></div>
  </div>` : ''}
  ${me.place === 'bar' ? `<div class="card barentry" data-act="bl-open">
    <div class="between"><div><div style="font-weight:800">السوق السودة</div>
      <div class="tiny muted" style="margin-top:3px">بضاعة ممنوعة · سعر أعلى · خطر أعلى</div></div>
      <span class="btn sm ghost">ادخل</span></div>
  </div>` : ''}
  <div id="map-missions">${missionsHTML()}</div>
  <div class="mapwrap"><div id="mapbox">${mapSVG()}</div>
    <div class="map-hint"><span>دوس على مكان تروحه</span><span id="pcount">${S.players.length + 1} في العالم</span></div>
  </div>
  <div class="sec-title"><h2>الناس في عالم</h2><span class="more">دوس على حد تعزمه</span></div>
  <div class="list" id="plist">${peopleHTML()}</div>
  ${nav()}`;
}

function viewMarket() {
  const me = S.me;
  const feed = S.feed || [];
  return `${header()}
  <div class="sec-title"><h2>السوق</h2><button class="btn sm ghost" data-act="sell">+ اعرض حاجة</button></div>
  ${feed.length ? `<div class="ticker">${feed.map((f) => `<div class="tk">${ic('check',13)} ${esc(f.buyer)} اشترى «${esc(f.title)}» من ${esc(f.seller)} بـ ${money(f.price)}</div>`).join('')}</div>` : ''}
  <div class="list" style="margin-top:12px">
    ${(S.listings || []).length ? S.listings.map((l) => `
      <div class="item">
        <div class="av">${avatarSVG(l.seller_id, 38)}</div>
        <div class="grow">
          <div class="t">${esc(l.title)}</div>
          <div class="s">${esc(l.seller_name)} ${pin(l.seller_tier)} · ${esc(l.seller_job || '')}</div>
          ${l.details ? `<div class="tiny muted" style="margin-top:2px">${esc(l.details)}</div>` : ''}
        </div>
        <div class="end">
          <div class="gold" style="font-weight:800">${money(l.price)}</div>
          ${l.mine
        ? `<div class="tiny muted">${l.status === 'held' ? 'محجوز' : 'معروض'}${l.status === 'active' ? ` · <button class="tiny red" data-act="cancel-listing" data-id="${l.id}">الغي</button>` : ''}</div>`
        : (l.npc
          ? `<button class="btn sm primary" data-act="offer" data-id="${l.id}" style="margin-top:5px">فاصل</button>
             <div class="tiny muted" style="margin-top:3px">ساكن · يقبل الفصال</div>`
          : `<button class="btn sm primary" data-act="buy" data-id="${l.id}" style="margin-top:5px">اشتري</button>`)}
        </div>
      </div>`).join('') : `<div class="empty"><span class="em">🛍️</span>مفيش حاجة معروضة دلوقتي — اعرض انت أول واحدة</div>`}
  </div>
  <p class="tiny muted" style="margin-top:14px">الفلوس بتتحجز منك في الضمان، ومبتوصلش للبايع غير لما تدوس «استلمت». البايع بياخد المبلغ ناقص عمولة ٥٪.</p>
  ${nav()}`;
}

function viewBank() {
  const me = S.me;
  return `${header()}
  <div class="card">
    <div class="grid2">
      <div style="text-align:center">
        <div class="small muted">كاش في إيدك</div>
        <div style="font-size:22px;font-weight:800;margin-top:4px">${fmt((S.money && S.money.cash) || me.balance)}<small class="muted" style="font-size:12px"> ${esc(CUR.symbol)}</small></div>
      </div>
      <div style="text-align:center">
        <div class="small muted">حساب البنك</div>
        <div style="font-size:22px;font-weight:800;margin-top:4px">${fmt((S.money && S.money.bank) || 0)}<small class="muted" style="font-size:12px"> ${esc(CUR.symbol)}</small></div>
      </div>
    </div>
    <div class="tiny muted" style="text-align:center;margin-top:8px">${esc(me.job_title || '')} · ${pin(me.tier)} · إجمالي ${money((S.money && S.money.total) || me.balance)}</div>
    <div class="divider"></div>
    <div class="between"><span class="muted small">سعر الصرف</span><b>1 ${esc(CUR.symbol)} = ${egp(CUR.per_egp || 1)}</b></div>
    <div class="tiny muted" style="margin-top:6px">${esc(CUR.symbol)} هي عملة عالم — بتتكسب من الشغل والبيع، ومفيش حد بيطبعها.</div>
    ${S.totals ? `<div class="divider"></div>
      <div class="between"><span class="muted small">داخل عليك</span><b class="amt-pos">+${fmt(S.totals.in)}</b></div>
      <div class="between" style="margin-top:6px"><span class="muted small">خرج منك</span><b class="amt-neg">−${fmt(S.totals.out)}</b></div>
      <div class="between" style="margin-top:6px"><span class="muted small">عدد الحركات</span><b>${fmt(S.totals.count)}</b></div>` : ''}
  </div>
  <div class="sec-title"><h2>إيداع وسحب</h2><span class="more">من إيدك للحساب والعكس</span></div>
  <form id="f-bankmove" class="card form">
    <label>المبلغ (${esc(CUR.symbol)})</label>
    <input name="amount" inputmode="decimal" type="number" min="1" step="0.01" placeholder="0" required>
    <div class="acts" style="margin-top:12px">
      <button class="btn primary" type="submit" data-dir="in">إيداع في البنك</button>
      <button class="btn ghost" type="submit" data-dir="out">سحب للكاش</button>
    </div>
    <p class="tiny muted" style="margin:10px 0 0">الفلوس اللي في البنك محفوظة، بس المشتريات والأكل والمواصلات بتتدفع كاش — اسحب الأول.</p>
  </form>
  <div class="sec-title"><h2>تحويل فلوس</h2></div>
  <form id="f-transfer" class="card form">
    <label>رقم اللي هتحوّل له</label>
    <input name="phone" required inputmode="tel" placeholder="01xxxxxxxxx">
    <div class="grid2">
      <div><label>المبلغ</label><input name="amount" required inputmode="decimal" placeholder="0" type="number" step="0.01" min="1"></div>
      <div><label>ملاحظة</label><input name="note" maxlength="60" placeholder="سلفة"></div>
    </div>
    <button class="btn primary" type="submit" style="margin-top:14px">حوّل</button>
  </form>
  <div class="sec-title"><h2>سلفة من البنك</h2><span class="more">${S.loan ? 'عندك سلفة مفتوحة' : 'حدك ' + money(S.loanLimit || 0)}</span></div>
  <div class="card">
    ${S.loan ? `<div class="between"><div><div style="font-weight:700">سلفة ${money(S.loan.principal)}</div>
        <div class="tiny muted">إجمالي ${money(S.loan.due_amount)} · القسط ${money(S.loan.instalment_amount)}</div>
        <div class="tiny muted">دفعت ${S.loan.paid_instalments || 0} من ${S.loan.instalments || 3} · الجاي ${dayMonth(S.loan.due_at)}</div></div>
        <button class="btn sm primary" data-act="repay">سدّد قسط</button></div>
      <div class="lvlbar" style="margin-top:10px"><i style="width:${Math.round(((S.loan.paid_instalments || 0) / (S.loan.instalments || 3)) * 100)}%"></i></div>`
      : `<div class="tiny muted" style="margin-bottom:8px">الحد بيزيد مع يوميتك وسمعتك. الفايدة ١٠٪، وميعاد السداد ٣ أيام — لو اتأخرت سمعتك بتقع وبتتشهر.</div>
      <form id="f-loan" class="form">
        <div class="row" style="gap:8px"><input name="amount" inputmode="decimal" type="number" min="1" placeholder="المبلغ" required style="flex:1">
        <button class="btn sm primary" type="submit" style="width:auto">خد سلفة</button></div>
      </form>`}
  </div>
  <div class="sec-title"><h2>سجل الحركات</h2><span class="more">آخر ${(S.ledger || []).length}</span></div>
  <div class="list">
    ${(S.ledger || []).length ? S.ledger.map((t) => {
      const pos = Number(t.amount) >= 0;
      const icon = t.kind === 'income' ? '💼' : t.kind === 'sell' ? '🏷️' : t.kind === 'buy' ? '🛒' : t.kind === 'taxi' ? '🚕' : t.kind === 'refund' ? '↩️' : t.kind === 'start' ? '🎁' : pos ? '⬇️' : '⬆️';
      return `<div class="item">
        <div class="av">${icon}</div>
        <div class="grow"><div class="t">${esc(t.note || t.kind)}</div>
          <div class="s">${t.other_name ? esc(t.other_name) + ' · ' : ''}${when(t.created_at)} · ${clock(t.created_at)}</div></div>
        <div class="end ${pos ? 'amt-pos' : 'amt-neg'}">${pos ? '+' : '−'}${fmt(Math.abs(t.amount))}</div>
      </div>
  ${nav()}`;
    }).join('') : `<div class="empty"><span class="em">🧾</span>مفيش حركات لسه</div>`}
  </div>
  <div class="sec-title"><h2>حركة المدينة</h2><span class="more">سكان عالم بيعملوا إيه</span></div>
  <div class="list">
    ${(S.town || []).length ? S.town.filter((t) => !t.mine).slice(0, 14).map((t) => {
      const pos = Number(t.amount) >= 0;
      return `<div class="item">
        <div class="av">${t.kind === 'income' ? ic('briefcase', 16) : t.kind === 'food' ? ic('cup', 16) : t.kind === 'buy' ? ic('cart', 16) : t.kind === 'clothes' ? ic('shirt', 16) : ic('money', 16)}</div>
        <div class="grow"><div class="t">${esc(t.who)} · ${esc(t.note || '')}</div>
          <div class="s">${when(t.at)} · ${clock(t.at)}</div></div>
        <div class="end ${pos ? 'amt-pos' : 'amt-neg'}">${pos ? '+' : '−'}${fmt(Math.abs(t.amount))}</div>
      </div>`;
    }).join('') : `<div class="empty"><span class="em">${ic('people', 30)}</span>لسه مفيش حركة من السكان</div>`}
  </div>`;
}

function viewOrders() {
  return `${header()}
  <div class="sec-title"><h2>طلباتي</h2><span class="more">ضمان وبيع وشرا</span></div>
  <div class="list">
    ${(S.orders || []).length ? S.orders.map((o) => {
      const st = o.status === 'escrow' ? (o.side === 'buyer' ? 'فلوسك محجوزة — استلمت؟' : 'مستني المشتري يأكد') :
        o.status === 'released' ? 'خلصت' : 'اتلغت ورجعت الفلوس';
      return `<div class="card" style="padding:13px 14px">
        <div class="between">
          <div><div style="font-weight:700">${esc(o.title)}</div>
          <div class="tiny muted">${o.side === 'buyer' ? 'من' : 'لـ'} ${esc(o.other_name)} · ${when(o.created_at)}</div></div>
          <div class="gold" style="font-weight:800">${money(o.price)}</div>
        </div>
        <div class="tiny ${o.status === 'released' ? 'green' : o.status === 'refunded' ? 'red' : 'blue'}" style="margin-top:8px">${st}${o.status === 'released' && o.side === 'seller' ? ` · قبضت ${money(Number(o.price) - Number(o.fee))} بعد العمولة` : ''}</div>
        ${o.status === 'released' && o.side === 'buyer' && !o.rated ? `<div style="margin-top:10px">
          <div class="tiny muted">قيّم ${esc(o.other_name)} (سمعته ${o.other_rep})</div>
          <div class="row" style="margin-top:6px;gap:6px">
            ${[1, 2, 3, 4, 5].map((n) => `<button class="btn sm ghost" data-act="rate" data-id="${o.id}" data-stars="${n}" style="padding:7px 10px">${n}★</button>`).join('')}
          </div></div>` : ''}
        ${o.status === 'escrow' ? `<div class="grid2" style="margin-top:10px">
          ${o.side === 'buyer'
          ? `<button class="btn sm green" data-act="confirm" data-id="${o.id}">استلمت — حرّر الفلوس</button>`
          : `<button class="btn sm ghost" data-act="nudge" data-id="${o.id}">فاتح الطلب</button>`}
          <button class="btn sm red" data-act="cancel-order" data-id="${o.id}">إلغاء</button>
        </div>` : ''}
      </div>
  ${nav()}`;
    }).join('') : `<div class="empty"><span class="em">📦</span>مفيش طلبات — اشتري حاجة من السوق</div>`}
  </div>`;
}

function hourLabel(h) {
  const x = Number(h) || 0;
  if (x === 0) return '12 بالليل';
  if (x < 12) return x + ' الصبح';
  if (x === 12) return '12 الضهر';
  if (x < 17) return (x - 12) + ' بعد الضهر';
  if (x < 20) return (x - 12) + ' بالعصر';
  return (x - 12) + ' بالليل';
}

function viewMe() {
  const me = S.me;
  const ready = me.can_work;
  const left = me.work_ready_at ? secsLeft(me.work_ready_at) : 0;
  return `${header()}
  <div class="card">
    <div class="row">
      <div class="av" style="width:54px;height:54px;border-radius:50%;overflow:hidden;background:none">${avatarSVG(me.id, 54, '#e6b95f')}</div>
      <div class="grow"><div style="font-weight:800;font-size:17px">${esc(me.name)}</div>
        <div class="tiny muted">${esc(me.job_title || '')} · ${esc(me.phone)}</div></div>
      ${pin(me.tier)}
    </div>
    <div class="divider"></div>
    <div class="between"><span class="muted small">رصيدك</span><b class="gold">${money(me.balance)}</b></div>
    <div class="between" style="margin-top:6px"><span class="muted small">حالتك</span><b>${esc(me.tier)}</b></div>
    ${(() => {
      const lv = me.level || { level: 1, title: 'لسه بيبدأ', xp: 0, next_xp: 60, next_title: '', progress: 0, certs: [] };
      const certs = (lv.certs || []);
      return `<div class="divider"></div>
      <div class="between"><span class="muted small">المستوى</span><b class="gold">${lv.level} · ${esc(lv.title)}</b></div>
      <div class="lvlbar"><i style="width:${Math.max(2, lv.progress)}%"></i></div>
      <div class="tiny muted" style="margin-top:6px">${fmt(lv.xp)} نقطة خبرة${lv.next_xp > lv.xp ? ' · باقي ' + fmt(lv.next_xp - lv.xp) + ' على «' + esc(lv.next_title) + '»' : ' · وصلت الآخر'}</div>
      ${certs.length ? `<div class="certs">${certs.map((c) => `<span class="cert">🏅 ${esc(c.cert)}</span>`).join('')}</div>` : ''}`;
    })()}
  </div>

  ${homeCard()}

  ${faithCardHTML()}

  <div class="sec-title"><h2>الشغل</h2><span class="more">شغلك من ${hourLabel(me.shift_start)} لـ ${hourLabel(me.shift_end)}</span></div>
  <div class="card">
    <div class="between"><div><div style="font-weight:700">${esc(me.job_title || '')}</div>
      <div class="tiny muted">${me.on_shift ? 'في ميعاد الشغل — كل مرة ربع يوميتك (' + money(me.daily_income / 4) + ')' : 'بره ميعاد الشغل — شغلك من ' + hourLabel(me.shift_start) + ' لـ ' + hourLabel(me.shift_end)}</div>
      ${me.missed_days ? `<div class="tiny red">فاتك ${me.missed_days} يوم شغل — اليومية اتخصمت</div>` : ''}</div>
      <button class="btn sm ${ready && me.on_shift ? 'primary' : 'ghost'}" data-act="work" ${ready && me.on_shift ? '' : 'disabled'} id="workbtn">
        ${!me.on_shift ? 'مش في ميعادك' : ready ? 'اشتغل' : 'استنى ' + left + 'ث'}
      </button></div>
  </div>
  <div class="card" style="margin-top:12px">
    <div class="between"><span class="muted small">سمعتك في عالم</span><b class="${me.rep >= 70 ? 'green' : me.rep >= 40 ? 'gold' : 'red'}">${me.rep}/100</b></div>
    <div style="height:7px;border-radius:4px;background:var(--panel3);margin-top:8px;overflow:hidden">
      <div style="height:100%;width:${me.rep}%;background:${me.rep >= 70 ? 'var(--green)' : me.rep >= 40 ? 'var(--gold)' : 'var(--red)'}"></div>
    </div>
    <div class="tiny muted" style="margin-top:6px">السمعة بتزيد من تقييم المشترين، وبتقل لو غبت عن شغلك أو أخّرت سلفة.</div>
  </div>

  <div class="sec-title"><h2>حاجاتك</h2></div>
  <div class="list">
    <a class="item" href="#/board"><div class="av">🏆</div><div class="grow"><div class="t">الترتيب</div><div class="s">الأغنى والأشهر والأقوى</div></div><div class="end muted">›</div></a>
    <a class="item" href="#/dms"><div class="av">💬</div><div class="grow"><div class="t">الرسايل</div><div class="s">كلام بينك وبين الناس</div></div><div class="end muted">›</div></a>
    <a class="item" href="#/notices"><div class="av">🔔</div><div class="grow"><div class="t">الإشعارات</div><div class="s">اللي حصل معاك</div></div><div class="end muted">›</div></a>
    <a class="item" href="#/invites"><div class="av">✉️</div><div class="grow"><div class="t">الدعوات</div><div class="s">${S.invites ? S.invites + ' دعوة مستنية ردك' : 'مفيش دعوات جديدة'}</div></div><div class="end muted">›</div></a>
    <a class="item" href="#/orders"><div class="av">📦</div><div class="grow"><div class="t">طلباتي</div><div class="s">ضمان وشرا وبيع</div></div><div class="end muted">›</div></a>
    <a class="item" href="#/bank"><div class="av">🧾</div><div class="grow"><div class="t">سجل الحركات</div><div class="s">مين دفع لمين وإمتى</div></div><div class="end muted">›</div></a>
  </div>
  <button class="btn ghost" style="margin-top:18px" data-act="logout">تسجيل خروج</button>
  <p class="tiny muted" style="text-align:center;margin-top:14px">فلوس عالم خيالية للعب بس.</p>
  ${nav()}`;
}

function viewInvites() {
  const inc = S.inv.incoming || [], out = S.inv.outgoing || [];
  return `${header()}
  <div class="sec-title"><h2>الدعوات</h2><span class="more">قابلني في…</span></div>
  ${inc.length ? inc.map((i) => `
    <div class="card" style="padding:14px">
      <div class="between">
        <div><div style="font-weight:700">${esc(i.from_name)} عزمك</div>
        <div class="tiny muted">${esc(i.from_job || '')} · ${when(i.created_at)}</div></div>
        <div style="font-size:22px">${i.place_icon || '📍'}</div>
      </div>
      <div style="margin-top:8px">قابلني في <b class="gold">${esc(i.place_name)}</b></div>
      ${i.note ? `<div class="tiny muted" style="margin-top:3px">«${esc(i.note)}»</div>` : ''}
      <div class="grid2" style="margin-top:11px">
        <button class="btn sm green" data-act="inv-accept" data-id="${i.id}" data-place="${esc(i.place_key)}">موافق</button>
        <button class="btn sm red" data-act="inv-decline" data-id="${i.id}">مش فاضي</button>
      </div>
    </div>`).join('') : `<div class="empty"><span class="em">✉️</span>مفيش دعوات جديدة</div>`}
  ${out.length ? `<div class="sec-title"><h2>دعوات بعتها</h2></div><div class="list">
    ${out.map((i) => `<div class="item"><div class="av">${i.place_icon || '📍'}</div>
      <div class="grow"><div class="t">${esc(i.to_name)}</div><div class="s">${esc(i.place_name)} · ${when(i.created_at)}</div></div>
      <div class="end tiny ${i.status === 'accepted' ? 'green' : i.status === 'pending' ? 'muted' : 'red'}">${i.status === 'accepted' ? 'وافق' : i.status === 'pending' ? 'مستنية' : 'رفض'}</div></div>`).join('')}
  </div>` : ''}
  ${nav()}`;
}


/* ---------------- السوق السودة ---------------- */
async function loadBL() {
  const r = await authed('al_bl_market', {});
  S.me = r.me;
  S.bl = r;
}

function viewBL() {
  const d = S.bl || {};
  const items = d.items || [];
  const me = S.me || {};
  const heat = Number(me.heat || 0);
  const heatColor = heat >= 70 ? 'red' : heat >= 40 ? 'gold' : 'green';
  return `${header()}
  <div class="sec-title"><h2>السوق السودة</h2><span class="more">البار · بالليل</span></div>

  <div class="card">
    <div class="between"><span class="muted small">الحرارة عليك</span><b class="${heatColor}">${heat}/100</b></div>
    <div style="height:7px;border-radius:4px;background:var(--panel3);margin-top:8px;overflow:hidden">
      <div style="height:100%;width:${heat}%;background:${heat >= 70 ? 'var(--red)' : heat >= 40 ? 'var(--gold)' : 'var(--green)'}"></div>
    </div>
    <div class="tiny muted" style="margin-top:8px">كل صفقة بتزوّد الحرارة. الحرارة العالية معناها سعر أعلى، وفرصة أكبر إن حد يبلّغ عنك ويبقى فيه تحقيق ومداهمة — وغرامة وحبس ومصادرة.</div>
  </div>

  ${!d.here ? `<div class="card" style="margin-top:12px">
    <div style="font-weight:700">المكان ده في البار</div>
    <div class="tiny muted" style="margin-top:6px">لازم تروح البار الأول. من الخريطة دوس على «البار».</div>
  </div>` : ''}

  <div class="sec-title"><h2>البضاعة</h2><span class="more">دوس تشتري أو تبيع</span></div>
  <div class="list">
    ${items.map((i) => `<div class="item blrow">
      <div class="grow">
        <div class="t">${esc(i.name)} <span class="tiny muted">· ${esc(i.unit)}</span></div>
        <div class="tiny muted" style="margin-top:3px">خطر ${'●'.repeat(i.risk)}${'○'.repeat(Math.max(0, 5 - i.risk))} · معاك ${i.mine}</div>
        <div class="tiny" style="margin-top:4px"><span class="gold">شريان ${money(i.buy)}</span> <span class="muted">· بيتباع ${money(i.sell)}</span></div>
      </div>
      <div class="blacts">
        <button class="btn sm primary" data-act="bl-buy" data-key="${esc(i.key)}" ${d.here ? '' : 'disabled'}>اشتري</button>
        <button class="btn sm ghost" data-act="bl-sell" data-key="${esc(i.key)}" ${i.mine > 0 && d.here ? '' : 'disabled'}>بيع</button>
      </div>
    </div>`).join('')}
  </div>

  <div class="card" style="margin-top:14px">
    <div style="font-weight:700">لو حد بلّغ عنك</div>
    <div class="tiny muted" style="margin-top:6px">بيبقى فيه تحقيق، وبعده مداهمة. المداهمة بتاخد من فلوسك غرامة، وممكن تتسجن وتتبهدل سمعتك. تقدر تبلّغ عن حد من صفحته في «الناس في عالم».</div>
  </div>
  ${nav()}`;
}

function viewBoard() {
  const kinds = [['rich', 'الأغنى'], ['fame', 'الأشهر'], ['power', 'الأقوى']];
  const fmtVal = (v) => (S.board.kind === 'rich' ? money(v) : Math.round(v));
  const medal = (r) => (r === 1 ? '🥇' : r === 2 ? '🥈' : r === 3 ? '🥉' : r);
  return `${header()}
  <div class="sec-title"><h2>الترتيب</h2><span class="more">أحسن ١٠ في عالم</span></div>
  <div class="segs">
    ${kinds.map(([k, label]) => `<button class="seg${S.board.kind === k ? ' on' : ''}" data-act="board" data-kind="${k}">${label}</button>`).join('')}
  </div>
  <div class="list" style="margin-top:12px">
    ${S.board.rows.length ? S.board.rows.map((r) => `<div class="item${r.mine ? ' me' : ''}">
      <div class="rank">${medal(r.rank)}</div>
      <div class="av" style="width:34px;height:34px;border-radius:50%;overflow:hidden;background:none">${avatarSVG(r.id, 34, r.mine ? '#e6b95f' : '')}</div>
      <div class="grow"><div class="t">${esc(r.name)}${r.mine ? ' (انت)' : ''}</div><div class="s">${esc(r.job || '')} · ${esc(r.tier)}</div></div>
      <div class="end gold" style="font-weight:800">${fmtVal(r.value)}</div>
    </div>`).join('') : `<div class="empty"><span class="em">🏆</span>مفيش لاعيبة لسه</div>`}
  </div>
  ${nav()}`;
}

function viewDMs() {
  return `${header()}
  <div class="sec-title"><h2>الرسايل</h2><span class="more">${S.dmUnread ? S.dmUnread + ' جديدة' : 'كلام بينك وبين الناس'}</span></div>
  <div class="list">
    ${S.dms.length ? S.dms.map((t) => `<button class="item" data-act="dm" data-player="${t.id}">
      <div class="av" style="width:38px;height:38px;border-radius:50%;overflow:hidden;background:none">${avatarSVG(t.id, 38)}</div>
      <div class="grow"><div class="t">${esc(t.name)}</div><div class="s">${esc(t.last || '')}</div></div>
      <div class="end">${t.unread ? `<span class="badge">${t.unread}</span>` : `<span class="tiny muted">${when(t.last_at)}</span>`}</div>
    </button>`).join('') : `<div class="empty"><span class="em">💬</span>مفيش رسايل لسه — دوس على أي حد في الخريطة وابعتله</div>`}
  </div>
  ${nav()}`;
}

function viewNotices() {
  const icon = (k) => (k === 'crime' ? '🚨' : k === 'money' ? '💰' : k === 'job' ? '💼' : '🔔');
  return `${header()}
  <div class="sec-title"><h2>الإشعارات</h2><span class="more">آخر اللي حصل معاك</span></div>
  <div class="list">
    ${S.notices.length ? S.notices.map((n) => `<div class="item">
      <div class="av">${icon(n.kind)}</div>
      <div class="grow"><div class="t" style="white-space:normal">${esc(n.text)}</div><div class="s">${when(n.created_at)}</div></div>
    </div>`).join('') : `<div class="empty"><span class="em">🔔</span>مفيش إشعارات لسه</div>`}
  </div>
  ${nav()}`;
}

function viewPlace(key) {
  const p = S.places.find((x) => x.key === key);
  if (!p) return viewMap();
  const me = S.me || {};
  const accent = PLACE_ACCENT[key] || '#2a3a4b';
  const here = S.players.filter((x) => x.place === key && !x.moving_to);
  const iAmHere = me.place === key && !me.moving_to;
  const others = S.places.filter((x) => x.key !== key);
  const a = placePos(me.place);
  const travel = others.map((x) => {
    const b = placePos(x.key);
    const dist = a && b ? Math.hypot(a.x - b.x, a.y - b.y) : 40;
    return { x, walkS: Math.max(6, Math.round(6 + dist * 0.35)), fare: Math.max(10, Math.round(8 + dist * 0.6)) };
  });
  return `${header()}
  <div class="card" style="border-color:${accent}33">
    <div class="row">
      <div class="place-badge" style="border-color:${accent};width:52px;height:52px;font-size:24px">${placeIcon(p, 26)}</div>
      <div class="grow"><div style="font-weight:800;font-size:19px">${esc(p.name)}</div>
        <div class="tiny muted">${esc(p.blurb || '')}</div></div>
      ${iAmHere ? `<span class="pill t-ok">انت هنا</span>` : ''}
    </div>
    ${!p.live ? `<div class="divider"></div><div class="between"><span class="small">المكان ده لسه مش شغال</span><span class="pill">قريبًا</span></div>` : ''}
  </div>

  ${key === 'cafe' ? `<div class="card" style="margin-top:12px">
    <div class="between"><span class="muted small">جوعك</span><b>${Math.round(me.hunger || 0)}٪</b></div>
    <div style="height:8px;border-radius:5px;background:var(--panel3);margin-top:8px;overflow:hidden">
      <div style="height:100%;width:${Math.min(100, Math.round(me.hunger || 0))}%;background:linear-gradient(90deg,#d9a06a,#e8bd68)"></div>
    </div>
    <p class="tiny muted" style="margin:10px 0 0">لما الجوع يخلص، صحتك بتضعف ومبتقدرش تشتغل كويس.</p>
    <button class="btn primary" style="margin-top:12px" data-act="eat">☕ اقعد وكل · ${money(30)}</button>
  </div>` : ''}
  ${key === 'hospital' ? `<div class="card" style="margin-top:12px">
    <div class="between"><span class="muted small">صحتك</span><b>${Math.round(me.health || 0)}/100</b></div>
    <div style="height:8px;border-radius:5px;background:var(--panel3);margin-top:8px;overflow:hidden">
      <div style="height:100%;width:${Math.min(100, Math.round(me.health || 0))}%;background:linear-gradient(90deg,#ef8484,#e8bd68)"></div>
    </div>
    ${(me.health || 0) >= 100
      ? '<button class="btn ghost" style="margin-top:12px" disabled>صحتك كاملة — مش محتاج دكتور</button>'
      : `<button class="btn primary" style="margin-top:12px" data-act="treat">🏥 اتعالج · ${money(Math.round((100 - (me.health || 0)) * 4 + 50))}</button>`}
  </div>` : ''}
  ${key === 'police' ? `<div class="sec-title"><h2>بلاغات آخر نص ساعة</h2><span class="more">${me.job === 'police' ? 'شغلك: اقبض على الحرامي' : ''}</span></div>
  <div class="list">
    ${S.crimes.length ? S.crimes.map((c) => `<div class="item">
      <div class="av">${c.arrested ? '🔒' : c.success ? '🚨' : '💢'}</div>
      <div class="grow"><div class="t">${esc(c.thief_name)} ${c.success ? 'سرق ' + esc(c.victim_name || '') : 'حاول يسرق ' + esc(c.victim_name || '')}</div>
        <div class="s">${c.success ? money(c.amount) + ' · ' : ''}${when(c.created_at)}${c.arrested ? ' · اتقبض عليه' : ''}</div></div>
      ${me.job === 'police' && !c.arrested ? `<button class="btn sm red" data-act="arrest" data-id="${c.id}">اقبض عليه</button>` : ''}
    </div>`).join('') : `<div class="empty"><span class="em">🛡️</span>مفيش بلاغات — البلد هادية</div>`}
  </div>` : ''}

  ${npcInside(key)}
  ${isWorshipPlace(key) ? worshipPlaceCard(key) : ''}
  ${key === 'kuttab' ? kuttabCard() : ''}
  ${key === 'clothes' ? clothesCard() : ''}
  ${ambientPeople(key)}

  <div class="sec-title"><h2>الناس هنا</h2><span class="more">${here.length ? here.length + ' واحد' : ''}</span></div>
  <div class="list">
    ${here.length ? here.map((x) => `<div class="item" data-player="${x.id}">
      <div class="av" style="width:38px;height:38px;border-radius:50%;overflow:hidden;background:none">${avatarSVG(x.id, 38, x.id === me.id ? '#e6b95f' : '')}</div>
      <div class="grow"><div class="t">${esc(x.name)} ${pin(x.tier)}</div><div class="s">${esc(x.job || '')}</div></div>
      <div class="end muted">›</div></div>`).join('') : emptyHere(key)}
  </div>

  <div class="sec-title"><h2>كلام المكان</h2><span class="more">اللي هنا بس يسمع</span></div>
  <div class="card">
    <div id="chatbox" class="chatbox">${chatHTML()}</div>
    <div id="vnote-bar" class="vnotebar"></div>
    <form id="f-chat" class="chatform">
      <input name="body" placeholder="اتكلم مع اللي في المكان…" maxlength="240" autocomplete="off">
      <button class="btn sm primary" type="submit">ابعت</button>
    </form>
  </div>

  <div class="sec-title"><h2>روح فين؟</h2><span class="more">امشي ببلاش أو اطلب عربية</span></div>
  <div class="list">
    ${travel.map(({ x, walkS, fare }) => `<button class="item" data-act="place-sheet" data-place="${esc(x.key)}">
      <div class="av">${placeIcon(x, 20)}</div>
      <div class="grow"><div class="t">${esc(x.name)}</div><div class="s">🚶 ${walkS} ثانية · 🚕 ${money(fare)}</div></div>
      <div class="end muted">›</div></button>`).join('')}
  </div>
  ${nav()}`;
}

/* ---------------- sheets ---------------- */
function sheetPlace(key) {
  const p = S.places.find((x) => x.key === key);
  if (!p) return;
  const me = S.me;
  const here = me.place === key && !me.moving_to;
  const who = S.players.filter((x) => x.place === key && !x.moving_to);
  const a = placePos(me.place), b = placePos(key);
  const dist = a && b ? Math.hypot(a.x - b.x, a.y - b.y) : 40;
  const walkS = Math.max(6, Math.round(6 + dist * 0.35));
  const taxiS = Math.max(3, Math.round(2 + dist * 0.09));
  const fare = Math.max(10, Math.round(8 + dist * 0.6));
  openSheet(`
    <div class="row" style="margin-bottom:10px">
      <div class="place-badge" style="border-color:${PLACE_ACCENT[key] || '#2a3a4b'}">${placeIcon(p, 20)}</div>
      <div class="grow"><h3>${esc(p.name)}</h3><div class="tiny muted">${esc(p.blurb || '')}</div>
        ${who.length ? `<div class="row" style="margin-top:8px">${who.slice(0, 6).map((w) => `<div class="mini-av">${avatarSVG(w.id, 26)}</div>`).join('')}
          <span class="tiny muted" style="margin-inline-start:6px">${who.length} هنا</span></div>` : `<div class="tiny muted" style="margin-top:6px">مفيش حد هنا دلوقتي</div>`}</div>
    </div>
    ${here ? `<div class="acts">
        ${p.live ? `<button class="btn primary" data-act="enter" data-place="${esc(key)}">ادخل ${esc(p.name)}</button>` : `<button class="btn ghost" disabled>لسه مش شغال — قريبًا</button>`}
        <button class="btn ghost" data-close="1">تمام</button></div>`
      : me.moving_to ? `<div class="tiny muted">انت في الطريق بالفعل لـ ${esc((placePos(me.moving_to) || { p: {} }).p.name || '')} — استنى توصل.</div>`
        : `<div class="acts">
        <button class="btn ghost" data-act="travel" data-place="${esc(key)}" data-mode="walk">🚶 امشي · ${walkS} ثانية · ببلاش</button>
        <button class="btn primary" data-act="travel" data-place="${esc(key)}" data-mode="taxi">🚕 عربية · ${taxiS} ثواني · ${money(fare)}</button>
      </div>`}
  `);
}

function sheetPlayer(id) {
  const p = S.players.find((x) => String(x.id) === String(id));
  if (!p) return;
  const place = p.moving_to ? (placePos(p.moving_to) || { p: {} }).p.name : (placePos(p.place) || { p: {} }).p.name;
  const live = S.places.filter((x) => x.live);
  openSheet(`
    <div class="row" style="margin-bottom:10px">
      <div class="av" style="width:46px;height:46px;border-radius:50%;overflow:hidden;background:none">${avatarSVG(p.id, 46)}</div>
      <div class="grow"><h3>${esc(p.name)}</h3><div class="tiny muted">${esc(p.job || '')} · ${esc(place || '')}</div></div>
      ${pin(p.tier)}
    </div>
    <div class="small muted">تحب تعزمه تقابلك فين؟</div>
    <div class="acts">
      ${live.map((x) => `<button class="btn ghost" data-act="invite" data-player="${p.id}" data-place="${esc(x.key)}">${placeIcon(x, 16)} قابلني في ${esc(PLACE_SHORT[x.key] || x.name)}</button>`).join('')}
      ${S.me && S.me.id !== p.id ? `<button class="btn ghost" data-act="dm" data-player="${p.id}">💬 ابعتله رسالة</button>` : ''}
      ${S.me && S.me.place === p.place && !p.moving_to && S.me.id !== p.id && S.me.health >= 40
        ? `<button class="btn red" data-act="rob" data-player="${p.id}">😈 حاول تسرقه</button>` : ''}
      <button class="btn" data-close="1">إلغاء</button>
    </div>`);
}

function sheetSell() {
  openSheet(`
    <h3>اعرض حاجة للبيع</h3>
    <div class="tiny muted" style="margin-bottom:6px">هتظهر لكل الناس في السوق. لما حد يشتري، فلوسه بتتحجز وبعدين توصلك ناقص عمولة ٥٪.</div>
    <form id="f-sell" class="form">
      <label>اسم الحاجة</label>
      <input name="title" required maxlength="40" placeholder="مثال: موبايل مستعمل">
      <label>تفاصيل (اختياري)</label>
      <textarea name="details" rows="2" maxlength="140" placeholder="حالة، لون، أي حاجة تفيد"></textarea>
      <label>السعر (${esc(CUR.symbol)})</label>
      <input name="price" required inputmode="decimal" type="number" step="1" min="1" placeholder="0">
      <button class="btn primary" type="submit" style="margin-top:14px">انشر في السوق</button>
    </form>`);
}

function sheetBuy(id) {
  const l = (S.listings || []).find((x) => String(x.id) === String(id));
  if (!l) return;
  const fee = Math.round(Number(l.price) * 0.05 * 100) / 100;
  openSheet(`
    <h3>تشتري «${esc(l.title)}»؟</h3>
    <div class="tiny muted">من ${esc(l.seller_name)} · ${esc(l.seller_job || '')}</div>
    <div class="card" style="margin-top:12px;background:var(--panel2)">
      <div class="between"><span class="muted small">السعر</span><b class="gold">${money(l.price)}</b></div>
      <div class="between" style="margin-top:6px"><span class="muted small">رصيدك</span><b>${money(S.me.balance)}</b></div>
      <div class="between" style="margin-top:6px"><span class="muted small">عمولة البايع (مش عليك)</span><b>${money(fee)}</b></div>
    </div>
    <p class="tiny muted" style="margin-top:10px">فلوسك بتتحجز في الضمان لحد ما تدوس «استلمت» في طلباتي. لو حصلت مشكلة، تقدر تلغي وترجع فلوسك.</p>
    <div class="acts">
      <button class="btn primary" data-act="buy-confirm" data-id="${l.id}">ادفع من الضمان</button>
      <button class="btn" data-close="1">إلغاء</button>
    </div>`);
}

/* ---------------- actions ---------------- */
async function sendOffer(id, amt) {
  if (!amt || amt <= 0) { toast('اكتب عرضك', true); return; }
  const out = document.getElementById('offer-reply');
  const r = await authed('al_offer', { p_listing_id: Number(id), p_amount: amt });
  S.me = r.me || S.me;
  const col = r.status === 'accepted' ? 'var(--green)' : (r.status === 'refused' || r.status === 'blocked') ? 'var(--red)' : 'var(--gold)';
  const head = r.status === 'accepted' ? 'اتفقنا' : r.status === 'countered' ? 'عرض مقابل' : r.status === 'blocked' ? 'سابك' : 'رفض';
  if (out) {
    out.innerHTML = `<div class="card" style="margin:0;padding:12px;border-color:${col}">
      <div style="font-weight:800;color:${col}">${head}</div>
      <div style="margin-top:5px">${esc(r.message || '')}</div>
      ${r.status === 'accepted' ? `<div class="tiny muted" style="margin-top:6px">دفعت ${money(r.amount)} · البايع خد ${money(r.amount - r.fee)} بعد عمولة ${money(r.fee)}</div>
        <div class="acts" style="margin-top:10px"><button class="btn primary" data-act="offer-done">تمام</button></div>` : ''}
      ${r.status === 'countered' ? `<div class="acts" style="margin-top:10px">
        <button class="btn primary" data-act="offer-accept" data-id="${id}" data-amt="${r.counter}">اقبل بـ ${money(r.counter)}</button>
        <button class="btn ghost" data-close="1">بعدين</button></div>` : ''}
    </div>`;
  }
}

async function act(name, el) {
  const route = location.hash, version = renderVersion;
  const onSameView = () => location.hash === route && renderVersion === version;
  const id = el.dataset.id, place = el.dataset.place, mode = el.dataset.mode, player = el.dataset.player;
  try {
    if (name === 'back') {
      goAppBack();
    } else if (name === 'faith-sheet') {
      await loadWorship();
      if (!onSameView()) return;
      sheetFaith();
    } else if (name === 'set-faith') {
      const r = await authed('al_set_faith', { p_faith: el.dataset.faith });
      if (!onSameView()) return;
      S.worship = r; S.me = r.me || S.me;
      closeSheet();
      toast('مسارك: ' + (r.faith ? r.faith.name : ''));
      await loadWorship(); await loadWActs(); await loadKuttab();
      if (!onSameView()) return;
      rerender();
    } else if (name === 'set-rel') {
      const r = await authed('al_set_religiosity', { p_level: el.dataset.rel });
      if (!onSameView()) return;
      S.worship = r; S.me = r.me || S.me;
      await loadKuttab();
      if (!onSameView()) return;
      toast('درجة الالتزام: ' + ((RELIGIOSITY[el.dataset.rel] || {}).name || ''));
      rerender();
    } else if (name === 'pray') {
      const r = await authed('al_pray', {});
      if (!onSameView()) return;
      S.worship = r; S.me = r.me || S.me;
      toast(r.done_msg || 'خلصت');
      await loadWActs();
      if (!onSameView()) return;
      rerender();
    } else if (name === 'wact') {
      const r = await authed('al_worship_act_do', { p_key: el.dataset.key, p_choice: Number(el.dataset.idx) });
      if (!onSameView()) return;
      S.wacts = r.acts || []; S.me = r.me || S.me;
      toast(r.note || 'خلصت');
      rerender();
    } else if (name === 'bank-move') {
      const r = await authed('al_bank_move', { p_amount: Number(el.dataset.amount), p_dir: el.dataset.dir });
      if (!onSameView()) return;
      S.money = { cash: r.cash, bank: r.bank, total: r.total };
      S.me = r.me || S.me;
      toast((el.dataset.dir === 'in' ? 'ودعت ' : 'سحبت ') + money(r.moved));
      await loadBank(); if (onSameView()) render();
    } else if (name === 'clothes-buy') {
      const r = await authed('al_clothes_buy', { p_item: el.dataset.item });
      if (!onSameView()) return;
      S.clothes = r; S.me = r.me || S.me;
      toast('اشتريت ' + r.bought + ' بـ' + money(r.paid));
      rerender();
    } else if (name === 'study') {
      const r = await authed('al_study', {});
      if (!onSameView()) return;
      S.kuttab = r; S.me = r.me || S.me;
      toast(r.msg || 'خلصت الحلقة');
      rerender();
    } else if (name === 'worship-go') {
      sheetPlace(el.dataset.place);
    } else if (name === 'mission-claim') {
      const r = await authed('al_mission_claim', { p_kind: el.dataset.kind });
      if (!onSameView()) return;
      S.me = r.me;
      toast('خدت ' + money(r.reward) + ' على المهمة');
      await loadMissions();
      if (!onSameView()) return;
      app().innerHTML = viewMap(); bind(); paintMap();
    } else if (name === 'event-open') {
      location.hash = '#/event';
    } else if (name === 'event-choose') {
      const r = await authed('al_event_choose', { p_choice: Number(el.dataset.idx) });
      if (!onSameView()) return;
      S.me = r.me;
      toast(r.label + ' · ' + (r.delta >= 0 ? '+' : '') + Math.round(r.delta));
      await loadEvent();
      if (!onSameView()) return;
      app().innerHTML = viewEvent(); bind();
    } else if (name === 'event-join') {
      const r = await authed('al_event_join', {});
      if (!onSameView()) return;
      S.me = r.me;
      toast('دخلت ' + r.title + ' — نتيجتك ' + Math.round(r.score));
      await loadEvent();
      if (!onSameView()) return;
      app().innerHTML = viewEvent(); bind();
    } else if (name === 'offer') {
      sheetOffer(el.dataset.id);
    } else if (name === 'offer-send') {
      const box = document.getElementById('offer-amount');
      await sendOffer(el.dataset.id, Number(box && box.value));
    } else if (name === 'offer-accept') {
      const box = document.getElementById('offer-amount');
      if (box) box.value = el.dataset.amt;
      await sendOffer(el.dataset.id, Number(el.dataset.amt));
    } else if (name === 'offer-done') {
      closeSheet();
      await loadMarket();
      if (!onSameView()) return;
      app().innerHTML = viewMarket();
      bind();
    } else if (name === 'vnote-start') {
      await vnoteStart();
    } else if (name === 'vnote-stop') {
      await vnoteStop(true);
    } else if (name === 'vnote-cancel') {
      await vnoteStop(false);
    } else if (name === 'msg-delete') {
      const media = el.dataset.media || '';
      const kind = el.dataset.kind;
      const r = kind === 'dm'
        ? await authed('al_dm_delete', { p_id: Number(id) })
        : await authed('al_chat_delete', { p_id: Number(id) });
      if (r && r.media) await vnoteDelete(mediaPathFromUrl(r.media));
      toast('الرسالة اتمسحت');
      if (kind === 'dm') {
        const dmForm = document.querySelector('#f-dm');
        if (dmForm) await sheetDM(Number(dmForm.dataset.other));
      } else {
        await loadChat();
      if (!onSameView()) return;
        const box = document.getElementById('chatbox');
        if (box) box.innerHTML = chatHTML();
      }
    } else if (name === 'home-pay') {
      const r = await authed('al_home_pay', {});
      if (!onSameView()) return;
      S.me = r.me;
      toast('اتسدد — البيت في أمان لحد ' + String(r.paid_until).slice(0, 10));
      await loadHome();
      if (!onSameView()) return;
      render();
    } else if (name === 'away-close') {
      S.away = null;
      app().innerHTML = viewMap(); bind(); paintMap();
    } else if (name === 'voice-join') {
      closeSheet();
      sheetVoiceConsent(Number(id), el.dataset.name);
    } else if (name === 'voice-consent-ok') {
      closeSheet();
      if (el.dataset.code) S.voiceCode = el.dataset.code;
      await voiceJoin(Number(id), el.dataset.name);
      app().innerHTML = viewVoice(); bind();
    } else if (name === 'voice-retry') {
      sheetVoiceConsent(Number(id), el.dataset.name, S.voiceCode || '');
    } else if (name === 'voice-close-room') {
      await authed('al_voice_close', { p_room: Number(id) });
      if (!onSameView()) return;
      voiceHardStop();
      S.voiceCode = '';
      const lst = await authed('al_voice_list', {});
      if (!onSameView()) return;
      S.voiceList = lst; S.me = lst.me;
      toast('الغرفة اتقفلت');
      app().innerHTML = viewVoice(); bind();
    } else if (name === 'voice-to-chat') {
      await voiceLeave();
      if (!onSameView()) return;
      location.hash = '#/place/' + ((S.me && S.me.place) || 'cafe');
    } else if (name === 'voice-copy') {
      const code = S.voiceCode || ((S.voiceList && (S.voiceList.rooms || []).find((r) => r.is_host) || {}).code) || '';
      const link = location.origin + location.pathname + '?v=' + code + '#/voice';
      try { await navigator.clipboard.writeText(link); toast('اتنسخ — ابعته للمجربين'); }
      catch (e) { toast('انسخه من فوق', true); }
    } else if (name === 'voice-leave') {
      await voiceLeave();
      const r = await authed('al_voice_list', {});
      if (!onSameView()) return;
      S.voiceList = r; S.me = r.me;
      app().innerHTML = viewVoice(); bind();
    } else if (name === 'voice-mute') {
      voiceSetMuted(!VOICE.muted);
      app().innerHTML = viewVoice(); bind();
    } else if (name === 'voice-preset') {
      VOICE.preset = el.dataset.key;
      localStorage.setItem('aalam_voice_preset', VOICE.preset);
      if (VOICE.raw) {
        const raw = VOICE.raw;
        VOICE.out = voiceDisguise(raw);
        Object.keys(VOICE.peers).forEach(async (k) => {
          const pc = VOICE.peers[k];
          const sender = pc.getSenders().find((sn) => sn.track && sn.track.kind === 'audio');
          if (sender) await sender.replaceTrack(VOICE.out.getAudioTracks()[0]).catch(() => { });
        });
      }
      toast('شكل الصوت بقى: ' + (VOICE_PRESETS[VOICE.preset] || {}).label);
      app().innerHTML = viewVoice(); bind();
    } else if (name === 'story-choose') {
      const r = await authed('al_story_choose', { p_key: el.dataset.key, p_choice: Number(el.dataset.idx) });
      if (!onSameView()) return;
      S.me = r.me;
      toast(r.note || 'اخترت');
      await loadStory();
      if (!onSameView()) return;
      app().innerHTML = viewMap(); bind(); paintMap();
    } else if (name === 'tech-join') {
      const r = await authed('al_job_change', { p_job: el.dataset.key });
      if (!onSameView()) return;
      S.me = r.me;
      toast('بقيت ' + r.job + ' 💻');
      await loadTech();
      if (!onSameView()) return;
      app().innerHTML = viewTech(); bind();
    } else if (name === 'proj-take') {
      const r = await authed('al_proj_take', { p_id: Number(id) });
      if (!onSameView()) return;
      S.me = r.me;
      toast('خدت المشروع — سلّمه في المعاد');
      await loadTech();
      if (!onSameView()) return;
      app().innerHTML = viewTech(); bind();
    } else if (name === 'proj-deliver') {
      const r = await authed('al_proj_deliver', { p_id: Number(id) });
      if (!onSameView()) return;
      S.me = r.me;
      toast('اتسلم — نزلك ' + money(r.net) + ' بعد العمولة');
      await loadTech();
      if (!onSameView()) return;
      app().innerHTML = viewTech(); bind();
    } else if (name === 'proj-cancel') {
      const r = await authed('al_proj_cancel', { p_id: Number(id) });
      if (!onSameView()) return;
      S.me = r.me;
      toast('اتلغى ورجعتلك الفلوس');
      await loadTech();
      if (!onSameView()) return;
      app().innerHTML = viewTech(); bind();
    } else if (name === 'sound-off') {
      stopPlaceAudio();
      toast('صوت المكان مقفول. تشغيله متوقف مؤقتًا.');
    } else if (name === 'bl-buy' || name === 'bl-sell') {
      const key = el.dataset.key;
      const r = name === 'bl-buy'
        ? await authed('al_bl_buy', { p_item: key, p_qty: 1 })
        : await authed('al_bl_sell', { p_item: key, p_qty: 1 });
      S.me = r.me;
      toast(name === 'bl-buy' ? 'اشتريت — الحرارة زادت' : 'بعت — الحرارة زادت');
      await loadBL();
      if (!onSameView()) return;
      app().innerHTML = viewBL(); bind();
    } else if (name === 'voice-open') {
      location.hash = '#/voice';
    } else if (name === 'tech-open') {
      location.hash = '#/tech';
    } else if (name === 'bl-open') {
      location.hash = '#/bl';
    } else if (name === 'board') {
      await loadBoard(el.dataset.kind);
      if (!onSameView()) return;
      app().innerHTML = viewBoard(); bind();
    } else if (name === 'dm') {
      closeSheet();
      await sheetDM(player);
    } else if (name === 'eat') {
      const r = await authed('al_eat', {});
      if (!onSameView()) return;
      S.me = r.me;
      toast('أكلت وارتاح — جوعك اتظبط');
      render();
    } else if (name === 'treat') {
      const r = await authed('al_treat', {});
      if (!onSameView()) return;
      S.me = r.me;
      toast('اتعالجت — صحتك رجعت ١٠٠');
      render();
    } else if (name === 'arrest') {
      const r = await authed('al_arrest', { p_crime_id: Number(id) });
      if (!onSameView()) return;
      S.me = r.me;
      toast('قبضت عليه — خدت ' + money(r.reward));
      await loadCrimes(); if (onSameView()) render();
      if (!onSameView()) return;
    } else if (name === 'rob') {
      const r = await authed('al_rob', { p_target_id: Number(player) });
      if (!onSameView()) return;
      S.me = r.me;
      closeSheet();
      if (r.ok) toast('نجحت — خدت ' + money(r.amount) + ' 😈');
      else toast('فشلت والراجل شافك — صحتك وسمعتك نزلوا', true);
      if (onSameView()) { await refreshMap(); if(onSameView()) paintMap(); }
    } else if (name === 'place-sheet') {
      sheetPlace(place);
    } else if (name === 'travel') {
      closeSheet();
      const r = await authed('al_move', { p_place: place, p_mode: mode });
      if (!onSameView()) return;
      S.me = r.me;
      toast(mode === 'taxi' ? `عربية وصلت بعد ${r.seconds} ثانية · دفعت ${money(r.cost)}` : `ماشي… هتوصل بعد ${r.seconds} ثانية`);
      if (onMapRoute()) paintMap();
      else if (onSameView()) render();
    } else if (name === 'enter') {
      closeSheet();
      const key = place;
      if (key === 'market') location.hash = '#/market';
      else if (key === 'bank') location.hash = '#/bank';
      else if (key === 'tech') location.hash = '#/tech';
      else location.hash = '#/place/' + key;
    } else if (name === 'invite') {
      await authed('al_invite', { p_to_id: Number(player), p_place: place, p_note: '' });
      if (!onSameView()) return;
      closeSheet();
      toast('الدعوة اتبعتت ✉️');
    } else if (name === 'inv-accept') {
      await authed('al_respond', { p_invite_id: Number(id), p_accept: true });
      if (!onSameView()) return;
      toast('تمام، هتلاقيه في ' + (placePos(el.dataset.place) || { p: {} }).p.name);
      await loadInvites(); if (onSameView()) render();
      if (!onSameView()) return;
    } else if (name === 'inv-decline') {
      await authed('al_respond', { p_invite_id: Number(id), p_accept: false });
      if (!onSameView()) return;
      toast('رديت بالرفض');
      await loadInvites(); if (onSameView()) render();
      if (!onSameView()) return;
    } else if (name === 'sell') {
      sheetSell();
    } else if (name === 'buy') {
      sheetBuy(id);
    } else if (name === 'buy-confirm') {
      closeSheet();
      const r = await authed('al_buy', { p_listing_id: Number(id) });
      if (!onSameView()) return;
      S.me = r.me;
      toast('اتحجزت في الضمان — روح «طلباتي» لما تستلم');
      await Promise.all([loadMarket(), loadOrders(), loadMe()]);
      if (!onSameView()) return;
      render();
    } else if (name === 'confirm') {
      const r = await authed('al_confirm', { p_order_id: Number(id) });
      if (!onSameView()) return;
      S.me = r.me;
      toast('تم — البايع قبض ' + money(r.seller_got) + ' بعد عمولة ' + money(r.fee));
      await Promise.all([loadOrders(), loadMe(), loadMarket()]);
      if (!onSameView()) return;
      render();
    } else if (name === 'cancel-order') {
      await authed('al_cancel_order', { p_order_id: Number(id) });
      if (!onSameView()) return;
      toast('اتلغى ورجعت الفلوس');
      await Promise.all([loadOrders(), loadMe(), loadMarket()]);
      if (!onSameView()) return;
      render();
    } else if (name === 'cancel-listing') {
      await authed('al_cancel_listing', { p_listing_id: Number(id) });
      if (!onSameView()) return;
      toast('شيلت الحاجة من السوق');
      await loadMarket(); if (onSameView()) render();
    } else if (name === 'nudge') {
      toast('المشتري لسه ما أكدش الاستلام');
    } else if (name === 'rate') {
      const r = await authed('al_rate', { p_order_id: Number(id), p_stars: Number(el.dataset.stars) });
      if (!onSameView()) return;
      toast('شكرًا — سمعته بقت ' + r.seller_rep + '/100');
      await loadOrders(); if (onSameView()) render();
      if (!onSameView()) return;
    } else if (name === 'repay') {
      const r = await authed('al_loan_pay', {});
      if (!onSameView()) return;
      S.me = r.me;
      toast(r.closed ? 'سدّدت السلفة كلها — سمعتك زادت' : 'دفعت قسط ' + money(r.paid));
      await loadBank(); if (onSameView()) render();
    } else if (name === 'work') {
      const r = await authed('al_work', {});
      if (!onSameView()) return;
      S.me = r.me;
      toast('قبضت ' + money(r.gain) + ' من شغلك 💼');
      render();
    } else if (name === 'logout') {
      hardLogout();
    }
  } catch (e) {
    toast(e.message, true);
  }
}

/* ---------------- data loading ---------------- */
async function loadMe() {
  const r = await authed('al_me', {});
  S.me = r.me;
  if (r.invites_pending > S.invites && S.invites !== 0) toast('عندك دعوة جديدة ✉️');
  S.invites = Number(r.invites_pending || 0);
}

async function loadEvent() {
  const r = await authed('al_event_state', {});
  S.me = r.me;
  S.event = r.event;
  S.eventRows = r.rows || [];
  S.eventHist = r.history || [];
}

function eventCard() {
  const e = S.event;
  if (!e) return '';
  const live = e.phase === 'live';
  const soon = e.phase === 'soon';
  const mins = Math.max(0, Math.round((e.seconds || 0) / 60));
  return `<div class="evcard${live ? ' live' : ''}" data-act="event-open">
    <div class="row"><div class="evicon">${live ? ic('flame',26) : soon ? ic('candle',26) : ic('check',26)}</div>
      <div class="grow"><div class="evtitle">${esc(e.title)}</div>
        <div class="evblurb">${esc(e.blurb)}</div></div></div>
    <div class="between" style="margin-top:8px">
      <span class="tiny ${live ? 'gold' : 'muted'}">${live ? 'شغال دلوقتي · فاضل ' + mins + ' دقيقة' : soon ? 'بيبدأ بعد ' + mins + ' دقيقة' : 'خلص الليلة · بكرة ٩'}</span>
      ${e.joined && !e.finished && live ? `<span class="pill t-ok">الجولة ${e.round} من ${e.rounds}</span>` : e.joined ? '<span class="pill t-ok">خلصت</span>' : live ? '<span class="btn sm primary">ادخل الحدث</span>' : ''}
    </div>
  </div>`;
}

async function loadMissions() {
  const r = await authed('al_missions', {});
  S.me = r.me;
  S.missions = r.missions || [];
  S.mclaim = Number(r.claimed_today || 0);
  S.streak = Number(r.streak || 0);
  S.missAt = Date.now();
}

function missionsHTML() {
  const ms = S.missions || [];
  if (!ms.length) return '';
  const allDone = ms.every((m) => m.claimed);
  return `<div class="card miss" id="missbox">
    <div class="between"><b style="font-size:15px">مهام النهاردة</b>
      <span class="tiny ${allDone ? 'gold' : 'muted'}">${S.mclaim}/3 ${allDone ? '· خلصتهم كلهم 🎯' : ''}</span></div>
    ${ms.map((m) => {
      const pct = Math.min(100, Math.round((m.progress / m.target) * 100));
      return `<div class="mrow">
      <div class="mtop">
        <div class="mtitle">${esc(m.title)}</div>
        ${m.claimed ? '<span class="pill t-ok">اتاخدت</span>'
          : m.done ? `<button class="btn sm primary" data-act="mission-claim" data-kind="${esc(m.kind)}">خد ${money(m.reward)}</button>`
          : `<span class="tiny muted">${m.progress}/${m.target}</span>`}
      </div>
      <div class="tiny muted mblurb">${esc(m.blurb)}</div>
      <div class="mbar"><i style="width:${m.claimed ? 100 : pct}%"></i></div>
    </div>`;
    }).join('')}
    <div class="tiny muted" style="margin-top:10px">كل مهمة بتاخد جزء من صحتك — واللي بيسيب مهامه بيرجع لورا في السمعة.</div>
  </div>`;
}


/* ---------------- أول ٣ دقايق ---------------- */
const INTRO = [
  { icon: '🌍', title: 'أهلاً في عالم', body: 'ده عالم صغير، وانت واحد من الناس اللي فيه.<br>عندك <b>${money(1000)}</b> وشغل بسيط.<br>الصبح شغل، وبالليل قرارات.' },
  { icon: '🗺️', title: 'دي خريطتك', body: 'دوس على أي مكان في الخريطة تروحه.<br><b>مشي ببلاش</b> بس بياخد وقت، أو <b>تاكسي بفلوس</b>.<br>في كل مكان ناس بتتكلم، وحاجات بتحصل.' },
  { icon: '💼', title: 'تكسب إزاي', body: 'اشتغل في ميعادك، بيع في السوق (عمولة ٥٪ على البايع)، واعمل صفقات مع الناس.<br><b>كل قرار وراه تمن:</b> فلوس، صحتك، سمعتك… أو حبس.' },
  { icon: '🌙', title: 'دلوقتي دورك', body: '٣ مهام مستنياك النهاردة،<br>وكل يوم <b>٩ بالليل</b> فيه حدث والناس كلها بتلعب.<br>اللي بيقرر بسرعة وبذكاء بياخد أكتر.' },
];

function showIntro(i = 0) {
  const st = INTRO[i] || INTRO[0];
  let el = document.getElementById('intro');
  if (!el) {
    el = document.createElement('div');
    el.id = 'intro';
    document.body.appendChild(el);
  }
  el.innerHTML = `<div class="introwrap">
    <div class="introcard">
      <div class="introicon">${st.icon}</div>
      <div class="introtitle">${st.title}</div>
      <div class="introbody">${st.body}</div>
      <div class="introdots">${INTRO.map((_, k) => `<i class="${k === i ? 'on' : ''}"></i>`).join('')}</div>
      <div class="acts">
        ${i < INTRO.length - 1
          ? `<button class="btn primary" data-intro="next">التالي</button>
             <button class="btn ghost" data-intro="skip">تخطي</button>`
          : `<button class="btn primary" data-intro="done">يلا بينا</button>`}
      </div>
    </div>
  </div>`;
  el.querySelectorAll('[data-intro]').forEach((b) => b.addEventListener('click', () => {
    const a = b.dataset.intro;
    if (a === 'next') showIntro(i + 1);
    else endIntro();
  }));
}

function endIntro() {
  localStorage.setItem('aalam_onb', 'done');
  const el = document.getElementById('intro');
  if (el) el.remove();
}

function maybeIntro() {
  if (!S.token || !S.me) return;
  if (localStorage.getItem('aalam_onb') === 'done') return;
  if (document.getElementById('intro')) return;
  if (S.me.intro_seen) { localStorage.setItem('aalam_onb', 'done'); return; }
  showIntro(0);
}


/* Ambient audio and NPC read-aloud are paused. Never restore previous playback. */
function stopPlaceAudio() {
  try { window.speechSynthesis?.cancel(); } catch (_) {}
}

/* ---------------- مركز التكنولوجيا ---------------- */
async function loadTech() {
  if (!S.jobs) S.jobs = await api('al_jobs_list');
  const r = await authed('al_proj_list', {});
  S.me = r.me;
  S.proj = r;
}

function techJobsHTML() {
  const lv = (S.me.level || {}).level || 1;
  const jobs = (S.jobs || []).filter((j) => j.track === 'tech');
  return `<div class="list">${jobs.map((j) => {
    const ok = lv >= j.min_level;
    const mine = S.me.job === j.key;
    return `<div class="item">
      <div class="grow">
        <div class="t">${esc(j.title)}</div>
        <div class="tiny muted" style="margin-top:3px">${money(j.daily_income)}/يوم · شغل ${hourLabel(j.shift_start)}–${hourLabel(j.shift_end)}</div>
        <div class="tiny ${ok ? 'muted' : 'red'}" style="margin-top:3px">${ok ? 'مستواك يكفي' : 'محتاج مستوى ' + j.min_level + ' (انت ' + lv + ')'}</div>
      </div>
      ${mine ? '<span class="pill t-ok">شغلك</span>'
        : `<button class="btn sm ${ok ? 'primary' : 'ghost'}" data-act="tech-join" data-key="${esc(j.key)}" ${ok ? '' : 'disabled'}>اتوظف</button>`}
    </div>`;
  }).join('')}</div>`;
}

function viewTech() {
  const d = S.proj || {};
  const here = !!d.here;
  const open = d.open || [], taken = d.taken || [], posted = d.posted || [];
  return `${header()}
  <div class="sec-title"><h2>مركز التكنولوجيا</h2><span class="more">شغل · مشاريع · ناس</span></div>

  ${!here ? `<div class="card"><div style="font-weight:700">انت مش هنا</div>
    <div class="tiny muted" style="margin-top:6px">لازم تروح «مركز التكنولوجيا» من الخريطة الأول.</div></div>` : ''}

  <div class="card" style="margin-top:12px">
    <div class="between"><b style="font-size:15px">مسار التكنولوجيا</b><span class="tiny muted">كل وظيفة ليها مستوى</span></div>
    <div style="margin-top:10px">${techJobsHTML()}</div>
    <div class="tiny muted" style="margin-top:10px">تغيير الشغل بينزّل سمعتك نقطتين — الشغل مش لعبة.</div>
  </div>

  <div class="sec-title"><h2>مشاريع بين اللاعبين</h2><span class="more">الفلوس في الضمان</span></div>

  ${here ? `<div class="card">
    <div style="font-weight:700;font-size:14px">انشر مشروع</div>
    <form id="f-proj" style="margin-top:10px">
      <input name="title" placeholder="اسم المشروع (مثال: صفحة هبوط لمطعم)" maxlength="60" required>
      <input name="brief" placeholder="تفاصيل قصيرة" maxlength="140">
      <div class="row" style="gap:8px;margin-top:10px;align-items:flex-end">
        <div style="flex:1"><div class="tiny muted" style="margin-bottom:2px">الميزانية (${esc(CUR.symbol)})</div>
          <input name="budget" type="number" min="10" step="10" placeholder="300" required style="margin-top:0"></div>
        <div style="flex:1"><div class="tiny muted" style="margin-bottom:2px">التسليم في (ساعات)</div>
          <input name="hours" type="number" min="1" max="72" value="6" required style="margin-top:0"></div>
      </div>
      <button class="btn primary" type="submit" style="margin-top:10px;width:100%">انشر وادفع من الضمان</button>
    </form>
    <div class="tiny muted" style="margin-top:8px">الفلوس بتتحجز من رصيدك، وبتتنقل للمنفذ لما يسلّم — ناقص ٣٪ عمولة.</div>
  </div>` : ''}

  <div class="sec-title"><h2>مشاريع مفتوحة</h2><span class="more">${open.length}</span></div>
  <div class="list">
    ${open.length ? open.map((pr) => `<div class="item">
      <div class="grow">
        <div class="t">${esc(pr.title)}${pr.mine ? ' <span class="tiny muted">(بتاعك)</span>' : ''}</div>
        ${pr.brief ? `<div class="tiny muted" style="margin-top:3px">${esc(pr.brief)}</div>` : ''}
        <div class="tiny" style="margin-top:4px"><span class="gold">${money(pr.budget)}</span> <span class="muted">· ${esc(pr.owner)} · فاضل ${pr.hours_left} ساعة</span></div>
      </div>
      ${pr.mine ? '' : `<button class="btn sm primary" data-act="proj-take" data-id="${pr.id}">خده</button>`}
    </div>`).join('') : '<div class="empty">مفيش مشاريع مفتوحة دلوقتي</div>'}
  </div>

  ${taken.length ? `<div class="sec-title"><h2>شغال عليه</h2></div>
  <div class="list">${taken.map((pr) => `<div class="item">
    <div class="grow"><div class="t">${esc(pr.title)}</div>
      <div class="tiny muted" style="margin-top:3px">من ${esc(pr.owner)} · ${money(pr.budget)} · فاضل ${pr.hours_left} ساعة</div></div>
    <button class="btn sm primary" data-act="proj-deliver" data-id="${pr.id}">سلّمه</button>
  </div>`).join('')}</div>` : ''}

  ${posted.length ? `<div class="sec-title"><h2>مشاريعي اللي نشرتها</h2></div>
  <div class="list">${posted.map((pr) => `<div class="item">
    <div class="grow"><div class="t">${esc(pr.title)}</div>
      <div class="tiny muted" style="margin-top:3px">${money(pr.budget)} · ${pr.status === 'taken' ? 'شغال عليه ' + esc(pr.taker || '') : 'مستني حد ياخده'}</div></div>
    <button class="btn sm ghost" data-act="proj-cancel" data-id="${pr.id}">الغي</button>
  </div>`).join('')}</div>` : ''}

  ${nav()}`;
}


/* ---------------- حكاية النهاردة ---------------- */
async function loadStory() {
  const r = await authed('al_story_state', {});
  S.me = r.me;
  S.story = r;
}

function viewStoryCard(c) {
  if (!c) return '';
  const picked = c.picked !== null && c.picked !== undefined;
  const out = c.outcome || {};
  const tags = { drama: 'دراما', tragedy: 'مأساة', horror: 'رعب', action: 'أكشن', mafia: 'مافيا' };
  const delta = (v, label) => (v ? `<span class="pill ${v > 0 ? 't-ok' : 't-bad'}">${v > 0 ? '+' : ''}${v} ${label}</span>` : '');
  return `<div class="card story ${esc(c.kind)}">
    <div class="between"><span class="pill t-soft">${tags[c.kind] || 'حكاية'} · ${esc(c.arc)} ${c.chapter}</span>
      <span class="tiny muted">حكاية النهاردة</span></div>
    <div class="storytitle">${esc(c.title)}</div>
    <div class="storybody">${esc(c.body)}</div>
    ${picked
      ? `<div class="storyout">
           <div class="tiny muted">اللي حصل</div>
           <div style="margin-top:4px">${esc(out.note || '')}</div>
           <div class="row" style="gap:6px;margin-top:8px;flex-wrap:wrap">
             ${delta(Number(out.money || 0), CUR.symbol)}${delta(Number(out.health || 0), 'صحة')}
             ${delta(Number(out.rep || 0), 'سمعة')}${delta(Number(out.heat || 0), 'حرارة')}
           </div>
         </div>`
      : `<div class="acts" style="margin-top:12px;display:flex;flex-direction:column;gap:8px">
           ${(c.options || []).map((o, i) => `<button class="btn ghost" data-act="story-choose" data-key="${esc(c.key)}" data-idx="${i}">${esc(o)}</button>`).join('')}
         </div>
         <div class="tiny muted" style="margin-top:8px">كل اختيار ليه تمن — فلوس، صحة، سمعة، أو حرارة.</div>`}
  </div>`;
}

function viewStoryCards() {
  const d = S.story;
  if (!d || !d.cards || !d.cards.length) return '';
  return d.cards.map(viewStoryCard).join('');
}


/* ---------------- غرف الصوت (مرحلة ١) ---------------- */
const VOICE_LIVE = false; // متخفي لحد ما يبقى فيه قرار صريح بالخصوصية
const VOICE_CONSENT = 'أنا فاهم إن ده تغيير صوت واسم مستعار، مش إخفاء هوية — وإن الاتصال المباشر ممكن يكشف عنوان الشبكة بتاعي للناس اللي في الغرفة.';
const VOICE = {
  room: null, name: '', myNo: null, members: [], peers: {}, ctx: null, raw: null, out: null,
  after: 0, timer: null, muted: false, preset: localStorage.getItem('aalam_voice_preset') || 'robot',
  status: 'idle', err: '',
};

const VOICE_PRESETS = {
  robot:  { label: 'روبوت', ring: 42, depth: 0.85, band: 1500, q: 1.2, drive: 0.6 },
  husky:  { label: 'أجش',   ring: 18, depth: 0.45, band: 600,  q: 0.8, drive: 1.4 },
  alien:  { label: 'غريب',  ring: 95, depth: 1.0,  band: 2400, q: 2.0, drive: 0.9 },
};

function voiceCtx() {
  if (!VOICE.ctx) VOICE.ctx = new (window.AudioContext || window.webkitAudioContext)();
  if (VOICE.ctx.state === 'suspended') VOICE.ctx.resume();
  return VOICE.ctx;
}

function voiceCurve(drive) {
  const n = 1024, curve = new Float32Array(n), k = drive * 12;
  for (let i = 0; i < n; i++) { const x = (i * 2) / n - 1; curve[i] = Math.tanh(x * k) / Math.tanh(k); }
  return curve;
}

function voiceDisguise(rawStream) {
  const ctx = voiceCtx();
  const prof = VOICE_PRESETS[VOICE.preset] || VOICE_PRESETS.robot;
  const src = ctx.createMediaStreamSource(rawStream);
  const carrier = ctx.createGain(); carrier.gain.value = 0.6;
  const ring = ctx.createOscillator(); ring.type = 'sine'; ring.frequency.value = prof.ring;
  const modGain = ctx.createGain(); modGain.gain.value = prof.depth;
  ring.connect(modGain); modGain.connect(carrier.gain); ring.start();

  const shaper = ctx.createWaveShaper(); shaper.curve = voiceCurve(prof.drive);
  const band = ctx.createBiquadFilter(); band.type = 'bandpass'; band.frequency.value = prof.band; band.Q.value = prof.q;
  const dest = ctx.createMediaStreamDestination();

  src.connect(carrier); carrier.connect(shaper); shaper.connect(band); band.connect(dest);
  VOICE.chain = { ring, modGain, shaper, band, src, carrier };
  return dest.stream;
}

function voiceSetMuted(m) {
  VOICE.muted = m;
  if (VOICE.raw) VOICE.raw.getAudioTracks().forEach((t) => { t.enabled = !m; });
}

function voicePeerFor(pid) {
  const ctx = null;
  const pc = new RTCPeerConnection({
    iceServers: [
      { urls: ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302'] },
      { urls: ['stun:stun.cloudflare.com:3478'] },
    ],
  });
  VOICE.out.getAudioTracks().forEach((t) => pc.addTrack(t, VOICE.out));
  pc.onicecandidate = (e) => {
    if (e.candidate) authed('al_voice_send', { p_room: VOICE.room, p_to: pid, p_kind: 'ice', p_payload: JSON.stringify(e.candidate) }).catch(() => { });
  };
  pc.ontrack = (e) => {
    let a = document.getElementById('v-audio-' + pid);
    if (!a) {
      a = document.createElement('audio');
      a.id = 'v-audio-' + pid;
      a.autoplay = true; a.style.display = 'none';
      document.body.appendChild(a);
    }
    a.srcObject = e.streams[0];
    a.play().catch(() => { });
  };
  pc.onconnectionstatechange = () => {
    if (['failed', 'closed'].includes(pc.connectionState)) VOICE.err = 'الاتصال بواحد من الناس وقع';
  };
  VOICE.peers[pid] = pc;
  return pc;
}

async function voiceOffer(pid) {
  const pc = voicePeerFor(pid);
  const offer = await pc.createOffer();
  await pc.setLocalDescription(offer);
  await authed('al_voice_send', { p_room: VOICE.room, p_to: pid, p_kind: 'offer', p_payload: JSON.stringify(offer) });
}

function voiceCheckPeers() {
  if (!VOICE.room || !Object.keys(VOICE.peers).length) return;
  const bad = Object.values(VOICE.peers).some((pc) => ['failed', 'disconnected'].includes(pc.connectionState));
  if (bad && !VOICE.err) {
    VOICE.err = 'الشبكة عندك (أو عند الطرف التاني) مش بتسمح بالاتصال المباشر — الصوت مش هيشتغل. استخدم الشات الكتابي في المكان.';
    const box = document.getElementById('vbox');
    if (box) box.innerHTML = voiceRoomHTML();
  }
}

async function voicePollOnce() {
  if (!VOICE.room) return;
  const r = await authed('al_voice_poll', { p_room: VOICE.room, p_after: VOICE.after });
  VOICE.members = r.members || [];
  const ids = VOICE.members.map((m) => m.player_id);
  // اتصالات جديدة
  for (const m of VOICE.members) {
    if (m.player_id === S.me.id) continue;
    if (!VOICE.peers[m.player_id] && S.me.id < m.player_id) await voiceOffer(m.player_id);
  }
  // اتصالات اتقفلت
  Object.keys(VOICE.peers).forEach((k) => {
    if (!ids.includes(Number(k))) { try { VOICE.peers[k].close(); } catch (e) { } delete VOICE.peers[k]; }
  });
  for (const sig of (r.signals || [])) {
    VOICE.after = Math.max(VOICE.after, sig.id);
    try {
      if (sig.kind === 'offer') {
        const pc = VOICE.peers[sig.from] || voicePeerFor(sig.from);
        await pc.setRemoteDescription(new RTCSessionDescription(JSON.parse(sig.payload)));
        const ans = await pc.createAnswer();
        await pc.setLocalDescription(ans);
        await authed('al_voice_send', { p_room: VOICE.room, p_to: sig.from, p_kind: 'answer', p_payload: JSON.stringify(ans) });
      } else if (sig.kind === 'answer') {
        const pc = VOICE.peers[sig.from];
        if (pc && pc.signalingState !== 'stable') await pc.setRemoteDescription(new RTCSessionDescription(JSON.parse(sig.payload)));
      } else if (sig.kind === 'ice') {
        const pc = VOICE.peers[sig.from];
        if (pc) await pc.addIceCandidate(new RTCIceCandidate(JSON.parse(sig.payload))).catch(() => { });
      }
    } catch (e) { VOICE.err = 'مشكلة في توصيل الصوت'; }
  }
  if (VOICE.peers && Object.keys(VOICE.peers).length) voiceCheckPeers();
  if (location.hash.indexOf('#/voice') !== -1) {
    const box = document.getElementById('vbox');
    if (box) box.innerHTML = voiceRoomHTML();
  }
}

async function voiceJoin(roomId, roomName) {
  VOICE.status = 'loading'; VOICE.err = '';
  try {
    const r = await authed('al_voice_join', { p_room: roomId });
    VOICE.room = roomId; VOICE.name = r.name || roomName || ''; VOICE.myNo = r.my_no;
    VOICE.members = r.members || []; VOICE.after = 0; VOICE.peers = {};
    VOICE.raw = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true }, video: false });
    voiceSetMuted(VOICE.muted);
    VOICE.out = voiceDisguise(VOICE.raw);
    if (!VOICE.out || !VOICE.out.getAudioTracks().length) {
      throw new Error('مش عارف أجهّز تغيير الصوت — مش هبعت صوتك الأصلي');
    }
    VOICE.status = 'on';
    VOICE.timer = setInterval(() => voicePollOnce().catch(() => { }), 1200);
    setTimeout(voiceCheckPeers, 15000);
    await voicePollOnce();
  } catch (e) {
    VOICE.status = 'error';
    const n = (e && e.name) || '';
    VOICE.err = n === 'NotAllowedError' ? 'المتصفح رفض المايك — لازم تسمح بالمايك من إعدادات المتصفح'
      : n === 'NotFoundError' || n === 'DevicesNotFoundError' ? 'مفيش مايك على الجهاز ده'
      : n === 'NotReadableError' ? 'المايك مشغول في برنامج تاني — اقفله وجرب'
      : (e && e.message) || 'مش عارف أفتح المايك';
    if (VOICE.room) { try { await authed('al_voice_leave', { p_room: VOICE.room }); } catch (x) { } VOICE.room = null; }
  }
}

async function voiceLeave() {
  const room = VOICE.room;
  voiceHardStop();
  if (room) { try { await authed('al_voice_leave', { p_room: room }); } catch (e) { } }
}

function voiceHardStop() {
  if (VOICE.timer) { clearInterval(VOICE.timer); VOICE.timer = null; }
  Object.keys(VOICE.peers || {}).forEach((k) => { try { VOICE.peers[k].close(); } catch (e) { } });
  VOICE.peers = {};
  if (VOICE.raw) { VOICE.raw.getTracks().forEach((t) => t.stop()); VOICE.raw = null; }
  if (VOICE.out) { VOICE.out.getTracks().forEach((t) => t.stop()); VOICE.out = null; }
  document.querySelectorAll('audio[id^="v-audio-"]').forEach((a) => { try { a.srcObject = null; a.remove(); } catch (e) { } });
  VOICE.room = null; VOICE.status = 'idle'; VOICE.after = 0;
}

function voiceRoomHTML() {
  const me = S.me || {};
  const others = (VOICE.members || []).filter((m) => m.player_id !== me.id);
  return `<div class="card voice">
    <div class="between"><div><div class="vtitle">${esc(VOICE.name || 'غرفة صوت')}</div>
      <div class="tiny muted" style="margin-top:3px">انت «صوت ${VOICE.myNo}» · ${(VOICE.members || []).length}/4 في الغرفة</div></div>
      <span class="pill ${VOICE.err ? 't-bad' : VOICE.status === 'on' ? 't-ok' : 't-bad'}">${VOICE.err ? 'مش متصل' : VOICE.status === 'on' ? 'شغال' : VOICE.status === 'loading' ? 'بيوصل…' : 'مقفول'}</span>
    </div>
    <div class="vpeople">
      <span class="vchip me">صوت ${VOICE.myNo} (انت)</span>
      ${others.map((m) => `<span class="vchip">صوت ${m.anon_no}</span>`).join('')}
    </div>
    ${VOICE.err ? `<div class="verr"><div class="tiny red">${esc(VOICE.err)}</div>
      <button class="btn ghost sm" data-act="voice-to-chat" style="margin-top:8px">افتح الشات الكتابي</button></div>` : ''}
    <div class="tiny muted" style="margin-top:10px">شكل صوتك</div>
    <div class="segs" style="margin-top:6px">
      ${Object.entries(VOICE_PRESETS).map(([k, v]) => `<button class="seg${VOICE.preset === k ? ' on' : ''}" data-act="voice-preset" data-key="${k}">${v.label}</button>`).join('')}
    </div>
    <div class="acts" style="margin-top:12px">
      <button class="btn ${VOICE.muted ? 'primary' : 'ghost'}" data-act="voice-mute">${VOICE.muted ? 'افتح المايك' : 'اكتم صوتك'}</button>
      <button class="btn ghost" data-act="voice-leave">اطلع من الغرفة</button>
    </div>
    <div class="tiny muted" style="margin-top:10px">الصوت بيتغيّر في متصفحك قبل ما يطلع. الناس بتسمع «صوت ${VOICE.myNo}» ومش بتشوف اسمك ولا شكلك.</div>
  </div>`;
}

function sheetVoiceConsent(roomId, roomName, code) {
  openSheet(`
    <h3>قبل ما تفتح المايك</h3>
    <div class="card" style="margin-top:10px;background:var(--panel2)">
      <div class="tiny" style="line-height:1.9">${esc(VOICE_CONSENT)}</div>
    </div>
    <div class="tiny muted" style="margin-top:10px">لو مش مرتاح لكده، استخدم الشات الكتابي في المكان — كل حاجة تانية في عالم شغالة عادي.</div>
    <div class="acts">
      <button class="btn primary" data-act="voice-consent-ok" data-id="${roomId}" data-name="${esc(roomName || '')}" data-code="${esc(code || '')}">فاهم، افتح المايك</button>
      <button class="btn ghost" data-close="1">لأ، خليني كتابي</button>
    </div>`);
}

function viewVoice() {
  const d = S.voiceList || { rooms: [] };
  const mine = (d.rooms || []);
  const hostRoom = mine.find((r) => r.is_host);
  const code = S.voiceCode || (hostRoom && hostRoom.code) || '';
  const link = code ? (location.origin + location.pathname + '?v=' + code + '#/voice') : '';
  return `${header()}
  <div class="sec-title"><h2>غرف الصوت</h2><span class="more">نسخة تجريبية بدعوة</span></div>

  ${VOICE.room ? `<div id="vbox">${voiceRoomHTML()}</div>` : `
  <div class="card">
    <div style="font-weight:700;font-size:14px">عندك كود غرفة؟</div>
    <div class="tiny muted" style="margin-top:4px">الدخول بالكود بس — الغرف مش ظاهرة لحد.</div>
    <form id="f-vcode" style="margin-top:10px">
      <input name="code" value="${esc(S.voiceLinkCode || '')}" placeholder="الكود (٦ حروف)" maxlength="8" style="text-transform:uppercase" required>
      <button class="btn primary" type="submit" style="margin-top:10px;width:100%">ادخل الغرفة</button>
    </form>
  </div>

  ${hostRoom ? `<div class="card" style="margin-top:12px">
    <div class="between"><div><div style="font-weight:700">غرفتك مفتوحة</div>
      <div class="tiny muted" style="margin-top:3px">${esc(hostRoom.name)} · ${hostRoom.count}/4</div></div>
      <span class="pill t-ok">${esc(hostRoom.code || '')}</span></div>
    ${VOICE.err ? `<div class="tiny red" style="margin-top:8px">${esc(VOICE.err)}</div>` : ''}
    <div class="tiny muted" style="margin-top:10px">ابعت اللينك ده للمجربين:</div>
    <div class="vlink">${esc(link)}</div>
    <div class="acts" style="margin-top:8px">
      <button class="btn ghost sm" data-act="voice-copy">انسخ اللينك</button>
      <button class="btn ghost sm" data-act="voice-retry" data-id="${hostRoom.id}" data-name="${esc(hostRoom.name)}">جرب المايك تاني</button>
      <button class="btn ghost sm" data-act="voice-close-room" data-id="${hostRoom.id}">اقفل الغرفة</button>
    </div>
    <div class="tiny muted" style="margin-top:8px">أي حد عنده الكود يقدر يدخل (لحد ٤). اقفل الغرفة لما تخلص.</div>
  </div>` : `<div class="card" style="margin-top:12px">
    <div style="font-weight:700;font-size:14px">افتح غرفة للمجربين</div>
    <div class="tiny muted" style="margin-top:4px">بتتفتح في المكان اللي انت فيه، وبتدخلها بالكود أو اللينك بس.</div>
    <form id="f-voice" style="margin-top:10px">
      <input name="name" placeholder="اسم الغرفة" maxlength="40" required>
      <button class="btn primary" type="submit" style="margin-top:10px;width:100%">افتح الغرفة</button>
    </form>
  </div>`}

  <div class="card" style="margin-top:14px">
    <div style="font-weight:700">اقرا ده الأول</div>
    <div class="tiny" style="margin-top:6px;line-height:1.9">ده <b>تغيير صوت واسم مستعار، مش إخفاء هوية</b>. الصوت بيمشي مباشر بين الأجهزة، يعني اللي معاك في الغرفة ممكن يشوف عنوان الشبكة بتاعك بأدوات بسيطة. مفيش سيرفر وسيط يخبي العنوان (ده محتاج خدمة بفلوس).</div>
    <div class="tiny muted" style="margin-top:8px">المايك مش بيفتح غير لما تدوس «فاهم، افتح المايك» بنفسك، وبيقف أول ما تخرج. الغرف الصوتية للتجربة بس — الغرف العامة كتابية.</div>
  </div>`}
  ${nav()}`;
}

function placeName(key) {
  const p = (S.places || []).find((x) => x.key === key);
  return p ? p.name : 'عالم';
}


/* ---------------- وانت غايب ---------------- */
async function loadAway() {
  if (!S.me) return;
  const key = 'aalam_seen_' + S.me.id;
  const prev = localStorage.getItem(key);
  localStorage.setItem(key, new Date().toISOString());
  if (!prev) return;
  try {
    const r = await authed('al_away_since', { p_since: prev });
    if (r && r.minutes >= 20) S.away = r;
  } catch (e) { }
}

function awayCard() {
  const a = S.away;
  if (!a) return '';
  const h = Math.floor(a.minutes / 60), m = a.minutes % 60;
  const dur = h ? (h + ' ساعة' + (m ? ' و' + m + ' دقيقة' : '')) : (m + ' دقيقة');
  const lines = [];
  if (Number(a.income) > 0) lines.push('دخل عليك ' + money(a.income));
  if (Number(a.spent) > 0) lines.push('خرج منك ' + money(a.spent));
  if (a.robbed_count) lines.push('اتسرقت ' + a.robbed_count + ' مرة');
  if (a.robbed_others) lines.push('انت ساعدت نفسك من حد ' + a.robbed_others + ' مرة');
  if (a.missed_days) lines.push('فاتك ' + a.missed_days + ' يوم شغل — اليومية اتخصمت');
  if (a.notices) lines.push('عندك ' + a.notices + ' إشعار جديد');
  if (a.event) lines.push(a.event);
  if (Number(a.heat) >= 40) lines.push('حرارتك بقت ' + a.heat + '/100 — خد بالك');
  if (!lines.length) lines.push('مفيش حاجة اتغيرت عليك — عالم ماشي عادي');
  return `<div class="card away">
    <div class="between"><span class="pill t-soft">وانت غايب</span>
      <span class="tiny muted">${dur}</span></div>
    <div class="awaylist">${lines.map((l) => `<div class="awayrow">· ${esc(l)}</div>`).join('')}</div>
    <button class="btn ghost sm" data-act="away-close" style="margin-top:10px">تمام</button>
  </div>`;
}


/* ---------------- البيت ---------------- */
async function loadHome() {
  const r = await authed('al_home_state', {});
  S.me = r.me;
  S.home = r;
}

function homeCard() {
  const h = S.home;
  if (!h) return '';
  const late = h.late;
  return `<div class="card home${late ? ' late' : ''}">
    <div class="between"><div><div style="font-weight:800;font-size:14.5px">${h.homeless ? 'مفيش سقف فوق دماغك' : 'بيتك'}</div>
      <div class="tiny muted" style="margin-top:3px">إيجار ${money(h.rent)} كل شهر</div></div>
      <span class="pill ${h.homeless ? 't-bad' : late ? 't-bad' : 't-ok'}">${h.homeless ? 'خسرت البيت' : late ? 'متأخر' : 'منتظم'}</span></div>
    <div class="between" style="margin-top:10px">
      <span class="muted small">${late ? 'المتأخرات' : 'مدفوع لحد'}</span>
      <b class="${late ? 'red' : ''}">${late ? money(h.owed) : esc(String(h.paid_until).slice(0, 10))}</b>
    </div>
    ${late ? `<div class="tiny muted" style="margin-top:6px">متأخر ${h.strikes} مرة من ٣. كل يوم تأخير بينزّل سمعتك وصحتك — وبعد ٣ مرات تخسر البيت.</div>` : `<div class="tiny muted" style="margin-top:6px">فاضل ${h.days_left} يوم على المعاد.</div>`}
    <button class="btn ${late ? 'primary' : 'ghost'}" data-act="home-pay" style="margin-top:10px;width:100%">${late ? 'سدد المتأخرات (' + money(h.owed) + ')' : 'سدد الشهر (' + money(h.rent) + ')'}</button>
  </div>`;
}


/* ---------------- فويس نوت ---------------- */
const VNOTE = { rec: null, chunks: [], raw: null, out: null, t0: 0, timer: null, max: 30, busy: false };

const SUPABASE_URL = 'https://tyolsxitrjjbtmaguolv.supabase.co';

async function vnoteStart() {
  if (VNOTE.busy) return;
  VNOTE.busy = true;
  try {
    VNOTE.raw = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
    const prevPreset = VOICE.preset;
    VOICE.preset = localStorage.getItem('aalam_voice_preset') || 'robot';
    VNOTE.out = voiceDisguise(VNOTE.raw);
    VOICE.preset = prevPreset;
    if (!VNOTE.out || !VNOTE.out.getAudioTracks().length) throw new Error('مش عارف أجهّز تغيير الصوت — مش هبعت صوتك الأصلي');
    VNOTE.chunks = [];
    VNOTE.rec = new MediaRecorder(VNOTE.out, {
      mimeType: MediaRecorder.isTypeSupported('audio/webm;codecs=opus') ? 'audio/webm;codecs=opus' : 'audio/webm',
      audioBitsPerSecond: 24000,
    });
    VNOTE.rec.ondataavailable = (e) => { if (e.data && e.data.size) VNOTE.chunks.push(e.data); };
    VNOTE.rec.start();
    VNOTE.t0 = Date.now();
    VNOTE.timer = setInterval(() => {
      const left = VNOTE.max - Math.floor((Date.now() - VNOTE.t0) / 1000);
      const el = document.getElementById('vnote-sec');
      if (el) el.textContent = left > 0 ? left + 'ث' : '٠';
      if (left <= 0) vnoteStop(true);
    }, 300);
    paintVnote();
  } catch (e) {
    VNOTE.busy = false;
    toast((e && e.name === 'NotAllowedError') ? 'المتصفح رفض المايك' : ((e && e.message) || 'مش عارف أفتح المايك'), true);
    vnoteCleanup();
    paintVnote();
  }
}

function paintVnote() {
  const bar = document.getElementById('vnote-bar');
  if (!bar) return;
  if (VNOTE.rec && VNOTE.rec.state === 'recording') {
    bar.innerHTML = `<span class="vdot"></span><b>بيسجل</b><span id="vnote-sec" class="tiny">${VNOTE.max}ث</span>
      <button class="btn sm primary" data-act="vnote-stop" type="button">ابعت</button>
      <button class="btn sm ghost" data-act="vnote-cancel" type="button">الغي</button>`;
  } else {
    bar.innerHTML = `<button class="btn sm ghost" data-act="vnote-start" type="button">🎙️ فويس نوت</button>`;
  }
  bar.querySelectorAll('[data-act]').forEach((n) => {
    if (n.dataset.bound) return;
    n.dataset.bound = '1';
    n.addEventListener('click', (e) => { e.preventDefault(); act(n.dataset.act, n); });
  });
}

async function vnoteStop(send) {
  if (!VNOTE.rec) return;
  if (VNOTE.timer) { clearInterval(VNOTE.timer); VNOTE.timer = null; }
  const rec = VNOTE.rec;
  const done = new Promise((r) => { rec.onstop = r; });
  try { rec.stop(); } catch (e) { }
  await done;
  const secs = Math.max(1, Math.round((Date.now() - VNOTE.t0) / 1000));
  if (!send) { vnoteCleanup(); paintVnote(); return; }
  const blob = new Blob(VNOTE.chunks, { type: 'audio/webm' });
  vnoteCleanup();
  if (blob.size < 800) { toast('التسجيل قصير جدًا', true); paintVnote(); return; }
  const name = 'v/' + (S.me ? S.me.id : 0) + '-' + Date.now() + '-' + Math.random().toString(36).slice(2, 8) + '.webm';
  try {
    const up = await fetch(SUPABASE_URL + '/storage/v1/object/voice/' + name, {
      method: 'POST',
      headers: { apikey: KEY, Authorization: 'Bearer ' + KEY, 'Content-Type': 'audio/webm', 'x-upsert': 'false', 'cache-control': 'max-age=60' },
      body: blob,
    });
    if (!up.ok) throw new Error('الرفع فشل (' + up.status + ')');
    const url = SUPABASE_URL + '/storage/v1/object/public/voice/' + name;
    const dmForm = document.querySelector('#f-dm');
    if (dmForm) {
      await authed('al_dm_send', { p_to_id: Number(dmForm.dataset.other), p_body: '', p_media: url });
      const r = await authed('al_dm_list', { p_other_id: Number(dmForm.dataset.other) });
      S.me = r.me;
      const box = document.getElementById('dmbox');
      if (box) {
        box.innerHTML = (r.messages || []).map((m) => `<div class="chat-row${m.mine ? ' mine' : ''}"><span>${esc(m.body)}${vnoteBubble(m.media)}</span><i>${clock(m.created_at)}</i></div>`).join('');
        box.scrollTop = 1e6;
      }
      toast('اتبعت فويس نوت (' + secs + 'ث)');
    } else {
      await authed('al_chat_send', { p_body: '', p_media: url });
      await loadChat();
      const box = document.getElementById('chatbox');
      if (box) { box.innerHTML = chatHTML(); box.scrollTop = 1e6; }
      toast('اتبعت فويس نوت (' + secs + 'ث)');
    }
  } catch (e) {
    toast((e && e.message) || 'مش عارف أرفع التسجيل', true);
  }
  paintVnote();
}

function vnoteCleanup() {
  if (VNOTE.raw) { VNOTE.raw.getTracks().forEach((t) => t.stop()); VNOTE.raw = null; }
  if (VNOTE.out) { VNOTE.out.getTracks().forEach((t) => t.stop()); VNOTE.out = null; }
  VNOTE.rec = null;
  VNOTE.busy = false;
  if (VNOTE.timer) { clearInterval(VNOTE.timer); VNOTE.timer = null; }
}

async function vnoteDelete(path) {
  if (!path) return;
  try {
    await fetch(SUPABASE_URL + '/storage/v1/object/voice/' + path, {
      method: 'DELETE',
      headers: { apikey: KEY, Authorization: 'Bearer ' + KEY, 'Content-Type': 'application/json' },
      body: '{}',
    });
  } catch (e) { }
}

function vnoteBubble(media) {
  if (!media) return '';
  return `<div class="vnote"><audio controls preload="none" src="${esc(media)}"></audio></div>`;
}

function mediaPathFromUrl(url) {
  const i = String(url || '').indexOf('/object/public/voice/');
  return i === -1 ? '' : String(url).slice(i + '/object/public/voice/'.length);
}

function viewEvent() {
  const e = S.event;
  if (!e) return `${header()}<div class="empty">مفيش حدث</div>${nav()}`;
  const live = e.phase === 'live';
  const mins = Math.max(0, Math.round((e.seconds || 0) / 60));
  const hist = S.eventHist || [];
  return `${header()}
  <div class="sec-title"><h2>حدث الليلة</h2><span class="more">كل يوم ٩ بالليل</span></div>
  <div class="card" style="text-align:center">
    <div style="font-size:32px">${live ? ic('flame',30) : ic('candle',30)}</div>
    <div style="font-weight:800;font-size:20px;margin-top:4px">${esc(e.title)}</div>
    <div class="small muted" style="margin-top:6px">${esc(e.blurb)}</div>
    <div class="tiny ${live ? 'gold' : 'muted'}" style="margin-top:8px">${live ? 'فاضل ' + mins + ' دقيقة' : e.phase === 'soon' ? 'بيبدأ بعد ' + mins + ' دقيقة' : 'خلص — النتايج تحت'}</div>
    ${e.joined ? `<div class="pill t-ok" style="margin-top:10px">نقطتك ${Math.round(e.score || 0)}</div>` : ''}
  </div>

  ${!e.joined && live ? `<button class="btn primary" style="margin-top:12px;width:100%" data-act="event-join">ادخل الحدث ببلاش</button>` : ''}

  ${e.joined && live && !e.finished ? `
    <div class="card" style="margin-top:14px;border-color:rgba(232,189,104,.35)">
      <div class="between"><span class="tiny muted">الجولة ${e.round} من ${e.rounds}</span><span class="tiny gold">كل قرار ليه تمن</span></div>
      <div style="font-weight:800;font-size:16px;margin-top:8px;line-height:1.5">${esc(e.prompt || '')}</div>
      <div class="acts" style="margin-top:12px">
        ${(e.options || []).map((label, i) => `<button class="btn ghost" data-act="event-choose" data-idx="${i}">${esc(label)}</button>`).join('')}
      </div>
    </div>` : ''}

  ${e.joined && e.finished ? `<div class="card" style="margin-top:14px;text-align:center">
    <div style="font-size:26px">🏁</div>
    <div style="font-weight:800;margin-top:6px">خلصت الجولات — نتيجتك ${Math.round(e.score || 0)}</div>
    <div class="tiny muted" style="margin-top:6px">الجوايز بتنزل ٩:٣٠ لأول ٣</div>
  </div>` : ''}

  ${hist.length ? `<div class="sec-title"><h2>قراراتك</h2></div>
  <div class="list">${hist.map((h) => `<div class="item">
    <div class="rank">${h.round}</div>
    <div class="grow"><div class="t" style="white-space:normal">${esc(h.label)}</div></div>
    <div class="end ${h.delta >= 0 ? 'gold' : 'red'}" style="font-weight:800">${h.delta >= 0 ? '+' : ''}${Math.round(h.delta)}</div>
  </div>`).join('')}</div>` : ''}

  <div class="sec-title"><h2>الترتيب في الحدث</h2></div>
  <div class="list">
    ${S.eventRows.length ? S.eventRows.map((r, i) => `<div class="item${r.mine ? ' me' : ''}">
      <div class="rank">${i === 0 ? '🥇' : i === 1 ? '🥈' : i === 2 ? '🥉' : i + 1}</div>
      <div class="grow"><div class="t">${esc(r.name)}${r.mine ? ' (انت)' : ''}</div></div>
      <div class="end gold" style="font-weight:800">${Math.round(r.score)}</div>
    </div>`).join('') : `<div class="empty"><span class="em">🎯</span>محدش دخل لسه — كن أول واحد</div>`}
  </div>
  <p class="tiny muted" style="margin-top:12px">كل جولة قرار، وكل قرار ليه تمن: فلوس، صحة، فضيحة، أو حبس. اللي بيقرر بسرعة وبذكاء بياخد أكتر.</p>
  ${nav()}`;
}

async function loadBoard(kind) {
  const k = kind || S.board.kind || 'rich';
  const r = await authed('al_board', { p_kind: k });
  S.me = r.me;
  S.board = { kind: r.kind || k, rows: r.rows || [] };
}

async function loadChat() {
  const r = await authed('al_chat_list', {});
  S.me = r.me;
  S.chat = r.messages || [];
}
async function loadDMs() {
  const r = await authed('al_dm_threads', {});
  S.me = r.me;
  S.dms = r.threads || [];
  S.dmUnread = Number(r.unread || 0);
}

function chatHTML() {
  if (!S.chat.length) return '<div class="empty tiny" style="padding:14px">لسه محدش اتكلم — ابدأ انت</div>';
  return S.chat.map((m) => `<div class="chat-row${S.me && m.player_id === S.me.id ? ' mine' : ''}">
    <b>${esc(m.name)}${m.npc ? ' <span class="pill" style="font-size:9px;padding:1px 6px">ساكن</span>' : ''}</b><span>${esc(m.body)}${vnoteBubble(m.media)}</span><i>${clock(m.created_at)}</i></div>`).join('');
}

async function sheetDM(id) {
  const route = location.hash, version = renderVersion;
  const r = await authed('al_dm_list', { p_other_id: Number(id) });
  S.me = r.me;
  if (location.hash !== route || renderVersion !== version) return;
  const o = r.other;
  const body = (msgs) => msgs.length
    ? msgs.map((m) => `<div class="chat-row${m.mine ? ' mine' : ''}"><span>${esc(m.body)}${vnoteBubble(m.media)}</span><i>${clock(m.created_at)}</i></div>`).join('')
    : '<div class="empty tiny" style="padding:14px">مفيش رسايل — ابدأ انت</div>';
  openSheet(`
    <div class="row" style="margin-bottom:10px">
      <div class="av" style="width:44px;height:44px;border-radius:50%;overflow:hidden;background:none">${avatarSVG(o.id, 44)}</div>
      <div class="grow"><h3>${esc(o.name)}</h3><div class="tiny muted">${esc(o.job || '')}</div></div>
    </div>
    <div id="dmbox" class="chatbox">${body(r.messages || [])}</div>
    <div id="vnote-bar" class="vnotebar"></div>
    <form id="f-dm" class="chatform" data-other="${o.id}">
      <input name="body" placeholder="اكتب رسالة…" maxlength="400" autocomplete="off">
      <button class="btn sm primary" type="submit">ابعت</button>
    </form>`);
  paintVnote();
  const f = document.querySelector('#f-dm');
  f.addEventListener('submit', async (e) => {
    e.preventDefault();
    const v = f.body.value.trim();
    if (!v) return;
    const b = f.querySelector('button'); b.disabled = true;
    try {
      await authed('al_dm_send', { p_to_id: Number(f.dataset.other), p_body: v });
      f.body.value = '';
      const again = await authed('al_dm_list', { p_other_id: Number(f.dataset.other) });
      S.me = again.me;
      document.querySelector('#dmbox').innerHTML = body(again.messages || []);
      document.querySelector('#dmbox').scrollTop = 1e6;
      toast('اتبعتت');
    } catch (err) { toast(err.message, true); }
    b.disabled = false;
  });
  document.querySelector('#dmbox').scrollTop = 1e6;
}

async function loadCrimes() {
  const r = await authed('al_crimes_here', {});
  S.me = r.me;
  S.crimes = r.crimes || [];
}
async function loadNotices() {
  const r = await authed('al_notices_list', {});
  S.me = r.me;
  S.notices = r.notices || [];
}

async function loadNPCs() {
  try { const r = await authed('al_npcs_state', {}); S.npcs = r.npcs || []; }
  catch (e) { }
}

const onMapRoute = () => ['', '#/', '#/map'].includes(location.hash);
let mapRefreshBusy = false;
async function refreshMap() {
  if (!S.token || mapRefreshBusy || document.hidden) return;
  const route = location.hash;
  mapRefreshBusy = true;
  try {
    const r = await authed('al_map', {});
    if (location.hash !== route) return;
    applyMap(r);
    await loadNPCs();
    if (location.hash !== route || !onMapRoute()) return;
    paintMap();
    const cnt = $('#pcount');
    if (cnt) cnt.textContent = (S.players.length + 1) + ' في العالم';
    if ($('#plist')) setWhileIdle($('#plist'), peopleHTML());
    const badge = $('.badge');
    if (badge) badge.textContent = S.invites;
  } catch (_) {} finally { mapRefreshBusy = false; }
}
function applyMap(r) {
  S.me = r.me; S.places = r.places || []; S.players = r.players || [];
  if (Number(r.invites_pending || 0) > S.invites && S.invites) toast('وصلتك دعوة جديدة');
  S.invites = Number(r.invites_pending || 0);
}

async function loadMarket() {
  const r = await authed('al_market', {});
  S.me = r.me; S.listings = r.listings || []; S.feed = r.feed || [];
}
async function loadBank() {
  const [r, b, m, t] = await Promise.all([authed('al_ledger', {}), authed('al_bank_state', {}), authed('al_money_state', {}), authed('al_town_ledger', {})]);
  S.town = (t && t.rows) || [];
  S.me = b.me || r.me; S.ledger = r.rows || [];
  S.loanLimit = b.limit; S.loan = b.loan; S.totals = b.totals || { in: 0, out: 0, count: 0 };
  S.money = { cash: m.cash, bank: m.bank, total: m.total };
  if (b.currency && b.currency.symbol) CUR = b.currency;
}
async function loadOrders() {
  const r = await authed('al_orders', {});
  S.me = r.me; S.orders = r.orders || [];
}
async function loadInvites() {
  const r = await authed('al_invites', {});
  S.me = r.me; S.inv = { incoming: r.incoming || [], outgoing: r.outgoing || [] };
  S.invites = S.inv.incoming.length;
}

function stopLoops() {
  clearInterval(S.mapTimer); clearInterval(S.paintTimer); clearInterval(S.meTimer); clearInterval(S.chatTimer);
  S.mapTimer = S.paintTimer = S.meTimer = S.chatTimer = null;
}

/* ---------------- router ---------------- */
const routeTrail = [];
let trailCurrent, goingBack = false;
function currentRoute() { return location.hash || (S.token ? '#/map' : '#/welcome'); }
function showBack() { return !['#/map','#/welcome','#/'].includes(currentRoute()) || routeTrail.length > 0; }
function trackRoute(hash) {
  if (hash === trailCurrent) return;
  if (goingBack) goingBack = false;
  else if (trailCurrent) {
    if (routeTrail.at(-1) === hash) routeTrail.pop();
    else routeTrail.push(trailCurrent);
  }
  trailCurrent = hash;
}
function goAppBack() {
  if (goingBack) return;
  const from = currentRoute();
  let target;
  while (routeTrail.length && (!target || target === from)) target = routeTrail.pop();
  if (!target || target === from) target = S.token ? '#/map' : '#/welcome';
  if (target === from) return;
  goingBack = true; location.hash = target;
}

let renderVersion = 0;
let renderedHash;
let pressUntil = 0;
let pressTarget = null;
function setWhileIdle(node, html) {
  if (!node) return;
  clearTimeout(node._paintTimer);
  if (node._paint === html) return;
  if ((pressTarget && node.contains(pressTarget)) || Date.now() < pressUntil) {
    node._paintTimer = setTimeout(() => { if (node.isConnected) setWhileIdle(node,html); }, 500);
    return;
  }
  node.innerHTML = html;
  node._paint = html;
}
function stageRoute(page) {
  const label = ({map:'الخريطة',market:'السوق',bank:'البنك',orders:'طلباتي',me:'أنا',board:'الترتيب',event:'الحدث',tech:'مركز التكنولوجيا',bl:'السوق السودة',place:'المكان',dms:'الرسايل',invites:'الدعوات',notices:'الإشعارات',voice:'الصوت',signup:'حساب جديد',login:'الدخول'})[page] || 'عالم';
  app().innerHTML = `${header()}<div class="card route-wait" role="status" aria-live="polite"><b>${label}</b><span>لحظة، الصفحة بتفتح…</span></div>${S.token ? nav() : ''}`;
  if (window.scrollY) window.scrollTo(0,0);
}

async function render() {
  if (location.hash.indexOf('#/voice') === -1 && VOICE.room) { voiceLeave(); }
  const hash = currentRoute();
  trackRoute(hash);
  const parts = hash.replace(/^#\//, '').split('/');
  const page = parts[0] || (S.token ? 'map' : 'welcome');

  const revision = ++renderVersion;
  const current = () => revision === renderVersion && hash === (location.hash || (S.token ? '#/map' : '#/welcome'));
  stopLoops();
  if (renderedHash !== hash) { closeSheet(); stageRoute(page); renderedHash = hash; }

  if (!S.token && !['welcome', 'signup', 'login'].includes(page)) {
    app().innerHTML = viewWelcome(); bind(); return;
  }

  try {
    if (page === 'welcome') {
      if (!S.places.length) { try { S.places = await api('al_places_list'); } catch (e) { } }
      if (!current()) return;
      app().innerHTML = viewWelcome(); bind(); return;
    }
    if (page === 'signup') {
      if (!S.jobs) S.jobs = await api('al_jobs_list');
      if (!current()) return;
      app().innerHTML = viewSignup(); bind(); return;
    }
    if (page === 'login') {
      if (!current()) return;
      app().innerHTML = viewLogin(); bind(); return;
    }

    if (page === 'map') {
      // Map and navigation are ready after one request; other cards are independent.
      const r = await authed('al_map', {});
      if (!current()) return;
      applyMap(r);
      app().innerHTML = viewMap(); bind(); paintMap();
      performance.mark('aalam-map-ready');
      maybeIntro();
      S.mapTimer = setInterval(refreshMap, 12000);
      S.paintTimer = setInterval(() => { if (!document.hidden && (S.me?.moving_to || S.players.some(p=>p.moving_to) || S.npcs.some(n=>n.moving_to))) paintMap(); }, 1100);
      const updateCard = (id, make) => { if(current()) setWhileIdle(document.getElementById(id),make()); };
      const npc = loadNPCs().then(() => { if(current()) paintMap(); });
      const card = (load,id,make) => load().then(() => updateCard(id,make)).catch(()=>{});
      Promise.allSettled([
        npc, card(loadEvent,'map-event',eventCard), card(loadMissions,'map-missions',missionsHTML),
        card(loadStory,'map-story',viewStoryCards), card(loadAway,'map-away',awayCard),
        card(loadHome,'map-home',() => S.home && (S.home.late || S.home.homeless) ? homeCard() : ''),
        card(loadWorship,'map-worship',worshipStrip), loadCurrency()
      ]).then(() => { if(current()) { paintMap(); settleDeeds(); } });
      return;
    }
    if (page === 'market') {
      await loadMarket();
      if (!current()) return;
      app().innerHTML = viewMarket(); bind();
      S.meTimer = setInterval(async () => { try { await loadMe(); const c = document.getElementById('mechip'); if (c) c.textContent = money(S.me.balance); } catch (e) { } }, 10000);
      return;
    }
    if (page === 'bank') {
      await loadBank();
      if (!current()) return;
      app().innerHTML = viewBank(); bind();
      return;
    }
    if (page === 'orders') {
      await loadOrders();
      if (!current()) return;
      app().innerHTML = viewOrders(); bind();
      return;
    }
    if (page === 'me') {
      await Promise.allSettled([loadMe(),loadHome(),loadWorship()]);
      if (!current()) return;
      app().innerHTML = viewMe(); bind();
      S.meTimer = setInterval(async () => {
        try {
          await loadMe();
          const b = document.getElementById('workbtn');
          if (b) {
            if (S.me.can_work) { b.disabled = false; b.className = 'btn sm primary'; b.textContent = 'اشتغل'; }
            else if (S.me.work_ready_at) { b.textContent = 'استنى ' + secsLeft(S.me.work_ready_at) + 'ث'; }
          }
          const c = document.getElementById('mechip'); if (c) c.textContent = money(S.me.balance);
        } catch (e) { }
      }, 4000);
      return;
    }
    if (page === 'invites') {
      await loadInvites();
      if (!current()) return;
      app().innerHTML = viewInvites(); bind();
      return;
    }
    if (page === 'event') {
      await loadEvent();
      if (!current()) return;
      app().innerHTML = viewEvent(); bind();
      return;
    }
    if (page === 'board') {
      await loadBoard(parts[1] || S.board.kind);
      if (!current()) return;
      app().innerHTML = viewBoard(); bind();
      return;
    }
    if (page === 'bl') {
      await loadBL();
      if (!current()) return;
      app().innerHTML = viewBL(); bind();
      return;
    }
    if (page === 'tech') {
      await loadTech();
      if (!current()) return;
      app().innerHTML = viewTech(); bind();
      return;
    }
    if (page === 'voice') {
      if (!S.places || !S.places.length) { try { const m = await authed('al_map', {}); S.places = m.places || []; S.me = m.me; } catch (e) { } }
      const r = await authed('al_voice_list', {});
      S.me = r.me; S.voiceList = r;
      const code = new URLSearchParams(location.search).get('v');
      if (code && /^[a-z0-9]{6}$/i.test(code)) S.voiceLinkCode = code.toUpperCase();
      if (!current()) return;
      app().innerHTML = viewVoice(); bind();
      if (!VOICE.timer && VOICE.room) VOICE.timer = setInterval(() => voicePollOnce().catch(() => { }), 1200);
      return;
    }
    if (page === 'dms') {
      await loadDMs();
      if (!current()) return;
      app().innerHTML = viewDMs(); bind();
      return;
    }
    if (page === 'notices') {
      await loadNotices();
      if (!current()) return;
      app().innerHTML = viewNotices(); bind();
      return;
    }
    if (page === 'place') {
      if (!S.places.length) await refreshMap();
      await Promise.allSettled([loadMe(),loadChat(),loadNPCs(),
        parts[1] === 'police' && loadCrimes(),
        (isWorshipPlace(parts[1]) || parts[1] === 'kuttab') && loadWorship(),
        isWorshipPlace(parts[1]) && loadWActs(),
        parts[1] === 'kuttab' && loadKuttab(),
        parts[1] === 'clothes' && loadClothes()]);
      if (!current()) return;
      app().innerHTML = viewPlace(parts[1]); bind(); paintVnote();
      S.chatTimer = setInterval(async () => {
        try {
          const r = await authed('al_chat_list', {});
          S.chat = r.messages || [];
          const box = document.getElementById('chatbox');
          if (current() && box) setWhileIdle(box,chatHTML());
        } catch (e) { }
      }, 12000);
      return;
    }
    if (!current()) return;
    app().innerHTML = viewMap(); bind();
  } catch (e) {
    if (!current()) return;
    if (/الجلسة انتهت|سجّل دخول/.test(e.message)) { hardLogout(); return; }
    app().innerHTML = `${header()}<div class="card" style="margin-top:20px;text-align:center">
      <div style="font-size:24px">⚠️</div><div style="margin-top:8px">${esc(e.message)}</div>
      <button class="btn ghost" style="margin-top:14px" onclick="location.reload()">جرّب تاني</button></div>${S.token ? nav() : ''}`;
  }
}

/* ---------------- events ---------------- */
function bind() {
  const root = app();
  try { swapEmojiIcons(root); } catch (e) { }
  if (root._bound === root.firstElementChild) return;
  root._bound = root.firstElementChild;
  root.querySelectorAll('[data-nav]').forEach((n) => n.addEventListener('click', () => { location.hash = n.dataset.nav; }));

  const su = root.querySelector('#f-signup');
  if (su) {
    su.querySelectorAll('[data-job]').forEach((b) => b.addEventListener('click', () => {
      su.querySelectorAll('[data-job]').forEach((x) => x.classList.remove('on'));
      b.classList.add('on');
      su.querySelector('input[name=job]').value = b.dataset.job;
    }));
    su.addEventListener('submit', doSignup);
  }
  const vc = root.querySelector('#f-vcode');
  if (vc) vc.addEventListener('submit', async (e) => {
    e.preventDefault();
    const b = vc.querySelector('button[type=submit]');
    b.disabled = true;
    try {
      const code = vc.code.value.trim().toUpperCase();
      const r = await authed('al_voice_join_code', { p_code: code });
      if (!vc.isConnected) return;
      S.voiceCode = code;
      sheetVoiceConsent(r.room_id, r.name, code);
      b.disabled = false;
    } catch (err) { toast(err.message, true); b.disabled = false; }
  });
  const vf = root.querySelector('#f-voice');
  if (vf) vf.addEventListener('submit', async (e) => {
    e.preventDefault();
    const b = vf.querySelector('button[type=submit]');
    b.disabled = true;
    try {
      const r = await authed('al_voice_create', { p_name: vf.name.value.trim() });
      if (!vf.isConnected) return;
      S.voiceCode = r.code;
      sheetVoiceConsent(r.id, vf.name.value.trim(),r.code);
      const lst = await authed('al_voice_list', {});
      S.voiceList = lst; S.me = lst.me;
      if (vf.isConnected) { app().innerHTML = viewVoice(); bind(); }
    } catch (err) { toast(err.message, true); b.disabled = false; }
  });
  const pf = root.querySelector('#f-proj');
  if (pf) pf.addEventListener('submit', async (e) => {
    e.preventDefault();
    const b = pf.querySelector('button[type=submit]');
    b.disabled = true;
    try {
      const r = await authed('al_proj_post', {
        p_title: pf.title.value.trim(), p_brief: pf.brief.value.trim(),
        p_budget: Number(pf.budget.value), p_hours: Number(pf.hours.value) || 6,
      });
      S.me = r.me;
      toast('المشروع اتنشر والفلوس اتحجزت');
      await loadTech();
      if (pf.isConnected) { app().innerHTML = viewTech(); bind(); }
    } catch (err) { toast(err.message, true); b.disabled = false; }
  });
  const ch = root.querySelector('#f-chat');
  if (ch) ch.addEventListener('submit', async (e) => {
    e.preventDefault();
    const v = ch.body.value.trim();
    if (!v) return;
    const b = ch.querySelector('button'); b.disabled = true;
    try {
      await authed('al_chat_send', { p_body: v });
      ch.body.value = '';
      await loadChat();
      const box = document.getElementById('chatbox');
      if (box) { box.innerHTML = chatHTML(); box.scrollTop = 1e6; }
    } catch (err) { toast(err.message, true); }
    b.disabled = false;
  });

  const li = root.querySelector('#f-login');
  if (li) li.addEventListener('submit', doLogin);

  const tr = root.querySelector('#f-transfer');
  if (tr) tr.addEventListener('submit', async (e) => {
    e.preventDefault();
    const b = tr.querySelector('button[type=submit]'); b.disabled = true;
    try {
      const r = await authed('al_transfer', {
        p_to_phone: tr.phone.value.trim(),
        p_amount: Number(tr.amount.value),
        p_note: tr.note.value.trim(),
      });
      S.me = r.me;
      toast('حوّلت ' + money(r.amount) + ' لـ ' + r.to);
      await loadBank(); if (tr.isConnected) render();
    } catch (err) { toast(err.message, true); b.disabled = false; }
  });

  const bm = root.querySelector('#f-bankmove');
  if (bm) bm.querySelectorAll('button[data-dir]').forEach((btn) => btn.addEventListener('click', async (e) => {
    e.preventDefault();
    const amt = Number(bm.amount.value);
    if (!amt || amt <= 0) { toast('اكتب مبلغ', true); return; }
    btn.disabled = true;
    try {
      await act('bank-move', { dataset: { amount: String(amt), dir: btn.dataset.dir } });
    } catch (err) { toast(err.message, true); }
    btn.disabled = false;
  }));

  const lf = root.querySelector('#f-loan');
  if (lf) lf.addEventListener('submit', async (e) => {
    e.preventDefault();
    const b = lf.querySelector('button[type=submit]'); b.disabled = true;
    try {
      const r = await authed('al_borrow', { p_amount: Number(lf.amount.value) });
      S.me = r.me;
      toast('خدت السلفة — سدّدها خلال ٣ أيام');
      await loadBank(); if (lf.isConnected) render();
    } catch (err) { toast(err.message, true); b.disabled = false; }
  });

}

const busyActions = new Set();
const QUICK = new Set(['back','sound-off','place-sheet','away-close','event-open','offer','voice-open','tech-open','bl-open','enter','sell','buy','logout','voice-join','voice-retry']);
const releasePress = () => { pressTarget = null; pressUntil = Date.now() + 400; };
document.addEventListener('pointerdown', e => { pressTarget = e.target; pressUntil = Date.now() + 500; },true);
document.addEventListener('pointerup', releasePress,true);
document.addEventListener('pointercancel', releasePress,true);
document.addEventListener('click', async (e) => {
  const cl = e.target.closest('#sheet [data-close]');
  if (cl) { closeSheet(); return; }
  const b = e.target.closest('#app [data-act],#sheet [data-act]');
  if (b) {
    e.preventDefault();
    const name = b.dataset.act;
    const key = [location.hash,name,...Object.values(b.dataset)].join('|');
    if (busyActions.has(key)) return;
    const waiting = !QUICK.has(name);
    if (waiting) { busyActions.add(key); b.setAttribute('aria-busy','true'); toast('لحظة، بننفّذ…'); }
    try { await act(name,b); }
    finally { busyActions.delete(key); b.removeAttribute('aria-busy'); }
    return;
  }
  const pl = e.target.closest('#mapbox [data-player],#app .item[data-player]');
  if (pl?.dataset.player) { sheetPlayer(pl.dataset.player); return; }
  const mp = e.target.closest('#mapbox [data-place]');
  if (mp) sheetPlace(mp.dataset.place);
});
document.addEventListener('submit', (e) => {
  if (e.target.matches('#app form,#sheet form')) toast('لحظة، بننفّذ…');
},true);
document.addEventListener('submit', async (e) => {
  if (e.target.id !== 'f-sell') return;
  e.preventDefault();
  const f = e.target;
  const btn = f.querySelector('button[type=submit]'); btn.disabled = true;
  try {
    await authed('al_list_item', {
      p_title: f.title.value.trim(),
      p_details: f.details.value.trim(),
      p_price: Number(f.price.value),
    });
    if (!f.isConnected) return;
    closeSheet();
    toast('اتعرضت في السوق 🏷️');
    const route = location.hash, version = renderVersion;
    await loadMarket(); if (route === location.hash && version === renderVersion) render();
  } catch (err) { toast(err.message, true); btn.disabled = false; }
});

window.addEventListener('hashchange', render);
window.addEventListener('DOMContentLoaded', () => { stopPlaceAudio(); render(); }, {once:true});
