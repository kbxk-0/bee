// ============================================================
//  js/settings.js — bee platform
//  صفحة إعدادات المستخدم
// ============================================================

// الأيقونات (خطية، نفس أسلوب التطبيق)
const ST_ICONS = {
  back:   '<path d="M9 6l6 6-6 6"/>',
  ch:     '<path d="M15 6l-6 6 6 6"/>',
  mail:   '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7l9 6 9-6"/>',
  user:   '<circle cx="12" cy="8" r="4"/><path d="M4 21c1-4 4-6 8-6s7 2 8 6"/>',
  lock:   '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 018 0v3"/>',
  eye:    '<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  shield: '<path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/>',
  gift:   '<rect x="3" y="9" width="18" height="12" rx="2"/><path d="M12 9v12M3 13h18M12 9c-3 0-5-4-2-5s2 5 2 5zm0 0c3 0 5-4 2-5s-2 5-2 5z"/>',
  chat:   '<path d="M4 5h16v11H9l-5 4z"/>',
  bell:   '<path d="M6 17V11a6 6 0 0112 0v6l2 2H4z"/><path d="M10 21h4"/>',
  out:    '<path d="M9 4H5v16h4M16 8l4 4-4 4M20 12H9"/>',
  trash:  '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>',
  group:  '<circle cx="9" cy="8" r="3.5"/><path d="M2 20c.7-3.5 3.3-5 7-5s6.3 1.5 7 5M16 5a3.5 3.5 0 010 7M18 15c2 .6 3.4 2 4 5"/>',
  coin:   '<circle cx="12" cy="12" r="9"/><path d="M12 7v10M9.5 9.5h4a1.8 1.8 0 010 3.6h-3a1.8 1.8 0 000 3.6h4"/>'
};
function stIcon(n) { return '<svg viewBox="0 0 24 24" aria-hidden="true">' + (ST_ICONS[n] || '') + '</svg>'; }

// مفاتيح التبديل: المسار داخل users/<uid>
const ST_PRIVACY = [
  { path: 'privacy/showOnline', icon: 'eye',    title: 'حالة الأونلاين',      sub: 'يرى أصدقاؤك أنك متصل' },
  { path: 'privacy/showStats',  icon: 'shield', title: 'إحصائيات الألعاب',    sub: 'يرى الآخرون نتائجك' },
  { path: 'privacy/allowGifts', icon: 'gift',   title: 'استقبال الهدايا',     sub: 'يمكن للاعبين إهداؤك' },
  { path: 'privacy/allowPM',    icon: 'chat',   title: 'الرسائل الخاصة',      sub: 'يمكن لأي لاعب مراسلتك' }
];
const ST_NOTIFS = [
  { path: 'notifSettings/friends',  icon: 'user',  title: 'الأصدقاء',   sub: 'عند إضافة صديق جديد' },
  { path: 'notifSettings/gifts',    icon: 'gift',  title: 'الهدايا',    sub: 'عند استلام هدية' },
  { path: 'notifSettings/transfer', icon: 'coin',  title: 'التحويلات',  sub: 'عند استلام كوينز' },
  { path: 'notifSettings/clan',     icon: 'group', title: 'النادي',     sub: 'رسائل وتحديثات النادي' }
];
let _stUser = {};

function stValue(path) {
  const parts = path.split('/');
  const v = (_stUser[parts[0]] || {})[parts[1]];
  return v !== false;   // الافتراضي: مفعّل
}

function stToggleRow(item) {
  const on = stValue(item.path);
  return '<div class="st-row" role="switch" tabindex="0" aria-checked="' + on + '" data-path="' + item.path + '" onclick="stToggle(this)">' +
    '<div class="st-ico">' + stIcon(item.icon) + '</div>' +
    '<div class="st-g"><b>' + item.title + '</b><small>' + item.sub + '</small></div>' +
    '<span class="st-sw' + (on ? ' on' : '') + '"></span></div>';
}

function stToggle(el) {
  const user = auth.currentUser; if (!user) return;
  const path = el.getAttribute('data-path');
  const parts = path.split('/');
  const next = !stValue(path);
  const apply = v => {
    _stUser[parts[0]] = Object.assign({}, _stUser[parts[0]], { [parts[1]]: v });
    el.setAttribute('aria-checked', v);
    el.querySelector('.st-sw').classList.toggle('on', v);
  };
  apply(next);
  Sounds.play('toggle'); Haptic.light();
  db.ref('users/' + user.uid + '/' + path).set(next).catch(() => {
    apply(!next);
    Toast.show('تعذّر الحفظ، حاول مرة أخرى', 'error');
  });
}

function openNotifSettings() {
  beeSheet.open('الإشعارات', '<div class="st-grp st-sheet">' + ST_NOTIFS.map(stToggleRow).join('') + '</div>');
}

function openSettings() {
  document.getElementById('settings-panel')?.remove();
  const user = auth.currentUser; if (!user) return;

  const panel = document.createElement('div');
  panel.id = 'settings-panel';
  panel.className = 'st-page';

  db.ref('users/' + user.uid).once('value', snap => {
    const u = _stUser = snap.val() || {};
    const since = user.metadata && user.metadata.creationTime
      ? new Date(user.metadata.creationTime).toLocaleDateString('ar-u-nu-latn', { day: 'numeric', month: 'long', year: 'numeric' })
      : '—';
    const ver = (typeof BEE_BRAND !== 'undefined' ? BEE_BRAND.nameAr : 'bee') + ' · الإصدار 1.0.0';

    panel.innerHTML =
      '<div class="st-wrap">' +
        '<div class="st-top"><button class="st-back" aria-label="رجوع" onclick="document.getElementById(\'settings-panel\').remove()">' + stIcon('back') + '</button><h1>الإعدادات</h1></div>' +

        '<div class="st-prof" onclick="document.getElementById(\'settings-panel\').remove();showEditProfile()">' +
          '<div class="st-hexav">' + renderAvatarHTML(u, 56, 'border-radius:0;width:100%;height:100%') + '</div>' +
          '<div class="st-g"><b class="st-name">' + escapeHTML(u.username || 'لاعب') + '</b><small>تعديل الاسم والصورة</small></div>' +
          '<span class="st-chev">' + stIcon('ch') + '</span></div>' +

        '<div class="st-gt">الحساب</div>' +
        '<div class="st-grp">' +
          '<div class="st-row"><div class="st-ico">' + stIcon('mail') + '</div><div class="st-g"><small>البريد</small><b class="st-ltr">' + escapeHTML(user.email || '—') + '</b></div></div>' +
          '<div class="st-row"><div class="st-ico">' + stIcon('user') + '</div><div class="st-g"><small>عضو منذ</small><b>' + since + '</b></div></div>' +
          '<div class="st-row st-tap" onclick="changePassword()"><div class="st-ico">' + stIcon('lock') + '</div><div class="st-g"><b>تغيير كلمة المرور</b></div><span class="st-chev">' + stIcon('ch') + '</span></div>' +
        '</div>' +

        '<div class="st-gt">الخصوصية</div>' +
        '<div class="st-grp">' + ST_PRIVACY.map(stToggleRow).join('') + '</div>' +

        '<div class="st-gt">عام</div>' +
        '<div class="st-grp">' +
          '<div class="st-row st-tap" onclick="openNotifSettings()"><div class="st-ico">' + stIcon('bell') + '</div><div class="st-g"><b>الإشعارات</b><small>أصدقاء، هدايا، تحويلات، نادي</small></div><span class="st-chev">' + stIcon('ch') + '</span></div>' +
          '<div class="st-row st-tap" onclick="doLogout()"><div class="st-ico">' + stIcon('out') + '</div><div class="st-g"><b>تسجيل الخروج</b></div></div>' +
        '</div>' +

        '<div class="st-grp st-danger" style="margin-top:18px">' +
          '<div class="st-row st-tap" onclick="confirmDeleteAccount()"><div class="st-ico">' + stIcon('trash') + '</div><div class="st-g"><b>حذف الحساب نهائيًا</b><small>يُحذف حسابك وبياناتك ولا يمكن التراجع</small></div></div>' +
        '</div>' +

        '<div class="st-ver">' + ver + '</div>' +
      '</div>';

    document.body.appendChild(panel);
  });
}

// ===== تغيير كلمة المرور =====
function changePassword() {
  const user = auth.currentUser; if (!user) return;
  auth.sendPasswordResetEmail(user.email).then(() => {
    Toast.show(` تم إرسال رابط تغيير كلمة المرور إلى:\n${user.email}`, 'success');
  }).catch(err => Toast.show('خطأ: ' + err.message));
}

// ===== تسجيل الخروج =====
function doLogout() {
  auth.signOut().then(() => {
    beeSheet.close();
    document.getElementById('settings-panel')?.remove();
  });
}

// ===== حذف الحساب =====
function confirmDeleteAccount() {
  if (!confirm(' هذا الإجراء نهائي — سيُحذف حسابك وبياناتك كاملاً.\n\nهل أنت متأكد؟')) return;
  if (!confirm('تأكيد نهائي — حذف الحساب؟')) return;

  const user = auth.currentUser; if (!user) return;
  const uid  = user.uid;

  db.ref('users/' + uid).remove().then(() => {
    db.ref('friends/' + uid).remove();
    db.ref('notifications/' + uid).remove();
    db.ref('game_history/' + uid).remove();
    return user.delete();
  }).then(() => {
    Toast.show('تم حذف الحساب.', 'success');
  }).catch(err => {
    if (err.code === 'auth/requires-recent-login') {
      Toast.show('لحذف الحساب يجب تسجيل الدخول مجدداً أولاً.', 'info');
      auth.signOut();
    } else {
      Toast.show('خطأ: ' + err.message, 'error');
    }
  });
}
