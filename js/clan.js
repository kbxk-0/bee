// ============================================================
//  js/clan.js — bee platform
//  نظام النوادي — مبني على نظام جواكر:
//  3 أنواع نوادي (مفتوح/خاص/مغلق) + مشرفين داخليين بصلاحيات
//  محددة + مستويات نادي تتحكم بعدد الأعضاء + صورة نادي
//
//  ملاحظة: أرقام المستويات/الحد الأقصى للأعضاء تصميم معقول مني
//  (جواكر ما تنشر أرقامها الدقيقة علناً) — سهل تتعدل لاحقاً.
// ============================================================

const CLUB_TYPES = {
  open:    { label: 'مفتوح', icon: '🔓', desc: 'ينضم أي لاعب فوراً بدون موافقة' },
  private: { label: 'خاص',   icon: '🔒', desc: 'الانضمام بدعوة من المالك أو مشرف مخوّل فقط' },
  closed:  { label: 'مغلق',  icon: '📋', desc: 'الانضمام بطلب، يوافق عليه المالك أو مشرف مخوّل' },
};

const CLUB_LEVELS = [
  { level: 1, maxMembers: 20,  xpNeeded: 0      },
  { level: 2, maxMembers: 35,  xpNeeded: 5000   },
  { level: 3, maxMembers: 50,  xpNeeded: 15000  },
  { level: 4, maxMembers: 75,  xpNeeded: 35000  },
  { level: 5, maxMembers: 100, xpNeeded: 70000  },
];

function getClubLevelInfo(totalXp) {
  let info = CLUB_LEVELS[0];
  for (const l of CLUB_LEVELS) if ((totalXp || 0) >= l.xpNeeded) info = l;
  const next = CLUB_LEVELS.find(l => l.level === info.level + 1) || null;
  return { ...info, next };
}

function normalizeClubName(name) {
  return name.trim().replace(/\s+/g, ' ').toLowerCase();
}

// تهريب مخصص لإدراج نص داخل onclick="...('نص')" — مختلف عن escapeHTML()
// (اللي يهرّب للعرض بالصفحة، مو للحقن جوا سلسلة جافاسكربت). كان استخدام
// escapeHTML() هنا بالغلط يكسر الزر بصمت لأي اسم نادي.
function jsAttrEscape(str) {
  return String(str ?? '').replace(/\\/g, '\\\\').replace(/'/g, "\\'");
}

// ── صلاحياتي بهذا النادي (مالك = كل الصلاحيات، مشرف = حسب اللي منحه المالك) ──
function getMyClubPerms(clan, uid) {
  const role = clan.members?.[uid]?.role;
  if (role === 'owner') return { notify: true, createGames: true, acceptMembers: true, kickMembers: true, isOwner: true, isMod: false };
  if (role === 'moderator') {
    const p = (clan.modPerms && clan.modPerms[uid]) || {};
    return { notify: !!p.notify, createGames: !!p.createGames, acceptMembers: !!p.acceptMembers, kickMembers: !!p.kickMembers, isOwner: false, isMod: true };
  }
  return { notify: false, createGames: false, acceptMembers: false, kickMembers: false, isOwner: false, isMod: false };
}

// ============================================================
//  رسم صفحة النوادي — "من جوا" (ناديك) أو "من برا" (تصفّح)
// ============================================================
function renderClan() {
  const sec = document.getElementById('clan');
  if (!sec) return;
  if (typeof beeSheet !== 'undefined') beeSheet.close();
  if (currentClanId) renderMyClubHome(sec);
  else renderClubsBrowser(sec);
}

// بطاقة إجراء بأيقونة ثلاثية الأبعاد
function clubAction(img, title, sub, onclick) {
  return '<button class="cb-act" onclick="' + onclick + '"><img src="assets/props3d/' + img + '.webp" alt=""><span><b>' + title + '</b><small>' + sub + '</small></span></button>';
}

// ── من جوا: صفحة ناديك ──
function renderMyClubHome(sec) {
  const user = auth.currentUser;
  sec.innerHTML = '<div class="g-wrap"><div class="g-hint" style="padding:40px 0;text-align:center">جاري التحميل...</div></div>';
  if (!user) return;

  db.ref('clans/' + currentClanId).once('value', snap => {
    const clan = snap.val();
    if (!clan) { currentClanId = ''; currentClan = ''; renderClan(); return; }

    const lvl   = getClubLevelInfo(clan.totalXp || 0);
    const type  = CLUB_TYPES[clan.type] || CLUB_TYPES.open;
    const perms = getMyClubPerms(clan, user.uid);
    const xp    = clan.totalXp || 0;
    const pct   = lvl.next ? Math.min(100, Math.round((xp - lvl.xpNeeded) / (lvl.next.xpNeeded - lvl.xpNeeded) * 100)) : 100;
    const art   = clan.photoURL ? '<img class="cb-photo" src="' + clan.photoURL + '" alt="">' : '<img class="cb-shield" src="assets/props3d/shield.webp" alt="">';

    sec.innerHTML =
      '<div class="g-wrap">' +
        '<div class="g-head"><span class="g-h1">الأندية</span><button class="c-new" style="background:var(--surface-2);color:var(--bone);border:1px solid var(--line-strong);box-shadow:none" onclick="clubAllSheet()">كل الأندية</button></div>' +
        '<div class="cb-hero"><div class="cb-art">' + art + '</div>' +
          '<div class="cb-name">' + escapeHTML(clan.name) + '</div>' +
          '<div class="cb-meta">' + type.label + ' · <span class="c-num">' + (clan.memberCount || 1) + ' / ' + lvl.maxMembers + '</span> عضو · مستوى <span class="c-num">' + lvl.level + '</span></div>' +
          '<div class="cb-xp"><i style="width:' + pct + '%"></i></div>' +
          '<div class="cb-xpt">' + (lvl.next ? '<span class="c-num">' + xp.toLocaleString('en-US') + ' / ' + lvl.next.xpNeeded.toLocaleString('en-US') + '</span> نقطة للمستوى ' + lvl.next.level : 'وصل النادي لأعلى مستوى') + '</div></div>' +
        '<div class="cb-acts">' +
          clubAction('bubble', 'دردشة النادي', 'تكلّم مع أعضاء ناديك', 'clubChatSheet()') +
          clubAction('people', 'الأعضاء', 'الرتب والصلاحيات', 'showClanMembers()') +
          (perms.createGames ? clubAction('cards', 'ابدأ جلسة', 'ادعُ ناديك للعب', "startClubGameSession('" + currentClanId + "')") : '') +
          (perms.isOwner ? clubAction('shield', 'إعدادات النادي', 'النوع والصورة والإدارة', 'clubSettingsSheet()') : '') +
        '</div>' +
        '<button class="cb-leave" onclick="leaveClan()">مغادرة النادي</button>' +
      '</div>';
  });
}

function clubChatSheet() {
  const perms = { notify: false };
  db.ref('clans/' + currentClanId).once('value', snap => {
    const clan = snap.val(); if (!clan) return;
    const p = getMyClubPerms(clan, auth.currentUser.uid);
    beeSheet.open('دردشة النادي',
      '<div class="cc"><div id="clan-chat-messages" class="cc-msgs"></div>' +
      '<div class="cc-bar"><input type="text" id="clan-chat-input" placeholder="رسالة للنادي..." autocomplete="off" enterkeyhint="send" onkeydown="if(event.key===\'Enter\') sendClanMessage()">' +
      (p.notify ? '<button class="cc-ib" onclick="openClanAnnouncementBox()" aria-label="إعلان">📢</button>' : '') +
      '<button class="cc-send" onclick="sendClanMessage()" aria-label="إرسال"><svg viewBox="0 0 24 24"><path d="M21 3 10 14M21 3l-7 18-4-7-7-4 18-7Z"/></svg></button></div></div>',
      { tall: true, onClose: () => { if (clanChatListener) { clanChatListener.off(); clanChatListener = null; } } });
    listenToClanChat();
    void perms;
  });
}

function clubSettingsSheet() {
  beeSheet.open('إعدادات النادي', '<div id="clan-settings-panel" style="display:none"><div id="clan-settings-content">جاري التحميل...</div></div>', { tall: true });
  showClanSettings();
}

function clubAllSheet() {
  beeSheet.open('كل الأندية',
    '<label class="g-search"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6.5"/><path d="m16 16 4.5 4.5"/></svg>' +
    '<input type="text" id="clan-search-input" placeholder="ابحث عن نادي" autocomplete="off" oninput="searchClansList(this.value)"></label>' +
    '<div id="clans-list" style="margin-top:12px"><div class="g-hint" style="text-align:center;padding:30px 0">جاري التحميل...</div></div>', { tall: true });
  loadClansList();
}

function clubCreateSheet() {
  beeSheet.open('أسّس نادي',
    '<div id="create-clan-form"><label class="g-search"><input type="text" id="new-clan-name" placeholder="اسم النادي (3-20 حرف)" autocomplete="off" maxlength="20"></label>' +
    '<div class="cb-opts">' + Object.entries(CLUB_TYPES).map(([key, t]) =>
      '<label class="cb-opt"><input type="radio" name="clan-type" value="' + key + '"' + (key === 'open' ? ' checked' : '') + '><span><b>' + t.label + '</b><small>' + t.desc + '</small></span></label>').join('') + '</div>' +
    '<button class="gs-btn pri" style="width:100%;margin-top:16px" onclick="createClan()">تأسيس النادي</button></div>');
  setTimeout(() => document.getElementById('new-clan-name')?.focus(), 350);
}

// ── من برا: لست في نادي ──
function renderClubsBrowser(sec) {
  sec.innerHTML =
    '<div class="g-wrap">' +
      '<div class="g-head"><span class="g-h1">الأندية</span></div>' +
      '<div class="cb-hero"><div class="cb-art"><img class="cb-shield" src="assets/props3d/shield.webp" alt=""></div>' +
        '<div class="cb-name">العب مع ناس يشبهونك</div><div class="cb-meta">انضم لنادي أو أسّس ناديك</div></div>' +
      '<div class="cb-acts">' +
        clubAction('people', 'ابحث عن نادي', 'انضم لنادي موجود', 'clubAllSheet()') +
        clubAction('shield', 'أسّس نادي', 'اختر اسمًا ونوع الانضمام', 'clubCreateSheet()') +
      '</div>' +
    '</div>';
}

function toggleCreateForm() {
  const f = document.getElementById('create-clan-form');
  if (!f) return;
  const isOpen = f.style.display !== 'none';
  f.style.display = isOpen ? 'none' : 'block';
  if (!isOpen) document.getElementById('new-clan-name')?.focus();
}

let _allClansCache = [];

function loadClansList() {
  const d = document.getElementById('clans-list');
  if (!d) return;

  db.ref('clans').once('value', snap => {
    const clans = snap.val();
    _allClansCache = clans ? Object.entries(clans).map(([id, c]) => ({ id, ...c })) : [];
    renderClansListItems(_allClansCache);
  });
}

function searchClansList(query) {
  const q = normalizeClubName(query || '');
  const filtered = q ? _allClansCache.filter(c => normalizeClubName(c.name).includes(q)) : _allClansCache;
  renderClansListItems(filtered);
}

function renderClansListItems(clans) {
  const d = document.getElementById('clans-list');
  if (!d) return;

  if (!clans.length) {
    d.innerHTML = '<div class="g-empty"><div>لا توجد أندية</div><small>جرّب اسمًا ثانيًا</small></div>';
    return;
  }

  d.innerHTML = clans.slice(0, 100).map(c => {
    const type  = CLUB_TYPES[c.type] || CLUB_TYPES.open;
    const lvl   = getClubLevelInfo(c.totalXp || 0);
    const photo = c.photoURL ? '<img src="' + c.photoURL + '" alt="">' : '<img src="assets/props3d/shield.webp" alt="">';
    const full  = (c.memberCount || 1) >= lvl.maxMembers;
    const act = full ? '<span class="cl-note">مكتمل</span>'
      : c.type === 'open' ? '<button class="cl-btn" onclick="joinClan(\'' + c.id + '\',\'' + jsAttrEscape(c.name) + '\')">انضمام</button>'
      : c.type === 'closed' ? '<button class="cl-btn sec" onclick="requestJoinClan(\'' + c.id + '\',\'' + jsAttrEscape(c.name) + '\')">طلب انضمام</button>'
      : '<span class="cl-note">خاص</span>';
    return '<div class="cl-row"><span class="cl-ph">' + photo + '</span><div class="cl-main"><div class="cl-name">' + escapeHTML(c.name) + '</div>' +
      '<div class="cl-sub">' + type.label + ' · <span class="c-num">' + (c.memberCount || 1) + ' / ' + lvl.maxMembers + '</span> · مستوى <span class="c-num">' + lvl.level + '</span></div></div>' + act + '</div>';
  }).join('') + (clans.length > 100 ? '<div class="g-hint" style="text-align:center;padding:12px 0">يظهر أول 100 نادي. استخدم البحث للوصول لغيرها</div>' : '');
}

function clubJoinBtn(bg, color) {
  return `background:${bg};color:${color};border:none;border-radius:8px;
    padding:7px 12px;font-size:11px;font-weight:900;cursor:pointer;flex-shrink:0;font-family:inherit`;
}

// ============================================================
//  إنشاء نادي — مع منع التكرار (حتى لو نفس الاسم بأحرف مختلفة/مسافات)
// ============================================================
function createClan() {
  const user   = auth.currentUser; if (!user) return;
  const name   = (document.getElementById('new-clan-name')?.value || '').trim();
  const typeEl = document.querySelector('input[name="clan-type"]:checked');
  const type   = typeEl ? typeEl.value : 'open';

  if (name.length < 3 || name.length > 20) { Toast.show('اسم النادي بين 3 و20 حرفاً', 'error'); return; }

  const nameKey = normalizeClubName(name);
  db.ref('clanNamesLower/' + encodeURIComponent(nameKey)).once('value', snap => {
    if (snap.exists()) { Toast.show('هذا الاسم مأخوذ بالفعل', 'error'); return; }

    const clanId = db.ref('clans').push().key;
    const updates = {};
    updates['clans/' + clanId] = {
      name, type, ownerId: user.uid, ownerName: currentUsername,
      photoURL: null, totalXp: 0, createdAt: Date.now(), memberCount: 1,
      members: { [user.uid]: { username: currentUsername, role: 'owner', joinedAt: Date.now() } },
    };
    updates['clanNamesLower/' + encodeURIComponent(nameKey)] = clanId;
    updates['users/' + user.uid + '/clan']   = name;
    updates['users/' + user.uid + '/clanId'] = clanId;

    db.ref().update(updates, err => {
      if (err) { Toast.show('حدث خطأ، حاول مرة أخرى', 'error'); return; }
      currentClan = name; currentClanId = clanId;
      Toast.show(`🎉 تم تأسيس نادي [ ${name} ]!`, 'gold');
      Sounds.play('success'); Haptic.success();
      renderClan();
    });
  });
}

// ============================================================
//  الانضمام / طلب الانضمام / المغادرة
// ============================================================
function joinClan(clanId, clanName) {
  const user = auth.currentUser; if (!user) return;
  if (currentClanId) { Toast.show('أنت بالفعل عضو بنادٍ، غادره أولاً', 'error'); return; }

  db.ref('clans/' + clanId).once('value', snap => {
    const clan = snap.val(); if (!clan) return;
    const lvl = getClubLevelInfo(clan.totalXp || 0);
    if ((clan.memberCount || 1) >= lvl.maxMembers) { Toast.show('النادي مكتمل العدد!', 'error'); return; }

    const updates = {};
    updates['clans/' + clanId + '/members/' + user.uid] = { username: currentUsername, role: 'member', joinedAt: Date.now() };
    updates['users/' + user.uid + '/clan']   = clanName;
    updates['users/' + user.uid + '/clanId'] = clanId;
    db.ref().update(updates, err => {
      if (err) return;
      db.ref('clans/' + clanId + '/memberCount').transaction(n => (n || 1) + 1);
      currentClan = clanName; currentClanId = clanId;
      Toast.show(`انضممت لـ [ ${clanName} ]!`, 'success'); Sounds.play('success'); Haptic.success();
      renderClan();
    });
  });
}

function requestJoinClan(clanId, clanName) {
  const user = auth.currentUser; if (!user) return;
  if (currentClanId) { Toast.show('أنت بالفعل عضو بنادٍ، غادره أولاً', 'error'); return; }

  db.ref('clans/' + clanId + '/pendingRequests/' + user.uid).once('value', snap => {
    if (snap.exists()) { Toast.show('أرسلت طلباً بالفعل!', 'error'); return; }
    db.ref('clans/' + clanId + '/pendingRequests/' + user.uid).set(
      { username: currentUsername, requestedAt: Date.now() },
      () => Toast.show(`تم إرسال طلب الانضمام لـ [ ${clanName} ]`, 'success')
    );
  });
}

function leaveClan() {
  const user = auth.currentUser; if (!user || !currentClanId) return;

  db.ref('clans/' + currentClanId + '/members/' + user.uid + '/role').once('value', snap => {
    if (snap.val() === 'owner') {
      Toast.show('أنت مالك النادي — حلّ النادي أو حوّل الملكية أولاً من الأعضاء', 'error');
      return;
    }
    const updates = {};
    updates['clans/' + currentClanId + '/members/' + user.uid] = null;
    updates['clans/' + currentClanId + '/modPerms/' + user.uid] = null;
    updates['users/' + user.uid + '/clan']   = '';
    updates['users/' + user.uid + '/clanId'] = '';
    db.ref().update(updates, () => {
      db.ref('clans/' + currentClanId + '/memberCount').transaction(n => Math.max(0, (n || 1) - 1));
      currentClan = ''; currentClanId = '';
      Toast.show('غادرت النادي.', 'info'); Sounds.play('click');
      renderClan();
    });
  });
}

// ============================================================
//  إعدادات النادي — صورة، نوع، مشرفين وصلاحياتهم (مالك فقط)
// ============================================================
function showClanSettings() {
  const panel   = document.getElementById('clan-settings-panel');
  const content = document.getElementById('clan-settings-content');
  if (!panel || !content) return;
  const isOpen = panel.style.display !== 'none';
  panel.style.display = isOpen ? 'none' : 'block';
  if (isOpen) return;

  const user = auth.currentUser; if (!user) return;

  db.ref('clans/' + currentClanId).once('value', snap => {
    const clan = snap.val(); if (!clan) return;
    const lvl = getClubLevelInfo(clan.totalXp || 0);
    const canChangePhoto = lvl.level >= 2;
    const members = clan.members ? Object.entries(clan.members) : [];
    const others  = members.filter(([uid]) => uid !== user.uid);

    content.innerHTML = `
      <div style="text-align:right">
        <div style="font-size:12px;color:#E2B04C;font-weight:800;margin-bottom:10px">⚙️ إعدادات النادي</div>

        <div style="margin-bottom:12px">
          <div style="font-size:11px;color:#8B8B94;margin-bottom:6px">
            🖼️ صورة النادي ${!canChangePhoto ? '<span style="color:#ff4757">(يتطلب مستوى 2)</span>' : ''}
          </div>
          ${canChangePhoto ? `
            <input type="file" id="clan-photo-input" accept="image/*" style="display:none" onchange="handleClanPhotoUpload(this)">
            <button onclick="document.getElementById('clan-photo-input').click()"
              style="padding:7px 14px;background:rgba(226,176,76,0.12);color:#E2B04C;
                border:1px solid rgba(226,176,76,0.3);border-radius:8px;font-size:11px;cursor:pointer;font-family:inherit">
              📷 تغيير الصورة
            </button>
            <span id="clan-photo-status" style="font-size:10px;color:#8B8B94;margin-right:6px"></span>
          ` : ''}
        </div>

        <div style="margin-bottom:12px">
          <div style="font-size:11px;color:#8B8B94;margin-bottom:6px">نوع النادي</div>
          <div style="display:flex;gap:6px">
            ${Object.entries(CLUB_TYPES).map(([key, t]) => `
              <button onclick="changeClanType('${currentClanId}','${key}')"
                style="flex:1;padding:7px 4px;border-radius:8px;font-size:10px;cursor:pointer;font-family:inherit;
                  background:${clan.type===key?'rgba(226,176,76,0.2)':'rgba(255,255,255,0.05)'};
                  color:${clan.type===key?'#E2B04C':'#8B8B94'};
                  border:1px solid ${clan.type===key?'rgba(226,176,76,0.4)':'rgba(255,255,255,0.1)'}">
                ${t.icon} ${t.label}
              </button>`).join('')}
          </div>
        </div>

        ${(clan.pendingRequests && Object.keys(clan.pendingRequests).length) ? `
          <div style="margin-bottom:12px">
            <div style="font-size:11px;color:#8B8B94;margin-bottom:6px">طلبات الانضمام (${Object.keys(clan.pendingRequests).length})</div>
            ${Object.entries(clan.pendingRequests).map(([uid, r]) => `
              <div style="display:flex;align-items:center;gap:8px;padding:7px;background:rgba(255,255,255,0.04);
                border-radius:8px;margin-bottom:5px">
                <span style="flex:1;font-size:12px;color:#F4F1EA">${escapeHTML(r.username||'لاعب')}</span>
                <button onclick="acceptRequest('${currentClanId}','${uid}','${jsAttrEscape(r.username||'')}')"
                  style="background:#2ed573;color:black;border:none;border-radius:6px;font-size:10px;padding:5px 9px;cursor:pointer;font-family:inherit">قبول</button>
                <button onclick="rejectRequest('${currentClanId}','${uid}')"
                  style="background:#ff4757;color:white;border:none;border-radius:6px;font-size:10px;padding:5px 9px;cursor:pointer;font-family:inherit">رفض</button>
              </div>`).join('')}
          </div>` : ''}

        <div>
          <div style="font-size:11px;color:#8B8B94;margin-bottom:6px">المشرفون وصلاحياتهم</div>
          ${others.map(([uid, m]) => {
            const isMod = m.role === 'moderator';
            const p = (clan.modPerms && clan.modPerms[uid]) || {};
            return `
              <div style="background:rgba(255,255,255,0.04);border-radius:10px;padding:9px;margin-bottom:6px">
                <div style="display:flex;align-items:center;gap:8px;margin-bottom:${isMod?'6px':'0'}">
                  <span style="flex:1;font-size:12px;color:#F4F1EA">${escapeHTML(m.username||'عضو')}</span>
                  ${!isMod
                    ? `<button onclick="promoteToModerator('${currentClanId}','${uid}')" style="background:rgba(226,176,76,0.15);color:#E2B04C;border:1px solid rgba(226,176,76,0.3);border-radius:6px;font-size:9px;padding:4px 8px;cursor:pointer;font-family:inherit">ترقية لمشرف 🛡️</button>`
                    : `<button onclick="demoteModerator('${currentClanId}','${uid}')" style="background:rgba(226,176,76,0.15);color:#E2B04C;border:1px solid rgba(226,176,76,0.3);border-radius:6px;font-size:9px;padding:4px 8px;cursor:pointer;font-family:inherit">تخفيض</button>`}
                </div>
                ${isMod ? `
                  <div style="display:flex;flex-wrap:wrap;gap:4px">
                    ${[['notify','📢 إشعارات'],['createGames','🃏 جلسات'],['acceptMembers','✅ قبول أعضاء'],['kickMembers','🚫 طرد أعضاء']].map(([perm,label]) => `
                      <button onclick="toggleModPerm('${currentClanId}','${uid}','${perm}',${!p[perm]})"
                        style="font-size:9px;padding:4px 7px;border-radius:6px;cursor:pointer;font-family:inherit;
                          background:${p[perm]?'rgba(46,213,115,0.15)':'rgba(255,255,255,0.04)'};
                          color:${p[perm]?'#2ed573':'#666'};
                          border:1px solid ${p[perm]?'rgba(46,213,115,0.3)':'rgba(255,255,255,0.08)'}">
                        ${label} ${p[perm]?'✓':''}
                      </button>`).join('')}
                  </div>` : ''}
              </div>`;
          }).join('') || '<div style="font-size:11px;color:#8B8B94;text-align:center;padding:8px">لا يوجد أعضاء آخرين بعد</div>'}
        </div>

        <div style="margin-top:14px;padding-top:12px;border-top:1px solid rgba(255,255,255,0.07)">
          <button onclick="confirmDisbandClan('${currentClanId}')"
            style="width:100%;padding:9px;background:rgba(255,71,87,0.1);color:#ff4757;
              border:1px solid rgba(255,71,87,0.3);border-radius:10px;font-size:11px;
              cursor:pointer;font-weight:700;font-family:inherit">
            🗑️ حل النادي نهائياً
          </button>
        </div>
      </div>`;
  });
}

// صورة النادي — نفس نمط رفع صورة البروفايل (ضغط + رفع لـ Storage)، مالك فقط + مستوى 2+
function handleClanPhotoUpload(input) {
  const file = input.files[0];
  if (!file || !file.type.startsWith('image/')) { Toast.show('يرجى اختيار صورة', 'error'); return; }
  const status = document.getElementById('clan-photo-status');
  if (status) status.textContent = '⏳ جاري الرفع...';

  const reader = new FileReader();
  reader.onload = e => {
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = 240; canvas.height = 240;
      const ctx = canvas.getContext('2d');
      const size = Math.min(img.width, img.height);
      ctx.drawImage(img, (img.width-size)/2, (img.height-size)/2, size, size, 0, 0, 240, 240);
      canvas.toBlob(blob => {
        firebase.storage().ref('clubs/' + currentClanId + '.jpg').put(blob, { contentType: 'image/jpeg' })
          .then(s => s.ref.getDownloadURL())
          .then(url => {
            db.ref('clans/' + currentClanId + '/photoURL').set(url, () => {
              if (status) status.textContent = '✅ تم';
              Toast.show('تم تحديث صورة النادي', 'success');
              renderClan();
            });
          })
          .catch(() => { if (status) status.textContent = '❌ فشل الرفع'; });
      }, 'image/jpeg', 0.8);
    };
    img.src = e.target.result;
  };
  reader.readAsDataURL(file);
}

function changeClanType(clanId, newType) {
  db.ref('clans/' + clanId + '/type').set(newType, err => {
    if (!err) { Toast.show(`تم التغيير إلى: ${CLUB_TYPES[newType].label}`, 'success'); showClanSettings(); showClanSettings(); renderClan(); }
  });
}

function acceptRequest(clanId, uid, username) {
  db.ref('clans/' + clanId).once('value', snap => {
    const clan = snap.val(); if (!clan) return;
    const lvl = getClubLevelInfo(clan.totalXp || 0);
    if ((clan.memberCount||1) >= lvl.maxMembers) { Toast.show('النادي مكتمل العدد!', 'error'); return; }

    const updates = {};
    updates['clans/' + clanId + '/members/' + uid] = { username, role: 'member', joinedAt: Date.now() };
    updates['clans/' + clanId + '/pendingRequests/' + uid] = null;
    updates['users/' + uid + '/clan']   = clan.name;
    updates['users/' + uid + '/clanId'] = clanId;
    db.ref().update(updates, () => {
      db.ref('clans/' + clanId + '/memberCount').transaction(n => (n||1)+1);
      if (typeof sendNotification === 'function') sendNotification(uid, 'system', '🛡️ تم قبولك بالنادي', `أنت الآن عضو في [ ${clan.name} ]`);
      Toast.show(`تم قبول ${username}!`, 'success');
      showClanSettings(); showClanSettings();
    });
  });
}

function rejectRequest(clanId, uid) {
  db.ref('clans/' + clanId + '/pendingRequests/' + uid).remove(() => {
    Toast.show('تم رفض الطلب.', 'info');
    showClanSettings(); showClanSettings();
  });
}

function promoteToModerator(clanId, uid) {
  db.ref('clans/' + clanId + '/members/' + uid + '/role').set('moderator', () => {
    Toast.show('تمت الترقية لمشرف 🛡️', 'success');
    showClanSettings(); showClanSettings();
  });
}

function demoteModerator(clanId, uid) {
  const updates = {};
  updates['clans/' + clanId + '/members/' + uid + '/role'] = 'member';
  updates['clans/' + clanId + '/modPerms/' + uid] = null;
  db.ref().update(updates, () => {
    Toast.show('تم تخفيض الرتبة', 'info');
    showClanSettings(); showClanSettings();
  });
}

function toggleModPerm(clanId, uid, perm, value) {
  db.ref('clans/' + clanId + '/modPerms/' + uid + '/' + perm).set(value, () => {
    showClanSettings(); showClanSettings();
  });
}

// ============================================================
//  شات النادي + الإعلانات (صلاحية notify)
// ============================================================
function listenToClanChat() {
  if (clanChatListener) { clanChatListener.off(); clanChatListener = null; }
  if (!currentClanId) return;

  const box = document.getElementById('clan-chat-messages');
  clanChatListener = db.ref('clan_chat/' + currentClanId).limitToLast(50);
  clanChatListener.on('child_added', snap => {
    const msg = snap.val(); if (!msg || !box) return;
    const isAnnounce = msg.type === 'announcement';
    const bubble = document.createElement('div');
    if (isAnnounce) {
      bubble.style.cssText = 'background:rgba(226,176,76,0.12);border:1px solid rgba(226,176,76,0.35);border-radius:10px;padding:8px 10px;font-size:12px;color:#d8c8ff';
      bubble.innerHTML = `<b>📢 ${escapeHTML(msg.sender||'')}:</b> ${escapeHTML(msg.text||'')}`;
    } else {
      bubble.style.cssText = 'background:rgba(255,255,255,0.05);border-radius:10px;padding:7px 10px;font-size:12px;color:#F4F1EA';
      bubble.innerHTML = `<b style="color:#E2B04C">${escapeHTML(msg.sender||'')}:</b> ${escapeHTML(msg.text||'')}`;
    }
    box.appendChild(bubble);
    box.scrollTop = box.scrollHeight;
  });
}

function sendClanMessage() {
  const input = document.getElementById('clan-chat-input');
  const user  = auth.currentUser;
  if (!user || !input || !currentClanId) return;
  const text = input.value.trim(); if (!text) return;
  input.value = '';
  db.ref('clan_chat/' + currentClanId).push({ sender: currentUsername, text, timestamp: firebase.database.ServerValue.TIMESTAMP });
}

function openClanAnnouncementBox() {
  const text = prompt('نص الإعلان لكل أعضاء النادي:');
  if (!text || !text.trim()) return;
  db.ref('clan_chat/' + currentClanId).push({
    sender: currentUsername, text: text.trim(), type: 'announcement',
    timestamp: firebase.database.ServerValue.TIMESTAMP
  });
}

// زر "ابدأ جلسة" — يفتح مليون عادي وينادي بإعلان بالشات (مو تكامل غرف عميق، بس دعوة فعلية)
function startClubGameSession(clanId) {
  db.ref('clan_chat/' + clanId).push({
    sender: currentUsername, text: '🃏 ابدأ جلسة مليون، انضموا!', type: 'announcement',
    timestamp: firebase.database.ServerValue.TIMESTAMP
  });
  if (typeof showFriendlyGamePopup === 'function') showFriendlyGamePopup('million');
}

// ============================================================
//  إضافة خبرة للنادي (تُستدعى من أي مكان، مثل بعد فوز بمليون)
// ============================================================
function addClubXP(amount) {
  if (!currentClanId || !amount) return;
  db.ref('clans/' + currentClanId + '/totalXp').transaction(xp => (xp || 0) + amount);
}

// ============================================================
//  قائمة الأعضاء — مع شارات الرتب وحالة الأونلاين وصلاحيات الإدارة
// ============================================================
function showClanMembers() {
  const modal   = document.getElementById('profile-modal');
  const content = document.getElementById('profile-content');
  if (!modal || !content) return;
  resetModalStack();
  modal.style.display = 'flex';
  content.innerHTML = '<div style="color:#8B8B94;text-align:center;padding:20px">جاري التحميل...</div>';

  const user = auth.currentUser; if (!user || !currentClanId) return;

  db.ref('clans/' + currentClanId).once('value', cSnap => {
    const clan = cSnap.val(); if (!clan) return;
    const perms   = getMyClubPerms(clan, user.uid);
    const members = clan.members ? Object.entries(clan.members) : [];
    const roleRank = { owner: 3, moderator: 2, member: 1 };
    members.sort((a, b) => (roleRank[b[1].role]||1) - (roleRank[a[1].role]||1));

    const roleBadge = { owner: ['👑','المالك','#E2B04C'], moderator: ['🛡️','مشرف','#E2B04C'], member: ['','عضو','#8B8B94'] };

    content.innerHTML = `
      <div style="text-align:right">
        <h3 style="margin:0 0 12px;color:#E2B04C;font-size:15px">
          🛡️ أعضاء [ ${escapeHTML(clan.name)} ]
          <span style="font-size:11px;color:#8B8B94;font-weight:400">(${members.length})</span>
        </h3>
        <div style="display:flex;flex-direction:column;gap:6px" id="clan-members-list"></div>
      </div>`;

    const list = document.getElementById('clan-members-list');
    members.forEach(([uid, m]) => {
      const [icon, label, color] = roleBadge[m.role] || roleBadge.member;
      const isMe = uid === user.uid;
      const canKick = perms.kickMembers && !isMe && m.role !== 'owner';

      const row = document.createElement('div');
      row.style.cssText = `display:flex;align-items:center;gap:10px;padding:10px;
        background:rgba(255,255,255,0.04);border:1px solid rgba(255,255,255,0.07);
        border-radius:12px;${isMe?'border-color:rgba(226,176,76,0.3)':''}`;

      const av = renderAvatarHTML({ username: m.username, photoURL: m.photoURL }, 36);

      row.innerHTML = `
        ${av}
        <div style="flex:1;min-width:0">
          <div style="font-size:13px;font-weight:700;color:#F4F1EA">
            ${escapeHTML(m.username||'عضو')} ${isMe ? '<span style="font-size:9px;color:#E2B04C">(أنت)</span>' : ''}
          </div>
          <div style="font-size:11px;margin-top:1px;color:${color}">${icon} ${label}</div>
        </div>
        ${canKick ? `<button onclick="kickMember('${currentClanId}','${uid}','${jsAttrEscape(m.username||'')}')"
          style="background:rgba(255,71,87,0.15);color:#ff4757;border:1px solid rgba(255,71,87,0.3);
            border-radius:6px;font-size:9px;padding:4px 8px;cursor:pointer;font-family:inherit;flex-shrink:0">طرد</button>` : ''}`;
      list.appendChild(row);
    });
  });
}

function kickMember(clanId, uid, username) {
  if (!confirm(`طرد ${username} من النادي؟`)) return;
  const updates = {};
  updates['clans/' + clanId + '/members/' + uid] = null;
  updates['clans/' + clanId + '/modPerms/' + uid] = null;
  updates['users/' + uid + '/clan']   = '';
  updates['users/' + uid + '/clanId'] = '';
  db.ref().update(updates, () => {
    db.ref('clans/' + clanId + '/memberCount').transaction(n => Math.max(0, (n||1)-1));
    Toast.show(`تم طرد ${username}`, 'info');
    showClanMembers();
  });
}

function confirmDisbandClan(clanId) {
  if (!confirm('هل أنت متأكد؟ سيتم حل النادي وطرد جميع الأعضاء نهائياً!')) return;
  if (!confirm('هذا الإجراء لا يمكن التراجع عنه. تأكيد نهائي؟')) return;

  db.ref('clans/' + clanId).once('value', snap => {
    const clan = snap.val(); if (!clan) return;
    const members = clan.members || {};
    const updates = {};
    Object.keys(members).forEach(uid => {
      updates['users/' + uid + '/clan']   = '';
      updates['users/' + uid + '/clanId'] = '';
    });
    updates['clanNamesLower/' + encodeURIComponent(normalizeClubName(clan.name))] = null;

    db.ref().update(updates).then(() => {
      db.ref('clans/' + clanId).remove();
      if (clanChatListener) { clanChatListener.off(); clanChatListener = null; }
      currentClan = ''; currentClanId = '';
      Toast.show('تم حل النادي', 'info');
      closeProfileModal();
      renderClan();
    });
  });
}

// ============================================================
//  إعادة تصفير كاملة (مرة واحدة فقط) — تحذف كل النوادي الحالية
//  وتزيل عضوية كل لاعب منها، للبدء من جديد بالنظام الجديد.
//
//  مهم: هذا إجراء مدمّر ولا يمكن التراجع عنه. يُستدعى يدوياً
//  من لوحة الإدارة (admin.js) من حساب مشرف فقط.
// ============================================================
function adminWipeAllClans() {
  if (!isAdmin) { Toast.show('للمشرفين فقط', 'error'); return; }
  if (!confirm('⚠️ سيُحذف كل نادٍ موجود وتُزال عضوية كل لاعب منه نهائياً. متأكد؟')) return;
  if (prompt('اكتب "حذف" بالضبط للتأكيد النهائي:') !== 'حذف') { Toast.show('تم الإلغاء', 'info'); return; }

  // 1) نظّف حقل النادي من كل المستخدمين (شبكة أمان حتى لو فيه بيانات غير متّسقة)
  db.ref('users').once('value', snap => {
    const updates = {};
    snap.forEach(s => {
      updates['users/' + s.key + '/clan']   = '';
      updates['users/' + s.key + '/clanId'] = '';
    });
    // 2) احذف كل النوادي وفهرس الأسماء
    updates['clans'] = null;
    updates['clanNamesLower'] = null;
    db.ref().update(updates, err => {
      if (err) { Toast.show('فشل التصفير: ' + err.message, 'error'); return; }
      Toast.show('✅ تم تصفير كل النوادي بنجاح', 'success');
    });
  });
}
