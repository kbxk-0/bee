// ============================================================
//  js/brand.js — هوية التطبيق + حركة التنقل
//  الاسم يتغير من هنا فقط (سطر واحد)
// ============================================================
const BEE_BRAND = { nameEn: 'BEE', nameAr: 'bee' };

(function () {
  const ORDER = ['home', 'games', 'competitions', 'clan', 'store'];
  const reduced = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

  // مؤشر أصفر فوق التبويب النشط
  window.beeMoveNavIndicator = function (id) {
    const nav = document.getElementById('navbar');
    const ind = document.getElementById('bee-ind');
    if (!nav || !ind) return;
    const btn = nav.querySelector('button[data-section="' + id + '"]');
    if (!btn) { ind.style.opacity = '0'; return; }
    ind.style.opacity = '1';
    // الشريط rtl: نحسب الموضع من اليسار بالقياس الفعلي
    const nr = nav.getBoundingClientRect(), br = btn.getBoundingClientRect();
    ind.style.transform = 'translateX(' + (br.left - nr.left + br.width / 2 - 16) + 'px)';
  };

  // انتقال ثلاثي الأبعاد بين الصفحات (يُستدعى من showSection)
  window.beeNavAnimate = function (prevId, nextId) {
    window.beeMoveNavIndicator(nextId);
    if (reduced || !prevId || prevId === nextId) return;
    const next = document.getElementById(nextId), prev = document.getElementById(prevId);
    if (!next || !next.animate) return;
    const a = ORDER.indexOf(prevId), b = ORDER.indexOf(nextId);
    const dir = (a < 0 || b < 0) ? 0 : (b > a ? 1 : -1);
    const from = dir
      ? { opacity: 0, transform: 'translateX(' + (-dir * 40) + 'px) rotateY(' + (dir * 8) + 'deg)' }
      : { opacity: 0, transform: 'translateY(16px)' };
    next.animate([from, { opacity: 1, transform: 'none' }], { duration: 300, easing: 'cubic-bezier(.2,.8,.2,1)' });
    // الصفحة السابقة تختفي فوراً (display:none) فلا نحركها لتجنب الوميض
    void prev;
  };

  window.addEventListener('resize', function () {
    const act = document.querySelector('#navbar button[data-active]');
    if (act) window.beeMoveNavIndicator(act.dataset.section);
  });
  window.addEventListener('load', function () {
    const act = document.querySelector('#navbar button[data-active]') || document.querySelector('#navbar button[data-section="home"]');
    if (act) window.beeMoveNavIndicator(act.dataset.section);
  });
})();
