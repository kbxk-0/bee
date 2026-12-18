// ============================================================
//  js/chat-player-menu.js — bee platform
//  من الشات: فتح بروفايل اللاعب، تحويل كوينز، أدوات الإشراف، حذف/إبلاغ رسالة
//  (جزء مفصول من chat.js بدون أي تغيير في الكود، وينحمّل بعده مباشرة في index.html)
// ============================================================

// ============================================================
//  بروفايل اللاعب: الضغط على اسم/صورة في الشات يفتح صفحة البروفايل الموحّدة
// ============================================================
function openPlayerProfile(targetUid, targetName) {
  closePlayerMenu();
  if (typeof viewProfile === 'function') viewProfile(targetUid);
}

function closePlayerMenu() {
  document.getElementById('player-context-menu')?.remove();
  document.getElementById('menu-overlay')?.remove();
}

// ============================================================
//  تحويل كوينز (ورقة سفلية بدل نوافذ المتصفح). السيرفر يحسب الضريبة والسقف.
// ============================================================
function openTransfer(targetUid, targetName) {
  const user = auth.currentUser; if (!user) return;
  if (user.uid === targetUid) { Toast.show('لا يمكنك التحويل لنفسك', 'error'); return; }
  const coin = '<img class="c-coin" src="assets/props3d/coin.webp" alt="">';
  const bal = Number(typeof currentCoins !== 'undefined' ? currentCoins : 0);
  const body = beeSheet.open('تحويل كوينز',
    '<div class="gs">' +
      '<div class="gs-desc">إلى <b>' + escapeHTML(targetName) + '</b></div>' +
      '<div class="c-kv"><span>رصيدك</span><span class="c-prize">' + coin + '<span class="c-num">' + bal.toLocaleString('en-US') + '</span></span></div>' +
      '<label class="g-search" style="margin:10px 0"><input type="number" inputmode="numeric" id="tr-amt" placeholder="الكمية" min="1" max="10000" autocomplete="off"></label>' +
      '<div class="c-kv"><span>الضريبة (5%)</span><span class="c-num" id="tr-tax">0</span></div>' +
      '<div class="c-kv"><span>يستلم</span><span class="c-prize">' + coin + '<span class="c-num" id="tr-net">0</span></span></div>' +
      '<div class="gs-desc" style="font-size:12px;opacity:.7">الحد الأعلى 10,000 للعملية و30,000 في اليوم.</div>' +
      '<button class="gs-btn pri" id="tr-go" style="width:100%;margin-top:8px" disabled>تحويل</button>' +
    '</div>');
  const inp = body.querySelector('#tr-amt'), go = body.querySelector('#tr-go');
  const calc = () => {
    const n = Math.floor(Number(inp.value) || 0);
    const ok = n > 0 && n <= 10000 && n <= bal;
    body.querySelector('#tr-tax').textContent = (ok ? Math.floor(n * 0.05) : 0).toLocaleString('en-US');
    body.querySelector('#tr-net').textContent = (ok ? n - Math.floor(n * 0.05) : 0).toLocaleString('en-US');
    go.disabled = !ok;
    go.textContent = n > bal ? 'رصيدك لا يكفي' : 'تحويل';
  };
  inp.addEventListener('input', calc);
  go.onclick = () => {
    const amount = Math.floor(Number(inp.value) || 0);
    go.disabled = true; go.textContent = 'جارٍ التحويل…';
    BeeWallet.call('transfer', { toUid: targetUid, amount }).then(r => {
      if (!r.ok) { Toast.show(r.error, 'error'); calc(); return; }
      beeSheet.close();
      Toast.show('تم تحويل ' + Number(r.net).toLocaleString('en-US') + ' كوينز إلى ' + targetName, 'success');
    });
  };
  setTimeout(() => inp.focus(), 350);
}

// ============================================================
//  أدوات الإشراف (للأدمن والمشرفين فقط)
// ============================================================
function openModTools(targetUid, targetName) {
  const q = escapeHTML(targetName).replace(/'/g, '&#39;');
  beeSheet.open('أدوات الإشراف',
    '<div class="gs"><div class="gs-desc">اللاعب: <b>' + escapeHTML(targetName) + '</b></div>' +
    '<label class="g-search" style="margin:8px 0"><select id="mute-duration" style="width:100%;background:transparent;border:0;color:inherit;font:inherit;padding:12px 4px">' +
      '<option value="10">كتم 10 دقائق</option><option value="60">كتم ساعة</option><option value="1440">كتم 24 ساعة</option></select></label>' +
    '<div class="gs-acts">' +
      '<button class="gs-btn sec" onclick="modMuteUser(\'' + targetUid + '\',\'' + q + '\')">كتم</button>' +
      '<button class="gs-btn pri" onclick="modBanUser24h(\'' + targetUid + '\',\'' + q + '\')">حظر 24 ساعة</button>' +
    '</div></div>');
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
  }).then(() => { Toast.show('تم إرسال الرسالة ', 'success'); });
}

// ============================================================
//  أدوات الإشراف
// ============================================================
function modMuteUser(uid, name) {
  const duration = document.getElementById('mute-duration')?.value || '10';
  db.ref('mutes/' + uid).set({ until: Date.now() + parseInt(duration) * 60000, mutedBy: currentUsername })
    .then(() => { Toast.show(`تم كتم ${name}.`, 'success'); beeSheet.close(); });
}

function modBanUser24h(uid, name) {
  if (!confirm(`حظر ${name} لمدة 24 ساعة؟`)) return;
  db.ref('bans/' + uid).set({ until: Date.now() + 86400000, bannedBy: currentUsername, username: name })
    .then(() => { Toast.show(`تم حظر ${name}.`, 'warning'); beeSheet.close(); });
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
      <h3 style="margin:0 0 6px;color:#ff4757;font-size:14px"> إبلاغ عن رسالة</h3>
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
    if (typeof showToast === 'function') showToast(' تم إرسال الإبلاغ');
    else Toast.show(' تم إرسال الإبلاغ', 'success');
  });
}
