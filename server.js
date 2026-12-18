// server.js — سيرفر BEE (مليون + طنج)
// تثبيت: npm install ws
// تشغيل: node server.js

const WebSocket = require('ws');
const http = require('http');
// لو tonj-server.js ناقص أو فيه خطأ، السيرفر يكمل بدون طنج (ما يوقع مليون)
let Tonj = null;
try { Tonj = require('./tonj-server.js')(WebSocket); }
catch (e) { console.error('⚠️ tonj-server.js ما تحمّل:', e.message); }
// لو minute-server.js ناقص أو فيه خطأ، السيرفر يكمل شغل مليون وطنج عادي (بدون تحدّي الدقيقة)
let Minute = null;
try { Minute = require('./minute-server.js')(WebSocket); }
catch (e) { console.error('⚠️ minute-server.js ما تحمّل:', e.message); }

// الاقتصاد (رسوم الدخول والجوائز) — لو ما تحمّل أو ما فيه مفتاح، تظل المباريات المجانية شغالة
let econ = null;
try { econ = require('./economy.js')(); }
catch (e) { console.error('⚠️ economy.js ما تحمّل:', e.message); }
const STAKES = [0, 100, 500, 2000, 10000];

let walletApi = null;
try { if (econ) walletApi = require('./wallet-api.js')(econ); }
catch (e) { console.error('⚠️ wallet-api.js ما تحمّل:', e.message); }

const server = http.createServer((req, res) => {
  if (walletApi && walletApi.handle(req, res)) return;
  res.writeHead(200, {'Content-Type': 'text/plain'});
  res.end('سيرفر شغال ✓');
});
const wss = new WebSocket.Server({ server });

const rooms = new Map();
const players = new Map();

// ─── الورق (مليون) ───────────────────────────────────────────
const SUITS = ['♥','♦','♠','♣'];
const SUIT_COLOR = {'♥':'red','♦':'red','♠':'black','♣':'black'};
const BASE_VALS = [
  {ar:'أكك', n:14}, {ar:'شيبه', n:13},
  {ar:'بنت', n:12}, {ar:'ولد',  n:11}
];
const EXTRA_VALS = [
  {ar:'10', n:10}, {ar:'9', n:9},
  {ar:'8', n:8},   {ar:'7', n:7}
];

function buildDeck(playerCount) {
  const extra = playerCount <= 4 ? 0
    : playerCount <= 6 ? 1
    : playerCount <= 8 ? 2
    : playerCount <= 10 ? 3 : 4;
  const vals = [...BASE_VALS, ...EXTRA_VALS.slice(0, extra)];
  const deck = [];
  for (const s of SUITS) for (const v of vals)
    deck.push({ suit:s, val:v.ar, num:v.n, color:SUIT_COLOR[s] });
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}

function evalHand(cards) {
  const cnt = {};
  cards.forEach(c => cnt[c.val] = (cnt[c.val]||0)+1);
  const vals = Object.values(cnt).sort((a,b) => b-a);
  const high = Math.max(...cards.map(c => c.num));
  if (vals[0]===4) return {rank:8, name:'أربعة متشابهة', high};
  if (vals[0]===3) return {rank:6, name:'ثلاثة متشابهة', high};
  if (vals[0]===2 && vals[1]===2) return {rank:4, name:'زوجان', high};
  if (vals[0]===2) return {rank:2, name:'زوج واحد', high};
  return {rank:0, name:'أعلى ورقة', high};
}

function cmpHand(a,b) {
  return a.rank !== b.rank ? a.rank-b.rank : a.high-b.high;
}

// ─── غرفة مليون ────────────────────────────────────────────
class Room {
  constructor(id, cfg, hostId, isTournament=false) {
    this.id = id; this.hostId = hostId;
    this.isTournament = isTournament;
    this.type = 'million';
    this.entryCost = cfg.entryCost || 0;
    this.cfg = cfg;
    this.seats = [];
    this.status = 'waiting';
    this.pot = 0; this.round = 0;
    this.timer = null; this.timeLeft = 0;
  }

  seat(p) { this.seats.push(p); }
  unseat(id) { this.seats = this.seats.filter(s => s.id !== id); }

  send(id, msg) {
    const s = this.seats.find(s => s.id === id);
    if (s && s.ws.readyState === WebSocket.OPEN)
      s.ws.send(JSON.stringify(msg));
  }
  bcast(msg, skip=null) {
    this.seats.forEach(s => {
      if (s.id !== skip && s.ws.readyState === WebSocket.OPEN)
        s.ws.send(JSON.stringify(msg));
    });
  }
  bcastAll(msg) { this.bcast(msg); }

  start() {
    this.status = 'playing';
    this.seats.forEach(s => { s.bal = this.cfg.startBal; s.status = 'in'; });
    this.bcastAll({type:'game_start', players: this.publicSeats()});
    this.newRound();
  }

  publicSeats() {
    return this.seats.map(s => ({
      id:s.id, name:s.name, bal:s.bal,
      status:s.status, avatar:s.avatar
    }));
  }

  newRound() {
    if (this.dead) return;          // غرفة فاضية: لا نكمل جولات للأبد
    this.round++;
    this.pot = 0;
    const active = this.seats.filter(s => s.status==='in');
    active.forEach(s => { s.bet=0; s.rs='wait'; s.cards=[]; });
    const deck = buildDeck(active.length);
    active.forEach((s,i) => { s.cards = deck.slice(i*4, i*4+4); });
    this.bcastAll({ type:'round_start', round:this.round, players: this.publicSeats() });
    active.forEach(s => this.send(s.id, {type:'your_cards', cards:s.cards}));
    this.advance();
  }

  waiting() { return this.seats.filter(s=>s.status==='in'&&s.rs==='wait'); }
  stillIn() { return this.seats.filter(s=>s.status==='in'&&s.rs!=='fold'); }

  advance() {
    const w = this.waiting();
    if (!w.length || this.stillIn().length<=1) { this.resolve(); return; }
    const cur = w[0];
    this.timeLeft = this.cfg.timer;
    this.bcastAll({type:'your_turn', pid:cur.id, name:cur.name, timeLeft:this.timeLeft});
    this.clearTimer();
    this.timer = setInterval(() => {
      this.timeLeft--;
      this.bcastAll({type:'tick', timeLeft:this.timeLeft});
      if (this.timeLeft <= 0) { this.clearTimer(); this.fold(cur.id, true); }
    }, 1000);
  }

  clearTimer() { if (this.timer) { clearInterval(this.timer); this.timer=null; } }

  bet(id, amt) {
    const s = this.seats.find(s=>s.id===id);
    if (!s||s.rs!=='wait') return;
    const a = Math.max(this.cfg.minBet, Math.min(amt, s.bal));
    this.clearTimer();
    s.bal -= a; s.bet = a; s.rs = 'bet'; this.pot += a;
    this.bcastAll({type:'did_bet', pid:id, amt:a, pot:this.pot, bal:s.bal});
    this.advance();
  }

  fold(id, auto=false) {
    const s = this.seats.find(s=>s.id===id);
    if (!s||s.rs!=='wait') return;
    this.clearTimer();
    s.rs = 'fold';
    this.bcastAll({type:'did_fold', pid:id, auto});
    this.advance();
  }

  resolve() {
    this.clearTimer();
    const bettors = this.seats.filter(s=>s.status==='in'&&s.rs==='bet');
    if (!bettors.length) { setTimeout(()=>this.newRound(),3000); return; }
    const evaled = bettors.map(s=>({...s, hand:evalHand(s.cards)}));
    evaled.sort((a,b)=>cmpHand(b.hand,a.hand));
    const top = evaled[0].hand;
    const winners = evaled.filter(s=>cmpHand(s.hand,top)===0);
    const share = Math.floor(this.pot/winners.length);
    winners.forEach(w=>{ const s=this.seats.find(s=>s.id===w.id); if(s) s.bal+=share; });
    this.bcastAll({
      type:'round_end',
      winners: winners.map(w=>({id:w.id,name:w.name,hand:w.hand.name,cards:w.cards})),
      allHands: evaled.map(p=>({id:p.id,name:p.name,hand:p.hand.name,cards:p.cards})),
      pot:this.pot, share,
      balances: this.seats.map(s=>({id:s.id,bal:s.bal}))
    });
    this.seats.forEach(s=>{
      if(s.bal<=0&&s.status==='in'){
        s.status='out';
        this.bcastAll({type:'player_out',pid:s.id,name:s.name});
      }
    });
    const gWinner = this.seats.find(s=>s.bal>=this.cfg.winTarget);
    const remaining = this.seats.filter(s=>s.status==='in');
    if (gWinner || remaining.length<=1) {
      const w = gWinner||remaining[0];
      setTimeout(()=>this.bcastAll({
        type:'game_over', wid:w.id, wname:w.name, wbal:w.bal,
        isTournament:this.isTournament, prize:this.entryCost*this.seats.length
      }), 3500);
    } else {
      setTimeout(()=>this.newRound(), 4000);
    }
  }
}

// ═══════════════════════════════════════════════════════════
//  WebSocket — اتصال موحّد
// ═══════════════════════════════════════════════════════════
wss.on('connection', ws => {
  const pid = 'p'+Date.now()+Math.random().toString(36).slice(2,6);
  const p = {id:pid, ws, rid:null, name:'لاعب', uid:null, q:Promise.resolve()};
  players.set(pid, p);
  ws.send(JSON.stringify({type:'hello',pid,stakes:!!(econ&&econ.enabled),stakeTiers:STAKES}));
  // رسائل كل لاعب تُنفَّذ بالترتيب (الخصم غير متزامن، ونبي الدخول والخروج يبقون مرتبين)
  const run = fn => { p.q = p.q.then(fn).catch(e => console.error(e)); };
  ws.on('message', raw => run(async () => { await handle(pid, JSON.parse(raw)); }));
  ws.on('close', () => run(async () => { await disconnect(pid); }));
});

// ═══════════════════════════════════════════════════════════
//  الاقتصاد — رسوم الدخول والجوائز (كوينز)
// ═══════════════════════════════════════════════════════════
const sendTo = (p, obj) => { if (p && p.ws.readyState === WebSocket.OPEN) p.ws.send(JSON.stringify(obj)); };
const errTo = (p, msg) => sendTo(p, {type:'err', msg});

async function doAuth(p, msg) {
  if (!econ || !econ.enabled) { sendTo(p, {type:'auth_ok', uid:null, stakes:false}); return; }
  try {
    p.uid = await econ.verify(msg.token);
    sendTo(p, {type:'auth_ok', uid:p.uid, stakes:true, coins: await econ.balance(p.uid)});
  } catch (e) {
    p.uid = null;
    sendTo(p, {type:'auth_fail', msg:'تعذّر التحقق من حسابك، سجّل دخولك من جديد'});
  }
}

// يعطي الغرفة خاصية الرسوم ويربطها بتسوية النتيجة
function armStakeRoom(room, stake) {
  room.stake = stake; room.paid = {}; room.settled = false;
  const minSeats = room.type === 'tonj' ? 2 : 2;
  const origStart = room.start.bind(room);
  // لو انسحب أحد أثناء العدّ التنازلي لا نبدأ بغرفة ناقصة
  room.start = () => { if (room.status !== 'waiting' || room.seats.length < minSeats) return; origStart(); };
  const origBcast = room.bcastAll.bind(room);
  room.bcastAll = msg => {
    if (msg && (msg.type === 'game_over' || msg.type === 'tonj_game_over') && !room.settled) {
      msg = settleRoom(room, msg);
    }
    origBcast(msg);
  };
}

// تسوية المباراة (مرة واحدة): الفائز يأخذ مجموع الرسوم − 10%، والتعادل يرد الرسوم
function settleRoom(room, msg) {
  room.settled = true; room.status = 'over';
  const entries = Object.entries(room.paid);            // [pid, uid]
  const pot = entries.length * room.stake;
  const out = Object.assign({}, msg, {stake: room.stake});
  const gameId = room.type;
  const winnerUid = msg.wid ? room.paid[msg.wid] : null;
  if (!msg.wid || !winnerUid) {
    out.coinDraw = true;
    entries.forEach(([pid, uid]) => finishPayout(room, pid, uid, room.stake, 'draw', gameId));
  } else {
    const prize = econ.prizeOf(pot);
    out.coinPrize = prize; out.coinPot = pot;
    entries.forEach(([pid, uid]) => {
      if (pid === msg.wid) finishPayout(room, pid, uid, prize, 'win', gameId);
      else finishPayout(room, pid, uid, 0, 'lose', gameId);
    });
  }
  room.paid = {};
  return out;
}

async function finishPayout(room, pid, uid, amount, result, gameId) {
  const stake = room.stake;
  try {
    let coins = null;
    if (amount > 0) coins = await econ.credit(uid, amount);
    await econ.escrowClear(room.id, uid);
    await econ.log(uid, {
      game: gameId, bet: stake, isWin: result === 'win',
      profit: result === 'win' ? amount - stake : (result === 'draw' ? 0 : -stake), stake: true
    });
    const pl = players.get(pid);
    if (pl && coins !== null) sendTo(pl, {type:'wallet', coins});
  } catch (e) {
    console.error('تسوية فاشلة', room.id, uid, result, amount, e.message);   // الأمانة تبقى في escrow وتُرد عند الإقلاع
  }
}

// رد رسوم لاعب (انسحب قبل البداية)
async function refundPlayer(room, pid) {
  const uid = room.paid && room.paid[pid];
  if (!uid) return;
  delete room.paid[pid];
  try {
    const coins = await econ.credit(uid, room.stake);
    await econ.escrowClear(room.id, uid);
    const pl = players.get(pid);
    if (pl) sendTo(pl, {type:'wallet', coins});
  } catch (e) { console.error('رد فاشل', room.id, uid, e.message); }
}

// الدخول (إنشاء/انضمام) مع الرسوم. يرجع true لو انتهى التعامل مع الرسالة.
async function enterRoom(pid, p, msg, isCreate) {
  let room = null, stake;
  if (isCreate) stake = Math.floor(Number(msg.stake) || 0);
  else { room = rooms.get(msg.rid); stake = (room && room.stake) || 0; }

  if (!STAKES.includes(stake)) { errTo(p, 'مبلغ الدخول غير مسموح'); return true; }

  if (stake > 0) {
    if (!econ || !econ.enabled) { errTo(p, 'مباريات الكوينز غير مفعّلة حاليًا'); return true; }
    if (!p.uid) { errTo(p, 'سجّل دخولك لتلعب بالكوينز'); return true; }
    const old = rooms.get(p.rid);
    if (old && old.stake && !old.settled && old.status !== 'over') { errTo(p, 'أنت داخل مباراة أخرى'); return true; }
    if (!isCreate) {
      if (!room) { errTo(p, 'الغرفة غير موجودة'); return true; }
      if (room.status !== 'waiting') { errTo(p, 'اللعبة بدأت'); return true; }
      if (Object.values(room.paid).includes(p.uid)) { errTo(p, 'أنت داخل هالغرفة من جهاز ثاني'); return true; }
    }
    const left = await econ.charge(p.uid, stake);
    if (left === null) { errTo(p, 'رصيدك ما يكفي لهذا المبلغ'); return true; }
    sendTo(p, {type:'wallet', coins:left});
  }

  const before = p.rid;
  try { coreHandle(pid, msg); }                 // المنطق القديم (متزامن) كما هو
  catch (e) {
    console.error(e);
    if (stake > 0) { try { sendTo(p, {type:'wallet', coins: await econ.credit(p.uid, stake)}); } catch (e2) { console.error(e2); } }
    errTo(p, 'تعذّر إنشاء الغرفة'); return true;
  }
  room = rooms.get(p.rid);
  const seated = !!room && p.rid !== before && room.seats.some(s => s.id === pid);

  if (isCreate && seated) room.private = !!msg.private;
  if (stake > 0) {
    if (!seated) {                               // ما انجلس (غرفة امتلأت أو بدأت) → رد الرسوم
      try { sendTo(p, {type:'wallet', coins: await econ.credit(p.uid, stake)}); } catch (e) { console.error(e); }
      return true;
    }
    if (isCreate) armStakeRoom(room, stake);
    room.paid[pid] = p.uid;
    try { await econ.escrowSet(room.id, p.uid, stake); } catch (e) { console.error('escrow', e.message); }
  }
  return true;
}

// ─── الصوت الجماعي (أي لعبة): السيرفر يمرّر إشارات WebRTC فقط، والصوت نفسه يمشي بين اللاعبين ───
// اللاعب الجديد يرسل العروض للموجودين (الموجود ينتظر) فما يصير تعارض في الاتصال
function voicePeers(room, except) {
  return room.seats.map(s => s.id).filter(id => id !== except && players.get(id) && players.get(id).voice);
}
function voiceLeave(pid, p, room) {
  if (!p.voice) return;
  p.voice = false;
  if (room) voicePeers(room, pid).forEach(id => sendTo(players.get(id), {type:'voice_leave', pid}));
}
function voiceHandle(pid, p, msg) {
  const room = rooms.get(p.rid);
  if (!room) return;
  if (msg.type === 'voice') {
    if (!msg.on) { voiceLeave(pid, p, room); return; }
    if (p.voice) return;
    p.voice = true;
    const peers = voicePeers(room, pid);
    sendTo(p, {type:'voice_peers', peers});
    peers.forEach(id => sendTo(players.get(id), {type:'voice_join', pid}));
    return;
  }
  const t = players.get(String(msg.to || ''));
  if (!p.voice || !t || !t.voice || t.rid !== p.rid) return;
  if (JSON.stringify(msg.data || {}).length > 8000) return;
  sendTo(t, {type:'rtc', from:pid, data:msg.data});
}

// بحث سريع: ينضم لغرفة مفتوحة بنفس المبلغ أو ينشئ غرفة جديدة
async function quickMatch(pid, p, msg) {
  const game = msg.game === 'tonj' ? 'tonj' : 'million';
  const stake = Math.floor(Number(msg.stake) || 0);
  let found = null;
  rooms.forEach((r, id) => {
    if (found || r.type !== game || r.status !== 'waiting' || r.private) return;
    if ((r.stake || 0) !== stake) return;
    if (r.seats.length >= (game === 'tonj' ? 2 : r.cfg.maxPlayers)) return;
    if (stake > 0 && p.uid && Object.values(r.paid || {}).includes(p.uid)) return;
    found = id;
  });
  if (found) {
    return enterRoom(pid, p, {type: game === 'tonj' ? 'tonj_join_room' : 'join_room', rid: found, avatar: msg.avatar}, false);
  }
  const create = game === 'tonj'
    ? {type:'tonj_create_room', stake, avatar: msg.avatar}
    : {type:'create_room', stake, avatar: msg.avatar, maxPlayers: 4};
  return enterRoom(pid, p, create, true);
}

// خروج صريح من غرفة (قبل البداية يرجع الرسوم)
async function leaveRoom(pid, p) {
  const room = rooms.get(p.rid);
  if (!room) return;
  await detach(pid, p, room);
  p.rid = null;
}

async function handle(pid, msg) {
  const p = players.get(pid);
  if (!p) return;
  if (msg.type === 'voice' || msg.type === 'rtc') return voiceHandle(pid, p, msg);
  if (msg.type === 'auth') return doAuth(p, msg);
  if (msg.type === 'quick') return quickMatch(pid, p, msg);
  if (msg.type === 'leave_room') return leaveRoom(pid, p);
  if (msg.type === 'tonj_rooms_list') {          // قائمة طنج: بدون الغرف الخاصة ومع مبلغ الدخول
    const list = [];
    rooms.forEach((r, id) => {
      if (r.type === 'tonj' && r.status === 'waiting' && !r.private) list.push({ id, count: r.seats.length, max: 2, stake: r.stake || 0 });
    });
    sendTo(p, { type: 'tonj_rooms', list });
    return;
  }
  if (msg.type === 'create_room' || msg.type === 'tonj_create_room') return enterRoom(pid, p, msg, true);
  if (msg.type === 'join_room' || msg.type === 'tonj_join_room') return enterRoom(pid, p, msg, false);
  return coreHandle(pid, msg);
}

function coreHandle(pid, msg) {
  const p = players.get(pid);
  if (!p) return;

  if (msg.type==='set_name') { p.name=msg.name.slice(0,16); return; }

  if (msg.type==='chat') {
    const room = rooms.get(p.rid);
    if (room) room.bcastAll({ type:'chat_msg', name:p.name, text:String(msg.text||'').slice(0,80), av:msg.av||'😊' });
    return;
  }

  // ── تفويض رسائل طنج لموديول منفصل ──
  if (msg.type.startsWith('tonj_')) {
    if (Tonj) Tonj.handleTonjMessage(pid, p, msg, rooms);
    else p.ws.send(JSON.stringify({type:'err',msg:'لعبة طنج غير متاحة الحين'}));
    return;
  }

  // ── تفويض رسائل تحدّي الدقيقة ──
  if (msg.type.startsWith('minute_')) {
    if (Minute) Minute.handleMinuteMessage(pid, p, msg, rooms);
    else p.ws.send(JSON.stringify({type:'err',msg:'لعبة تحدّي الدقيقة غير متاحة الحين'}));
    return;
  }

  // ── مليون ──
  if (msg.type==='create_room') {
    const rid='R'+Math.random().toString(36).slice(2,6).toUpperCase();
    const cfg={
      maxPlayers:+msg.maxPlayers||4,
      startBal:+msg.startBal||100000,
      winTarget:+msg.winTarget||1000000,
      minBet:+msg.minBet||1000,
      timer:+msg.timer||15,
      entryCost:+msg.entryCost||0
    };
    const room=new Room(rid,cfg,pid,!!msg.isTournament);
    rooms.set(rid,room);
    room.seat({id:pid,name:p.name,bal:cfg.startBal,cards:[],bet:0,rs:'wait',status:'in',ws:p.ws,avatar:msg.avatar||'😊'});
    p.rid=rid;
    p.ws.send(JSON.stringify({type:'room_created',rid,cfg,players:room.publicSeats(),isHost:true}));
    return;
  }

  if (msg.type==='join_room') {
    const room=rooms.get(msg.rid);
    if(!room){p.ws.send(JSON.stringify({type:'err',msg:'الغرفة غير موجودة'}));return;}
    if(room.status!=='waiting'){p.ws.send(JSON.stringify({type:'err',msg:'اللعبة بدأت'}));return;}
    if(room.seats.length>=room.cfg.maxPlayers){p.ws.send(JSON.stringify({type:'err',msg:'الغرفة ممتلئة'}));return;}
    room.seat({id:pid,name:p.name,bal:room.cfg.startBal,cards:[],bet:0,rs:'wait',status:'in',ws:p.ws,avatar:msg.avatar||'😊'});
    p.rid=msg.rid;
    room.bcast({type:'player_joined',pid,name:p.name,avatar:msg.avatar||'😊',players:room.publicSeats()},pid);
    p.ws.send(JSON.stringify({type:'joined',rid:msg.rid,cfg:room.cfg,players:room.publicSeats(),isHost:false}));
    if(room.seats.length>=room.cfg.maxPlayers){ room.bcastAll({type:'starting',cd:3}); setTimeout(()=>room.start(),3000); }
    return;
  }

  if (msg.type==='start') {
    const room=rooms.get(p.rid);
    if(!room||room.hostId!==pid)return;
    if(room.seats.length<4){p.ws.send(JSON.stringify({type:'err',msg:'تحتاج 4 لاعبين على الأقل'}));return;}
    room.bcastAll({type:'starting',cd:3});
    setTimeout(()=>room.start(),3000);
    return;
  }

  if (msg.type==='bet') { const room=rooms.get(p.rid); if(room) room.bet(pid,+msg.amt); return; }
  if (msg.type==='fold') { const room=rooms.get(p.rid); if(room) room.fold(pid); return; }

  if (msg.type==='rooms_list') {
    const list=[];
    rooms.forEach((r,id)=>{
      if(r.type==='million'&&r.status==='waiting'&&!r.private)
        list.push({id,count:r.seats.length,max:r.cfg.maxPlayers,minBet:r.cfg.minBet,isTournament:r.isTournament,entryCost:r.entryCost,stake:r.stake||0});
    });
    p.ws.send(JSON.stringify({type:'rooms',list}));
    return;
  }
}

// فصل لاعب عن غرفته: رد الرسوم لو ما بدأت، تفويض طنج/دقيقة، وتنظيف الغرفة
async function detach(pid, p, room) {
  voiceLeave(pid, p, room);
  if (Tonj && room.type==='tonj') Tonj.handleTonjDisconnect(pid, p, room);
  if (Minute && room.type==='minute') { try { Minute.handleMinuteDisconnect(pid, p, room); } catch(e) { console.error(e); } }
  const refund = room.stake && room.status === 'waiting' && !room.settled ? refundPlayer(room, pid) : null;
  room.unseat(pid);
  if (room.hostId === pid && room.seats.length) room.hostId = room.seats[0].id;   // الغرفة ما تعلق بدون مضيف
  room.bcast({type:'player_left',pid,name:p.name});
  if (!room.seats.length) {
    if (room.clearTimer) room.clearTimer();
    room.dead = true;
    // كل اللاعبين طلعوا والرسوم لسا محجوزة (مباراة بدأت ولا انتهت) → نردها للجميع
    if (room.stake && !room.settled) {
      room.settled = true;
      const rest = Object.entries(room.paid || {});
      room.paid = {};
      rest.forEach(([pp, uid]) => finishPayout(room, pp, uid, room.stake, 'draw', room.type));
    }
    rooms.delete(room.id);
  }
  if (refund) await refund;
}

async function disconnect(pid) {
  const p=players.get(pid);
  if(p?.rid){
    const room=rooms.get(p.rid);
    if(room) await detach(pid, p, room);
  }
  players.delete(pid);
}

if (econ && econ.enabled) {
  // نقل الأرصدة القديمة للمحافظ أولًا، ثم رد الرسوم العالقة
  (walletApi ? walletApi.migrate() : Promise.resolve()).catch(e => console.error('migrate', e.message))
    .then(() => econ.recover()).catch(e => console.error('recover', e.message));
}

const PORT = process.env.PORT||3001;
server.listen(PORT,()=>console.log(`✓ سيرفر BEE شغال على البورت ${PORT}`));
