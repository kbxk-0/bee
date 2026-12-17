// ==========================================
// 🐝 BEE PLATFORM - STORE MODULE (store.js)
// ==========================================

// ===== المتجر الجديد: شبكة منتجات + نافذة تفاصيل وشراء =====
// الأسعار والمنتجات نفسها السابقة، تغيّر الشكل فقط. الشراء يمر عبر buyStoreItem/buyVIP كما هو.
const STORE_CATS = ['الكل', 'العضوية', 'الألقاب', 'الإطارات', 'التأثيرات'];
const STORE_ITEMS = [
  { cat: 1, kind: 'vip',    name: 'VIP ذهبي', desc: 'إطار ذهبي وشارة VIP في الدردشة', price: 5000, days: 30, color: '#E2B04C' },
  { cat: 2, kind: 'titles', name: 'الملك',     price: 3000, days: 30, color: '#ff4757' },
  { cat: 2, kind: 'titles', name: 'الأسطورة', price: 2500, days: 30, color: '#2ed573' },
  { cat: 2, kind: 'titles', name: 'المحارب',  price: 2000, days: 30, color: '#00d2d3' },
  { cat: 2, kind: 'titles', name: 'الأمير',    price: 1500, days: 30, color: '#a78bfa' },
  { cat: 2, kind: 'titles', name: 'النجم',     price: 3500, days: 30, color: '#ffd700' },
  { cat: 2, kind: 'titles', name: 'الغيث',     price: 1800, days: 30, color: '#54a0ff' },
  { cat: 3, kind: 'frames', name: 'إطار ناري',  price: 2000, days: 30, grad: 'linear-gradient(135deg,#ff4757,#ff9f43)' },
  { cat: 3, kind: 'frames', name: 'إطار مائي',  price: 2000, days: 30, grad: 'linear-gradient(135deg,#00d2d3,#54a0ff)' },
  { cat: 3, kind: 'frames', name: 'إطار ملكي',  price: 2000, days: 30, grad: 'linear-gradient(135deg,#6c63ff,#a78bfa)' },
  { cat: 3, kind: 'frames', name: 'إطار ذهبي',  price: 3500, days: 30, grad: 'linear-gradient(135deg,#ffd700,#ff9f43)' },
  { cat: 3, kind: 'frames', name: 'إطار نجمي',  price: 2500, days: 30, grad: 'linear-gradient(135deg,#fff,#aaa)' },
  { cat: 4, kind: 'effects', name: 'رسائل متوهجة', desc: 'تتوهج رسائلك في الدردشة', price: 1500, days: 7, icon: 'glow' },
  { cat: 4, kind: 'effects', name: 'تأثير قوس قزح', desc: 'ألوان متعددة لاسمك', price: 2000, days: 7, icon: 'rainbow' },
  { cat: 4, kind: 'effects', name: 'تأثير النار', desc: 'اسمك يتوهج باللون الناري', price: 2500, days: 7, icon: 'fire' }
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
          '<div class="st-pr"><img src="assets/props3d/coin.webp" alt=""><span class="c-num">' + it.price.toLocaleString('en-US') + '</span><small>' + it.days + ' يوم</small></div></button>').join('') +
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
    '<div class="c-kv"><span>السعر</span><span class="c-prize"><img class="c-coin" src="assets/props3d/coin.webp" alt=""><span class="c-num">' + it.price.toLocaleString('en-US') + '</span></span></div>' +
    '<div class="c-kv"><span>رصيدك</span><span class="c-prize"><img class="c-coin" src="assets/props3d/coin.webp" alt=""><span class="c-num">' + coins.toLocaleString('en-US') + '</span></span></div>' +
    '<button class="gs-btn pri" style="width:100%;margin-top:8px"' + (enough ? ' onclick="beeSheet.close();' + act.replace(/"/g, '&quot;') + '"' : ' disabled') + '>' + (enough ? 'اشترِ · ' + it.price.toLocaleString('en-US') : 'رصيدك لا يكفي') + '</button></div>');
}

// ══ الشراء: السعر والمنتج والمدة يحددها السيرفر، والجهاز يرسل اسم المنتج فقط ══
let _storeBusy = false;
function _purchase(kind, name, done) {
  if (typeof auth === 'undefined' || !auth.currentUser) { Toast.show('سجّل دخولك أولاً لإتمام الشراء', 'error'); return; }
  if (_storeBusy) return;
  _storeBusy = true;
  Sounds.play('click');
  Toast.show('جارٍ إتمام الشراء…', 'info');
  BeeWallet.call('buy', { kind, name }).then(r => {
    _storeBusy = false;
    if (!r.ok) { Toast.show(r.code === 'poor' ? 'رصيدك من الكوينز غير كافٍ' : r.error, 'error'); Sounds.play('error'); return; }
    Sounds.play('purchase'); Haptic.success();
    setTimeout(() => Sounds.play('coins'), 350);
    done();
  });
}

function buyStoreItem(category, itemName) {
  _purchase(category, itemName, () => Toast.show('تم شراء [ ' + itemName + ' ] وتفعيله في حسابك', 'gold'));
}

function buyVIP() {
  _purchase('vip', 'VIP ذهبي', () => {
    if (typeof isVIP !== 'undefined') isVIP = true;
    Toast.show('تم تفعيل VIP ذهبي', 'gold');
  });
}
window.renderStore = renderStore;
// بعد رندر المتجر نحرّك البطاقات
