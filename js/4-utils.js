/* ==========================================================================
   [4. UTILS & AUDIO]
   Fonctions utilitaires (RNG pondéré, formatage) et synthétiseur Web Audio
   ========================================================================== */
const Utils = {
  // --- Astuces de calcul mental (sans calculatrice) : texte à ajouter à une explication, '' si l'astuce n'apporte rien ---
  // Division exacte : on cherche un multiple rond du diviseur proche du total (ex. 136 ÷ 4 : 4 × 30 = 120, reste 16 = 4 × 4).
  mentalDiv(total, d) {
    const q = total / d;
    if (!Number.isInteger(q) || d < 2 || q < 11 || q > 99) return '';
    const t = Math.floor(q / 10), u = q % 10, base = d * t;
    return ` 🧠 Astuce de tête : ${d} × ${t} = ${base}, donc ${d} × ${t * 10} = ${base * 10}.` + (u === 0
      ? ` Donc ${total} ÷ ${d} = ${q}.`
      : ` Il reste ${total} − ${base * 10} = ${d * u} = ${d} × ${u}, donc ${d} × ${q} = ${total} : la réponse est ${t * 10} + ${u} = ${q}.`);
  },
  // Multiplication : on découpe le plus grand facteur en dizaines + unités (ou on arrondit à la dizaine du dessus si les unités sont ≥ 7).
  mentalMul(a, b) {
    let x = a, y = b; if (x > y) { x = b; y = a; }          // y = le plus grand facteur
    if (!Number.isInteger(x) || !Number.isInteger(y) || x < 2 || x > 9 || y < 11 || y > 99) return '';
    const t = Math.floor(y / 10), u = y % 10;
    if (u === 0) return ` 🧠 Astuce de tête : ${x} × ${t} = ${x * t}, puis on ajoute un zéro : ${x * y}.`;
    if (u >= 7) return ` 🧠 Astuce de tête : ${y} = ${t * 10 + 10} − ${10 - u}. ${x} × ${t * 10 + 10} = ${x * (t * 10 + 10)}, on enlève ${x} × ${10 - u} = ${x * (10 - u)} : ${x * y}.`;
    return ` 🧠 Astuce de tête : ${y} = ${t * 10} + ${u}. ${x} × ${t * 10} = ${x * t * 10} et ${x} × ${u} = ${x * u}, donc ${x * t * 10} + ${x * u} = ${x * y}.`;
  },
  // Addition / soustraction : on traite d'abord les dizaines du 2e nombre, puis ses unités (ou on arrondit à la dizaine si les unités sont ≥ 7).
  mentalAdd(a, b) {
    if (a < 11 || b < 11 || a > 99 || b > 99) return '';
    const t = Math.floor(b / 10), u = b % 10;
    if (u === 0) return '';
    if (u >= 7) return ` 🧠 Astuce de tête : ${a} + ${b} = ${a} + ${t * 10 + 10} − ${10 - u} = ${a + t * 10 + 10} − ${10 - u} = ${a + b}.`;
    return ` 🧠 Astuce de tête : ${a} + ${t * 10} = ${a + t * 10}, puis + ${u} = ${a + b}.`;
  },
  mentalSub(a, b) {
    if (a < 21 || b < 11 || a > 99 || b > 99 || b >= a) return '';
    const t = Math.floor(b / 10), u = b % 10;
    if (u === 0) return '';
    if (u >= 7) return ` 🧠 Astuce de tête : ${a} − ${b} = ${a} − ${t * 10 + 10} + ${10 - u} = ${a - t * 10 - 10} + ${10 - u} = ${a - b}.`;
    return ` 🧠 Astuce de tête : ${a} − ${t * 10} = ${a - t * 10}, puis − ${u} = ${a - b}.`;
  },
  // Complément à 100 : on monte à la dizaine, puis à 100.
  mentalComp(a) {
    if (a < 11 || a > 99 || a % 10 === 0) return '';
    const n = Math.ceil(a / 10) * 10;
    return ` 🧠 Astuce de tête : de ${a} à ${n} il y a ${n - a}, de ${n} à 100 il y a ${100 - n} ; ${n - a} + ${100 - n} = ${100 - a}.`;
  },
  mentalDouble(a) {
    if (a < 11 || a > 99 || a % 10 === 0) return '';
    const t = Math.floor(a / 10) * 10, u = a % 10;
    return ` 🧠 Astuce de tête : double de ${t} = ${2 * t}, double de ${u} = ${2 * u}, donc ${2 * t} + ${2 * u} = ${2 * a}.`;
  },
  // Moyenne de deux nombres : on part du plus petit et on ajoute la moitié de l'écart.
  mentalMean2(a, b) {
    const lo = Math.min(a, b), hi = Math.max(a, b);
    if (lo === hi || (hi - lo) % 2) return '';
    return ` 🧠 Astuce de tête : écart ${hi} − ${lo} = ${hi - lo}, sa moitié est ${(hi - lo) / 2} ; ${lo} + ${(hi - lo) / 2} = ${(lo + hi) / 2}.`;
  },
  // Fraction → pourcentage : on ramène le dénominateur à 100 en multipliant haut et bas par le même nombre.
  mentalToPct(num, den) {
    if (!Number.isInteger(num) || !Number.isInteger(den) || den < 2 || den >= 100 || 100 % den !== 0) return '';
    const k = 100 / den;
    return ` 🧠 Astuce de tête : ${den} × ${k} = 100, donc on multiplie aussi ${num} par ${k} : ${num} × ${k} = ${num * k} sur 100, soit ${num * k} %.`;
  },
  // Retrouver le tout : on trouve d'abord 10 % (÷ pct/10), puis on multiplie par 10.
  mentalWhole(pct, part) {
    if (!Number.isInteger(pct) || pct % 10 !== 0 || pct < 10 || pct > 90 || part % (pct / 10) !== 0) return '';
    const ten = part / (pct / 10);
    return ` 🧠 Astuce de tête : ${pct} % = ${pct / 10} × 10 %, donc 10 % = ${part} ÷ ${pct / 10} = ${ten}. Le tout (100 %) = 10 × ${ten} = ${ten * 10}.`;
  },
  // Pourcentage d'un nombre : on part de 10 % (÷ 10), puis on multiplie (et on ajoute la moitié pour les 5).
  mentalPct(pct, base) {
    if (!Number.isInteger(pct) || !Number.isInteger(base) || pct % 5 !== 0 || base % 10 !== 0 || pct < 5 || pct > 90) return '';
    const ten = base / 10, k = Math.floor(pct / 10), five = pct % 10 === 5;
    if (five && ten % 2 !== 0) return '';
    if (pct === 50) return ` 🧠 Astuce de tête : 50 % = la moitié de ${base} = ${base / 2}.`;
    if (pct === 25 && base % 4 === 0) return ` 🧠 Astuce de tête : 25 % = le quart : la moitié de la moitié de ${base} = ${base / 4}.`;
    return ` 🧠 Astuce de tête : 10 % de ${base} = ${ten}. ` + (k ? `${k * 10} % = ${k} × ${ten} = ${k * ten}` : '') + (five ? `${k ? ', puis ' : ''}5 % = la moitié de ${ten} = ${ten / 2}${k ? `, donc ${pct} % = ${k * ten} + ${ten / 2} = ${pct * base / 100}` : ''}` : '') + '.';
  },
  formatNum(n) {
    if (!isFinite(n)) return '0';
    if (n >= 1e6) return (n / 1e6).toFixed(2).replace(/\.00$/, '') + 'M';
    if (n >= 1e3) return (n / 1e3).toFixed(1).replace(/\.0$/, '') + 'k';
    return Math.floor(n).toString();
  },

  formatDuration(sec) {
    const s = Math.max(0, Math.ceil(sec));
    if (s < 60) return `${s}s`;
    const m = Math.floor(s / 60);
    const rem = s % 60;
    if (m < 60) return `${m}m ${rem}s`;
    const h = Math.floor(m / 60);
    return `${h}h ${m % 60}m`;
  },

  /**
   * Tirage aléatoire pondéré : oddsTable = { key: weight, ... }
   */
  rollWeighted(oddsTable) {
    const entries = Object.entries(oddsTable).filter(([, w]) => w > 0);
    const total = entries.reduce((acc, [, w]) => acc + w, 0);
    let r = Math.random() * total;
    for (const [key, w] of entries) {
      r -= w;
      if (r <= 0) return key;
    }
    return entries[entries.length - 1][0];
  },

  // Arrondit des pourcentages à l'entier en garantissant une somme EXACTE de 100
  // (méthode du plus grand reste). `weights` : { clé: valeur >= 0 } ; renvoie des entiers.
  roundTo100(weights) {
    const keys = Object.keys(weights);
    const total = keys.reduce((a, k) => a + weights[k], 0) || 1;
    const raw = keys.map(k => ({ k, v: (weights[k] / total) * 100 }));
    const out = {};
    let used = 0;
    for (const r of raw) { out[r.k] = Math.floor(r.v); used += out[r.k]; }
    raw.sort((a, b) => (b.v - Math.floor(b.v)) - (a.v - Math.floor(a.v)));
    for (let i = 0; i < 100 - used; i++) out[raw[i % raw.length].k]++;
    return out;
  },

  // Production d'Éclats/s d'une créature (échelle globale incluse) — source unique pour moteur et UI
  specimenRate(def, chromatic, stars = 1) {
    return Math.pow(def.prod, CONFIG.PRODUCTION_EXP) * (chromatic ? CONFIG.CHROMATIC_PROD_MULT : 1) * CONFIG.PRODUCTION_MULT * (CONFIG.STARS.PROD_MULT[Math.min(CONFIG.STARS.MAX, Math.max(1, stars | 0 || 1)) - 1] || 1);
  },

  formatRate(v) {
    return (Math.round(v * 10) / 10).toString();
  },

  randomOf(arr) {
    return arr[Math.floor(Math.random() * arr.length)];
  }
};

const AudioFX = {
  ctx: null,

  _ensureCtx() {
    if (!state.soundEnabled) return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) this.ctx = new AudioCtx();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  },

  _tone(freq, dur, type = 'sine', gainVal = 0.12, delay = 0, freqEnd = null) {
    const ctx = this._ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (freqEnd) osc.frequency.exponentialRampToValueAtTime(freqEnd, now + dur);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(gainVal, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + dur);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  },

  // Souffle filtré (impacts, vent, eau) : bruit blanc qui s'éteint, coupé au-dessus de `cutoff` Hz
  _noise(dur, gainVal = 0.08, delay = 0, cutoff = 1500) {
    const ctx = this._ensureCtx();
    if (!ctx) return;
    const n = Math.floor(ctx.sampleRate * dur), buf = ctx.createBuffer(1, n, ctx.sampleRate), data = buf.getChannelData(0);
    for (let i = 0; i < n; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / n);
    const src = ctx.createBufferSource(), filt = ctx.createBiquadFilter(), gain = ctx.createGain();
    src.buffer = buf; filt.type = 'lowpass'; filt.frequency.value = cutoff; gain.gain.value = gainVal;
    src.connect(filt); filt.connect(gain); gain.connect(ctx.destination);
    src.start(ctx.currentTime + delay);
  },

  play(id) {
    try {
      switch (id) {
        // Scènes de fin (js/8-ui-cinematic.js)
        case 'cine_rumble':
          this._noise(1.4, 0.16, 0, 320); this._tone(62, 1.3, 'sawtooth', 0.1, 0, 38);
          break;
        case 'cine_chime':
          [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => this._tone(f, 0.9, 'sine', 0.09, i * 0.14));
          break;
        case 'cine_calm':
          [392, 493.88, 587.33].forEach((f, i) => this._tone(f, 2.2, 'sine', 0.07, i * 0.12));
          this._tone(196, 2.4, 'triangle', 0.05, 0);
          break;
        case 'cine_grow':
          this._tone(262, 1.2, 'sine', 0.08, 0, 523); this._tone(784, 0.5, 'triangle', 0.07, 0.9); this._tone(1047, 0.7, 'triangle', 0.07, 1.1);
          break;
        case 'click':
          this._tone(540, 0.06, 'sine', 0.06, 0, 720);
          break;
        case 'correct':
          this._tone(523.25, 0.12, 'triangle', 0.12, 0);
          this._tone(659.25, 0.12, 'triangle', 0.12, 0.08);
          this._tone(783.99, 0.22, 'triangle', 0.13, 0.16);
          break;
        case 'wrong':
          this._tone(260, 0.16, 'sawtooth', 0.08, 0, 180);
          this._tone(180, 0.24, 'sawtooth', 0.08, 0.14, 130);
          break;
        case 'incubate':
          this._tone(300, 0.22, 'sine', 0.1, 0, 520);
          this._tone(440, 0.26, 'triangle', 0.08, 0.12, 660);
          break;
        case 'alert':
          this._tone(660, 0.12, 'sine', 0.09, 0);
          this._tone(520, 0.18, 'sine', 0.09, 0.14);
          break;
        case 'fuse_charge':
          this._tone(220, 1.25, 'triangle', 0.1, 0, 780);
          break;
        case 'hatch_common':
          this._tone(440, 0.12, 'triangle', 0.11, 0);
          this._tone(554, 0.18, 'triangle', 0.11, 0.09);
          break;
        case 'hatch_rare':
          [523, 659, 784, 1046].forEach((f, i) => this._tone(f, 0.18, 'triangle', 0.12, i * 0.07));
          break;
        case 'hatch_epic':
          [440, 554, 659, 880, 1108].forEach((f, i) => this._tone(f, 0.24, 'triangle', 0.13, i * 0.07));
          break;
        case 'hatch_legendary':
          [523, 659, 784, 1046, 1318, 1568].forEach((f, i) => this._tone(f, 0.34, 'triangle', 0.14, i * 0.08));
          this._tone(261.6, 0.7, 'sine', 0.12, 0.1);
          break;
        // Arène : une signature par type, puis impact, raté, K.O., entrée et soin
        case 'fx_faune': this._noise(0.09, 0.07, 0, 3000); this._tone(900, 0.1, 'sawtooth', 0.05, 0, 300); break;
        case 'fx_flore': this._tone(500, 0.18, 'triangle', 0.07, 0, 1100); this._noise(0.14, 0.04, 0, 2500); break;
        case 'fx_marin': this._tone(300, 0.2, 'sine', 0.09, 0, 700); this._tone(450, 0.2, 'sine', 0.07, 0.07, 900); this._noise(0.2, 0.04, 0, 1200); break;
        case 'fx_hit': this._noise(0.12, 0.14, 0, 1200); this._tone(160, 0.12, 'square', 0.07, 0, 60); break;
        case 'fx_hit_big': this._noise(0.25, 0.2, 0, 900); this._tone(110, 0.25, 'square', 0.09, 0, 40); this._tone(220, 0.1, 'sawtooth', 0.06, 0, 80); break;
        case 'fx_miss': this._noise(0.16, 0.05, 0, 2500); this._tone(700, 0.16, 'sine', 0.04, 0, 250); break;
        case 'fx_ko': this._tone(400, 0.5, 'triangle', 0.1, 0, 90); break;
        case 'fx_enter': this._tone(330, 0.1, 'triangle', 0.08, 0, 520); this._tone(520, 0.14, 'triangle', 0.08, 0.08, 780); break;
        case 'fx_heal': [660, 880, 1100].forEach((f, i) => this._tone(f, 0.12, 'sine', 0.09, i * 0.08)); break;
        case 'fx_vs': this._tone(196, 0.3, 'sawtooth', 0.07, 0, 190); this._tone(294, 0.5, 'sawtooth', 0.08, 0.14); this._noise(0.3, 0.05, 0.14, 2000); break;
        case 'fx_win': [523, 659, 784, 1046].forEach((f, i) => this._tone(f, 0.22, 'triangle', 0.11, i * 0.1)); break;
        case 'fx_lose': [392, 330, 262].forEach((f, i) => this._tone(f, 0.3, 'triangle', 0.09, i * 0.16)); break;
        case 'chromatic':
          [1046, 1318, 1568, 2093].forEach((f, i) => this._tone(f, 0.2, 'sine', 0.1, 0.12 + i * 0.06));
          break;
      }
    } catch (e) {}
  }
};
