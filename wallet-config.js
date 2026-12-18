// wallet-config.js — أرقام الاقتصاد (مصدر واحد للسيرفر). غيّر الأسعار هنا فقط.
// الواجهة تعرض نسخة من نفس الأسعار (js/store.js, js/friends.js) وفيه اختبار يقارن بينهما.
const T = 'titles';
const item = (kind, name, price, days, meta) => [kind + ':' + name, { kind, name, price, days, meta }];

module.exports = {
  WELCOME: 1000,                                   // رصيد ترحيبي لمرة واحدة
  DAILY: [100, 150, 200, 250, 300, 400, 500],      // مكافأة الدخول اليومي (7 أيام وتتكرر)
  DAILY_TZ_HOURS: 3,                               // اليوم يتبدّل منتصف الليل بتوقيت الخليج
  LEGACY_MULT: 10,                                 // أرصدة النظام القديم تُضرب بهذا الرقم عند النقل للمحفظة
  TRANSFER: { max: 10000, tax: 0.05, dailyCap: 30000 },
  GIFTS: {
    gift_honey: { emoji: '🍯', name: 'عسل ملكي',   cost: 200 },
    gift_bee:   { emoji: '🐝', name: 'نحلة ذهبية', cost: 500 },
    gift_crown: { emoji: '👑', name: 'تاج النخبة', cost: 2000 }
  },
  STORE: Object.fromEntries([
    item('vip', 'VIP ذهبي', 5000, 30, '#E2B04C'),
    item(T, 'الملك', 3000, 30, '#ff4757'),
    item(T, 'الأسطورة', 2500, 30, '#2ed573'),
    item(T, 'المحارب', 2000, 30, '#00d2d3'),
    item(T, 'الأمير', 1500, 30, '#a78bfa'),
    item(T, 'النجم', 3500, 30, '#ffd700'),
    item(T, 'الغيث', 1800, 30, '#54a0ff')
  ]),
  RENAME: { base: 5000, maxDoublings: 5, cooldownDays: 7, min: 3, max: 15 },
  AMPLIFY: { cost: 2000, maxLen: 200 },
  REFERRAL: { inviter: 1000, invited: 500, maxAgeDays: 7, maxInvites: 50 },
  ADMIN_GRANT_MAX: 1000000
};
