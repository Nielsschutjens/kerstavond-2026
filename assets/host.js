/* =========================================================
   Host-scherm: de host is de baas over de spelstatus.
   ========================================================= */
'use strict';

// host.html?test=poort speelt alleen de vragen met dat woord erin, los van het echte spel
const TEST = (new URLSearchParams(location.search).get('test') || '').trim().toLowerCase();
const SAVE_KEY = TEST ? 'kerstquiz-host-test' : 'kerstquiz-host';
const INTRO_MS = 4000;
const UITLEG_MS = 9000; // eerst even uitleg over de punten, bij elke vraag behalve gewone vragen met vier antwoorden
const UITLEG = {
  zoom: [['🔍', 'De foto begint heel dichtbij en zoomt langzaam uit'], ['⚡', 'Hoe sneller je het goed hebt, hoe meer punten'], ['☝️', 'Je hebt maar één kans, dus gok niet te snel!']],
  vote: [['🗳️', 'Stem op je telefoon op iemand uit de groep'], ['🏆', 'De 5 namen met de meeste stemmen leveren punten op'], ['💰', 'Hoe hoger jouw keuze eindigt, hoe meer punten']],
  typen: [['✍️', 'Typ zelf het antwoord op je telefoon'], ['😉', 'Spelfouten mogen, maar je hebt één kans'], ['⚡', 'Hoe sneller je het goed hebt, hoe meer punten']],
  schat: [['🤔', 'Schat het getal en typ het op je telefoon'], ['🎯', 'Hoe dichterbij, hoe meer punten'], ['🐢', 'Snelheid telt niet, dus denk rustig na']],
  kaart: [['📍', 'Prik de plek op de kaart op je telefoon'], ['🎯', 'Hoe dichterbij, hoe meer punten'], ['🐢', 'Snelheid telt niet, dus zoom gerust in']],
  som: [['🧮', 'Reken het uit en typ het op je telefoon'], ['✅', 'Alleen precies goed levert punten op'], ['⚡', 'Hoe sneller je het goed hebt, hoe meer punten']],
};
const soortOf = (q) => (q.zoom ? 'zoom' : q.vote ? 'vote' : q.map ? 'kaart' : q.txt ? 'typen' : q.est ? (q.est.exact ? 'som' : 'schat') : 'gewoon');
const uitlegOf = (q) => UITLEG[soortOf(q)] || null;
const introMs = (q) => (uitlegOf(q) ? UITLEG_MS : INTRO_MS);
const tabId = uid();

let sb = null;
let channel = null;
let data = null;           // vragen.json
let game = null;           // volledige spelstatus (alleen hier)
let online = new Map();    // spelers die nu verbonden zijn: id -> naam
let ticker = null;
let phaseTimer = null;
let stateTimer = null;
let lastSec = null;
let podiumToken = 0;

/* ---------- opbouw ---------- */
injectDoodleDefs();
$('#garland').innerHTML = garlandSVG();
addSnow(12);
mountMascot($('.mascot-start'), 'think');
$('.mascot-start').style.width = '8em';
mountMascot($('#m-lobby'), 'happy');
// Kwibus aaien = gek geluidje
$('#m-lobby').addEventListener('click', () => { Sound.unlock(); Sound.funny(); setMood($('#m-lobby'), 'cheer'); setTimeout(() => setMood($('#m-lobby'), 'happy'), 900); });
mountMascot($('#m-intro'), 'think');
mountMascot($('#m-board'), 'idle');
mountMascot($('#m-podium'), 'idle');
$('#q-center').innerHTML = `
  <figure class="photo-card" id="q-photo" hidden><div class="pc-pic"><img alt=""><video muted playsinline preload="auto" hidden></video></div></figure>
  <div class="mascot-wrap" id="q-think"><div id="m-q"></div><div class="bubble" id="b-q">Hmm… 🤔</div></div>
  <div class="chart" id="chart" hidden></div>`;
mountMascot($('#m-q'), 'think');
// Kwibus staat bij elke foto op de hoek van het fotokaartje
// filmpjes lopen in een lus vanaf 'fotostart' (zo sla je bijv. een titelkaart over)
for (const v of $$('.photo-card video')) {
  v.addEventListener('loadedmetadata', () => { const s = +v.dataset.start || 0; if (s && v.currentTime < s) v.currentTime = s; });
  v.addEventListener('ended', () => { v.currentTime = +v.dataset.start || 0; v.play().catch(() => {}); });
}

/* ---------- hulpjes ---------- */
function show(id) {
  $$('.screen').forEach((s) => s.classList.toggle('on', s.id === id));
}
function save() {
  if (!game) return;
  game.updatedAt = Date.now();
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(game)); } catch (e) { /* vol? jammer */ }
}
function loadSaved() {
  try { return JSON.parse(localStorage.getItem(SAVE_KEY) || 'null'); } catch (e) { return null; }
}
function playerList() {
  return Object.values(game.players);
}
function ranking() {
  const list = playerList().slice().sort((a, b) => b.score - a.score || a.joinedAt - b.joinedAt);
  list.forEach((p, i) => { p.rank = (i > 0 && list[i - 1].score === p.score) ? list[i - 1].rank : i + 1; });
  return list;
}
function clearTimers() {
  clearInterval(ticker); ticker = null;
  clearTimeout(phaseTimer); phaseTimer = null;
}
function setStartMsg(title, msg, buttons = '') {
  show('s-start');
  $('#start-card').innerHTML = `<h2>${title}</h2><p>${msg}</p>${buttons}`;
}

/* ---------- realtime ---------- */
function sendState(now = false) {
  if (!channel || !game) return;
  clearTimeout(stateTimer);
  const go = () => {
    game.seq = (game.seq || 0) + 1;
    channel.send({ type: 'broadcast', event: 'state', payload: publicState() });
  };
  if (now) go(); else stateTimer = setTimeout(go, 150);
}
function limitOf(q) { return (q && q.limit) || game.timeLimit; }
function publicState() {
  const ranked = ranking();
  const s = {
    gid: game.id, seq: game.seq, phase: game.phase, qi: game.qi,
    qn: game.questions.length || game.count, tl: limitOf(game.questions[game.qi]),
    pl: ranked.map((p) => [p.id, p.name, p.score, p.streak, p.rank]),
  };
  const now = Date.now();
  const est = game.questions[game.qi]?.est;
  if (est) s.est = est; // inschattingsvraag: de telefoon toont een invulveld
  if (game.questions[game.qi]?.txt) s.txt = 1; // de telefoon toont een veld om een woord te typen
  if (game.questions[game.qi]?.vote) s.vote = 1; // stemvraag: de telefoon toont de namen van alle spelers
  if (game.questions[game.qi]?.map) s.map = game.questions[game.qi].map; // kaartvraag: de telefoon toont een kaart om op te prikken
  if (game.phase === 'intro') s.rem = Math.max(0, game.introEndsAt - now);
  if (game.phase === 'question') {
    s.rem = Math.max(0, game.qDeadline - now);
    s.ans = playerList().filter((p) => p.answers[game.qi]).map((p) => p.id);
  }
  if (game.phase === 'reveal' || game.phase === 'board') {
    s.cor = game.questions[game.qi].correct;
    s.res = {};
    for (const p of playerList()) {
      const a = p.answers[game.qi];
      if (a) s.res[p.id] = [a.ok ? 1 : 0, a.pts, a.c];
    }
    s.lead = game.phase === 'board' ? boardLead() : game.lead;
    s.last = game.qi >= game.questions.length - 1;
  }
  if (game.phase === 'podium') s.step = game.podiumStep;
  return s;
}
function connect(pin, checkCollision) {
  return new Promise((resolve) => {
    let done = false;
    const finish = (v) => { if (!done) { done = true; resolve(v); } };
    setTimeout(() => finish(null), 12000);
    online = new Map();
    const ch = sb.channel(CONFIG.channelPrefix + pin, {
      config: { broadcast: { self: false, ack: false }, presence: { key: 'host-' + tabId } },
    });
    channel = ch;
    ch.on('presence', { event: 'sync' }, onPresence);
    ch.on('broadcast', { event: 'join' }, ({ payload }) => onJoin(payload || {}));
    ch.on('broadcast', { event: 'hello' }, () => sendState());
    ch.on('broadcast', { event: 'answer' }, ({ payload }) => onAnswer(payload || {}));
    ch.subscribe(async (status) => {
      if (status === 'SUBSCRIBED') {
        if (!done && checkCollision) {
          await sleep(1300);
          const other = Object.values(ch.presenceState()).flat().some((m) => m.role === 'host' && m.gid !== game.id);
          if (other) { channel = null; await sb.removeChannel(ch); finish(false); return; }
        }
        await ch.track({ role: 'host', gid: game.id });
        finish(true);
        sendState(true); // iedereen (opnieuw) bijpraten
      }
    });
  });
}
function onPresence() {
  if (!channel || !game) return;
  const now = new Map();
  for (const metas of Object.values(channel.presenceState())) {
    for (const m of metas) {
      if (m.role === 'player' && m.id && !game.kicked[m.id]) {
        now.set(m.id, m.name);
        if (!game.players[m.id] && m.name) { addPlayer(m.id, m.name); sendState(); }
      }
    }
  }
  online = now;
  renderPlayers();
  updateChips();
  if (game.phase === 'question') checkAllAnswered();
}
function nameTaken(name, id) {
  const n = name.toLowerCase();
  return playerList().some((p) => p.id !== id && p.name.toLowerCase() === n);
}
function addPlayer(id, rawName) {
  if (game.kicked[id]) return null;
  let name = cleanName(rawName);
  if (!name) { let tries = 0; do { name = randomNickname(); } while (nameTaken(name, id) && ++tries < 50); }
  if (nameTaken(name, id)) {
    // elke naam maar één keer: de telefoon vraagt dan om een andere naam
    channel?.send({ type: 'broadcast', event: 'taken', payload: { id, name } });
    return null;
  }
  const existing = game.players[id];
  if (existing) { existing.name = name; return existing; }
  const p = { id, name, score: 0, streak: 0, best: 0, answers: {}, joinedAt: Date.now() };
  game.players[id] = p;
  Sound.funny(); // nieuwe speler: willekeurig grappig geluidje
  if (game.phase === 'lobby') setMood($('#m-lobby'), 'cheer');
  save();
  return p;
}
function onJoin({ id, name }) {
  if (!id) return;
  if (game.kicked[id]) { channel.send({ type: 'broadcast', event: 'kick', payload: { id } }); return; }
  addPlayer(id, name);
  renderPlayers();
  updateChips();
  sendState();
}
function onAnswer({ id, name, q, c }) {
  if (!id || game.phase !== 'question' || q !== game.qi) return;
  let p = game.players[id];
  if (!p) { p = addPlayer(id, name); if (!p) return; }
  const ack = () => channel.send({ type: 'broadcast', event: 'ack', payload: { id, q } });
  if (p.answers[q]) { ack(); return; }
  const { est, vote, map, txt, mild } = game.questions[q];
  if (txt) c = typeof c === 'string' ? c.replace(/\s+/g, ' ').trim().slice(0, 40) : '';
  else if (!vote && !map) c = Number(c);
  if (txt ? !c : map ? !(Array.isArray(c) && c.length === 2 && c.every((v) => Number.isInteger(v) && v >= 0 && v <= 1000)) : vote ? !(typeof c === 'string' && Object.hasOwn(game.players, c)) : est ? !(Number.isInteger(c) && c >= 0 && c <= 999999999) : !(c >= 0 && c <= 3)) return;
  const limit = limitOf(game.questions[q]) * 1000;
  const elapsed = Math.max(0, Date.now() - game.qStart);
  if (elapsed > limit + 1500) return;
  const ok = txt ? wordOk(c, txt) || wordLike(c, mild || []) : !vote && !map && (!est || est.exact) && c === game.questions[q].correct; // inschatting: punten volgen als iedereen klaar is (scoreEstimates)
  const pts = ok ? Math.round(1000 * (1 - 0.5 * Math.min(elapsed, limit) / limit)) : 0;
  p.answers[q] = { c, ok, pts, ms: elapsed };
  ack();
  Sound.click();
  showAnswerCount();
  save();
  checkAllAnswered();
}
function showAnswerCount() {
  $('#ans-count').textContent = playerList().filter((x) => x.answers[game.qi]).length;
}
function checkAllAnswered() {
  const ids = [...online.keys()].filter((id) => game.players[id]);
  if (ids.length === 0) return;
  if (ids.every((id) => game.players[id].answers[game.qi])) {
    clearTimeout(phaseTimer);
    phaseTimer = setTimeout(endQuestion, 700);
  }
}

/* ---------- spelverloop ---------- */
async function newGame() {
  clearTimers();
  podiumToken++;
  Sound.stopMusic();
  if (channel) { const old = channel; channel = null; await sb.removeChannel(old); }
  game = {
    id: uid(), pin: null, createdAt: Date.now(), title: data.titel || 'Kerstavond Quiz',
    timeLimit: Number(data.tijdPerVraag) || 20, count: data.vragen.length,
    phase: 'lobby', questions: [], qi: -1, players: {}, kicked: {},
    lead: null, prevRanks: {}, podiumStep: 0, seq: 0,
  };
  setStartMsg('Even de kerstlampjes aanzetten…', 'Een spel aanmaken ✨');
  for (let attempt = 0; attempt < 6; attempt++) {
    const pin = String(10000 + Math.floor(Math.random() * 90000));
    game.pin = pin;
    const ok = await connect(pin, true);
    if (ok === true) { save(); showLobby(); return; }
    if (ok === null) break;
  }
  setStartMsg('Oeps, geen verbinding 😬', 'Kon geen verbinding maken met de live-server. Check je internet en probeer het opnieuw.',
    '<button class="btn" onclick="location.reload()">Opnieuw proberen</button>');
}
async function resumeGame(saved) {
  game = saved;
  game.kicked = game.kicked || {};
  setStartMsg('Welkom terug! 🎄', `Spel ${game.pin} wordt hervat…`);
  const ok = await connect(game.pin, false);
  if (!ok) {
    setStartMsg('Oeps, geen verbinding 😬', 'Kon geen verbinding maken met de live-server.', '<button class="btn" onclick="location.reload()">Opnieuw proberen</button>');
    return;
  }
  switch (game.phase) {
    case 'intro': startAnswering(); break;
    case 'question':
      if (Date.now() < game.qDeadline) { renderQ(); Sound.startMusic(); runTimer(); } else endQuestion();
      break;
    case 'reveal': renderQ(); break;
    case 'board': renderBoard(false); break;
    case 'podium': renderPodium(game.podiumStep >= 3); break; // na verversen verder waar je was
    default: showLobby();
  }
  sendState(true);
}
const isVideo = (src) => /\.(webm|mp4)$/i.test(src || '');
function preload(src) {
  if (!isVideo(src)) { new Image().src = src; return; }
  const v = document.createElement('video'); v.preload = 'auto'; v.muted = true; v.src = src;
}
/* Husselt de vragen, maar verdeelt de inschattingsvragen gelijk over de quiz
   (nooit als eerste of laatste, zolang er genoeg gewone vragen zijn).
   Een vraag met een vaste 'plek' (bijv. 5) komt altijd op die plek. */
/* Vaste plekken (plek in vragen.json) blijven staan, de rest is elke keer anders. Van 300 keer husselen
   nemen we de volgorde waarin het minst vaak twee vragen over hetzelfde onderwerp na elkaar komen. */
function mixQuestions(list) {
  const topic = (q) => (q.categorie || '').split(' ·')[0];
  const clash = (l) => l.reduce((n, q, i) => n + (i > 0 && topic(q) === topic(l[i - 1]) ? 3 : 0) + (i > 1 && topic(q) === topic(l[i - 2]) ? 1 : 0), 0);
  let best = mixOnce(list), min = clash(best);
  for (let k = 0; k < 300 && min; k++) { const l = mixOnce(list), c = clash(l); if (c < min) { best = l; min = c; } }
  return best;
}
function mixOnce(list) {
  const isEst = (q) => q.soort === 'inschatting';
  const fixed = list.filter((q) => q.plek > 0).sort((a, b) => a.plek - b.plek);
  const rest = list.filter((q) => !(q.plek > 0));
  const normal = shuffle(rest.filter((q) => !isEst(q)));
  const est = shuffle(rest.filter(isEst));
  const out = [];
  let e = 0;
  normal.forEach((q, i) => {
    out.push(q);
    while (e < est.length && (i + 1) >= Math.round(((e + 1) * normal.length) / (est.length + 1))) out.push(est[e++]);
  });
  out.push(...est.slice(e));
  for (const q of fixed) out.splice(q.plek - 1, 0, q);
  return out;
}
function startGame() {
  if (game.phase !== 'lobby' || playerList().length === 0) return;
  Sound.unlock();
  // altijd alle vragen uit 'vragen', in een willekeurige volgorde
  game.questions = mixQuestions(data.vragen).map((q) => {
    const exact = q.soort === 'invullen'; // zelf invullen, maar alleen precies goed telt
    const isEst = exact || q.soort === 'inschatting'; // zelf een getal invullen, dus geen vier antwoorden
    const vote = q.soort === 'stemmen'; // stem op een speler, de meeste stemmen is goed
    const map = q.soort === 'kaart' ? q.kaart || 'nederland' : ''; // prik de plek op de kaart (zie MAPS in common.js)
    const txt = q.soort === 'typen' ? [q.goed, ...(q.ookgoed || [])] : null; // zelf een woord typen, spelfouten mogen
    const opts = isEst || vote || map || txt ? [] : shuffle([q.goed, ...q.fout]);
    if (q.afbeelding) preload(q.afbeelding); // alvast laden
    if (q.antwoordfoto) preload(q.antwoordfoto);
    return { text: q.vraag, cat: q.categorie || '', fact: q.weetje || '', img: q.afbeelding || '', after: q.antwoordfoto || '',
      fit: q.fotopas || '', bg: q.fotoachtergrond || '', focus: q.fotofocus || '', start: +q.fotostart || 0, kwibus: !!q.kwibusopfoto, answers: opts, vote, map, place: q.naam || '', txt, mild: q.mild || null, zoom: Number(q.zoom) || 0, zoomFor: Number(q.zoomduur) || 0.8, wide: !!q.fotobreed, zoomAt: q.zoomplek || '50% 50%', correct: txt ? q.goed : map ? toMap(q.plaats, MAPS[map]) : vote ? [] : isEst ? Number(q.goed) : opts.indexOf(q.goed),
      est: isEst ? { unit: q.eenheid || '', year: !!q.jaartal, exact, tip: q.tip || '' } : null, limit: Number(q.tijd) || (isEst || txt ? Number(data.tijdPerInschatting) || 30 : 0) };
  });
  for (const p of playerList()) { p.score = 0; p.streak = 0; p.best = 0; p.answers = {}; }
  game.qi = -1;
  game.lead = null;
  game.boardSnap = { leaders: [], players: {} }; // stand bij de vorige tussenstand
  game.boardPrev = null;
  Sound.sleigh();
  nextQuestion();
}
function nextQuestion() {
  clearTimers();
  game.qi++;
  if (game.qi >= game.questions.length) { startPodium(); return; }
  game.phase = 'intro';
  game.introEndsAt = Date.now() + introMs(game.questions[game.qi]);
  save();
  sendState(true);
  renderQ();
  Sound.whoosh();
  phaseTimer = setTimeout(startAnswering, introMs(game.questions[game.qi]));
}
function startAnswering() {
  clearTimers();
  game.phase = 'question';
  game.qStart = Date.now();
  game.qDeadline = game.qStart + limitOf(game.questions[game.qi]) * 1000;
  save();
  sendState(true);
  renderQ();
  Sound.startMusic();
  runTimer();
}
function runTimer() {
  lastSec = null;
  const limit = limitOf(game.questions[game.qi]) * 1000;
  const tick = () => {
    const rem = Math.max(0, game.qDeadline - Date.now());
    const sec = Math.ceil(rem / 1000);
    $('#timer-num').textContent = sec;
    $('#timer-fg').style.strokeDashoffset = String(100 * (1 - rem / limit));
    $('#timer').classList.toggle('urgent', sec <= 5);
    if (sec !== lastSec) {
      lastSec = sec;
    }
    if (rem <= 0) endQuestion();
  };
  tick();
  ticker = setInterval(tick, 100);
}
/* Punten bij een inschatting: alleen hoe dichtbij je zit telt, snelheid niet.
   Precies goed = 1000. Wie er even ver naast zit als de middelste speler (mediaan) krijgt 500,
   twee keer zo ver = 63, half zo ver = 841. Zo telt elke vraag even zwaar, of het nu om 40 tanden
   of 18.000 kerstmannen gaat, en verpest één rare gok het niet voor de rest. */
function scoreEstimates(q, qi) {
  const list = playerList().map((p) => p.answers[qi]).filter(Boolean);
  for (const a of list) {
    if (q.map) { a.dist = mapDist(a.c, q.correct, MAPS[q.map]); a.diff = Math.max(0, a.dist - MAPS[q.map].raak); }
    else a.diff = estDiff(a.c, q.correct);
  }
  const median = (v) => { const s = v.slice().sort((x, y) => x - y), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
  const all = list.map((a) => a.diff), wrong = all.filter((d) => d > 0);
  const mid = wrong.length ? (median(all) || median(wrong)) : 1;
  for (const a of list) a.pts = Math.round(1000 * 0.5 ** ((a.diff / mid) ** 2)); // kwadraat: zo maakt deze vraag evenveel verschil als een gewone
}
/* Stemvraag: wie op de naam met de meeste stemmen stemde, krijgt 800 punten (zoveel levert een goed antwoord op een gewone vraag gemiddeld op). Bij gelijkspel tellen alle winnaars. */
function countVotes(qi) {
  const n = new Map();
  for (const p of playerList()) { const c = p.answers[qi]?.c; if (c && game.players[c]) n.set(c, (n.get(c) || 0) + 1); }
  return [...n].map(([id, k]) => ({ id, k, name: game.players[id].name })).sort((a, b) => b.k - a.k || a.name.localeCompare(b.name));
}
// top 5 van de stemmen: 1000, 800, 600, 400 en 200 punten (evenveel stemmen is dezelfde plek)
function votePts(list, k) {
  return k ? [1000, 800, 600, 400, 200][list.filter((x) => x.k > k).length] || 0 : 0;
}
function scoreVotes(q, qi) {
  const list = countVotes(qi), win = list.filter((x) => x.k === list[0].k);
  q.correct = win.map((x) => x.name);
  for (const p of playerList()) {
    const a = p.answers[qi];
    if (a) { a.ok = win.some((x) => x.id === a.c); a.pts = votePts(list, list.find((x) => x.id === a.c)?.k || 0); }
  }
}
/* Wie staat bovenaan, en is dat nieuw? prev = wie er bovenaan stond bij de vorige keer kijken.
   none = nog geen punten, tie = gelijke stand, first = allereerste leider, same = nog steeds,
   solo = stond gedeeld eerste en nu alleen, new = echt een nieuwe leider */
function leaders() {
  const list = ranking();
  return list.filter((p) => p.score > 0 && p.score === list[0].score).map((p) => p.id);
}
function leadInfo(prev, ids) {
  const kind = !ids.length ? 'none' : ids.length > 1 ? 'tie' : !prev.length ? 'first' : !prev.includes(ids[0]) ? 'new' : prev.length > 1 ? 'solo' : 'same';
  return { ids, kind, name: ids.length > 2 ? `${ids.length} spelers` : ids.map((id) => game.players[id].name).join(' & ') };
}
const boardLead = () => leadInfo(game.boardPrev?.leaders || [], leaders()); // vergeleken met de vorige tussenstand
function endQuestion() {
  if (game.phase !== 'question') return;
  clearTimers();
  Sound.stopMusic();
  const before = {};
  ranking().forEach((p) => { before[p.id] = p.rank; });
  game.prevRanks = before;
  const led = leaders();
  const q = game.questions[game.qi];
  const near = q.map || (q.est && !q.est.exact); // inschatting: punten voor hoe dichtbij je zit
  if (near) scoreEstimates(q, game.qi);
  if (q.vote) scoreVotes(q, game.qi);
  for (const p of playerList()) {
    const a = p.answers[game.qi];
    if (near || q.vote) p.score += a ? a.pts : 0; // de 🔥-reeks blijft bij een inschatting of stemvraag zoals hij was
    else if (a && a.ok) { p.score += a.pts; p.streak += 1; p.best = Math.max(p.best, p.streak); } else p.streak = 0;
  }
  game.lead = leadInfo(led, leaders()); // vergeleken met de vorige vraag
  game.phase = 'reveal';
  save();
  sendState(true);
  renderQ();
}
/* Tussenstand alleen op een paar vaste momenten (voor de spanning):
   4x bij 45+ vragen, 3x bij 12+ vragen, 2x bij 6-11 vragen, anders 1x. Na de laatste vraag volgt het podium. */
function boardMoments(n) {
  const count = n >= 45 ? 4 : n >= 12 ? 3 : n >= 6 ? 2 : 1;
  const set = new Set();
  for (let k = 1; k <= count; k++) set.add(Math.round((n * k) / (count + 1)) - 1);
  set.delete(n - 1);
  return set;
}
function boardAfter(qi) { return boardMoments(game.questions.length).has(qi); }
function showBoard() {
  const snap = { leaders: leaders(), players: {} };
  ranking().forEach((p) => { snap.players[p.id] = { score: p.score, rank: p.rank }; });
  game.boardPrev = game.boardSnap || { leaders: [], players: {} };
  game.boardSnap = snap;
  game.phase = 'board';
  save();
  sendState(true);
  renderBoard(true);
  Sound.drama();
}
function next() {
  Sound.unlock();
  if (!game) return;
  switch (game.phase) {
    case 'lobby': startGame(); break;
    case 'question': endQuestion(); break;
    case 'reveal':
      if (game.qi >= game.questions.length - 1) startPodium();
      else if (boardAfter(game.qi)) showBoard();
      else nextQuestion();
      break;
    case 'board': nextQuestion(); break;
    case 'podium': runPodium(); break;
    default: break;
  }
}
function playAgain() {
  podiumToken++;
  podiumBusy = false;
  clearTimers();
  Sound.stopMusic();
  for (const p of playerList()) { p.score = 0; p.streak = 0; p.best = 0; p.answers = {}; }
  Object.assign(game, { phase: 'lobby', questions: [], qi: -1, lead: null, podiumStep: 0 });
  save();
  sendState(true);
  showLobby();
}

/* ---------- lobby ---------- */
function showLobby() {
  show('s-lobby');
  // kort adres (/join), dus ook een rustigere QR-code
  const url = new URL(pageUrl('join') + '?pin=' + game.pin, location.href);
  // mag na elke / afbreken, zodat het adres netjes onder de QR-code past
  $('#join-url').innerHTML = esc(url.host + url.pathname).replace(/\//g, '/<wbr>');
  $('#pin').textContent = game.pin;
  const qr = qrcode(0, 'M');
  qr.addData(url.href);
  qr.make();
  $('#qr').innerHTML = qr.createSvgTag({ cellSize: 4, margin: 0, scalable: true, alt: 'QR-code om mee te doen' });
  setMood($('#m-lobby'), 'happy');
  renderPlayers();
  updateChips();
}
function renderPlayers() {
  if (!game || game.phase !== 'lobby') return;
  const list = playerList().sort((a, b) => a.joinedAt - b.joinedAt);
  const box = $('#players');
  const have = new Set($$('.player-bubble', box).map((el) => el.dataset.id));
  const want = new Set(list.map((p) => p.id));
  $$('.player-bubble', box).forEach((el) => { if (!want.has(el.dataset.id)) el.remove(); });
  for (const p of list) {
    let el = box.querySelector(`[data-id="${p.id}"]`);
    if (!have.has(p.id)) {
      el = document.createElement('div');
      el.className = 'player-bubble';
      el.dataset.id = p.id;
      el.title = 'Klik om eruit te zetten';
      box.appendChild(el);
    }
    el.textContent = p.name;
    el.classList.toggle('off', !online.has(p.id));
  }
  $('.empty-hint', box)?.remove();
  $('#pcount').textContent = list.length;
  $('#btn-start').disabled = list.length === 0;
  fitPlayers();
}
/* Veel spelers? Maak de naamballonnetjes kleiner tot ze boven het wolkje van Kwibus passen. */
function fitPlayers() {
  const box = $('#players');
  if (!box || !$('#s-lobby').classList.contains('on')) return;
  const bubbles = $$('.player-bubble', box);
  const boxRect = box.getBoundingClientRect();
  const kwibus = $('.lobby-foot .mascot-wrap').getBoundingClientRect(); // Kwibus + wolkje rechtsonder
  // gemeten met offsetTop/offsetLeft: die negeren de pop-animatie van nieuwe ballonnetjes
  const fits = () => bubbles.every((el) => {
    const bottom = boxRect.top + (el.offsetTop - box.offsetTop) + el.offsetHeight;
    const right = boxRect.left + (el.offsetLeft - box.offsetLeft) + el.offsetWidth;
    if (bottom > boxRect.bottom) return false;
    return right < kwibus.left || bottom < kwibus.top - 12;
  });
  let size = 1;
  box.style.fontSize = '';
  while (size > 0.6 && !fits()) {
    size -= 0.05;
    box.style.fontSize = size.toFixed(2) + 'em';
  }
}
addEventListener('resize', fitPlayers);
document.fonts?.ready.then(fitPlayers);
function kick(id) {
  const p = game.players[id];
  if (!p || !confirm(`${p.name} uit het spel zetten?`)) return;
  game.kicked[id] = true;
  delete game.players[id];
  channel.send({ type: 'broadcast', event: 'kick', payload: { id } });
  save();
  renderPlayers();
  updateChips();
  sendState();
}
function updateChips() {
  if (!game) return;
  const inGame = game.phase !== 'lobby';
  $('#pc-chip').hidden = !inGame;
  $('#pc-small').textContent = `${[...online.keys()].filter((id) => game.players[id]).length}/${playerList().length}`;
}

/* ---------- vraag + uitslag ---------- */
function renderQ() {
  const q = game.questions[game.qi];
  const scr = $('#s-q');
  show('s-q');
  updateChips();
  scr.classList.toggle('intro', game.phase === 'intro');
  scr.classList.toggle('reveal', game.phase === 'reveal');
  scr.classList.toggle('map', !!q.map);
  $('#q-num').textContent = `Vraag ${game.qi + 1} van ${game.questions.length}`;
  $('#q-text').textContent = q.text;
  const pic = (game.phase === 'reveal' && q.after) || q.img; // bij de uitslag mag een andere foto het antwoord laten zien
  for (const card of [$('#q-photo'), $('#intro-photo')]) {
    const img = $('img', card), vid = $('video', card), film = isVideo(pic);
    // foto/GIF in <img>, een filmpje speelt stil in een lus (zoals een GIF)
    img.hidden = film; vid.hidden = !film;
    if (film) {
      if (vid.getAttribute('src') !== pic) { vid.dataset.start = q.start || 0; vid.src = pic; }
      vid.play().catch(() => {});
    } else {
      if (vid.getAttribute('src')) { vid.pause(); vid.removeAttribute('src'); vid.load(); }
      if (pic && img.getAttribute('src') !== pic) img.src = pic;
    }
    card.hidden = !q.img;
    card.style.setProperty('--pc-bg', q.bg || '');
    card.style.setProperty('--pc-focus', pic === q.img ? q.focus || '' : '');
    card.classList.toggle('left', game.qi % 2 === 1); // de ene keer naar links gekanteld, de andere keer naar rechts
    card.classList.toggle('contain', pic === q.img && (q.fit === 'heel' || /\.svg$/i.test(q.img))); // vlag, fles e.d. helemaal laten zien
  }
  scr.classList.toggle('has-img', !!q.img);
  zoomPhoto(q);

  const uitleg = uitlegOf(q);
  $('#uitleg').hidden = !uitleg;
  if (uitleg) { // eerst de uitleg, dan pas de foto
    $('#intro-photo').hidden = true;
    $('#uitleg').innerHTML = uitleg.map(([e, t]) => `<li><b>${e}</b><span>${esc(t)}</span></li>`).join('');
  }
  if (game.phase === 'intro') {
    $('#m-intro').hidden = !!q.img;
    setMood($('#m-intro'), 'think');
    const bar = $('#intro-bar');
    bar.classList.remove('run');
    bar.style.setProperty('--d', `${Math.max(0, game.introEndsAt - Date.now())}ms`);
    void bar.offsetWidth;
    requestAnimationFrame(() => bar.classList.add('run'));
    return;
  }

  const reveal = game.phase === 'reveal';
  $('#answers').classList.toggle('est', !!q.est || !!q.txt || q.vote || q.map);
  $('#answers').innerHTML = q.map ? '<div class="ans a2"><span>📍 Prik op je telefoon · hoe dichterbij, hoe meer punten</span></div>' : q.vote ? voteBox(q, reveal) : q.est || q.txt ? estBox(q, reveal) : q.answers.map((t, i) => {
    const cls = reveal ? (i === q.correct ? 'correct' : 'dim') : '';
    return `<div class="ans a${i} ${cls}" style="${reveal ? 'animation:none' : ''}">${shapeSVG(i)}<span>${esc(t)}</span>${reveal && i === q.correct ? '<span class="stamp">✓</span>' : ''}</div>`;
  }).join('');
  $('#timer').hidden = reveal;
  $('#q-think').hidden = reveal || !!q.img;
  $('#chart').hidden = !reveal;
  $('#q-foot').hidden = !reveal;

  if (!reveal) {
    setMood($('#m-q'), 'think');
    $('#b-q').textContent = pick(['Hmm… 🤔', 'Denk goed na!', 'Tik tak, tik tak…', 'Ik weet het! …denk ik', 'Niet spieken hè 👀']);
    $('#q-right').innerHTML = '<b id="ans-count">0</b><span>antwoorden</span>';
    showAnswerCount();
    return;
  }

  $('#chart').classList.toggle('est', !!q.est || !!q.txt || q.vote);
  if (q.map) { renderMapResult(q); renderFoot(q); return; }
  if (q.vote) { renderVoteResult(q); renderFoot(q); return; }
  const exact = !!q.txt || (q.est && q.est.exact); // zelf ingevuld, maar gewoon goed of fout
  if (q.est && !exact) { renderEstResult(q); renderFoot(q); return; }

  // uitslag
  const counts = [0, 0, 0, 0];
  let correct = 0;
  const players = playerList();
  for (const p of players) {
    const a = p.answers[game.qi];
    if (a) { if (!exact) counts[a.c]++; if (a.ok) correct++; }
  }
  const max = Math.max(1, ...counts);
  $('#chart').innerHTML = exact ? givenAnswers(q, players) : counts.map((n, i) => `
    <div class="bar a${i} ${i === q.correct ? 'correct' : 'dim'}">
      <div class="cnt">${n}</div><div class="col" data-h="${Math.round((n / max) * 100)}"></div>
      <div class="foot">${shapeSVG(i)}</div>
    </div>`).join('');
  requestAnimationFrame(() => requestAnimationFrame(() => {
    $$('#chart .col').forEach((c) => { c.style.height = `calc(${c.dataset.h}% - 2.6em)`; });
  }));
  const total = players.length;
  const ratio = total ? correct / total : 0;
  let mood = 'idle', comment = '';
  if (!total) { /* niemand deed mee */ }
  else if (ratio >= 0.75) { mood = 'cheer'; comment = pick(['Wauw, wat een slimmeriken! 🤓', 'Kerstgenieën, allemaal! 🎓', 'Te makkelijk zeker? 😎']); }
  else if (ratio >= 0.4) { mood = 'happy'; comment = pick(['Netjes hoor! 👏', 'Niet slecht, niet slecht…', 'Prima gedaan, elfjes! 🧝']); }
  else if (correct > 0) { mood = 'shock'; comment = pick(['Oei, lastige! 😬', 'Pfoe, die was pittig!', 'Slechts een paar bollebozen…']); }
  else { mood = 'sad'; comment = pick(['Niemand?! 🙈', 'Echt níemand? Ik schaam me…', 'Oké, die was te moeilijk 😅']); }
  const streaks = players.filter((p) => p.streak >= 3).sort((a, b) => b.streak - a.streak).slice(0, 2);
  // Kwibus zegt het zelf, behalve als hij al op de foto staat
  const score = `<big>${correct}/${total}</big>goed!`;
  $('#q-right').innerHTML = (q.kwibus
    ? `<div class="result-line">${score} <div style="font-size:.75em">${comment}</div></div>`
    : `${comment ? `<div class="bubble">${comment}</div>` : ''}<div class="res-row"><div id="m-r"></div><div class="result-line">${score}</div></div>`) +
    (streaks.length ? `<div class="streaks">${streaks.map((p) => `🔥 ${esc(p.name)}: ${p.streak} op rij!`).join('<br>')}</div>` : '');
  if (!q.kwibus) { mountMascot($('#m-r'), mood); setMood($('#m-r'), mood); }
  renderFoot(q);
  if (correct > 0) Sound.reveal(); else Sound.sad();
}
/* zoomvraag: begint heel dichtbij en zoomt tijdens de vraag langzaam uit; bij de uitslag zie je alles */
function zoomPhoto(q) {
  for (const img of [$('#q-photo img'), $('#intro-photo img')]) {
    img.getAnimations().forEach((a) => a.cancel());
    const card = img.closest('.photo-card');
    card.classList.toggle('wide', !!q.wide);
    img.style.transformOrigin = q.zoom ? q.zoomAt : '';
    img.style.transform = q.zoom && game.phase === 'intro' ? `scale(${q.zoom})` : '';
    if (!q.zoom || game.phase !== 'question') continue;
    const total = limitOf(q) * 1000, steps = 24;
    const move = img.animate(Array.from({ length: steps + 1 }, (_, i) => ({ transform: `scale(${q.zoom ** (1 - i / steps)})` })), { duration: total * q.zoomFor, fill: 'both' });
    move.currentTime = Math.max(0, total - (game.qDeadline - Date.now())); // ook goed na verversen
  }
}
function renderFoot(q) {
  $('#weetje').innerHTML = q.fact ? `<b>Wist je dat?</b> ${esc(q.fact)}` : '<b>Op naar de volgende!</b>';
  const last = game.qi >= game.questions.length - 1;
  $('#btn-next').textContent = last ? 'Naar het podium 🥁' : boardAfter(game.qi) ? 'Tussenstand 📋 ➜' : `Vraag ${game.qi + 2} ➜`;
}
/* ---------- kaartvraag ---------- */
// de kaart in het midden, de namen links en rechts ernaast met een lijntje naar hun prik (zo blijft het leesbaar met 20 spelers)
function renderMapResult(q) {
  const list = playerList().map((p) => ({ name: p.name, a: p.answers[game.qi] })).filter((x) => x.a).sort((x, y) => x.a.dist - y.a.dist || x.a.ms - y.a.ms);
  const m = MAPS[q.map], W = 1090, H = 500, mw = Math.min(H * m.ar, 570), mh = mw / m.ar, my = (H - mh) / 2, mx = (W - mw) / 2, col = mx - (m.ar > 1 ? 14 : 26);
  const at = ([x, y]) => [mx + x / 1000 * mw, my + y / 1000 * mh];
  const half = Math.ceil(list.length / 2);
  const byX = list.slice().sort((x, y) => x.a.c[0] - y.a.c[0]);
  let lines = '', pins = '', tags = '';
  [byX.slice(0, half), byX.slice(half)].forEach((side, right) => {
    side.sort((x, y) => x.a.c[1] - y.a.c[1]);
    const row = Math.min(54, H / Math.max(1, half)), top = (H - row * side.length) / 2, fs = Math.min(m.ar > 1 ? 19 : 21, row * .4);
    side.forEach((x, i) => {
      const [px, py] = at(x.a.c), cy = top + row * (i + .5), best = x.a.dist === list[0].a.dist;
      lines += `<line x1="${right ? W - col : col}" y1="${cy}" x2="${px}" y2="${py}" class="${best ? 'best' : ''}"/>`;
      pins += `<circle cx="${px}" cy="${py}" r="6.5" class="${best ? 'best' : ''}"/>`;
      tags += `<foreignObject x="${right ? W - col : 0}" y="${cy - row * .44}" width="${col}" height="${row * .88}"><div class="map-tag ${best ? 'best' : ''}" style="font-size:${fs}px"><span class="nm">${esc(x.name)}</span><span class="km">${fmtDist(x.a.dist, MAPS[q.map])}<b>+${x.a.pts}</b></span></div></foreignObject>`;
    });
  });
  const [cx, cy] = at(q.correct), left = q.correct[0] > 600;
  $('#chart').innerHTML = `<svg class="map-res" viewBox="0 0 ${W} ${H}"><image href="${MAPS[q.map].img}" x="${mx}" y="${my}" width="${mw}" height="${mh}"/>${lines}${pins}
    <g class="place"><circle cx="${cx}" cy="${cy}" r="11"/><circle cx="${cx}" cy="${cy}" r="4" class="dot"/><text x="${cx + (left ? -18 : 18)}" y="${cy + 9}" text-anchor="${left ? 'end' : 'start'}">${esc(q.place)}</text></g>${tags}</svg>`;
  const best = list[0], same = list.filter((x) => x.a.dist === best.a.dist).length;
  const text = !best ? 'Niemand?! 🙈' : same > 1 ? `${same} spelers zitten het dichtstbij! 📍` : `${best.name} zit het dichtstbij! 📍`;
  $('#q-right').innerHTML = `<div class="bubble">${esc(text)}</div><div class="res-row"><div id="m-r"></div></div>`;
  mountMascot($('#m-r'), best ? 'cheer' : 'sad'); setMood($('#m-r'), best ? 'cheer' : 'sad');
  if (best) Sound.reveal(); else Sound.sad();
}
/* ---------- stemvraag ---------- */
function voteBox(q, reveal) {
  return reveal
    ? `<div class="ans a3 correct" style="animation:none"><span>${esc(voteNames(q.correct) || 'Niemand')}</span><span class="stamp">✓</span></div>`
    : '<div class="ans a2"><span>🗳️ Kies een naam op je telefoon</span></div>';
}
function renderVoteResult(q) {
  const list = countVotes(game.qi), most = list[0]?.k;
  $('#chart').innerHTML = list.length
    ? `<ol class="est-top given votes">${list.slice(0, 5).map((x) => `<li class="${x.k === most ? 'ok' : ''}"><span class="nm">${esc(x.name)}</span><b>${x.k}×</b><span class="gain">+${votePts(list, x.k)}</span></li>`).join('')}</ol>`
    : '';
  const text = !list.length ? 'Niemand?! 🙈' : q.correct.length > 1 ? 'Gelijkspel! Proost allemaal! 🍻' : `Proost, ${q.correct[0]}! 🍻`;
  $('#q-right').innerHTML = `<div class="bubble">${esc(text)}</div><div class="res-row"><div id="m-r"></div></div>`;
  mountMascot($('#m-r'), list.length ? 'cheer' : 'sad'); setMood($('#m-r'), list.length ? 'cheer' : 'sad');
  if (list.length) Sound.reveal(); else Sound.sad();
}
/* ---------- inschattingsvraag ---------- */
function estBox(q, reveal) {
  if (q.txt) return reveal ? `<div class="ans a3 correct" style="animation:none"><span>${esc(q.correct)}</span><span class="stamp">✓</span></div>` : '<div class="ans a2"><span>✍️ Typ het op je telefoon · sneller is meer punten ⚡</span></div>';
  return reveal
    ? `<div class="ans a3 correct" style="animation:none"><span>${esc(fmtEst(q.correct, q.est))}</span><span class="stamp">✓</span></div>`
    : q.est.tip ? `<div class="ans a2"><span>✍️ Typ op je telefoon · ${esc(q.est.tip)}</span></div>`
    : `<div class="ans a2"><span>✍️ Vul je ${q.est.exact ? 'antwoord' : 'inschatting'} in op je telefoon${q.est.unit ? ` (${esc(q.est.unit)})` : ''}</span></div>`;
}
// zelf ingevuld: welke antwoorden kwamen het vaakst voor?
function givenAnswers(q, players) {
  const n = new Map(), seen = {};
  // getypt: alle goede samen, en foute antwoorden die hetzelfde klinken ook
  const same = (a) => { if (!q.txt) return a.c; if (a.ok) return q.correct; const k = soundKey(a.c) || a.c; return (seen[k] ??= a.c); };
  for (const p of players) { const a = p.answers[game.qi]; if (a) n.set(same(a), (n.get(same(a)) || 0) + 1); }
  const top = [...n].sort((a, b) => (b[0] === q.correct) - (a[0] === q.correct) || b[1] - a[1]).slice(0, 4);
  return top.length ? `<ol class="est-top given">${top.map(([c, k]) => `<li class="${c === q.correct ? 'ok' : ''}"><span class="nm">${q.txt ? esc(c) : fmtNum(c, q.est.year)}${c === q.correct ? ' ✓' : ''}</span><b>${k}×</b></li>`).join('')}</ol>` : '';
}
function renderEstResult(q) {
  const list = playerList().map((p) => ({ name: p.name, a: p.answers[game.qi] })).filter((x) => x.a)
    .sort((x, y) => x.a.diff - y.a.diff || x.a.ms - y.a.ms);
  $('#chart').innerHTML = list.length
    ? `<ol class="est-top">${list.slice(0, 4).map((x) => `<li><span class="nm">${esc(x.name)}</span><b>${fmtNum(x.a.c, q.est.year)}</b><span class="gain">+${x.a.pts}</span></li>`).join('')}</ol>`
    : '';
  const best = list[0];
  let mood = 'sad', text = 'Niemand?! 🙈';
  if (best) {
    const same = list.filter((x) => x.a.diff === best.a.diff).length;
    mood = best.a.diff === 0 ? 'cheer' : 'happy';
    text = same > 1 ? `${same} spelers zitten het dichtstbij!` : best.a.diff === 0 ? `${best.name} heeft het precies goed! 🎯` : `${best.name} zit het dichtstbij! 🎯`;
  }
  $('#q-right').innerHTML = q.kwibus ? `<div class="result-line">${esc(text)}</div>` : `<div class="bubble">${esc(text)}</div><div class="res-row"><div id="m-r"></div></div>`;
  if (!q.kwibus) { mountMascot($('#m-r'), mood); setMood($('#m-r'), mood); }
  if (best) Sound.reveal(); else Sound.sad();
}

/* ---------- tussenstand ---------- */
function renderBoard(animate) {
  show('s-board');
  updateChips();
  const ranked = ranking();
  const top = ranked.slice(0, 5);
  const prevB = game.boardPrev || { players: {} };
  const L = boardLead();
  $('#board-title').textContent = `Tussenstand na ${game.qi + 1} vragen 📋`;
  $('#board').innerHTML = top.map((p) => {
    // punten en plekken sinds de vorige tussenstand
    const was = prevB.players[p.id];
    const from = was ? was.score : 0;
    const mv = was && was.rank && from > 0 ? (was.rank > p.rank ? '<span class="mv up">▲</span>' : was.rank < p.rank ? '<span class="mv down">▼</span>' : '') : '';
    const gain = p.score > from ? `<span class="gain">+${p.score - from}</span>` : '';
    const crown = L.ids.includes(p.id) ? '<span class="crown">👑</span> ' : '';
    const fire = p.streak >= 2 ? `<span class="fire">🔥${p.streak}</span>` : '<span></span>';
    return `<li><span class="rk">${p.rank}</span><span class="nm">${crown}${esc(p.name)} ${mv}</span>${fire}<span class="scw">${gain}<span class="sc" data-to="${p.score}" data-from="${from}">${p.score}</span></span></li>`;
  }).join('') || '<li><span class="rk">?</span><span class="nm">Nog niemand…</span><span></span><span></span></li>';
  // punten optellen
  if (animate) {
    const t0 = performance.now();
    const els = $$('#board .sc');
    const step = (t) => {
      const k = Math.min(1, (t - t0 - 600) / 900);
      els.forEach((el) => {
        const from = +el.dataset.from, to = +el.dataset.to;
        el.textContent = Math.round(from + (to - from) * Math.max(0, k));
      });
      if (k < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }
  const [banner, bubble] = {
    none: ['', 'Nog niemand heeft punten! 🙈'],
    first: ['Eerste leider!', `${L.name} staat als eerste bovenaan! 👑`],
    new: ['Nieuwe leider!', `${L.name} pakt de koppositie! 👑`],
    solo: ['Alleen aan kop!', `${L.name} staat nu alleen bovenaan! 👑`],
    same: ['Nog steeds de leider!', `${L.name} staat nog steeds bovenaan! 👑`],
    tie: ['Gelijke stand!', `${L.name} staan samen bovenaan! 🤝`],
  }[L.kind];
  setMood($('#m-board'), L.kind === 'new' ? 'shock' : 'happy');
  $('#b-board').textContent = bubble;
  if (banner) {
    if (animate) {
      setTimeout(() => {
        $('#crown-title').textContent = banner;
        $('#crown-name').textContent = L.name;
        const c = $('#crown');
        c.classList.remove('on'); void c.offsetWidth; c.classList.add('on');
        Sound.leader();
        confettiBurst({ particleCount: 70, origin: { y: 0.45 } });
      }, 900);
    }
  }
  $('#btn-next2').textContent = `Vraag ${game.qi + 2} ➜`;
}

/* ---------- podium met tromgeroffel ---------- */
function startPodium() {
  clearTimers();
  Sound.stopMusic();
  game.phase = 'podium';
  game.podiumStep = 0;
  save();
  podiumBusy = false;
  sendState(true);
  renderPodium(false);
}
function renderPodium(final) {
  show('s-podium');
  updateChips();
  const r = ranking();
  const places = { p1: r[0], p2: r[1], p3: r[2] };
  for (const [cls, p] of Object.entries(places)) {
    const el = $(`.place.${cls}`);
    el.querySelector('.pname').textContent = p ? p.name : '—';
    el.querySelector('.pscore').textContent = p ? `${p.score} punten` : '';
    el.classList.toggle('shown', final || (cls === 'p3' && game.podiumStep >= 1) || (cls === 'p2' && game.podiumStep >= 2) || (cls === 'p1' && game.podiumStep >= 3));
  }
  podiumButton();
  const all = game.podiumStep >= 4;
  $('#s-podium').classList.toggle('all', all);
  $('#podium-end').hidden = !all;
  $('#ranks').innerHTML = '';
  if (all) {
    $('#podium-title').textContent = 'De hele ranglijst 📊';
    renderRanks(r);
  } else if (final) {
    $('#podium-title').textContent = r[0] ? `🎉 ${r[0].name} wint de Kerstavond Quiz! 🎉` : 'Klaar! 🎉';
    setMood($('#m-podium'), 'cheer');
  } else {
    const now = PODIUM.find((s) => s.step === game.podiumStep); // de plek die net bekend is
    $('#podium-title').textContent = now ? `${now.step === 1 ? '🥉' : '🥈'} ${r[now.pos]?.name || '…niemand! 🤷'}!` : 'Tijd voor de prijzen! 🎁';
    setMood($('#m-podium'), 'happy');
  }
}
// iedereen als staaf: de hoogte klopt precies met het aantal punten (vanaf 0), dus je ziet hoe groot de verschillen zijn
function renderRanks(r) {
  const box = $('#ranks');
  const W = 1180, H = Math.round(W * box.clientHeight / (box.clientWidth || 1)) || 480, top = 30;
  const names = r.map((p) => `${p.rank}. ${p.name.length > 17 ? p.name.slice(0, 16).trim() + '…' : p.name}`);
  const slant = (s, size) => s.length * size * .43; // hoe ver een schuine naam naar links en naar onder steekt
  let col = Math.min(130, (W - 90) / Math.max(1, r.length));
  const fn = Math.min(21, col * .4), left = Math.max(20, ...names.map((s, i) => slant(s, fn) + 14 - col * (i + .5)));
  col = Math.min(col, (W - left - 10) / Math.max(1, r.length));
  const x0 = Math.max(left, (W - col * r.length) / 2), max = Math.max(1, ...r.map((p) => p.score));
  const base = H - Math.max(60, ...names.map((s) => slant(s, fn))) - 26, fs = Math.min(21, col * .32);
  box.innerHTML = `<svg viewBox="0 0 ${W} ${H}">${r.map((p, i) => {
    const h = p.score / max * (base - top), x = x0 + col * (i + .5), w = col * .76, wait = ((r.length - 1 - i) * .07).toFixed(2);
    return `<rect class="stave r${p.rank}" style="animation-delay:${wait}s" x="${x - w / 2}" y="${base - h}" width="${w}" height="${h}"/>
      <text class="pts" x="${x}" y="${base - h - 8}" font-size="${fs}">${p.score.toLocaleString('nl-NL')}</text>
      <text class="nm" transform="translate(${x + 7} ${base + 20}) rotate(-45)" font-size="${fn}">${esc(names[i])}</text>`;
  }).join('')}<line x1="${x0 - 6}" x2="${x0 + col * r.length + 6}" y1="${base}" y2="${base}"/></svg>`;
}
// de host klikt per plek: eerst nummer 3, dan 2, dan 1. Zo is er tijd om iemand naar voren te roepen voor een prijs.
const PODIUM = [
  { step: 1, cls: 'p3', pos: 2, title: '🥁 Op de derde plaats…', roll: 2.2, btn: 'Wie is derde? 🥉' },
  { step: 2, cls: 'p2', pos: 1, title: '🥁 Op de tweede plaats…', roll: 2.6, btn: 'Wie is tweede? 🥈' },
  { step: 3, cls: 'p1', pos: 0, title: '🥁🥁🥁 En de winnaar van de Kerstavond Quiz is…', roll: 3.6, btn: 'Wie heeft gewonnen? 🥇' },
  { step: 4, btn: 'De hele ranglijst 📊' },
];
let podiumBusy = false; // tijdens het tromgeroffel (en heel even daarna) telt een klik niet
const podiumNext = () => PODIUM.find((s) => s.step > game.podiumStep && (s.step >= 3 || ranking()[s.pos])); // met 1 of 2 spelers slaan we lege plekken over
function podiumButton() {
  const s = podiumNext();
  $('#btn-podium').hidden = podiumBusy || !s;
  if (s) $('#btn-podium').textContent = s.btn;
}
async function runPodium() {
  const s = podiumNext();
  if (podiumBusy || !s) return;
  if (s.step === 4) { // geen tromgeroffel, gewoon de staven laten zien
    game.podiumStep = 4;
    save();
    renderPodium(true);
    Sound.reveal();
    return;
  }
  const token = ++podiumToken;
  const alive = () => token === podiumToken && game.phase === 'podium';
  podiumBusy = true;
  podiumButton();
  $('#podium-title').innerHTML = `<span class="drum">${s.title}</span>`;
  setMood($('#m-podium'), s.step === 3 ? 'shock' : 'think');
  Sound.drumroll(s.roll);
  await sleep(s.roll * 1000 + 150);
  if (!alive()) return;
  game.podiumStep = s.step;
  save();
  sendState(true);
  Sound.crash();
  if (s.step === 3) {
    Sound.fanfare();
    confettiBurst({ particleCount: 200, spread: 120, origin: { y: 0.5 } });
    confettiRain(5000);
    renderPodium(true);
    await sleep(2500);
    if (!alive()) return;
    podiumBusy = false;
    podiumButton();
    return;
  }
  renderPodium(false);
  confettiBurst({ particleCount: 60, spread: 70, origin: { x: s.step === 1 ? 0.7 : 0.3, y: 0.6 } });
  await sleep(1500);
  if (!alive()) return;
  podiumBusy = false;
  podiumButton();
}

/* ---------- knoppen & toetsen ---------- */
function updateSoundBtn() { $('#btn-sound').textContent = Sound.enabled ? '🔊' : '🔇'; }
$('#btn-sound').addEventListener('click', () => {
  Sound.unlock();
  Sound.setEnabled(!Sound.enabled);
  updateSoundBtn();
  if (Sound.enabled) { Sound.quack(); if (game && game.phase === 'question') Sound.startMusic(); }
});
$('#btn-full').addEventListener('click', () => {
  if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen?.();
});
$('#btn-start').addEventListener('click', next);
$('#btn-next').addEventListener('click', next);
$('#btn-next2').addEventListener('click', next);
$('#btn-new').addEventListener('click', playAgain);
$('#btn-podium').addEventListener('click', next);
$('#players').addEventListener('click', (e) => {
  const el = e.target.closest('.player-bubble');
  if (el) kick(el.dataset.id);
});
document.addEventListener('pointerdown', () => Sound.unlock(), { once: false });
document.addEventListener('keydown', (e) => {
  Sound.unlock();
  if (e.repeat || e.target.closest('button, select, input')) return;
  if (e.key === ' ' || e.key === 'Enter' || e.key === 'ArrowRight') { e.preventDefault(); next(); }
});
updateSoundBtn();

/* ---------- start ---------- */
(async function init() {
  try {
    const res = await fetch('vragen.json', { cache: 'no-store' });
    data = await res.json();
    if (!Array.isArray(data.vragen) || !data.vragen.length) throw new Error('geen vragen');
    const some = TEST ? data.vragen.filter((q) => `${q.vraag} ${q.categorie || ''} ${q.soort || ''} ${q.naam || ''}`.toLowerCase().includes(TEST)) : [];
    if (some.length) data.vragen = some; // niets gevonden: gewoon de hele quiz
  } catch (e) {
    setStartMsg('Oeps, de vragen zijn zoek 🙈', 'vragen.json kon niet worden gelezen. Klopt de opmaak (komma\'s, aanhalingstekens)?');
    return;
  }
  if (!window.supabase || !window.qrcode) {
    setStartMsg('Oeps 😬', 'Een benodigde library kon niet worden geladen. Check je internetverbinding en herlaad.');
    return;
  }
  sb = makeClient();
  const saved = loadSaved();
  const age = saved ? Date.now() - (saved.updatedAt || 0) : Infinity;
  const running = saved && saved.pin && ['intro', 'question', 'reveal', 'board', 'podium'].includes(saved.phase) && age < 8 * 3600e3;
  if (running) {
    const n = Object.keys(saved.players || {}).length;
    setStartMsg('Er loopt nog een spel! 🎄',
      `PIN <b>${saved.pin}</b> · ${saved.phase === 'podium' ? 'het podium 🏆' : `vraag ${saved.qi + 1} van ${saved.questions.length}`} · ${n} spelers`,
      `<div style="display:flex;gap:1em;justify-content:center;margin-top:1em"><button class="btn green" id="btn-resume">Verder spelen</button><button class="btn white" id="btn-fresh">Nieuw spel</button></div>`);
    $('#btn-resume').onclick = () => { Sound.unlock(); resumeGame(saved); };
    $('#btn-fresh').onclick = () => { Sound.unlock(); localStorage.removeItem(SAVE_KEY); newGame(); };
  } else if (saved && saved.pin && saved.phase === 'lobby' && age < 3 * 3600e3) {
    resumeGame(saved); // herladen in de lobby: zelfde PIN, spelers blijven
  } else {
    newGame();
  }
})();
