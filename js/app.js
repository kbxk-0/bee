// ============================================================
//  js/app.js — bee platform
//  الملف الرئيسي — يُحمَّل قبل auth.js مباشرةً
//  بعد التقسيم: يحتوي على دوال مساعدة لم تنتقل لملف محدد
// ============================================================

// ===== دوال مساعدة للمتجر (تبقى هنا لارتباطها بعدة ملفات) =====
(function() {
  const safeProxy = new Proxy({}, {
    get: (target, prop) => {
      const base = window.BeeEffects || {};
      if (typeof base[prop] === 'function') return base[prop].bind(base);
      if (prop in base) return base[prop];
      return () => {}; // إرجاع دالة فارغة تلقائياً لمنع خطأ is not a function
    }
  });

  Object.defineProperty(window, 'Effects', {
    get: () => safeProxy,
    set: (v) => { 
      if (v && typeof v === 'object') {
        window.BeeEffects = Object.assign(window.BeeEffects || {}, v);
      }
    },
    configurable: true
  });
})();


// ===== إدارة بنر تثبيت التطبيق (PWA Install) =====
let deferredPrompt;

window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  deferredPrompt = e;
});

// ربط مكتبة التأثيرات بالاسم المطلوب في المتجر
window.Effects = window.BeeEffects || {};