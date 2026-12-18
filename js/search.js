// ============================================================
//  js/search.js — bee platform
//  البحث العام: لاعبين + أندية
// ============================================================

function openSearch() {
  document.getElementById('search-panel')?.remove();

  const panel = document.createElement('div');
  panel.id    = 'search-panel';
  panel.style.cssText = `
    position:fixed;inset:0;z-index:8500;background:#0B0B0D;
    display:flex;flex-direction:column;font-family:inherit;direction:rtl;
  `;

  panel.innerHTML = `
    <div style="padding:12px 14px;border-bottom:1px solid rgba(255,255,255,0.07);
      display:flex;gap:10px;align-items:center;flex-shrink:0">
      <button onclick="document.getElementById('search-panel').remove()"
        style="background:rgba(255,255,255,0.08);border:none;border-radius:50%;
          width:36px;height:36px;color:#8B8B94;cursor:pointer;font-size:16px;flex-shrink:0">
        ←
      </button>
      <div style="flex:1;position:relative">
        <input type="text" id="global-search-input"
          placeholder="ابحث عن لاعب أو نادي..."
          autofocus
          oninput="handleGlobalSearch(this.value)"
          style="width:100%;background:rgba(255,255,255,0.07);border:1px solid rgba(255,255,255,0.12);
            color:white;border-radius:12px;padding:10px 40px 10px 12px;
            font-family:inherit;font-size:14px;box-sizing:border-box;outline:none">
        <span style="position:absolute;right:12px;top:50%;transform:translateY(-50%);
          color:#8B8B94;pointer-events:none;display:flex">${BeeIco('search', 18)}</span>
      </div>
    </div>

    <!-- فلاتر -->
    <div style="display:flex;gap:8px;padding:10px 14px;border-bottom:1px solid rgba(255,255,255,0.05);flex-shrink:0">
      <button id="filter-all"     onclick="setSearchFilter('all')"
        style="${filterBtnStyle(true)}">الكل</button>
      <button id="filter-players" onclick="setSearchFilter('players')"
        style="${filterBtnStyle(false)}"> اللاعبين</button>
      <button id="filter-clans"   onclick="setSearchFilter('clans')"
        style="${filterBtnStyle(false)}"> الأندية</button>
    </div>

    <!-- النتائج -->
    <div id="search-results" style="flex:1;overflow-y:auto;padding:10px 14px">
      <div style="text-align:center;padding:60px 20px">
        <div style="color:#E2B04C;margin-bottom:12px">${BeeIco('search', 44)}</div>
        <div style="color:#8B8B94;font-size:13px">ابحث عن أي لاعب أو نادي</div>
      </div>
    </div>`;

  document.body.appendChild(panel);
  setTimeout(() => document.getElementById('global-search-input')?.focus(), 100);
}

let searchFilter = 'all';
let searchTimer  = null;

function filterBtnStyle(active) {
  return `padding:6px 14px;border-radius:20px;font-size:12px;cursor:pointer;
    font-family:inherit;font-weight:700;border:1px solid ${active ? 'var(--accent,#E2B04C)' : '#2A2A31'};
    background:${active ? 'rgba(226,176,76,0.15)' : '#1a1a28'};
    color:${active ? '#E2B04C' : '#8B8B94'}`;
}

function setSearchFilter(filter) {
  searchFilter = filter;
  Sounds.play('tap'); Haptic.light();
  ['all','players','clans'].forEach(f => {
    const btn = document.getElementById('filter-' + f);
    if (btn) btn.style.cssText = filterBtnStyle(f === filter);
  });
  const inp = document.getElementById('global-search-input');
  if (inp?.value.trim().length >= 2) handleGlobalSearch(inp.value);
}

function handleGlobalSearch(val) {
  clearTimeout(searchTimer);
  const q = val.trim();
  if (q.length < 2) {
    document.getElementById('search-results').innerHTML = `
      <div style="text-align:center;padding:40px;color:#8B8B94;font-size:12px">
        اكتب حرفين على الأقل للبحث
      </div>`;
    return;
  }
  const res = document.getElementById('search-results');
  res.innerHTML = '<div style="text-align:center;color:#8B8B94;padding:30px;font-size:12px">جاري البحث...</div>';
  searchTimer = setTimeout(() => runSearch(q), 350);
}

function runSearch(q) {
  const res = document.getElementById('search-results');
  if (!res) return;

  const results = { players: [], clans: [] };
  let done = 0;
  const needed = (searchFilter === 'all') ? 2 : 1;

  const finish = () => {
    done++;
    if (done < needed) return;
    renderSearchResults(results, q);
  };

  if (searchFilter === 'all' || searchFilter === 'players') {
    db.ref('users').orderByChild('username')
      .startAt(q).endAt(q + '\uf8ff').limitToFirst(8)
      .once('value', snap => {
        snap.forEach(s => results.players.push({ uid: s.key, ...s.val() }));
        finish();
      });
  }

  if (searchFilter === 'all' || searchFilter === 'clans') {
    db.ref('clans').orderByChild('name')
      .startAt(q).endAt(q + '\uf8ff').limitToFirst(6)
      .once('value', snap => {
        snap.forEach(s => results.clans.push({ id: s.key, ...s.val() }));
        finish();
      });
  }
}

function renderSearchResults(results, q) {
  const res = document.getElementById('search-results');
  if (!res) return;

  const { players, clans } = results;
  const myUid = auth.currentUser?.uid;

  if (!players.length && !clans.length) {
    res.innerHTML = `
      <div style="text-align:center;padding:50px 20px">
        <div style="color:#8B8B94;margin-bottom:10px">${BeeIco('empty', 36)}</div>
        <div style="color:#8B8B94;font-size:13px">لا نتائج لـ "${escapeHTML(q)}"</div>
      </div>`;
    return;
  }

  let html = '';

  // ── اللاعبون ──
  if (players.length) {
    html += `<div style="font-size:11px;color:#8B8B94;margin-bottom:8px;font-weight:700">
       لاعبون (${players.length})</div>`;

    html += players.map(p => {
      const isMe = p.uid === myUid;
      const av   = p.photoURL
        ? `<img src="${p.photoURL}" style="width:44px;height:44px;border-radius:50%;object-fit:cover;border:2px solid rgba(226,176,76,0.3)">`
        : `<div style="width:44px;height:44px;border-radius:50%;background:${getAvatarColor(p.username||'?')};
            display:flex;align-items:center;justify-content:center;font-size:18px;font-weight:900;color:white;flex-shrink:0">
            ${(p.username||'?').charAt(0).toUpperCase()}</div>`;

      // هايلايت الحروف المطابقة
      const name = escapeHTML(p.username || 'لاعب');
      const highlighted = name.replace(
        new RegExp(escapeHTML(q), 'gi'),
        m => `<span style="color:#E2B04C;font-weight:900">${m}</span>`
      );

      return `
        <div onclick="${isMe ? "openSettings()" : `viewProfile('${p.uid}')`}"
          style="display:flex;align-items:center;gap:12px;padding:12px;
            background:rgba(255,255,255,0.04);border:1px solid rgba(255,255,255,0.07);
            border-radius:14px;margin-bottom:8px;cursor:pointer">
          ${av}
          <div style="flex:1;min-width:0">
            <div style="font-size:14px;font-weight:700;color:#F4F1EA">
              ${highlighted}
              ${isMe ? '<span style="font-size:9px;color:#E2B04C">(أنت)</span>' : ''}
              ${p.isVIP ? '<span style="background:#E2B04C;color:#0B0B0D;font-size:8px;padding:1px 5px;border-radius:6px;font-weight:900;margin-right:3px">VIP</span>' : ''}
            </div>
            <div style="font-size:11px;color:#8B8B94;margin-top:2px">
               Lv.${p.level||1}
              ${p.clan ? ` ·  ${escapeHTML(p.clan)}` : ''}
            </div>
          </div>
          <span style="color:#444;font-size:14px">←</span>
        </div>`;
    }).join('');
  }

  // ── الأندية ──
  if (clans.length) {
    if (players.length) html += `<div style="height:8px"></div>`;
    html += `<div style="font-size:11px;color:#8B8B94;margin-bottom:8px;font-weight:700">
       الأندية (${clans.length})</div>`;

    const typeIcons = { open: 'unlock', request: 'list', closed: 'lock' };
    const typeNames = { open: 'مفتوح', request: 'بطلب', closed: 'مغلق' };

    html += clans.map(c => {
      const name        = escapeHTML(c.name || 'نادي');
      const highlighted = name.replace(
        new RegExp(escapeHTML(q), 'gi'),
        m => `<span style="color:#E2B04C;font-weight:900">${m}</span>`
      );
      const alreadyIn = currentClan === c.name;

      return `
        <div style="display:flex;align-items:center;gap:12px;padding:12px;
          background:rgba(255,255,255,0.04);border:1px solid ${alreadyIn ? 'rgba(46,213,115,0.3)' : 'rgba(255,255,255,0.07)'};
          border-radius:14px;margin-bottom:8px">
          <div style="width:44px;height:44px;border-radius:12px;
            background:linear-gradient(135deg,rgba(226,176,76,0.3),rgba(226,176,76,0.2));
            display:flex;align-items:center;justify-content:center;font-size:22px;flex-shrink:0">
            
          </div>
          <div style="flex:1;min-width:0">
            <div style="font-size:14px;font-weight:700;color:#F4F1EA">[ ${highlighted} ]</div>
            <div style="font-size:11px;color:#8B8B94;margin-top:2px">
               ${c.memberCount||1} عضو
              · <span style="display:inline-flex;vertical-align:middle">${BeeIco(typeIcons[c.type]||'unlock', 12)}</span> ${typeNames[c.type]||'مفتوح'}
            </div>
          </div>
          ${alreadyIn
            ? '<span style="font-size:11px;color:#2ed573;font-weight:700">ناديك</span>'
            : currentClan
            ? '<span style="font-size:11px;color:#8B8B94">في نادي</span>'
            : c.type === 'open'
            ? `<button onclick="joinClanFromSearch('${c.id}','${escapeHTML(c.name)}')"
                style="background:#2ed573;color:black;border:none;border-radius:8px;
                  font-size:11px;padding:7px 12px;cursor:pointer;font-weight:900;font-family:inherit">
                انضمام
              </button>`
            : c.type === 'request'
            ? `<button onclick="requestJoinClan('${c.id}','${escapeHTML(c.name)}')"
                style="background:#6c63ff;color:white;border:none;border-radius:8px;
                  font-size:11px;padding:7px 12px;cursor:pointer;font-weight:900;font-family:inherit">
                طلب
              </button>`
            : '<span style="font-size:11px;color:#ff4757;display:inline-flex">' + BeeIco('lock', 14) + '</span>'}
        </div>`;
    }).join('');
  }

  res.innerHTML = html;
}

function joinClanFromSearch(clanId, clanName) {
  if (typeof joinClan === 'function') {
    Sounds.play('success'); Haptic.success();
    joinClan(clanId, clanName);
    document.getElementById('search-panel')?.remove();
  }
}
