// ============================================================
//  js/home.js — قسم الشاشة الرئيسية لمنصة bee
// ============================================================

// ===== الرئيسية الجديدة: غلاف اللعبة في الوسط + صف المفضلات + «العب الآن» =====
const BH_MAXFAV = 5;
const BH_ICONS = {
  users:  '<circle cx="9" cy="8" r="3.2"/><path d="M3.5 19c.5-3.2 2.8-5 5.5-5s5 1.8 5.5 5"/><circle cx="17" cy="9.5" r="2.5"/><path d="M16 14.2c2.6-.2 4.2 1.4 4.5 4.3"/>',
  chat:   '<path d="M5 5h14a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-7l-4 3.5V17H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2Z"/>',
  target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
  search: '<circle cx="11" cy="11" r="6.5"/><path d="m16 16 4.5 4.5"/>',
  sliders:'<path d="M4 7h9M19 7h1M4 17h1M11 17h9"/><circle cx="16" cy="7" r="2"/><circle cx="8" cy="17" r="2"/>',
  play:   '<path d="M8 5.5v13l11-6.5-11-6.5Z"/>',
  plus:   '<path d="M12 5v14M5 12h14"/>',
  chev:   '<path d="m9 6 6 6-6 6"/>',
  shield: '<path d="M12 3 5 6v5.5c0 4.3 2.9 7.6 7 9 4.1-1.4 7-4.7 7-9V6l-7-3Z"/>',
  trophy: '<path d="M8 4h8v5a4 4 0 0 1-8 0V4Z"/><path d="M8 6H5v1.5A3 3 0 0 0 8 10.5M16 6h3v1.5a3 3 0 0 1-3 3"/><path d="M12 13v4M8.5 20h7M10 17h4"/>'
};
function bhIcon(n) { return '<svg class="bh-i" viewBox="0 0 24 24" aria-hidden="true">' + BH_ICONS[n] + '</svg>'; }

// المفضلات (حتى 5) تُحفظ على الجهاز. لو ما اختار المستخدم، تظهر كل الألعاب المتاحة
function bhGetFavs() {
  let ids = null;
  try { ids = JSON.parse(localStorage.getItem('beeFavs') || 'null'); } catch (e) { ids = null; }
  const valid = id => typeof GAMES_LIST !== 'undefined' && GAMES_LIST.some(g => g.id === id);
  if (!Array.isArray(ids)) ids = (typeof GAMES_LIST !== 'undefined' ? GAMES_LIST : []).map(g => g.id);
  ids = ids.filter(valid).slice(0, BH_MAXFAV);
  return ids;
}
function bhCurrentIndex(favs) {
  const k = favs.indexOf(typeof activeGame !== 'undefined' ? activeGame : null);
  return k >= 0 ? k : 0;
}
// المنافسات مرتبطة بلعبة: نفتح تبويب المنافسات على لعبة محددة
function bhOpenComp(id) { window.compGame = id; showSection('competitions'); }
function bhGame(id) { return GAMES_LIST.find(g => g.id === id); }

function bhDockHTML() { return ''; } // لم يعد مستخدماً (الصف السفلي حلّ محله عنقود الخلايا)

// عنقود الخلايا: الخلية الكبيرة = اللعبة المختارة، والمحيطة = بقية المفضلات (4 بحد أقصى)
function bhCellsHTML(favs, idx) {
  const g = bhGame(favs[idx]);
  const art = a => a ? '<img class="pp" src="assets/props3d/' + a + '.webp" alt="">' : '';
  let h = '<button class="bh-cell c0" onclick="bhOnCenter()" aria-label="' + g.name + '"><div class="gl"></div><img class="bg" src="assets/hex/cell.webp" alt="">' +
          (g.art ? art(g.art) : '<span class="pp" style="font-size:56px;width:auto">' + (g.icon || '🎮') + '</span>') + '</button>';
  const others = favs.map((id, i) => i).filter(i => i !== idx);
  for (let k = 0; k < 4; k++) {
    const i = others[k];
    if (i === undefined) {
      h += '<button class="bh-cell s p' + k + ' em" onclick="showSection(\'games\');renderGames()" aria-label="أضف لعبة مفضلة"><img class="bg" src="assets/hex/tile.webp" alt=""></button>';
      continue;
    }
    const o = bhGame(favs[i]);
    h += '<button class="bh-cell s p' + k + '" onclick="bhPick(' + i + ')" aria-label="' + o.name + '"><img class="bg" src="assets/hex/tile.webp" alt="">' +
         (o.art ? art(o.art) : '<span class="pp" style="font-size:26px;width:auto">' + (o.icon || '🎮') + '</span>') + '<span class="nm">' + o.name + '</span></button>';
  }
  return h;
}
function bhOnCenter() { /* الضغط على الخلية الكبيرة يبدأ اللعب */
  const g = bhGame(bhGetFavs()[bhCurrentIndex(bhGetFavs())]);
  if (g) showFriendlyGamePopup(g.id);
}
function bhTitleHTML(g) {
  return '<b class="bh-gt">' + g.name + '</b><span>' + (g.desc || '') + '</span>' +
         '<button class="bh-comp" onclick="bhOpenComp(\'' + g.id + '\')">' + bhIcon('trophy') + '<span>المنافسات</span></button>';
}

// ===== فعاليات حقيقية فقط: بطولات اللعبة القادمة/الجارية من Firebase =====
let _bhEv = { game: null, items: [], timer: null };
function bhLoadEvents(g) {
  const evs = document.getElementById('bh-evs'), tk = document.getElementById('bh-tk');
  if (!evs || !tk || typeof cLoad !== 'function') return;
  evs.innerHTML = ''; evs.style.display = 'none'; tk.style.display = 'none';
  clearInterval(_bhEv.timer); _bhEv.game = g.id;
  cLoad(g.name, items => {
    if (_bhEv.game !== g.id || !items) return;
    const live = items.filter(t => t.status === 'active' || (t.status === 'upcoming' && (!t.startDate || t.startDate > Date.now() - 3600000)));
    live.sort((a, b) => (a.status === 'active' ? 0 : 1) - (b.status === 'active' ? 0 : 1) || (a.startDate || 9e15) - (b.startDate || 9e15));
    _bhEv.items = live; window._cItems = items;
    if (!live.length) return;
    evs.style.display = 'flex';
    evs.innerHTML = live.slice(0, 4).map(t => {
      const n = typeof cCount === 'function' ? cCount(t) : 0;
      const sub = (typeof cWhen === 'function' ? cWhen(t) : '') + ' · ' + n + '/' + (t.maxPlayers || 8) + ' لاعب';
      return '<button class="bh-ev" onclick="bhOpenEvent(\'' + t.id + '\')"><div><img class="hv" src="assets/hex/hive.webp" alt=""><img class="pr" src="assets/props3d/trophy.webp" alt="">' +
             '<span class="tx"><span class="tg">' + (t.status === 'active' ? 'جارية الآن' : 'بطولة') + '</span><h3 class="bh-gt">' + escapeHTML(t.name || 'بطولة') + '</h3><small>' + escapeHTML(sub) + '</small></span></div></button>';
    }).join('');
    const nx = live.find(t => t.status === 'upcoming' && t.startDate && t.startDate > Date.now());
    if (nx) {
      tk.style.display = 'flex';
      tk.onclick = () => bhOpenEvent(nx.id);
      tk.innerHTML = '<span class="d"></span><span><div class="a">' + escapeHTML(nx.name || 'بطولة') + '</div><div class="b">تبدأ قريباً</div></span><span class="c" id="bh-cd"></span>';
      const tick = () => {
        const el = document.getElementById('bh-cd'); if (!el) { clearInterval(_bhEv.timer); return; }
        let s = Math.max(0, Math.floor((nx.startDate - Date.now()) / 1000));
        const d = Math.floor(s / 86400); s %= 86400;
        const p = v => String(v).padStart(2, '0');
        el.textContent = (d ? d + 'd ' : '') + p(Math.floor(s / 3600)) + ':' + p(Math.floor(s % 3600 / 60)) + ':' + p(s % 60);
      };
      tick(); _bhEv.timer = setInterval(tick, 1000);
    }
  });
}
function bhOpenEvent(id) { window._cItems = (window._cItems && window._cItems.length) ? window._cItems : _bhEv.items; if (typeof cOpen === 'function') cOpen(id); }

function renderHome() {
  const sec = document.getElementById('home');
  if (!sec) return;
  const userName  = typeof currentUsername !== 'undefined' && currentUsername ? currentUsername : 'لاعب';
  const userLevel = typeof currentLevel !== 'undefined' ? currentLevel : 1;
  const userCoins = typeof currentCoins !== 'undefined' ? currentCoins : 0;
  const userColor = typeof getAvatarColor === 'function' ? getAvatarColor(userName) : '#E2B04C';
  const xpNow   = typeof currentXP !== 'undefined' ? currentXP : 0;
  const xpTotal = typeof xpForLevel === 'function' ? xpForLevel(userLevel) : 100;
  const xpPct   = Math.max(0, Math.min(100, Math.round((xpNow / xpTotal) * 100)));
  const vip     = typeof isVIP !== 'undefined' && isVIP;
  const admin   = typeof isAdmin !== 'undefined' && isAdmin;
  const oldDot = document.getElementById('inbox-dot');
  const dotOn = oldDot && oldDot.style.display === 'block';

  const favs = bhGetFavs();
  const idx  = bhCurrentIndex(favs);
  const g    = favs.length ? bhGame(favs[idx]) : null;
  if (g) { activeGame = g.id; try { localStorage.setItem('activeGame', g.id); } catch (e) {} }

  const mini = (fn, ic, label) => '<button class="bh-mini" onclick="typeof ' + fn + '===\'function\'&&' + fn + '()" aria-label="' + label + '">' + bhIcon(ic) + '</button>';
  sec.innerHTML =
    '<div class="bh">' +
      '<section class="bh-hdr">' +
        '<div class="bh-logo"><span class="bh-lg"><img src="assets/hex/tile.webp" alt=""><i></i></span><b class="bh-gt">' + ((window.BEE_BRAND && BEE_BRAND.nameEn) || 'BEE') + '</b></div>' +
        '<button class="bh-coin bh-glass" onclick="showSection(\'store\')" aria-label="المتجر"><img src="assets/props3d/coin.webp" alt=""><span>' + userCoins.toLocaleString('en-US') + '</span></button>' +
        '<button class="bh-ib bh-glass" onclick="typeof showFriendsPanel===\'function\'&&showFriendsPanel()" aria-label="الأصدقاء">' + bhIcon('users') + '</button>' +
        '<button class="bh-ib bh-glass" onclick="typeof openInbox===\'function\'&&openInbox()" aria-label="الرسائل">' + bhIcon('chat') + '<i id="inbox-dot" class="bh-dot" style="display:' + (dotOn ? 'block' : 'none') + '"></i></button>' +
        '<button class="bh-ib bh-glass" onclick="typeof openSettings===\'function\'&&openSettings()" aria-label="الإعدادات">' + bhIcon('sliders') + '</button>' +
      '</section>' +
      '<section class="bh-me bh-glass">' +
        '<button class="bh-av' + (vip ? ' vip' : '') + '" onclick="if(auth.currentUser && typeof viewProfile===\'function\') viewProfile(auth.currentUser.uid)" aria-label="حسابي">' +
          '<img class="bg" src="assets/hex/tile-on.webp" alt=""><span class="bh-avc" id="home-avatar" style="background:' + userColor + '">' + userName.charAt(0).toUpperCase() + '</span></button>' +
        '<div class="bh-who"><b>' + escapeHTML(userName) + '</b><span>المستوى ' + userLevel + '</span></div>' +
        '<div class="bh-xp" title="' + xpNow + ' / ' + xpTotal + ' XP"><i style="width:' + xpPct + '%"></i></div>' +
        mini('showChallengeDetails', 'target', 'المهام') + mini('openSearch', 'search', 'بحث عن لاعب') +
        (admin ? '<button class="bh-mini" onclick="showSection(\'admin-panel\')" aria-label="لوحة الإدارة">' + bhIcon('shield') + '</button>' : '') +
      '</section>' +
      '<div class="bh-evs" id="bh-evs" style="display:none"></div>' +
      (g
        ? '<div class="bh-clw"><div class="bh-cl" id="bh-cl">' + bhCellsHTML(favs, idx) + '</div></div>' +
          '<div class="bh-gtl" id="bh-gtl">' + bhTitleHTML(g) + '</div>' +
          '<div class="bh-acts">' +
            '<button class="bh-bar main" id="bh-play" onclick="showFriendlyGamePopup(\'' + g.id + '\')">' + bhIcon('play') + '<span>العب</span></button>' +
            '<button class="bh-bar side" onclick="typeof showFriendsPanel===\'function\'&&showFriendsPanel()"><span>' + bhIcon('users') + 'أصحابي</span></button>' +
          '</div>'
        : '<div class="bh-empty"><div class="bh-gtl"><b class="bh-gt">لا توجد ألعاب</b></div></div>') +
      '<button class="bh-tk" id="bh-tk" style="display:none"></button>' +
    '</div>';

  bhBindSwipe();
  if (g) bhLoadEvents(g);

  if (typeof listenToPrivateMessages === 'function') listenToPrivateMessages();
  if (typeof onHomeOpen === 'function') onHomeOpen();

  if (typeof auth !== 'undefined' && auth.currentUser) {
    db.ref('users/' + auth.currentUser.uid + '/photoURL').once('value', snap => {
      const url = snap.val();
      const av = document.getElementById('home-avatar');
      if (url && av) {
        av.innerHTML = '';
        av.style.background = 'transparent';
        const img = document.createElement('img');
        img.src = url;
        img.style.cssText = 'width:100%;height:100%;object-fit:cover';
        img.onerror = () => { av.textContent = userName.charAt(0).toUpperCase(); av.style.background = userColor; };
        av.appendChild(img);
      }
    });
  }
}

// تبديل اللعبة المعروضة (من الخلايا أو بالسحب)
function bhPick(i) {
  const favs = bhGetFavs();
  if (!favs.length) return;
  i = (i + favs.length) % favs.length;
  const cur = bhCurrentIndex(favs);
  if (i === cur) return;
  const g = bhGame(favs[i]);
  const cl = document.getElementById('bh-cl'), tt = document.getElementById('bh-gtl');
  if (!cl || !g) return;
  const apply = () => {
    activeGame = g.id; try { localStorage.setItem('activeGame', g.id); } catch (e) {}
    cl.innerHTML = bhCellsHTML(favs, i);
    tt.innerHTML = bhTitleHTML(g);
    const play = document.getElementById('bh-play');
    if (play) play.setAttribute('onclick', "showFriendlyGamePopup('" + g.id + "')");
    bhLoadEvents(g);
  };
  if (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) { apply(); return; }
  cl.classList.add('out'); tt.classList.add('out');
  setTimeout(() => { apply(); cl.classList.remove('out'); tt.classList.remove('out'); }, 150);
}

function bhBindSwipe() {
  const st = document.getElementById('bh-cl');
  if (!st) return;
  let sx = null, dx = 0;
  st.addEventListener('pointerdown', e => { sx = e.clientX; dx = 0; });
  st.addEventListener('pointermove', e => { if (sx !== null) dx = e.clientX - sx; });
  const end = () => {
    if (sx === null) return;
    const d = dx; sx = null; dx = 0;
    if (Math.abs(d) > 56) { st.dataset.swiped = '1'; setTimeout(() => { delete st.dataset.swiped; }, 50); bhPick(bhCurrentIndex(bhGetFavs()) + (d < 0 ? 1 : -1)); }
  };
  st.addEventListener('pointerup', end);
  st.addEventListener('pointercancel', () => { sx = null; });
  // لا نفتح اللعبة بعد سحب
  st.addEventListener('click', e => { if (st.dataset.swiped) { e.stopPropagation(); e.preventDefault(); } }, true);
}

function loadHomeDynamic() {
  if (typeof db === 'undefined') return;
  db.ref('settings/banner').once('value', snap => {
    const b = snap.val();
    if (!b) return;
    const t = document.getElementById('banner-title');
    const s = document.getElementById('banner-sub');
    const i = document.getElementById('banner-icon');
    if (t && b.title) t.textContent = b.title;
    if (s && b.sub) s.textContent = b.sub;
    if (i && b.icon) i.textContent = b.icon;
  });

  db.ref('settings/challenge').once('value', snap => {
    const c = snap.val();
    const ct = document.getElementById('challenge-title');
    const cs = document.getElementById('challenge-sub');
    if (c && ct) {
      ct.textContent = c.title || '🏆 تحدي الأسبوع';
      if (cs) cs.textContent = c.sub || '';
    }
  });
}

function loadTournamentCards() {
  const container = document.getElementById('tourn-hex-container');
  if (!container || typeof db === 'undefined') return;
  const colors = ['#1e3a8a','#92400e','#7f1d1d','#4c1d95','#065f46','#7c2d12'];
  
  db.ref('tournaments').orderByChild('active').equalTo(true).limitToFirst(6).once('value', snap => {
    const tournaments = [];
    snap.forEach(child => tournaments.push({id: child.key, ...child.val()}));
    
    if (!tournaments.length) {
      container.innerHTML = '<div style="color:rgba(255,255,255,0.3);font-size:12px;text-align:center;padding:20px">لا توجد مسابقات نشطة</div>';
      return;
    }
    
    container.innerHTML = tournaments.map((t, i) => `
      <div onclick="typeof joinTournament === 'function' ? joinTournament('${t.id}') : null"
        style="flex-shrink:0;width:108px;cursor:pointer;position:relative;height:124px">
        <svg viewBox="0 0 108 124" style="position:absolute;top:0;left:0;width:100%;height:100%">
          <path d="M54 3 L105 29 L105 95 L54 121 L3 95 L3 29Z"
            fill="${colors[i % colors.length]}" stroke="rgba(226,176,76,0.4)" stroke-width="2"/>
        </svg>
        <div style="position:relative;z-index:1;padding:16px 8px 10px;text-align:center">
          <div style="font-size:22px;margin-bottom:3px">🃏</div>
          <div style="font-size:9px;font-weight:800;color:white;line-height:1.3">${(t.name||'مسابقة').substring(0,14)}</div>
          <div style="font-size:9px;color:#E2B04C;margin-top:3px;font-weight:700">🪙 ${(t.prize||0).toLocaleString('ar')}</div>
          <div style="width:16px;height:16px;border-radius:50%;background:rgba(226,176,76,0.2);
            border:1px solid rgba(226,176,76,0.4);margin:4px auto 0;
            display:flex;align-items:center;justify-content:center;font-size:9px">🪙</div>
        </div>
      </div>`).join('');
  });
}

function showChallengeDetails() {
  if (typeof db === 'undefined') return;
  db.ref('settings/challenge').once('value', snap => {
    const c = snap.val() || {title:'تحدي الأسبوع', desc:'العب 3 جولات وفوز بمكافأة خاصة', prize:'500'};
    if (typeof showToast === 'function') showToast('🏆 ' + (c.title||'تحدي الأسبوع'));
    Toast.show('🏆 ' + (c.title||'تحدي الأسبوع'), 'gold');
  });
}