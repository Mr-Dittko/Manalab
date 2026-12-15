/* ==========================================================================
   [8. UI - SCÈNES DE FIN (CINÉMATIQUES)]
   Moteur de scène plein écran (images + CSS, hors-ligne, sans fichier lourd) et les scènes
   qui couronnent le parcours : le Gardien Alpha qui s'apaise, la plantation des trois germes,
   les trois fins (Garder / Rendre / Message caché) et le générique « Ton parcours ».
   Chaque scène : toucher = passer (après un court verrou), « réduire les animations » = version courte.
   Images facultatives dans img/fins/ (voir docs/prompts_images_fins) : absentes, un décor de secours est utilisé.
   Aucune règle de jeu ici (les écrans de fin appellent ces scènes puis continuent leur déroulé).
   ========================================================================== */
Object.assign(UI, {
  // Moteur : steps = [[ms, fn(api)]], onEnd() appelé une seule fois (fin naturelle ou toucher)
  cine({ cls = '', bg = '', layers = '', lock = 1500, steps = [], total = 9000, hint = true, hold = false }, onEnd) {
    const old = document.getElementById('cine'); if (old && old.remove) old.remove();
    const el = document.createElement('div'); el.id = 'cine'; el.className = 'cine ' + cls;
    el.innerHTML = `<div class="cine-bg" style="${bg}"></div><div class="cine-stage">${layers}</div><div class="cine-flash"></div>
      <div class="cine-say" id="cine-say" aria-live="polite"></div>${hint ? '<div class="cine-hint">Toucher pour passer ⏩</div>' : ''}`;
    (document.body || document.documentElement).appendChild(el);
    const reduced = this._asReduced ? this._asReduced() : false, timers = []; let ended = false;
    const q = sel => el.querySelector(sel);
    const api = {
      el,
      say(t) { const s = document.getElementById('cine-say'); if (s) { s.classList.remove('in'); s.textContent = t; void s.offsetWidth; s.classList.add('in'); } },
      cls(c) { el.classList.add(c); },
      uncls(c) { el.classList.remove(c); },
      snd(id) { AudioFX.play(id); },
      flash() { el.classList.add('flash'); timers.push(setTimeout(() => el.classList.remove('flash'), 650)); },
      // particules (emoji) qui montent ou dérivent depuis une zone (% du décor)
      sparks(n, glyphs, { x = [10, 90], y = [60, 95], dur = [2200, 3600], layer = '.cine-stage' } = {}) {
        const host = q(layer) || el;
        for (let i = 0; i < n; i++) {
          const s = document.createElement('i'); s.className = 'cine-sp'; s.textContent = glyphs[i % glyphs.length];
          const r = (a, b) => a + Math.random() * (b - a), d = r(dur[0], dur[1]);
          s.style.cssText = `left:${r(x[0], x[1])}%;top:${r(y[0], y[1])}%;--dx:${r(-40, 40)}px;--dy:${-r(60, 160)}px;animation-duration:${d}ms;animation-delay:${i * 90}ms;font-size:${r(0.8, 1.5)}rem`;
          host.appendChild(s); timers.push(setTimeout(() => s.remove && s.remove(), d + i * 90 + 100));
        }
      }
    };
    const end = () => {
      if (ended) return; ended = true; timers.forEach(clearTimeout); el.classList.add('out');
      timers.push(setTimeout(() => { if (el.remove) el.remove(); if (onEnd) onEnd(); }, reduced ? 0 : 450));
    };
    // hold : la scène s'arrête sur la dernière image ; un 1er toucher saute à cette image finale, le suivant ferme
    const stepT = [], ran = new Set(); let held = false;
    const setHeld = () => { held = true; const h = q('.cine-hint'); if (h) h.textContent = 'Toucher pour continuer ▶'; };
    steps.forEach(([ms, fn], i) => { stepT.push(setTimeout(() => { if (!ended && !ran.has(i)) { ran.add(i); fn(api); if (hold && i === steps.length - 1) timers.push(setTimeout(setHeld, 1200)); } }, reduced ? Math.min(ms, 300 + ms * 0.08) : ms)); });
    timers.push(...stepT);
    if (!hold) timers.push(setTimeout(end, reduced ? 1800 : total));
    const finalize = () => { stepT.forEach(clearTimeout); steps.forEach(([, fn], i) => { if (!ran.has(i)) { ran.add(i); fn(api); } }); setHeld(); };
    const t0 = Date.now(); el.addEventListener('click', () => { if (Date.now() - t0 <= (reduced ? 300 : lock)) return; if (hold && !held) finalize(); else end(); });
    api.end = end;
    return api;
  },

  _cineImg(file, cls = '') { return `<img class="${cls}" src="img/fins/${file}.webp" alt="" draggable="false" onerror="this.remove()">`; },
  _cineBg(file, fallbackUrl, fallbackCss = '') { return `background-image:url('img/fins/${file}.webp'),url('${fallbackUrl}');${fallbackCss}`; },

  // Les créatures les plus abouties du joueur (une par espèce), pour peupler les scènes
  _cinePets(n) {
    const seen = new Set(), list = Object.values(state.specimens || {}).sort((a, b) => (b.stars || 1) - (a.stars || 1) || (b.chromatic ? 1 : 0) - (a.chromatic ? 1 : 0));
    const out = [];
    for (const sp of list) { if (seen.has(sp.speciesId) || !SPECIES[sp.speciesId]) continue; seen.add(sp.speciesId); out.push(sp); if (out.length >= n) break; }
    return out;
  },
  _cinePetHtml(sp, cls, style = '') { return `<div class="${cls}" style="${style}">${Art.species(sp.speciesId, sp.chromatic)}</div>`; },

  // ---------- 1. Le Gardien Alpha s'apaise ----------
  cineGuardianCalm(onEnd) {
    const layers = `<div class="cg-aura"></div>
      <div class="cg-rings"><i></i><i></i><i></i></div>
      <div class="cg-boss rage">${Art.guardian(false)}</div><div class="cg-boss calm">${Art.guardian(true)}</div>`;
    return this.cine({ cls: 'cine-guardian', bg: this._cineBg('gardien_apaise_scene', 'img/gardien/gardien_alpha_scene.webp'), layers, lock: 2200, total: 10500,
      steps: [
        [0, a => { a.say('Le dernier coup résonne dans la Caldeira…'); a.snd('cine_rumble'); a.cls('shake'); }],
        [1100, a => { a.flash(); a.uncls('shake'); a.cls('hush'); }],
        [2300, a => { a.say('La Pierre se met à chanter.'); a.cls('singing'); a.snd('cine_chime'); }],
        [4100, a => { a.say('Le Gardien Alpha s’apaise…'); a.cls('calming'); a.snd('cine_calm'); }],
        [6400, a => { a.say('Il s’écarte de la Pierre, sans colère.'); a.sparks(16, ['✨', '💠', '🌟'], { x: [20, 80], y: [50, 90] }); }],
        [8300, a => { a.say('🐙 Le Gardien Alpha est apaisé.'); a.cls('title'); a.flash(); }]
      ] }, onEnd);
  },

  // ---------- 2. Les trois germes ----------
  cinePlant(onEnd) {
    const germs = BIOME_ORDER.map((id, i) => `<div class="cp-germ g${i}" data-g="${i}"><span>${BIOMES[id].germ.icon}</span></div>`).join('');
    const pets = this._cinePets(6).map((sp, i) => this._cinePetHtml(sp, 'cp-pet', `--i:${i};--side:${i % 2 ? 1 : -1}`)).join('');
    const layers = `<div class="cp-glow"></div><div class="cp-cracks"></div>${germs}
      <div class="cp-sprout"><span class="s1">🌱</span><span class="s2">🌿</span><span class="s3">🌳</span></div><div class="cp-pets">${pets}</div>`;
    return this.cine({ cls: 'cine-plant', bg: this._cineBg('caldeira_germes', 'img/lieux/volcan_pierre.webp'), layers, lock: 1800, total: 13500,
      steps: [
        [0, a => { a.say('Au cœur de la Caldeira, la Pierre veille…'); }],
        [1400, a => { a.say(`Premier germe : ${BIOMES[BIOME_ORDER[0]].germ.name}.`); a.cls('g0'); a.snd('cine_chime'); }],
        [3300, a => { a.say(`Deuxième germe : ${BIOMES[BIOME_ORDER[1]].germ.name}.`); a.cls('g1'); a.snd('cine_chime'); }],
        [5200, a => { a.say(`Troisième germe : ${BIOMES[BIOME_ORDER[2]].germ.name}.`); a.cls('g2'); a.snd('cine_chime'); }],
        [7000, a => { a.say('La terre s’illumine…'); a.cls('glow'); a.flash(); a.snd('cine_grow'); }],
        [8300, a => { a.cls('grow'); a.sparks(18, ['✨', '🍃', '💚'], { x: [30, 70], y: [40, 80] }); }],
        [9800, a => { a.say('Toutes les créatures que tu as élevées accourent.'); a.cls('pets'); }],
        [11800, a => { a.say('🌟 L’écosystème est stable.'); a.cls('title'); a.snd('cine_calm'); }]
      ] }, onEnd);
  },

  // ---------- 3. Les fins ----------
  cineEnd(choice, onEnd) {
    return choice === 'return' ? this._cineReturn(onEnd) : this._cineKeep(onEnd);
  },

  _cineKeep(onEnd) {
    const S = this._endStats(), name = Story.heroName() || 'Chercheur';
    const pets = this._cinePets(4).map((sp, i) => this._cinePetHtml(sp, 'ck-pet', `--i:${i}`)).join('');
    const layers = `<div class="ck-dusk"></div><div class="ck-glow"></div>
      <div class="ck-crystals"><i>💎</i><i>🔷</i><i>💠</i><i>💎</i></div><div class="ck-pets">${pets}</div>
      <div class="ck-book"><div class="ck-book-t">📖 Carnet de terrain</div><div class="ck-book-n">${name}, chercheur de Fenua</div>
        <div class="ck-line l1">🥚 ${S.eggs} œufs éclos</div><div class="ck-line l2">🦎 ${S.species} / ${S.speciesTotal} espèces observées</div><div class="ck-line l3">👑 3 gardiens apaisés, un équilibre à surveiller</div></div>`;
    return this.cine({ cls: 'cine-keep', bg: this._cineBg('labo_crepuscule', 'img/fusion/fusion_labo.webp'), layers, lock: 2000, total: 15000,
      steps: [
        [0, a => { a.say('Le soir tombe sur le ManaLab…'); }],
        [1800, a => { a.say('Une à une, les fenêtres s’allument.'); a.cls('lit'); a.snd('cine_chime'); }],
        [4200, a => { a.say('Les cristaux de Mana continuent de briller.'); a.cls('crystals'); a.sparks(14, ['✨', '💠'], { x: [15, 85], y: [30, 70] }); }],
        [6600, a => { a.say('Tes créatures veillent sur l’établi.'); a.cls('pets'); }],
        [9000, a => { a.say('Tu ouvres ton carnet. Il reste tant à découvrir.'); a.cls('book'); a.snd('cine_grow'); }],
        [12300, a => { a.say('🔬 Chercheur et gardien vigilant de Fenua.'); a.cls('title'); a.flash(); a.snd('cine_calm'); }]
      ] }, onEnd);
  },

  // Gardien de biome apaisé (1re victoire) : il se calme, son germe naît dans la lumière
  cineBiomeCalm(id, onEnd) {
    const B = BIOMES[id], g = B.germ || { icon: '✨', name: 'Germe' }, hue = { lagoon: '56,189,248', forest: '74,222,128', plain: '251,191,36' }[id] || '125,211,252';
    const layers = `<div class="cb-aura" style="--c:${hue}"></div><div class="cb-rings" style="--c:${hue}"><i></i><i></i><i></i></div>
      <div class="cb-boss">${Art.boss(B.boss.id)}</div><div class="cb-germ" style="--c:${hue}">${g.icon}</div>`;
    return this.cine({ cls: 'cine-biome', bg: this._cineBg(B.boss.id + '_scene', 'img/boss/' + B.boss.id + '_scene.webp'), layers, lock: 1800, total: 10500,
      steps: [
        [0, a => { a.say(`${B.boss.short.charAt(0).toUpperCase() + B.boss.short.slice(1)} vacille, à bout de forces…`); a.cls('rage'); a.cls('shake'); a.snd('cine_rumble'); }],
        [2000, a => { a.uncls('shake'); a.say('Ta maîtrise l’apaise. Le Mana se calme.'); a.cls('calming'); a.snd('cine_calm'); }],
        [4200, a => { a.say('La colère s’éteint, une lueur douce l’entoure.'); a.cls('calm'); a.sparks(12, ['✨', '💠'], { x: [20, 80], y: [30, 75] }); }],
        [6200, a => { a.say(`${g.icon} Il te confie son germe…`); a.cls('gift'); a.flash(); a.snd('cine_chime'); }],
        [8300, a => { a.say(`${g.icon} ${g.name} obtenu(e) !`); a.cls('title'); a.snd('cine_grow'); a.sparks(10, [g.icon, '✨'], { x: [30, 70], y: [40, 70] }); }]
      ] }, onEnd);
  },

  // Rituel de la Pierre : les trois créatures offertes se confondent, puis Fe'e Ora s'éveille (picked = [{speciesId, chromatic}] relevés AVANT le rituel)
  cineRitual(picked, chromatic, onEnd) {
    const hue = ['#38bdf8', '#4ade80', '#fb923c'];
    const trio = picked.slice(0, 3).map((sp, i) => `<div class="rt-c rt-c${i}" style="--h:${hue[i]}"><span class="rt-halo"></span>${Art.species(sp.speciesId, sp.chromatic)}</div>`).join('');
    const layers = `<div class="rt-stone"></div><div class="rt-rings"><i></i><i></i><i></i></div>${trio}
      <div class="rt-octo">${Art.species(CONFIG.RITUAL.RESULT, chromatic)}</div>`;
    return this.cine({ cls: 'cine-ritual', bg: `background-image:url('img/intro/intro_stone.webp'),url('img/gardien/gardien_alpha_scene.webp')`, layers, lock: 2200, total: 13500,
      steps: [
        [0, a => { a.say('Devant la Pierre, le silence tombe…'); a.cls('stone'); a.snd('cine_rumble'); }],
        [1800, a => { a.say('Trois fils de Mana se tendent vers elle.'); a.cls('trio'); a.snd('cine_chime'); a.sparks(10, ['✨', '💠'], { x: [15, 85], y: [30, 70] }); }],
        [4600, a => { a.say('Marin, Flore, Faune : ils se confondent…'); a.cls('merge'); a.cls('shake'); a.snd('cine_grow'); }],
        [7400, a => { a.uncls('shake'); a.say('Une lumière jaillit de la Pierre !'); a.cls('bloom'); a.flash(); a.snd('chromatic'); }],
        [9000, a => { a.say('Trois cœurs battent à l’unisson…'); a.cls('octo'); a.sparks(14, ['✨', '💙', '🫧'], { x: [20, 80], y: [35, 80] }); }],
        [11000, a => { a.say('🐙 Fe’e Ora, la pieuvre du Gardien, te rejoint !'); a.cls('title'); a.snd('cine_calm'); }]
      ] }, onEnd);
  },

  _cineReturn(onEnd) {
    const pets = this._cinePets(5).map((sp, i) => this._cinePetHtml(sp, 'cr-pet', `--i:${i};--top:${i % 2 ? 62 : 70}%`)).join('');
    const orbs = [...Array(14)].map((_, i) => `<i class="cr-orb" style="--a:${(i / 14) * 360}deg;--d:${i * 120}ms">✨</i>`).join('');
    const layers = `<div class="cr-wash"></div><div class="cr-orbs">${orbs}</div>
      <div class="cr-biomes"><span class="b0">🌊</span><span class="b1">🌿</span><span class="b2">🌾</span></div><div class="cr-pets">${pets}</div>
      <div class="cr-book">📖<small>Le labo ne garde que ses carnets.</small></div>`;
    // Carte entière visible (image « contain ») ; scène un peu plus lente, puis arrêt sur image : toucher = passer à l'image finale, re-toucher = continuer
    return this.cine({ cls: 'cine-return', bg: this._cineBg('ile_revit', 'img/carte/carte_ile.webp'), layers, lock: 2000, total: 0, hold: true,
      steps: [
        [0, a => { a.say('Tu fais confiance : le Mana quitte les cristaux.'); a.cls('orbs'); a.snd('cine_chime'); }],
        [3200, a => { a.say('Il retourne à la mer…'); a.cls('b0'); a.sparks(10, ['🌊', '✨'], { x: [10, 40], y: [55, 85] }); }],
        [5900, a => { a.say('…à la forêt…'); a.cls('b1'); a.sparks(10, ['🍃', '✨'], { x: [35, 65], y: [40, 75] }); }],
        [8600, a => { a.say('…et aux plaines.'); a.cls('b2'); a.sparks(10, ['🌾', '✨'], { x: [60, 90], y: [50, 85] }); }],
        [11300, a => { a.say('L’île reprend toutes ses couleurs.'); a.cls('alive'); a.flash(); a.snd('cine_grow'); }],
        [14300, a => { a.say('Ses créatures courent, libres et heureuses.'); a.cls('pets'); }],
        [17500, a => { a.say('🌺 L’île s’équilibre seule.'); a.cls('title'); a.snd('cine_calm'); }]
      ] }, onEnd);
  },

  cineSecret(onEnd) {
    const stars = [...Array(46)].map(() => `<i class="cs-star" style="left:${Math.random() * 100}%;top:${Math.random() * 70}%;animation-delay:${(Math.random() * 3).toFixed(2)}s"></i>`).join('');
    const code = [1, 0, 1, 1, 0, 0, 1, 0, 1, 1, 1, 0].map((b, i) => `<i class="cs-dot ${b ? 'long' : ''}" style="--i:${i}"></i>`).join('');
    const layers = `<div class="cs-sky">${stars}</div><div class="cs-caps">☄️</div><div class="cs-code">${code}</div>
      <div class="cs-reply"><i></i><i></i><i></i><span>📡</span></div>`;
    return this.cine({ cls: 'cine-secret', bg: this._cineBg('ciel_expediteurs', 'img/intro/intro_meteor.webp'), layers, lock: 2000, total: 13000,
      steps: [
        [0, a => { a.say('La nuit est claire. Les enseignants de l’espace écoutent.'); }],
        [1800, a => { a.say('Ton message part, codé en probabilités…'); a.cls('code'); a.snd('cine_chime'); }],
        [5200, a => { a.say('Il traverse le ciel étoilé.'); a.cls('fly'); }],
        [7500, a => { a.say('…un signal répond.'); a.cls('reply'); a.flash(); a.snd('cine_grow'); }],
        [10000, a => { a.say('📡 Vous n’êtes pas seuls.'); a.cls('title'); a.snd('cine_calm'); }]
      ] }, onEnd);
  },

  // Journal : revoir les scènes déjà vues (rien n'est modifié dans la partie)
  openEndingsReplay() {
    const e = state.ending, t = state.teacherMode, none = () => {};
    const items = [
      [state.guardianDefeated || t, '🐙', 'Le Gardien Alpha s’apaise', () => this.cineGuardianCalm(none)],
      [e.planted || t, '🌱', 'Les trois germes', () => this.cinePlant(none)],
      [e.choice === 'keep' || t, '🔬', 'Fin : garder le Mana au ManaLab', () => this.cineEnd('keep', none)],
      [e.choice === 'return' || t, '🌺', 'Fin : rendre le Mana à l’île', () => this.cineEnd('return', none)],
      [e.secret || t, '📡', 'Fin cachée : la réponse aux expéditeurs', () => this.cineSecret(none)],
      [(e.planted && e.choice) || t, '🔁', 'Changer ma décision (garder / rendre le Mana)', () => { this.closeModal(); this.showEndingChoice(true); }],
      [e.choice || t, '📜', 'Ton parcours (générique)', () => this.showEndCredits(e.choice || 'keep', none)]
    ].filter(x => x[0]);
    this.openModal(`<div class="help-box"><h2>🎬 Revoir les fins</h2><p class="help-sub">Les scènes que tu as débloquées. Toucher l’écran pendant une scène la passe.</p>
      ${items.length ? '' : '<p class="help-sub" style="margin:14px 0;">🌫️ Aucune scène à revoir pour l’instant. Elles apparaîtront au fil de ton aventure (apaiser le Gardien, planter les germes, choisir ta fin).</p>'}<div class="ending-choices">${items.map((x, i) => `<button class="ending-choice" data-rp="${i}"><span>${x[1]}</span><div><strong>${x[2]}</strong></div></button>`).join('')}</div>
      <button id="rp-close" class="btn btn-primary" style="width:100%;margin-top:8px;">Fermer</button></div>`);
    document.querySelectorAll('#modal-box [data-rp]').forEach(b => b.addEventListener('click', () => items[Number(b.dataset.rp)][3]()));
    document.getElementById('rp-close').addEventListener('click', () => this.closeModal());
  },

  // ---------- 4. Générique « Ton parcours » ----------
  _endStats() {
    const st = state, s = st.stats || {}, specs = Object.values(st.specimens || {});
    return {
      name: Story.heroName() || '',
      answers: s.exercisesWon || 0, total: s.exercisesTotal || 0, eggs: s.eggsHatched || 0, fusions: s.fusionsWon || 0,
      species: GameEngine.getDiscoveredCount(), speciesTotal: SPECIES_LIST.length,
      stars3: specs.filter(x => (x.stars || 1) >= 3).length, chromatic: specs.filter(x => x.chromatic).length,
      arenaWins: (st.arena && st.arena.wins) || 0, streak: st.bestStreak || 0, bosses: BIOME_ORDER.filter(id => st.bosses && st.bosses[id]).length + (st.guardianDefeated ? 1 : 0)
    };
  },

  showEndCredits(choice, onEnd) {
    const S = this._endStats(), pct = S.total ? Math.round((S.answers / S.total) * 100) : 0;
    const row = (icon, n, label) => `<div class="cc-row"><span>${icon}</span><strong>${Utils.formatNum(n)}</strong><small>${label}</small></div>`;
    const pets = this._cinePets(8).map(sp => `<div class="cc-pet">${Art.species(sp.speciesId, sp.chromatic)}</div>`).join('');
    const ending = choice === 'return' ? '🌺 Tu as rendu le Mana à l’île.' : choice === 'keep' ? '🔬 Tu es devenu chercheur de Fenua.' : '📡 Tu as répondu aux expéditeurs.';
    const layers = `<div class="cc-roll"><div class="cc-title">ManaLab</div><div class="cc-sub">${S.name ? S.name + ', ' : ''}voici ton parcours</div>
      ${row('⚡', S.answers, `bonnes réponses${S.total ? ` sur ${Utils.formatNum(S.total)} (${pct} %)` : ''}`)}
      ${row('🥚', S.eggs, 'œufs éclos')}
      ${row('🦎', S.species, `espèces découvertes sur ${S.speciesTotal}`)}
      ${row('🧬', S.fusions, 'fusions réussies')}
      ${row('⭐', S.stars3, 'créatures à 3 étoiles')}
      ${row('✨', S.chromatic, 'chromatiques')}
      ${row('🏟️', S.arenaWins, 'victoires à l’Arène')}
      ${row('🔥', S.streak, 'meilleure série de bonnes réponses')}
      ${row('👑', S.bosses, 'gardiens apaisés')}
      <div class="cc-pets">${pets}</div>
      <div class="cc-end">${ending}</div><div class="cc-end small">Merci d’avoir pris soin de Fenua. 🌴</div></div>`;
    return this.cine({ cls: 'cine-credits', bg: "background-image:url('img/fins/credits_fond.webp'),linear-gradient(180deg,#041526,#0a2a3d 60%,#102f2a)", layers, lock: 1500, total: 26000 }, onEnd);
  }
});
