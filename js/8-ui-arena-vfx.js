/* ==========================================================================
   [8. UI - ARÈNE : EFFETS D'ATTAQUE]
   Un style visuel et sonore par type (Faune = griffes/chocs, Flore = feuilles/spores,
   Marin = gouttes/vagues), plus fort avec le palier (sûre < standard < risquée) et le critique.
   Simple décor : les dégâts et les chances viennent du moteur. Appelé par 8-ui-arena-fx.js.
   « Passer » : aucun effet. Mouvement réduit : les effets restent visibles mais sans déplacement
   (ils apparaissent et s'estompent sur la cible).
   ========================================================================== */
Object.assign(UI, {
  // k : forme de l'effet ; ranged : projectile (impact après le vol) ou mêlée (impact au contact)
  _AS_FX: {
    Faune: { sure: { k: 'claw' }, std: { k: 'shock' }, risky: { k: 'roar', ranged: true } },
    Flore: { sure: { k: 'proj', e: '🌿', n: 3, ranged: true }, std: { k: 'proj', e: '🍃', n: 6, arc: true, ranged: true }, risky: { k: 'burst', ranged: true } },
    Marin: { sure: { k: 'proj', e: '💧', n: 4, ranged: true }, std: { k: 'wave', ranged: true }, risky: { k: 'tsunami', ranged: true } }
  },
  _AS_TIER: { sure: 1, std: 1.25, risky: 1.6 },

  _asFxInfo(e) { const t = this._AS_FX[e.attType] || this._AS_FX.Faune; return t[e.attackId] || t.sure; },
  // Délai (ms) entre le départ de l'attaque et l'impact : court en mêlée, plus long pour un tir
  _asFxFlight(e) { return this._asFxInfo(e).ranged ? 380 : 180; },
  _asFxOff() { return this._ar.skip; },
  _asSnd(id) { if (!this._ar.skip) AudioFX.play(id); },

  // Centre d'une créature dans le repère de la scène
  _asPt(unit) {
    const s = this._asEl('').getBoundingClientRect(), r = unit.getBoundingClientRect();
    return { x: r.left - s.left + r.width / 2, y: r.top - s.top + r.height / 2 };
  },
  _asT(x, y, s = 1, r = 0) { return `translate(${x}px,${y}px) translate(-50%,-50%) rotate(${r}deg) scale(${s})`; },

  // Crée un élément d'effet, l'anime, puis le supprime
  // anchor : en mouvement réduit, la pièce reste immobile à la position de départ ('start')
  // ou d'arrivée ('end') de son trajet et ne fait que s'allumer puis s'estomper.
  _asPiece(cls, text, css, kf, ms, delay = 0, anchor = 'start') {
    const sc = this._asEl('');
    if (!sc) return;
    if (this._asReduced()) { const t = kf[typeof anchor === 'number' ? anchor : anchor === 'end' ? kf.length - 1 : 0].transform; kf = kf.map(k => ({ ...k, transform: t })); }
    const n = document.createElement('div');
    n.className = 'as-p ' + cls; if (text) n.textContent = text;
    Object.assign(n.style, css); sc.appendChild(n);
    const done = () => n.remove();
    if (!n.animate) { done(); return; }
    n.animate(kf, { duration: ms, delay, easing: 'ease-out', fill: 'both' }).finished.then(done, done);
  },

  // Nappe d'eau qui balaie toute la scène vers la cible (Vague, Tsunami)
  _asSea(a, d, big) {
    const sc = this._asEl('');
    if (!sc) return;
    const W = sc.clientWidth, H = sc.clientHeight, w = W * 1.15, dir = d.x >= a.x ? 1 : -1, y = d.y + H * 0.08, op = big ? 0.85 : 0.65;
    const x0 = dir > 0 ? -w / 2 : W + w / 2, x1 = dir > 0 ? W + w / 2 : -w / 2, xc = W / 2;
    const at = (x) => this._asT(x, y);
    this._asPiece('sea', '', { width: w + 'px', height: H * (big ? 0.5 : 0.3) + 'px' },
      [{ opacity: 0, transform: at(x0), offset: 0 }, { opacity: op, transform: at(x0 + (xc - x0) * 0.3), offset: 0.15 }, { opacity: op, transform: at(xc), offset: 0.5 },
        { opacity: op, transform: at(xc + (x1 - xc) * 0.7), offset: 0.85 }, { opacity: 0, transform: at(x1), offset: 1 }], big ? 900 : 650, 100, 2);
  },

  // Éclair de couleur sur toute la scène (gros coups : palier risqué ou critique)
  _asFlash(type) {
    const color = { Faune: '#fbbf24', Flore: '#86efac', Marin: '#67e8f9' }[type] || '#fff';
    this._asPiece('flash', '', { width: '100%', height: '100%', background: color }, [{ opacity: 0, transform: 'none' }, { opacity: 0.4, transform: 'none', offset: 0.25 }, { opacity: 0, transform: 'none' }], 380);
  },

  // Départ de l'attaque : projectiles, vagues, ondes sonores (selon le type)
  _asFxLaunch(e, att, def) {
    if (!att || !def) return;
    this._asSnd('fx_' + String(e.attType).toLowerCase());
    if (this._asFxOff()) return;
    const info = this._asFxInfo(e), a = this._asPt(att), d = this._asPt(def), tier = this._AS_TIER[e.attackId] || 1;
    const end = e.hit ? d : { x: d.x + (d.x > a.x ? 70 : -70), y: d.y - 28 }; // un tir raté passe à côté
    const mid = (up) => ({ x: (a.x + end.x) / 2, y: (a.y + end.y) / 2 - up });
    const fly = (cls, text, size, up, ms, delay, s0 = 1, s1 = 1) => {
      const m = mid(up);
      this._asPiece(cls, text, { fontSize: size + 'px' },
        [{ opacity: 0, transform: this._asT(a.x, a.y, s0) }, { opacity: 1, transform: this._asT(m.x, m.y, (s0 + s1) / 2), offset: 0.5 }, { opacity: e.hit ? 1 : 0.2, transform: this._asT(end.x, end.y, s1) }], ms, delay, 'end');
    };
    if (info.k === 'proj') for (let i = 0; i < info.n; i++) fly('emo', info.e, 26 * tier, info.arc ? 50 + i * 6 : 8 + i * 4, 330, i * 70, 0.8, 1);
    else if (info.k === 'burst') fly('emo', '🟢', 38 * tier, 55, 340, 0, 0.7, 1.2);
    else if (info.k === 'wave') { this._asSea(a, d, false); fly('emo', '🌊', 48 * tier, 14, 360, 0, 0.8, 1.6); }
    else if (info.k === 'tsunami') { this._asSea(a, d, true); fly('emo', '🌊', 100, 10, 380, 0, 0.6, 1.5); fly('emo', '🌊', 80, 4, 380, 110, 0.6, 1.5); }
    else if (info.k === 'roar') for (let i = 0; i < 3; i++) {
      this._asPiece('ring amber', '', {}, [{ opacity: 0.9, transform: this._asT(a.x, a.y, 0.4) }, { opacity: 0, transform: this._asT(end.x, end.y, 3.4) }], 380, i * 110, 'end');
    }
  },

  // Impact sur la cible (uniquement si le coup touche) : griffures, onde, éclaboussures, spores
  _asFxImpact(e, def, crit) {
    const big = e.attackId === 'risky' || crit;
    this._asSnd(e.hit ? (big ? 'fx_hit_big' : 'fx_hit') : 'fx_miss');
    if (!e.hit || !def || this._asFxOff()) return;
    if (big) this._asFlash(e.attType);
    const info = this._asFxInfo(e), d = this._asPt(def), tier = this._AS_TIER[e.attackId] || 1;
    const radial = (text, n, dist, size, ms, cls = 'emo') => {
      for (let i = 0; i < n; i++) {
        const ang = (i / n) * Math.PI * 2 + 0.4;
        this._asPiece(cls, text, { fontSize: size + 'px' }, [{ opacity: 1, transform: this._asT(d.x, d.y, 0.6) }, { opacity: 0, transform: this._asT(d.x + Math.cos(ang) * dist, d.y + Math.sin(ang) * dist, 1.1) }], ms);
      }
    };
    if (info.k === 'claw') for (let i = 0; i < 3; i++) {
      this._asPiece('slash', '', { width: 64 * tier + 'px' }, [{ opacity: 0, transform: this._asT(d.x + (i - 1) * 12, d.y + (i - 1) * 8, 0.2, -35) }, { opacity: 1, transform: this._asT(d.x + (i - 1) * 12, d.y + (i - 1) * 8, 1, -35), offset: 0.4 }, { opacity: 0, transform: this._asT(d.x + (i - 1) * 12, d.y + (i - 1) * 8, 1.1, -35) }], 380, i * 70);
    } else if (info.k === 'shock') {
      this._asPiece('ring', '', {}, [{ opacity: 1, transform: this._asT(d.x, d.y, 0.3) }, { opacity: 0, transform: this._asT(d.x, d.y, 3.2 * tier) }], 420);
      radial('💨', 3, 34, 20, 480);
    } else if (info.k === 'burst') {
      radial('', 10, 46 * tier, 0, 560, 'dot');
      this._asPiece('emo', '☁️', { fontSize: '38px' }, [{ opacity: 0.9, transform: this._asT(d.x, d.y, 0.5) }, { opacity: 0, transform: this._asT(d.x, d.y - 14, 1.6) }], 600);
    } else if (info.k === 'tsunami') radial('💧', 16, 70, 26, 750);
    else if (info.k === 'wave' || info.k === 'proj') radial(info.k === 'wave' ? '💧' : info.e, 4, 30, 16, 420);
    if (crit) radial('✨', 6, 56, 18, 600);
  }
});

/* --- Attaques spéciales : une mise en scène par type, plus riche à chaque rareté (commun < rare < épique < légendaire) ---
   Mêmes outils que ci-dessus (_asPiece, _asSea, _asFlash) ; pas de règle ici. « Passer » ou mouvement réduit : rien de plus que les textes. */
Object.assign(UI, {
  _SFX_RAR: { common: 0, rare: 1, epic: 2, legendary: 3 },

  // e : événement 'special' (joueur) ou 'foespecial' ; from/to : 'me' | 'foe'. Rend la main quand l'effet est fini.
  async _asSpecialFx(e, from, to) {
    const A = this._asUnit(from), B = this._asUnit(to);
    if (!A || !B || !this._asEl('') || this._ar.skip) return;
    const R = this._SFX_RAR[e.rarity] || 0, type = e.type, a = this._asPt(A), b = this._asPt(B), T = (p, s = 1, r = 0) => this._asT(p.x, p.y, s, r);
    const dir = b.x >= a.x ? 1 : -1, dx = (b.x - a.x) * 0.8, dy = (b.y - a.y) * 0.8, rnd = (n) => (Math.random() - 0.5) * n;
    const ring = (c, p, delay, big = 3.2) => this._asPiece('ring ' + c, '', {}, [{ opacity: 0.95, transform: T(p, 0.3) }, { opacity: 0, transform: T(p, big) }], 460, delay);
    const gather = (c, p, delay) => this._asPiece('ring ' + c, '', {}, [{ opacity: 0, transform: T(p, 3) }, { opacity: 0.9, transform: T(p, 1.1), offset: 0.7 }, { opacity: 0, transform: T(p, 0.4) }], 520, delay);
    const radial = (text, n, dist, size, ms, delay = 0, c = b, cls = 'emo') => {
      for (let i = 0; i < n; i++) {
        const ang = (i / n) * Math.PI * 2 + rnd(0.6);
        this._asPiece(cls, text, { fontSize: size + 'px' }, [{ opacity: 1, transform: T(c, 0.6) }, { opacity: 0, transform: T({ x: c.x + Math.cos(ang) * dist, y: c.y + Math.sin(ang) * dist }, 1.2) }], ms, delay);
      }
    };
    const rise = (text, c, n, size, up, delay = 0) => {
      for (let i = 0; i < n; i++) {
        const p = { x: c.x + rnd(70), y: c.y + 24 + rnd(14) };
        this._asPiece('emo', text[i % text.length], { fontSize: size + 'px' }, [{ opacity: 0, transform: T(p, 0.6) }, { opacity: 1, transform: T({ x: p.x + rnd(20), y: p.y - up * 0.5 }, 1), offset: 0.4 }, { opacity: 0, transform: T({ x: p.x + rnd(36), y: p.y - up }, 1) }], 900, delay + i * 60);
      }
    };
    const sc = this._asEl('');
    this._asSnd('fx_' + String(type).toLowerCase());
    if (type === 'Faune') {
      gather('amber', a, 0); gather('amber', a, 140);
      await this._asSleep(380);
      const lunge = this._asAnim(A, [{ transform: 'translate(0,0) scale(1)' }, { transform: `translate(${dx}px,${dy}px) scale(1.22)`, offset: 0.4 }, { transform: 'translate(0,0) scale(1)' }], 560);
      await this._asSleep(230);
      const hits = R >= 3 ? 2 : 1;
      for (let h = 0; h < hits; h++) {
        this._asSnd('fx_hit_big'); this._asFlash('Faune'); ring('amber', b, 0); ring('amber', b, 90, 4.4);
        for (let i = 0; i < 3 + R; i++) this._asPiece('slash', '', { width: 84 + R * 10 + 'px' }, [{ opacity: 0, transform: T({ x: b.x + rnd(36), y: b.y + (i - 1.5) * 12 }, 0.2, -40 + rnd(20)) }, { opacity: 1, transform: T({ x: b.x + rnd(36), y: b.y + (i - 1.5) * 12 }, 1, -40 + rnd(20)), offset: 0.4 }, { opacity: 0, transform: T({ x: b.x + rnd(36), y: b.y + (i - 1.5) * 12 }, 1.1, -40) }], 380, i * 40);
        radial('✨', 6 + R * 3, 64 + R * 8, 18, 560);
        this._asAnim(sc, [{ transform: 'translate(0,0)' }, { transform: `translate(${-7 * dir}px,4px)` }, { transform: `translate(${6 * dir}px,-4px)` }, { transform: 'translate(0,0)' }], 320, { always: true });
        await this._asSleep(h + 1 < hits ? 320 : 150);   // arrêt sur image à l'impact
      }
      await lunge;
    } else if (type === 'Marin') {
      gather('cyan', a, 0); gather('cyan', a, 140);
      await this._asSleep(360);
      this._asSea(a, b, true);
      if (R >= 2) this._asSea(a, b, false);
      this._asPiece('emo', '🌊', { fontSize: 60 + R * 8 + 'px' }, [{ opacity: 0, transform: T(a, 0.6) }, { opacity: 1, transform: T({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 - 10 }, 1.1), offset: 0.5 }, { opacity: 0.9, transform: T(b, 1.5) }], 520, 60, 'end');
      await this._asSleep(560);
      this._asSnd('fx_hit_big'); this._asFlash('Marin'); ring('cyan', b, 0, 4); radial('💧', 10 + R * 3, 80, 24, 700);
      if (R >= 3) radial('✨', 8, 70, 18, 700, 80);
      this._asAnim(sc, [{ transform: 'translate(0,0)' }, { transform: `translate(${-6 * dir}px,3px)` }, { transform: `translate(${6 * dir}px,-3px)` }, { transform: 'translate(0,0)' }], 320, { always: true });
      await this._asSleep(160);
    } else { // Flore
      gather('green', a, 0); gather('green', a, 140);
      await this._asSleep(300);
      ring('green', a, 0, 4.4); ring('green', a, 160, 3.4);
      rise(['🌸', '🍃', '🌿'], a, 8 + R * 3, 26, 90);
      if (R >= 1) rise(['🌸', '✨'], a, 4 + R * 2, 22, 70, 120);
      if (e.statuses && e.statuses.includes('poison') || e.choice === 'dodge' || e.dmg) {
        for (let i = 0; i < 5 + R; i++) this._asPiece('dot', '', {}, [{ opacity: 0, transform: T(a, 0.8) }, { opacity: 1, transform: T({ x: (a.x + b.x) / 2 + rnd(20), y: (a.y + b.y) / 2 - 36 - rnd(20) }, 1.2), offset: 0.5 }, { opacity: 0.9, transform: T({ x: b.x + rnd(24), y: b.y + rnd(24) }, 1.6) }], 560, 140 + i * 60, 'end');
        this._asPiece('emo', '☁️', { fontSize: '60px', filter: 'hue-rotate(250deg) saturate(2)' }, [{ opacity: 0, transform: T(b, 0.6) }, { opacity: 0.85, transform: T(b, 1.3), offset: 0.5 }, { opacity: 0, transform: T({ x: b.x, y: b.y - 16 }, 1.7) }], 900, 650);
      }
      await this._asSleep(720);
    }
    // Statuts posés : l'icône tombe sur la créature touchée (le bouclier protège le lanceur)
    (e.statuses || []).forEach((id, i) => {
      const t = id === 'shield' ? a : b, d = ARENA_DATA.TECH[id];
      if (d) this._asPiece('emo', d.icon, { fontSize: '36px' }, [{ opacity: 0, transform: T({ x: t.x, y: t.y - 44 }, 1.7) }, { opacity: 1, transform: T({ x: t.x, y: t.y - 14 }, 1), offset: 0.4 }, { opacity: 0, transform: T({ x: t.x, y: t.y - 30 }, 1) }], 900, i * 160);
    });
    if (e.purged) radial('✨', 8, 60, 20, 700, 0, a);
  }
});

/* --- Techniques et soins : un effet par technique (sur l'adversaire, ou sur soi pour le soin, le bouclier, la rage, les épines, la marée) --- */
Object.assign(UI, {
  // Aides communes (positions, anneaux, projectiles) ; un tir raté passe à côté de la cible
  _asFxKit(from, to) {
    const A = this._asUnit(from), B = this._asUnit(to);
    if (!A || !B || !this._asEl('') || this._ar.skip) return null;
    const a = this._asPt(A), b = this._asPt(B), T = (p, s = 1, r = 0) => this._asT(p.x, p.y, s, r), rnd = (n) => (Math.random() - 0.5) * n;
    const ring = (c, p, delay = 0, big = 3) => this._asPiece('ring ' + c, '', {}, [{ opacity: 0.95, transform: T(p, 0.3) }, { opacity: 0, transform: T(p, big) }], 460, delay);
    const radial = (text, n, dist, size, ms, delay = 0, c = b, cls = 'emo') => {
      for (let i = 0; i < n; i++) { const ang = (i / n) * Math.PI * 2 + rnd(0.6);
        this._asPiece(cls, text, { fontSize: size + 'px' }, [{ opacity: 1, transform: T(c, 0.6) }, { opacity: 0, transform: T({ x: c.x + Math.cos(ang) * dist, y: c.y + Math.sin(ang) * dist }, 1.2) }], ms, delay); }
    };
    const rise = (text, c, n, size, up, delay = 0, ms = 800) => {
      for (let i = 0; i < n; i++) { const p = { x: c.x + rnd(60), y: c.y + 20 + rnd(12) };
        this._asPiece('emo', text[i % text.length], { fontSize: size + 'px' }, [{ opacity: 0, transform: T(p, 0.6) }, { opacity: 1, transform: T({ x: p.x + rnd(14), y: p.y - up * 0.5 }, 1), offset: 0.4 }, { opacity: 0, transform: T({ x: p.x + rnd(26), y: p.y - up }, 1) }], ms, delay + i * 70); }
    };
    const fly = (text, size, hit, delay = 0, up = 18) => { const end = hit ? b : { x: b.x + (b.x > a.x ? 70 : -70), y: b.y - 30 }, m = { x: (a.x + end.x) / 2, y: (a.y + end.y) / 2 - up };
      this._asPiece('emo', text, { fontSize: size + 'px' }, [{ opacity: 0, transform: T(a, 0.7) }, { opacity: 1, transform: T(m, 1), offset: 0.5 }, { opacity: hit ? 1 : 0.2, transform: T(end, 1.1) }], 380, delay, 'end'); };
    const shake = (amp = 6) => this._asAnim(this._asUnit(to), [{ transform: 'translateX(0)' }, { transform: `translateX(${-amp}px)` }, { transform: `translateX(${amp}px)` }, { transform: 'translateX(0)' }], 300);
    return { a, b, T, rnd, ring, radial, rise, fly, shake };
  },

  // e : événement 'tech'. Rend la main quand l'effet est joué (~600 ms) ; « Passer » : aucun effet
  async _asTechFx(e) {
    const self = e.defSide === e.side, k = this._asFxKit(e.side, e.defSide);
    if (!k) return;
    const { a, b, T, ring, radial, rise, fly, shake } = k, id = e.id, hit = e.hit;
    this._asSnd(hit ? 'fx_hit' : 'fx_miss');
    if (!hit) { if (!self) fly({ burn: '🔥', poison: '🟣', frost: '❄️', stun: '💫', bleed: '🩸' }[id] || '✨', 30, false); else radial('💨', 4, 30, 22, 450, 0, a); return this._asSleep(560); }
    if (id === 'burn') { fly('🔥', 36, true); await this._asSleep(300); this._asFlash('Faune'); ring('orange', b); rise(['🔥', '🔥', '✨'], b, 7, 28, 70); shake(); }
    else if (id === 'poison') { fly('🟣', 30, true, 0, 30); await this._asSleep(300); rise(['☠️', '🫧', '🟣'], b, 8, 24, 70);
      this._asPiece('emo', '☁️', { fontSize: '62px', filter: 'hue-rotate(250deg) saturate(2)' }, [{ opacity: 0, transform: T(b, 0.6) }, { opacity: 0.8, transform: T(b, 1.2), offset: 0.5 }, { opacity: 0, transform: T({ x: b.x, y: b.y - 18 }, 1.6) }], 800); }
    else if (id === 'frost') { for (let i = 0; i < 3; i++) fly('❄️', 28, true, i * 70, 10 + i * 6); await this._asSleep(330); this._asFlash('Marin'); ring('cyan', b); radial('❄️', 8, 56, 22, 700); shake(); }
    else if (id === 'stun') { fly('⚡', 34, true); await this._asSleep(300); this._asFlash('Faune'); ring('yellow', b);
      for (let i = 0; i < 5; i++) { const ang = (i / 5) * Math.PI * 2; this._asPiece('emo', '💫', { fontSize: '22px' }, [{ opacity: 0, transform: T({ x: b.x + Math.cos(ang) * 30, y: b.y - 50 + Math.sin(ang) * 10 }) }, { opacity: 1, transform: T({ x: b.x + Math.cos(ang + 1.6) * 30, y: b.y - 50 + Math.sin(ang + 1.6) * 10 }), offset: 0.4 }, { opacity: 0, transform: T({ x: b.x + Math.cos(ang + 3.2) * 30, y: b.y - 50 + Math.sin(ang + 3.2) * 10 }) }], 800); } shake(8); }
    else if (id === 'bleed') { await this._asSleep(120); for (let i = 0; i < 3; i++) this._asPiece('slash red', '', { width: '74px' }, [{ opacity: 0, transform: T({ x: b.x + (i - 1) * 12, y: b.y + (i - 1) * 9 }, 0.2, -35) }, { opacity: 1, transform: T({ x: b.x + (i - 1) * 12, y: b.y + (i - 1) * 9 }, 1, -35), offset: 0.4 }, { opacity: 0, transform: T({ x: b.x + (i - 1) * 12, y: b.y + (i - 1) * 9 }, 1.1, -35) }], 380, i * 60);
      radial('🩸', 6, 50, 20, 600, 120); this._asFlash('Faune'); shake(8); }
    else if (id === 'shield') { ring('cyan', a, 0, 3.6); ring('cyan', a, 140, 2.6);
      this._asPiece('emo', '🛡️', { fontSize: '70px' }, [{ opacity: 0, transform: T(a, 0.5) }, { opacity: 1, transform: T(a, 1.1), offset: 0.4 }, { opacity: 0, transform: T(a, 1.3) }], 800); }
    else if (id === 'rage') { ring('red', a, 0, 4); ring('red', a, 120, 3); rise(['🔥', '💢', '🔥'], a, 8, 26, 80);
      this._asAnim(this._asUnit(e.side), [{ filter: 'brightness(1)' }, { filter: 'brightness(1.8) saturate(1.8) hue-rotate(-20deg)' }, { filter: 'brightness(1)' }], 700); }
    else if (id === 'thorns') { ring('green', a, 0, 3.6); radial('🌵', 8, 56, 22, 700, 0, a); }
    else if (id === 'tide') { this._asSea(a, b, false); fly('🌊', 56, true); await this._asSleep(380); radial('💧', 8, 60, 22, 650); ring('cyan', b); rise(['💧', '✨'], a, 5, 22, 60, 80); }
    await this._asSleep(id === 'frost' || id === 'poison' ? 520 : 440);
  },

  // Soin (technique, Marée ou potion) : anneaux verts, cœurs et étincelles qui montent
  async _asHealFx(side, src) {
    const k = this._asFxKit(side, side);
    if (!k) return;
    this._asSnd('fx_heal');
    k.ring('green', k.a, 0, 3.8); k.ring('green', k.a, 150, 2.8);
    k.rise(src === 'potion' ? ['🧪', '💚', '✨'] : ['💚', '✨', '🌿'], k.a, 8, 24, 80);
    await this._asSleep(520);
  },

  // Dégât sur la durée (brûlure, poison, saignement) : courte flamme, bulle ou goutte sur la créature
  async _asDotFx(side, kinds) {
    const k = this._asFxKit(side, side);
    if (!k) return;
    const em = { burn: ['🔥', '🔥'], poison: ['🫧', '☠️'], bleed: ['🩸', '🩸'] }, list = (kinds || []).flatMap(x => em[x] || []);
    if (list.length) k.rise(list, k.a, 5, 24, 56, 0, 600);
    await this._asSleep(360);
  }
});

