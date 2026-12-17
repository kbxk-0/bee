// ============================================================
//  js/wallet.js — المحفظة (الكوينز) — الواجهة
//  الرصيد يُقرأ من wallets/<uid>/coins (لصاحبه فقط) ولا يُكتب من الجهاز أبدًا.
//  كل عملية تمر من السيرفر: BeeWallet.call('buy', {...}) → { ok, error, coins, ... }
// ============================================================
const BeeWallet = (function () {
  const API = 'https://million-server.onrender.com/wallet';
  let watching = null, ref = null;
  const fmt = n => Number(n).toLocaleString('en-US');

  async function call(op, args) {
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), 75000);      // السيرفر المجاني قد يحتاج وقتًا ليصحى
    try {
      const u = auth.currentUser;
      if (!u) return { ok: false, code: 'auth', error: 'سجّل دخولك أولًا' };
      const token = await u.getIdToken();
      const res = await fetch(API, {
        method: 'POST', signal: ctl.signal,
        headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + token },
        body: JSON.stringify(Object.assign({ op }, args || {}))
      });
      const j = await res.json().catch(() => null);
      if (!j) return { ok: false, code: 'server', error: 'رد غير مفهوم من السيرفر' };
      if (!j.ok && !j.error) j.error = 'تعذّرت العملية';
      return j;
    } catch (e) {
      return { ok: false, code: 'net', error: e.name === 'AbortError' ? 'السيرفر تأخر في الرد، حاول بعد قليل' : 'تعذّر الاتصال بالسيرفر. تحقق من الإنترنت' };
    } finally { clearTimeout(timer); }
  }

  function start(uid) {
    if (watching === uid) return;
    stop();
    watching = uid;
    ref = db.ref('wallets/' + uid + '/coins');
    ref.on('value', s => {
      currentCoins = typeof s.val() === 'number' ? s.val() : 0;
      if (typeof rerenderActivePage === 'function') rerenderActivePage();
    });
    call('init').then(r => {
      if (r.ok && r.welcome > 0) Toast.show('حصلت على ' + fmt(r.welcome) + ' كوينز هدية ترحيبية', 'gold');
    });
  }

  function stop() { if (ref) { ref.off(); ref = null; } watching = null; currentCoins = 0; }

  return { call, start, stop, fmt };
})();
