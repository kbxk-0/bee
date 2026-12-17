// economy.js — محفظة الكوينز من جهة السيرفر (رسوم الدخول والجوائز)
// الخصم والجائزة والرد يتمّون هنا فقط، بصلاحية Firebase Admin، وليس من جهاز اللاعب.
//
// التفعيل: متغير البيئة FIREBASE_SERVICE_ACCOUNT (محتوى ملف المفتاح JSON كاملاً، أو base64 له).
// بدون المفتاح: السيرفر يشتغل عادي والمباريات المجانية تعمل، وأي مباراة برسوم تُرفض برسالة واضحة.

const DB_URL = 'https://zero-reality-default-rtdb.firebaseio.com';

// مبالغ الدخول المسموحة (0 = مجاني) ونسبة المنصة من مجموع الرسوم
const STAKES = [0, 100, 500, 2000, 10000];
const RAKE = 0.10;

// المحفظة: عقدة يكتبها السيرفر فقط (قواعد Firebase تمنع كتابة الأجهزة)
const walletCoins = uid => 'wallets/' + uid + '/coins';

function prizeOf(pot) { return Math.floor(pot * (1 - RAKE)); }

function parseServiceAccount(raw) {
  raw = String(raw || '').trim();
  if (!raw) return null;
  if (raw[0] !== '{') raw = Buffer.from(raw, 'base64').toString('utf8');
  return JSON.parse(raw);
}

// opts.admin: يُمرَّر في الاختبارات فقط (نسخة تجريبية من firebase-admin)
function createEconomy(opts) {
  opts = opts || {};
  let admin = opts.admin || null;
  let db = null;
  let enabled = false;

  try {
    if (!admin) {
      const sa = parseServiceAccount(process.env.FIREBASE_SERVICE_ACCOUNT);
      if (sa) {
        admin = require('firebase-admin');
        admin.initializeApp({ credential: admin.credential.cert(sa), databaseURL: DB_URL });
      }
    }
    if (admin) { db = admin.database(); enabled = true; }
  } catch (e) {
    console.error('⚠️ الرسوم غير مفعّلة — تعذّر تشغيل Firebase Admin:', e.message);
    enabled = false;
  }
  console.log(enabled ? '✓ الاقتصاد: الرسوم مفعّلة' : '• الاقتصاد: الرسوم غير مفعّلة (ما فيه FIREBASE_SERVICE_ACCOUNT)');

  async function verify(token) {
    if (!enabled) return null;
    const dec = await admin.auth().verifyIdToken(String(token || ''));
    return dec.uid;
  }

  async function balance(uid) {
    const s = await db.ref(walletCoins(uid)).once('value');
    const v = s.val();
    return typeof v === 'number' ? v : 0;
  }

  // خصم ذرّي. يرجع الرصيد الجديد، أو null لو الرصيد ما يكفي.
  async function charge(uid, amount) {
    let paid = false;
    const res = await db.ref(walletCoins(uid)).transaction(cur => {
      paid = false;
      if (cur === null) return 0;                       // أول تشغيل بدون قيمة محلية: السيرفر يعيد بالقيمة الحقيقية
      if (typeof cur !== 'number' || cur < amount) return; // إلغاء
      paid = true;
      return cur - amount;
    });
    if (!res.committed || !paid) return null;
    return res.snapshot.val();
  }

  // إضافة ذرّية (جائزة أو رد). يرجع الرصيد الجديد.
  async function credit(uid, amount) {
    const res = await db.ref(walletCoins(uid)).transaction(cur => (typeof cur === 'number' ? cur : 0) + amount);
    return res.snapshot.val();
  }

  // سجل الأمانات: لو السيرفر تعطّل/أعاد التشغيل وفيه رسوم محجوزة، نردّها كلها عند الإقلاع.
  async function escrowSet(roomId, uid, amount) {
    await db.ref('escrow/' + roomId + '/' + uid).set(amount);
  }
  async function escrowClear(roomId, uid) {
    await db.ref('escrow/' + roomId + '/' + uid).remove();
  }
  async function recover() {
    if (!enabled) return 0;
    const snap = await db.ref('escrow').once('value');
    const all = snap.val() || {};
    let n = 0;
    for (const roomId of Object.keys(all)) {
      for (const uid of Object.keys(all[roomId] || {})) {
        const amt = all[roomId][uid];
        if (typeof amt === 'number' && amt > 0) {
          await credit(uid, amt);
          await log(uid, { game: 'refund', bet: amt, isWin: false, profit: 0, note: 'server_restart' });
          n++;
        }
      }
      await db.ref('escrow/' + roomId).remove();
    }
    if (n) console.log('↩️ تم رد ' + n + ' رسوم عالقة بعد إعادة التشغيل');
    return n;
  }

  // نفس شكل السجل الموجود في js/games.js حتى تعرضه شاشة البروفايل
  async function log(uid, entry) {
    const row = Object.assign({ timestamp: Date.now() }, entry);
    await db.ref('game_history/' + uid).push(row);
  }

  return { get enabled() { return enabled; }, get db() { return db; }, get admin() { return admin; }, STAKES, RAKE, prizeOf, verify, balance, charge, credit, escrowSet, escrowClear, recover, log };
}

module.exports = createEconomy;
module.exports.STAKES = STAKES;
module.exports.RAKE = RAKE;
module.exports.prizeOf = prizeOf;
