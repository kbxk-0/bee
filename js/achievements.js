// ============================================================
//  js/achievements.js — bee platform
//  نظام الإنجازات — شارات تُفتح تلقائياً، بنظام درجات جواكر:
//  كل فئة فيها 4 درجات (برونزي ← فضي ← ذهبي ← ياقوتي)
//
//  مهم: كل الـIDs القديمة محفوظة بدون أي تغيير — أي إنجاز كان
//  مفتوح لأي لاعب يبقى مفتوح، ما يتأثر بإعادة التنظيم هذي.
// ============================================================

const TIER_STYLES = [
  { name: 'برونزي', color: '#cd7f32', glow: 'rgba(205,127,50,0.5)'  },
  { name: 'فضي',    color: '#c0c0c0', glow: 'rgba(192,192,192,0.5)' },
  { name: 'ذهبي',   color: '#ffd700', glow: 'rgba(255,215,0,0.5)'   },
  { name: 'ياقوتي', color: '#e0115f', glow: 'rgba(224,17,95,0.6)'   },
];

const ACHIEVEMENT_CATEGORIES = [
  {
    cat: 'level', name: 'المستوى', baseIcon: '⭐',
    tiers: [
      { id: 'lvl5',  name: 'ناشئ',   desc: 'بلغ المستوى 5',  check: u => (u.level||1) >= 5  },
      { id: 'lvl10', name: 'محترف',  desc: 'بلغ المستوى 10', check: u => (u.level||1) >= 10 },
      { id: 'lvl25', name: 'خبير',   desc: 'بلغ المستوى 25', check: u => (u.level||1) >= 25 },
      { id: 'lvl50', name: 'أسطوري', desc: 'بلغ المستوى 50', check: u => (u.level||1) >= 50 },
    ]
  },
  {
    cat: 'coins', name: 'الكوينز', baseIcon: '🪙',
    tiers: [
      { id: 'coins1k',   name: 'مدّخر',    desc: 'اجمع 1,000 كوينز',   check: u => (typeof currentCoins === 'number' ? currentCoins : 0) >= 1000   },
      { id: 'coins10k',  name: 'ثري',      desc: 'اجمع 10,000 كوينز',  check: u => (typeof currentCoins === 'number' ? currentCoins : 0) >= 10000  },
      { id: 'coins50k',  name: 'مليونير',  desc: 'اجمع 50,000 كوينز',  check: u => (typeof currentCoins === 'number' ? currentCoins : 0) >= 50000  },
      { id: 'coins200k', name: 'إمبراطور', desc: 'اجمع 200,000 كوينز', check: u => (typeof currentCoins === 'number' ? currentCoins : 0) >= 200000 },
    ]
  },
  {
    cat: 'wins', name: 'الفوز', baseIcon: '🏆',
    tiers: [
      { id: 'win1',   name: 'أول فوز', desc: 'فز في أي لعبة لأول مرة', check: u => totalWins(u) >= 1   },
      { id: 'win10',  name: 'منافس',   desc: 'فز 10 مرات',             check: u => totalWins(u) >= 10  },
      { id: 'win50',  name: 'بطل',     desc: 'فز 50 مرة',              check: u => totalWins(u) >= 50  },
      { id: 'win100', name: 'أسطورة',  desc: 'فز 100 مرة',             check: u => totalWins(u) >= 100 },
    ]
  },
  {
    cat: 'friends', name: 'الأصدقاء', baseIcon: '🤝',
    tiers: [
      { id: 'friend1',  name: 'صديق',    desc: 'أضف أول صديق',  check: u => (u.friendsCount||0) >= 1  },
      { id: 'friend5',  name: 'محبوب',   desc: 'اجمع 5 أصدقاء', check: u => (u.friendsCount||0) >= 5  },
      { id: 'friend15', name: 'اجتماعي', desc: 'اجمع 15 صديق',  check: u => (u.friendsCount||0) >= 15 },
      { id: 'friend30', name: 'مؤثر',    desc: 'اجمع 30 صديق',  check: u => (u.friendsCount||0) >= 30 },
    ]
  },
  {
    cat: 'streak', name: 'الحضور', baseIcon: '🔥',
    tiers: [
      { id: 'streak3',   name: 'ملتزم',         desc: 'سلسلة 3 أيام',  check: u => (u.dailyStreak||0) >= 3   },
      { id: 'streak7',   name: 'دؤوب',          desc: 'سلسلة 7 أيام',  check: u => (u.dailyStreak||0) >= 7   },
      { id: 'streak30',  name: 'أسطورة الحضور', desc: 'سلسلة 30 يوم',  check: u => (u.dailyStreak||0) >= 30  },
      { id: 'streak100', name: 'لا يُقهر',       desc: 'سلسلة 100 يوم', check: u => (u.dailyStreak||0) >= 100 },
    ]
  },
  {
    cat: 'chat', name: 'الشات', baseIcon: '💬',
    tiers: [
      { id: 'chat10',   name: 'متحدث',    desc: 'أرسل 10 رسائل',   check: u => (u.totalMessages||0) >= 10   },
      { id: 'chat100',  name: 'ناشط',     desc: 'أرسل 100 رسالة',  check: u => (u.totalMessages||0) >= 100  },
      { id: 'chat500',  name: 'مشهور',    desc: 'أرسل 500 رسالة',  check: u => (u.totalMessages||0) >= 500  },
      { id: 'chat2000', name: 'نجم الشات', desc: 'أرسل 2,000 رسالة', check: u => (u.totalMessages||0) >= 2000 },
    ]
  },
];

// شارات خاصة (مرة واحدة، بدون درجات) — زي شارات الانتماء/العضوية بجواكر
const SPECIAL_ACHIEVEMENTS = [
  { id: 'clan1', icon: '⚔️', name: 'منتمي', desc: 'انضم لنادي',         check: u => !!u.clan  },
  { id: 'vip',   icon: '⭐', name: 'VIP',   desc: 'احصل على عضوية VIP', check: u => !!u.isVIP },
];

// ===== القائمة المسطّحة (للتوافق الكامل مع باقي النظام: الحفظ، الفحص...) =====
const ACHIEVEMENTS = [];
ACHIEVEMENT_CATEGORIES.forEach(cat => {
  cat.tiers.forEach((tier, i) => {
    ACHIEVEMENTS.push({
      id: tier.id, name: tier.name, desc: tier.desc, check: tier.check,
      icon: cat.baseIcon, category: cat.name,
      tier: TIER_STYLES[i].name, tierColor: TIER_STYLES[i].color, tierGlow: TIER_STYLES[i].glow,
    });
  });
});
SPECIAL_ACHIEVEMENTS.forEach(a => ACHIEVEMENTS.push({ ...a, category: 'خاص', tier: null }));

function totalWins(u) {
  if (!u.gameStats) return 0;
  return Object.values(u.gameStats).reduce((sum, g) => sum + (g.wins || 0), 0);
}

// ===== فحص وفتح الإنجازات =====
function checkAchievements(userData) {
  const user = auth.currentUser; if (!user) return;
  const unlocked = userData.achievements || {};

  const toUnlock = ACHIEVEMENTS.filter(a =>
    !unlocked[a.id] && a.check(userData)
  );

  if (!toUnlock.length) return;

  toUnlock.forEach((a, i) => {
    setTimeout(() => {
      // حفظ في Firebase
      db.ref('users/' + user.uid + '/achievements/' + a.id).set({
        unlockedAt: firebase.database.ServerValue.TIMESTAMP
      });
      // إظهار popup
      showAchievementPopup(a);
    }, i * 2500);
  });
}

// ===== popup الإنجاز — بتلوين الدرجة (برونزي/فضي/ذهبي/ياقوتي) =====
function showAchievementPopup(achievement) {
  Sounds.play('achievement');
  Haptic.success();

  const tierColor = achievement.tierColor || '#E2B04C';
  const tierGlow  = achievement.tierGlow  || 'rgba(226,176,76,0.4)';

  const pop = document.createElement('div');
  pop.style.cssText = `
    position:fixed;bottom:80px;left:50%;transform:translateX(-50%) translateY(100px);
    z-index:99999;background:linear-gradient(135deg,#1c1500,#2d2200);
    border:1px solid ${tierColor};border-radius:16px;
    padding:14px 20px;display:flex;align-items:center;gap:14px;
    box-shadow:0 8px 30px ${tierGlow};min-width:260px;
    transition:transform .4s cubic-bezier(0.34,1.56,0.64,1);
    font-family:inherit;direction:rtl;
  `;
  pop.innerHTML = `
    <div style="width:52px;height:52px;border-radius:50%;flex-shrink:0;
      display:flex;align-items:center;justify-content:center;font-size:30px;
      background:radial-gradient(circle,${tierColor}33,transparent);
      border:2px solid ${tierColor};filter:drop-shadow(0 0 10px ${tierGlow})">
      ${achievement.icon}
    </div>
    <div>
      <div style="font-size:10px;color:${tierColor};font-weight:700;letter-spacing:1px;margin-bottom:2px">
         ${achievement.tier ? achievement.tier + ' · ' : ''}إنجاز جديد!
      </div>
      <div style="font-size:15px;font-weight:900;color:#F4F1EA">${achievement.name}</div>
      <div style="font-size:11px;color:#8B8B94;margin-top:2px">${achievement.desc}</div>
    </div>`;

  document.body.appendChild(pop);
  setTimeout(() => pop.style.transform = 'translateX(-50%) translateY(0)', 50);
  setTimeout(() => {
    pop.style.transform = 'translateX(-50%) translateY(100px)';
    setTimeout(() => pop.remove(), 400);
  }, 4000);
}

// ===== عرض إنجازات لاعب — مجمّعة بفئات، كل فئة بدرجاتها الأربع الملوّنة =====
const ACH_ICONS = {
  level:   '<path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z"/>',
  coins:   '<circle cx="12" cy="12" r="9"/><path d="M12 7v10M9.5 9.5h4a1.8 1.8 0 010 3.6h-3a1.8 1.8 0 000 3.6h4"/>',
  wins:    '<path d="M7 4h10v5a5 5 0 01-10 0zM7 6H4v2a3 3 0 003 3M17 6h3v2a3 3 0 01-3 3M12 14v4M8 20h8"/>',
  friends: '<circle cx="9" cy="8" r="3.5"/><path d="M2 20c.7-3.5 3.3-5 7-5s6.3 1.5 7 5M16 5a3.5 3.5 0 010 7M18 15c2 .6 3.4 2 4 5"/>',
  streak:  '<path d="M12 3c1 4 5 5.5 5 10a5 5 0 01-10 0c0-2 1-3 2-4 0 2 1 3 2 3 0-3-1-5 1-9z"/>',
  chat:    '<path d="M4 5h16v11H9l-5 4z"/>',
  clan1:   '<path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/>',
  vip:     '<path d="M3 8l4 4 5-7 5 7 4-4-2 11H5z"/>',
  lock:    '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 018 0v3"/>'
};
function achIcon(k) { return '<svg viewBox="0 0 24 24" aria-hidden="true">' + (ACH_ICONS[k] || ACH_ICONS.level) + '</svg>'; }

function showAchievements(uid) {
  const body = beeSheet.open('الإنجازات', '<div class="sh-load">جارٍ التحميل…</div>', { tall: true });

  db.ref('users/' + uid + '/achievements').once('value', snap => {
    const unlocked = snap.val() || {};
    const count = Object.keys(unlocked).length;
    const total = ACHIEVEMENTS.length;

    const groups = ACHIEVEMENT_CATEGORIES.map(cat => {
      const done = cat.tiers.filter(t => unlocked[t.id]).length;
      const medals = cat.tiers.map((tier, i) => {
        const ok = !!unlocked[tier.id];
        const st = TIER_STYLES[i];
        return '<div class="ac-m' + (ok ? ' on' : '') + '" style="--tc:' + st.color + '" title="' + tier.desc + '">' +
          '<div class="ac-hx">' + achIcon(ok ? cat.cat : 'lock') + '</div>' +
          '<b>' + tier.name + '</b><small>' + tier.desc + '</small></div>';
      }).join('');
      return '<div class="sh-card"><div class="sh-line"><b>' + cat.name + '</b><span>' + done + ' من ' + cat.tiers.length + '</span></div><div class="ac-row">' + medals + '</div></div>';
    }).join('');

    const special = '<div class="sh-t">شارات خاصة</div><div class="sh-grp">' + SPECIAL_ACHIEVEMENTS.map(a => {
      const ok = !!unlocked[a.id];
      return '<div class="ac-sp' + (ok ? ' on' : '') + '"><div class="ac-hx" style="--tc:#E2B04C">' + achIcon(ok ? a.id : 'lock') + '</div>' +
        '<div><b>' + a.name + '</b><small>' + a.desc + '</small></div></div>';
    }).join('') + '</div>';

    body.innerHTML =
      '<div class="ac-sum"><span>' + count + ' من ' + total + ' مكتملة</span><div class="sh-bar"><i style="width:' + Math.round(count / total * 100) + '%"></i></div></div>' +
      groups + special;
  });
}
