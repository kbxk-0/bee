// wallet-api.js — كل عمليات الكوينز (غير الألعاب) تمر من هنا فقط.
// الجهاز يرسل الطلب + توكن الحساب، والسيرفر هو اللي يقرر ويكتب في «wallets/».
// المسار: POST /wallet  { op, ...args }   الرد: { ok:true, ... } أو { ok:false, error }
const CFG = require('./wallet-config');

const ORIGINS = [
  'https://kbxk-0.github.io', 'https://localhost', 'http://localhost', 'capacitor://localhost',
  'http://127.0.0.1:8765'            // اختبار محلي
];
const MAX_BODY = 8 * 1024;

class Fail extends Error { constructor(msg, code) { super(msg); this.userMsg = msg; this.code = code || 'bad'; } }

// نفس خوارزمية js/referral.js (يُتحقق من تطابقهما في الاختبار)
function referralCode(uid) {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = 'BEE';
  for (let i = 0; i < 4; i++) {
    const hash = uid.charCodeAt(i * 2 % uid.length) + uid.charCodeAt((i * 3 + 1) % uid.length);
    code += chars[hash % chars.length];
  }
  return code;
}

function createWalletApi(econ, opts) {
  opts = opts || {};
  const now = opts.now || (() => Date.now());
  const db = () => econ.db;
  const locks = new Map();                     // طلبات كل حساب بالترتيب (يمنع التكرار المتزامن)
  const hits = new Map();                      // حد الطلبات
  const inited = new Set();

  const val = async path => { const s = await db().ref(path).once('value'); return s.val(); };
  const today = () => new Date(now() + CFG.DAILY_TZ_HOURS * 3600e3).toISOString().slice(0, 10);
  const int = (v, min, max, what) => {
    const n = Number(v);
    if (!Number.isInteger(n) || n < min || n > max) throw new Fail(what || 'قيمة غير صحيحة');
    return n;
  };
  const str = (v, min, max, what) => {
    v = String(v == null ? '' : v).trim();
    if (v.length < min || v.length > max) throw new Fail(what || 'نص غير صحيح');
    return v;
  };

  async function userName(uid) { const n = await val('users/' + uid + '/username'); return n || 'لاعب'; }
  async function isAdmin(uid) { return (await val('users/' + uid + '/isAdmin')) === true; }
  async function findByName(name) {
    const s = await db().ref('users').orderByChild('username').equalTo(name).once('value');
    const v = s.val(); if (!v) return null;
    return Object.keys(v)[0];
  }
  async function pay(uid, price) {
    const left = await econ.charge(uid, price);
    if (left === null) throw new Fail('رصيدك لا يكفي', 'poor');
    return left;
  }
  // خصم ثم تنفيذ، ولو فشل التنفيذ نرجّع المبلغ
  // يرجع الرصيد بعد الدفع
  async function spend(uid, price, work) {
    const left = await pay(uid, price);
    try { await work(); }
    catch (e) { await econ.credit(uid, price).catch(() => {}); throw e; }
    return left;
  }
  const history = (uid, item, category, price) =>
    db().ref('purchase_history/' + uid).push({ item, category, price, timestamp: now() });
  const notice = (toUid, obj) =>
    db().ref('transfers/' + toUid).push(Object.assign({ timestamp: now() }, obj));

  // ────────────── العمليات ──────────────
  const ops = {
    // أول دخول: رصيد ترحيبي لمرة واحدة + فهرس كود الإحالة
    async init(uid) {
      await absorbLegacy(uid);                                           // رصيد النظام القديم (إن وُجد) يدخل المحفظة قبل أي شيء
      let granted = false;
      await db().ref('wallets/' + uid).transaction(w => {
        granted = false;
        w = w || {};
        if (w.welcomed) return w;
        granted = true;
        return Object.assign({}, w, { coins: (typeof w.coins === 'number' ? w.coins : 0) + CFG.WELCOME, welcomed: true });
      });
      await db().ref('referral_codes/' + referralCode(uid)).set(uid);
      return { coins: await econ.balance(uid), welcome: granted ? CFG.WELCOME : 0 };
    },

    async daily(uid) {
      const day = today();
      const yesterday = new Date(now() + CFG.DAILY_TZ_HOURS * 3600e3 - 86400e3).toISOString().slice(0, 10);
      let reward = 0, streak = 0;
      await db().ref('wallets/' + uid + '/daily').transaction(d => {
        reward = 0;
        if (d && d.date === day) return;                    // استلمها اليوم
        streak = d && d.date === yesterday ? (d.streak || 0) + 1 : 1;
        reward = CFG.DAILY[(streak - 1) % CFG.DAILY.length];
        return { date: day, streak };
      });
      if (!reward) return { reward: 0, coins: await econ.balance(uid) };
      const coins = await econ.credit(uid, reward);
      return { reward, streak, coins };
    },

    async transfer(uid, b) {
      const amount = int(b.amount, 1, CFG.TRANSFER.max, 'الحد الأقصى للتحويل ' + CFG.TRANSFER.max);
      let to = b.toUid ? String(b.toUid) : null;
      if (!to) to = await findByName(str(b.toUsername, 1, 40, 'اكتب اسم المستلم'));
      if (!to) throw new Fail('المستخدم المستلم غير موجود');
      if (to === uid) throw new Fail('لا يمكنك التحويل لنفسك');
      if (!(await val('users/' + to + '/username'))) throw new Fail('المستخدم المستلم غير موجود');
      // سقف يومي لكل مرسل (يحدّ من تمرير الكوينز بين حسابات)
      let ok = true;
      await db().ref('wallets/' + uid + '/xfer').transaction(x => {
        ok = true; x = x && x.date === today() ? x : { date: today(), sum: 0 };
        if (x.sum + amount > CFG.TRANSFER.dailyCap) { ok = false; return; }
        return { date: x.date, sum: x.sum + amount };
      });
      if (!ok) throw new Fail('وصلت الحد اليومي للتحويل ' + CFG.TRANSFER.dailyCap);
      const tax = Math.floor(amount * CFG.TRANSFER.tax), net = amount - tax;
      const from = await userName(uid);
      const left = await spend(uid, amount, async () => {
        await econ.credit(to, net);
        await notice(to, { amount: net, from, fromUid: uid, type: 'transfer' });
      });
      await db().ref('transfer_log').push({ from: uid, to, amount, tax, timestamp: now() });
      return { coins: left, net, tax };
    },

    async gift(uid, b) {
      const gift = CFG.GIFTS[String(b.giftId)];
      if (!gift) throw new Fail('هدية غير معروفة');
      const to = String(b.toUid || '');
      if (!to || to === uid) throw new Fail('مستلم غير صحيح');
      if (!(await val('users/' + to + '/username'))) throw new Fail('المستخدم غير موجود');
      if ((await val('users/' + to + '/privacy/allowGifts')) === false) throw new Fail('هذا اللاعب لا يستقبل هدايا حاليًا');
      const from = await userName(uid);
      const left = await spend(uid, gift.cost, async () => {
        await notice(to, { amount: 0, from, fromUid: uid, type: 'gift', giftEmoji: gift.emoji, giftName: gift.name });
        await db().ref('gift_history/' + to).push({ from, giftEmoji: gift.emoji, giftName: gift.name, timestamp: now() });
      });
      return { coins: left, giftName: gift.name, giftEmoji: gift.emoji };
    },

    // شراء من المتجر: السعر والمدة والخصائص من السيرفر فقط
    async buy(uid, b) {
      const it = CFG.STORE[String(b.kind) + ':' + String(b.name)];
      if (!it) throw new Fail('منتج غير موجود');
      const t = now(), expires = t + it.days * 86400e3;
      const grant = {};
      if (it.kind === 'vip') {
        grant['users/' + uid + '/isVIP'] = true;
        grant['users/' + uid + '/vipExpiry'] = expires;
        grant['users/' + uid + '/inventory/VIP_Gold'] = { type: 'membership', acquired: t, expires };
      } else if (it.kind === 'titles') {
        grant['users/' + uid + '/inventory/' + it.name] = { type: 'title', name: it.name, acquired: t, expires };
        grant['users/' + uid + '/title'] = it.name;
        grant['users/' + uid + '/titleColor'] = it.meta;
      } else if (it.kind === 'frames') {
        grant['users/' + uid + '/inventory/frame_' + it.name] = { type: 'frame', name: it.name, acquired: t, expires, gradient: it.meta };
      } else {
        grant['users/' + uid + '/inventory/effect_' + it.name] = { type: 'effect', name: it.name, acquired: t, expires, icon: it.meta };
      }
      const left = await spend(uid, it.price, async () => { await db().ref().update(grant); });
      await history(uid, it.name, it.kind === 'vip' ? 'memberships' : it.kind, it.price);
      return { coins: left, expires };
    },

    async renew(uid, b) {
      const key = str(b.key, 1, 80);
      const inv = await val('users/' + uid + '/inventory/' + key);
      if (!inv) throw new Fail('المنتج غير موجود في حقيبتك');
      const kind = { title: 'titles', frame: 'frames', effect: 'effects', membership: 'vip' }[inv.type];
      const it = CFG.STORE[kind + ':' + (kind === 'vip' ? 'VIP ذهبي' : inv.name)];
      if (!it) throw new Fail('هذا المنتج لم يعد متاحًا للتجديد');
      const t = now(), base = inv.expires && inv.expires > t ? inv.expires : t;
      const expires = base + it.days * 86400e3;
      const left = await spend(uid, it.price, async () => {
        const up = { ['users/' + uid + '/inventory/' + key + '/expires']: expires };
        if (kind === 'vip') { up['users/' + uid + '/isVIP'] = true; up['users/' + uid + '/vipExpiry'] = expires; }
        await db().ref().update(up);
      });
      await history(uid, it.name + ' (تجديد)', it.kind === 'vip' ? 'memberships' : it.kind, it.price);
      return { coins: left, expires, days: it.days };
    },

    async rename(uid, b) {
      const R = CFG.RENAME;
      const name = str(b.newName, R.min, R.max, 'الاسم بين ' + R.min + ' و' + R.max + ' حرفًا');
      const cur = await userName(uid);
      if (name === cur) throw new Fail('هذا هو اسمك الحالي');
      const st = (await val('wallets/' + uid + '/rename')) || { count: 0, last: 0 };
      const days = (now() - (st.last || 0)) / 86400e3;
      if (days < R.cooldownDays) throw new Fail('تقدر تغيّر اسمك بعد ' + Math.ceil(R.cooldownDays - days) + ' يوم');
      const owner = await findByName(name);
      if (owner && owner !== uid) throw new Fail('الاسم مستخدم، اختر اسمًا ثانيًا');
      const price = R.base * Math.pow(2, Math.min(st.count || 0, R.maxDoublings));
      const left = await spend(uid, price, async () => {
        await db().ref().update({
          ['users/' + uid + '/username']: name,
          ['wallets/' + uid + '/rename']: { count: (st.count || 0) + 1, last: now() }
        });
      });
      await history(uid, 'تغيير الاسم', 'profile', price);
      return { coins: left, price, username: name };
    },

    // المكبّر: السيرفر هو اللي ينشر الرسالة بعد الدفع
    async amplify(uid, b) {
      const text = str(b.text, 1, CFG.AMPLIFY.maxLen, 'اكتب رسالة');
      const u = (await val('users/' + uid)) || {};
      if (u.isMuted === true || u.isBanned === true) throw new Fail('لا يمكنك الإرسال الآن');
      const left = await spend(uid, CFG.AMPLIFY.cost, async () => {
        await db().ref('global_chat').push({
          uid, sender: u.username || 'لاعب', text, type: 'marquee', isAdmin: false, timestamp: now()
        });
      });
      return { coins: left };
    },

    async referral(uid, b) {
      const code = str(b.code, 3, 12, 'الكود غير صحيح').toUpperCase();
      const R = CFG.REFERRAL;
      const owner = await val('referral_codes/' + code);
      if (!owner) throw new Fail('الكود غير صحيح أو منتهي');
      if (owner === uid) throw new Fail('لا يمكنك استخدام كودك الخاص');
      // الحساب لازم يكون جديدًا (يحدّ من تدوير الحسابات)
      const rec = await econ.admin.auth().getUser(uid);
      const age = (now() - new Date(rec.metadata.creationTime).getTime()) / 86400e3;
      if (age > R.maxAgeDays) throw new Fail('كود الدعوة يُستخدم خلال ' + R.maxAgeDays + ' أيام من إنشاء الحساب');
      const inv = (await val('referrals/' + owner + '/invited')) || [];
      if ((Array.isArray(inv) ? inv : Object.values(inv)).length >= R.maxInvites) throw new Fail('وصل صاحب الكود الحد الأقصى للدعوات');
      let first = false;
      await db().ref('wallets/' + uid + '/refUsed').transaction(x => { first = !x; return x || owner; });
      if (!first) throw new Fail('استخدمت كود دعوة من قبل');
      const name = await userName(uid);
      const coins = await econ.credit(uid, R.invited);
      await econ.credit(owner, R.inviter);
      await notice(owner, { amount: R.inviter, from: 'مكافأة دعوة', fromUid: uid, type: 'referral' });
      await db().ref('referrals/' + uid).update({ usedCode: code, usedFrom: owner });
      await db().ref('referrals/' + owner + '/totalEarned').transaction(n => (n || 0) + R.inviter);
      await db().ref('referrals/' + owner + '/invited').transaction(l => { l = Array.isArray(l) ? l : []; l.push({ username: name, uid, time: now() }); return l; });
      return { coins, bonus: R.invited };
    },

    async tourn_join(uid, b) {
      const id = str(b.tournId, 1, 60);
      const t = await val('tournaments/' + id);
      if (!t) throw new Fail('البطولة غير موجودة');
      if (t.status !== 'upcoming') throw new Fail('التسجيل مغلق');
      const players = t.players || {};
      if (players[uid]) throw new Fail('أنت مسجّل بالفعل');
      if (Object.keys(players).length >= (t.maxPlayers || 8)) throw new Fail('البطولة مكتملة');
      const fee = Math.max(0, parseInt(t.entryFee) || 0);
      const username = await userName(uid);
      const reg = () => db().ref('tournaments/' + id + '/players/' + uid).set({ username, uid, registeredAt: now() });
      let left;
      if (fee > 0) left = await spend(uid, fee, reg); else { await reg(); left = await econ.balance(uid); }
      return { coins: left, fee, full: Object.keys(players).length + 1 >= (t.maxPlayers || 8) };
    },

    // صرف جوائز بطولة: للأدمن فقط ومرة واحدة
    async tourn_payout(uid, b) {
      if (!(await isAdmin(uid))) throw new Fail('للإدارة فقط', 'forbidden');
      const id = str(b.tournId, 1, 60);
      const t = await val('tournaments/' + id);
      if (!t || t.status !== 'finished' || !t.championUid) throw new Fail('البطولة لم تنتهِ بعد');
      let first = false;
      await db().ref('tournaments/' + id + '/prizePaid').transaction(x => { first = !x; return x || true; });
      if (!first) throw new Fail('الجوائز صُرفت مسبقًا');
      const p1 = t.prize || 0;
      await econ.credit(t.championUid, p1);
      await notice(t.championUid, { amount: p1, from: 'جائزة بطولة', fromUid: uid, type: 'prize' });
      const out = [{ uid: t.championUid, prize: p1 }];
      if (t.runnerUpUid) {
        const p2 = Math.floor(p1 * 0.5);
        await econ.credit(t.runnerUpUid, p2);
        await notice(t.runnerUpUid, { amount: p2, from: 'جائزة بطولة', fromUid: uid, type: 'prize' });
        out.push({ uid: t.runnerUpUid, prize: p2 });
      }
      return { paid: out };
    },

    async admin_grant(uid, b) {
      if (!(await isAdmin(uid))) throw new Fail('للإدارة فقط', 'forbidden');
      const amount = int(b.amount, 1, CFG.ADMIN_GRANT_MAX, 'كمية غير صحيحة');
      let to = b.toUid ? String(b.toUid) : null;
      if (!to && b.toUsername) to = await findByName(String(b.toUsername).trim());
      if (!to) to = uid;
      if (!(await val('users/' + to + '/username'))) throw new Fail('المستخدم غير موجود');
      const coins = await econ.credit(to, amount);
      await db().ref('admin_log').push({ by: uid, to, amount, timestamp: now() });
      return { coins: to === uid ? coins : undefined, to };
    }
  };

  async function run(uid, op, body) {
    if (!ops[op]) throw new Fail('عملية غير معروفة');
    // لازم يكون للحساب محفظة قبل أي عملية
    if (op === 'init') { inited.add(uid); return ops.init(uid); }
    if (!inited.has(uid)) { await ops.init(uid); inited.add(uid); }
    return ops[op](uid, body);
  }

  function queue(uid, fn) {
    const prev = locks.get(uid) || Promise.resolve();
    const next = prev.then(fn);
    const tail = next.catch(() => {});
    locks.set(uid, tail);
    tail.then(() => { if (locks.get(uid) === tail) locks.delete(uid); });
    return next;
  }

  function cors(req, res) {
    const o = req.headers.origin;
    if (o && ORIGINS.includes(o)) {
      res.setHeader('Access-Control-Allow-Origin', o);
      res.setHeader('Vary', 'Origin');
    }
    res.setHeader('Access-Control-Allow-Headers', 'Authorization, Content-Type');
    res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
    res.setHeader('Access-Control-Max-Age', '86400');
  }
  const send = (res, code, obj) => { res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8' }); res.end(JSON.stringify(obj)); };

  // يرجع true لو الطلب لنا
  function handle(req, res) {
    if (!req.url || req.url.split('?')[0] !== '/wallet') return false;
    cors(req, res);
    if (req.method === 'OPTIONS') { res.writeHead(204); res.end(); return true; }
    if (req.method !== 'POST') { send(res, 405, { ok: false, error: 'method' }); return true; }
    if (!econ.enabled) { send(res, 503, { ok: false, error: 'المحفظة غير مفعّلة حاليًا', code: 'disabled' }); return true; }
    let size = 0, chunks = [];
    req.on('data', c => { size += c.length; if (size > MAX_BODY) { req.destroy(); } else chunks.push(c); });
    req.on('end', async () => {
      try {
        let body; try { body = JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}'); } catch (e) { throw new Fail('طلب غير صحيح'); }
        const m = /^Bearer (.+)$/.exec(req.headers.authorization || '');
        if (!m) throw new Fail('سجّل دخولك أولًا', 'auth');
        let uid; try { uid = await econ.verify(m[1]); } catch (e) { throw new Fail('تعذّر التحقق من حسابك، سجّل دخولك من جديد', 'auth'); }
        const t = now(), h = (hits.get(uid) || []).filter(x => t - x < 60000);
        if (h.length >= 40) throw new Fail('طلبات كثيرة، انتظر قليلًا', 'rate');
        h.push(t); hits.set(uid, h);
        const out = await queue(uid, () => run(uid, String(body.op || ''), body));
        send(res, 200, Object.assign({ ok: true }, out));
      } catch (e) {
        if (e instanceof Fail) send(res, e.code === 'auth' ? 401 : 200, { ok: false, error: e.userMsg, code: e.code });
        else { console.error('wallet', e); send(res, 500, { ok: false, error: 'خطأ في السيرفر، حاول مرة أخرى', code: 'server' }); }
      }
    });
    return true;
  }

  // يضيف رصيد النظام القديم (users/<uid>/coins) إلى المحفظة مرة واحدة فقط، ثم يحذف الحقل القديم.
  // مهم: الحقل القديم لا يُحذف أبدًا قبل ما يُحسب في المحفظة (حتى لو المحفظة موجودة مسبقًا).
  async function absorbLegacy(uid) {
    const legacy = await val('users/' + uid + '/coins');
    if (typeof legacy !== 'number') return false;
    let moved = false;
    const result = await db().ref('wallets/' + uid).transaction(w => {
      moved = false;
      w = w || {};
      if (w.migrated) return w;                                          // سبق وحُسب
      moved = true;
      return Object.assign({}, w, {
        coins: (typeof w.coins === 'number' ? w.coins : 0) + legacy * CFG.LEGACY_MULT,
        welcomed: true, migrated: true
      });
    });
    if (!result.committed) throw new Error('migration not committed for ' + uid);   // لا نحذف القديم لو ما انحفظ
    await db().ref('users/' + uid + '/coins').remove();
    return moved;
  }

  // نقل أرصدة النظام القديم إلى المحافظ — آمن للتكرار
  async function migrate() {
    const snap = await db().ref('users').once('value');
    const users = snap.val() || {};
    let n = 0;
    for (const uid of Object.keys(users)) {
      await db().ref('referral_codes/' + referralCode(uid)).set(uid);
      if (typeof (users[uid] || {}).coins !== 'number') continue;        // حساب جديد: يأخذ الرصيد الترحيبي عند أول دخول
      try { if (await absorbLegacy(uid)) n++; } catch (e) { console.error('migrate', uid, e.message); }
    }
    if (n) console.log('💼 نُقلت ' + n + ' محفظة من النظام القديم');
    return n;
  }

  return { handle, migrate, run, referralCode, ops };
}

module.exports = createWalletApi;
module.exports.referralCode = referralCode;
