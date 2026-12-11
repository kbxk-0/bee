// ============================================================
//  js/bee-sheet.js — نافذة منبثقة سفلية مشتركة (Bottom Sheet)
//  beeSheet.open(title, html, {tall:true}) / beeSheet.close()
//  تُستخدم في صفحات: الألعاب، المنافسات، الأندية، المتجر
// ============================================================
const beeSheet = (function () {
  let scrim, sheet, titleEl, bodyEl, onClose = null;

  function build() {
    if (sheet) return;
    scrim = document.createElement('div');
    scrim.className = 'bs-scrim';
    scrim.addEventListener('click', close);

    sheet = document.createElement('div');
    sheet.className = 'bs-sheet';
    sheet.setAttribute('role', 'dialog');
    sheet.setAttribute('aria-modal', 'true');
    sheet.innerHTML =
      '<div class="bs-grab"></div>' +
      '<div class="bs-head"><span class="bs-title"></span>' +
      '<button class="bs-x" aria-label="إغلاق"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg></button></div>' +
      '<div class="bs-body"></div>';
    titleEl = sheet.querySelector('.bs-title');
    bodyEl  = sheet.querySelector('.bs-body');
    sheet.querySelector('.bs-x').addEventListener('click', close);
    document.body.appendChild(scrim);
    document.body.appendChild(sheet);
    document.addEventListener('keydown', e => { if (e.key === 'Escape') close(); });
  }

  function open(title, html, opts) {
    build();
    opts = opts || {};
    titleEl.textContent = title || '';
    bodyEl.innerHTML = html || '';
    sheet.classList.toggle('tall', !!opts.tall);
    onClose = opts.onClose || null;
    requestAnimationFrame(() => document.body.classList.add('bs-on'));
    return bodyEl;
  }

  function close() {
    if (!document.body.classList.contains('bs-on')) return;
    document.body.classList.remove('bs-on');
    if (onClose) { const f = onClose; onClose = null; try { f(); } catch (e) {} }
  }

  return { open, close, body: () => bodyEl };
})();
