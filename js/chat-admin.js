// ============================================================
//  js/chat-admin.js — bee platform
//  لوحة تحكم الأدمن والمشرف
//  (جزء مفصول من chat.js بدون أي تغيير في الكود، وينحمّل بعده مباشرة في index.html)
// ============================================================

// ============================================================
//  لوحة تحكم الأدمن — 4 تبويبات
// ============================================================
function openChatAdminPanel() {
  document.getElementById('chat-panel-overlay')?.remove();
  const overlay = document.createElement('div');
  overlay.id = 'chat-panel-overlay';
  overlay.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,0.82);z-index:9990;display:flex;align-items:center;justify-content:center;padding:12px';
  overlay.onclick = e => { if (e.target === overlay) overlay.remove(); };

  overlay.innerHTML = `
    <div style="background:#0a0a15;border:1px solid rgba(255,71,87,0.25);border-radius:20px;
      width:100%;max-width:360px;max-height:88vh;overflow:hidden;
      display:flex;flex-direction:column;direction:rtl;font-family:inherit;color:white">
      <div style="padding:14px 16px;background:#100000;border-bottom:1px solid rgba(255,71,87,0.2);
        display:flex;align-items:center;justify-content:space-between">
        <span style="font-size:14px;font-weight:900;color:#ff4757">👑 لوحة تحكم الشات</span>
        <button onclick="document.getElementById('chat-panel-overlay').remove()"
          style="background:none;border:none;color:#555;cursor:pointer;font-size:16px">✕</button>
      </div>
      <div id="chat-panel-tabs" style="display:flex;border-bottom:1px solid rgba(255,255,255,0.07)">
        ${[['mods','👥 المشرفون'],['reports','🚩 البلاغات'],['banned','🚫 المحظورون'],['announce','📢 إعلان']].map(([id,label],i) => `
          <button id="tab-btn-${id}" onclick="switchChatTab('${id}')"
            style="flex:1;padding:10px 2px;background:${i===0?'rgba(255,71,87,0.1)':'transparent'};
              border:none;border-bottom:${i===0?'2px solid #ff4757':'2px solid transparent'};
              color:${i===0?'#ff4757':'#555'};font-size:9px;font-weight:800;cursor:pointer;font-family:inherit">
            ${label}</button>`).join('')}
      </div>
      <div id="chat-panel-content" style="flex:1;overflow-y:auto;padding:14px"></div>
    </div>`;

  document.body.appendChild(overlay);
  switchChatTab('mods');
}

// ============================================================
//  لوحة إشراف المشرف — تبويبان
// ============================================================
function openChatModPanel() {
  document.getElementById('chat-panel-overlay')?.remove();
  const overlay = document.createElement('div');
  overlay.id = 'chat-panel-overlay';
  overlay.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,0.82);z-index:9990;display:flex;align-items:center;justify-content:center;padding:12px';
  overlay.onclick = e => { if (e.target === overlay) overlay.remove(); };

  overlay.innerHTML = `
    <div style="background:#0a0a15;border:1px solid rgba(108,99,255,0.25);border-radius:20px;
      width:100%;max-width:360px;max-height:88vh;overflow:hidden;
      display:flex;flex-direction:column;direction:rtl;font-family:inherit;color:white">
      <div style="padding:14px 16px;background:#050510;border-bottom:1px solid rgba(108,99,255,0.2);
        display:flex;align-items:center;justify-content:space-between">
        <span style="font-size:14px;font-weight:900;color:#a78bfa">🛡️ لوحة الإشراف</span>
        <button onclick="document.getElementById('chat-panel-overlay').remove()"
          style="background:none;border:none;color:#555;cursor:pointer;font-size:16px">✕</button>
      </div>
      <div id="chat-panel-tabs" style="display:flex;border-bottom:1px solid rgba(255,255,255,0.07)">
        ${[['reports','🚩 البلاغات'],['ban','🚫 حظر لاعب']].map(([id,label],i) => `
          <button id="tab-btn-${id}" onclick="switchChatTab('${id}')"
            style="flex:1;padding:10px;background:${i===0?'rgba(108,99,255,0.1)':'transparent'};
              border:none;border-bottom:${i===0?'2px solid #a78bfa':'2px solid transparent'};
              color:${i===0?'#a78bfa':'#555'};font-size:11px;font-weight:800;cursor:pointer;font-family:inherit">
            ${label}</button>`).join('')}
      </div>
      <div id="chat-panel-content" style="flex:1;overflow-y:auto;padding:14px"></div>
    </div>`;

  document.body.appendChild(overlay);
  switchChatTab('reports');
}

// ── تبديل التبويبات ──
function switchChatTab(tabId) {
  const content = document.getElementById('chat-panel-content');
  if (!content) return;

  const activeColor = isAdmin ? '#ff4757' : '#a78bfa';
  const activeBg    = isAdmin ? 'rgba(255,71,87,0.1)' : 'rgba(108,99,255,0.1)';

  document.querySelectorAll('[id^="tab-btn-"]').forEach(btn => {
    const active = btn.id === `tab-btn-${tabId}`;
    btn.style.background   = active ? activeBg    : 'transparent';
    btn.style.borderBottom = active ? `2px solid ${activeColor}` : '2px solid transparent';
    btn.style.color        = active ? activeColor : '#555';
  });

  content.innerHTML = '<div style="text-align:center;padding:24px;color:#444;font-size:12px">⏳ جاري التحميل...</div>';

  switch (tabId) {
    case 'mods':     loadModsTab(content);     break;
    case 'reports':  loadReportsTab(content);  break;
    case 'banned':   loadBannedTab(content);   break;
    case 'announce': loadAnnounceTab(content); break;
    case 'ban':      loadBanTab(content);      break;
  }
}

function loadModsTab(container) {
  container.innerHTML = `
    <div style="margin-bottom:14px">
      <div style="font-size:11px;color:#555;margin-bottom:6px">ترقية لاعب إلى مشرف:</div>
      <div style="display:flex;gap:6px">
        <input id="mod-promote-input" placeholder="اسم اللاعب..."
          style="flex:1;padding:8px;background:#0d0d1c;border:1px solid rgba(255,71,87,0.2);
            color:white;border-radius:8px;font-family:inherit;font-size:12px">
        <button onclick="promoteToMod()"
          style="padding:8px 14px;background:rgba(255,71,87,0.15);color:#ff4757;
            border:1px solid rgba(255,71,87,0.3);border-radius:8px;
            font-size:12px;font-weight:800;cursor:pointer;font-family:inherit">ترقية</button>
      </div>
    </div>
    <div style="font-size:11px;color:#555;margin-bottom:8px">المشرفون الحاليون:</div>
    <div id="mods-list"><div style="text-align:center;color:#444;font-size:12px;padding:10px">⏳</div></div>`;

  db.ref('users').orderByChild('isChatMod').equalTo(true).once('value', snap => {
    const list = document.getElementById('mods-list');
    if (!list) return;
    if (!snap.exists()) { list.innerHTML = '<div style="color:#444;font-size:12px;text-align:center;padding:8px">لا يوجد مشرفون حالياً</div>'; return; }
    let html = '';
    snap.forEach(c => {
      const u = c.val();
      html += `
        <div style="display:flex;align-items:center;justify-content:space-between;
          padding:8px;background:#0d0d1c;border-radius:9px;margin-bottom:6px">
          <div style="display:flex;align-items:center;gap:8px">
            ${renderAvatarHTML(u, 28)}
            <span style="font-size:12px;font-weight:700">${escapeHTML(u.username||'—')}</span>
          </div>
          <button onclick="removeFromMod('${c.key}','${escapeHTML(u.username||'')}')"
            style="padding:5px 10px;background:rgba(255,71,87,0.1);color:#ff4757;
              border:1px solid rgba(255,71,87,0.25);border-radius:7px;
              font-size:11px;cursor:pointer;font-family:inherit">إزالة</button>
        </div>`;
    });
    list.innerHTML = html;
  });
}

function loadReportsTab(container) {
  db.ref('reports').orderByChild('timestamp').limitToLast(30).once('value', snap => {
    if (!snap.exists()) {
      container.innerHTML = '<div style="text-align:center;color:#444;padding:24px;font-size:13px">✅ لا توجد بلاغات</div>';
      return;
    }
    const reports = [];
    snap.forEach(c => reports.unshift({ key: c.key, ...c.val() }));

    container.innerHTML = reports.map(r => {
      const date   = r.timestamp ? new Date(r.timestamp).toLocaleString('ar') : '—';
      const type   = r.type === 'photo' ? '🖼️ صورة' : '💬 رسالة';
      const status = r.status === 'dismissed' ? '<span style="color:#2ecc71;font-size:10px">✓ تجاهل</span>'
                   : r.status === 'actioned'  ? '<span style="color:#e74c3c;font-size:10px">✓ تم الإجراء</span>' : '';
      return `
        <div style="background:#0d0d1c;border:1px solid rgba(255,71,87,0.1);border-radius:10px;padding:10px;margin-bottom:8px">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:5px">
            <span style="font-size:10px;color:#ff4757;font-weight:800">${type} ${status}</span>
            <span style="font-size:9px;color:#333">${date}</span>
          </div>
          <div style="font-size:11px;color:#777;margin-bottom:2px">المُبلَّغ عنه: <strong style="color:#ddd">${escapeHTML(r.reportedUser||'—')}</strong></div>
          <div style="font-size:11px;color:#777;margin-bottom:2px">المُبلِّغ: <strong style="color:#aaa">${escapeHTML(r.reportedBy||'—')}</strong></div>
          <div style="font-size:11px;color:#777;margin-bottom:2px">السبب: <strong style="color:#fbbf24">${escapeHTML(r.reason||'—')}</strong></div>
          ${r.details ? `<div style="font-size:10px;color:#555;margin-bottom:3px">التفاصيل: ${escapeHTML(r.details)}</div>` : ''}
          ${r.messageText ? `<div style="font-size:10px;color:#444;margin-bottom:5px;font-style:italic">"${escapeHTML(r.messageText.substring(0,80))}"</div>` : ''}
          ${r.status === 'pending' ? `
            <div style="display:flex;gap:6px;margin-top:7px">
              <button onclick="dismissReport('${r.key}')"
                style="flex:1;padding:7px;background:rgba(46,204,113,0.1);color:#2ecc71;
                  border:1px solid rgba(46,204,113,0.2);border-radius:7px;
                  font-size:11px;font-weight:800;cursor:pointer;font-family:inherit">✓ تجاهل</button>
              ${r.reportedUserUid ? `
                <button onclick="banFromReport('${r.reportedUserUid}','${escapeHTML(r.reportedUser||'')}','${r.key}')"
                  style="flex:1;padding:7px;background:rgba(255,71,87,0.1);color:#ff4757;
                    border:1px solid rgba(255,71,87,0.2);border-radius:7px;
                    font-size:11px;font-weight:800;cursor:pointer;font-family:inherit">🚫 حظر</button>` : ''}
            </div>` : ''}
        </div>`;
    }).join('');
  });
}

function loadBannedTab(container) {
  db.ref('bans').once('value', snap => {
    if (!snap.exists()) {
      container.innerHTML = '<div style="text-align:center;color:#444;padding:24px;font-size:13px">✅ لا يوجد محظورون</div>';
      return;
    }
    let html = '';
    snap.forEach(c => {
      const b       = c.val();
      const until   = b.until ? new Date(b.until).toLocaleString('ar') : '—';
      const expired = b.until && Date.now() > b.until;
      html += `
        <div style="background:#0d0d1c;border:1px solid rgba(255,71,87,0.1);border-radius:10px;
          padding:10px;margin-bottom:8px;opacity:${expired?'0.45':'1'}">
          <div style="display:flex;justify-content:space-between;align-items:center">
            <div>
              <div style="font-size:12px;font-weight:800;color:${expired?'#444':'#ff4757'}">${escapeHTML(b.username||c.key)}</div>
              <div style="font-size:10px;color:#444;margin-top:2px">حتى: ${until} ${expired?'<span style="color:#2ecc71">(انتهى)</span>':''}</div>
              ${b.bannedBy?`<div style="font-size:10px;color:#333">بواسطة: ${escapeHTML(b.bannedBy)}</div>`:''}
            </div>
            ${!expired?`
              <button onclick="unbanUser('${c.key}')"
                style="padding:6px 12px;background:rgba(46,204,113,0.1);color:#2ecc71;
                  border:1px solid rgba(46,204,113,0.2);border-radius:7px;
                  font-size:11px;font-weight:800;cursor:pointer;font-family:inherit">رفع الحظر</button>`:''}
          </div>
        </div>`;
    });
    container.innerHTML = html || '<div style="text-align:center;color:#444;padding:24px;font-size:13px">لا يوجد محظورون</div>';
  });
}

function loadAnnounceTab(container) {
  container.innerHTML = `
    <div style="font-size:11px;color:#555;margin-bottom:6px">نص الإعلان:</div>
    <textarea id="announce-text" rows="3" placeholder="اكتب الإعلان هنا..."
      style="width:100%;background:#0d0d1c;border:1px solid rgba(255,71,87,0.2);
        color:white;border-radius:9px;padding:10px;font-family:inherit;font-size:12px;
        resize:none;box-sizing:border-box;margin-bottom:10px"></textarea>
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:14px">
      <label style="display:flex;align-items:center;gap:6px;font-size:12px;cursor:pointer">
        <input type="radio" name="announce-type" value="admin" checked> 🔴 رسمي (أحمر - يصل لكل الصفحات)
      </label>
      <label style="display:flex;align-items:center;gap:6px;font-size:12px;cursor:pointer">
        <input type="radio" name="announce-type" value="normal"> 📢 عادي (في الشات فقط)
      </label>
    </div>
    <button onclick="sendAdminAnnouncement()"
      style="width:100%;padding:12px;background:rgba(255,71,87,0.15);color:#ff4757;
        border:1px solid rgba(255,71,87,0.3);border-radius:10px;
        font-size:13px;font-weight:900;cursor:pointer;font-family:inherit">
      📢 بث الإعلان
    </button>`;
}

function loadBanTab(container) {
  container.innerHTML = `
    <div style="font-size:11px;color:#555;margin-bottom:6px">اسم اللاعب:</div>
    <input id="ban-username-input" placeholder="اسم اللاعب..."
      style="width:100%;padding:9px;background:#0d0d1c;border:1px solid rgba(108,99,255,0.2);
        color:white;border-radius:8px;font-family:inherit;font-size:12px;
        margin-bottom:8px;box-sizing:border-box">
    <div style="font-size:11px;color:#555;margin-bottom:6px">مدة الحظر:</div>
    <select id="ban-duration" style="width:100%;padding:9px;background:#0d0d1c;color:white;
      border:1px solid rgba(108,99,255,0.2);border-radius:8px;margin-bottom:12px;
      font-family:inherit;font-size:12px">
      <option value="60">ساعة واحدة</option>
      <option value="1440">24 ساعة</option>
      <option value="10080">أسبوع</option>
    </select>
    <button onclick="banByUsername()"
      style="width:100%;padding:12px;background:rgba(255,71,87,0.12);color:#ff4757;
        border:1px solid rgba(255,71,87,0.25);border-radius:10px;
        font-size:13px;font-weight:900;cursor:pointer;font-family:inherit">🚫 تنفيذ الحظر</button>`;
}

// ── إجراءات اللوحة ──
function promoteToMod() {
  const username = document.getElementById('mod-promote-input')?.value.trim();
  if (!username) return;
  db.ref('users').orderByChild('username').equalTo(username).once('value', snap => {
    if (!snap.exists()) { Toast.show(`اللاعب "${username}" غير موجود`, 'error'); return; }
    let uid = null;
    snap.forEach(c => { uid = c.key; });
    db.ref('users/' + uid + '/isChatMod').set(true, err => {
      if (!err) { Toast.show(`✅ تم ترقية ${username}`, 'success'); document.getElementById('mod-promote-input').value = ''; switchChatTab('mods'); }
    });
  });
}

function removeFromMod(uid, name) {
  if (!confirm(`إزالة ${name} من الإشراف؟`)) return;
  db.ref('users/' + uid + '/isChatMod').set(false, err => {
    if (!err) { Toast.show(`تم إزالة ${name}`, 'success'); switchChatTab('mods'); }
  });
}

function dismissReport(reportKey) {
  db.ref('reports/' + reportKey + '/status').set('dismissed', err => {
    if (!err) { Toast.show('تم تجاهل البلاغ', 'success'); switchChatTab('reports'); }
  });
}

function banFromReport(uid, name, reportKey) {
  if (!confirm(`حظر ${name} لمدة 24 ساعة؟`)) return;
  db.ref().update({
    ['/bans/' + uid]: { until: Date.now() + 86400000, bannedBy: currentUsername, username: name },
    ['/reports/' + reportKey + '/status']: 'actioned'
  }, err => { if (!err) { Toast.show(`🚫 تم حظر ${name}`, 'warning'); switchChatTab('reports'); } });
}

function unbanUser(uid) {
  if (!confirm('رفع الحظر؟')) return;
  db.ref('bans/' + uid).remove(err => {
    if (!err) { Toast.show('✅ تم رفع الحظر', 'success'); switchChatTab('banned'); }
  });
}

function sendAdminAnnouncement() {
  const text = document.getElementById('announce-text')?.value.trim();
  if (!text) { Toast.show('أدخل نص الإعلان', 'warning'); return; }
  const isAdminType = document.querySelector('input[name="announce-type"]:checked')?.value === 'admin';
  db.ref('global_chat').push({
    uid: auth.currentUser?.uid, sender: currentUsername,
    text, type: 'marquee', isAdmin: isAdminType,
    timestamp: firebase.database.ServerValue.TIMESTAMP
  }).then(() => {
    Toast.show('✅ تم بث الإعلان', 'success');
    document.getElementById('announce-text').value = '';
    document.getElementById('chat-panel-overlay')?.remove();
  });
}

function banByUsername() {
  const username = document.getElementById('ban-username-input')?.value.trim();
  const mins     = parseInt(document.getElementById('ban-duration')?.value || '1440');
  if (!username) return;
  db.ref('users').orderByChild('username').equalTo(username).once('value', snap => {
    if (!snap.exists()) { Toast.show(`اللاعب "${username}" غير موجود`, 'error'); return; }
    let uid = null, name = username;
    snap.forEach(c => { uid = c.key; name = c.val().username || username; });
    db.ref('bans/' + uid).set({
      until: Date.now() + mins * 60000, bannedBy: currentUsername, username: name
    }, err => { if (!err) { Toast.show(`🚫 تم حظر ${name}`, 'warning'); document.getElementById('chat-panel-overlay')?.remove(); } });
  });
}
