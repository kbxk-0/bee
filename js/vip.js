// ============================================================
//  js/vip.js — bee platform
//  تفعيل VIP + الألقاب + الإطارات
// ============================================================

// ===== تفعيل VIP =====
function activateVIP(uid) {
  db.ref('users/' + uid).update({
    isVIP: true,
    vipExpiry: Date.now() + 30 * 24 * 60 * 60 * 1000
  }, err => {
    if (!err) {
      isVIP = true;
      Sounds.play('vip'); Haptic.success();
      Toast.show(' تم تفعيل VIP! تمتع بالمزايا الحصرية', 'gold');
      if (typeof sendNotification === 'function')
        sendNotification(uid, 'system', ' VIP مفعّل!', 'تمتع بشارة VIP في الشات والملف الشخصي لمدة 30 يوم');
    }
  });
}


// ===== صفحة تجهيز الأيتمز (Loadout) =====
function openLoadout() {
  const user = auth.currentUser; if (!user) return;
  const body = beeSheet.open('تجهيز الشخصية', '<div class="sh-load">جارٍ التحميل…</div>', { tall: true });

  Promise.all([
    db.ref('users/' + user.uid + '/inventory').once('value'),
    db.ref('users/' + user.uid).once('value')
  ]).then(([invSnap, uSnap]) => {
    const inv = invSnap.val() || {};
    const me  = uSnap.val() || {};
    const now = Date.now();

    const sections = [
      { type: 'titles',  label: 'الألقاب',   filter: k => !k.startsWith('frame_') && !k.startsWith('effect_') && !k.includes('VIP'), active: n => me.title === n }
    ];

    let any = false;
    const html = sections.map(sec => {
      const items = Object.entries(inv).filter(([k, v]) => sec.filter(k) && (!v.expires || v.expires > now));
      if (!items.length) return '';
      any = true;
      return '<div class="sh-t">' + sec.label + '</div><div class="sh-grp">' + items.map(([key, val]) => {
        const name = key.replace('frame_', '').replace('effect_', '');
        const on = sec.active(name);
        const days = val.expires ? Math.ceil((val.expires - now) / 86400000) : null;
        const q = escapeHTML(name).replace(/'/g, '&#39;');
        return '<div class="lo-row"><div class="lo-g"><b style="color:' + escapeHTML(val.color || 'var(--bone)') + '">' + escapeHTML(name) + '</b>' +
          '<small>' + (days !== null ? 'باقي ' + days + ' يوم' : 'دائم') + (on ? ' · <span class="lo-on">مفعّل</span>' : '') + '</small></div>' +
          (on
            ? '<button class="lo-btn off" onclick="unequipItem(\'' + sec.type + '\',\'' + user.uid + '\')">إيقاف</button>'
            : '<button class="lo-btn" onclick="equipItem(\'' + sec.type + '\',\'' + q + '\',\'' + escapeHTML(val.color || '') + '\',\'' + user.uid + '\')">تفعيل</button>') +
          '</div>';
      }).join('') + '</div>';
    }).join('');

    body.innerHTML = any ? html :
      '<div class="bs-empty"><b>ما عندك عناصر بعد</b>اشترِ لقبًا من المتجر ليظهر بجانب اسمك.' +
      '<br><button class="ep-save" style="margin-top:16px" onclick="beeSheet.close();closeProfilePage&&closeProfilePage();showSection(\'store\')">اذهب للمتجر</button></div>';
  });
}

function equipItem(type, name, color, uid) {
  const updates = {};
  if (type === 'titles') {
    updates.title      = name;
    updates.titleColor = color || '#E2B04C';
  }

  db.ref('users/' + uid).update(updates, err => {
    if (!err) {
      if (type === 'titles') { currentTitle = name; currentTitleColor = color || '#E2B04C'; }
      if (typeof showToast === 'function') showToast(' تم التفعيل!');
      Toast.show(' تم التفعيل!', 'success'); Sounds.play('success'); Haptic.light();
      openLoadout();
    }
  });
}

function unequipItem(type, uid) {
  const updates = {};
  if (type === 'titles') { updates.title = ''; updates.titleColor = ''; }

  db.ref('users/' + uid).update(updates, err => {
    if (!err) {
      if (type === 'titles') { currentTitle = ''; currentTitleColor = ''; }
      if (typeof showToast === 'function') showToast('تم الإيقاف');
      Toast.show('تم الإيقاف', 'info'); Sounds.play('toggle'); Haptic.light();
      openLoadout();
    }
  });
}

// ===== فحص انتهاء VIP =====
function checkVIPExpiry(userData) {
  if (!userData.isVIP) return;
  const expiry = userData.vipExpiry;
  if (expiry && Date.now() > expiry) {
    const uid = auth.currentUser?.uid;
    if (uid) db.ref('users/' + uid).update({ isVIP: false, vipExpiry: null });
  }
}
