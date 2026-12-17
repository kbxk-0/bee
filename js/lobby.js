// ============================================================
//  js/lobby.js — لوبي المباراة (ورقة سفلية من «العب الآن»)
//  beeLobby.open('million' | 'tonj')
//  مبلغ الدخول + «ابدأ البحث» + غرفة خاصة + ضد البوتات + الغرف المفتوحة
//  الرصيد يظهر لصاحبه فقط. الخصم والجائزة يتمّان في السيرفر.
// ============================================================
const beeLobby = (function () {
  const WS_URL = 'wss://million-server.onrender.com';
  const TIERS = [0, 100, 500, 2000, 10000];
  const RAKE = 0.10;
  const GAME = {
    million: { name: 'مليون', seats: 4, list: 'rooms_list',      reply: 'rooms' },
    tonj:    { name: 'طنج',   seats: 2, list: 'tonj_rooms_list', reply: 'tonj_rooms' }
  };
  let st = null, probe = null;

  const fmt = n => Number(n).toLocaleString('en-US');
  const coin = '<img class="lb-coin" src="assets/props3d/coin.webp" alt="">';
  const bal = () => (typeof currentCoins !== 'undefined' ? currentCoins : 0);

  function closeProbe() { if (probe) { try { probe.close(); } catch (e) {} probe = null; } }

  // اتصال قصير: هل الرسوم مفعّلة؟ + الغرف المفتوحة
  function fetchRooms(gameId) {
    closeProbe();
    const g = GAME[gameId];
    let ws; try { ws = new WebSocket(WS_URL); } catch (e) { return; }
    probe = ws;
    const kill = setTimeout(() => { if (probe === ws) closeProbe(); }, 12000);
    ws.onmessage = ev => {
      let m; try { m = JSON.parse(ev.data); } catch (e) { return; }
      if (!st || st.id !== gameId) return;
      if (m.type === 'hello') { st.stakes = !!m.stakes; ws.send(JSON.stringify({ type: g.list })); render(); }
      if (m.type === g.reply) { st.rooms = m.list || []; clearTimeout(kill); closeProbe(); render(); }
    };
    ws.onerror = () => {};
  }

  function prize() {
    const n = GAME[st.id].seats;
    return Math.floor(st.stake * n * (1 - RAKE));
  }

  function render() {
    const body = document.querySelector('.bs-body'); if (!body || !st) return;
    const g = GAME[st.id], b = bal();
    const chips = TIERS.map(t => {
      const off = t > 0 && (st.stakes === false || b < t);
      return '<button class="lb-chip' + (st.stake === t ? ' on' : '') + '" data-s="' + t + '"' + (off ? ' disabled' : '') + '>' +
        (t === 0 ? 'مجاني' : '<span>' + fmt(t) + '</span>' + coin) + '</button>';
    }).join('');
    const note = st.stakes === false
      ? '<div class="lb-note">مباريات الكوينز غير مفعّلة حاليًا</div>'
      : (st.stake > 0
          ? '<div class="lb-prize"><span>جائزة الفائز</span><b>' + fmt(prize()) + coin + '</b></div>'
          : '<div class="lb-note">مباراة ودية بدون كوينز</div>');
    const rooms = (st.rooms || []).map(r =>
      '<button class="lb-room" data-r="' + String(r.id).replace(/[^A-Za-z0-9]/g, '') + '">' +
        '<span class="lb-rn">غرفة ' + String(r.id).slice(-4).replace(/[^A-Za-z0-9]/g, '') + '</span>' +
        '<span class="lb-rc">' + r.count + '/' + r.max + '</span>' +
        '<span class="lb-rs">' + (r.stake ? fmt(r.stake) + coin : 'مجاني') + '</span>' +
      '</button>').join('');
    body.innerHTML =
      '<div class="lb">' +
        '<div class="lb-bal"><span>رصيدك</span><b>' + fmt(b) + coin + '</b></div>' +
        '<div class="lb-h">مبلغ الدخول</div>' +
        '<div class="lb-chips">' + chips + '</div>' + note +
        '<button class="gs-btn pri" id="lb-go">ابدأ البحث</button>' +
        '<div class="gs-acts"><button class="gs-btn sec" id="lb-priv">غرفة خاصة</button><button class="gs-btn sec" id="lb-bots">ضد البوتات</button></div>' +
        (rooms ? '<div class="lb-h">غرف مفتوحة</div><div class="lb-rooms">' + rooms + '</div>' : '') +
      '</div>';
    body.querySelectorAll('.lb-chip').forEach(el => el.onclick = () => { st.stake = +el.dataset.s; render(); });
    body.querySelector('#lb-go').onclick   = () => go(st.stake > 0 ? 'mode=quick&stake=' + st.stake : 'mode=quick&stake=0');
    body.querySelector('#lb-priv').onclick = () => go('mode=private&stake=' + st.stake);
    body.querySelector('#lb-bots').onclick = () => go('mode=bots');
    body.querySelectorAll('.lb-room').forEach(el => el.onclick = () => go('room=' + el.dataset.r));
  }

  function go(query) {
    const id = st.id;
    closeProbe(); beeSheet.close();
    showFriendlyGamePopup(id, query);
  }

  function open(gameId) {
    if (!GAME[gameId]) return;
    st = { id: gameId, stake: 0, stakes: null, rooms: [] };
    beeSheet.open(GAME[gameId].name, '', { onClose: () => { closeProbe(); st = null; } });
    render();
    fetchRooms(gameId);
  }

  return { open };
})();
