// ============================================================
//  js/game-net.js — ربط صفحات الألعاب (مليون/طنج) بنظام الكوينز على السيرفر
//  BeeNet.mode / .stake / .room        ← من رابط الصفحة (mode=quick|private|bots)
//  BeeNet.begin(send, {game, avatar, legacy})  ← عند فتح الاتصال: يرسل التوثيق ثم يدخل الغرفة
//  BeeNet.hook(ws)                      ← يتابع رسائل السيرفر (wallet/hello)
//  BeeNet.canReconnect() / BeeNet.dropped(exit)
//  BeeNet.coinResult(msg, myId)         ← سطر الكوينز لشاشة النتيجة (أو null)
//  الصوت: لو الرابط فيه voice=1 يُحمَّل js/game-voice.js تلقائيًا ويتصل بكل اللاعبين
//  الرصيد والرسوم تُحسب في السيرفر فقط؛ هنا عرض وإرسال التوكن.
// ============================================================
(function (root) {
  const q = new URLSearchParams(location.search);
  const mode = q.get('mode') || '';
  const stake = Math.max(0, parseInt(q.get('stake') || '0', 10) || 0);
  const room = q.get('room') || '';
  let staked = (mode === 'quick' || mode === 'private') && stake > 0;
  const CFG = {
    apiKey: 'AIzaSyAL5WoxOv0aVh9knoUEVduVt6E5IPmADos', authDomain: 'zero-reality.firebaseapp.com',
    databaseURL: 'https://zero-reality-default-rtdb.firebaseio.com', projectId: 'zero-reality'
  };

  function fmt(n) { return Number(n).toLocaleString('en-US'); }

  async function token() {
    try {
      if (!root.firebase) return null;
      if (!firebase.apps.length) firebase.initializeApp(CFG);
      const a = firebase.auth();
      let u = a.currentUser;
      if (!u) u = await new Promise(res => { const off = a.onAuthStateChanged(x => { off(); res(x); }); setTimeout(() => res(null), 4000); });
      return u ? await u.getIdToken() : null;
    } catch (e) { return null; }
  }

  // رسائل السيرفر بترتيبها: التوثيق ثم الدخول (السيرفر ينفّذ رسائل كل لاعب بالترتيب)
  let used = false;
  async function begin(send, o) {
    const t = await token();
    if (t) send({ type: 'auth', token: t });
    const g = o.game, av = o.avatar;
    if (used) { o.legacy(); return; }          // إعادة اتصال: غرفة مجانية جديدة كما كان
    used = true;
    if (room) { send({ type: g === 'tonj' ? 'tonj_join_room' : 'join_room', rid: room, avatar: av }); return; }
    if (mode === 'quick') { send({ type: 'quick', game: g, stake, avatar: av }); return; }
    if (mode === 'private') { send({ type: g === 'tonj' ? 'tonj_create_room' : 'create_room', private: true, stake, avatar: av }); return; }
    o.legacy();
  }

  // الصوت الجماعي: يُحمَّل فقط لو اللاعب اختار «بصوت» (voice=1) وليس ضد البوتات
  const voiceWanted = q.get('voice') === '1' && mode !== 'bots';
  let curWs = null, inRoom = false;
  if (voiceWanted) {
    const cs = document.currentScript;
    const sc = document.createElement('script');
    sc.src = (cs && cs.src ? cs.src.replace(/game-net\.js.*$/, '') : '../js/') + 'game-voice.js';
    document.head.appendChild(sc);
  }

  function hook(ws) {
    curWs = ws; inRoom = false;
    ws.addEventListener('message', e => {
      try {
        const m = JSON.parse(e.data);
        if (m.type === 'wallet') staked = true;
        if (m.type === 'room_created' || m.type === 'joined' || m.type === 'tonj_room_created' || m.type === 'tonj_joined') inRoom = true;
      } catch (err) {}
    });
    if (voiceWanted && root.BeeVoice) root.BeeVoice.attach(ws, false);
  }

  // مباراة بكوينز: لا نعيد الاتصال تلقائيًا (إعادة الاتصال تنشئ غرفة جديدة)
  function canReconnect() { return !staked; }

  function dropped(exit) {
    if (!root.BeeFlow || BeeFlow.isOpen()) return;
    BeeFlow.result({
      kicker: 'انقطع الاتصال', title: 'خرجت من المباراة', tone: 'lose', prop: 'shield',
      sub: 'لو لم تبدأ المباراة تُرد رسومك تلقائيًا، وبعد البداية تُحتسب كانسحاب.',
      primary: { label: 'العودة للرئيسية', fn: exit }
    });
  }

  // msg: game_over / tonj_game_over بعد تسوية السيرفر
  function coinResult(msg, myId) {
    if (!msg || !msg.stake) return null;
    if (msg.coinDraw) return { sub: 'تعادل، أُعيدت رسومك كاملة', coin: { label: 'استرداد', value: '+' + fmt(msg.stake), tone: '' } };
    if (msg.coinPrize == null) return null;
    if (msg.wid === myId) return { sub: 'الجائزة بعد خصم 10% للمنصة', coin: { label: 'ربحك الصافي', value: '+' + fmt(msg.coinPrize - msg.stake), tone: 'pos' } };
    return { sub: 'ذهبت الجائزة للفائز', coin: { label: 'خسرت', value: '-' + fmt(msg.stake), tone: 'neg' } };
  }

  root.BeeNet = { mode, stake, room, begin, hook, canReconnect, dropped, coinResult, voice: voiceWanted, ws: () => curWs, inRoom: () => inRoom };
})(window);
