// ============================================================
//  js/game-voice.js — الصوت الجماعي المشترك لكل الألعاب (WebRTC)
//  يُحمَّل تلقائيًا من game-net.js لما يكون رابط اللعبة فيه voice=1.
//  أي لعبة جديدة تستعمل BeeNet.hook(ws) تحصل على الصوت بدون أي كود إضافي.
//  السيرفر يمرّر الإشارات فقط (voice / rtc)، والصوت يمشي بين اللاعبين مباشرة.
//  أزرار التحكم: المايك (كتم/فتح) + السماعة (إسكات الجميع).
// ============================================================
(function (root) {
  const ICE = [{ urls: 'stun:stun.l.google.com:19302' }, { urls: 'stun:stun.cloudflare.com:3478' }];
  const ROOM_EVENTS = { room_created: 1, joined: 1, tonj_room_created: 1, tonj_joined: 1 };

  let ws = null, joined = false, stream = null, iceP = null, ui = null;
  let micOn = true, deaf = false, noMic = false;
  const peers = new Map();                       // pid → { pc, au, q:[] , init }

  // ── خوادم الاتصال: STUN + TURN المجاني (Open Relay) لو الشبكة تمنع الاتصال المباشر ──
  async function openRelay() {
    const enc = new TextEncoder(), user = String(Math.floor(Date.now() / 1000) + 86400);
    const k = await crypto.subtle.importKey('raw', enc.encode('openrelayprojectsecret'), { name: 'HMAC', hash: 'SHA-1' }, false, ['sign']);
    const sig = new Uint8Array(await crypto.subtle.sign('HMAC', k, enc.encode(user)));
    let b = ''; sig.forEach(x => b += String.fromCharCode(x));
    const h = 'staticauth.openrelay.metered.ca';
    return [{ urls: ['turn:' + h + ':80', 'turn:' + h + ':80?transport=tcp', 'turn:' + h + ':443', 'turns:' + h + ':443?transport=tcp'], username: user, credential: btoa(b) }];
  }
  function iceList() {
    if (!iceP) iceP = openRelay().then(r => ICE.concat(r)).catch(() => ICE);
    return iceP;
  }

  const send = o => { try { if (ws && ws.readyState === 1) ws.send(JSON.stringify(o)); } catch (e) {} };

  // ── الواجهة: زرّان صغيران في زاوية الشاشة ──
  const SVG = {
    mic: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11a6.5 6.5 0 0013 0M12 17.5V21"/></svg>',
    micOff: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11a6.5 6.5 0 0013 0M12 17.5V21M3.5 3.5l17 17"/></svg>',
    spk: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5H4z"/><path d="M15.5 9a4 4 0 010 6M18 6.5a7.5 7.5 0 010 11"/></svg>',
    spkOff: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5H4z"/><path d="M3.5 3.5l17 17"/></svg>'
  };
  function mountUI() {
    if (ui || !document.body) return;
    const st = document.createElement('style');
    st.textContent =
      '.bv{position:fixed;top:calc(env(safe-area-inset-top,0px) + 60px);left:8px;z-index:9000;display:flex;gap:6px;align-items:center;direction:ltr;' +
      'padding:4px;border-radius:999px;background:rgba(11,11,13,.82);border:1px solid rgba(226,176,76,.35);backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px)}' +
      '.bv button{width:34px;height:34px;border-radius:50%;border:0;background:rgba(244,241,234,.08);color:#F4F1EA;display:grid;place-items:center;padding:0;cursor:pointer}' +
      '.bv button svg{width:18px;height:18px}' +
      '.bv button.off{background:rgba(255,71,87,.18);color:#ff6b7a}' +
      '.bv .bvn{font:700 12px Tajawal,system-ui,sans-serif;color:#E2B04C;min-width:16px;text-align:center;padding:0 6px 0 2px}' +
      '.bv .bvn.warn{color:#ff6b7a}';
    document.head.appendChild(st);
    const d = document.createElement('div');
    d.className = 'bv'; d.setAttribute('role', 'group'); d.setAttribute('aria-label', 'الصوت');
    d.innerHTML = '<button id="bv-mic" aria-label="المايك"></button><button id="bv-spk" aria-label="السماعة"></button><span class="bvn" id="bv-n"></span>';
    document.body.appendChild(d);
    ui = d;
    d.querySelector('#bv-mic').onclick = toggleMic;
    d.querySelector('#bv-spk').onclick = toggleDeaf;
    paint();
  }
  function paint() {
    if (!ui) return;
    const m = ui.querySelector('#bv-mic'), s = ui.querySelector('#bv-spk'), n = ui.querySelector('#bv-n');
    const mOff = noMic || !micOn;
    m.innerHTML = mOff ? SVG.micOff : SVG.mic; m.classList.toggle('off', mOff);
    m.setAttribute('aria-label', noMic ? 'المايك غير متاح' : (micOn ? 'كتم المايك' : 'فتح المايك'));
    s.innerHTML = deaf ? SVG.spkOff : SVG.spk; s.classList.toggle('off', deaf);
    s.setAttribute('aria-label', deaf ? 'تشغيل أصوات اللاعبين' : 'إسكات اللاعبين');
    const live = [...peers.values()].filter(p => /connected|completed/.test(p.pc.iceConnectionState)).length;
    n.textContent = noMic ? 'سماع فقط' : (peers.size ? String(live) + '/' + peers.size : '');
    n.classList.toggle('warn', noMic);
  }
  function toast(t) { try { if (root.Toast && Toast.show) Toast.show(t, 'info'); } catch (e) {} }

  function toggleMic() {
    if (noMic) { toast('المايك غير متاح، تأكد من إذن المايك'); return; }
    micOn = !micOn;
    if (stream) stream.getAudioTracks().forEach(t => t.enabled = micOn);
    paint();
  }
  function toggleDeaf() {
    deaf = !deaf;
    peers.forEach(p => { p.au.muted = deaf; });
    paint();
  }

  // ── المايك ──
  async function getMic() {
    try {
      stream = await Promise.race([
        navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } }),
        new Promise((_, j) => setTimeout(() => j(new Error('timeout')), 8000))
      ]);
      noMic = false;
    } catch (e) {
      stream = null; noMic = true;
      toast('ما قدرنا نفتح المايك. تسمع اللاعبين فقط');
    }
    paint();
  }

  // ── اتصال لاعب واحد ──
  async function makePeer(pid, init) {
    if (peers.has(pid)) return peers.get(pid);
    const pc = new RTCPeerConnection({ iceServers: await iceList() });
    const au = document.createElement('audio');
    au.autoplay = true; au.setAttribute('playsinline', ''); au.muted = deaf; au.style.display = 'none';
    document.body.appendChild(au);
    const P = { pc, au, q: [], init, tries: 0 };
    peers.set(pid, P);
    const tk = stream && stream.getAudioTracks()[0];
    if (tk) pc.addTrack(tk, stream); else pc.addTransceiver('audio', { direction: 'recvonly' });
    pc.onicecandidate = e => { if (e.candidate) send({ type: 'rtc', to: pid, data: { c: e.candidate } }); };
    pc.ontrack = e => { au.srcObject = e.streams[0]; au.play().catch(() => {}); };
    pc.oniceconnectionstatechange = () => {
      const s = pc.iceConnectionState;
      paint();
      if (s === 'failed' && P.init && P.tries < 2) { P.tries++; offer(pid, true); }
    };
    paint();
    return P;
  }
  async function offer(pid, restart) {
    const P = peers.get(pid); if (!P) return;
    try {
      const o = await P.pc.createOffer(restart ? { iceRestart: true } : undefined);
      await P.pc.setLocalDescription(o);
      send({ type: 'rtc', to: pid, data: { d: P.pc.localDescription } });
    } catch (e) {}
  }
  function drop(pid) {
    const P = peers.get(pid); if (!P) return;
    try { P.pc.close(); } catch (e) {}
    try { P.au.srcObject = null; P.au.remove(); } catch (e) {}
    peers.delete(pid); paint();
  }
  function dropAll() { [...peers.keys()].forEach(drop); }

  async function onSignal(from, s) {
    if (!joined || !s) return;
    const P = await makePeer(from, false);
    try {
      if (s.d) {
        await P.pc.setRemoteDescription(s.d);
        for (const c of P.q.splice(0)) await P.pc.addIceCandidate(c);
        if (s.d.type === 'offer') {
          const a = await P.pc.createAnswer();
          await P.pc.setLocalDescription(a);
          send({ type: 'rtc', to: from, data: { d: P.pc.localDescription } });
        }
      } else if (s.c) {
        if (P.pc.remoteDescription) await P.pc.addIceCandidate(s.c); else P.q.push(s.c);
      }
    } catch (e) {}
  }

  async function join() {
    if (joined) return;
    joined = true;
    mountUI();
    await getMic();
    send({ type: 'voice', on: true });
  }

  function onMsg(e) {
    let m; try { m = JSON.parse(e.data); } catch (x) { return; }
    if (!m || !m.type) return;
    if (ROOM_EVENTS[m.type]) { if (joined) { dropAll(); send({ type: 'voice', on: true }); } else join(); return; }
    if (m.type === 'voice_peers') { (m.peers || []).forEach(async pid => { await makePeer(pid, true); offer(pid, false); }); return; }
    if (m.type === 'voice_join') { return; }                      // الجديد هو اللي يرسل العرض
    if (m.type === 'voice_leave') { drop(m.pid); return; }
    if (m.type === 'rtc') { onSignal(m.from, m.data); return; }
    if (m.type === 'player_left' && m.pid) { drop(m.pid); }
  }

  // يُستدعى مع كل اتصال WebSocket جديد (يشمل إعادة الاتصال)
  function attach(sock, inRoom) {
    if (ws === sock) return;
    dropAll(); joined = false; ws = sock;
    sock.addEventListener('message', onMsg);
    if (inRoom) join();                          // السكربت تأخر والغرفة انفتحت قبله
  }
  function stop() {
    send({ type: 'voice', on: false });
    dropAll(); joined = false;
    if (stream) { stream.getTracks().forEach(t => t.stop()); stream = null; }
    if (ui) { ui.remove(); ui = null; }
  }
  root.addEventListener('pagehide', stop);

  root.BeeVoice = { attach, stop };
  if (root.BeeNet && root.BeeNet.ws) { const w = root.BeeNet.ws(); if (w) attach(w, root.BeeNet.inRoom()); }
})(window);
