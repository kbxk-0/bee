// ============================================================
//  js/chat.js — bee platform
//  الشات العام + الرسائل الخاصة + شريط تحكم الشات
//  (لوحة الأدمن والمشرف في chat-admin.js، وقائمة اللاعب والهدايا والتحويل في chat-player-menu.js)
// ============================================================

function triggerMarquee(text) {
  const el = document.getElementById('marquee-content');
  if (!el) return;
  el.innerText = text;
  el.style.animation = 'none';
  el.offsetHeight;
  el.style.animation = 'moveMarquee 8s 2 linear';
}

function showToastTransfer(fromName, amount) {
  Toast.show(` استلمت ${amount}  من ${fromName}`, 'gold');
  Sounds.play('coins');
  Haptic.success();
}

// ============================================================
//  الشات العام
// ============================================================
function listenToGlobalChat() {
  const chat = document.getElementById('chat-messages');
  if (!chat) return;

  if (chatListener) { chat.scrollTop = chat.scrollHeight; return; }
  chat.innerHTML = '';

  renderChatControlPanel();
  watchModPermissions();

  let initialChatLoad = true;
  chatListener = db.ref('global_chat').limitToLast(50);
  setTimeout(() => { initialChatLoad = false; }, 1500);

  // رسالة جديدة
  chatListener.on('child_added', snap => {
    const msg = snap.val();
    if (!msg) return;

    // ── إعلان مارقي ──
    if (msg.type === 'marquee') {
      // تجاهل الإعلانات القديمة عند فتح الشات (أقدم من 5 دقائق)
      if (!msg.timestamp || Date.now() - msg.timestamp > 5 * 60 * 1000) return;
      showChatAnnouncement(msg.text, msg.isAdmin, msg.sender);
      return;
    }

    const wrap = buildMessageElement(snap.key, msg);
    chat.appendChild(wrap);
    while (chat.children.length > 120) chat.removeChild(chat.firstChild);   // نحافظ على خفّة الصفحة مع كثرة الرسائل
    chat.scrollTop = chat.scrollHeight;
    // صوت للرسائل الجديدة فقط (بعد التحميل الأولي)
    if (!initialChatLoad && msg.uid !== auth.currentUser?.uid) {
      Sounds.play('message');
      Haptic.light();
    }
  });

  // ── حذف فوري بدون إعادة تحميل ──
  chatListener.on('child_removed', snap => {
    document.querySelector(`[data-msg-id="${snap.key}"]`)?.remove();
  });
}

// ── إعلان مارقي داخل منطقة الشات ──
function showChatAnnouncement(text, isAdmin, sender) {
  document.getElementById('chat-announce-overlay')?.remove();

  const chatSection = document.getElementById('chat');
  if (!chatSection) return;

  const bar = document.createElement('div');
  bar.id = 'chat-announce-overlay';

  if (isAdmin) {
    bar.style.cssText = `
      background: linear-gradient(135deg,#5a0000,#960000);
      border-bottom: 1px solid rgba(255,50,50,0.3);
      box-shadow: 0 3px 16px rgba(180,0,0,0.3);
      color: white;
      padding: 8px 12px; display:flex; align-items:center; gap:8px;
      font-family:'Cairo',sans-serif; direction:rtl; flex-shrink:0;
      overflow:hidden; animation:slideDownChat 0.35s ease;
    `;
  } else {
    bar.style.cssText = `
      background: linear-gradient(135deg,#3a2800,#584000);
      border-bottom: 1px solid rgba(180,130,0,0.28);
      box-shadow: 0 3px 16px rgba(140,100,0,0.2);
      color: #fff8e1;
      padding: 8px 12px; display:flex; align-items:center; gap:8px;
      font-family:'Cairo',sans-serif; direction:rtl; flex-shrink:0;
      overflow:hidden; animation:slideDownChat 0.35s ease;
    `;
  }

  const labelBg  = isAdmin ? 'rgba(255,255,255,0.15)' : 'rgba(180,130,0,0.3)';
  const label    = isAdmin ? ' إعلان رسمي' : ` ${escapeHTML(sender||'')}`;
  const safe     = escapeHTML(text);

  bar.innerHTML = `
    <span style="background:${labelBg};padding:2px 7px;border-radius:5px;
      font-size:9px;font-weight:800;flex-shrink:0;white-space:nowrap">
      ${label}
    </span>
    <div style="flex:1;overflow:hidden;font-size:12px;font-weight:700">
      <span style="display:inline-block;white-space:nowrap;animation:scrollText 10s linear 2">
        ${safe}
      </span>
    </div>
    <button onclick="document.getElementById('chat-announce-overlay')?.remove()"
      style="background:none;border:none;color:rgba(255,255,255,0.5);
        cursor:pointer;flex-shrink:0;font-size:15px;line-height:1;padding:0 4px">✕</button>
  `;

  // يظهر قبل منطقة الرسائل مباشرة
  const chatMessages = document.getElementById('chat-messages');
  if (chatMessages) chatSection.insertBefore(bar, chatMessages);
  else chatSection.prepend(bar);

  // إخفاء تلقائي بعد دورتين (20 ثانية)
  setTimeout(() => {
    bar.style.transition = 'opacity 0.5s, max-height 0.4s, padding 0.4s';
    bar.style.opacity    = '0';
    bar.style.maxHeight  = '0';
    bar.style.padding    = '0';
    setTimeout(() => bar.remove(), 500);
  }, 20000);
}

// ── بناء عنصر الرسالة ──
// تخزين مؤقت لصور اللاعبين بالشات — نجيب صورة كل شخص مرة وحدة بس
// بكل جلسة، مهما تكرر اسمه برسائل كثيرة (يحافظ على سرعة الشات)
const _chatAvatarCache = {}; // uid -> رابط الصورة، أو false لو مفحوص ومالها صورة

function buildMessageElement(msgKey, msg) {
  const isMine    = auth.currentUser && msg.uid === auth.currentUser.uid;
  const canDelete = isAdmin || isChatMod;

  // الوقت — دائماً ظاهر
  const timeStr = msg.timestamp
    ? new Date(msg.timestamp).toLocaleTimeString('ar', { hour: '2-digit', minute: '2-digit' })
    : '';

  // الأفاتار
  const color  = getAvatarColor(msg.sender || '؟');
  const letter = (msg.sender || '؟').charAt(0).toUpperCase();
  const hasCachedPhoto = msg.uid && (msg.uid in _chatAvatarCache);
  const cachedPhoto    = hasCachedPhoto ? _chatAvatarCache[msg.uid] : null;
  const avatarContent  = cachedPhoto
    ? `<img src="${cachedPhoto}" style="width:100%;height:100%;border-radius:50%;object-fit:cover">`
    : `<span>${letter}</span>`;

  const avatarBorder = msg.isVIP ? '#E2B04C' : 'rgba(244,241,234,0.16)';
  const avatarGlow   = msg.isVIP ? '0 0 8px rgba(226,176,76,0.4)' : 'none';
  const avatarStyle  = `
    width:36px;height:36px;border-radius:50%;flex-shrink:0;cursor:pointer;
    display:flex;align-items:center;justify-content:center;overflow:hidden;
    font-size:14px;font-weight:900;color:white;background:${color};
    border:2px solid ${avatarBorder};box-shadow:${avatarGlow};
  `;

  // شارات — بدون لفل (اللفل يظهر في البروفايل فقط)
  const vipBadge = msg.isVIP
    ? `<span style="background:#E2B04C;color:#0B0B0D;font-size:9px;padding:1px 6px;border-radius:5px;font-weight:900">VIP</span>`
    : '';
  const titleBadge = msg.title
    ? `<span style="color:${msg.titleColor || '#E2B04C'};font-size:10px;font-weight:700">‹${escapeHTML(msg.title)}›</span>`
    : '';

  // أزرار
  const deleteBtn = canDelete
    ? `<button onclick="deleteMessage('${msgKey}')" style="background:none;border:none;color:#ff4757;font-size:11px;cursor:pointer;padding:2px 5px;opacity:0.55" title="حذف">🗑️</button>`
    : '';
  const reportBtn = !isMine
    ? `<button onclick="reportMessage('${msgKey}','${escapeHTML(msg.sender)}','${msg.uid||''}','${escapeHTML(msg.text).substring(0,50)}')" style="background:none;border:none;color:#888;font-size:11px;cursor:pointer;padding:2px 5px;opacity:0.5" title="إبلاغ">🚩</button>`
    : '';

  const wrap = document.createElement('div');
  wrap.dataset.msgId = msgKey;

  if (isMine) {
    // رسالتي — يمين، ذهبي مكتوم
    wrap.style.cssText = 'display:flex;flex-direction:row-reverse;align-items:flex-end;gap:8px;margin:5px 10px;';
    wrap.innerHTML = `
      <div id="msgav-${msgKey}" style="${avatarStyle}" onclick="openPlayerProfile('${msg.uid}','${escapeHTML(msg.sender)}')">${avatarContent}</div>
      <div style="max-width:68%;display:flex;flex-direction:column;align-items:flex-end;gap:3px">
        <div style="display:flex;align-items:center;gap:4px;flex-wrap:wrap;justify-content:flex-end">
          ${titleBadge}${vipBadge}
          <span style="font-size:11px;color:#E2B04C;font-weight:800">${escapeHTML(msg.sender)}</span>
        </div>
        <div style="
          background:rgba(226,176,76,0.12);
          border:1px solid rgba(226,176,76,0.3);
          border-radius:14px 14px 3px 14px;
          padding:9px 13px;font-size:13px;line-height:1.65;
          word-break:break-word;color:#F4F1EA;">
          <div dir="auto">${escapeHTML(msg.text)}</div>
          <div style="font-size:10px;color:#8B8B94;margin-top:4px;text-align:left;direction:ltr">${timeStr}</div>
        </div>
        <div style="min-height:16px">${deleteBtn}</div>
      </div>`;
  } else {
    // رسالة الآخرين — يسار، داكن
    wrap.style.cssText = 'display:flex;flex-direction:row;align-items:flex-end;gap:8px;margin:5px 10px;';
    wrap.innerHTML = `
      <div id="msgav-${msgKey}" style="${avatarStyle}" onclick="openPlayerProfile('${msg.uid}','${escapeHTML(msg.sender)}')">${avatarContent}</div>
      <div style="max-width:68%;display:flex;flex-direction:column;align-items:flex-start;gap:3px">
        <div style="display:flex;align-items:center;gap:4px;flex-wrap:wrap">
          <span style="font-size:11px;color:#F4F1EA;font-weight:800;cursor:pointer"
            onclick="openPlayerProfile('${msg.uid}','${escapeHTML(msg.sender)}')">${escapeHTML(msg.sender)}</span>
          ${vipBadge}${titleBadge}
        </div>
        <div style="
          background:#1A1A1F;
          border:1px solid rgba(244,241,234,0.08);
          border-radius:3px 14px 14px 14px;
          padding:9px 13px;font-size:13px;line-height:1.65;
          word-break:break-word;color:#F4F1EA;">
          <div dir="auto">${escapeHTML(msg.text)}</div>
          <div style="font-size:10px;color:#8B8B94;margin-top:4px;text-align:left;direction:ltr">${timeStr}</div>
        </div>
        <div style="min-height:16px">${deleteBtn}${reportBtn}</div>
      </div>`;
  }

  // لو ما جرّبنا نجيب صورة هذا الشخص بهذي الجلسة، نجيبها مرة وحدة ونخزّنها للباقي
  if (msg.uid && !hasCachedPhoto) {
    db.ref('users/' + msg.uid + '/photoURL').once('value', snap => {
      const url = snap.val() || false;
      _chatAvatarCache[msg.uid] = url;
      if (url) {
        const el = document.getElementById('msgav-' + msgKey);
        if (el) el.innerHTML = `<img src="${escapeHTML(url)}" style="width:100%;height:100%;border-radius:50%;object-fit:cover">`;
      }
    });
  }

  return wrap;
}

// ── مراقبة صلاحيات المشرف لحظياً ──
function watchModPermissions() {
  const user = auth.currentUser;
  if (!user || isAdmin) return;
  db.ref('users/' + user.uid + '/isChatMod').on('value', snap => {
    const newVal = !!snap.val();
    if (isChatMod === newVal) return;
    isChatMod = newVal;
    document.getElementById('chat-admin-bar')?.remove();
    if (isChatMod) renderChatControlPanel();
  });
}

// ============================================================
//  إرسال رسالة
// ============================================================
function sendMessage(isAmplifier = false) {
  const input = document.getElementById('chat-input');
  const user  = auth.currentUser;
  if (!user || !input) return;
  if (currentLevel < 10 && !isAdmin) { Toast.show('يجب أن تكون مستوى 10 أو أعلى للمشاركة في الشات العام!', 'error'); return; }
  if (isMuted) { Toast.show('أنت مكتوم!', 'warning'); return; }

  const text = input.value.trim();
  if (!text) return;

  // حد أدنى بين الرسائل (يمنع الإغراق، المشرف مستثنى)
  const _now = Date.now();
  if (!isAdmin && window._lastChatSend && _now - window._lastChatSend < 2000) { Toast.show('انتظر ثانيتين بين الرسائل', 'info'); return; }
  window._lastChatSend = _now;

  if (isAmplifier) {
    if (currentCoins < 10000) { Toast.show('تحتاج 10,000  لاستخدام المكبر!', 'error'); return; }
    db.ref('users/' + user.uid + '/coins').transaction(c => (c || 0) - 10000);
    db.ref('global_chat').push({
      uid: user.uid, sender: currentUsername, text,
      type: 'marquee', isAdmin: false,
      timestamp: firebase.database.ServerValue.TIMESTAMP
    });
  } else {
    db.ref('global_chat').push({
      uid: user.uid, sender: currentUsername,
      isVIP, clan: currentClan,
      title: currentTitle || '', titleColor: currentTitleColor || '',
      text, timestamp: firebase.database.ServerValue.TIMESTAMP
    });
    db.ref('users/' + user.uid).transaction(u => {
      if (!u) return u;
      u.coins = (u.coins || 0) + 1;
      u.xp    = (u.xp    || 0) + 10;
      if (u.xp >= u.level * 100) u.level = (u.level || 1) + 1;
      if (!u.quests) u.quests = {};
      if (!u.quests.chatClaimed) u.quests.chatProgress = (u.quests.chatProgress || 0) + 1;
      return u;
    });
  }
  input.value = '';
  Sounds.play('click');
}

// ============================================================
//  الرسائل الخاصة
// ============================================================
function listenToPrivateMessages() {
  const pmBox = document.getElementById('private-messages-box');
  const user  = auth.currentUser;
  if (!pmBox || !user || pmListener) return;
  pmBox.innerHTML = '';

  pmListener = db.ref('user_pms/' + user.uid).limitToLast(30);
  let initialPMLoad = true;
  setTimeout(() => { initialPMLoad = false; }, 1500);
  pmListener.on('child_added', snap => {
    const pm = snap.val(); if (!pm) return;
    const isMine = pm.senderUid === user.uid;
    if (!initialPMLoad && !isMine) { Sounds.play('notification'); Haptic.medium(); }
    const color  = getAvatarColor(isMine ? pm.receiverName : pm.senderName);
    const who    = isMine ? `أنت → ${escapeHTML(pm.receiverName)}` : `${escapeHTML(pm.senderName)} → أنت`;

    const div = document.createElement('div');
    div.style.cssText = 'display:flex;align-items:flex-start;gap:8px;padding:6px 0;border-bottom:1px solid #1a1a28';
    div.innerHTML = `
      <div style="width:26px;height:26px;border-radius:50%;background:${color};
        display:flex;align-items:center;justify-content:center;font-size:11px;font-weight:bold;color:white;flex-shrink:0">
        ${(isMine ? pm.receiverName : pm.senderName || '؟').charAt(0).toUpperCase()}
      </div>
      <div style="flex:1;min-width:0">
        <div style="font-size:10px;color:#666;margin-bottom:2px">${who}</div>
        <div style="font-size:12px;color:${isMine ? '#c4900e' : '#34d399'}">${escapeHTML(pm.text)}</div>
      </div>`;
    pmBox.appendChild(div);
    pmBox.scrollTop = pmBox.scrollHeight;
  });
}

// ============================================================
//  شريط تحكم الشات
// ============================================================
function renderChatControlPanel() {
  if (!isAdmin && !isChatMod) return;
  document.getElementById('chat-admin-bar')?.remove();

  const bar = document.createElement('div');
  bar.id = 'chat-admin-bar';

  if (isAdmin) {
    bar.style.cssText = `padding:7px 12px;background:#0d0000;
      border-bottom:1px solid rgba(255,71,87,0.3);
      display:flex;align-items:center;justify-content:space-between;font-size:12px;color:#ff4757;`;
    bar.innerHTML = `
      <span> الإدارة</span>
      <button onclick="openChatAdminPanel()" style="
        background:rgba(255,71,87,0.15);border:1px solid rgba(255,71,87,0.35);
        color:#ff4757;padding:4px 14px;border-radius:7px;cursor:pointer;
        font-size:11px;font-weight:800;font-family:inherit">لوحة التحكم</button>`;
  } else {
    bar.style.cssText = `padding:7px 12px;background:#030a00;
      border-bottom:1px solid rgba(108,99,255,0.25);
      display:flex;align-items:center;justify-content:space-between;font-size:12px;color:#7c73f0;`;
    bar.innerHTML = `
      <span> الإشراف</span>
      <button onclick="openChatModPanel()" style="
        background:rgba(108,99,255,0.12);border:1px solid rgba(108,99,255,0.3);
        color:#a78bfa;padding:4px 14px;border-radius:7px;cursor:pointer;
        font-size:11px;font-weight:800;font-family:inherit">لوحة الإشراف</button>`;
  }

  document.getElementById('chat')?.prepend(bar);
}
