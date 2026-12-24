/* =========================================================
   Spelers (telefoon): sturen alleen hun antwoord,
   al het andere komt van de host.
   ========================================================= */
'use strict';

const params = new URLSearchParams(location.search);
let pin = (params.get('pin') || '').replace(/\D/g, '').slice(0, 6);
let me = null;           // { id, name }
let sb = null;
let channel = null;
let st = null;           // laatste status van de host
let gid = null;
let lastSeq = -1;
let shownKey = '';
let hostSeen = false;
let joinTimer = null;
let ansRetry = null;
let pending = null;      // { gid, q, c, acked }
let barRAF = null;
let wakeLock = null;
let lastHello = 0;

injectDoodleDefs();
mountMascot($('#m-join'), 'happy');
$('#m-join').style.width = '7em';
mountMascot($('#m-wait'), 'idle');

/* ---------- opslag ---------- */
// trillen mag pas nadat er op de telefoon getikt is (anders geeft de browser een melding)
const buzz = (p) => { if (navigator.userActivation?.hasBeenActive !== false) navigator.vibrate?.(p); };
const meKey = (p) => `kerstquiz-speler-${p}`;
function loadMe(p) { try { return JSON.parse(localStorage.getItem(meKey(p)) || 'null'); } catch (e) { return null; } }
function saveMe() { localStorage.setItem(meKey(pin), JSON.stringify(me)); }
function forgetMe() { localStorage.removeItem(meKey(pin)); }
function loadPending() {
  try { pending = JSON.parse(sessionStorage.getItem(`kerstquiz-antwoord-${pin}`) || 'null'); } catch (e) { pending = null; }
}
function savePending() { sessionStorage.setItem(`kerstquiz-antwoord-${pin}`, JSON.stringify(pending)); }

/* ---------- schermen ---------- */
function show(id) { $$('.pscreen').forEach((s) => s.classList.toggle('on', s.id === id)); window.scrollTo(0, 0); }
/* mood null = zonder Kwibus: tijdens een vraag verschijnt hij pas als je antwoord hebt gegeven */
function showWait(title, sub, mood = 'idle', extra = '') {
  stopBar();
  show('p-wait');
  $('#wait-title').innerHTML = title;
  $('#wait-sub').innerHTML = sub;
  $('#wait-extra').innerHTML = extra;
  $('#m-wait').hidden = !mood;
  if (mood) setMood($('#m-wait'), mood);
}
function showJoin(error = '') {
  stopBar();
  show('p-join');
  $('#me-name').textContent = '🎄 Kerstavond Quiz';
  $('#me-score').textContent = '';
  const hasPin = pin.length >= 4;
  $('#pin-box').hidden = hasPin;
  $('#pin-pill').hidden = !hasPin;
  $('#pin-show').textContent = pin;
  $('#join-error').textContent = error;
  peekStart();
  requestAnimationFrame(fitNameInput);
  setTimeout(() => (hasPin ? $('#name-input') : $('#pin-input')).focus(), 250);
}
function setOffline(msg) {
  const b = $('#offline');
  b.hidden = !msg;
  if (msg) b.textContent = msg;
}

/* ---------- formulier ---------- */
let keepId = null;
/* Vóór het meedoen kijken we stil mee wie er al in het spel zit (eigen verbinding, zonder mee te doen),
   zodat de dobbelsteen geen naam gooit die al bezet is. De host controleert het daarna nog eens. */
const takenNames = new Set();
let peekSb = null, peekCh = null;
function peekStart() {
  if (peekCh || channel || pin.length < 4 || !window.supabase) return;
  try {
    peekSb = peekSb || makeClient();
    const ch = peekSb.channel(CONFIG.channelPrefix + pin);
    peekCh = ch;
    ch.on('presence', { event: 'sync' }, () => {
      for (const m of Object.values(ch.presenceState()).flat()) if (m.role === 'player' && m.name) takenNames.add(String(m.name).toLowerCase());
    });
    ch.on('broadcast', { event: 'state' }, ({ payload }) => {
      for (const p of payload?.pl || []) takenNames.add(String(p[1]).toLowerCase());
    });
    // even 'hallo' zeggen: dan stuurt de host de status, met alle namen (ook van wie even offline is)
    ch.subscribe((status) => { if (status === 'SUBSCRIBED') ch.send({ type: 'broadcast', event: 'hello', payload: {} }); });
  } catch (e) { /* alleen een extraatje */ }
}
function peekStop() {
  if (!peekCh) return;
  const ch = peekCh;
  peekCh = null;
  peekSb.removeChannel(ch);
}
/* Lange (dobbelsteen)namen lopen door op een tweede regel, zodat je ze op elke telefoon helemaal kunt lezen. */
function fitNameInput() {
  const el = $('#name-input');
  el.style.height = '';
  if (!el.value) return; // leeg: gewoon één regel (de placeholder telt niet mee)
  const border = el.offsetHeight - el.clientHeight;
  el.style.height = 'auto';
  el.style.height = `${el.scrollHeight + border}px`;
}
$('#name-input').addEventListener('input', (e) => {
  if (/\n/.test(e.target.value)) e.target.value = e.target.value.replace(/\s*\n\s*/g, ' ');
  fitNameInput();
});
// Enter (of 'Ga' op het telefoontoetsenbord) = meedoen, geen nieuwe regel
$('#name-input').addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); $('#join-btn').click(); } });
addEventListener('resize', fitNameInput);
$('#dice').addEventListener('click', () => {
  const d = $('#dice');
  d.classList.remove('roll'); void d.offsetWidth; d.classList.add('roll');
  let nick, tries = 0;
  do { nick = randomNickname(); } while (takenNames.has(nick.toLowerCase()) && ++tries < 60);
  $('#name-input').value = nick;
  fitNameInput();
  $('#join-error').textContent = '';
  setMood($('#m-join'), 'cheer');
  buzz(20);
});
$('#pin-edit').addEventListener('click', () => {
  $('#pin-box').hidden = false;
  $('#pin-pill').hidden = true;
  $('#pin-input').value = pin;
  $('#pin-input').focus();
});
$('#pin-input').addEventListener('input', (e) => { e.target.value = e.target.value.replace(/\D/g, '').slice(0, 6); });
$('#join-form').addEventListener('submit', (e) => {
  e.preventDefault();
  const p = ($('#pin-box').hidden ? pin : $('#pin-input').value).replace(/\D/g, '');
  if (p.length < 4) { $('#join-error').textContent = 'Vul de PIN van het grote scherm in 👀'; setMood($('#m-join'), 'shock'); return; }
  const name = cleanName($('#name-input').value);
  if (!name) { $('#join-error').textContent = 'Vul een naam in (of gooi de dobbelsteen 🎲)'; setMood($('#m-join'), 'shock'); return; }
  pin = p;
  const old = loadMe(pin);
  me = { id: old?.id || keepId || uid(), name };
  peekStop();
  saveMe();
  history.replaceState(null, '', `?pin=${pin}`);
  connect();
});

/* ---------- verbinding ---------- */
async function connect() {
  peekStop();
  loadPending();
  showWait('Verbinden… 🦌', 'Even de rendieren voorspannen', 'think');
  $('#me-name').textContent = me.name;
  if (!sb) sb = makeClient();
  if (channel) { const old = channel; channel = null; await sb.removeChannel(old); }
  hostSeen = false; st = null; gid = null; lastSeq = -1; shownKey = '';
  const ch = sb.channel(CONFIG.channelPrefix + pin, {
    config: { broadcast: { self: false, ack: false }, presence: { key: me.id } },
  });
  channel = ch;
  ch.on('broadcast', { event: 'state' }, ({ payload }) => { if (ch === channel) onState(payload); });
  ch.on('broadcast', { event: 'ack' }, ({ payload }) => {
    if (payload?.id === me.id && pending && payload.q === pending.q) { pending.acked = true; savePending(); clearInterval(ansRetry); }
  });
  ch.on('broadcast', { event: 'kick' }, ({ payload }) => { if (ch === channel && payload?.id === me?.id) kicked(); });
  ch.on('broadcast', { event: 'taken' }, ({ payload }) => { if (ch === channel && payload?.id === me?.id) nameIsTaken(payload.name); });
  ch.on('presence', { event: 'sync' }, onPresence);
  ch.subscribe(async (status) => {
    if (ch !== channel) return;
    if (status === 'SUBSCRIBED') {
      await ch.track({ role: 'player', id: me.id, name: me.name });
      hello(true);
    } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
      setOffline('📡 Verbinding kwijt… even geduld');
    }
  });
  clearTimeout(joinTimer);
  joinTimer = setTimeout(noGameYet, 7000);
  requestWakeLock();
}
function hello(force = false) {
  if (!channel || !me) return;
  if (!force && Date.now() - lastHello < 2500) return;
  lastHello = Date.now();
  channel.send({ type: 'broadcast', event: 'join', payload: { id: me.id, name: me.name } });
}
function noGameYet() {
  if (st) return;
  if (hostSeen) { hello(true); joinTimer = setTimeout(noGameYet, 5000); return; }
  if (channel) { const old = channel; channel = null; sb.removeChannel(old); }
  forgetMe();
  showJoin(`Geen spel gevonden met PIN ${pin} 🤔 Check de PIN op het grote scherm.`);
  $('#pin-box').hidden = false;
  $('#pin-pill').hidden = true;
  $('#pin-input').value = pin;
  if (me) $('#name-input').value = me.name;
}
function onPresence() {
  if (!channel) return;
  const metas = Object.values(channel.presenceState()).flat();
  const hostHere = metas.some((m) => m.role === 'host');
  if (hostHere) hostSeen = true;
  if (st) setOffline(hostHere ? '' : '📡 De host is even weg… we wachten');
}
function nameIsTaken(name) {
  takenNames.add(String(name).toLowerCase());
  keepId = me?.id || null; // de host heeft deze speler niet toegevoegd, dus dit id mag blijven
  forgetMe();
  if (channel) { const old = channel; channel = null; sb.removeChannel(old); }
  st = null;
  showJoin(`"${name}" is al bezet! Kies een andere naam (of gooi nog eens 🎲)`);
  $('#name-input').value = name;
  fitNameInput();
  setMood($('#m-join'), 'shock');
  buzz([60, 40, 60]);
}
function kicked() {
  keepId = null;
  forgetMe();
  if (channel) { const old = channel; channel = null; sb.removeChannel(old); }
  st = null;
  $('#name-input').value = '';
  showJoin('De host heeft je uit het spel gehaald. Kies een andere naam 😇');
}
function changeName() {
  keepId = me?.id || null; // zelfde speler, nieuwe naam: geen spookspeler in de lobby
  forgetMe();
  if (channel) { const old = channel; channel = null; sb.removeChannel(old); }
  st = null;
  $('#name-input').value = '';
  showJoin('');
}

/* ---------- status van de host ---------- */
function myRow() { return st?.pl?.find((p) => p[0] === me.id) || null; }
function onState(s) {
  if (!s || !me) return;
  clearTimeout(joinTimer);
  if (s.gid !== gid) { gid = s.gid; lastSeq = -1; shownKey = ''; }
  if (s.seq < lastSeq) return;
  lastSeq = s.seq;
  s.receivedAt = performance.now();
  st = s;
  hostSeen = true;
  setOffline('');
  if (s.phase === 'lobby' || (s.phase === 'intro' && pending && pending.q === s.qi)) { pending = null; savePending(); }
  const mine = myRow();
  if (!mine) hello();
  else if (mine[1] !== me.name) { me.name = mine[1]; saveMe(); }
  $('#me-name').textContent = mine ? mine[1] : me.name;
  $('#me-score').textContent = mine ? `⭐ ${mine[2]}` : '';
  render();
}
function render() {
  const key = `${st.gid}|${st.phase}|${st.qi}|${st.step ?? ''}`;
  const changed = key !== shownKey;
  shownKey = key;
  switch (st.phase) {
    case 'lobby': renderLobby(); break;
    case 'intro': if (changed) renderIntro(); break;
    case 'question': renderQuestion(changed); break;
    case 'reveal': if (changed) renderResult(false); break;
    case 'board': if (changed) renderResult(true); break;
    case 'podium': if (changed) renderPodium(); break;
    default: break;
  }
}
function renderLobby() {
  showWait(`Je bent binnen! 🎉`, '', 'happy',
    `<button class="linkish" id="other-name">Andere naam kiezen</button>`);
  $('#other-name').onclick = changeName;
}
function renderIntro() {
  showWait(`Vraag ${st.qi + 1} van ${st.qn}`, `Kijk naar het grote scherm… 👀<br>${st.map ? 'Straks prik je op de kaart!<br>🎯 Hoe dichterbij, hoe meer punten' : st.vote ? 'Straks stem je op iemand!<br>🏆 De top 5 met de meeste stemmen levert punten op' : st.txt ? 'Straks typ je zelf het antwoord!<br>⚡ Sneller is meer punten, maar je hebt één kans' : st.est ? `Straks typ je zelf een getal!<br>${st.est.exact ? '⚡ Sneller is meer punten' : '🎯 Hoe dichterbij, hoe meer punten'}` : 'De knoppen komen zo!'}`, null,
    `<p class="big-msg" style="font-size:1.3em">${pick(['Maak je klaar!', 'Vingers warm? 🖐️', 'Daar gaan we!', 'Focus! 🧠'])}</p>`);
}
function answeredNow() {
  return (st.ans || []).includes(me.id) || (pending && pending.gid === st.gid && pending.q === st.qi);
}
function renderQuestion(changed) {
  if (answeredNow()) {
    if (changed || !$('#p-wait').classList.contains('on') || !$('#wait-title').dataset.answered) renderAnswered();
    return;
  }
  const remain = st.rem ?? 0;
  if (remain <= 0) { showWait('Tijd is op! ⏰', 'Wachten op de uitslag…', null); return; }
  if (changed || !$('#p-q').classList.contains('on')) {
    $('#pq-num').textContent = `Vraag ${st.qi + 1}/${st.qn}`;
    $('#pad').hidden = !!st.est || !!st.vote || !!st.map || !!st.txt;
    $('#txt').hidden = !st.txt;
    $('#map').hidden = !st.map;
    $('#vote').hidden = !st.vote;
    $('#est').hidden = !st.est;
    if (st.map) { const m = MAPS[st.map], img = $('#map-box img'); img.src = m.img; img.alt = m.alt; $('#map-box').style.setProperty('--ar', m.ar); resetMap(); }
    else if (st.vote) $('#vote').innerHTML = st.pl.slice().sort((a, b) => a[1].localeCompare(b[1])).map((p) => `<button type="button" data-id="${esc(p[0])}">${esc(p[1])}${p[0] === me.id ? ' (ik)' : ''}</button>`).join('');
    else if (st.txt) { $('#txt-input').value = ''; $('#txt-btn').disabled = true; }
    else if (st.est) { $('#est-input').value = estText = ''; estComma = false; $('#est-word').textContent = st.est.exact ? 'antwoord' : 'inschatting'; $('#est-unit').textContent = st.est.unit ? `(${st.est.unit})` : ''; const tip = st.est.tip || ''; $('#est-tip').textContent = tip && `💡 ${tip[0].toUpperCase()}${tip.slice(1)}`; $('#est-tip').hidden = !tip; showEst(); }
    else $('#pad').innerHTML = ANSWERS.map((a, i) => `<button class="${a.cls}" data-c="${i}" aria-label="${a.name}">${shapeSVG(i)}</button>`).join('');
    show('p-q');
  }
  startBar(st.receivedAt + remain, st.tl * 1000);
}
function renderAnswered() {
  stopBar();
  const c = pending && pending.q === st.qi ? pending.c : null;
  showWait('Antwoord binnen! 🤞', pick(['Spannend…', 'Duimen maar!', 'Zou het goed zijn?', 'Even wachten op de rest…']), 'think',
    c !== null && st.map ? '<div class="est-mine">📍 Geprikt!</div>' : c !== null && st.vote ? `<div class="est-mine">${esc(st.pl.find((p) => p[0] === c)?.[1] || '')}</div>` : c !== null && st.txt ? `<div class="est-mine">${esc(c)}</div>` : c !== null && st.est ? `<div class="est-mine">${esc(fmtEst(c, st.est))}</div>` : c !== null ? `<div class="chosen ${ANSWERS[c].cls}">${shapeSVG(c)}</div>` : '');
  $('#wait-title').dataset.answered = '1';
}
function startBar(deadline, total) {
  stopBar();
  const bar = $('#pq-bar');
  const f = () => {
    const rem = deadline - performance.now();
    bar.style.transform = `scaleX(${Math.max(0, rem / total)})`;
    bar.style.background = rem < 5000 ? 'var(--xred)' : 'var(--xgreen)';
    // al iets ingevuld maar niet op de knop gedrukt? Dan telt dat getal toch mee
    if (rem < 600 && st.map && !answeredNow() && mapPin) { answer(mapPin); return; }
    if (rem < 600 && st.txt && !answeredNow() && txtValue()) { answer(txtValue()); return; }
    if (rem < 600 && st.est && !answeredNow() && estValue() !== null) { answer(estValue()); return; }
    if (rem <= 0) { stopBar(); if (st.phase === 'question' && !answeredNow()) showWait('Tijd is op! ⏰', 'Wachten op de uitslag…', null); return; }
    barRAF = requestAnimationFrame(f);
  };
  f();
}
function stopBar() {
  cancelAnimationFrame(barRAF);
  barRAF = null;
  delete $('#wait-title').dataset.answered;
}
$('#pad').addEventListener('click', (e) => {
  const b = e.target.closest('button[data-c]');
  if (b) answer(Number(b.dataset.c));
});
$('#vote').addEventListener('click', (e) => { const b = e.target.closest('button[data-id]'); if (b) answer(b.dataset.id); });
/* Kaartvraag. Tikken = prikken, twee vingers = zoomen en schuiven. Met één vinger slepen verplaatst de
   punaise, of schuift de kaart als je bent ingezoomd. Een punt p (0-1) op de kaart staat in beeld op x + p * z. */
const MAX_ZOOM = 8;
let mapPin = null, view = { z: 1, x: 0, y: 0 }, grip = null, moved = false;
const fingers = new Map();
function drawMap() {
  $('#map-clip img').style.transform = `translate(${view.x * 100}%, ${view.y * 100}%) scale(${view.z})`;
  const c = mapPin && [view.x + mapPin[0] / 1000 * view.z, view.y + mapPin[1] / 1000 * view.z];
  $('#map-pin').hidden = !c || c.some((v) => v < -0.001 || v > 1.001);
  if (c) { $('#map-pin').style.left = `${c[0] * 100}%`; $('#map-pin').style.top = `${c[1] * 100}%`; }
}
function setPin(c) {
  mapPin = c;
  $('#map-btn').disabled = !c;
  $('#map-btn').textContent = c ? 'Prik hier! 📍' : 'Tik op de kaart';
  drawMap();
}
function setView(z, x, y) {
  z = Math.min(MAX_ZOOM, Math.max(1, z));
  const edge = (v) => Math.min(0, Math.max(1 - z, v)); // de kaart vult altijd het hele kader
  view = { z, x: edge(x), y: edge(y) };
  drawMap();
}
function resetMap() { fingers.clear(); grip = null; moved = false; $('#map-clip').classList.remove('busy'); setView(1, 0, 0); setPin(null); }
function inBox(x, y) { const r = $('#map-clip').getBoundingClientRect(); return [(x - r.left) / r.width, (y - r.top) / r.height]; }
function pinAt(e) {
  const p = inBox(e.clientX, e.clientY), f = (v, o) => Math.round(Math.min(1, Math.max(0, (Math.min(1, Math.max(0, v)) - o) / view.z)) * 1000);
  setPin([f(p[0], view.x), f(p[1], view.y)]);
}
/* onthoud welk punt van de kaart onder de vinger(s) ligt, zodat het daar blijft */
function middle() {
  const l = [...fingers.values()].slice(0, 2), n = l.length;
  return { at: inBox(l.reduce((s, p) => s + p.x, 0) / n, l.reduce((s, p) => s + p.y, 0) / n), gap: n > 1 ? Math.max(20, Math.hypot(l[0].x - l[1].x, l[0].y - l[1].y)) : 0 };
}
function takeGrip() {
  if (!fingers.size) { grip = null; return; }
  const m = middle();
  grip = { gap: m.gap, z: view.z, p: [(m.at[0] - view.x) / view.z, (m.at[1] - view.y) / view.z] };
}
const mapWrap = $('#map .map-wrap');
mapWrap.addEventListener('pointerdown', (e) => {
  if (e.button) return;
  e.preventDefault();
  if (!fingers.size) moved = false;
  const b = inBox(e.clientX, e.clientY);
  fingers.set(e.pointerId, { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, inside: b.every((v) => v >= -0.03 && v <= 1.03) });
  mapWrap.setPointerCapture(e.pointerId);
  if (fingers.size > 1) { moved = true; $('#map-clip').classList.add('busy'); }
  takeGrip();
});
mapWrap.addEventListener('pointermove', (e) => {
  const f = fingers.get(e.pointerId);
  if (!f) return;
  f.x = e.clientX; f.y = e.clientY;
  if (fingers.size === 1) {
    if (!moved && Math.hypot(f.x - f.x0, f.y - f.y0) < 8) return; // een tik trilt altijd een beetje
    if (view.z === 1) { if (f.inside && (!moved || f.drag)) { f.drag = moved = true; pinAt(e); } return; }
    if (!moved) { moved = true; $('#map-clip').classList.add('busy'); takeGrip(); return; }
  }
  const m = middle(), z = Math.min(MAX_ZOOM, Math.max(1, grip.gap && m.gap ? grip.z * m.gap / grip.gap : view.z));
  setView(z, m.at[0] - grip.p[0] * z, m.at[1] - grip.p[1] * z);
});
function liftFinger(e) {
  const f = fingers.get(e.pointerId);
  if (!f) return;
  fingers.delete(e.pointerId);
  if (e.type === 'pointerup' && !moved && f.inside) pinAt(e);
  if (!fingers.size) $('#map-clip').classList.remove('busy');
  takeGrip();
}
mapWrap.addEventListener('pointerup', liftFinger);
mapWrap.addEventListener('pointercancel', liftFinger);
mapWrap.addEventListener('wheel', (e) => { // op een laptop: scrollen
  e.preventDefault();
  const [x, y] = inBox(e.clientX, e.clientY), z = Math.min(MAX_ZOOM, Math.max(1, view.z * Math.exp(-e.deltaY / 400)));
  setView(z, x - (x - view.x) / view.z * z, y - (y - view.y) / view.z * z);
}, { passive: false });
$('#map-btn').addEventListener('click', () => { if (mapPin) answer(mapPin); });
/* Alleen hele getallen. Na een komma telt niets meer mee, anders wordt 39,4 ineens 394.
   Een punt mag wel als duizendpunt (499.072); 39.4 wordt gewoon 39. */
let estText = '', estComma = false;
function cleanEst(v) {
  if (v.length < estText.length) estComma = false; // iets weggehaald: weer verder typen
  if (estComma && v.length > estText.length) return estText;
  if (v.includes(',')) { v = v.split(',')[0]; estComma = /\d/.test(v); }
  v = v.replace(/[^\d.]/g, '');
  return v.replace(/\./g, '').length > 9 ? estText : v;
}
function estValue() {
  const [a, ...rest] = $('#est-input').value.split('.');
  let n = a;
  for (const d of rest) { if (d.length !== 3) break; n += d; }
  return n && n.length <= 9 ? Number(n) : null;
}
function showEst() {
  const v = estValue();
  $('#est-show').textContent = (v === null ? '' : fmtEst(v, st.est)) + (estComma ? ' (alleen hele getallen)' : '');
  $('#est-btn').disabled = v === null;
}
$('#est-input').addEventListener('input', (e) => { e.target.value = estText = cleanEst(e.target.value); showEst(); });
$('#est').addEventListener('submit', (e) => { e.preventDefault(); if (estValue() !== null) { $('#est-input').blur(); answer(estValue()); } });
/* zelf een woord typen */
const txtValue = () => $('#txt-input').value.replace(/\s+/g, ' ').trim();
$('#txt-input').addEventListener('input', () => { $('#txt-btn').disabled = !/[a-z]/i.test(txtValue()); });
$('#txt').addEventListener('submit', (e) => { e.preventDefault(); if (/[a-z]/i.test(txtValue())) { $('#txt-input').blur(); answer(txtValue()); } });
function answer(c) {
  if (!st || st.phase !== 'question' || answeredNow()) return;
  pending = { gid: st.gid, q: st.qi, c, acked: false };
  savePending();
  buzz(30);
  const send = () => channel?.send({ type: 'broadcast', event: 'answer', payload: { id: me.id, name: me.name, q: pending.q, c: pending.c } });
  send();
  clearInterval(ansRetry);
  let tries = 0;
  ansRetry = setInterval(() => {
    if (!pending || pending.acked || tries++ > 6 || !st || st.phase !== 'question') { clearInterval(ansRetry); return; }
    send();
  }, 1500);
  renderAnswered();
}
function renderResult(board) {
  stopBar();
  const mine = myRow();
  const r = st.res?.[me.id];
  const total = st.pl.length;
  const rank = mine ? mine[4] : '?';
  const score = mine ? mine[2] : 0;
  const streak = mine ? mine[3] : 0;
  let cls, head, joke, mood;
  const est = st.est;
  const diff = est && r ? estDiff(r[2], st.cor) : null;
  if (!r) { cls = 'late'; head = 'Te laat! ⏰'; joke = pick(TEXTS.telaat); mood = 'sad'; }
  else if (st.map) {
    const m = MAPS[st.map], dist = mapDist(r[2], st.cor, m);
    cls = r[1] >= 500 ? 'good' : 'late'; mood = r[1] >= 500 ? 'cheer' : 'happy';
    head = dist <= m.raak ? 'Raak! 🎯' : `${fmtDist(dist, m)} ernaast`;
    joke = 'Kijk op het grote scherm waar het ligt 📍';
  }
  else if (st.vote) {
    const plek = r[1] ? 6 - r[1] / 200 : 0; // 1000 punten = plek 1, 200 punten = plek 5
    cls = plek ? 'good' : 'late'; mood = r[0] ? 'cheer' : 'happy';
    head = r[0] ? 'Goed gestemd!' : plek ? `Jouw keuze is ${plek}e!` : 'Net niet!';
    joke = r[0] ? 'De meeste mensen denken er net zo over 🍻' : plek ? 'Lekker, toch punten! 🍻' : 'Jouw keuze staat niet in de top 5 😄';
  }
  else if (est && !est.exact) {
    cls = r[1] >= 500 ? 'good' : 'late'; mood = r[1] >= 500 ? 'cheer' : 'happy';
    head = diff === 0 ? 'Precies goed! 🎯' : fmtNum(r[2], est.year);
    joke = diff === 0 ? 'Hoe wist je dat?!' : `Je zat er ${fmtNum(diff)}${est.year ? ' jaar' : ''} naast.`;
  }
  else if (r[0]) { cls = 'good'; head = 'Goed! ✓'; joke = pick(TEXTS.goed); mood = 'cheer'; }
  else { cls = 'bad'; head = 'Fout! ✗'; joke = pick(TEXTS.fout); mood = 'shock'; }
  const lead = st.lead || { ids: [], kind: 'none' }; // op de tussenstand vergeleken met de vorige tussenstand, anders met de vorige vraag
  const iLead = lead.ids.includes(me.id), leadNew = iLead && ['first', 'new', 'solo'].includes(lead.kind);
  let html = `<div id="m-res"></div>`;
  if (!board) {
    html += `<div class="res-head ${cls}">${head}</div>`;
    html += `<div class="res-points">+${r ? r[1] : 0} punten</div>`;
    html += `<div class="res-joke">${joke}</div>`;
    if (st.map) { /* de plek staat op het grote scherm */ }
    else if (st.vote) { if (st.cor.length) html += `<div class="hint">Meeste stemmen: <b>${esc(voteNames(st.cor))}</b></div>`; }
    else if (st.txt) html += `<div class="hint">Het goede antwoord was: <b>${esc(st.cor)}</b></div>`;
    else if (est && !(est.exact && r && r[0])) html += `<div class="hint">Het goede antwoord was: <b>${esc(fmtEst(st.cor, est))}</b></div>`;
    else if (!est && (!r || !r[0])) html += `<div class="hint" style="display:flex;align-items:center;gap:.5em">Het goede antwoord was: <span class="mini-ans ${ANSWERS[st.cor].cls}">${shapeSVG(st.cor)}</span></div>`;
  } else {
    html += `<div class="big-msg">Je staat ${rank}e! ${rank === 1 ? '🏆' : rank <= 3 ? '🎖️' : ''}</div>`;
    html += `<div class="sub-msg">Kijk naar de tussenstand op het grote scherm 📋</div>`;
  }
  html += `<div class="res-meta"><span class="chip">🏅 ${rank}e van ${total}</span><span class="chip">⭐ ${score}</span>${streak >= 2 ? `<span class="chip">🔥 ${streak} op rij!</span>` : ''}</div>`;
  if (leadNew || (iLead && (board || lead.kind === 'tie'))) {
    html += `<div class="lead-note">👑 ${{ first: 'Jij bent de eerste leider!', new: 'Jij bent de nieuwe leider!', solo: 'Jij staat nu alleen bovenaan!', same: 'Jij bent nog steeds de leider!', tie: 'Jij staat gedeeld eerste!' }[lead.kind]}</div>`;
  } else if (board && lead.ids.length) {
    html += `<div class="hint">${{ first: 'Eerste leider', new: 'Nieuwe leider', solo: 'Alleen aan kop', same: 'Nog steeds de leider', tie: 'Samen bovenaan' }[lead.kind]}: ${esc(lead.name)} 👑</div>`;
  }
  $('#res-box').innerHTML = html;
  mountMascot($('#m-res'), board ? (leadNew ? 'cheer' : 'happy') : mood);
  $('#m-res').style.width = 'min(7.5em, 19vh)';
  show('p-res');
  if (!board && r && (st.map || (est && !est.exact) ? r[1] >= 700 : r[0])) { buzz([40, 60, 40]); confettiBurst({ particleCount: 60, origin: { y: 0.35 } }); }
  if (!board && r && !st.vote && !st.map && (!est || est.exact) && !r[0]) buzz(200);
  if (leadNew) setTimeout(() => confettiBurst({ particleCount: 90, origin: { y: 0.3 }, colors: ['#f7b801', '#ffd43b', '#ffffff'] }), 300);
}
function renderPodium() {
  stopBar();
  const idx = st.pl.findIndex((p) => p[0] === me.id);
  const pos = idx + 1;
  const n = st.pl.length;
  const step = st.step || 0;
  const revealed = (pos === 3 && step >= 1) || (pos === 2 && step >= 2) || (pos === 1 && step >= 3);
  const medal = ['🥇', '🥈', '🥉'][pos - 1];
  const score = idx >= 0 ? st.pl[idx][2] : 0;
  if (pos >= 1 && pos <= 3 && revealed) {
    const t = pos === 1 ? 'Jij hebt gewonnen!!! 🏆' : `Jij bent ${pos}e! Op het podium!`;
    showWait(`${medal} ${t}`, `${score} punten. ${pos === 1 ? 'Quizkampioen! 👑' : 'Wat een topper! 🎄'}`, 'cheer');
    confettiRain(pos === 1 ? 4000 : 2000);
    buzz([60, 40, 60, 40, 120]);
  } else if (step < 3) {
    showWait('<span class="drum">🥁 Tromgeroffel…</span>', 'Wie staat er op het podium?<br>Kijk naar het grote scherm! 👀', 'think');
  } else {
    showWait(`Je bent ${pos}e van de ${n}! 🎄`, `${score} punten. ${pos <= n / 2 ? 'Netjes gedaan!' : 'Volgend jaar beter… 😉'} Fijne kerst! 🎅`, 'happy');
  }
}

/* ---------- scherm wakker houden + terugkomen ---------- */
async function requestWakeLock() {
  try { if ('wakeLock' in navigator && !wakeLock) { wakeLock = await navigator.wakeLock.request('screen'); wakeLock.addEventListener('release', () => { wakeLock = null; }); } } catch (e) { /* mag mislukken */ }
}
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && channel && me) { hello(true); requestWakeLock(); }
});

/* ---------- start ---------- */
(function init() {
  if (!window.supabase) { showJoin('Kon de live-verbinding niet laden. Check je internet en herlaad 🙏'); return; }
  const stored = pin ? loadMe(pin) : null;
  if (stored && stored.id && stored.name) { me = stored; connect(); }
  else showJoin('');
})();
