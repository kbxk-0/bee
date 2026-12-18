// ============================================================
//  js/friends.js — bee platform
//  نظام الأصدقاء
// ============================================================

const FR_ICONS = {
  search: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/>',
  gift:   '<rect x="3" y="9" width="18" height="12" rx="2"/><path d="M12 9v12M3 13h18M12 9c-3 0-5-4-2-5s2 5 2 5zm0 0c3 0 5-4 2-5s-2 5-2 5z"/>',
  plus:   '<path d="M12 5v14M5 12h14"/>',
  check:  '<path d="M5 12.5l4.5 4.5L19 7.5"/>'
};
function frIcon(n) { return '<svg viewBox="0 0 24 24" aria-hidden="true">' + FR_ICONS[n] + '</svg>'; }
const frAvatar = u => '<div class="fr-hx">' + renderAvatarHTML(u, 44, 'border-radius:0;width:100%;height:100%') + '</div>';
const frQ = t => escapeHTML(t || '').replace(/'/g, '&#39;');

function showFriendsPanel() {
  const user = auth.currentUser; if (!user) return;
  const body = beeSheet.open('الأصدقاء',
    '<div class="fr-search">' + frIcon('search') + '<input type="text" id="friend-search-input" placeholder="ابحث عن لاعب (3 حروف أو أكثر)" oninput="liveSearchPlayer(this.value)" autocomplete="off"></div>' +
    '<div id="friend-search-result"></div>' +
    '<div class="sh-t" id="friends-title">أصدقاؤك</div>' +
    '<div id="friends-list-content" class="sh-grp"><div class="sh-load">جارٍ التحميل…</div></div>', { tall: true });

  db.ref('friends/' + user.uid).once('value', async snap => {
    const list = document.getElementById('friends-list-content');
    if (!list) return;
    const ids = Object.keys(snap.val() || {});
    if (!ids.length) {
      list.outerHTML = '<div class="bs-empty" id="friends-list-content"><b>لا يوجد أصدقاء بعد</b>ابحث عن لاعب بالاسم وأضفه.</div>';
      return;
    }
    const rows = (await Promise.all(ids.map(async uid => {
      const [us, os] = await Promise.all([db.ref('users/' + uid).once('value'), db.ref('online/' + uid).once('value')]);
      const f = us.val(); if (!f) return null;
      return { uid, f, online: os.exists() };
    }))).filter(Boolean).sort((x, y) => (y.online - x.online) || String(x.f.username).localeCompare(String(y.f.username), 'ar'));

    document.getElementById('friends-title').textContent = 'أصدقاؤك (' + rows.length + ')';
    const el = document.getElementById('friends-list-content');
    if (!el) return;
    el.innerHTML = rows.map(({ uid, f, online }) =>
      '<div class="fr-row" onclick="beeSheet.close();viewProfile(\'' + uid + '\')">' + frAvatar(f) +
      '<div class="fr-g"><b>' + escapeHTML(f.username || 'لاعب') + '</b><small><i class="fr-dot' + (online ? ' on' : '') + '"></i>المستوى ' + (f.level || 1) + ' · ' + (online ? 'متصل' : 'غير متصل') + '</small></div>' +
      '<button class="fr-act" aria-label="إرسال هدية" onclick="event.stopPropagation();openGiftPicker(\'' + uid + '\',\'' + frQ(f.username) + '\')">' + frIcon('gift') + '</button></div>').join('');
  });
}

let _frSearchT = null;
function liveSearchPlayer(val) {
  const res   = document.getElementById('friend-search-result');
  const myUid = auth.currentUser?.uid;
  if (!res) return;
  const query = val.trim();
  clearTimeout(_frSearchT);
  if (query.length < 3) { res.innerHTML = ''; return; }
  res.innerHTML = '<div class="sh-load" style="padding:14px 0">جارٍ البحث…</div>';

  _frSearchT = setTimeout(() => {
    db.ref('users').orderByChild('username').startAt(query).endAt(query + '\uf8ff').limitToFirst(8).once('value', snap => {
      const results = [];
      snap.forEach(child => { if (child.key !== myUid) results.push({ uid: child.key, ...child.val() }); });
      if (!results.length) { res.innerHTML = '<div class="ep-note" style="margin:10px 0">لا توجد نتائج</div>'; return; }
      db.ref('friends/' + myUid).once('value', fs => {
        const mine = fs.val() || {};
        res.innerHTML = '<div class="sh-grp" style="margin-top:10px">' + results.map(u =>
          '<div class="fr-row" onclick="beeSheet.close();viewProfile(\'' + u.uid + '\')">' + frAvatar(u) +
          '<div class="fr-g"><b>' + escapeHTML(u.username || 'لاعب') + '</b><small>المستوى ' + (u.level || 1) + '</small></div>' +
          (mine[u.uid]
            ? '<span class="fr-done">' + frIcon('check') + 'صديق</span>'
            : '<button class="fr-add" onclick="event.stopPropagation();sendFriendRequest(\'' + u.uid + '\',\'' + frQ(u.username) + '\',this)">' + frIcon('plus') + 'إضافة</button>') +
          '</div>').join('') + '</div>';
      });
    });
  }, 250);
}


function sendFriendRequest(targetUid, targetName, btn) {
  const user = auth.currentUser; if (!user) return;
  if (btn) { btn.disabled = true; btn.textContent = 'تمت الإضافة'; }

  db.ref('friends/' + user.uid + '/' + targetUid).once('value', snap => {
    if (snap.val()) { Toast.show('أنتما أصدقاء بالفعل!', 'error'); return; }
    db.ref('friends/' + user.uid + '/' + targetUid).set(true);
    db.ref('friends/' + targetUid + '/' + user.uid).set(true);
    if (typeof sendNotification === 'function')
      sendNotification(targetUid, 'friend_add', 'طلب صداقة جديد', `${currentUsername} أضافك كصديق!`);
    Toast.show(`تمت إضافة ${targetName} كصديق!`, 'success');
    Sounds.play('friendRequest'); Haptic.success();
  });
}

// ===== نقطة الأونلاين للأصدقاء فقط =====
function getFriendOnlineStatus(uid, callback) {
  db.ref('online/' + uid).once('value', snap => {
    callback(snap.exists());
  });
}

function renderOnlineDot(isOnline) {
  return isOnline
    ? `<span style="display:inline-block;width:8px;height:8px;border-radius:50%;
        background:#2ed573;margin-right:4px;box-shadow:0 0 4px #2ed573"></span>`
    : `<span style="display:inline-block;width:8px;height:8px;border-radius:50%;
        background:#8B8B94;margin-right:4px"></span>`;
}

// ============================================================
//  نظام الهدايا — يحترم إعداد الخصوصية "السماح بالهدايا"
//  (نفس الكاتالوج المستخدم بزر " هدية" بصفحة البروفايل الكاملة — chat.js)
// ============================================================
const GIFT_CATALOG = {
  gift_honey: { name: 'عسل ملكي',   cost: 200 },
  gift_bee:   { name: 'نحلة ذهبية', cost: 500 },
  gift_crown: { name: 'تاج النخبة', cost: 2000 },
};

const GIFT_ICONS = {
  gift_honey: '<path d="M8 3h8v3H8zM6 6h12v3l1 2v7a3 3 0 01-3 3H8a3 3 0 01-3-3v-7l1-2zM5 12h14"/>',
  gift_bee:   '<path d="M12 2l8 4.6v9.2L12 20.4 4 15.8V6.6zM4 11h16M7 7.5h10M7 14.5h10"/>',
  gift_crown: '<path d="M3 8l4 4 5-7 5 7 4-4-2 11H5z"/>'
};

function openGiftPicker(targetUid, targetName) {
  document.getElementById('gift-picker-popup')?.remove();
  const popup = document.createElement('div');
  popup.id = 'gift-picker-popup';
  popup.className = 'gp-scrim';
  popup.innerHTML =
    '<div class="gp-box" role="dialog" aria-label="إرسال هدية">' +
      '<div class="gp-head"><b>إرسال هدية</b><small>إلى ' + escapeHTML(targetName) + '</small></div>' +
      Object.entries(GIFT_CATALOG).map(([id, g]) =>
        '<button class="gp-item" onclick="sendGift(\'' + targetUid + '\',\'' + frQ(targetName) + '\',\'' + id + '\')">' +
          '<span class="gp-hx"><svg viewBox="0 0 24 24" aria-hidden="true">' + GIFT_ICONS[id] + '</svg></span>' +
          '<span class="gp-n">' + g.name + '</span>' +
          '<span class="gp-c">' + Number(g.cost).toLocaleString('en-US') + '</span></button>').join('') +
      '<button class="gp-cancel" onclick="document.getElementById(\'gift-picker-popup\').remove()">إلغاء</button>' +
    '</div>';
  document.body.appendChild(popup);
  popup.addEventListener('click', e => { if (e.target === popup) popup.remove(); });
}

// ملاحظة: نفس هذي الدالة يستدعيها زر " هدية" بصفحة البروفايل الكاملة (chat.js) أيضاً
function sendGift(targetUid, targetName, giftId) {
  const gift = GIFT_CATALOG[giftId];
  if (!gift) return;
  const user = auth.currentUser; if (!user) return;
  if (currentCoins < gift.cost) { Toast.show('رصيدك غير كافٍ لهذي الهدية!', 'error'); Sounds.play('error'); return; }

  // الدفع وإرسال الهدية وسجلها يتمّون في السيرفر (يحترم إعداد «السماح بالهدايا» عند المستلم)
  BeeWallet.call('gift', { toUid: targetUid, giftId }).then(r => {
    if (!r.ok) {
      Toast.show(r.error, 'error'); Sounds.play('error');
      document.getElementById('gift-picker-popup')?.remove();
      return;
    }
    Toast.show('أرسلت ' + gift.name + ' إلى ' + targetName, 'gold');
    Sounds.play('purchase'); Haptic.success();
    document.getElementById('gift-picker-popup')?.remove();
    if (typeof closePlayerMenu === 'function') closePlayerMenu();
  });
}
