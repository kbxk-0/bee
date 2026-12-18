// ================================================================
// 💎 polish.js — التفاصيل الاحترافية لتطبيق bee
// Toast Notifications · Haptic Feedback · Skeleton Loading
// ================================================================
//
// الاستخدام:
//   Toast.show('رسالة', 'gold')      ← أنواع: gold success error info warning
//   Toast.show('رسالة', 'error', 4000)  ← مدة مخصصة (ms)
//   Haptic.light() / Haptic.success() / Haptic.error()
//   Skeleton.create('100%', '48px', '12px')  ← عنصر تحميل
//   Skeleton.clear(container)               ← إزالة الـ skeletons
// ================================================================

// ── أيقونات خطية موحّدة (SVG) بدل الإيموجي: BeeIco('bell', 20) ─────────────
const BEE_ICO = {
  check:  '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
  x:      '<path d="M6 6l12 12M18 6L6 18"/>',
  alert:  '<path d="M12 3.5L2.8 19.5h18.4L12 3.5zM12 10v4.5M12 17.4v.1"/>',
  info:   '<circle cx="12" cy="12" r="9"/><path d="M12 11v5.5M12 7.6v.1"/>',
  star:   '<path d="M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.9L12 17l-5.2 2.7 1-5.9L3.5 9.7l5.9-.8L12 3.5z"/>',
  bell:   '<path d="M6 16.5V11a6 6 0 0112 0v5.5l1.5 2h-15l1.5-2zM10 20.5a2 2 0 004 0"/>',
  users:  '<circle cx="9" cy="8.5" r="3.2"/><path d="M3 19.5c.4-3.3 2.9-5.2 6-5.2s5.6 1.9 6 5.2M16.5 5.6a3.2 3.2 0 010 5.8M18.5 14.6c1.4.8 2.2 2.2 2.5 4.4"/>',
  coin:   '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5v9M9.6 10c.4-1 1.3-1.6 2.4-1.6 1.5 0 2.4.8 2.4 1.9s-.9 1.6-2.4 1.9c-1.5.3-2.4.8-2.4 1.9s.9 1.9 2.4 1.9c1.1 0 2-.6 2.4-1.6"/>',
  gift:   '<rect x="3.5" y="9" width="17" height="11" rx="1.5"/><path d="M12 9v11M3.5 13h17M12 9c-1-3.5-5-4-5-1.6C7 8.7 9 9 12 9zM12 9c1-3.5 5-4 5-1.6 0 .8-2 1.6-5 1.6z"/>',
  chat:   '<path d="M4 5.5h16v11H9.5L5 20v-3.5H4v-11z"/>',
  medal:  '<circle cx="12" cy="14.5" r="5.5"/><path d="M8.6 10L6.5 3.5h4l1.5 4M15.4 10l2.1-6.5h-4L12 7.5M12 12l1 2.1 2.3.3-1.7 1.6.4 2.3-2-1.1-2 1.1.4-2.3-1.7-1.6 2.3-.3L12 12z"/>',
  trophy: '<path d="M8 4h8v5.5a4 4 0 01-8 0V4zM8 6H4.5c0 3 1.2 4.5 3.5 4.8M16 6h3.5c0 3-1.2 4.5-3.5 4.8M12 13.5V17M8.5 20h7M10 17h4v3h-4z"/>',
  swords: '<path d="M5 4l8 8M19 4l-8 8M4 20l5-5M20 20l-5-5M7.5 13.5l3 3M16.5 13.5l-3 3"/>',
  crown:  '<path d="M3 8l4.5 4L12 5l4.5 7L21 8l-2 11H5L3 8z"/>',
  search: '<circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/>',
  lock:   '<rect x="5" y="10.5" width="14" height="9.5" rx="2"/><path d="M8 10.5V8a4 4 0 018 0v2.5"/>',
  unlock: '<rect x="5" y="10.5" width="14" height="9.5" rx="2"/><path d="M8 10.5V8a4 4 0 017.6-1.7"/>',
  list:   '<path d="M8 6.5h12M8 12h12M8 17.5h12M4 6.5v.1M4 12v.1M4 17.5v.1"/>',
  megaphone: '<path d="M4 10v4h3l8 4.5v-13L7 10H4zM18.5 9.5a3.5 3.5 0 010 5"/>',
  shield: '<path d="M12 3.5l7 2.5v5.5c0 4.2-2.8 7.4-7 9-4.2-1.6-7-4.8-7-9V6l7-2.5z"/>',
  rocket: '<path d="M12 3c3 2 4.5 5 4.5 8.5L14.5 15h-5L7.5 11.5C7.5 8 9 5 12 3zM9.5 15L8 19M14.5 15L16 19M12 9.5v.1"/>',
  empty:  '<circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5M8.5 11h5"/>',
  clock:  '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
  cal:    '<rect x="4" y="5.5" width="16" height="14.5" rx="2"/><path d="M4 10h16M8.5 3.5v4M15.5 3.5v4"/>',
  game:   '<rect x="3" y="7.5" width="18" height="10" rx="4"/><path d="M8 10.5v4M6 12.5h4M15.5 11.5v.1M17.5 13.5v.1"/>'
};
function BeeIco(name, size) {
  return '<svg viewBox="0 0 24 24" width="' + (size || 18) + '" height="' + (size || 18) + '" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (BEE_ICO[name] || '') + '</svg>';
}

// ── Toast Notifications ─────────────────────────────────────────
const Toast = (() => {

  const ICONS = { gold: 'star', success: 'check', error: 'x', warning: 'alert', info: 'info' };
  const ICON_CLR = { gold: '#E2B04C', success: '#10b981', error: '#ef4444', warning: '#E2B04C', info: '#818cf8' };

  const STYLE = {
    gold:    { border: 'rgba(226,176,76,0.55)', bg: 'rgba(24,18,2,0.92)',  bar: '#E2B04C' },
    success: { border: 'rgba(5,150,105,0.5)',   bg: 'rgba(2,20,10,0.92)',  bar: '#10b981' },
    error:   { border: 'rgba(220,38,38,0.5)',   bg: 'rgba(20,2,2,0.92)',   bar: '#ef4444' },
    warning: { border: 'rgba(245,158,11,0.5)',  bg: 'rgba(20,14,2,0.92)',  bar: '#E2B04C' },
    info:    { border: 'rgba(99,102,241,0.5)',  bg: 'rgba(8,8,22,0.92)',   bar: '#818cf8' }
  };

  let box;

  const getBox = () => {
    if (!box || !document.contains(box)) {
      box = document.createElement('div');
      box.id = 'toast-box';
      box.style.cssText = [
        'position:fixed',
        'top:18px',
        'left:50%',
        'transform:translateX(-50%)',
        'z-index:99998',
        'display:flex',
        'flex-direction:column',
        'gap:8px',
        'align-items:center',
        'width:calc(100% - 32px)',
        'max-width:330px',
        'pointer-events:none'
      ].join(';');
      document.body.appendChild(box);
    }
    return box;
  };

  const dismiss = toast => {
    if (!toast?.parentNode) return;
    clearTimeout(toast._t);
    toast.style.animation = 'toastOut 0.25s ease forwards';
    toast.addEventListener('animationend', () => toast.remove(), { once: true });
  };

  const show = (msg, type = 'info', duration = 3200) => {
    const s = STYLE[type] ?? STYLE.info;

    const toast = document.createElement('div');
    toast.style.cssText = [
      `background:${s.bg}`,
      'backdrop-filter:blur(24px)',
      '-webkit-backdrop-filter:blur(24px)',
      `border:1px solid ${s.border}`,
      'border-radius:14px',
      'padding:13px 15px',
      'display:flex',
      'align-items:center',
      'gap:10px',
      'width:100%',
      'pointer-events:all',
      'cursor:pointer',
      'position:relative',
      'overflow:hidden',
      'box-shadow:0 10px 40px rgba(0,0,0,0.6)',
      'animation:toastIn 0.32s cubic-bezier(0.22,1,0.36,1) forwards'
    ].join(';');

    // أيقونة
    const ic = document.createElement('span');
    ic.innerHTML = ICONS[type] ? BeeIco(ICONS[type], 18) : '';
    ic.style.cssText = 'flex-shrink:0;line-height:0;display:inline-flex;color:' + (ICON_CLR[type] || '#E2B04C');

    // نص
    const tx = document.createElement('span');
    tx.textContent = msg;
    tx.style.cssText = [
      'font-family:Cairo,sans-serif',
      'font-size:13px',
      'font-weight:600',
      'color:#F4F1EA',
      'direction:rtl',
      'flex:1',
      'line-height:1.45'
    ].join(';');

    // شريط تقدم
    const bar = document.createElement('div');
    bar.style.cssText = [
      'position:absolute',
      'bottom:0',
      'right:0',
      'height:2.5px',
      `background:${s.bar}`,
      'width:100%',
      `animation:toastBar ${duration}ms linear forwards`,
      'border-radius:0 0 14px 14px'
    ].join(';');

    toast.append(ic, tx, bar);
    toast.addEventListener('click', () => dismiss(toast));
    getBox().appendChild(toast);

    // اهتزاز
    if      (type === 'error')               Haptic.error();
    else if (type === 'gold' || type === 'success') Haptic.success();
    else                                     Haptic.light();

    toast._t = setTimeout(() => dismiss(toast), duration);
    return toast;
  };

  return { show, dismiss };

})();

// ── Haptic Feedback ─────────────────────────────────────────────
const Haptic = {
  light:   () => navigator.vibrate?.(8),
  medium:  () => navigator.vibrate?.(18),
  heavy:   () => navigator.vibrate?.(32),
  success: () => navigator.vibrate?.([8, 55, 8]),
  error:   () => navigator.vibrate?.([22, 60, 22]),
  double:  () => navigator.vibrate?.([10, 45, 10])
};

// ── Skeleton Loading ────────────────────────────────────────────
const Skeleton = {

  // أنشئ عنصر skeleton
  create(w = '100%', h = '20px', radius = '8px') {
    const el = document.createElement('div');
    el.className = 'skeleton-pulse';
    el.style.cssText = `width:${w};height:${h};border-radius:${radius};`;
    return el;
  },

  // بناء هيكل skeleton لبطاقة لاعب
  card() {
    const wrap = document.createElement('div');
    wrap.style.cssText = 'padding:14px;display:flex;flex-direction:column;gap:10px;';
    wrap.append(
      this.create('100%', '44px', '10px'),
      this.create('70%',  '14px', '6px'),
      this.create('50%',  '12px', '6px')
    );
    return wrap;
  },

  // إزالة كل الـ skeletons من حاوية
  clear(container) {
    container?.querySelectorAll('.skeleton-pulse').forEach(s => s.remove());
  }
};

window.Toast    = Toast;
window.Haptic   = Haptic;
window.Skeleton = Skeleton;
