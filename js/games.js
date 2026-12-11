// ============================================================
//  js/games.js — bee platform
//  قائمة الألعاب + منطق كل لعبة
//  (نُظّف الملف: ما تبقى إلا لعبة مليون — الباقي محذوف بطلب المطوّر)
// ============================================================

const GAMES_LIST = [
  { id: 'million', name: 'مليون', icon: '🃏', desc: 'لعبة الورق متعدد اللاعبين', cat: 'ورق', external: true, art: 'cards', art2: 'chip', wash: 'rgba(214,52,40,.34)' },
  { id: 'tonj',    name: 'طنج',   icon: '♠️', desc: 'لعبة ورق ثنائية للاثنين بس',   cat: 'ورق', external: true, art: 'spade', wash: 'rgba(34,170,118,.30)' },
  { id: 'minute',  name: 'تحدّي الدقيقة', icon: '🎙️', desc: 'تحدّي صوتي واحد ضد واحد', cat: 'سريعة', external: true, art: 'watch', wash: 'rgba(226,176,76,.20)' },
];

// ===== رسم صفحة الألعاب =====
// ===== إيقاظ السيرفر (النسخة المجانية في Render تنام بعد 15 دقيقة) =====
// أول ما أحد يفتح التطبيق نرسل طلب خفيف للسيرفر عشان يبدأ يصحى قبل ما يختار لعبة
const SERVER_HTTP = 'https://million-server.onrender.com/';
let _lastWake = 0;
function wakeServer() {
  if (Date.now() - _lastWake < 4 * 60 * 1000) return;
  _lastWake = Date.now();
  fetch(SERVER_HTTP, { mode: 'no-cors', cache: 'no-store' }).catch(() => {});
}
wakeServer();

// ===== صفحة الألعاب (بحث + تصنيفات + مفضلة، تتسع لعشرات الألعاب) =====
let _gq = '', _gcat = 'الكل';
const _gNorm = s => String(s || '').replace(/[ً-ْـ]/g, '').replace(/[أإآ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').toLowerCase().trim();

function bgSetFavs(ids) { try { localStorage.setItem('beeFavs', JSON.stringify(ids.slice(0, 5))); } catch (e) {} }
function bgGetRecent() { try { return JSON.parse(localStorage.getItem('beeRecent') || '[]').filter(id => GAMES_LIST.some(g => g.id === id)); } catch (e) { return []; } }
function bgPushRecent(id) { try { localStorage.setItem('beeRecent', JSON.stringify([id, ...bgGetRecent().filter(x => x !== id)].slice(0, 8))); } catch (e) {} }

function bgCover(g, favs) {
  const art = g.art ? '<img src="assets/props3d/' + g.art + '.webp" alt="" loading="lazy">' : '<span class="g-emo">' + (g.icon || '🎮') + '</span>';
  return '<div class="g-card" role="button" tabindex="0" onclick="bgOpen(\'' + g.id + '\')" aria-label="' + g.name + '">' +
    '<div class="g-cv' + (favs.includes(g.id) ? ' sel' : '') + '" style="--w:' + (g.wash || 'rgba(226,176,76,.2)') + '">' + art +
    '<button class="g-fav' + (favs.includes(g.id) ? ' on' : '') + '" onclick="event.stopPropagation();bgToggleFav(\'' + g.id + '\')" aria-label="مفضلة">' +
    '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m12 3.5 2.6 5.4 5.9.8-4.3 4.1 1 5.9L12 17l-5.2 2.7 1-5.9L3.5 9.7l5.9-.8L12 3.5Z"/></svg></button></div>' +
    '<div class="g-name">' + g.name + '</div></div>';
}

function renderGames() {
  wakeServer();
  const sec = document.getElementById('games');
  if (!sec) return;
  const cats = ['الكل', ...Array.from(new Set(GAMES_LIST.map(g => g.cat).filter(Boolean)))];
  if (!cats.includes(_gcat)) _gcat = 'الكل';
  sec.innerHTML =
    '<div class="g-wrap">' +
      '<div class="g-head"><span class="g-h1">الألعاب</span><span class="g-count">' + GAMES_LIST.length + ' لعبة</span></div>' +
      '<label class="g-search"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6.5"/><path d="m16 16 4.5 4.5"/></svg>' +
        '<input id="g-search-in" type="search" placeholder="ابحث عن لعبة" autocomplete="off" enterkeyhint="search" value="' + _gq.replace(/"/g, '&quot;') + '"></label>' +
      (cats.length > 2 ? '<div class="g-chips" id="g-chips">' + cats.map(c => '<button class="g-chip' + (c === _gcat ? ' on' : '') + '" onclick="bgCat(\'' + c + '\')">' + c + '</button>').join('') + '</div>' : '') +
      '<div class="g-scroll" id="g-scroll"></div>' +
    '</div>';
  document.getElementById('g-search-in').addEventListener('input', e => { _gq = e.target.value; bgBody(); });
  bgBody();
}

function bgBody(keepScroll) {
  const box = document.getElementById('g-scroll'); if (!box) return;
  const top = keepScroll ? box.scrollTop : 0;
  const favs = typeof bhGetFavs === 'function' ? bhGetFavs() : [];
  const q = _gNorm(_gq);
  const list = GAMES_LIST.filter(g => (_gcat === 'الكل' || g.cat === _gcat) && (!q || _gNorm(g.name).includes(q)));
  let h = '';
  if (!q && _gcat === 'الكل') {
    h += '<div class="g-rt"><span>مفضلتي</span><span class="g-count">' + favs.length + ' / 5</span></div>' +
         (favs.length ? '<div class="g-rail">' + favs.map(id => bgCover(GAMES_LIST.find(g => g.id === id), favs)).join('') + '</div>'
                      : '<div class="g-hint">اضغط النجمة على أي لعبة لتظهر في الرئيسية</div>');
    const rc = bgGetRecent().filter(id => !favs.includes(id));
    if (rc.length) h += '<div class="g-rt"><span>كمّل لعبك</span></div><div class="g-rail">' + rc.map(id => bgCover(GAMES_LIST.find(g => g.id === id), favs)).join('') + '</div>';
    const nw = GAMES_LIST.filter(g => g.isNew);
    if (nw.length) h += '<div class="g-rt"><span>جديد</span></div><div class="g-rail">' + nw.map(g => bgCover(g, favs)).join('') + '</div>';
    h += '<div class="g-rt"><span>كل الألعاب</span><span class="g-count">' + list.length + '</span></div><div class="g-grid">' + list.map(g => bgCover(g, favs)).join('') + '</div>';
  } else if (list.length) {
    h += '<div class="g-rt"><span>النتائج</span><span class="g-count">' + list.length + '</span></div><div class="g-grid">' + list.map(g => bgCover(g, favs)).join('') + '</div>';
  } else {
    h = '<div class="g-empty"><div>ما لقينا لعبة بهذا الاسم</div><small>جرّب كلمة ثانية أو غيّر التصنيف</small></div>';
  }
  box.innerHTML = h; box.scrollTop = top;
}

function bgCat(c) {
  _gcat = c;
  document.querySelectorAll('#g-chips .g-chip').forEach(b => b.classList.toggle('on', b.textContent === c));
  bgBody();
}

function bgToggleFav(id) {
  const favs = bhGetFavs();
  const k = favs.indexOf(id);
  if (k >= 0) favs.splice(k, 1);
  else {
    if (favs.length >= 5) { if (typeof Toast !== 'undefined') Toast.show('المفضلة ممتلئة (5). أزل لعبة أولاً', 'gold'); return false; }
    favs.push(id);
  }
  bgSetFavs(favs);
  bgBody(true);
  return true;
}

function bgOpen(id) {
  const g = GAMES_LIST.find(x => x.id === id); if (!g) return;
  const isFav = bhGetFavs().includes(id);
  const art = g.art ? '<img src="assets/props3d/' + g.art + '.webp" alt="">' : '<span class="g-emo big">' + (g.icon || '🎮') + '</span>';
  beeSheet.open(g.name,
    '<div class="gs">' +
      '<div class="g-cv big" style="--w:' + (g.wash || 'rgba(226,176,76,.2)') + '">' + art + '</div>' +
      (g.cat ? '<div class="gs-meta"><span class="gs-badge">' + g.cat + '</span></div>' : '') +
      (g.desc ? '<div class="gs-desc">' + g.desc + '</div>' : '') +
      '<div class="gs-acts">' +
        '<button class="gs-btn sec" id="gs-fav" onclick="if(bgToggleFav(\'' + id + '\')){bgOpen(\'' + id + '\')}">' + (isFav ? 'إزالة من المفضلة' : 'أضف للمفضلة') + '</button>' +
        '<button class="gs-btn pri" onclick="beeSheet.close();showFriendlyGamePopup(\'' + id + '\')">العب الآن</button>' +
      '</div>' +
    '</div>');
}

// ===== فتح لعبة كلعبة نشطة في الرئيسية =====
function openGame(id) {
  activeGame = id;
  localStorage.setItem('activeGame', id);
  showSection('home');
}

// ===== الانتقال الفعلي للعبة الصحيحة (يمرّر الاسم + الصورة الحقيقية لو موجودة) =====
const GAME_FILES = {
  million: 'games/million-game.html',
  tonj:    'games/tonj-game.html',
  minute:  'games/minute-game.html',
};

function showFriendlyGamePopup(gameId) {
  const game = GAMES_LIST.find(g => g.id === gameId);
  const gameFile = GAME_FILES[gameId];
  if (game && typeof bgPushRecent === 'function') bgPushRecent(gameId);
  if (!game || !gameFile) { showSection('games'); return; }

  const fallbackAvatar = savedAvatarColor || '😎';
  const goToGame = (avatarParam) => {
    window.location.href = `${gameFile}?name=${encodeURIComponent(currentUsername)}&avatar=${encodeURIComponent(avatarParam)}`;
  };
  const user = auth.currentUser;
  if (user) {
    db.ref('users/' + user.uid + '/photoURL').once('value', snap => {
      goToGame(snap.val() || fallbackAvatar);
    }).catch(() => goToGame(fallbackAvatar));
  } else {
    goToGame(fallbackAvatar);
  }
}

function showTournamentsPopup(gameId) {
  const modal   = document.getElementById('profile-modal');
  const content = document.getElementById('profile-content');
  if (!modal || !content) return;
  modal.style.display = 'flex';
  content.innerHTML = `
    <div style="text-align:center">
      <div style="font-size:40px;margin-bottom:8px">🏆</div>
      <h3 style="margin:0 0 8px;color:#E2B04C">البطولات</h3>
      <p style="font-size:12px;color:#8B8B94;margin-bottom:16px">البطولات الرسمية قريباً!</p>
      <div style="background:rgba(226,176,76,0.08);border:1px solid rgba(226,176,76,0.3);
        border-radius:12px;padding:14px;margin-bottom:10px;text-align:right">
        <div style="font-size:13px;font-weight:800;color:#E2B04C">🥇 بطولة التاج الذهبي</div>
        <div style="font-size:11px;color:#8B8B94;margin-top:3px">الاثنين 08:30 مساء</div>
        <div style="font-size:12px;color:#2ed573;margin-top:6px;font-weight:700">الجائزة: 10,000 🪙</div>
      </div>
      <button onclick="showSection('games');renderGames();document.getElementById('profile-modal').style.display='none'"
        style="width:100%;padding:10px;background:#E2B04C;
          color:#0B0B0D;border:none;border-radius:10px;font-weight:900;font-size:13px;
          cursor:pointer;font-family:inherit">
        اذهب للألعاب ↗
      </button>
    </div>`;
}

// ============================================================
//  applyGameResult — دالة عامة لمنح كوينز + خبرة + تحديث الإحصائيات
//  بعد نتيجة أي لعبة. باقية هنا جاهزة لربط لعبة مليون بنظام
//  الخبرة/اللفل بالتطبيق الرئيسي (الخطوة الجاية).
// ============================================================
function applyGameResult(bet, isWin, multiplier = 2, xpWin = 15, xpLose = 5, isFlip = false, gameId = 'unknown') {
  const user = auth.currentUser;
  if (!user) return;

  db.ref('users/' + user.uid).transaction(u => {
    if (!u || u.coins < bet) return u;
    u.coins = isWin ? u.coins + Math.floor(bet * (multiplier - 1)) : u.coins - bet;
    addCappedXP(u, isWin ? xpWin : xpLose);
    if (u.xp >= xpForLevel(u.level || 1)) u = checkLevelUp(u);

    // تحديث إحصائيات الألعاب
    if (!u.gameStats) u.gameStats = {};
    if (!u.gameStats[gameId]) u.gameStats[gameId] = { wins: 0, losses: 0, totalBet: 0, totalWon: 0 };
    if (isWin) {
      u.gameStats[gameId].wins      = (u.gameStats[gameId].wins || 0) + 1;
      u.gameStats[gameId].totalWon  = (u.gameStats[gameId].totalWon || 0) + Math.floor(bet * (multiplier - 1));
    } else {
      u.gameStats[gameId].losses    = (u.gameStats[gameId].losses || 0) + 1;
    }
    u.gameStats[gameId].totalBet = (u.gameStats[gameId].totalBet || 0) + bet;

    if (isFlip) {
      if (!u.quests) u.quests = {};
      if (!u.quests.flipClaimed) u.quests.flipProgress = (u.quests.flipProgress || 0) + 1;
    }
    return u;
  });

  // حفظ سجل المباريات الأخيرة
  db.ref('game_history/' + user.uid).push({
    game: gameId, bet, isWin,
    profit: isWin ? Math.floor(bet * (multiplier - 1)) : -bet,
    timestamp: firebase.database.ServerValue.TIMESTAMP
  });

  // أصوات + اهتزاز النتيجة
  if (isWin) { Sounds.play('win');  Haptic.success(); }
  else        { Sounds.play('lose'); Haptic.error();   }
}
