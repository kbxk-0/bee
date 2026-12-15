// ============================================================
//  js/leaderboard.js — bee platform
//  المتصدرون: لوحة لكل لعبة (الأكثر فوزاً)
//  بيانات حقيقية فقط: users/*/gameStats/<game>/wins — أرصدة الكوينز خاصة ولا تُعرض لأحد
//  تُفتح من صفحة «المنافسات» (زر المتصدرين)
// ============================================================
let _lbTab = null; // معرّف لعبة

function lbDefaultTab() {
  if (_lbTab) return _lbTab;
  const g = typeof cGameObj === 'function' ? cGameObj() : (GAMES_LIST[0] || {});
  return g.id || (GAMES_LIST[0] && GAMES_LIST[0].id) || '';
}

function renderLeaderboard() {
  const sec = document.getElementById('leaderboard');
  if (!sec) return;
  const tab = _lbTab = lbDefaultTab();
  const chips = GAMES_LIST.map(g =>
    '<button class="g-chip' + (g.id === tab ? ' on' : '') + '" onclick="switchLeaderboardTab(\'' + g.id + '\')">' + escapeHTML(g.name) + '</button>').join('');
  sec.innerHTML =
    '<div class="g-wrap">' +
      '<div class="g-head"><span class="g-h1">المتصدرون</span>' +
        '<button class="lb-back" onclick="showSection(\'competitions\')" aria-label="رجوع"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg></button></div>' +
      '<div class="g-chips" style="margin-top:0">' + chips + '</div>' +
      '<div class="g-scroll" id="lb-body"><div class="g-hint" style="padding:28px 0;text-align:center">جاري التحميل...</div></div>' +
    '</div>';
  const body = document.getElementById('lb-body');
  loadGameLeaderboard(body, tab);
}

function switchLeaderboardTab(tab) { _lbTab = tab; renderLeaderboard(); }

function lbStat(p, gid) { return (p.gameStats && p.gameStats[gid]) || {}; }

function loadGameLeaderboard(body, gid) {
  db.ref('users').orderByChild('gameStats/' + gid + '/wins').limitToLast(30).once('value', snap => {
    const players = [];
    snap.forEach(c => { const u = c.val(); u.uid = c.key; if (!u.isAdmin && (lbStat(u, gid).wins || 0) > 0) players.push(u); });
    players.reverse();
    renderLeaderboardRows(body, players, p => {
      const s = lbStat(p, gid), w = s.wins || 0, l = s.losses || 0, t = w + l;
      return w + ' فوز<small>' + (t ? Math.round(w / t * 100) : 0) + '%</small>';
    });
  });
}

function renderLeaderboardRows(body, players, scoreFn) {
  if (!players.length) {
    body.innerHTML = '<div class="bs-empty"><b>لا يوجد متصدرون بعد</b><p>تظهر الأسماء هنا بعد أول الانتصارات.</p></div>';
    return;
  }
  body.innerHTML = '<div class="lb-list">' + players.map((p, i) =>
    '<div class="lb-row' + (i < 3 ? ' top t' + (i + 1) : '') + '">' +
      '<span class="lb-rk">' + (i + 1) + '</span>' +
      renderAvatarHTML(p, 40) +
      '<div class="lb-who"><b>' + escapeHTML(p.username || 'لاعب') + '</b>' +
        '<span>' + (p.clan ? '[' + escapeHTML(p.clan) + '] · ' : '') + 'مستوى ' + (p.level || 1) + '</span></div>' +
      '<div class="lb-sc">' + scoreFn(p) + '</div>' +
      (typeof isAdmin !== 'undefined' && isAdmin
        ? '<button class="lb-adm" data-uid="' + p.uid + '" data-username="' + escapeHTML(p.username || '') + '" onclick="adminGiveCoinsToUser(this.dataset.uid,this.dataset.username)">منح</button>' : '') +
    '</div>').join('') + '</div>';
}
