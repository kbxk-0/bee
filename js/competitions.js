// ============================================================
//  js/competitions.js — صفحة المنافسات (مرتبطة بلعبة واحدة)
//  مبنية فوق عقدة tournaments الموجودة في Firebase.
//  بحث + تصفية + ترتيب + تحميل تدريجي، وتتسع لآلاف المنافسات.
// ============================================================
let _cGame = null, _cQ = '', _cFilter = { status: '', fee: '', reg: false }, _cSort = 'new', _cShown = 20;
const _cCache = {};            // gameName -> { at, items }
const C_PAGE = 20, C_TTL = 60000;

const _cNorm = s => String(s || '').replace(/[ً-ْـ]/g, '').replace(/[أإآ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').toLowerCase().trim();
const C_STATUS = { upcoming: 'قادمة', active: 'جارية', finished: 'منتهية' };
const C_COIN = '<img src="assets/props3d/coin.webp" alt="" class="c-coin">';

function cGameObj() {
  const id = _cGame || window.compGame || (typeof activeGame !== 'undefined' ? activeGame : null) || (GAMES_LIST[0] && GAMES_LIST[0].id);
  return GAMES_LIST.find(g => g.id === id) || GAMES_LIST[0];
}
function cWhen(t) {
  if (t.status === 'active') return 'جارية الآن';
  if (t.status === 'finished') return 'انتهت';
  if (!t.startDate) return 'الموعد لم يُحدَّد';
  const m = Math.round((t.startDate - Date.now()) / 60000);
  if (m <= 0) return 'تبدأ الآن';
  if (m < 60) return 'بعد ' + m + ' دقيقة';
  if (m < 1440) return 'بعد ' + Math.floor(m / 60) + ' ساعة';
  return 'بعد ' + Math.floor(m / 1440) + ' يوم';
}
const cCount = t => (t.players ? Object.keys(t.players).length : 0);
const cMine = t => !!(t.players && auth.currentUser && t.players[auth.currentUser.uid]);

function cLoad(gameName, cb, force) {
  const c = _cCache[gameName];
  if (!force && c && Date.now() - c.at < C_TTL) { cb(c.items); return; }
  db.ref('tournaments').orderByChild('game').equalTo(gameName).limitToLast(300).once('value', snap => {
    const items = [];
    snap.forEach(s => items.push({ id: s.key, ...s.val() }));
    _cCache[gameName] = { at: Date.now(), items };
    cb(items);
  }, () => cb(null));
}

function renderCompetitions() {
  const sec = document.getElementById('competitions'); if (!sec) return;
  const g = cGameObj(); _cGame = g.id;
  const favs = typeof bhGetFavs === 'function' ? bhGetFavs() : [];
  const ids = favs.includes(g.id) ? favs : [g.id, ...favs];
  const fcount = (_cFilter.status ? 1 : 0) + (_cFilter.fee ? 1 : 0) + (_cFilter.reg ? 1 : 0) + (_cSort !== 'new' ? 1 : 0);
  sec.innerHTML =
    '<div class="g-wrap">' +
      '<div class="g-head"><span class="g-h1">المنافسات</span><span class="c-hbtns">' +
        '<button class="c-lb" onclick="showSection(\'leaderboard\')"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 20V11M12 20V5M17 20v-6"/></svg>المتصدرون</button>' +
        (typeof isAdmin !== 'undefined' && isAdmin ? '<button class="c-new" onclick="openCreateTournament()">+ أنشئ</button>' : '') + '</span></div>' +
      '<div class="g-chips" style="margin-top:0">' +
        ids.map(id => { const x = GAMES_LIST.find(q => q.id === id); return x ? '<button class="g-chip' + (id === g.id ? ' on' : '') + '" onclick="cSetGame(\'' + id + '\')">' + x.name + '</button>' : ''; }).join('') +
        (GAMES_LIST.length > ids.length ? '<button class="g-chip" onclick="cPickGame()">ألعاب أخرى +</button>' : '') +
      '</div>' +
      '<div class="c-bar"><label class="g-search" style="flex:1;min-width:0"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6.5"/><path d="m16 16 4.5 4.5"/></svg>' +
        '<input id="c-q" type="search" placeholder="ابحث باسم المنافسة" autocomplete="off" value="' + _cQ.replace(/"/g, '&quot;') + '"></label>' +
        '<button class="c-fbtn" onclick="cFilterSheet()" aria-label="تصفية"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h9M19 7h1M4 17h1M11 17h9"/><circle cx="16" cy="7" r="2"/><circle cx="8" cy="17" r="2"/></svg>' +
        (fcount ? '<i>' + fcount + '</i>' : '') + '</button></div>' +
      '<div class="g-scroll" id="c-body"><div class="g-hint" style="padding:24px 0;text-align:center">جاري التحميل...</div></div>' +
    '</div>';
  document.getElementById('c-q').addEventListener('input', e => { _cQ = e.target.value; _cShown = C_PAGE; cDraw(); });
  cLoad(g.name, items => { window._cItems = items; cDraw(); });
}

function cApply(items) {
  const q = _cNorm(_cQ), f = _cFilter;
  const L = items.filter(t => (!f.status || t.status === f.status) &&
    (!f.fee || (f.fee === 'free' ? !(t.entryFee > 0) : t.entryFee > 0)) &&
    (!f.reg || cMine(t)) && (!q || _cNorm(t.name).includes(q)));
  const by = {
    new: (a, b) => (b.createdAt || 0) - (a.createdAt || 0),
    prize: (a, b) => (b.prize || 0) - (a.prize || 0),
    fee: (a, b) => (a.entryFee || 0) - (b.entryFee || 0),
    soon: (a, b) => (a.startDate || 9e15) - (b.startDate || 9e15)
  };
  return L.sort(by[_cSort] || by.new);
}

function cRow(t) {
  return '<button class="c-row" onclick="cOpen(\'' + t.id + '\')">' +
    '<div class="c-main"><div class="c-tags"><span class="c-tag ' + t.status + '">' + (C_STATUS[t.status] || '') + '</span>' + (cMine(t) ? '<span class="c-tag mine">مسجّل</span>' : '') + '</div>' +
    '<div class="c-title">' + escapeHTML(t.name || 'بطولة') + '</div>' +
    '<div class="c-sub">' + cWhen(t) + ' · <span class="c-num">' + cCount(t) + ' / ' + (t.maxPlayers || 8) + '</span> · ' + (t.entryFee > 0 ? 'دخول <span class="c-num">' + t.entryFee + '</span>' : 'مجاني') + '</div></div>' +
    '<div class="c-prize">' + C_COIN + '<span class="c-num">' + (t.prize || 0).toLocaleString('en-US') + '</span></div></button>';
}
function cRailCard(t) {
  return '<button class="c-rc" onclick="cOpen(\'' + t.id + '\')"><span class="c-tag ' + t.status + '">' + (C_STATUS[t.status] || '') + '</span>' +
    '<div class="c-prize big">' + C_COIN + '<span class="c-num">' + (t.prize || 0).toLocaleString('en-US') + '</span></div>' +
    '<div class="c-title">' + escapeHTML(t.name || 'بطولة') + '</div><div class="c-sub">' + cWhen(t) + '</div></button>';
}

function cDraw() {
  const box = document.getElementById('c-body'); if (!box) return;
  const items = window._cItems;
  if (items === null) { box.innerHTML = '<div class="g-empty"><div>تعذّر تحميل المنافسات</div><small>تأكد من الاتصال وحاول مرة ثانية</small></div>'; return; }
  if (!items) return;
  const g = cGameObj();
  if (!items.length) { box.innerHTML = '<div class="g-empty"><div>لا توجد منافسات في ' + g.name + ' حاليًا</div><small>تظهر هنا حين تُنشأ</small></div>'; return; }
  const filtered = !!(_cNorm(_cQ) || _cFilter.status || _cFilter.fee || _cFilter.reg || _cSort !== 'new');
  const list = cApply(items);
  let h = '';
  if (!filtered && items.length >= 6) {
    const up = items.filter(t => t.status === 'upcoming').sort((a, b) => (a.startDate || 9e15) - (b.startDate || 9e15)).slice(0, 6);
    if (up.length) h += '<div class="g-rt"><span>تبدأ قريباً</span></div><div class="g-rail">' + up.map(cRailCard).join('') + '</div>';
    const top = items.slice().sort((a, b) => (b.prize || 0) - (a.prize || 0)).slice(0, 6);
    h += '<div class="g-rt"><span>جوائز كبرى</span></div><div class="g-rail">' + top.map(cRailCard).join('') + '</div>';
  }
  h += '<div class="g-rt"><span>' + (filtered ? 'النتائج' : 'كل المنافسات') + '</span><span class="g-count">' + list.length + '</span></div>';
  if (!list.length) h += '<div class="g-empty"><div>لا توجد نتائج</div><small>غيّر التصفية أو كلمة البحث</small></div>';
  else {
    h += '<div>' + list.slice(0, _cShown).map(cRow).join('') + '</div>';
    if (list.length > _cShown) h += '<button class="c-more" onclick="_cShown+=C_PAGE;cDraw()">عرض المزيد · ' + (list.length - _cShown) + '</button>';
  }
  box.innerHTML = h;
}

function cSetGame(id) { _cGame = id; window.compGame = id; _cQ = ''; _cShown = C_PAGE; renderCompetitions(); }

function cPickGame() {
  beeSheet.open('اختر اللعبة',
    '<label class="g-search"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6.5"/><path d="m16 16 4.5 4.5"/></svg><input id="c-gq" placeholder="ابحث عن لعبة" autocomplete="off"></label><div id="c-gl"></div>', { tall: true });
  const draw = () => {
    const q = _cNorm(document.getElementById('c-gq').value);
    document.getElementById('c-gl').innerHTML = GAMES_LIST.filter(g => !q || _cNorm(g.name).includes(q)).map(g =>
      '<button class="c-pick" onclick="beeSheet.close();cSetGame(\'' + g.id + '\')"><span class="c-pk" style="--w:' + (g.wash || 'rgba(226,176,76,.2)') + '">' +
      (g.art ? '<img src="assets/props3d/' + g.art + '.webp" alt="">' : (g.icon || '🎮')) + '</span><span><b>' + g.name + '</b><small>' + (g.cat || '') + '</small></span></button>').join('');
  };
  draw(); document.getElementById('c-gq').addEventListener('input', draw);
}

// ---------- التصفية والترتيب ----------
let _cF;
function cFilterSheet() { _cF = { ..._cFilter, sort: _cSort }; beeSheet.open('تصفية المنافسات', '', { tall: true }); cFilterDraw(); }
function cFilterDraw() {
  const o = (k, v, l) => '<button class="g-chip' + ((_cF[k] || '') === v ? ' on' : '') + '" onclick="_cF[\'' + k + '\']=\'' + v + '\';cFilterDraw()">' + l + '</button>';
  const cnt = cApply(window._cItems || []).length;
  const tmp = { ..._cFilter }, ts = _cSort; _cFilter = { status: _cF.status || '', fee: _cF.fee || '', reg: !!_cF.reg }; _cSort = _cF.sort;
  const n = cApply(window._cItems || []).length; _cFilter = tmp; _cSort = ts; void cnt;
  beeSheet.body().innerHTML =
    '<div class="c-fl"><span>الحالة</span><div>' + o('status', '', 'الكل') + o('status', 'upcoming', 'قادمة') + o('status', 'active', 'جارية') + o('status', 'finished', 'منتهية') + '</div></div>' +
    '<div class="c-fl"><span>الدخول</span><div>' + o('fee', '', 'الكل') + o('fee', 'free', 'مجاني') + o('fee', 'paid', 'برسوم') + '</div></div>' +
    '<div class="c-fl"><span>التسجيل</span><div><button class="g-chip' + (_cF.reg ? ' on' : '') + '" onclick="_cF.reg=!_cF.reg;cFilterDraw()">المسجّل فيها فقط</button></div></div>' +
    '<div class="c-fl"><span>الترتيب</span><div>' + o('sort', 'new', 'الأحدث') + o('sort', 'soon', 'الأقرب موعدًا') + o('sort', 'prize', 'الأكبر جائزة') + o('sort', 'fee', 'الأقل رسومًا') + '</div></div>' +
    '<div class="gs-acts" style="margin-top:20px"><button class="gs-btn sec" style="flex:none;width:90px" onclick="_cF={status:\'\',fee:\'\',reg:false,sort:\'new\'};cFilterDraw()">مسح</button>' +
    '<button class="gs-btn pri" onclick="cFilterApply()">اعرض ' + n + ' نتيجة</button></div>';
}
function cFilterApply() {
  _cFilter = { status: _cF.status || '', fee: _cF.fee || '', reg: !!_cF.reg }; _cSort = _cF.sort || 'new'; _cShown = C_PAGE;
  beeSheet.close(); renderCompetitions();
}

// ---------- تفاصيل منافسة ----------
function cOpen(id) {
  const t = (window._cItems || []).find(x => x.id === id); if (!t) return;
  const count = cCount(t), max = t.maxPlayers || 8, full = count >= max;
  const p1 = t.prize || 0, p2 = Math.floor(p1 * .5), p3 = Math.floor(p1 * .25);
  const kv = (a, b) => '<div class="c-kv"><span>' + a + '</span><span>' + b + '</span></div>';
  const coin = v => '<span class="c-prize">' + C_COIN + '<span class="c-num">' + v.toLocaleString('en-US') + '</span></span>';
  let action = '';
  if (t.status === 'upcoming') {
    action = cMine(t) ? '<div class="c-done">مسجّل ✓</div>' : full ? '<div class="c-done off">اكتمل العدد</div>'
      : '<button class="gs-btn pri" style="width:100%" onclick="cRegister(\'' + t.id + '\',' + (t.entryFee || 0) + ')">' + (t.entryFee > 0 ? 'سجّل · ' + t.entryFee + ' عملة' : 'سجّل مجانًا') + '</button>';
  } else {
    action = '<button class="gs-btn sec" style="width:100%" onclick="beeSheet.close();viewBracket(\'' + t.id + '\')">' + (t.status === 'active' ? 'شاهد الجدول' : 'النتائج النهائية') + '</button>';
  }
  beeSheet.open(escapeHTML(t.name || 'بطولة'),
    '<div class="gs"><div class="c-tags" style="justify-content:center"><span class="c-tag ' + t.status + '">' + (C_STATUS[t.status] || '') + '</span></div>' +
    '<div>' + kv('اللعبة', escapeHTML(t.game || '')) + (t.createdBy ? kv('المنظّم', escapeHTML(t.createdBy)) : '') + kv('الموعد', cWhen(t) + (t.startDate ? ' · ' + new Date(t.startDate).toLocaleDateString('ar-u-nu-latn') : '')) +
    kv('اللاعبون', '<span class="c-num">' + count + ' / ' + max + '</span>') + kv('الدخول', t.entryFee > 0 ? coin(t.entryFee) : 'مجاني') +
    kv('المركز الأول', coin(p1)) + kv('الثاني', coin(p2)) + kv('الثالث', coin(p3)) + '</div>' +
    (t.description ? '<div class="gs-desc">' + escapeHTML(t.description) + '</div>' : '') + action + '</div>');
}
function cRegister(id, fee) {
  registerTournament(id, fee);
  beeSheet.close();
  setTimeout(() => { delete _cCache[(cGameObj() || {}).name]; renderCompetitions(); }, 1500);
}
