// ═══════════════════════════════════════════════════════════════
//  js/table-layout.js — محرّك الطاولة والمقاعد المشترك (BEE v1.3)
//  يخدم كل ألعاب الطاولة: طنج (2) · مليون (4–12) · أي لعبة لاحقة.
//
//  القاعدة: اللاعب (أنت) دائمًا أسفل الشاشة في الدوك، وبقية اللاعبين
//  يجلسون على حافة الطاولة موزّعين بالتساوي، بعكس عقارب الساعة.
//  الطاولة مستطيل مدوّر يملأ المنطقة، والمقاسات ثابتة؛ المظهر (الطاولة
//  والإطار) يتبدّل من الثيم فقط:  <html data-skin="ruby" data-frame="silver">
//
//  واجهة الاستعمال (ثابتة، لم تتغيّر):
//    renderTableSeats(containerEl, players, myId, opts)
//    renderTablePlaceholders(containerEl, totalSeats, joinedPlayers, myId)
//  الأسماء القياسية داخل المقعد:
//    .seat > .oav#av_<id> (.face .fr .tring) · .plate (.npill#np_<id> .bal-badge#bal_<id>) · .nbadge#nb_<id>
//  الطاولة نفسها: عنصر #beeTable داخل .table-area (يضبط المحرّك حجمه وموضعه).
// ═══════════════════════════════════════════════════════════════

function tlEsc(s) {
  return String(s ?? '').replace(/[&<>"']/g, ch => ({
    '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'
  }[ch]));
}

// محتوى الصورة: صورة حقيقية لو رفعها اللاعب، وإلا رمزه
function tlAvatarInner(p) {
  if (p && p.photoURL) {
    return `<img src="${tlEsc(p.photoURL)}" alt="" style="width:100%;height:100%;object-fit:cover">`;
  }
  return `<span>${tlEsc(p && p.avatar) || ''}</span>`;
}

// لون خلفية الصورة لو ما فيه صورة (ثابت لكل اسم)
const TL_TINTS = ['#2f6f8f','#6b3f8f','#2e7d57','#8f5a2f','#8f2f4f','#3f5a9f','#7a7a2e','#2f8f86'];
function tlTint(p) {
  const k = String((p && (p.id || p.name)) || '');
  let h = 0; for (let i = 0; i < k.length; i++) h = (h * 31 + k.charCodeAt(i)) >>> 0;
  return TL_TINTS[h % TL_TINTS.length];
}

// ── الثيم (طاولة + إطار) — يُقرأ من التخزين المحلي الآن، ومن المتجر لاحقًا ──
const TL_SKINS = ['ebony','ruby','emerald','sapphire','ivory'];
const TL_FRAMES = ['gold','silver','ember','aurora'];
function beeApplyTableTheme(skin, frame) {
  let s = skin, f = frame;
  try { s = s || localStorage.getItem('bee_table_skin'); f = f || localStorage.getItem('bee_table_frame'); } catch (e) {}
  if (!TL_SKINS.includes(s)) s = 'ebony';
  if (!TL_FRAMES.includes(f)) f = 'gold';
  document.documentElement.dataset.skin = s;
  document.documentElement.dataset.frame = f;
}
beeApplyTableTheme();

// ── المقاسات: تتناسب مع عدد اللاعبين وارتفاع المنطقة ──
function tlSizes(n, H) {
  const cp = H < 450 && n > 8, xs = H < 400 && n > 8;
  const B = (n <= 2 ? 76 : n <= 4 ? 70 : n <= 6 ? 64 : n <= 9 ? 58 : n <= 10 ? 54 : 52) - (cp ? 6 : 0) - (xs ? 4 : 0);
  const sw = Math.max(Math.round(B * .92), xs ? 54 : cp ? 60 : 72);
  return { B, w: Math.round(B * .93), sw, sh: B + (xs ? 18 : cp ? 20 : 28), cp };
}

// ── مسار مراكز المقاعد: مستطيل مدوّر، يبدأ من منتصف الأسفل ثم يمين → أعلى → يسار ──
function tlPath(cx, cy, hw, hh, rc) {
  const seg = [], A = Math.PI / 180;
  const L = (x0, y0, x1, y1) => seg.push({ t: 'l', x0, y0, x1, y1, len: Math.hypot(x1 - x0, y1 - y0) });
  const C = (x, y, a0, a1) => seg.push({ t: 'a', x, y, a0: a0 * A, a1: a1 * A, len: rc * Math.abs(a1 - a0) * A });
  L(cx, cy + hh, cx + hw - rc, cy + hh);               C(cx + hw - rc, cy + hh - rc, 90, 0);
  L(cx + hw, cy + hh - rc, cx + hw, cy - hh + rc);     C(cx + hw - rc, cy - hh + rc, 0, -90);
  L(cx + hw - rc, cy - hh, cx - hw + rc, cy - hh);     C(cx - hw + rc, cy - hh + rc, -90, -180);
  L(cx - hw, cy - hh + rc, cx - hw, cy + hh - rc);     C(cx - hw + rc, cy + hh - rc, -180, -270);
  L(cx - hw + rc, cy + hh, cx, cy + hh);
  const P = seg.reduce((s, e) => s + e.len, 0);
  return { P, at(s) {
    s = ((s % P) + P) % P;
    for (const e of seg) {
      if (s <= e.len) {
        const u = e.len ? s / e.len : 0;
        return e.t === 'l'
          ? { x: e.x0 + (e.x1 - e.x0) * u, y: e.y0 + (e.y1 - e.y0) * u }
          : { x: e.x + rc * Math.cos(e.a0 + (e.a1 - e.a0) * u), y: e.y + rc * Math.sin(e.a0 + (e.a1 - e.a0) * u) };
      }
      s -= e.len;
    }
    return { x: cx, y: cy + hh };
  } };
}

function tlHexPts(x, y, r) {
  return [0, 1, 2, 3, 4, 5].map(i => {
    const t = (60 * i - 90) * Math.PI / 180;
    return (x + r * Math.cos(t) * .9).toFixed(1) + ',' + (y + r * Math.sin(t)).toFixed(1);
  }).join(' ');
}

// يحسب هندسة الطاولة والمقاعد ويضبط #beeTable. يرجع مواضع المقاعد.
function tlLayout(areaEl, slots) {
  const W = areaEl.clientWidth, H = areaEl.clientHeight, n = slots + 1, z = tlSizes(n, H);
  const mx = n > 2 ? Math.round(z.sw / 2) + 3 : 6;
  const mt = Math.round(z.sh / 2) + 2;
  const mb = n >= 7 ? Math.round(z.sh / 2) + 2 : Math.round(z.sh * .22);
  const Tw = Math.max(120, W - 2 * mx), Th = Math.max(120, H - mt - mb), cx = W / 2, cy = mt + Th / 2;
  const hw = Tw / 2, hh = Th / 2, rc = Math.max(8, Math.min(38, hw, hh));
  const pp = tlPath(cx, cy, hw, hh, rc);
  const ovl = (a, b) => Math.abs(a.x - b.x) < z.sw + 3 && Math.abs(a.y - b.y) < z.sh + 3;
  let pos = [], best = 1e9;
  for (const d of [0, .12, -.12, .24, -.24, .36, -.36, .5, -.5]) {
    const q = [];
    for (let k = 1; k < n; k++) { const p = pp.at(pp.P * (k + d) / n); q.push({ k, x: p.x, y: p.y }); }
    let bad = 0;
    for (let i = 0; i < q.length; i++) for (let j = i + 1; j < q.length; j++) if (ovl(q[i], q[j])) bad++;
    if (bad < best) { best = bad; pos = q; }
    if (!bad) break;
  }
  const tb = areaEl.querySelector('#beeTable');
  if (tb) {
    tb.style.width = Tw + 'px'; tb.style.height = Th + 'px';
    tb.style.left = cx + 'px'; tb.style.top = cy + 'px';
    const lat = tb.querySelector('.bee-lat');
    if (lat) {
      const pad = 18, iw = Tw - 2 * pad, ih = Th - 2 * pad, er = Math.min(Tw, Th) * .3;
      lat.setAttribute('viewBox', `0 0 ${Tw} ${Th}`);
      lat.innerHTML = `<defs><pattern id="lp" width="30" height="52" patternUnits="userSpaceOnUse"><path d="M15 34.7L0 26L0 8.7L15 0L30 8.7L30 26L15 34.7L15 52M15 0L15 -17.3M0 26L-15 34.7M30 26L45 34.7" fill="none" stroke="var(--lat)" stroke-width="1"/></pattern><radialGradient id="lv" cx=".5" cy=".5" r=".55"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="#fff" stop-opacity=".1"/></radialGradient><mask id="lm"><rect x="${pad}" y="${pad}" width="${iw}" height="${ih}" rx="26" fill="url(#lv)"/></mask></defs><rect x="${pad}" y="${pad}" width="${iw}" height="${ih}" rx="26" fill="url(#lp)" mask="url(#lm)"/><polygon points="${tlHexPts(Tw / 2, Th / 2, er)}" fill="none" stroke="var(--lat)" stroke-width="2"/><polygon points="${tlHexPts(Tw / 2, Th / 2, er - 9)}" fill="none" stroke="var(--lat)" stroke-width="1" opacity=".7"/>`;
    }
  }
  return { pos, z, cx, cy, W, H };
}

const TL_HEX_TIMER = '<svg viewBox="0 0 100 100" preserveAspectRatio="none"><polygon class="tm" pathLength="196" points="50,8.8 91.9,29.8 91.9,70.2 50,91.2 8.1,70.2 8.1,29.8"/></svg>';

function tlSeatHTML(p, empty, L, opts) {
  const { z } = L;
  const pid = tlEsc(p && p.id);
  const face = empty
    ? '<span class="plus">+</span>'
    : tlAvatarInner(p);
  const bg = empty ? '' : `background:${tlTint(p)}`;
  const av = `<div class="oav" ${empty ? '' : `id="av_${pid}"`} style="width:${z.w}px;height:${z.B}px"><div class="face" style="${bg};font-size:${Math.round(z.B * .42)}px">${face}</div><i class="fr"></i><div class="tring">${TL_HEX_TIMER}</div></div>`;
  if (empty) return `${av}<div class="plate"><div class="npill" style="opacity:.7">مقعد فارغ</div></div>`;
  const compact = z.cp;
  const bal = (opts.showBalance !== false && !compact) ? `<div class="bal-badge" id="bal_${pid}">${(p.bal || 0).toLocaleString('en-US')}</div>` : '';
  return `${av}<div class="plate"><div class="npill" id="np_${pid}">${tlEsc(p.name)}</div>${bal}</div><div class="nbadge" id="nb_${pid}" style="display:none"></div>`;
}

function tlDraw(containerEl, slotsData, L, opts) {
  const { z } = L;
  containerEl.innerHTML = '';
  L.pos.forEach((pt, i) => {
    const p = slotsData[i], empty = !p;
    const d = document.createElement('div');
    d.className = 'seat' + (empty ? ' empty' : '');
    if (!empty) d.id = 'seat_' + p.id;
    d.style.cssText = `left:${pt.x - z.sw / 2}px;top:${pt.y - z.sh / 2}px;width:${z.sw}px;height:${z.sh}px`;
    d.dataset.h = pt.x < L.cx - 24 ? -1 : pt.x > L.cx + 24 ? 1 : 0;
    d.dataset.v = pt.y < L.cy ? -1 : 1;
    d.innerHTML = tlSeatHTML(p, empty, L, opts);
    if (!empty && opts.cardCount) {   // عدّاد أوراق اللاعب (للألعاب التي تحتاجه)
      const c = document.createElement('span'); c.className = 'cnt'; c.textContent = opts.cardCount;
      d.querySelector('.oav').appendChild(c);
    }
    containerEl.appendChild(d);
  });
}

// ── إعادة الرسم عند تغيّر المقاس (دوران الشاشة / لوحة المفاتيح) ──
const TL_STATE = { el: null, redraw: null, ro: null };
function tlBind(containerEl, redraw) {
  TL_STATE.el = containerEl; TL_STATE.redraw = redraw;
  const area = containerEl.closest('.table-area');
  if (area && window.ResizeObserver && !TL_STATE.ro) {
    TL_STATE.ro = new ResizeObserver(() => { if (TL_STATE.redraw) TL_STATE.redraw(); });
    TL_STATE.ro.observe(area);
  }
}

// ── رسم مقاعد اللاعبين الفعليين ──
// players: كل اللاعبين بما فيهم أنت · myId: يُستثنى (له شريطه بالأسفل)
// opts: { showBalance, cardCount }
function renderTableSeats(containerEl, players, myId, opts = {}) {
  if (!containerEl) return;
  const area = containerEl.closest('.table-area');
  const opps = players.filter(p => p.id !== myId);
  const redraw = () => {
    const L = tlLayout(area, Math.max(opps.length, 1));
    if (!opps.length) { containerEl.innerHTML = ''; return; }
    tlDraw(containerEl, opps, L, opts);
  };
  tlBind(containerEl, redraw);
  redraw();
}

// ── مقاعد ما قبل اللعبة (فاضية أو فيها لاعب حقيقي) ──
// totalSeats: العدد الكلي (يشمل أنت) · joinedPlayers: من انضم فعلًا (يشمل أنت)
function renderTablePlaceholders(containerEl, totalSeats, joinedPlayers, myId) {
  if (!containerEl) return;
  const area = containerEl.closest('.table-area');
  const others = joinedPlayers.filter(p => p.id && p.id !== myId);
  const slots = Math.max(totalSeats - 1, 0);
  const redraw = () => {
    const L = tlLayout(area, Math.max(slots, 1));
    if (!slots) { containerEl.innerHTML = ''; return; }
    tlDraw(containerEl, Array.from({ length: slots }, (_, i) => others[i] || null), L, { showBalance: false });
  };
  tlBind(containerEl, redraw);
  redraw();
}
