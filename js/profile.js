// ============================================================
//  js/profile.js — bee platform
//  الملف الشخصي: عرض + تعديل + popup الإحصائيات
// ============================================================

// ===== عرض ملف أي لاعب (صفحة كاملة) =====
const PF_ICONS = {
  back:  '<path d="M9 6l6 6-6 6"/>',
  ch:    '<path d="M15 6l-6 6 6 6"/>',
  plus:  '<path d="M12 5v14M5 12h14"/>',
  check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
  chart: '<path d="M4 20V10M10 20V4M16 20v-8M22 20H2"/>',
  cup:   '<path d="M7 4h10v5a5 5 0 01-10 0zM7 6H4v2a3 3 0 003 3M17 6h3v2a3 3 0 01-3 3M12 14v4M8 20h8"/>',
  gift:  '<rect x="3" y="9" width="18" height="12" rx="2"/><path d="M12 9v12M3 13h18M12 9c-3 0-5-4-2-5s2 5 2 5zm0 0c3 0 5-4 2-5s-2 5-2 5z"/>',
  chat:  '<path d="M4 5h16v11H9l-5 4z"/>',
  coin:  '<circle cx="12" cy="12" r="9"/><path d="M12 7v10M9.5 9.5h4a1.8 1.8 0 010 3.6h-3a1.8 1.8 0 000 3.6h4"/>',
  user:  '<circle cx="12" cy="8" r="4"/><path d="M4 21c1-4 4-6 8-6s7 2 8 6"/>',
  shirt: '<path d="M8 4l-5 3 2 4 3-1v10h8V10l3 1 2-4-5-3a4 4 0 01-8 0z"/>',
  link:  '<path d="M10 14a4 4 0 005.7 0l3-3a4 4 0 00-5.7-5.7l-1 1M14 10a4 4 0 00-5.7 0l-3 3a4 4 0 005.7 5.7l1-1"/>',
  sliders: '<path d="M5 7h9M18 7h1M5 17h1M10 17h9"/><circle cx="16" cy="7" r="2"/><circle cx="8" cy="17" r="2"/>'
};
function pfIcon(n) { return '<svg viewBox="0 0 24 24" aria-hidden="true">' + (PF_ICONS[n] || '') + '</svg>'; }

let _profilePageUid = null;

function closeProfilePage() {
  document.getElementById('profile-page')?.remove();
  _profilePageUid = null;
}

// يعيد رسم الصفحة المفتوحة (بعد حفظ الحالة أو تغيير الاسم/الصورة)
function refreshProfilePage() {
  if (_profilePageUid && document.getElementById('profile-page')) viewProfile(_profilePageUid, true);
}

// يفتح نافذة فرعية (إحصائيات، إنجازات، ...) فوق الصفحة، وزر «إغلاق» يرجعك لها
function profileSub(fnName, arg) {
  const fn = window[fnName]; if (typeof fn !== 'function') return;
  resetModalStack();
  fn(arg);
  resetModalStack();
}

function pfRow(icon, title, sub, onclick, opts) {
  opts = opts || {};
  const tap = onclick && !opts.disabled;
  return '<div class="pf-row' + (tap ? ' pf-tap' : '') + (opts.disabled ? ' pf-off' : '') + (opts.danger ? ' pf-danger' : '') + '"' +
    (tap ? ' onclick="' + onclick + '"' : '') + '>' +
    '<div class="pf-ico">' + pfIcon(icon) + '</div>' +
    '<div class="pf-g"><b>' + title + '</b>' + (sub ? '<small>' + sub + '</small>' : '') + '</div>' +
    (opts.value != null ? '<span class="pf-val">' + opts.value + '</span>' : (tap ? '<span class="pf-chev">' + pfIcon('ch') + '</span>' : '')) +
    '</div>';
}

function viewProfile(uid, silent) {
  if (!silent) {
    document.getElementById('profile-page')?.remove();
    const loading = document.createElement('div');
    loading.id = 'profile-page'; loading.className = 'pf-page';
    loading.innerHTML = '<div class="pf-wrap"><div class="pf-top"><button class="pf-back" aria-label="رجوع" onclick="closeProfilePage()">' + pfIcon('back') + '</button></div><div class="pf-load">جارٍ التحميل…</div></div>';
    document.body.appendChild(loading);
  }
  _profilePageUid = uid;

  db.ref('users/' + uid).once('value', snap => {
    const page = document.getElementById('profile-page');
    if (!page || _profilePageUid !== uid) return;
    const u = snap.val();
    if (!u) {
      page.innerHTML = '<div class="pf-wrap"><div class="pf-top"><button class="pf-back" aria-label="رجوع" onclick="closeProfilePage()">' + pfIcon('back') + '</button></div><div class="pf-load">اللاعب غير موجود</div></div>';
      return;
    }
    const me = auth.currentUser;
    const isMe = !!me && me.uid === uid;
    const name = u.username || 'لاعب';
    const qName = escapeHTML(name).replace(/'/g, '&#39;');
    const lvl = u.level || 1;

    const covers = {
      bg_gold:    'linear-gradient(135deg,#1c1500,#3a2c0c)',
      bg_purple:  'linear-gradient(135deg,#0d0a1c,#2a1a4a)',
      bg_green:   'linear-gradient(135deg,#0a1a0e,#16401f)',
      bg_red:     'linear-gradient(135deg,#1a0a0a,#4a1a1a)',
      bg_default: 'linear-gradient(135deg,#14100a,#2a1f0c)'
    };
    const cover = covers[u.profileBg] || covers.bg_default;

    const color = u.avatarColor || getAvatarColor(name);
    const inner = u.photoURL
      ? '<img src="' + u.photoURL + '" alt="">'
      : '<span style="background:' + color + '">' + escapeHTML(name.charAt(0).toUpperCase()) + '</span>';

    const medals = [5, 10, 20, 50].map((n, i) =>
      '<div class="pf-med m' + i + (lvl >= n ? ' on' : '') + '" title="المستوى ' + n + '">' + n + '</div>').join('') +
      (u.isVIP ? '<div class="pf-med vip on">VIP</div>' : '') +
      (u.isAdmin ? '<div class="pf-med adm on">إدارة</div>' : '');

    const subline = [
      u.title ? '<span style="color:' + escapeHTML(u.titleColor || '#E2B04C') + '">' + escapeHTML(u.title) + '</span>' : '',
      u.clan ? escapeHTML(u.clan) : ''
    ].filter(Boolean).join(' · ');

    let bioHtml = '';
    if (isMe) {
      bioHtml = '<div class="pf-bioedit"><input type="text" id="bio-input" value="' + escapeHTML(u.bio || '') + '" maxlength="60" placeholder="اكتب حالتك…">' +
        '<button onclick="saveFullProfile()">حفظ</button></div>';
    } else if (u.bio) {
      bioHtml = '<div class="pf-bio">"' + escapeHTML(u.bio) + '"</div>';
    }

    let rows = '';
    if (isMe) {
      rows += pfRow('coin', 'رصيدك', '', null, { value: Number(typeof currentCoins !== 'undefined' ? currentCoins : 0).toLocaleString('en-US') });
      rows += pfRow('user', 'تعديل الاسم والصورة', '', 'showEditProfile()');
      rows += pfRow('shirt', 'تجهيز الشخصية', 'الألقاب والإطارات والمؤثرات', "profileSub('openLoadout')");
      rows += pfRow('link', 'نظام الإحالة', '', "profileSub('openReferral')");
    } else {
      rows += '<div id="pf-friend-slot">' + pfRow('plus', 'إضافة صديق', '', "pfAddFriend('" + uid + "','" + qName + "')") + '</div>';
      const pmOff = u.privacy && u.privacy.allowPM === false;
      const giftOff = u.privacy && u.privacy.allowGifts === false;
      rows += pfRow('chat', 'رسالة خاصة', pmOff ? 'اللاعب أغلق الرسائل الخاصة' : '', "startConversationWith('" + uid + "','" + qName + "');closeProfilePage()", { disabled: pmOff });
      rows += pfRow('gift', 'إرسال هدية', giftOff ? 'اللاعب لا يستقبل هدايا' : '', "openGiftPicker('" + uid + "','" + qName + "')", { disabled: giftOff });
    }
    const statsOff = !isMe && u.privacy && u.privacy.showStats === false;
    rows += pfRow('chart', 'إحصائيات الألعاب', statsOff ? 'اللاعب أخفى إحصائياته' : 'فوز، خسارة، آخر المباريات', "showPlayerStats('" + uid + "')", { disabled: statsOff });
    rows += pfRow('cup', 'الإنجازات', '', "showAchievements('" + uid + "')");
    if (isMe) rows += pfRow('sliders', 'الإعدادات', '', 'closeProfilePage();openSettings()');
    if (isAdmin && !isMe) rows += pfRow('coin', 'منح كوينز', 'للأدمن فقط', "adminGiveCoinsToUser('" + uid + "','" + qName + "')", { danger: true });

    page.innerHTML =
      '<div class="pf-wrap">' +
        '<div class="pf-cover" style="background:' + cover + '">' +
          '<svg class="pf-pat" viewBox="0 0 390 170" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><defs><pattern id="pfhp" width="52" height="60" patternUnits="userSpaceOnUse"><path d="M26 2l22 13v26L26 54 4 41V15z" fill="none" stroke="#E2B04C" stroke-width="1.4"/></pattern></defs><rect width="390" height="170" fill="url(#pfhp)"/></svg>' +
          '<div class="pf-top"><button class="pf-back" aria-label="رجوع" onclick="closeProfilePage()">' + pfIcon('back') + '</button></div>' +
        '</div>' +
        '<div class="pf-hero">' +
          '<div class="pf-av' + (u.isVIP ? ' vip' : '') + '"><div class="pf-avi">' + inner + '</div></div>' +
          '<h1 class="pf-name">' + escapeHTML(name) + '</h1>' +
          (subline ? '<div class="pf-sub">' + subline + '</div>' : '') +
          '<div class="pf-medals">' + medals + '</div>' +
          '<div class="pf-lvl">المستوى ' + lvl + '</div>' +
          bioHtml +
        '</div>' +
        '<div class="pf-grp">' + rows + '</div>' +
      '</div>';
  });

  // حالة الصداقة (للاعب آخر)
  const me = auth.currentUser;
  if (me && me.uid !== uid) {
    db.ref('friends/' + me.uid + '/' + uid).once('value', fs => {
      const slot = document.getElementById('pf-friend-slot');
      if (slot && fs.val()) slot.innerHTML = pfRow('check', 'أصدقاء', '', null, { disabled: true });
    });
  }
}

function pfAddFriend(uid, name) {
  sendFriendRequest(uid, name, null);
  const slot = document.getElementById('pf-friend-slot');
  if (slot) slot.innerHTML = pfRow('check', 'أصدقاء', '', null, { disabled: true });
}

// ===== حفظ البروفايل =====
function saveFullProfile() {
  const user = auth.currentUser; if (!user) return;
  const bio  = document.getElementById('bio-input')?.value.trim() || '';

  db.ref('users/' + user.uid).update({ bio }, err => {
    if (!err) {
      Toast.show('تم حفظ الحالة', 'success'); Sounds.play('success'); Haptic.success();
      refreshProfilePage();
    }
  });
}

// ===== تعديل الاسم واللون (popup تعديل) =====
function showEditProfile() {
  const modal   = document.getElementById('profile-modal');
  const content = document.getElementById('profile-content');
  if (!modal || !content) return;
  modal.style.display = 'flex';

  const colors = ['#6c63ff','#ff6584','#2ed573','#ffd700','#00d2d3',
                  '#ff4757','#E2B04C','#ff9f43','#1dd1a1','#54a0ff'];
  const currentColor = getAvatarColor(currentUsername);

  // جلب الصورة الحالية لو موجودة
  const user = auth.currentUser;
  db.ref('users/' + user.uid + '/photoURL').once('value', snap => {
    const photoURL = snap.val() || '';

    const avatarHtml = photoURL
      ? `<img id="avatar-preview" src="${photoURL}"
           style="width:72px;height:72px;border-radius:50%;object-fit:cover;
             border:3px solid rgba(226,176,76,0.5);margin:0 auto 6px;display:block;cursor:pointer"
           onclick="document.getElementById('photo-upload-input').click()">`
      : `<div id="avatar-preview"
           onclick="document.getElementById('photo-upload-input').click()"
           style="width:72px;height:72px;border-radius:50%;background:${currentColor};
             display:flex;align-items:center;justify-content:center;cursor:pointer;
             font-size:28px;font-weight:bold;color:white;margin:0 auto 6px;
             border:3px solid rgba(226,176,76,0.3)">
           ${currentUsername.charAt(0).toUpperCase()}
         </div>`;

    content.innerHTML = `
      <h3 style="margin:0 0 14px;color:var(--accent);font-size:15px"> تعديل الملف</h3>

      ${avatarHtml}

      <div style="text-align:center;margin-bottom:14px">
        <input type="file" id="photo-upload-input" accept="image/*"
          style="display:none" onchange="handlePhotoUpload(this)">
        <button onclick="document.getElementById('photo-upload-input').click()"
          style="background:rgba(226,176,76,0.12);border:1px solid rgba(226,176,76,0.3);
            color:#E2B04C;padding:6px 16px;border-radius:10px;font-size:11px;
            cursor:pointer;font-family:inherit;font-weight:700">
           تغيير الصورة
        </button>
        ${photoURL ? `<button onclick="removePhoto()"
          style="background:rgba(255,71,87,0.12);border:1px solid rgba(255,71,87,0.3);
            color:#ff4757;padding:6px 12px;border-radius:10px;font-size:11px;
            cursor:pointer;font-family:inherit;font-weight:700;margin-right:6px">
           حذف
        </button>` : ''}
        <div id="upload-status" style="font-size:10px;color:#8B8B94;margin-top:5px"></div>
      </div>

      <div style="font-size:12px;color:#8B8B94;margin-bottom:8px;text-align:center">اختر لون الأفاتار</div>
      <div style="display:flex;flex-wrap:wrap;gap:8px;justify-content:center;margin-bottom:14px">
        ${colors.map(c => `
          <div onclick="selectAvatarColor('${c}')" data-color="${c}"
            style="width:28px;height:28px;border-radius:50%;background:${c};cursor:pointer;
              border:2px solid ${c === currentColor ? 'white' : 'transparent'};transition:transform .15s">
          </div>`).join('')}
      </div>

      <div style="font-size:12px;color:#8B8B94;margin-bottom:6px;text-align:right">اسم المستخدم</div>
      <input type="text" id="edit-username-input" value="${escapeHTML(currentUsername)}"
        maxlength="15" class="input-field" style="margin-bottom:6px;text-align:center">
      <div style="font-size:10px;color:#8B8B94;margin-bottom:14px;text-align:center">يمكن التغيير مرة كل 7 أيام</div>

      <button onclick="saveProfile()" class="btn btn-primary btn-full" style="margin-bottom:8px">
        حفظ التغييرات
      </button>`;
  });
}

let selectedAvatarColor = null;

function selectAvatarColor(color) {
  selectedAvatarColor = color;
  const preview = document.getElementById('avatar-preview');
  if (preview) preview.style.background = color;
  document.querySelectorAll('[data-color]').forEach(el => {
    el.style.border = el.dataset.color === color ? '2px solid white' : '2px solid transparent';
  });
}

function saveProfile() {
  const user = auth.currentUser; if (!user) return;
  const newName = document.getElementById('edit-username-input')?.value.trim();
  if (!newName || newName.length < 3 || newName.length > 15) {
    Toast.show('الاسم بين 3 و15 حرفاً', 'error'); return;
  }

  const nameChanging = newName !== currentUsername;
  if (!nameChanging && !selectedAvatarColor && !pendingPhotoURL) {
    Toast.show('لا يوجد تغييرات', 'error'); return;
  }
  if (!confirm(nameChanging ? 'تغيير الاسم بمقابل كوينز يزيد في كل مرة (يبدأ بـ 5,000). متابعة؟' : 'حفظ التغييرات؟')) return;

  (async () => {
    // الاسم يتغير عبر السيرفر فقط (فيه سعر ومدة انتظار وتحقق من عدم التكرار)
    let price = 0;
    if (nameChanging) {
      Toast.show('جارٍ تغيير الاسم…', 'info');
      const r = await BeeWallet.call('rename', { newName });
      if (!r.ok) { Toast.show(r.code === 'poor' ? 'رصيدك لا يكفي لتغيير الاسم' : r.error, 'error'); return; }
      price = r.price;
    }
    // اللون والصورة بدون كوينز
    const looks = {};
    if (selectedAvatarColor) looks.avatarColor = selectedAvatarColor;
    if (pendingPhotoURL)     looks.photoURL    = pendingPhotoURL;
    if (Object.keys(looks).length) {
      try { await db.ref('users/' + user.uid).update(looks); }
      catch (e) { Toast.show('حدث خطأ أثناء حفظ الصورة، حاول مرة أخرى', 'error'); return; }
    }
    Toast.show(nameChanging ? ` تم تغيير اسمك! (- ${BeeWallet.fmt(price)} )` : ' تم حفظ التغييرات!', 'success');
    Sounds.play('success'); Haptic.success();
    document.getElementById('profile-modal').style.display = 'none';
    if (typeof refreshProfilePage === 'function') refreshProfilePage();
    selectedAvatarColor = null;
    pendingPhotoURL  = null;
  })();
}


// ============================================================
//  رفع الصورة الشخصية — ضغط محلي وتخزينها كنص صغير داخل قاعدة البيانات
//  (Firebase Storage يحتاج خطة مدفوعة، فالصورة تُصغَّر إلى 128×128 ≈ 5KB)
// ============================================================

let pendingPhotoURL = null; // الصورة المضغوطة (data URL) — تُحفظ بقاعدة البيانات عند الضغط على "حفظ"

// يصغّر الصورة لمربع ويضغطها بحيث لا يتجاوز النص الناتج ~20KB
function compressSquareImage(img, side) {
  const canvas = document.createElement('canvas');
  canvas.width = side; canvas.height = side;
  const ctx = canvas.getContext('2d');
  const size = Math.min(img.width, img.height);
  ctx.drawImage(img, (img.width - size) / 2, (img.height - size) / 2, size, size, 0, 0, side, side);
  let q = 0.78, url = canvas.toDataURL('image/jpeg', q);
  while (url.length > 20000 && q > 0.3) { q -= 0.1; url = canvas.toDataURL('image/jpeg', q); }
  return url;
}

function handlePhotoUpload(input) {
  const file = input.files[0];
  if (!file) return;

  if (!file.type.startsWith('image/')) {
    Toast.show('يرجى اختيار صورة فقط', 'error'); return;
  }

  const user = auth.currentUser; if (!user) return;
  const status = document.getElementById('upload-status');
  if (status) status.textContent = '⏳ جاري المعالجة...';

  const reader = new FileReader();
  reader.onload = e => {
    const img = new Image();
    img.onload = () => {
      const url = compressSquareImage(img, 128);
      if (url.length > 20000) {
        if (status) status.textContent = ' الصورة معقّدة، جرّب صورة ثانية';
        Toast.show('تعذّر تصغير الصورة، جرّب صورة ثانية', 'error'); return;
      }
      pendingPhotoURL = url;
      updateAvatarPreviewEl(url);
      if (status) status.textContent = ' الصورة جاهزة — اضغط حفظ';
    };
    img.onerror = () => { if (status) status.textContent = ' تعذّر قراءة الصورة'; };
    img.src = e.target.result;
  };
  reader.readAsDataURL(file);
}

// تحديث عنصر معاينة الصورة (يحوّل الدائرة الملوّنة لصورة فعلية أول مرة)
function updateAvatarPreviewEl(src) {
  const preview = document.getElementById('avatar-preview');
  if (!preview) return;
  if (preview instanceof HTMLImageElement) {
    preview.src = src;
  } else {
    const img2 = document.createElement('img');
    img2.id = 'avatar-preview';
    img2.src = src;
    img2.style.cssText = preview.style.cssText + 'object-fit:cover';
    preview.replaceWith(img2);
  }
}

function removePhoto() {
  const user = auth.currentUser; if (!user) return;

  db.ref('users/' + user.uid + '/photoURL').remove(err => {
    if (!err) {
      pendingPhotoURL = null;
      Toast.show('تم حذف الصورة', 'success');
      showEditProfile();
    }
  });
}

// ============================================================
//  إحصائيات الألعاب — تُعرض في ملف اللاعب
// ============================================================

function showPlayerStats(uid) {
  const body = beeSheet.open('إحصائيات الألعاب', '<div class="sh-load">جارٍ التحميل…</div>', { tall: true });
  const fmt = n => Number(n || 0).toLocaleString('en-US');
  const gName = id => { const g = (typeof GAMES_LIST !== 'undefined') && GAMES_LIST.find(x => x.id === id); return g ? g.name : null; };

  db.ref('users/' + uid + '/gameStats').once('value', statsSnap => {
    db.ref('game_history/' + uid).orderByChild('timestamp').limitToLast(10).once('value', histSnap => {
      const stats = statsSnap.val() || {};
      const history = [];
      histSnap.forEach(s => { history.unshift(s.val()); });

      let wins = 0, losses = 0, won = 0;
      Object.values(stats).forEach(g => { wins += g.wins || 0; losses += g.losses || 0; won += g.totalWon || 0; });
      const games = wins + losses;
      const rate = games ? Math.round(wins / games * 100) : 0;

      const perGame = Object.entries(stats).filter(([id]) => gName(id)).map(([id, g]) => {
        const n = (g.wins || 0) + (g.losses || 0);
        const r = n ? Math.round((g.wins || 0) / n * 100) : 0;
        return '<div class="sh-card"><div class="sh-line"><b>' + gName(id) + '</b><span>' + fmt(n) + ' مباراة</span></div>' +
          '<div class="sh-bar"><i style="width:' + r + '%"></i></div>' +
          '<div class="sh-line sm"><span>' + fmt(g.wins) + ' فوز</span><span>' + r + '%</span><span>' + fmt(g.losses) + ' خسارة</span></div></div>';
      }).join('');

      const recent = history.filter(h => gName(h.game)).map(h =>
        '<div class="sh-rec"><span>' + gName(h.game) + '</span><b class="' + (h.isWin ? 'win' : 'loss') + '">' +
        (h.isWin ? 'فوز' : 'خسارة') + (h.profit ? ' · <span dir="ltr">' + (h.profit > 0 ? '+' : '') + fmt(h.profit) + '</span>' : '') + '</b></div>').join('');

      if (!games && !perGame) {
        body.innerHTML = '<div class="bs-empty">لا توجد مباريات بعد.</div>'; return;
      }
      body.innerHTML =
        '<div class="sh-big"><div><b>' + fmt(wins) + '</b><small>فوز</small></div><div><b>' + rate + '%</b><small>نسبة الفوز</small></div><div><b>' + fmt(won) + '</b><small>ربح كلي</small></div></div>' +
        (perGame ? '<div class="sh-t">الألعاب</div>' + perGame : '') +
        (recent ? '<div class="sh-t">آخر المباريات</div><div class="sh-grp">' + recent + '</div>' : '');
    });
  });
}
