// ============================================================
//  js/game-flow.js — واجهة موحّدة لشاشات «ما بعد اللعب» في كل الألعاب
//  BeeFlow.result({ kicker, title, sub, tone:'win'|'lose'|'draw', prop,
//                   rows:[{pos,name,sub,avatar,value,valueTone,unit,tag,win,cards:[HTMLElement]}],
//                   coin:{label,value,tone:'pos'|'neg'|''},   ← سطر الكوينز (جائزة/رسوم)
//                   primary:{label,fn}, secondary:{label,fn}, autoClose })
//  BeeFlow.hide()
//  unit: 'chip' (رقاقات اللعبة) أو 'coin' (كوينز الحساب)
// ============================================================
(function (root) {
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const PROP = { win: 'trophy', lose: 'shield', draw: 'cards' };
  let layer = null, timer = null;

  function ensure() {
    if (layer) return layer;
    layer = document.createElement('div');
    layer.className = 'bf-layer';
    layer.setAttribute('role', 'dialog');
    layer.setAttribute('aria-modal', 'true');
    layer.innerHTML = '<div class="bf-scrim"></div><div class="bf-sheet"></div>';
    document.body.appendChild(layer);
    return layer;
  }

  function avatarHTML(r) {
    const a = r.avatar;
    if (a && (/^https?:/.test(a) || /^data:image\//.test(a))) return '<div class="bf-av"><img src="' + esc(a) + '" alt=""></div>';
    return '<div class="bf-av">' + esc((r.name || '?').trim().charAt(0).toUpperCase()) + '</div>';
  }

  function valueHTML(r) {
    if (r.value == null || r.value === '') return '';
    const icon = r.unit === 'coin' ? '<img class="bf-coin" src="' + BeeFlow.base + 'coin.webp" alt="">' : '<i class="bf-chip"></i>';
    return '<div class="bf-val ' + (r.valueTone || '') + '">' + esc(r.value) + icon + '</div>';
  }

  function result(o) {
    clearTimeout(timer);
    const el = ensure();
    const tone = o.tone || 'win';
    const sheet = el.querySelector('.bf-sheet');
    sheet.className = 'bf-sheet bf-tone-' + tone;
    const rows = (o.rows || []).map((r, i) =>
      '<div class="bf-row' + (r.win ? ' win' : '') + '" data-i="' + i + '">' +
        '<div class="bf-pos">' + esc(r.pos == null ? i + 1 : r.pos) + '</div>' + avatarHTML(r) +
        '<div class="bf-who"><b>' + esc(r.name) + '</b>' + (r.sub ? '<small>' + esc(r.sub) + '</small>' : '') + '</div>' +
        (r.tag ? '<span class="bf-tag">' + esc(r.tag) + '</span>' : '') + valueHTML(r) + '<div class="bf-cards"></div>' +
      '</div>').join('');
    sheet.innerHTML =
      '<div class="bf-grab"></div>' +
      '<div class="bf-win"><img src="' + BeeFlow.base + (o.prop || PROP[tone] || 'trophy') + '.webp" alt="">' +
        '<div><div class="bf-kick">' + esc(o.kicker || '') + '</div><div class="bf-name">' + esc(o.title || '') + '</div>' +
        (o.sub ? '<div class="bf-sub">' + esc(o.sub) + '</div>' : '') + '</div></div>' +
      (o.coin ? '<div class="bf-cl"><span>' + esc(o.coin.label || '') + '</span><div class="bf-val ' + (o.coin.tone || '') + '">' + esc(o.coin.value) + '<img class="bf-coin" src="' + BeeFlow.base + 'coin.webp" alt=""></div></div>' : '') +
      (rows ? '<div class="bf-rows">' + rows + '</div>' : '') +
      '<div class="bf-acts">' +
        (o.secondary ? '<button class="bf-btn sec" data-k="s">' + esc(o.secondary.label) + '</button>' : '') +
        (o.primary ? '<button class="bf-btn pri" data-k="p">' + esc(o.primary.label) + '</button>' : '') +
      '</div>';
    (o.rows || []).forEach((r, i) => {
      if (!r.cards || !r.cards.length) return;
      const box = sheet.querySelector('.bf-row[data-i="' + i + '"] .bf-cards');
      r.cards.forEach(c => box.appendChild(c));
    });
    const bind = (k, spec) => { const b = sheet.querySelector('[data-k="' + k + '"]'); if (b && spec) b.onclick = () => { hide(); if (spec.fn) spec.fn(); }; };
    bind('p', o.primary); bind('s', o.secondary);
    el.classList.add('on');
    const pb = sheet.querySelector('.bf-btn.pri') || sheet.querySelector('.bf-btn');
    if (pb) setTimeout(() => { try { pb.focus({ preventScroll: true }); } catch (e) {} }, 350);
    if (o.autoClose) timer = setTimeout(hide, o.autoClose);
  }

  function hide() { clearTimeout(timer); if (layer) layer.classList.remove('on'); }

  root.BeeFlow = { result, hide, isOpen: () => !!(layer && layer.classList.contains('on')), base: '../assets/props3d/' };
})(window);
