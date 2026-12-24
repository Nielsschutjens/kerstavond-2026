/* =========================================================
   De Grote Kerstavond Quiz — gedeelde code (host + spelers)
   ========================================================= */
'use strict';

const CONFIG = {
  supabaseUrl: 'https://vmilctzytjfqgkxobmsh.supabase.co',
  // Publishable key: mag publiek in de frontend staan.
  supabaseKey: 'sb_publishable_cz0WA8g9uN3O1fiKFEaBMA_ueha115F',
  channelPrefix: 'kerstquiz-',
};

/* ---------- nette adressen (zonder .html) ---------- */
// GitHub Pages opent host.html ook als /host; een gewone lokale server kent alleen de bestandsnaam.
const CLEAN_URLS = location.hostname.endsWith('github.io');
const pageUrl = (name) => (CLEAN_URLS ? name : name + '.html');
const cleanPath = (path) => path.replace(/\/index\.html$/, '/').replace(/\.html$/, '');
if (CLEAN_URLS && location.pathname.endsWith('.html')) {
  history.replaceState(history.state, '', cleanPath(location.pathname) + location.search + location.hash);
}

/* ---------- kleine hulpjes ---------- */
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
function shuffle(a) {
  a = a.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
function uid() {
  const r = (window.crypto && crypto.randomUUID) ? crypto.randomUUID() : (Math.random().toString(36).slice(2) + Date.now().toString(36));
  return r.replace(/-/g, '').slice(0, 12);
}
function cleanName(n) {
  return String(n ?? '').replace(/[\u0000-\u001f<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, 24);
}
function makeClient() {
  return window.supabase.createClient(CONFIG.supabaseUrl, CONFIG.supabaseKey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    realtime: { params: { eventsPerSecond: 40 } },
  });
}

/* ---------- kaartvragen ---------- */
// Randen van elke kaart in graden. Een prik is [x, y], allebei 0 tot 1000. raak = zo dichtbij telt als precies goed (preciezer prikken kan niet met een vinger).
const MAPS = {
  nederland: { img: 'assets/nederland.svg', alt: 'Kaart van Nederland', w: 3.293, e: 7.2945, n: 53.6063, s: 50.7022, per: 1, step: 1, unit: 'km', raak: 5, ar: 810 / 935 },
  denbosch: { img: 'assets/denbosch.svg', alt: 'Kaart van Den Bosch', w: 5.2845, e: 5.3185, n: 51.7008, s: 51.6766, per: 1000, step: 10, unit: 'm', raak: 50, ar: 810 / 935 },
  wereld: { img: 'assets/wereld.svg', alt: 'Wereldkaart', w: -170, e: 180, n: 80, s: -57, per: 1, step: 10, unit: 'km', raak: 300, ar: 1.7 },
};
const toMap = ([lat, lon], m) => [Math.round((lon - m.w) / (m.e - m.w) * 1000), Math.round((m.n - lat) / (m.n - m.s) * 1000)];
// afstand in de eenheid van de kaart: hele kilometers, of meters per 10
function mapDist(a, b, m) {
  const [p, q] = [a, b].map(([x, y]) => [(m.n - y / 1000 * (m.n - m.s)) * Math.PI / 180, (m.w + x / 1000 * (m.e - m.w)) * Math.PI / 180]);
  const h = Math.sin((p[0] - q[0]) / 2) ** 2 + Math.cos(p[0]) * Math.cos(q[0]) * Math.sin((p[1] - q[1]) / 2) ** 2; // over de bol, zodat het ook op de wereldkaart klopt
  const km = 12742 * Math.asin(Math.min(1, Math.sqrt(h)));
  return Math.round(km * m.per / m.step) * m.step;
}
const fmtDist = (d, m) => `${d.toLocaleString('nl-NL')} ${m.unit}`;

/* ---------- stemvragen ---------- */
const voteNames = (names) => (names.length > 3 ? `${names.length} spelers met evenveel stemmen` : names.join(' & '));

/* ---------- inschattingsvragen ---------- */
// 1665 -> 1.665 treden; een jaartal krijgt geen punt
const fmtNum = (n, year) => (year ? String(n) : Number(n).toLocaleString('nl-NL', { maximumFractionDigits: 1 }));
const fmtEst = (n, est) => `${fmtNum(n, est.year)}${est.unit ? ' ' + est.unit : ''}`;
const estDiff = (guess, correct) => Math.round(Math.abs(guess - correct) * 10) / 10;

/* ---------- antwoordvormen (kerst-doodles) ---------- */
function snowflakePath() {
  let d = '';
  for (let k = 0; k < 6; k++) {
    const a = (k * 60 - 90) * Math.PI / 180;
    const ex = 50 + 38 * Math.cos(a), ey = 50 + 38 * Math.sin(a);
    d += `M50 50 L${ex.toFixed(1)} ${ey.toFixed(1)} `;
    const bx = 50 + 23 * Math.cos(a), by = 50 + 23 * Math.sin(a);
    for (const s of [-1, 1]) {
      const b = a + s * 0.75;
      d += `M${bx.toFixed(1)} ${by.toFixed(1)} L${(bx + 12 * Math.cos(b)).toFixed(1)} ${(by + 12 * Math.sin(b)).toFixed(1)} `;
    }
  }
  return d.trim();
}
const SHAPES = {
  hart: '<path class="fillshape" d="M50 86 C22 66 8 49 13 32 C18 15 41 12 50 31 C59 12 82 15 87 32 C92 49 78 66 50 86 Z"/>',
  vlok: `<path d="${snowflakePath()}" fill="none" stroke="var(--ink)" stroke-width="14" stroke-linecap="round"/>` +
        `<path d="${snowflakePath()}" fill="none" stroke="#fff" stroke-width="6.5" stroke-linecap="round"/>`,
  ster: '<path class="fillshape" d="M50 9 L61.5 37.5 L91 39.5 L68.5 58.5 L75.5 88 L50 72 L24.5 88 L31.5 58.5 L9 39.5 L38.5 37.5 Z"/>',
  boom: '<path class="fillshape" d="M50 6 L77 41 L65 41 L87 70 L13 70 L35 41 L23 41 Z"/><path class="fillshape" d="M43 70 L57 70 L57 88 L43 88 Z"/>',
};
const ANSWERS = [
  { shape: 'hart', cls: 'a0', name: 'rood hartje' },
  { shape: 'vlok', cls: 'a1', name: 'blauwe sneeuwvlok' },
  { shape: 'ster', cls: 'a2', name: 'gele ster' },
  { shape: 'boom', cls: 'a3', name: 'groen boompje' },
];
function shapeSVG(i, cls = '') {
  return `<svg class="shape ${cls}" viewBox="0 0 100 100" aria-hidden="true">${SHAPES[ANSWERS[i].shape]}</svg>`;
}

/* ---------- SVG-filters voor de wiebelige, handgetekende lijnen ---------- */
function injectDoodleDefs() {
  if ($('#doodle-defs')) return;
  const f = (id, seed, scale) => `<filter id="${id}" x="-5%" y="-5%" width="110%" height="110%"><feTurbulence type="fractalNoise" baseFrequency="0.035" numOctaves="2" seed="${seed}"/><feDisplacementMap in="SourceGraphic" scale="${scale}" xChannelSelector="R" yChannelSelector="G"/></filter>`;
  const div = document.createElement('div');
  div.innerHTML = `<svg id="doodle-defs" width="0" height="0" style="position:absolute" aria-hidden="true"><defs>${f('boil1', 1, 3)}${f('boil2', 7, 3)}${f('boil3', 13, 3)}</defs></svg>`;
  document.body.prepend(div.firstChild);
}

/* ---------- kerstslinger met lampjes ---------- */
function garlandSVG(swags = 8) {
  const W = 1600, sw = W / swags, colors = ['#e63946', '#f7b801', '#2b9348', '#4dabf7', '#ff8fab'];
  let wire = `M0 8`, bulbs = '', n = 0;
  for (let s = 0; s < swags; s++) {
    const x0 = s * sw, x2 = x0 + sw, x1 = x0 + sw / 2;
    wire += ` Q${x1} 56 ${x2} 8`;
    for (const t of [0.22, 0.5, 0.78]) {
      const x = (1 - t) ** 2 * x0 + 2 * (1 - t) * t * x1 + t * t * x2;
      const y = (1 - t) ** 2 * 8 + 2 * (1 - t) * t * 56 + t * t * 8;
      const c = colors[n++ % colors.length];
      const rot = ((n * 37) % 30) - 15;
      bulbs += `<g class="bulb" transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${rot})"><rect x="-6" y="-2" width="12" height="9" rx="2" fill="#495057" stroke="#2b2d42" stroke-width="2.5"/><path d="M0 7 C-11 12 -10 30 0 34 C10 30 11 12 0 7 Z" fill="${c}" stroke="#2b2d42" stroke-width="3"/><path d="M-3 14 Q-5 20 -3 25" stroke="#fff" stroke-width="2.5" fill="none" stroke-linecap="round" opacity=".7"/></g>`;
    }
  }
  return `<svg class="garland" viewBox="0 0 ${W} 96" preserveAspectRatio="xMidYMin meet" aria-hidden="true"><path d="${wire}" fill="none" stroke="#2b9348" stroke-width="5" stroke-linecap="round"/>${bulbs}</svg>`;
}
function addSnow(count = 14) {
  const box = document.createElement('div');
  box.className = 'snow';
  for (let i = 0; i < count; i++) {
    const s = document.createElement('span');
    s.textContent = pick(['❄', '❅', '❆', '✻']);
    s.style.left = `${Math.random() * 100}%`;
    s.style.animationDuration = `${12 + Math.random() * 14}s`;
    s.style.animationDelay = `${-Math.random() * 26}s`;
    s.style.fontSize = `${1 + Math.random() * 1.4}em`;
    box.appendChild(s);
  }
  document.body.prepend(box);
}

/* ---------- Kwibus, de mascotte ---------- */
function mascotSVG() {
  return `
<svg class="kwibus" viewBox="0 0 200 236" aria-hidden="true">
  <g class="m-all">
    <g class="pt arms-down" stroke="var(--ink)" stroke-width="7" stroke-linecap="round" fill="none">
      <path d="M40 150 Q18 166 24 190"/><path d="M160 150 Q182 166 176 190"/>
    </g>
    <g class="pt arms-up" stroke="var(--ink)" stroke-width="7" stroke-linecap="round" fill="none">
      <path class="arm-l" d="M42 134 Q16 108 22 78"/><path class="arm-r" d="M158 134 Q184 108 178 78"/>
    </g>
    <ellipse cx="76" cy="220" rx="20" ry="9" fill="var(--ink)"/>
    <ellipse cx="124" cy="220" rx="20" ry="9" fill="var(--ink)"/>
    <path class="m-body" d="M100 54 C152 52 174 96 171 144 C168 194 138 216 100 216 C62 216 31 194 29 144 C27 96 48 56 100 54 Z" fill="#ffc94d" stroke="var(--ink)" stroke-width="6"/>
    <path d="M60 182 Q100 204 140 182" fill="none" stroke="#e9a91f" stroke-width="5" stroke-linecap="round" opacity=".7"/>
    <!-- kerstmuts -->
    <path d="M58 80 C66 36 112 12 152 26 C168 32 178 46 180 62 L166 66 C162 56 156 50 148 48 C152 60 150 72 146 80 Z" fill="var(--xred)" stroke="var(--ink)" stroke-width="5" stroke-linejoin="round"/>
    <rect x="46" y="70" width="110" height="22" rx="11" fill="#fff" stroke="var(--ink)" stroke-width="5"/>
    <circle cx="174" cy="68" r="12" fill="#fff" stroke="var(--ink)" stroke-width="5"/>
    <!-- wangen -->
    <circle cx="60" cy="146" r="10" fill="var(--pink)" opacity=".75"/>
    <circle cx="140" cy="146" r="10" fill="var(--pink)" opacity=".75"/>
    <!-- wenkbrauwen -->
    <g class="pt brow-sad" stroke="var(--ink)" stroke-width="5" stroke-linecap="round"><path d="M62 106 L86 98"/><path d="M114 98 L138 106"/></g>
    <g class="pt brow-up" stroke="var(--ink)" stroke-width="5" stroke-linecap="round" fill="none"><path d="M60 98 Q74 86 88 96"/><path d="M112 96 Q126 86 140 98"/></g>
    <!-- ogen -->
    <g class="pt eyes-open">
      <g class="blink"><ellipse cx="78" cy="122" rx="14" ry="16" fill="#fff" stroke="var(--ink)" stroke-width="5"/>
      <ellipse cx="122" cy="122" rx="14" ry="16" fill="#fff" stroke="var(--ink)" stroke-width="5"/>
      <circle class="pupil" cx="81" cy="125" r="6.5" fill="var(--ink)"/><circle class="pupil" cx="125" cy="125" r="6.5" fill="var(--ink)"/>
      <circle cx="83" cy="122" r="2" fill="#fff"/><circle cx="127" cy="122" r="2" fill="#fff"/></g>
    </g>
    <g class="pt eyes-happy" stroke="var(--ink)" stroke-width="6" stroke-linecap="round" fill="none">
      <path d="M64 126 Q78 108 92 126"/><path d="M108 126 Q122 108 136 126"/>
    </g>
    <g class="pt eyes-shock">
      <ellipse cx="78" cy="120" rx="17" ry="20" fill="#fff" stroke="var(--ink)" stroke-width="5"/>
      <ellipse cx="122" cy="120" rx="17" ry="20" fill="#fff" stroke="var(--ink)" stroke-width="5"/>
      <circle cx="78" cy="121" r="4" fill="var(--ink)"/><circle cx="122" cy="121" r="4" fill="var(--ink)"/>
    </g>
    <!-- monden -->
    <path class="pt mouth-smile" d="M82 152 Q100 172 118 152" fill="none" stroke="var(--ink)" stroke-width="6" stroke-linecap="round"/>
    <g class="pt mouth-grin"><path d="M74 148 Q100 194 126 148 Z" fill="#8c2135" stroke="var(--ink)" stroke-width="5" stroke-linejoin="round"/><path d="M88 170 Q100 162 112 170 Q106 180 100 180 Q94 180 88 170 Z" fill="#ff8fab"/></g>
    <ellipse class="pt mouth-o" cx="100" cy="162" rx="11" ry="14" fill="#8c2135" stroke="var(--ink)" stroke-width="5"/>
    <path class="pt mouth-frown" d="M84 168 Q100 152 116 168" fill="none" stroke="var(--ink)" stroke-width="6" stroke-linecap="round"/>
    <path class="pt mouth-think" d="M84 160 Q92 152 100 160 Q108 168 116 160" fill="none" stroke="var(--ink)" stroke-width="5" stroke-linecap="round"/>
    <path class="pt tear" d="M140 132 Q133 146 140 152 Q148 146 140 132 Z" fill="#74c0fc" stroke="var(--ink)" stroke-width="3"/>
    <g class="pt sparkles" fill="var(--gold)" stroke="var(--ink)" stroke-width="3" stroke-linejoin="round">
      <path d="M22 40 L27 52 L39 57 L27 62 L22 74 L17 62 L5 57 L17 52 Z"/>
      <path d="M186 104 L190 113 L199 117 L190 121 L186 130 L182 121 L173 117 L182 113 Z"/>
      <path d="M30 196 L33 203 L40 206 L33 209 L30 216 L27 209 L20 206 L27 203 Z"/>
    </g>
    <g class="pt sweat"><path d="M48 98 Q42 110 48 114 Q54 110 48 98 Z" fill="#74c0fc" stroke="var(--ink)" stroke-width="3"/></g>
  </g>
</svg>`;
}
function mountMascot(el, mood = 'idle') {
  el.classList.add('mascot');
  el.innerHTML = mascotSVG();
  el.dataset.mood = mood;
}
function setMood(el, mood) {
  if (!el) return;
  el.dataset.mood = mood;
  el.classList.remove('pop');
  void el.offsetWidth; // herstart animatie
  el.classList.add('pop');
}

/* ---------- geluid (alles gegenereerd met Web Audio, geen bestanden nodig) ---------- */
const Sound = {
  enabled: localStorage.getItem('quiz-geluid') !== 'uit',
  ctx: null,
  master: null,
  noiseBuf: null,
  musicTimer: null,
  unlock() {
    try {
      if (!this.ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        this.ctx = new AC();
        this.master = this.ctx.createGain();
        this.master.gain.value = 0.9;
        this.master.connect(this.ctx.destination);
        const len = this.ctx.sampleRate * 2;
        this.noiseBuf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
        const d = this.noiseBuf.getChannelData(0);
        for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      }
      if (this.ctx.state === 'suspended') this.ctx.resume();
    } catch (e) { /* geen geluid, geen probleem */ }
  },
  setEnabled(on) {
    this.enabled = on;
    localStorage.setItem('quiz-geluid', on ? 'aan' : 'uit');
    if (!on) this.stopMusic();
  },
  ok() { return this.enabled && this.ctx && this.ctx.state === 'running'; },
  tone(freq, dur, { type = 'sine', vol = 0.2, when = 0, slideTo = null, attack = 0.005 } = {}) {
    if (!this.ok()) return;
    const t = this.ctx.currentTime + when;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(this.master);
    o.start(t);
    o.stop(t + dur + 0.05);
  },
  noise(dur, { vol = 0.3, when = 0, freq = 2000, q = 0.8, ftype = 'bandpass' } = {}) {
    if (!this.ok()) return;
    const t = this.ctx.currentTime + when;
    const s = this.ctx.createBufferSource();
    s.buffer = this.noiseBuf;
    const f = this.ctx.createBiquadFilter();
    f.type = ftype; f.frequency.value = freq; f.Q.value = q;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f).connect(g).connect(this.master);
    s.start(t, Math.random());
    s.stop(t + dur + 0.05);
  },
  // klank met optioneel filter en vibrato: de basis voor de cartoon-geluidjes
  synth(freq, dur, { type = 'sawtooth', vol = 0.15, when = 0, slideTo = null, filter = null, ftype = 'bandpass', q = 1, vib = 0, vibRate = 6, attack = 0.01 } = {}) {
    if (!this.ok()) return;
    const t = this.ctx.currentTime + when;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    if (vib) {
      const lfo = this.ctx.createOscillator();
      const depth = this.ctx.createGain();
      lfo.frequency.value = vibRate;
      depth.gain.value = vib;
      lfo.connect(depth).connect(o.frequency);
      lfo.start(t);
      lfo.stop(t + dur + 0.05);
    }
    let out = o;
    if (filter) {
      const f = this.ctx.createBiquadFilter();
      f.type = ftype; f.frequency.value = filter; f.Q.value = q;
      o.connect(f);
      out = f;
    }
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + attack);
    g.gain.setValueAtTime(vol, t + Math.max(attack, dur * 0.6));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    out.connect(g).connect(this.master);
    o.start(t);
    o.stop(t + dur + 0.05);
  },

  /* --- cartoon-geluidjes --- */
  pop() { this.tone(520, 0.12, { type: 'triangle', vol: 0.25, slideTo: 1040 }); this.tone(1300, 0.08, { type: 'sine', vol: 0.1, when: 0.06 }); },
  boing(when = 0) { this.synth(140, 0.55, { type: 'triangle', vol: 0.3, slideTo: 260, vib: 45, vibRate: 17, attack: 0.005, when }); },
  quack(when = 0) { // eendje, twee keer
    for (const w of [0, 0.22]) {
      this.synth(360, 0.17, { vol: 0.8, slideTo: 250, filter: 1150, q: 4, when: when + w });
      this.synth(360, 0.17, { vol: 0.32, slideTo: 250, filter: 2600, q: 5, when: when + w });
    }
  },
  squeak(when = 0) { // piepend badeendje
    this.synth(1500, 0.12, { type: 'sine', vol: 0.16, slideTo: 2300, when });
    this.synth(2100, 0.14, { type: 'sine', vol: 0.14, slideTo: 1400, when: when + 0.14 });
  },
  slideUp(when = 0) { this.synth(450, 0.5, { type: 'sine', vol: 0.18, slideTo: 1700, vib: 14, vibRate: 7, when }); },
  slideDown(when = 0) { this.synth(1500, 0.6, { type: 'sine', vol: 0.18, slideTo: 380, vib: 14, vibRate: 7, when }); },
  honk(when = 0) { // fietstoeter: toet-toet
    for (const w of [0, 0.2]) {
      this.synth(370, 0.15, { type: 'square', vol: 0.12, filter: 1400, ftype: 'lowpass', when: when + w });
      this.synth(466, 0.15, { type: 'square', vol: 0.1, filter: 1400, ftype: 'lowpass', when: when + w });
    }
  },
  hihi(when = 0) { // giechel
    [880, 990, 880, 1046].forEach((f, i) => this.synth(f, 0.09, { type: 'sine', vol: 0.22, slideTo: f * 1.25, when: when + i * 0.11 }));
  },
  _lastFunny: -1,
  funny() { // willekeurig grappig geluidje, nooit twee keer hetzelfde achter elkaar
    const all = ['boing', 'quack', 'squeak', 'slideUp', 'honk', 'hihi'];
    let i;
    do { i = Math.floor(Math.random() * all.length); } while (i === this._lastFunny);
    this._lastFunny = i;
    this[all[i]]();
  },

  /* --- spelgeluiden --- */
  click() { // antwoord binnen: bloop, elke keer een andere toonhoogte
    const f = 330 + Math.random() * 330;
    this.synth(f, 0.12, { type: 'sine', vol: 0.14, slideTo: f * 2.4 });
  },
  _tock: false,
  tick(urgent) { // tik-tak als een houtblokje
    this._tock = !this._tock;
    const f = (this._tock ? 620 : 820) * (urgent ? 1.35 : 1);
    this.tone(f, 0.06, { type: 'sine', vol: urgent ? 0.3 : 0.2, attack: 0.002 });
    this.noise(0.03, { vol: urgent ? 0.08 : 0.05, freq: f * 3, q: 4 });
  },
  whoosh() { // nieuwe vraag: afwisselend zwiep, glijfluit of boing
    const k = Math.floor(Math.random() * 3);
    if (k === 0) { this.noise(0.45, { vol: 0.25, freq: 900, q: 0.6, ftype: 'bandpass' }); this.tone(300, 0.4, { type: 'sine', vol: 0.08, slideTo: 900 }); }
    else if (k === 1) this.slideUp();
    else this.boing();
  },
  sleigh() { for (let i = 0; i < 10; i++) this.tone(2400 + (i % 2) * 300, 0.09, { type: 'triangle', vol: 0.06, when: i * 0.06 }); },
  reveal() { // goed antwoord: jingle + joepie-glijfluit
    [523, 659, 784, 1047].forEach((f, i) => this.tone(f, 0.35, { type: 'triangle', vol: 0.18, when: i * 0.08 }));
    this.noise(0.25, { vol: 0.15, freq: 6000, ftype: 'highpass' });
    this.slideUp(0.4);
  },
  sad() { // niemand goed: wah wah wah waaah (treurige trombone)
    [[311, 0, 0.42], [294, 0.45, 0.42], [277, 0.9, 0.42], [262, 1.35, 1.3]].forEach(([f, w, d], i) => {
      const last = i === 3;
      this.synth(f, d, { vol: 0.2, slideTo: f * 0.97, filter: 900, ftype: 'lowpass', q: 2, vib: last ? 9 : 0, vibRate: 5, attack: 0.04, when: w });
    });
  },
  drama() { // tussenstand: dun dun DUUUN
    [[220, 0, 0.22], [208, 0.28, 0.22], [165, 0.56, 1.4]].forEach(([f, w, d], i) => {
      this.synth(f, d, { vol: 0.2, filter: 1300, ftype: 'lowpass', q: 1, vib: i === 2 ? 6 : 0, vibRate: 5, attack: 0.02, when: w });
      this.synth(f / 2, d, { type: 'triangle', vol: 0.22, when: w });
    });
    this.tone(70, 0.9, { type: 'sine', vol: 0.4, slideTo: 45, when: 0.56 });
  },
  leader() { // nieuwe leider: toet-toet + fanfaretje
    this.honk();
    [523, 659, 784].forEach((f, i) => this.tone(f, 0.18, { type: 'square', vol: 0.08, when: 0.45 + i * 0.12 }));
    this.tone(1047, 0.7, { type: 'square', vol: 0.09, when: 0.81 });
    this.tone(784, 0.7, { type: 'triangle', vol: 0.12, when: 0.81 });
  },
  drumroll(sec) {
    if (!this.ok()) return;
    const hits = Math.floor(sec * 26);
    for (let i = 0; i < hits; i++) {
      const p = i / hits;
      this.noise(0.07, { vol: 0.08 + 0.32 * p * p, when: i / 26 + Math.random() * 0.01, freq: 1700 + 400 * Math.random(), q: 0.9 });
      if (i % 2 === 0) this.tone(160, 0.06, { type: 'sine', vol: 0.05 + 0.1 * p, when: i / 26 });
    }
  },
  crash() {
    this.noise(1.8, { vol: 0.5, freq: 5000, ftype: 'highpass', q: 0.5 });
    this.tone(110, 0.5, { type: 'sine', vol: 0.4, slideTo: 50 });
  },
  fanfare() {
    const seq = [[523, 0, 0.16], [523, 0.16, 0.16], [523, 0.32, 0.16], [659, 0.48, 0.5], [587, 1.0, 0.16], [659, 1.16, 0.16], [784, 1.32, 0.9]];
    seq.forEach(([f, w, d]) => { this.tone(f, d, { type: 'square', vol: 0.08, when: w }); this.tone(f / 2, d, { type: 'triangle', vol: 0.12, when: w }); });
    [1047, 1319, 1568].forEach((f) => this.tone(f, 1.2, { type: 'triangle', vol: 0.06, when: 1.32 }));
  },
  startMusic() {
    if (!this.ok() || this.musicTimer) return;
    // vrolijk, licht gespannen kerstloopje (zelf gecomponeerd)
    const notes = [523, 659, 784, 659, 587, 698, 880, 698, 523, 659, 784, 1047, 988, 784, 587, 494];
    const bass = [131, 131, 147, 147, 131, 131, 98, 98];
    let step = 0;
    let next = this.ctx.currentTime + 0.05;
    const stepDur = 0.19;
    this.musicTimer = setInterval(() => {
      if (!this.ok()) return;
      while (next < this.ctx.currentTime + 0.3) {
        const when = next - this.ctx.currentTime;
        this.tone(notes[step % 16], 0.16, { type: 'triangle', vol: 0.045, when });
        if (step % 2 === 0) this.tone(bass[(step / 2) % 8], 0.3, { type: 'sine', vol: 0.09, when });
        if (step % 4 === 2) this.noise(0.05, { vol: 0.03, freq: 7000, ftype: 'highpass', when });
        step++;
        next += stepDur;
      }
    }, 60);
  },
  stopMusic() { clearInterval(this.musicTimer); this.musicTimer = null; },
};

/* ---------- confetti ---------- */
function confettiBurst(opts = {}) {
  if (typeof window.confetti !== 'function') return;
  const colors = ['#e63946', '#2b9348', '#f7b801', '#ffffff', '#4dabf7', '#ff8fab'];
  window.confetti({ particleCount: 120, spread: 90, startVelocity: 45, origin: { y: 0.6 }, colors, ...opts });
}
function confettiRain(ms = 3000) {
  if (typeof window.confetti !== 'function') return;
  const end = Date.now() + ms;
  const colors = ['#e63946', '#2b9348', '#f7b801', '#ffffff'];
  (function frame() {
    window.confetti({ particleCount: 4, angle: 60, spread: 60, origin: { x: 0, y: 0.7 }, colors });
    window.confetti({ particleCount: 4, angle: 120, spread: 60, origin: { x: 1, y: 0.7 }, colors });
    if (Date.now() < end) requestAnimationFrame(frame);
  })();
}

/* ---------- bijnamen & grappige teksten ---------- */
const NICK_A = ['Dansende', 'Zingende', 'Knetterende', 'Wiebelende', 'Glimmende', 'Slaperige', 'Hongerige', 'Giechelende', 'Ondeugende', 'Verdwaalde', 'Turbo', 'Mysterieuze', 'Pittige', 'Knusse', 'Tintelende', 'Stuiterende', 'Brakke', 'Snoepende', 'Wollige', 'Zoute', 'Stoere', 'Verlegen', 'Chaotische', 'Deftige'];
const NICK_B = ['Kerstbal', 'Rendier', 'Sneeuwpop', 'Kalkoen', 'Oliebol', 'Elf', 'Kerstmuts', 'Zuurstok', 'Piek', 'Kerstkrans', 'Sneeuwvlok', 'Kerststol', 'Pinguïn', 'IJsbeer', 'Gourmetstel', 'Slinger', 'Glühwein', 'Kerstkaart', 'Eend', 'Kaarsvlam', 'Peperkoek', 'Arrenslee'];
function randomNickname() { return `${pick(NICK_A)} ${pick(NICK_B)}`; }

const TEXTS = {
  goed: ['Briljant, jij nerd! 🤓', 'Kerstwonder! Helemaal goed 🎄', 'Ho ho ho, wat een held! 🎅', 'Slimmerik! Pak nog een kerstkransje 🍩', 'Jij hebt vast stiekem gegoogeld… 🕵️', 'Raak! Je brein staat op kerstverlichting 💡', 'Bam! Zo scherp als een zuurstok 🍭', 'Geniaal! De Kerstman is trots op je ⭐'],
  fout: ["Oei… dat was 'm niet 🙈", 'Nope! Zelfs het rendier wist het 🦌', 'Au. Dat deed pijn aan de kerstboom 🌲', 'Fout! Maar je ziet er wel leuk uit 😇', 'Hmm… gokken is ook een vak 🎲', 'Kerstbal! Net mis 🎄', 'Helaas pindakaas, kerstversie 🥜'],
  telaat: ['Te laat! Was je kerstkransjes aan het eten? 🍩', 'Zzz… de tijd was op 😴', 'Te traag, slak met een kerstmuts 🐌'],
};

/* Zelf een woord typen: spelfouten mogen. Eerst alles op klank gelijk maken (y/ij/ei = i, z = s, geen accenten), daarna mogen er nog een paar letters fout zijn. */
function soundKey(s) {
  return String(s).toLowerCase().normalize('NFD').replace(/[^a-z ]/g, '').replace(/\b(kasteel|het|de|dit|is|huis(?= ))\b/g, '').replace(/ /g, '')
    .replace(/eij|ij|ei|y/g, 'i').replace(/ie/g, 'i').replace(/z/g, 's').replace(/(.)\1+/g, '$1').replace(/e$/, '');
}
function letterDiff(a, b) { // aantal foute letters; twee omgedraaide letters tellen als één fout
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
    }
  }
  return d[a.length][b.length];
}
function wordOk(typed, good) {
  const t = soundKey(typed);
  return !!t && good.some((g) => { const k = soundKey(g); return letterDiff(t, k) <= (k.length >= 8 ? 2 : k.length >= 4 ? 1 : 0); });
}
/* Heel mild: goed zodra één van de getypte woorden er een beetje op lijkt (zelfde beginklank, paar letters anders). */
function wordLike(typed, words) {
  const start = (s) => s.replace(/^(q|c)/, 'k').replace(/^(v|ph)/, 'f');
  const parts = [...String(typed).split(/[^\p{L}]+/u), typed].map((w) => start(soundKey(w))).filter((w) => w.length >= 3);
  return parts.some((t) => words.some((g) => { const k = start(soundKey(g)); return t[0] === k[0] && letterDiff(t, k) <= (k.length >= 6 ? 3 : 1); }));
}
