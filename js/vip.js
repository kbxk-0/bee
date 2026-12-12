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
  const modal   = document.getElementById('profile-modal');
  const content = document.getElementById('profile-content');
  if (!modal || !content) return;
  saveModalSnapshot();
  modal.style.display = 'flex';

  const user = auth.currentUser; if (!user) return;

  db.ref('users/' + user.uid + '/inventory').once('value', snap => {
    const inv = snap.val() || {};
    const now = Date.now();

    const sections = {
      titles:      { label: ' الألقاب',   prefix: '', filter: ([k]) => !k.startsWith('frame_') && !k.startsWith('effect_') && !k.includes('VIP') },
      frames:      { label: ' الإطارات',  prefix: 'frame_',  filter: ([k]) => k.startsWith('frame_')  },
      effects:     { label: ' التأثيرات',  prefix: 'effect_', filter: ([k]) => k.startsWith('effect_') },
    };

    content.innerHTML = `
      <h3 style="margin:0 0 12px;color:#E2B04C;font-size:15px"> تجهيز الشخصية</h3>
      ${Object.entries(sections).map(([type, sec]) => {
        const items = Object.entries(inv).filter(sec.filter)
          .filter(([k, v]) => !v.expires || v.expires > now);

        if (!items.length) return '';

        return `
          <div style="margin-bottom:14px">
            <div style="font-size:11px;color:#8B8B94;margin-bottom:8px">${sec.label}</div>
            <div style="display:flex;flex-direction:column;gap:6px">
              ${items.map(([key, val]) => {
                const name    = key.replace('frame_','').replace('effect_','');
                const isActive = type === 'titles'  ? currentTitle === name
                               : type === 'frames'  ? false // check from inventory
                               : false;
                const days = val.expires ? Math.ceil((val.expires - now) / 86400000) : null;

                return `
                  <div style="display:flex;align-items:center;gap:10px;padding:10px;
                    background:rgba(255,255,255,.04);border:1px solid ${isActive?'rgba(226,176,76,.4)':'rgba(255,255,255,.07)'};
                    border-radius:12px">
                    <div style="flex:1">
                      <div style="font-size:13px;font-weight:700;color:${val.color||'#F4F1EA'}">${escapeHTML(name)}</div>
                      <div style="font-size:10px;color:#8B8B94;margin-top:1px">
                        ${days !== null ? `⏳ ${days} يوم` : ' دائم'}
                        ${isActive ? ' · <span style="color:#2ed573">مفعّل </span>' : ''}
                      </div>
                    </div>
                    ${!isActive ? `
                      <button onclick="equipItem('${type}','${escapeHTML(name)}','${escapeHTML(val.color||'')}','${user.uid}')"
                        style="background:#E2B04C;color:#0B0B0D;border:none;
                          border-radius:8px;font-size:11px;padding:7px 12px;cursor:pointer;font-weight:900;font-family:inherit">
                        تفعيل
                      </button>` : `
                      <button onclick="unequipItem('${type}','${user.uid}')"
                        style="background:rgba(255,71,87,.15);color:#ff4757;border:1px solid rgba(255,71,87,.3);
                          border-radius:8px;font-size:11px;padding:7px 12px;cursor:pointer;font-weight:700;font-family:inherit">
                        إيقاف
                      </button>`}
                  </div>`;
              }).join('')}
            </div>
          </div>`;
      }).join('')}`;
  });
}

function equipItem(type, name, color, uid) {
  const updates = {};
  if (type === 'titles') {
    updates.title      = name;
    updates.titleColor = color || '#E2B04C';
  }
  // frames and effects stored as active flags
  if (type === 'frames')  updates.activeFrame  = name;
  if (type === 'effects') updates.activeEffect = name;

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
  if (type === 'frames') updates.activeFrame  = '';
  if (type === 'effects')updates.activeEffect = '';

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
