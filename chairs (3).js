/* عالم — كراسي الوظايف */
const API = 'https://tyolsxitrjjbtmaguolv.supabase.co/rest/v1/rpc/';
const KEY = 'sb_publishable_TMiJ-fSauhFErc7zKwDmMw_N6FLi7nn';
const TOKEN = localStorage.getItem('aalam_token') || null;
const $ = (s) => document.querySelector(s);
const app = () => $('#app');
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const nf = new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 });
const fmt = (n) => nf.format(Number(n || 0));
const money = (n) => fmt(n) + ' دولاجنيه';

let S = { data: null, tab: 'jobs', board: null, bots: null, busy: false, until: {} };

async function api(fn, body = {}) {
  const r = await fetch(API + fn, {
    method: 'POST',
    headers: { apikey: KEY, Authorization: 'Bearer ' + KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const txt = await r.text();
  let d = null; try { d = txt ? JSON.parse(txt) : null; } catch (e) { }
  if (!r.ok) throw new Error((d && (d.message || d.hint)) || 'حصلت مشكلة');
  return d;
}
const authed = (fn, body = {}) => api(fn, { p_token: TOKEN, ...body });

function toast(m, err) {
  const el = $('#toast'); el.textContent = m; el.className = 'toast' + (err ? ' err' : '');
  el.hidden = false; clearTimeout(el._t); el._t = setTimeout(() => { el.hidden = true; }, err ? 4600 : 2600);
}
function sheet(html) {
  const sh = $('#sheet');
  sh.innerHTML = `<div class="scrim" data-close="1"></div><div class="body"><div class="grab"></div>${html}</div>`;
  sh.hidden = false;
}
function closeSheet() { $('#sheet').hidden = true; $('#sheet').innerHTML = ''; }

const left = (sec) => {
  sec = Math.max(0, Math.floor(sec));
  const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = sec % 60;
  return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(s).padStart(2, '0');
};

function jobIcon(k) { return ({ doctor: '🏥', judge: '⚖️', police: '🚓', pharmacist: '💊', teacher: '📚', driver: '🚐' })[k] || '💼'; }

function header(me) {
  return `<div class="hdr">
    <a class="iconbtn" href="./" title="رجوع">←</a>
    <div class="brand"><span class="dot"></span>كراسي الوظايف</div>
    <div class="spacer"></div>
    <div class="chip">🪙 <span class="amt">${fmt(me.balance)}</span></div>
  </div>`;
}

function meCard(me, d) {
  const seat = me.seat;
  return `<div class="card" style="padding:13px 14px">
    <div class="between">
      <div><b style="font-size:15px">${esc(me.name)}</b>
        <div class="tiny muted">${esc(me.job_title || '')}${seat ? ' · مقعد رقم ' + seat.seat_no : ' · من غير مقعد'}</div>
      </div>
      <div style="text-align:left">
        <div class="pill t-rich">${fmt(me.seat_score)} نقطة</div>
        <div class="tiny muted" style="margin-top:4px">سمعة ${me.rep}</div>
      </div>
    </div>
    ${seat ? `<div class="okbox">قاعد على مقعد <b>${esc(seat.job_title)}</b> رقم ${seat.seat_no} — دخلك اليومي ${money(seat.income)}.
      إنذاراتك: <b class="${seat.warnings ? 'red' : 'green'}">${seat.warnings} من ٣</b>.
      ${seat.warnings >= 2 ? 'إنذار واحد كمان والمقعد بيطير.' : ''}</div>`
      : (me.seat_job ? `<div class="warnbox">شغلك الحالي (${esc(me.job_title)}) بقى بمقعد — وانت مش قاعد على مقعد، فبتقبض ٤٠٪ بس.
          خلّص المسار واقعد على مقعد عشان تقبض ${money(me.daily_income)} كاملة.</div>`
        : `<div class="tiny muted" style="margin-top:8px">مفيش مقعد ليك. تقدر تبدأ مسار أي وظيفة من تحت.</div>`)}
    <div class="between tiny muted" style="margin-top:10px">
      <span>إجمالي المقاعد: ${d.total_taken} من ${d.total_seats}</span>
      <span>${d.total_seats - d.total_taken} مقعد فاضي</span>
    </div>
  </div>`;
}

function jobCard(j, me) {
  const pct = Math.round((j.taken / j.seats) * 100);
  const mine = j.my_seat ? ' mine' : '';
  let status = '', cta = '';
  const p = j.my_path;
  if (j.my_seat) {
    status = `<div class="kv"><span>حالتك</span><b class="gold">قاعد على مقعد ${j.my_seat.seat}</b></div>
      <div class="kv"><span>إنذاراتك</span><b class="${j.my_seat.warnings ? 'red' : 'green'}">${j.my_seat.warnings} من ٣</b></div>`;
    cta = `<button class="btn ghost sm" data-act="open" data-job="${j.key}">تفاصيل المقعد</button>`;
  } else if (j.my_queue) {
    const q = j.my_queue;
    status = `<div class="kv"><span>في الطابور</span><b>${q.status === 'offered' ? 'مقعد معروض عليك!' : 'رقم ' + q.rank}</b></div>`;
    cta = q.status === 'offered'
      ? `<button class="btn primary sm" data-act="claim" data-job="${j.key}">اقعد على المقعد (${q.seconds_left != null ? '<span class="timer" data-until="' + q.offered_until + '">' + left(q.seconds_left) + '</span>' : ''})</button>`
      : `<button class="btn ghost sm" data-act="open" data-job="${j.key}">شوف الطابور</button>`;
  } else if (p && !p.done) {
    status = `<div class="kv"><span>مساره</span><b>${esc(p.title)} · ${p.ticks}/${p.need_ticks}</b></div>
      <div class="kv"><span>ناقصك</span><b>${p.missing_money ? fmt(p.missing_money) + ' جنيه' : 'فلوس ✓'} · ${p.missing_points ? p.missing_points + ' نقطة' : 'نقط ✓'}</b></div>`;
    cta = `<button class="btn primary sm" data-act="open" data-job="${j.key}">كمّل المسار</button>`;
  } else if (p && p.done) {
    status = `<div class="kv"><span>المسار</span><b class="green">خلّصته — انت في الطابور</b></div>`;
    cta = j.free > 0 ? `<button class="btn primary sm" data-act="claim" data-job="${j.key}">اقعد على مقعد فاضي</button>`
      : `<button class="btn ghost sm" data-act="open" data-job="${j.key}">مفيش مقعد فاضي — شوف الطابور</button>`;
  } else {
    status = `<div class="kv"><span>الطابور</span><b>${j.queue_len} واحد مستني</b></div>
      <div class="kv"><span>أول المسار</span><b>${j.needs_path ? 'ثانوية عامة / كلية' : 'مفيش مسار — ادخل على طول'}</b></div>`;
    cta = j.needs_path
      ? `<button class="btn primary sm" data-act="open" data-job="${j.key}">ابدأ المسار</button>`
      : `<button class="btn primary sm" data-act="claim" data-job="${j.key}">اقعد على مقعد</button>`;
  }
  return `<div class="jobcard${mine}" >
    <div class="between">
      <div class="jt">${jobIcon(j.key)} ${esc(j.title)}</div>
      <div class="pill t-rich">${fmt(j.income)} / يوم</div>
    </div>
    <div class="seatbar"><i style="width:${pct}%"></i><b></b></div>
    <div class="between tiny muted"><span>${j.taken} من ${j.seats} مقاعد</span>
      <span class="${j.free ? 'green' : ''}">${j.free ? 'فاضي ' + j.free : 'كامل'}</span></div>
    ${status}
    <div class="row" style="margin-top:9px">${cta}</div>
  </div>`;
}

function viewJobs(d) {
  return `${header(d.me)}${meCard(d.me, d)}
    <div class="sec-title"><h2>المقاعد</h2><span class="more">${d.jobs.length} وظيفة</span></div>
    ${d.jobs.map((j) => jobCard(j, d.me)).join('')}
    <p class="tiny muted" style="text-align:center;margin-top:16px">الترتيب علني. اللي فوق بيتعرض للسحب قدام الكل — وإنذار واحد زيادة بيطير المقعد.</p>`;
}

function viewQueue(d) {
  const rows = d.jobs.filter((j) => j.my_queue || j.queue_len).map((j) => `
    <div class="card" style="padding:13px">
      <div class="between"><b>${jobIcon(j.key)} ${esc(j.title)}</b>
        <span class="pill">${j.free ? 'فاضي ' + j.free : 'كامل'}</span></div>
      ${j.my_queue ? `<div class="okbox">انت رقم <b>${j.my_queue.rank}</b> بنتيجة <b>${j.my_queue.score}</b>
        ${j.my_queue.status === 'offered' ? ' — <b class="gold">مقعد معروض عليك!</b> <span class="timer" data-until="' + j.my_queue.offered_until + '"></span>' : ''}</div>` : ''}
      <div class="list" style="margin-top:8px">
        ${(j.queue_top || []).map((q, i) => `<div class="kv"><span>${i + 1}. ${esc(q.name)}${q.me ? ' (انت)' : ''}</span><b>${q.score} نقطة</b></div>`).join('') || '<div class="tiny muted">مفيش حد في الطابور</div>'}
      </div>
      ${j.my_queue && j.my_queue.status === 'offered' ? `<button class="btn primary sm" style="margin-top:9px" data-act="claim" data-job="${j.key}">اقعد على المقعد دلوقتي</button>` : ''}
    </div>`).join('');
  return `${header(d.me)}${meCard(d.me, d)}
    <div class="sec-title"><h2>الطابور</h2><span class="more">بالنقاط مش بالأقدمية</span></div>
    ${rows || '<div class="empty"><span class="em">⏳</span>انت مش في طابور. خلّص مسار وظيفة الأول.</div>'}`;
}

function viewBoard(d) {
  const b = S.board;
  if (!b) return `<div class="empty">بيحمّل…</div>`;
  return `${header(d.me)}
    <div class="sec-title"><h2>الترتيب العلني</h2><span class="more">كل الناس شايفة</span></div>
    ${b.jobs.map((j) => `<div class="card" style="padding:13px">
      <div class="between"><b>${jobIcon(j.key)} ${esc(j.title)}</b><span class="pill t-rich">${fmt(j.income)} / يوم</span></div>
      <div class="list" style="margin-top:8px">
        ${j.holders.map((h) => `<div class="kv"><span>كرسي ${h.seat}: ${esc(h.name)}</span>
          <b class="${h.warnings ? 'red' : 'muted'}">${h.warnings ? 'إنذار ' + h.warnings + '/٣' : 'سليم'}</b></div>`).join('')}
      </div>
      ${j.queue.length ? `<div class="tiny muted" style="margin-top:8px">طابور: ${j.queue.map((q) => esc(q.name) + ' (' + q.score + ')').join(' · ')}</div>` : ''}
    </div>`).join('')}`;
}


function viewBots(d) {
  const b = S.bots;
  if (!b) return `<div class="empty">بيحمّل…</div>`;
  return `${header(d.me)}
    <div class="sec-title"><h2>سكان البلد</h2><span class="more">${b.bots.length} بوت نشيط</span></div>
    ${b.bots.map((n) => `<div class="card" style="padding:12px;margin-top:9px">
      <div class="between"><b>${esc(n.name)}</b><span class="pill">${esc(n.style || '')}</span></div>
      <div class="tiny muted" style="margin-top:4px">${esc(n.persona || '')}</div>
      <div class="kv" style="margin-top:6px"><span>مكانه</span><b>${esc(n.moving_to ? 'رايح ' + n.place : n.place)}</b></div>
      <div class="kv"><span>هدفه</span><b>${esc(n.goal || '—')}</b></div>
      <div class="kv"><span>مقعد</span><b class="${n.seat ? 'gold' : 'muted'}">${n.seat ? 'قاعد على مقعد' : 'من غير مقعد'}</b></div>
    </div>`).join('')}
    <div class="sec-title"><h2>أخبار البلد</h2><span class="more">من البوتات</span></div>
    <div class="card">${(b.news || []).map((l) => `<div class="logrow">
      <span class="t">${new Date(l.ts).toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' })}</span>
      <span>${esc(l.text)}</span></div>`).join('') || '<div class="empty">لسه مفيش أخبار</div>'}</div>`;
}

function viewLog(d) {
  return `${header(d.me)}
    <div class="sec-title"><h2>اللي بيحصل في الكراسي</h2><span class="more">آخر ٢٥ حدث</span></div>
    <div class="card">${(d.log || []).map((l) => `<div class="logrow">
      <span class="t">${new Date(l.ts).toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' })}</span>
      <span>${esc(l.text)}</span></div>`).join('') || '<div class="empty">لسه مفيش حاجة</div>'}</div>`;
}

function stageNeed(p) {
  const bits = [];
  if (p.need_money > 0) bits.push(`<span class="${p.missing_money ? 'bad' : 'ok'}">${p.missing_money ? 'ناقصك ' + fmt(p.missing_money) + ' جنيه' : 'الفلوس تمام (' + fmt(p.need_money) + ')'}</span>`);
  if (p.need_points > 0) bits.push(`<span class="${p.missing_points ? 'bad' : 'ok'}">${p.missing_points ? 'ناقصك ' + p.missing_points + ' نقطة' : 'النقط تمام (' + p.need_points + ')'}</span>`);
  if (p.need_ticks > 1) bits.push(`<span>${p.ticks} من ${p.need_ticks}</span>`);
  if (p.tick_hours > 0) bits.push(`<span class="${p.wait_seconds > 0 ? 'bad' : 'ok'}">${p.wait_seconds > 0 ? 'استنى ' + left(p.wait_seconds) : 'جاهز'}</span>`);
  return bits.join('');
}

function jobSheet(j) {
  const p = j.my_path;
  let body = '';
  if (j.my_seat) {
    body = `<div class="okbox">قاعد على كرسي رقم <b>${j.my_seat.seat}</b> في ${esc(j.title)}.
      إنذاراتك <b>${j.my_seat.warnings} من ٣</b>. الغياب يوم، أو وشاية، أو إفلاس، أو السوق السوداء = إنذار.
      ٣ إنذارات = المقعد بيطير (سجن أو إفلات).</div>
      <div class="kv" style="margin-top:8px"><span>دخلك اليومي</span><b>${money(j.income)}</b></div>
      <div class="kv"><span>بتقبض في الوردية</span><b>${money(j.income / 4)} × ٤ ورديات</b></div>
      <button class="btn red" style="margin-top:12px" data-act="quit" data-job="${j.key}">اسيب المقعد بإيدي</button>`;
  } else if (p && !p.done) {
    body = `<div class="need" style="margin-bottom:6px">${stageNeed(p)}</div>
      ${p.stages.map((s) => `<div class="stage ${s.state}">
        <div class="num">${s.state === 'done' ? '✓' : s.stage}</div>
        <div style="flex:1"><div class="st">${esc(s.title)}</div>
        <div class="sd">${esc(s.note || '')}</div></div></div>`).join('')}
      <div class="row" style="margin-top:12px;gap:8px">
        <button class="btn primary" data-act="tick" data-job="${j.key}" ${p.missing_money || p.missing_points || p.wait_seconds > 0 ? 'disabled' : ''}>
          ${p.need_ticks > 1 ? 'قدّم (' + fmt(p.need_money) + ')' : 'خلّص المرحلة (' + fmt(p.need_money) + ')'}</button>
        ${p.rush_price ? `<button class="btn ghost" data-act="rush" data-job="${j.key}">سرّعها بفلوس (${fmt(p.rush_price)})</button>` : ''}
      </div>
      <p class="tiny muted" style="margin-top:8px">كل خطوة بتتخصم فورًا ومفيش رجوع. لو اتأخرت، اللي بعدك بيسبقك في الطابور.</p>`;
  } else if (p && p.done) {
    body = `<div class="okbox">خلّصت المسار كله. انت في طابور ${esc(j.title)} بنتيجة <b>${p.my_points}</b> نقطة${j.my_queue ? ' — ترتيبك ' + j.my_queue.rank : ''}.</div>
      ${j.free > 0 ? `<button class="btn primary" style="margin-top:12px" data-act="claim" data-job="${j.key}">اقعد على مقعد فاضي (${j.free} متاح)</button>`
        : `<div class="warnbox">مفيش مقعد فاضي دلوقتي. أول ما يفضى، المقعد بيتعرض على اللي فوق في الطابور — ومعه ٣٠ دقيقة بس.</div>`}`;
  } else {
    body = `<div class="tiny muted">المسار: ${j.needs_path ? '٥ مراحل على الأقل، كل مرحلة ليها فلوس ونقط ووقت.' : 'مفيش مسار — المقعد مفتوح لأي حد.'}</div>
      ${j.needs_path ? `<button class="btn primary" style="margin-top:12px" data-act="start" data-job="${j.key}">ابدأ مسار ${esc(j.title)}</button>` : ''}
      ${j.free > 0 ? `<button class="btn ${j.needs_path ? 'ghost' : 'primary'}" style="margin-top:8px" data-act="claim" data-job="${j.key}">اقعد على مقعد فاضي (${j.free} متاح)</button>` : ''}`;
  }
  sheet(`<div class="between"><b style="font-size:17px">${jobIcon(j.key)} ${esc(j.title)}</b><span class="pill t-rich">${fmt(j.income)} / يوم</span></div>
    <div class="tiny muted" style="margin-top:4px">${j.taken} من ${j.seats} مقاعد · ${j.queue_len} في الطابور</div>
    <div class="seatbar"><i style="width:${Math.round(j.taken / j.seats * 100)}%"></i><b></b></div>
    ${body}
    <div class="sec-title"><h2 style="font-size:13.5px">اللي قاعدين</h2></div>
    <div class="list">${j.holders.map((h) => `<div class="kv"><span>كرسي ${h.seat}: ${esc(h.name)}${h.me ? ' (انت)' : ''}</span>
      <b class="${h.warnings ? 'red' : 'muted'}">${h.warnings ? 'إنذار ' + h.warnings + '/٣' : 'سليم'}</b></div>`).join('')}</div>
    <button class="btn ghost" style="margin-top:14px" data-close="1">إغلاق</button>`);
}

function confirmSheet(j, act) {
  const p = j.my_path;
  let title = '', lines = '', warn = '';
  if (act === 'start') {
    title = 'تبدأ مسار ' + j.title + '؟';
    lines = `<div class="kv"><span>أول مرحلة</span><b>ثانوية/كلية</b></div>
      <div class="kv"><span>مصاريف أول مرحلة</span><b>${money((j.my_path || {}).need_money || 0)}</b></div>`;
    warn = 'بعد ما تبدأ مفيش رجوع. الفلوس اللي بتدفعها في المسار مش بترجع.';
  } else if (act === 'tick') {
    title = 'تدفع وتقدّم؟';
    lines = `<div class="kv"><span>التكلفة</span><b class="red">− ${money(p.need_money)}</b></div>
      <div class="kv"><span>رصيدك بعد الدفع</span><b>${money(S.data.me.balance - p.need_money)}</b></div>
      <div class="kv"><span>اللي بتاخده</span><b class="green">${p.ticks + 1} من ${p.need_ticks} في ${esc(p.title)}</b></div>`;
    warn = 'مفيش رجوع بعد التأكيد.';
  } else if (act === 'rush') {
    title = 'تسرّع المرحلة بفلوس؟';
    lines = `<div class="kv"><span>التكلفة</span><b class="red">− ${money(p.rush_price)}</b></div>
      <div class="kv"><span>رصيدك بعد الدفع</span><b>${money(S.data.me.balance - p.rush_price)}</b></div>
      <div class="kv"><span>اللي بتاخده</span><b class="green">المرحلة تخلص فورًا</b></div>`;
    warn = 'مفيش رجوع.';
  } else if (act === 'claim') {
    title = 'تقعد على المقعد؟';
    lines = `<div class="kv"><span>الدخل اليومي</span><b class="green">${money(j.income)}</b></div>
      <div class="kv"><span>الخسارة لو غبت أو جالك ٣ إنذارات</span><b class="red">المقعد بيطير</b></div>`;
    warn = 'الترتيب علني — اللي بعدك في الطابور شايفك.';
  } else if (act === 'quit') {
    title = 'تسيب المقعد؟';
    lines = `<div class="kv"><span>اللي هتخسره</span><b class="red">${money(j.income)} يوميًا + ٨ سمعة</b></div>`;
    warn = 'المقعد هيفضى ويتعرض على اللي بعده في الطابور.';
  }
  sheet(`<b style="font-size:16px">${esc(title)}</b>
    <div style="margin-top:10px">${lines}</div>
    <div class="warnbox">${esc(warn)}</div>
    <div class="row" style="margin-top:14px;gap:8px">
      <button class="btn ghost" data-close="1">لا، رجوع</button>
      <button class="btn primary" data-act="do" data-do="${act}" data-job="${j.key}">أيوه، نفّذ</button>
    </div>`);
}

async function run(act, jobKey) {
  if (S.busy) return;
  S.busy = true;
  const j = S.data.jobs.find((x) => x.key === jobKey);
  try {
    let r;
    if (act === 'claim') r = await authed('al_seat_claim', { p_job: jobKey });
    else if (act === 'quit') r = await authed('al_seat_quit', { p_job: jobKey });
    else r = await authed('al_path_act', { p_job: jobKey, p_action: act });
    toast(r.msg || 'تم');
    closeSheet();
    await load();
  } catch (e) {
    toast(e.message, true);
    await load();
  } finally { S.busy = false; }
}

function render() {
  if (!S.data) return;
  const d = S.data;
  let html = '';
  if (S.tab === 'jobs') html = viewJobs(d);
  else if (S.tab === 'queue') html = viewQueue(d);
  else if (S.tab === 'board') html = viewBoard(d);
  else if (S.tab === 'bots') html = viewBots(d);
  else html = viewLog(d);
  const tabs = [['jobs', 'المقاعد'], ['queue', 'طابوري'], ['board', 'الترتيب'], ['bots', 'البوتات'], ['log', 'السجل']];
  app().innerHTML = html + `<div class="tabs" style="position:fixed;bottom:0;left:0;right:0;max-width:520px;margin:0 auto;background:linear-gradient(0deg,#080b10 70%,rgba(8,11,16,.6));padding:9px 16px calc(9px + env(safe-area-inset-bottom));z-index:30;border-top:1px solid var(--line)">
    ${tabs.map(([k, t]) => `<button class="${S.tab === k ? 'on' : ''}" data-tab="${k}">${t}</button>`).join('')}
  </div>`;
}


async function onTap(e) {
  const tab = e.target.closest('[data-tab]');
  if (tab) {
    S.tab = tab.dataset.tab;
    if (S.tab === 'board') { try { S.board = await api('al_seat_board'); } catch (err) { } }
    if (S.tab === 'bots') { try { S.bots = await api('al_npc_news_list', { p_limit: 30 }); } catch (err) { } }
    render(); return;
  }
  const t = e.target.closest('[data-act],[data-close]');
  if (!t) return;
  if (t.dataset.close) { closeSheet(); return; }
  const act = t.dataset.act, jobKey = t.dataset.job;
  const j = S.data.jobs.find((x) => x.key === jobKey);
  if (act === 'do') { run(t.dataset.do, jobKey); return; }
  if (!j) return;
  if (act === 'open') { jobSheet(j); return; }
  if (act === 'start') {
    if (!j.my_path) {
      const lv = { need_money: 0 };
      sheet(`<b style="font-size:16px">تبدأ مسار ${esc(j.title)}؟</b>
        <div class="tiny muted" style="margin-top:8px">المسار كله فلوس ونقط ووقت. مفيش رجوع بعد ما تبدأ، واللي بيخلص الأول بيقعد.</div>
        <div class="warnbox">الخسارة: الفلوس اللي بتدفعها في المسار مش بترجع، ولو غبت ممكن تخسر ترتيبك.</div>
        <div class="row" style="margin-top:14px;gap:8px"><button class="btn ghost" data-close="1">لا</button>
        <button class="btn primary" data-act="do" data-do="start" data-job="${j.key}">ابدأ</button></div>`);
      return;
    }
  }
  confirmSheet(j, act);
}

async function load() {
  try {
    S.data = await authed('al_seats_state');
  } catch (e) {
    app().innerHTML = `<div class="card" style="margin-top:40px;text-align:center">
      <b>مش عارف أفتح الكراسي</b><div class="muted small" style="margin-top:8px">${esc(e.message)}</div>
      <a class="btn primary" style="margin-top:14px" href="./">ارجع للعبة وسجّل دخول</a></div>`;
    return;
  }
  if (S.tab === 'board') { try { S.board = await api('al_seat_board'); } catch (e) { } }
  render();
}

/* العدادات */
setInterval(() => {
  document.querySelectorAll('[data-until]').forEach((el) => {
    const sec = (new Date(el.dataset.until).getTime() - Date.now()) / 1000;
    el.textContent = sec > 0 ? left(sec) : 'خلص الوقت';
  });
}, 1000);

/* تحديث تلقائي كل ٢٥ ثانية */
setInterval(() => { if (!S.busy && !document.hidden) load(); }, 25000);

document.addEventListener('click', onTap);

if (!TOKEN) {
  app().innerHTML = `<div class="card" style="margin-top:40px;text-align:center"><b>سجّل دخول الأول</b>
    <div class="muted small" style="margin-top:8px">افتح اللعبة وسجّل دخول، وبعدها ارجع للكراسي.</div>
    <a class="btn primary" style="margin-top:14px" href="./">افتح عالم</a></div>`;
} else {
  load();
}
