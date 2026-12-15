// ==========================================
// 🐝 BEE PLATFORM - STORE MODULE (store.js)
// ==========================================

// ===== المتجر الجديد: شبكة منتجات + نافذة تفاصيل وشراء =====
// الأسعار والمنتجات نفسها السابقة، تغيّر الشكل فقط. الشراء يمر عبر buyStoreItem/buyVIP كما هو.
const STORE_CATS = ['الكل', 'العضوية', 'الألقاب', 'الإطارات', 'التأثيرات'];
const STORE_ITEMS = [
  { cat: 1, kind: 'vip',    name: 'VIP ذهبي', desc: 'إطار ذهبي وشارة VIP في الدردشة', price: 50, days: 30, color: '#E2B04C' },
  { cat: 2, kind: 'titles', name: 'الملك',     price: 30, days: 30, color: '#ff4757' },
  { cat: 2, kind: 'titles', name: 'الأسطورة', price: 25, days: 30, color: '#2ed573' },
  { cat: 2, kind: 'titles', name: 'المحارب',  price: 20, days: 30, color: '#00d2d3' },
  { cat: 2, kind: 'titles', name: 'الأمير',    price: 15, days: 30, color: '#a78bfa' },
  { cat: 2, kind: 'titles', name: 'النجم',     price: 35, days: 30, color: '#ffd700' },
  { cat: 2, kind: 'titles', name: 'الغيث',     price: 18, days: 30, color: '#54a0ff' },
  { cat: 3, kind: 'frames', name: 'إطار ناري',  price: 20, days: 30, grad: 'linear-gradient(135deg,#ff4757,#ff9f43)' },
  { cat: 3, kind: 'frames', name: 'إطار مائي',  price: 20, days: 30, grad: 'linear-gradient(135deg,#00d2d3,#54a0ff)' },
  { cat: 3, kind: 'frames', name: 'إطار ملكي',  price: 20, days: 30, grad: 'linear-gradient(135deg,#6c63ff,#a78bfa)' },
  { cat: 3, kind: 'frames', name: 'إطار ذهبي',  price: 35, days: 30, grad: 'linear-gradient(135deg,#ffd700,#ff9f43)' },
  { cat: 3, kind: 'frames', name: 'إطار نجمي',  price: 25, days: 30, grad: 'linear-gradient(135deg,#fff,#aaa)' },
  { cat: 4, kind: 'effects', name: 'رسائل متوهجة', desc: 'تتوهج رسائلك في الدردشة', price: 15, days: 7, icon: 'glow' },
  { cat: 4, kind: 'effects', name: 'تأثير قوس قزح', desc: 'ألوان متعددة لاسمك', price: 20, days: 7, icon: 'rainbow' },
  { cat: 4, kind: 'effects', name: 'تأثير النار', desc: 'اسمك يتوهج باللون الناري', price: 25, days: 7, icon: 'fire' }
];
const ST_ICON = {
  vip:     '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M3 8l4.5 4L12 5l4.5 7L21 8l-2 11H5L3 8z"/></svg>',
  glow:    '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2l2.2 6.3L21 10l-6.8 1.7L12 18l-2.2-6.3L3 10l6.8-1.7L12 2zM19 16l.9 2.1L22 19l-2.1.9L19 22l-.9-2.1L16 19l2.1-.9L19 16z"/></svg>',
  rainbow: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M3 19a9 9 0 0118 0M7 19a5 5 0 0110 0"/></svg>',
  fire:    '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2c1 3.5 5 5.5 5 10.5A5 5 0 017 12.5c0-2 1-3.2 2-4.2.2 1.6 1 2.3 1.8 2.5C10.5 8 10.8 4.5 12 2z"/></svg>'
};
let _storeCat = 0;
const _sEsc = s => String(s).replace(/'/g, "\\'");

function storePreview(it, big) {
  const initial = (typeof currentUsername !== 'undefined' && currentUsername ? currentUsername.charAt(0).toUpperCase() : 'N');
  if (it.kind === 'vip')     return '<div class="st-vip' + (big ? ' big' : '') + '">' + ST_ICON.vip + '</div>';
  if (it.kind === 'titles')  return '<span class="st-title" style="color:' + it.color + ';border-color:' + it.color + '66">[ ' + it.name + ' ]</span>';
  if (it.kind === 'frames')  return '<span class="st-frame' + (big ? ' big' : '') + '" style="background:' + it.grad + '"><b>' + initial + '</b></span>';
  return '<span class="st-fx' + (big ? ' big' : '') + '">' + (ST_ICON[it.icon] || '') + '</span>';
}

function renderStore() {
  const sec = document.getElementById('store');
  if (!sec) return;
  const coins = typeof currentCoins !== 'undefined' ? currentCoins : 0;
  const list = STORE_ITEMS.map((it, k) => ({ ...it, k })).filter(it => _storeCat === 0 || it.cat === _storeCat);
  sec.innerHTML =
    '<div class="g-wrap">' +
      '<div class="g-head"><span class="g-h1">المتجر</span>' +
        '<span class="st-bal"><img src="assets/props3d/coin.webp" alt=""><span>' + coins.toLocaleString('en-US') + '</span></span></div>' +
      '<div class="g-chips" style="margin-top:0">' + STORE_CATS.map((t, i) => '<button class="g-chip' + (i === _storeCat ? ' on' : '') + '" onclick="filterStore(' + i + ')">' + t + '</button>').join('') + '</div>' +
      '<div class="g-scroll"><div class="st-grid">' + list.map(it =>
        '<button class="st-card' + (it.kind === 'vip' ? ' wide' : '') + '" onclick="storeOpen(' + it.k + ')">' +
          '<div class="st-pv">' + storePreview(it) + '</div>' +
          '<div class="st-nm">' + it.name + '</div>' +
          '<div class="st-pr"><img src="assets/props3d/coin.webp" alt=""><span class="c-num">' + it.price + '</span><small>' + it.days + ' يوم</small></div></button>').join('') +
      '</div><button class="st-bag" onclick="showSection(\'inventory\')">حقيبتي</button></div>' +
    '</div>';
}

function filterStore(i) { _storeCat = i; renderStore(); }

function storeOpen(k) {
  const it = STORE_ITEMS[k]; if (!it) return;
  const coins = typeof currentCoins !== 'undefined' ? currentCoins : 0;
  const enough = coins >= it.price;
  const act = it.kind === 'vip' ? 'buyVIP()' :
    "buyStoreItem('" + it.kind + "','" + _sEsc(it.name) + "'," + it.price + ",'" + _sEsc(it.kind === 'titles' ? it.color : it.kind === 'frames' ? it.grad : it.icon) + "')";
  const what = it.kind === 'titles' ? 'يظهر بجانب اسمك في الدردشة' : it.kind === 'frames' ? 'إطار يحيط بصورة حسابك' : (it.desc || '');
  beeSheet.open(it.name,
    '<div class="gs"><div class="st-big">' + storePreview(it, true) + '</div>' +
    '<div class="gs-desc">' + what + '</div>' +
    '<div class="c-kv"><span>المدة</span><span><span class="c-num">' + it.days + '</span> يوم</span></div>' +
    '<div class="c-kv"><span>السعر</span><span class="c-prize"><img class="c-coin" src="assets/props3d/coin.webp" alt=""><span class="c-num">' + it.price + '</span></span></div>' +
    '<div class="c-kv"><span>رصيدك</span><span class="c-prize"><img class="c-coin" src="assets/props3d/coin.webp" alt=""><span class="c-num">' + coins.toLocaleString('en-US') + '</span></span></div>' +
    '<button class="gs-btn pri" style="width:100%;margin-top:8px"' + (enough ? ' onclick="beeSheet.close();' + act.replace(/"/g, '&quot;') + '"' : ' disabled') + '>' + (enough ? 'اشترِ · ' + it.price : 'رصيدك لا يكفي') + '</button></div>');
}

// ══ دالات عمليات الشراء والربط بالفايربيس ══
// ملاحظة: وحّدت شكل بيانات inventory هنا ليطابق الشكل اللي تتوقعه صفحة الحقيبة
// (inventory.js) — كانت قبل تُخزَّن بشكل مختلف تماماً فما تظهر صحيح بالحقيبة.
// يخصم السعر من الرصيد بمعاملة ذرّية على حقل الرصيد فقط، ثم يعيد النتيجة: ok | poor | error
function _spendCoins(uid, price, cb) {
  let paid = false;
  db.ref('users/' + uid + '/coins').transaction(c => {
    paid = false;
    // أول تشغيل قد يأتي بدون نسخة محلية (null) — نرجّع تخمين، فيعيد Firebase التشغيل بالقيمة الحقيقية
    if (typeof c !== 'number') return 0;
    if (c < price) return;           // رصيد غير كافٍ: إلغاء
    paid = true;
    return c - price;
  }, (err, committed) => {
    if (err) return cb('error', err);
    cb(committed && paid ? 'ok' : 'poor');
  }, false);
}

function _refundCoins(uid, price) {
  db.ref('users/' + uid + '/coins').transaction(c => (typeof c === 'number' ? c : 0) + price);
}

function _purchaseError(err) {
  console.error('purchase failed', err);
  const code = err && (err.code || err.message) || '';
  if (/permission/i.test(code)) return 'فشل الشراء: القواعد رفضت العملية. أبلغ المطوّر';
  if (/network|disconnect|unavailable/i.test(code)) return 'فشل الشراء: تحقق من الاتصال بالإنترنت';
  return 'فشل الشراء' + (code ? ' (' + code + ')' : '') + '. حاول مرة أخرى';
}

function buyStoreItem(category, itemName, price, meta) {
  if (typeof auth === 'undefined' || !auth.currentUser) {
    Toast.show('سجّل دخولك أولاً لإتمام الشراء', 'error');
    return;
  }
  if (typeof currentCoins !== 'undefined' && currentCoins < price) {
    Toast.show('رصيدك من الكوينز غير كافٍ', 'error');
    return;
  }

  const uid = auth.currentUser.uid;
  Sounds.play('click');

  const durations = { titles: 30, frames: 30, effects: 7 };
  const days      = durations[category] || 30;
  const key       = category === 'titles'  ? itemName
                   : category === 'frames'  ? 'frame_'  + itemName
                   :                           'effect_' + itemName;
  const itemType  = category === 'titles' ? 'title' : category === 'frames' ? 'frame' : 'effect';
  const now       = Date.now();
  const expires   = now + days * 24 * 60 * 60 * 1000;

  const entry = { type: itemType, name: itemName, acquired: now, expires };
  if (category === 'frames')  entry.gradient = meta;
  if (category === 'effects') entry.icon     = meta;

  const grant = {};
  grant['users/' + uid + '/inventory/' + key] = entry;
  if (category === 'titles') {
    grant['users/' + uid + '/title']      = itemName;
    grant['users/' + uid + '/titleColor'] = meta;
  }

  _spendCoins(uid, price, (res, err) => {
    if (res === 'poor')  { Toast.show('رصيدك من الكوينز غير كافٍ', 'error'); return; }
    if (res === 'error') { Toast.show(_purchaseError(err), 'error'); return; }

    db.ref().update(grant, gErr => {
      if (gErr) {
        _refundCoins(uid, price); // ما انمنح المنتج: نرجّع الكوينز
        Toast.show(_purchaseError(gErr), 'error');
        return;
      }
      Toast.show('تم شراء [ ' + itemName + ' ] وتفعيله في حسابك', 'gold');
      Sounds.play('purchase'); Haptic.success();
      setTimeout(() => Sounds.play('coins'), 350);

      // سجل المشتريات — منفصل عن الحقيبة، يبقى محفوظ بالتاريخ حتى بعد انتهاء صلاحية المنتج
      db.ref('purchase_history/' + uid).push({
        item: itemName, category, price,
        timestamp: firebase.database.ServerValue.TIMESTAMP
      });

      if (typeof renderStore === 'function') renderStore();
    });
  });
}

// دالة شراء الـ VIP الخاصة
function buyVIP() {
  const user = auth.currentUser; if (!user) return;
  const price = 50, uid = user.uid;
  if (typeof currentCoins !== 'undefined' && currentCoins < price) { Toast.show('رصيدك غير كافٍ، تحتاج ' + price, 'error'); return; }

  const exp = Date.now() + 30 * 24 * 60 * 60 * 1000;
  const grant = {};
  grant['users/' + uid + '/isVIP'] = true;
  grant['users/' + uid + '/vipExpiry'] = exp;
  grant['users/' + uid + '/inventory/VIP_Gold'] = { type: 'membership', acquired: Date.now(), expires: exp };

  _spendCoins(uid, price, (res, err) => {
    if (res === 'poor')  { Toast.show('رصيدك غير كافٍ، تحتاج ' + price, 'error'); return; }
    if (res === 'error') { Toast.show(_purchaseError(err), 'error'); return; }
    db.ref().update(grant, gErr => {
      if (gErr) { _refundCoins(uid, price); Toast.show(_purchaseError(gErr), 'error'); return; }
      if (typeof activateVIP === 'function') activateVIP(uid);
      else if (typeof showToast === 'function') showToast('تم تفعيل VIP');
      Sounds.play('purchase'); Haptic.success();
      db.ref('purchase_history/' + uid).push({
        item: 'VIP ذهبي', category: 'memberships', price,
        timestamp: firebase.database.ServerValue.TIMESTAMP
      });
      if (typeof renderStore === 'function') renderStore();
    });
  });
}
window.renderStore = renderStore;
// بعد رندر المتجر نحرّك البطاقات
