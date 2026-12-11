// ============================================================
//  js/chat-player-menu.js — bee platform
//  قائمة اللاعب: بروفايل، هدايا، تحويل، رسالة خاصة، أدوات الإشراف
//  (جزء مفصول من chat.js بدون أي تغيير في الكود، وينحمّل بعده مباشرة في index.html)
// ============================================================

// ============================================================
//  بروفايل اللاعب الكامل
// ============================================================
function openPlayerProfile(targetUid, targetName) {
  closePlayerMenu();

  const user    = auth.currentUser;
  const isSelf  = user && user.uid === targetUid;
  const isMod   = typeof isChatMod !== 'undefined' ? isChatMod : false;
  const showMod = (isAdmin || isMod) && !isSelf;

  const overlay = document.createElement('div');
  overlay.id = 'menu-overlay';
  overlay.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,0.78);z-index:9999;display:flex;align-items:center;justify-content:center;padding:16px;';
  overlay.onclick = e => { if (e.target === overlay) closePlayerMenu(); };

  const menu = document.createElement('div');
  menu.id = 'player-context-menu';
  menu.style.cssText = `
    background:#0e0e1c;border:1px solid rgba(180,130,0,0.22);
    border-radius:22px;width:100%;max-width:315px;
    box-shadow:0 24px 72px rgba(0,0,0,0.9);
    color:white;direction:rtl;font-family:inherit;
    overflow:hidden;max-height:92vh;overflow-y:auto;`;
  menu.innerHTML = '<div style="padding:48px;text-align:center"><div style="font-size:28px;margin-bottom:10px">⏳</div><div style="color:#444;font-size:13px">جاري تحميل البروفايل...</div></div>';
  overlay.appendChild(menu);
  document.body.appendChild(overlay);

  db.ref('users/' + targetUid).once('value', snap => {
    const u = snap.val() || {};
    const displayName  = u.username || targetName;
    const avatarColor  = getAvatarColor(displayName);
    const avatarLetter = displayName.charAt(0).toUpperCase();
    const xp     = u.xp || 0;
    const lvl    = u.level || 1;
    const xpNext = lvl * 100;
    const xpBar  = Math.min(100, Math.round((xp % xpNext) / xpNext * 100));
    const joinDate = u.createdAt
      ? new Date(u.createdAt).toLocaleDateString('ar-SA', { year:'numeric', month:'long', day:'numeric' })
      : '—';

    const avatarContent = renderAvatarInnerHTML(u);

    const borderColor = u.isVIP ? '#ffd700' : 'rgba(180,130,0,0.45)';
    const glowColor   = u.isVIP ? 'rgba(255,215,0,0.3)' : 'rgba(180,130,0,0.18)';

    const vipBadge  = u.isVIP
      ? `<span style="background:linear-gradient(135deg,#b8860b,#ffd700);color:#0B0B0D;font-size:10px;padding:2px 10px;border-radius:20px;font-weight:900">★ VIP</span>` : '';
    const titleText = u.currentTitle
      ? `<div style="color:${u.titleColor||'#c4900e'};font-size:11px;font-weight:700;margin-top:4px">‹${escapeHTML(u.currentTitle)}›</div>` : '';
    const clanTag = u.clan
      ? `<span style="background:rgba(180,130,0,0.1);color:#c4900e;border:1px solid rgba(180,130,0,0.2);font-size:11px;padding:2px 10px;border-radius:20px">🏰 ${escapeHTML(u.clan)}</span>` : '';

    // الكوينز مخفية — لصاحبها فقط
    const statsItems = isSelf
      ? [['🪙',(u.coins||0).toLocaleString(),'الكوينز'],['🏆',u.wins||0,'الانتصارات'],['🎮',u.gamesPlayed||0,'الألعاب'],['📅',joinDate,'الانضمام']]
      : [['🏆',u.wins||0,'الانتصارات'],['🎮',u.gamesPlayed||0,'الألعاب'],['📅',joinDate,'الانضمام']];
    const cols = isSelf ? '1fr 1fr 1fr 1fr' : '1fr 1fr 1fr';

    menu.innerHTML = `
      <div id="player-menu-container">
        <div style="background:linear-gradient(160deg,#0B0B0D,#111120);
          padding:26px 16px 18px;text-align:center;
          border-bottom:1px solid rgba(180,130,0,0.08)">
          <div style="width:78px;height:78px;border-radius:50%;background:${avatarColor};
            border:3px solid ${borderColor};box-shadow:0 0 16px ${glowColor};
            margin:0 auto 12px;display:flex;align-items:center;justify-content:center;overflow:hidden;
            font-size:30px;font-weight:900;color:white">
            ${avatarContent}</div>
          <div style="font-size:17px;font-weight:900;color:#fff8e1">${escapeHTML(displayName)}</div>
          ${titleText}
          <div style="display:flex;justify-content:center;align-items:center;gap:6px;margin-top:9px;flex-wrap:wrap">
            ${vipBadge}
            <span style="background:rgba(180,130,0,0.14);color:#c4900e;
              border:1px solid rgba(180,130,0,0.28);font-size:11px;
              padding:2px 11px;border-radius:20px;font-weight:800">المستوى ${lvl}</span>
            ${clanTag}
          </div>
        </div>
        <div style="padding:10px 16px;background:#08080e;border-bottom:1px solid rgba(180,130,0,0.06)">
          <div style="display:flex;justify-content:space-between;font-size:10px;color:#332e20;margin-bottom:5px">
            <span>التقدم للمستوى القادم</span>
            <span style="color:rgba(180,130,0,0.5);font-weight:800">${xp.toLocaleString()} / ${xpNext.toLocaleString()}</span>
          </div>
          <div style="height:5px;background:#111118;border-radius:3px;overflow:hidden">
            <div style="height:100%;width:${xpBar}%;background:linear-gradient(90deg,#b8860b,#ffd700);border-radius:3px"></div>
          </div>
        </div>
        <div style="display:grid;grid-template-columns:${cols};gap:1px;background:rgba(180,130,0,0.05)">
          ${statsItems.map(([icon,val,label]) => `
            <div style="background:#08080e;padding:13px 6px;text-align:center">
              <div style="font-size:20px;margin-bottom:3px">${icon}</div>
              <div style="font-size:13px;font-weight:900;color:#fff8e1">${val}</div>
              <div style="font-size:9px;color:#332e20;margin-top:2px">${label}</div>
            </div>`).join('')}
        </div>
        <div id="gift-history-box-${targetUid}" style="padding:12px 16px 0"></div>
        <div style="padding:14px">
          ${!isSelf ? `
            <button onclick="sendPrivateMessageFromMenu('${targetUid}','${escapeHTML(targetName)}')"
              style="width:100%;padding:12px;background:#0f0f1a;color:#c4900e;
                border:1px solid rgba(180,130,0,0.28);border-radius:11px;
                font-weight:800;cursor:pointer;font-family:inherit;font-size:13px;margin-bottom:9px">
              💬 إرسال رسالة خاصة
            </button>
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:9px">
              <button onclick="transferCoinsFromMenu('${targetUid}','${escapeHTML(targetName)}')"
                style="padding:12px;background:#130f00;color:#E2B04C;
                  border:1px solid rgba(180,130,0,0.18);border-radius:11px;
                  font-weight:800;cursor:pointer;font-family:inherit;font-size:12px">💸 تحويل</button>
              <button onclick="openGiftSubMenu('${targetUid}','${escapeHTML(targetName)}')"
                style="padding:12px;background:#0f0900;color:#ff9f43;
                  border:1px solid rgba(255,159,67,0.18);border-radius:11px;
                  font-weight:800;cursor:pointer;font-family:inherit;font-size:12px">🎁 هدية</button>
            </div>
          ` : `
            <button onclick="showSection('profile');closePlayerMenu()"
              style="width:100%;padding:12px;background:#0f0f1a;color:#c4900e;
                border:1px solid rgba(180,130,0,0.28);border-radius:11px;
                font-weight:800;cursor:pointer;font-family:inherit;font-size:13px;margin-bottom:9px">
              👤 صفحتي الشخصية
            </button>
          `}
          ${showMod ? `
            <div style="border:1px solid rgba(255,71,87,0.15);border-radius:11px;padding:12px;margin-bottom:9px;background:#0d0000">
              <div style="font-size:10px;color:#ff4757;font-weight:800;text-align:center;margin-bottom:9px">🛡️ أدوات الإشراف</div>
              <select id="mute-duration" style="width:100%;padding:8px;background:#0a0a15;color:white;
                border:1px solid rgba(255,71,87,0.2);border-radius:8px;margin-bottom:8px;font-family:inherit;font-size:12px">
                <option value="10">كتم 10 دقائق</option>
                <option value="60">كتم ساعة</option>
                <option value="1440">كتم 24 ساعة</option>
              </select>
              <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px">
                <button onclick="modMuteUser('${targetUid}','${escapeHTML(targetName)}')"
                  style="padding:9px;background:rgba(255,71,87,0.08);color:#ff6b6b;
                    border:1px solid rgba(255,71,87,0.2);border-radius:8px;
                    font-size:12px;font-weight:800;cursor:pointer;font-family:inherit">🤫 كتم</button>
                <button onclick="modBanUser24h('${targetUid}','${escapeHTML(targetName)}')"
                  style="padding:9px;background:rgba(179,57,57,0.08);color:#ff4757;
                    border:1px solid rgba(179,57,57,0.2);border-radius:8px;
                    font-size:12px;font-weight:800;cursor:pointer;font-family:inherit">🚫 حظر</button>
              </div>
            </div>` : ''}
          <button onclick="closePlayerMenu()"
            style="width:100%;padding:10px;background:transparent;color:#2a2820;
              border:1px solid rgba(255,255,255,0.05);border-radius:11px;
              cursor:pointer;font-size:12px;font-family:inherit">✕ إغلاق</button>
        </div>
      </div>`;

    // الهدايا المستلمة — سجل دائم يبقى حتى بعد اختفاء إشعار الاستلام اللحظي
    db.ref('gift_history/' + targetUid).limitToLast(6).once('value', gsnap => {
      const box = document.getElementById('gift-history-box-' + targetUid);
      if (!box) return;
      const gifts = [];
      gsnap.forEach(c => gifts.push(c.val()));
      gifts.reverse();
      if (!gifts.length) return; // ما نعرض القسم أصلاً لو ما فيه هدايا

      box.innerHTML = `
        <div style="font-size:10px;color:#8B8B94;font-weight:800;margin-bottom:6px">🎁 آخر الهدايا المستلمة</div>
        <div style="display:flex;gap:6px;overflow-x:auto;padding-bottom:4px">
          ${gifts.map(g => `
            <div style="flex-shrink:0;background:rgba(226,176,76,0.08);border:1px solid rgba(226,176,76,0.2);
              border-radius:10px;padding:7px 10px;text-align:center;min-width:56px">
              <div style="font-size:18px">${g.giftEmoji||'🎁'}</div>
              <div style="font-size:8px;color:#8B8B94;margin-top:2px;white-space:nowrap">${escapeHTML(g.from||'؟')}</div>
            </div>`).join('')}
        </div>`;
    });
  });
}

function openPlayerMenu(targetUid, targetName) { openPlayerProfile(targetUid, targetName); }

// ============================================================
//  قائمة الهدايا
// ============================================================
function openGiftSubMenu(targetUid, targetName) {
  const container = document.getElementById('player-menu-container');
  if (!container) return;
  container.innerHTML = `
    <div style="padding:20px">
      <h3 style="margin:0 0 4px;color:#ff9f43;font-size:15px;text-align:center">🎁 متجر الهدايا</h3>
      <p style="font-size:11px;color:#444;margin:0 0 14px;text-align:center">اختر هدية لـ ‹${escapeHTML(targetName)}›</p>
      ${[['gift_honey','🍯 عسل ملكي','20'],['gift_bee','🐝 نحلة ذهبية','50'],['gift_crown','👑 تاج النخبة','200']].map(([id,name,price]) => `
        <button onclick="triggerGiftDelivery('${targetUid}','${escapeHTML(targetName)}','${id}')"
          style="width:100%;padding:12px;background:#0e0e1c;color:#fff8e1;
            border:1px solid rgba(180,130,0,0.18);border-radius:10px;margin-bottom:8px;
            font-size:13px;font-weight:700;cursor:pointer;
            display:flex;justify-content:space-between;align-items:center;font-family:inherit">
          <span>${name}</span>
          <span style="color:#c4900e;font-weight:900">${price} 🪙</span>
        </button>`).join('')}
      <button onclick="openPlayerProfile('${targetUid}','${escapeHTML(targetName)}')"
        style="width:100%;padding:10px;background:transparent;color:#444;
          border:1px solid rgba(255,255,255,0.06);border-radius:10px;
          font-size:12px;font-weight:700;cursor:pointer;font-family:inherit">⬅️ رجوع</button>
    </div>`;
}

function triggerGiftDelivery(targetUid, targetName, giftId) {
  if (typeof sendGift === 'function') { sendGift(targetUid, targetName, giftId); closePlayerMenu(); }
}

function closePlayerMenu() {
  document.getElementById('player-context-menu')?.remove();
  document.getElementById('menu-overlay')?.remove();
}

// ============================================================
//  تحويل كوينز
// ============================================================
function transferCoinsFromMenu(targetUid, targetName) {
  const user = auth.currentUser; if (!user) return;
  if (targetName === currentUsername) { Toast.show('لا يمكنك التحويل لنفسك!', 'error'); return; }
  const amount = parseInt(prompt(`أدخل الكمية لتحويلها إلى ${targetName}:`));
  if (isNaN(amount) || amount <= 0) { Toast.show('كمية غير صحيحة', 'error'); return; }
  if (amount > currentCoins) { Toast.show('لا تملك هذا القدر!', 'success'); return; }
  const tax = Math.floor(amount * 0.05);
  const net = amount - tax;
  if (!confirm(`سيُخصم ${amount} 🪙\nضريبة 5%: ${tax} 🪙\nيستلم ${targetName}: ${net} 🪙\n\nاستمرار؟`)) return;
  db.ref('users/' + user.uid).transaction(u => {
    if (u && u.coins >= amount) { u.coins -= amount; return u; } return u;
  }, (err, committed) => {
    if (committed) {
      db.ref('transfers/' + targetUid).push({ amount: net, from: currentUsername, fromUid: user.uid, timestamp: Date.now() })
        .then(() => { Toast.show(`تم تحويل 🪙 ${net} إلى ${targetName}!`, 'success'); closePlayerMenu(); });
    } else { Toast.show('فشل التحويل.', 'error'); }
  });
}

// ============================================================
//  رسالة خاصة من البروفايل
// ============================================================
function sendPrivateMessageFromMenu(targetUid, targetName) {
  const user = auth.currentUser; if (!user) return;
  if (isMuted) { Toast.show('أنت مكتوم!', 'warning'); return; }
  closePlayerMenu();
  if (typeof startConversationWith === 'function') { startConversationWith(targetUid, targetName); return; }
  const text = prompt(`أرسل رسالة خاصة إلى ${targetName}:`);
  if (!text?.trim()) return;
  const pmData = {
    senderUid: user.uid, senderName: currentUsername,
    receiverUid: targetUid, receiverName: targetName,
    text: text.trim(), timestamp: firebase.database.ServerValue.TIMESTAMP
  };
  const key = db.ref().child('user_pms').push().key;
  db.ref().update({
    [`/user_pms/${user.uid}/${key}`]: pmData,
    [`/user_pms/${targetUid}/${key}`]: pmData,
    [`/users/${targetUid}/unreadPMs`]: firebase.database.ServerValue.increment(1)
  }).then(() => { Toast.show('تم إرسال الرسالة ✓', 'success'); });
}

// ============================================================
//  أدوات الإشراف
// ============================================================
function modMuteUser(uid, name) {
  const duration = document.getElementById('mute-duration')?.value || '10';
  db.ref('mutes/' + uid).set({ until: Date.now() + parseInt(duration) * 60000, mutedBy: currentUsername })
    .then(() => { Toast.show(`تم كتم ${name}.`, 'success'); closePlayerMenu(); });
}

function modBanUser24h(uid, name) {
  if (!confirm(`حظر ${name} لمدة 24 ساعة؟`)) return;
  db.ref('bans/' + uid).set({ until: Date.now() + 86400000, bannedBy: currentUsername, username: name })
    .then(() => { Toast.show(`تم حظر ${name}.`, 'warning'); closePlayerMenu(); });
}

function toggleMuteUser(uid) {
  db.ref('users/' + uid + '/isMuted').once('value', snap => {
    db.ref('users/' + uid + '/isMuted').set(!snap.val(), e => {
      if (!e) Toast.show(snap.val() ? 'تم إلغاء الكتم!' : 'تم الكتم!', 'success');
    });
  });
}

// ============================================================
//  حذف رسالة
// ============================================================
function deleteMessage(messageId) {
  if (!isAdmin && !isChatMod) return;
  if (!confirm('حذف هذه الرسالة؟')) return;
  db.ref('global_chat/' + messageId).remove(err => {
    if (err) Toast.show('فشل الحذف، حاول مرة أخرى.', 'error');
  });
}

// ============================================================
//  الإبلاغ عن رسالة
// ============================================================
function reportMessage(messageId, senderName, senderUid, text) {
  const user = auth.currentUser; if (!user) return;
  const modal = document.createElement('div');
  modal.id = 'report-modal';
  modal.style.cssText = 'position:fixed;inset:0;z-index:99999;background:rgba(0,0,0,0.7);display:flex;align-items:center;justify-content:center';
  modal.onclick = e => { if (e.target === modal) modal.remove(); };
  modal.innerHTML = `
    <div style="background:#0e0e1c;border:1px solid rgba(255,71,87,0.3);border-radius:18px;
      padding:22px;width:290px;color:white;font-family:inherit;direction:rtl">
      <h3 style="margin:0 0 6px;color:#ff4757;font-size:14px">🚩 إبلاغ عن رسالة</h3>
      <p style="font-size:11px;color:#8B8B94;margin:0 0 14px">من: <strong style="color:#8B8B94">${escapeHTML(senderName)}</strong></p>
      <div style="font-size:11px;color:#8B8B94;margin-bottom:8px">السبب:</div>
      <div style="display:flex;flex-direction:column;gap:6px;margin-bottom:14px">
        ${['محتوى مسيء','تحرش أو تنمر','محتوى مخالف','إزعاج وسبام','أخرى'].map((r,i) => `
          <label style="display:flex;align-items:center;gap:8px;cursor:pointer;font-size:12px">
            <input type="radio" name="report-reason" value="${r}" ${i===0?'checked':''}> ${r}
          </label>`).join('')}
      </div>
      <textarea id="report-details" rows="2" placeholder="تفاصيل إضافية..."
        style="width:100%;background:#08080e;border:1px solid rgba(180,130,0,0.15);color:white;
          border-radius:9px;padding:8px;font-family:inherit;font-size:12px;
          resize:none;box-sizing:border-box;margin-bottom:12px"></textarea>
      <div style="display:flex;gap:8px">
        <button onclick="submitReport('${messageId}','${escapeHTML(senderName)}','${senderUid||''}','${escapeHTML(text)}')"
          style="flex:1;padding:10px;background:#ff4757;color:white;border:none;
            border-radius:9px;font-weight:800;cursor:pointer;font-family:inherit;font-size:12px">إرسال</button>
        <button onclick="document.getElementById('report-modal').remove()"
          style="padding:10px 14px;background:#111118;color:#666;border:none;
            border-radius:9px;cursor:pointer;font-family:inherit;font-size:12px">إلغاء</button>
      </div>
    </div>`;
  document.body.appendChild(modal);
}

function submitReport(messageId, senderName, senderUid, messageText) {
  const user    = auth.currentUser; if (!user) return;
  const reason  = document.querySelector('input[name="report-reason"]:checked')?.value || 'أخرى';
  const details = document.getElementById('report-details')?.value.trim() || '';
  db.ref('reports').push({
    messageId, type: 'message',
    reportedUser: senderName, reportedUserUid: senderUid || '',
    reportedBy: currentUsername, reporterUid: user.uid,
    messageText: messageText || '',
    reason, details,
    timestamp: firebase.database.ServerValue.TIMESTAMP,
    status: 'pending'
  }).then(() => {
    document.getElementById('report-modal')?.remove();
    if (typeof showToast === 'function') showToast('✅ تم إرسال الإبلاغ');
    else Toast.show('✅ تم إرسال الإبلاغ', 'success');
  });
}
