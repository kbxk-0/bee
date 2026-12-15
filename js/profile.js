// ============================================================
//  js/profile.js — bee platform
//  الملف الشخصي: عرض + تعديل + popup الإحصائيات
// ============================================================

// ===== عرض ملف أي لاعب =====
function viewProfile(uid) {
  const modal   = document.getElementById('profile-modal');
  const content = document.getElementById('profile-content');
  if (!modal || !content) return;
  resetModalStack();
  modal.style.display = 'flex';
  content.innerHTML = '<div style="color:#8B8B94;text-align:center;padding:20px">جاري التحميل...</div>';

  db.ref('users/' + uid).once('value', snap => {
    const u = snap.val();
    if (!u) { content.innerHTML = 'المستخدم غير موجود'; return; }
    const isMe = auth.currentUser && auth.currentUser.uid === uid;

    const bgStyles = {
      'bg_gold':    'linear-gradient(135deg,#1c1500,#2d2200)',
      'bg_purple':  'linear-gradient(135deg,#0d0a1c,#1a1030)',
      'bg_green':   'linear-gradient(135deg,#0a1a0e,#0f2a14)',
      'bg_red':     'linear-gradient(135deg,#1a0a0a,#2a1010)',
      'bg_default': 'linear-gradient(135deg,#0e0b04,#1a1208)',
    };
    const bg = bgStyles[u.profileBg] || bgStyles['bg_default'];

    const avatarHtml = u.photoURL
      ? `<img src="${u.photoURL}" style="width:68px;height:68px;border-radius:50%;object-fit:cover;border:2px solid rgba(226,176,76,0.5)">`
      : `<div style="width:68px;height:68px;border-radius:50%;background:${getAvatarColor(u.username||'?')};
          display:flex;align-items:center;justify-content:center;font-size:28px;font-weight:900;
          color:white;border:2px solid rgba(226,176,76,0.5)">
          ${(u.username || '?').charAt(0).toUpperCase()}
        </div>`;

    const badges = [];
    if ((u.level || 1) >= 5)  badges.push('🥉');
    if ((u.level || 1) >= 10) badges.push('🥈');
    if ((u.level || 1) >= 20) badges.push('🥇');
    if ((u.level || 1) >= 50) badges.push('💎');
    if (u.isVIP)   badges.push('⭐');
    if (u.isAdmin) badges.push('🛡️');

    content.innerHTML = `
      <div style="background:${bg};border-radius:14px;padding:16px;margin:-4px -4px 12px;overflow:hidden">
        <div style="display:flex;align-items:center;gap:12px">
          ${avatarHtml}
          <div>
            <div style="font-size:17px;font-weight:900;color:#F4F1EA">${escapeHTML(u.username || 'لاعب')}</div>
            <div style="font-size:11px;color:#E2B04C;margin-top:3px">${badges.join(' ') || 'لاعب جديد'}</div>
            <div style="font-size:10px;color:#8B8B94;margin-top:2px"> المستوى ${u.level || 1}</div>
          </div>
        </div>
        ${u.bio ? `<div style="margin-top:10px;font-size:12px;color:#b09060;padding:8px;background:rgba(0,0,0,0.3);border-radius:8px">"${escapeHTML(u.bio)}"</div>` : ''}
      </div>

      <div style="font-size:12px;line-height:2.2;color:#b09060;margin-bottom:12px">
        ${isMe ? `<div> الكوينز: <strong style="color:#E2B04C">${(u.coins || 0).toLocaleString('en-US')}</strong></div>` : ''}
        <div> الكلان: <span style="color:#4a9d5c">${u.clan || 'لا يوجد'}</span></div>
        <div> ${u.isVIP ? '<span style="color:#E2B04C">VIP </span>' : 'عادي'}</div>
      </div>

      ${isMe ? `
        <div style="margin-bottom:10px">
          <div style="font-size:11px;color:#8B8B94;margin-bottom:5px"> حالتك</div>
          <input type="text" id="bio-input" value="${escapeHTML(u.bio || '')}" maxlength="60"
            placeholder="اكتب حالتك..." class="input-field" style="font-size:12px;margin-bottom:8px">
          <button onclick="saveFullProfile()"
            style="width:100%;padding:10px;background:#E2B04C;
              color:#0B0B0D;border:none;border-radius:10px;font-weight:900;font-size:13px;
              cursor:pointer;font-family:inherit">
            حفظ التغييرات
          </button>
        </div>
      ` : `
        <button onclick="sendFriendRequest('${uid}','${escapeHTML(u.username || '')}',this)"
          style="width:100%;padding:9px;background:rgba(226,176,76,0.12);color:#E2B04C;
            border:1px solid rgba(226,176,76,0.3);border-radius:8px;font-size:12px;
            cursor:pointer;font-weight:900;font-family:inherit;margin-bottom:8px">
          + إضافة صديق
        </button>
      `}
      <button onclick="showPlayerStats('${uid}')"
        style="width:100%;padding:9px;background:rgba(226,176,76,0.1);color:#E2B04C;
          border:1px solid rgba(226,176,76,0.3);border-radius:8px;font-size:12px;
          cursor:pointer;font-weight:900;font-family:inherit;margin-bottom:8px">
         إحصائيات الألعاب
      </button>
      <button onclick="openReferral()"
        style="width:100%;padding:9px;background:rgba(46,213,115,.1);color:#2ed573;
          border:1px solid rgba(46,213,115,.25);border-radius:8px;font-size:12px;
          cursor:pointer;font-weight:900;font-family:inherit;margin-bottom:8px">
         نظام الإحالة
      </button>
      <button onclick="openLoadout()" 
        style="width:100%;padding:9px;background:rgba(226,176,76,.1);color:#E2B04C;
          border:1px solid rgba(226,176,76,.25);border-radius:8px;font-size:12px;
          cursor:pointer;font-weight:900;font-family:inherit;margin-bottom:8px">
         تجهيز الشخصية
      </button>
      <button onclick="showAchievements('${uid}')" 
        style="width:100%;padding:9px;background:rgba(226,176,76,0.08);color:#E2B04C;
          border:1px solid rgba(226,176,76,0.25);border-radius:8px;font-size:12px;
          cursor:pointer;font-weight:900;font-family:inherit;margin-bottom:8px">
         الإنجازات
      </button>

      ${isAdmin && !isMe ? `
        <button onclick="adminGiveCoinsToUser('${uid}','${escapeHTML(u.username || '')}')"
          style="width:100%;padding:9px;background:#c03030;color:white;border:none;
            border-radius:8px;font-size:12px;cursor:pointer;font-weight:900;font-family:inherit">
           منح كوينز
        </button>` : ''}`;
  });
}

// ===== حفظ البروفايل =====
function saveFullProfile() {
  const user = auth.currentUser; if (!user) return;
  const bio  = document.getElementById('bio-input')?.value.trim() || '';

  db.ref('users/' + user.uid).update({ bio }, err => {
    if (!err) {
      Toast.show(' تم حفظ التغييرات!', 'success'); Sounds.play('success'); Haptic.success();
      document.getElementById('profile-modal').style.display = 'none';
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

  db.ref('users/' + user.uid).once('value', snap => {
    const u         = snap.val() || {};
    const last      = u.lastUsernameChange || 0;
    const daysSince = (Date.now() - last) / (1000 * 60 * 60 * 24);

    if (nameChanging && daysSince < 7) {
      Toast.show(`يمكنك تغيير اسمك بعد ${Math.ceil(7 - daysSince)} يوم`, 'error');
      return;
    }

    // سعر تغيير الاسم يتضاعف كل مرة — يبدأ 50,000 ويثبت بعد 5 مرات (حداً أقصى 1,600,000)
    const changeCount = u.nameChangeCount || 0;
    const price        = nameChanging ? 50000 * Math.pow(2, Math.min(changeCount, 5)) : 0;

    if (nameChanging && (u.coins || 0) < price) {
      Toast.show(`تحتاج ${price.toLocaleString('ar')}  لتغيير اسمك (السعر يتضاعف كل مرة)`, 'error');
      return;
    }

    if (!nameChanging && !selectedAvatarColor && !pendingPhotoURL) {
      Toast.show('لا يوجد تغييرات', 'error'); return;
    }

    db.ref('users/' + user.uid).transaction(uu => {
      if (!uu) return uu;
      if (nameChanging) {
        if ((uu.coins || 0) < price) return uu; // تأكيد أخير وقت التنفيذ الفعلي (تفادي تعارض لحظي)
        uu.coins              -= price;
        uu.username            = newName;
        uu.lastUsernameChange  = Date.now();
        uu.nameChangeCount     = (uu.nameChangeCount || 0) + 1;
      }
      if (selectedAvatarColor) uu.avatarColor = selectedAvatarColor;
      if (pendingPhotoURL)     uu.photoURL    = pendingPhotoURL;
      return uu;
    }, (err, committed) => {
      if (err || !committed) { Toast.show('حدث خطأ، حاول مرة أخرى', 'error'); return; }
      Toast.show(nameChanging ? ` تم تغيير اسمك! (- ${price.toLocaleString('ar')} )` : ' تم حفظ التغييرات!', 'success');
      Sounds.play('success'); Haptic.success();

      if (nameChanging) {
        db.ref('purchase_history/' + user.uid).push({
          item: 'تغيير الاسم', category: 'profile', price,
          timestamp: firebase.database.ServerValue.TIMESTAMP
        });
      }

      document.getElementById('profile-modal').style.display = 'none';
      selectedAvatarColor = null;
      pendingPhotoURL  = null;
    });
  });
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
  const modal   = document.getElementById('profile-modal');
  const content = document.getElementById('profile-content');
  if (!modal || !content) return;
  saveModalSnapshot();
  modal.style.display = 'flex';
  content.innerHTML = '<div style="text-align:center;color:#8B8B94;padding:20px">جاري التحميل...</div>';

  const gameNames = {
    million: '🃏 مليون'
  };

  db.ref('users/' + uid + '/gameStats').once('value', statsSnap => {
    db.ref('game_history/' + uid).orderByChild('timestamp').limitToLast(10).once('value', histSnap => {

      const stats   = statsSnap.val() || {};
      const history = [];
      histSnap.forEach(s => history.unshift(s.val()));

      // حساب الإجماليات
      let totalWins = 0, totalLosses = 0, totalProfit = 0;
      Object.values(stats).forEach(g => {
        totalWins   += g.wins   || 0;
        totalLosses += g.losses || 0;
        totalProfit += g.totalWon || 0;
      });
      const totalGames = totalWins + totalLosses;
      const winRate    = totalGames ? Math.round(totalWins / totalGames * 100) : 0;

      content.innerHTML = `
        <div style="text-align:right">
          <h3 style="margin:0 0 14px;color:#E2B04C;font-size:15px"> إحصائيات الألعاب</h3>

          <!-- ملخص عام -->
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:16px">
            <div style="background:rgba(46,213,115,0.1);border:1px solid rgba(46,213,115,0.3);
              border-radius:12px;padding:12px;text-align:center">
              <div style="font-size:22px;font-weight:900;color:#2ed573">${totalWins}</div>
              <div style="font-size:10px;color:#8B8B94">فوز</div>
            </div>
            <div style="background:rgba(255,71,87,0.1);border:1px solid rgba(255,71,87,0.3);
              border-radius:12px;padding:12px;text-align:center">
              <div style="font-size:22px;font-weight:900;color:#ff4757">${totalLosses}</div>
              <div style="font-size:10px;color:#8B8B94">خسارة</div>
            </div>
            <div style="background:rgba(226,176,76,0.1);border:1px solid rgba(226,176,76,0.3);
              border-radius:12px;padding:12px;text-align:center">
              <div style="font-size:22px;font-weight:900;color:#E2B04C">${winRate}%</div>
              <div style="font-size:10px;color:#8B8B94">نسبة الفوز</div>
            </div>
            <div style="background:rgba(226,176,76,0.1);border:1px solid rgba(226,176,76,0.3);
              border-radius:12px;padding:12px;text-align:center">
              <div style="font-size:22px;font-weight:900;color:#E2B04C">${totalProfit.toLocaleString('ar')}</div>
              <div style="font-size:10px;color:#8B8B94"> ربح كلي</div>
            </div>
          </div>

          <!-- إحصائيات كل لعبة -->
          ${Object.entries(stats).map(([id, g]) => {
            const games  = (g.wins || 0) + (g.losses || 0);
            const rate   = games ? Math.round((g.wins || 0) / games * 100) : 0;
            const barW   = rate;
            return `
              <div style="background:rgba(255,255,255,0.04);border:1px solid rgba(255,255,255,0.07);
                border-radius:12px;padding:12px;margin-bottom:8px">
                <div style="display:flex;justify-content:space-between;margin-bottom:6px">
                  <span style="font-size:13px;font-weight:700">${gameNames[id] || id}</span>
                  <span style="font-size:11px;color:#8B8B94">${games} مباراة</span>
                </div>
                <div style="background:rgba(255,255,255,0.06);border-radius:6px;height:6px;overflow:hidden;margin-bottom:4px">
                  <div style="height:100%;width:${barW}%;background:linear-gradient(90deg,#2ed573,#E2B04C);border-radius:6px"></div>
                </div>
                <div style="display:flex;justify-content:space-between;font-size:10px;color:#8B8B94">
                  <span style="color:#2ed573">${g.wins || 0} فوز</span>
                  <span style="color:#E2B04C">${rate}% نسبة الفوز</span>
                  <span style="color:#ff4757">${g.losses || 0} خسارة</span>
                </div>
              </div>`;
          }).join('') || '<div style="text-align:center;color:#8B8B94;padding:16px;font-size:12px">لا توجد إحصائيات بعد</div>'}

          <!-- آخر المباريات -->
          ${history.length ? `
            <div style="font-size:12px;color:#8B8B94;margin:12px 0 8px">⏱️ آخر المباريات</div>
            ${history.map(h => `
              <div style="display:flex;justify-content:space-between;align-items:center;
                padding:7px 0;border-bottom:1px solid rgba(255,255,255,0.05);font-size:12px">
                <span>${gameNames[h.game] || h.game}</span>
                <span style="color:${h.isWin ? '#2ed573' : '#ff4757'};font-weight:700">
                  ${h.isWin ? '+' : ''}${h.profit} 
                </span>
              </div>`).join('')}
          ` : ''}
        </div>`;
    });
  });
}