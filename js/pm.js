// ============================================================
//  js/pm.js — bee platform
//  نظام الرسائل الخاصة — صندوق وارد + محادثات
//  الفهرس: inbox/<uid>/<convId> = { with, name, last, time, unread }
//  (استعلام conversations كله ممنوع بالقواعد، فالقائمة تُبنى من الفهرس الخاص بكل مستخدم)
// ============================================================

let pmPanelListener = null;

const PM_ICONS = {
  back:  '<path d="M9 6l6 6-6 6"/>',
  plus:  '<path d="M12 5v14M5 12h14"/>',
  send:  '<path d="M21 3L10 14M21 3l-7 18-4-7-7-4z"/>',
  chat:  '<path d="M4 5h16v11H9l-5 4z"/>',
  search:'<circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/>'
};
const pmIcon = n => '<svg viewBox="0 0 24 24" aria-hidden="true">' + PM_ICONS[n] + '</svg>';
const pmQ = t => escapeHTML(t || '').replace(/'/g, '&#39;');
const pmAv = (u, size) => '<div class="fr-hx" style="width:' + size + 'px;height:' + Math.round(size * 1.11) + 'px">' + renderAvatarHTML(u, size, 'border-radius:0;width:100%;height:100%') + '</div>';

// ===== فتح صندوق الوارد =====
function openInbox() {
  document.getElementById('pm-panel')?.remove();
  const user = auth.currentUser; if (!user) return;
  if (pmPanelListener) { pmPanelListener.off(); pmPanelListener = null; }

  const panel = document.createElement('div');
  panel.id = 'pm-panel';
  panel.className = 'pm-page';
  panel.innerHTML =
    '<div class="pm-top"><button class="st-back" aria-label="رجوع" onclick="closeInbox()">' + pmIcon('back') + '</button>' +
      '<h1>الرسائل</h1><button class="pm-new" onclick="openNewMessage()">' + pmIcon('plus') + 'جديدة</button></div>' +
    '<div id="inbox-list" class="pm-list"><div class="sh-load">جارٍ التحميل…</div></div>';
  document.body.appendChild(panel);
  loadInbox(user.uid);
}

function closeInbox() {
  if (pmPanelListener) { pmPanelListener.off(); pmPanelListener = null; }
  document.getElementById('pm-panel')?.remove();
}

// ===== تحميل صندوق الوارد =====
function loadInbox(uid) {
  const list = document.getElementById('inbox-list'); if (!list) return;

  db.ref('inbox/' + uid).once('value', async snap => {
    const items = [];
    snap.forEach(s => { const v = s.val(); if (v && v.with && v.last) items.push({ id: s.key, ...v }); });
    items.sort((a, b) => (b.time || 0) - (a.time || 0));

    if (!items.length) {
      list.innerHTML = '<div class="bs-empty pm-empty"><div class="pm-eico">' + pmIcon('chat') + '</div><b>لا توجد محادثات بعد</b>ابدأ محادثة مع أي لاعب.' +
        '<br><button class="ep-save sm" style="margin-top:16px" onclick="openNewMessage()">محادثة جديدة</button></div>';
      return;
    }
    const users = await Promise.all(items.slice(0, 50).map(c => db.ref('users/' + c.with).once('value').then(s => s.val() || { username: c.name }).catch(() => ({ username: c.name }))));

    list.innerHTML = items.slice(0, 50).map((c, i) => {
      const u = users[i]; const name = u.username || c.name || 'لاعب';
      const unread = c.unread || 0;
      return '<div class="pm-row' + (unread ? ' unread' : '') + '" onclick="openConversation(\'' + c.id + '\',\'' + c.with + '\',\'' + pmQ(name) + '\')">' +
        '<div class="pm-avw">' + pmAv(u, 48) + (unread ? '<i class="pm-badge">' + (unread > 9 ? '9+' : unread) + '</i>' : '') + '</div>' +
        '<div class="fr-g"><div class="pm-l1"><b>' + escapeHTML(name) + '</b><span>' + timeAgoShort(c.time) + '</span></div>' +
        '<div class="pm-last">' + escapeHTML(c.last || '') + '</div></div></div>';
    }).join('');
  });
}

// ===== فتح محادثة =====
function openConversation(convId, otherUid, otherName) {
  const user = auth.currentUser; if (!user) return;
  let panel = document.getElementById('pm-panel');
  if (!panel) { panel = document.createElement('div'); panel.id = 'pm-panel'; panel.className = 'pm-page'; document.body.appendChild(panel); }

  // صفّر غير المقروء + تأكد أن المحادثة بفهرسك
  db.ref('conversations/' + convId + '/unread/' + user.uid).set(0);
  db.ref('inbox/' + user.uid + '/' + convId).update({ with: otherUid, name: otherName, unread: 0 });

  panel.innerHTML =
    '<div class="pm-top"><button class="st-back" aria-label="رجوع" onclick="openInbox()">' + pmIcon('back') + '</button>' +
      '<div id="pm-who" class="pm-who" onclick="viewProfile(\'' + otherUid + '\')"><div class="pm-whoav">' + pmAv({ username: otherName }, 40) + '</div>' +
      '<div class="fr-g"><b>' + escapeHTML(otherName) + '</b><small id="other-online-status"><i class="fr-dot"></i>…</small></div></div></div>' +
    '<div id="conv-messages" class="pm-msgs"></div>' +
    '<div class="pm-comp"><input type="text" id="pm-input" placeholder="اكتب رسالة…" maxlength="500" autocomplete="off" ' +
      'onkeydown="if(event.key===\'Enter\') sendPM(\'' + convId + '\',\'' + otherUid + '\',\'' + pmQ(otherName) + '\')">' +
      '<button class="pm-send" aria-label="إرسال" onclick="sendPM(\'' + convId + '\',\'' + otherUid + '\',\'' + pmQ(otherName) + '\')">' + pmIcon('send') + '</button></div>';

  // صورة الطرف الآخر + حالة الاتصال
  db.ref('users/' + otherUid).once('value', s => {
    const u = s.val(); const el = document.querySelector('#pm-who .pm-whoav');
    if (u && el) el.innerHTML = pmAv(u, 40);
  });
  db.ref('online/' + otherUid).once('value', snap => {
    const el = document.getElementById('other-online-status');
    if (el) el.innerHTML = '<i class="fr-dot' + (snap.exists() ? ' on' : '') + '"></i>' + (snap.exists() ? 'متصل الآن' : 'غير متصل');
  });

  loadConversationMessages(convId, user.uid);
}

function loadConversationMessages(convId, myUid) {
  const box = document.getElementById('conv-messages'); if (!box) return;
  if (pmPanelListener) { pmPanelListener.off(); }

  pmPanelListener = db.ref('conversations/' + convId + '/messages').limitToLast(50);
  pmPanelListener.on('child_added', snap => {
    const msg = snap.val(); if (!msg) return;
    const mine = msg.senderUid === myUid;
    const time = msg.timestamp ? new Date(msg.timestamp).toLocaleTimeString('ar-u-nu-latn', { hour: 'numeric', minute: '2-digit' }) : '';
    const b = document.createElement('div');
    b.className = 'pm-b ' + (mine ? 'me' : 'them');
    b.innerHTML = escapeHTML(msg.text) + '<small>' + time + '</small>';
    box.appendChild(b);
    box.scrollTop = box.scrollHeight;
    // رسالة وصلتني وأنا داخل المحادثة = مقروءة
    if (!mine) db.ref('inbox/' + myUid + '/' + convId + '/unread').set(0);
  });
}

// ===== إرسال رسالة خاصة =====
function sendPM(convId, otherUid, otherName) {
  const input = document.getElementById('pm-input');
  const user  = auth.currentUser;
  if (!user || !input) return;
  if (isMuted) { Toast.show('أنت مكتوم!', 'error'); Sounds.play('error'); Haptic.error(); return; }

  const text = input.value.trim(); if (!text) return;
  input.value = '';
  Sounds.play('click');
  const TS = firebase.database.ServerValue.TIMESTAMP;

  db.ref('conversations/' + convId + '/messages').push({ senderUid: user.uid, senderName: currentUsername, text, timestamp: TS });
  db.ref('conversations/' + convId).update({
    lastMessage: text, lastTime: TS,
    ['unread/' + otherUid]: firebase.database.ServerValue.increment(1)
  });
  // الفهرس: عندي (مقروء) وعند المستلم (+1 غير مقروء)
  const last = text.substring(0, 80);
  db.ref().update({
    ['inbox/' + user.uid + '/' + convId]: { with: otherUid, name: otherName, last, time: TS, unread: 0 },
    ['inbox/' + otherUid + '/' + convId + '/with']: user.uid,
    ['inbox/' + otherUid + '/' + convId + '/name']: currentUsername,
    ['inbox/' + otherUid + '/' + convId + '/last']: last,
    ['inbox/' + otherUid + '/' + convId + '/time']: TS,
    ['inbox/' + otherUid + '/' + convId + '/unread']: firebase.database.ServerValue.increment(1)
  });

  if (typeof sendNotification === 'function')
    sendNotification(otherUid, 'pm', 'رسالة من ' + currentUsername, text.substring(0, 60));
  if (typeof showBrowserNotif === 'function')
    showBrowserNotif('رسالة من ' + currentUsername, text);
}

// ===== محادثة جديدة =====
function openNewMessage() {
  if (!auth.currentUser) return;
  beeSheet.open('محادثة جديدة',
    '<div class="fr-search">' + pmIcon('search') + '<input type="text" id="new-msg-search" placeholder="ابحث عن لاعب (3 حروف أو أكثر)" oninput="searchForNewMessage(this.value)" autocomplete="off"></div>' +
    '<div id="new-msg-results"></div>', { tall: true });
  setTimeout(() => document.getElementById('new-msg-search')?.focus(), 350);
}

let _pmSearchT = null;
function searchForNewMessage(val) {
  const res = document.getElementById('new-msg-results'); if (!res) return;
  const q = val.trim();
  clearTimeout(_pmSearchT);
  if (q.length < 3) { res.innerHTML = ''; return; }
  const myUid = auth.currentUser?.uid;
  _pmSearchT = setTimeout(() => {
    db.ref('users').orderByChild('username').startAt(q).endAt(q + '\uf8ff').limitToFirst(8).once('value', snap => {
      const found = [];
      snap.forEach(s => { if (s.key !== myUid) found.push({ uid: s.key, ...s.val() }); });
      if (!found.length) { res.innerHTML = '<div class="ep-note" style="margin:12px 0">لا توجد نتائج</div>'; return; }
      res.innerHTML = '<div class="sh-grp" style="margin-top:10px">' + found.map(u =>
        '<div class="fr-row" onclick="beeSheet.close();startConversationWith(\'' + u.uid + '\',\'' + pmQ(u.username || 'لاعب') + '\')">' + pmAv(u, 44) +
        '<div class="fr-g"><b>' + escapeHTML(u.username || 'لاعب') + '</b><small>المستوى ' + (u.level || 1) + '</small></div></div>').join('') + '</div>';
    });
  }, 250);
}

function startConversationWith(otherUid, otherName) {
  const user = auth.currentUser; if (!user) return;
  const ids  = [user.uid, otherUid].sort();
  const convId = ids[0] + '_' + ids[1];

  db.ref('conversations/' + convId).once('value', snap => {
    if (!snap.exists()) {
      db.ref('conversations/' + convId).set({
        participants: { [user.uid]: true, [otherUid]: true },
        names: { [user.uid]: currentUsername, [otherUid]: otherName },
        lastMessage: '', lastTime: Date.now(),
        unread: { [user.uid]: 0, [otherUid]: 0 }
      });
    }
    openConversation(convId, otherUid, otherName);
  });
}

// للاستخدام من منيو الشات
function openNewMessageTo(targetUid, targetName) {
  startConversationWith(targetUid, targetName);
}

// دالة مساعدة للوقت
function timeAgoShort(ts) {
  if (!ts) return '';
  const diff = Date.now() - ts;
  const m = Math.floor(diff / 60000);
  const h = Math.floor(diff / 3600000);
  const d = Math.floor(diff / 86400000);
  if (m < 1)  return 'الآن';
  if (m < 60) return m + 'د';
  if (h < 24) return h + 'س';
  return d + 'ي';
}
