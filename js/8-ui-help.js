/* ==========================================================================
   [8. UI - AIDE & QUÊTE]
   - Carte de quête « Vers la météorite » : l'objectif final et ses jalons.
   - Bouton 💡 Aide : ce que je dois faire maintenant, à quoi sert l'écran,
     la boucle du jeu et le lexique du labo.
   Lecture de `state` uniquement.
   ========================================================================== */
Object.assign(UI, {
  GLOSSARY: [
    ['Éclats ✦', 'La monnaie du jeu. Tes créatures en produisent ; tu les dépenses pour lancer des œufs et améliorer ton labo.'],
    ['Mana', 'L’énergie gagnée avec les exercices : Brut ● (facile), Pur ◆ (moyen), Prismatique ★ (difficile). Plus de Mana = plus de chances d’obtenir des créatures rares.'],
    ['Rareté', 'Commun, Rare, Épique, Légendaire. Plus une créature est rare, plus elle produit d’Éclats.'],
    ['Chromatique 🌈', 'Une variante très rare d’une créature : elle produit trois fois plus.'],
    ['Synergie', 'Deux types différents dans le même enclos donnent un bonus de production.'],
    ['Niveau et XP', 'Tes créatures gagnent de l’XP en combat ou à l’entraînement. Chaque niveau augmente leurs stats et débloque des techniques. Maximum : ★ niv. 5, ★★ niv. 8, ★★★ niv. 10.'],
    ['Étoiles ★', 'Fusionne deux ou trois créatures identiques pour gagner une étoile (jusqu’à 3) : plus de production, de puissance et un niveau maximum plus haut.'],
    ['Vitesse ⚡ et Défense 🛡️', 'Au combat, la créature la plus rapide frappe la première ; la défense réduit les dégâts reçus.'],
    ['Statuts', 'Effets de quelques tours posés par les techniques : brûlure, poison, saignement (perte de PV), givre (plus lent), étourdissement (tour perdu), bouclier, rage.'],
    ['Attaque spéciale 🌟', 'Une fois par combat et par créature, dès le niveau 5, après une question de maths : juste = effet complet, faux = effet réduit.'],
    ['Maîtrise', 'Tes réponses récentes. Les boss attendent un bon taux de réussite, même aux questions Difficiles.'],
    ['La Caldeira', 'Mou’a Ora était un volcan. Il s’est effondré sur lui-même et a laissé une immense cuvette ronde, une caldeira : l’eau de la mer et de la pluie s’y est accumulée en lac, avec un îlot au milieu. C’est là que se trouve la Pierre qui chante.'],
    ['Biome et germe', 'Chaque biome (Lagon, Forêt, Plaine) a un boss. Le vaincre te vaut le germe tombé du ciel près de lui ; avec les trois, tu pourras tracer la route de la Caldeira.'],
    ['Traversée', 'Après chaque boss, Tiki trace la route vers le prochain lieu : compte les carreaux, multiplie par l’échelle (1 carreau = … km), calcule la durée avec la vitesse, puis l’heure de départ avant la nuit. Réussis les 3 questions pour ouvrir le lieu.']
  ],

  LOOP: ['⚡ Exercice', '✨ Mana', '🥚 Œuf', '🦎 Créature', '💎 Éclats', '🔓 Améliorations'],
  LOOP2: ['🏟️ Arène ou Entraînement', '📈 XP et niveaux', '⭐ Étoiles (fusion)', '🐙 Boss et gardiens'],

  // Jalons du chemin vers la météorite (ordre = ordre conseillé)
  questMilestones() {
    const L = CONFIG.LAGOON_BOSS;
    const list = [
      { label: 'Fais éclore ton premier œuf', have: Math.min(1, state.stats.eggsHatched), need: 1 },
      { label: `Découvre ${L.species} espèces du Lagon`, have: GameEngine.biomeDiscovered('lagoon'), need: L.species },
      ...BIOME_ORDER.map(id => ({ label: `Apaise ${BIOMES[id].boss.short} ${BIOMES[id].germ.icon}`, have: state.bosses[id] ? 1 : 0, need: 1 })),
      { label: 'Bats le Gardien Alpha 👑', have: state.guardianDefeated ? 1 : 0, need: 1 },
      { label: 'Plante les germes et choisis l’avenir 🌺', have: state.ending.choice ? 1 : 0, need: 1 }
    ];
    for (const it of list) it.done = it.have >= it.need;
    return list;
  },

  // Jauges de maîtrise : une par compétence, d'après les bonnes réponses de chaque catégorie
  masteryList() {
    const ranks = CONFIG.MASTERY_RANKS, top = ranks[ranks.length - 1].at;
    return GameEngine.getSkillCats().map(cat => {
      const c = state.catStats[cat] || { ok: 0, total: 0 };
      let ri = 0;
      ranks.forEach((r, i) => { if (c.ok >= r.at) ri = i; });
      return { id: cat, icon: SKILLS[cat].icon, label: SKILLS[cat].skill, ok: c.ok, total: c.total,
        pct: c.total > 0 ? Math.round((c.ok / c.total) * 100) : null,
        rank: ranks[ri].label, ratio: Math.min(1, c.ok / top), toNext: ranks[ri + 1] ? ranks[ri + 1].at - c.ok : 0 };
    });
  },

  masteryHtml() {
    const rows = this.masteryList().map(m => `
      <div class="mastery-row">
        <span class="mastery-name">${m.icon} ${m.label}</span>
        <span class="mastery-rank">${m.rank}</span>
        <div class="progress-track"><div class="progress-fill" style="width:${Math.round(m.ratio * 100)}%;"></div></div>
        <small>${m.ok} bonne${m.ok > 1 ? 's' : ''} réponse${m.ok > 1 ? 's' : ''}${m.pct !== null ? ` · ${m.pct} % de réussite` : ''}${m.toNext > 0 ? ` · encore ${m.toNext} pour le rang suivant` : ''}</small>
      </div>`).join('');
    return `<div class="mastery-box"><strong>📈 Tes compétences</strong>${rows}</div>`;
  },

  // Bilan de la séance : ce qui s'est passé depuis l'ouverture du jeu
  startSession() {
    this.session = { t0: Date.now(), total: state.stats.exercisesTotal, won: state.stats.exercisesWon,
      eggs: state.stats.eggsHatched, species: GameEngine.getDiscoveredCount(), nudged: false };
  },

  // Tiki propose le bilan une seule fois, après 40 minutes de jeu
  checkSessionNudge() {
    const s = this.session;
    if (!s || s.nudged || Date.now() - s.t0 < 40 * 60000 || this._modalOpen) return;
    s.nudged = true;
    Mascot.say('Ça fait 40 minutes ! Ouvre 💡 Aide puis « Bilan de la séance ».', 'happy', 9000);
  },

  openSessionModal() {
    const s = this.session || { t0: Date.now(), total: 0, won: 0, eggs: 0, species: 0 };
    const mins = Math.max(1, Math.round((Date.now() - s.t0) / 60000));
    const total = state.stats.exercisesTotal - s.total, won = state.stats.exercisesWon - s.won;
    const pct = total > 0 ? Math.round((won / total) * 100) : null;
    const eggs = state.stats.eggsHatched - s.eggs, species = GameEngine.getDiscoveredCount() - s.species;
    const msg = total === 0 ? 'Réponds à quelques questions pour voir ton bilan.'
      : pct >= 80 ? 'Excellente séance ! Tu maîtrises bien ces notions.'
      : pct >= 60 ? 'Bonne séance. Un peu d’entraînement et ce sera parfait.'
      : 'Séance courageuse ! Relis les explications après chaque erreur : c’est comme ça qu’on progresse.';
    this.openModal(`
      <div class="help-box">
        <div class="tiki tiki-lg" data-mood="happy">${Art.tiki()}</div>
        <h2>📊 Bilan de la séance</h2>
        <div class="session-grid">
          <div><b>${mins} min</b><small>de jeu</small></div>
          <div><b>${total}</b><small>question${total > 1 ? 's' : ''}</small></div>
          <div><b>${pct === null ? '–' : pct + ' %'}</b><small>de réussite</small></div>
          <div><b>${eggs}</b><small>œuf${eggs > 1 ? 's' : ''} éclos</small></div>
          <div><b>${species}</b><small>espèce${species > 1 ? 's' : ''} découverte${species > 1 ? 's' : ''}</small></div>
          <div><b>${state.stats.exercisesWon}</b><small>bonnes réponses au total</small></div>
        </div>
        <p class="help-sub">${msg}</p>
        ${this.masteryHtml()}
        <button id="session-close" class="btn btn-primary" style="width:100%;">Fermer</button>
      </div>`);
    document.getElementById('session-close').addEventListener('click', () => this.closeModal());
  },

  questChipHtml() {
    const list = this.questMilestones();
    const done = list.filter(m => m.done).length;
    const dots = list.map(m => `<i class="${m.done ? 'on' : ''}"></i>`).join('');
    return `<button class="quest-chip" data-action="open-quest" aria-label="Voir le chemin vers la météorite">
      <span>🌋 Vers la météorite</span><span class="quest-dots">${dots}</span><strong>${done}/${list.length}</strong></button>`;
  },

  openQuestModal() {
    const list = this.questMilestones();
    const nowIdx = list.findIndex(m => !m.done);
    const rows = list.map((m, i) => `
      <li class="${m.done ? 'done' : ''} ${i === nowIdx ? 'now' : ''}">
        <span>${m.done ? '✅' : (m.soon ? '🔒' : '⬜')}</span>
        <span>${m.label}${m.soon ? ' <small>(bientôt)</small>' : ''}${!m.done && !m.soon ? ` <small>${m.have}${m.unit || ''} / ${m.need}${m.unit || ''}</small>` : ''}</span>
      </li>`).join('');
    this.openModal(`
      <div class="help-box">
        <div class="tiki tiki-lg" data-mood="happy">${Art.tiki()}</div>
        <h2>🌋 Vers la météorite</h2>
        <p class="help-sub">Apaise le Gardien pour déchiffrer les mystères de la Pierre qui chante. Réunis d’abord les trois germes, puis trace la route pour atteindre la caldeira de Mou’a Ora. Voici le chemin :</p>
        <ul class="quest-list">${rows}</ul>
        ${this.masteryHtml()}
        <button id="quest-close" class="btn btn-primary" style="width:100%;">Compris</button>
      </div>`);
    document.getElementById('quest-close').addEventListener('click', () => this.closeModal());
  },

  // Texte → puces courtes (une idée par ligne)
  _bullets(text) { return `<ul class="tip-bullets">${String(text).split(/(?<=[.!?])\s+(?=[A-ZÀ-ÖØ-Ý0-9])/u).map(t => `<li>${t}</li>`).join('')}</ul>`; },
  _helpPage(title, body, back) {
    this.openModal(`<div class="help-box"><div class="tiki tiki-lg tip-mini" data-mood="happy">${Art.tiki()}</div><h2>${title}</h2>${body}
      <button id="hp-back" class="btn btn-ghost" style="width:100%;margin-top:10px;min-height:48px;">← Retour</button></div>`);
    document.getElementById('hp-back').addEventListener('click', back);
    return document.getElementById('modal-box');
  },
  _helpLoops() {
    const row = a => `<div class="help-loop">${a.map(s => `<span>${s}</span>`).join('<b>→</b>')}</div>`;
    this._helpPage('🔁 Les boucles du jeu', `<div class="help-card"><strong>Le jeu</strong>${row(this.LOOP)}<small class="help-sub">Les maths te donnent du Mana et des Éclats, qui te donnent des créatures.</small></div>
      <div class="help-card"><strong>La puissance</strong>${row(this.LOOP2)}<small class="help-sub">Tes créatures s’entraînent, montent de niveau et d’étoiles, et battent les boss.</small></div>`, () => this.openHelpModal());
  },
  _helpGloss(n = null) {
    if (n !== null && this.GLOSSARY[n]) { const [t, d] = this.GLOSSARY[n]; this._helpPage(t, this._bullets(d), () => this._helpGloss()); return; }
    const m = this._helpPage('📚 Les mots du labo', `<div class="tip-grid">${this.GLOSSARY.map(([t], k) => `<button class="tip-tile" data-gl="${k}">${t}</button>`).join('')}</div>`, () => this.openHelpModal());
    m.querySelectorAll('[data-gl]').forEach(b => b.addEventListener('click', () => this._helpGloss(Number(b.dataset.gl))));
  },

  openHelpModal() {
    const mission = GameEngine.getMission();
    const keys = { arena: 'arena', biome: 'guardian', map: 'map', incubator: 'incubator', exercises: 'exercises', enclosures: 'enclosures', fusion: 'fusion', manadex: 'manadex', journal: 'journal' };
    const tip = TIPS[keys[this.activeTab]];
    const canResume = state.guide.off && GUIDE_STEPS.some(st => !state.guide.done[st.id]);
    const tile = (id, ic, label, sub = '') => `<button class="tip-tile" id="${id}"><span class="tt-ic">${ic}</span><strong>${label}</strong>${sub ? `<small>${sub}</small>` : ''}</button>`;
    this.openModal(`
      <div class="help-box">
        <div class="tiki tiki-lg tip-mini" data-mood="happy">${Art.tiki()}</div>
        <h2>💡 Besoin d’aide ?</h2>
        ${mission ? `<div class="help-card help-now"><strong>🎯 À faire maintenant</strong><p>${mission.text}</p>
          <button id="help-go" class="btn btn-sm btn-primary">Y aller</button></div>` : ''}
        <div class="tip-grid">
          ${tip ? tile('help-here', '🖥️', 'Cet écran', 'À quoi il sert') : ''}
          ${tile('help-tips', '📖', 'Aides de Tiki', 'Par sujet')}
          ${tile('help-loops', '🔁', 'Boucles du jeu', 'Comment ça marche')}
          ${tile('help-gloss', '📚', 'Mots du labo', `${this.GLOSSARY.length} mots`)}
          ${tile('help-session', '📊', 'Bilan', 'De la séance')}
          ${canResume ? tile('help-guide', '▶️', 'Reprendre le guide', '') : ''}
        </div>
        <button id="help-close" class="btn btn-primary" style="width:100%;margin-top:10px;min-height:48px;">Fermer</button>
      </div>`);
    const on = (id, fn) => { const e = document.getElementById(id); if (e) e.addEventListener('click', fn); };
    on('help-here', () => this._helpPage(tip.title, this._bullets(tip.text), () => this.openHelpModal()));
    on('help-loops', () => this._helpLoops());
    on('help-gloss', () => this._helpGloss());
    document.getElementById('help-close').addEventListener('click', () => this.closeModal());
    const go = document.getElementById('help-go');
    if (go) go.addEventListener('click', () => { this.closeModal(); this.goToTab(mission.tab); });
    document.getElementById('help-tips').addEventListener('click', () => this.openTipLibrary());
    document.getElementById('help-session').addEventListener('click', () => this.openSessionModal());
    const g = document.getElementById('help-guide');
    if (g) g.addEventListener('click', () => { this.closeModal(); Guide.turnOn(); });
  },

  // Bibliothèque d'aides : lecture seule, en 3 niveaux courts (rubriques → aides → explication en puces). Les aides pas encore utiles restent grisées.
  openTipLibrary(from = 'help', gi = null, key = null) {
    const open = (k, cond) => !!(state.seenTips[k] || state.teacherMode || !cond || cond(state));
    const back = (label, fn, id) => `<button id="${id}" class="btn btn-ghost" style="width:100%;margin-top:10px;min-height:48px;">${label}</button>`;
    let body, onBack, backLabel;
    if (key && TIPS[key]) {   // 3) une aide : titre + phrases courtes en puces
      const bullets = TIPS[key].text.split(/(?<=[.!?])\s+(?=[A-ZÀ-ÖØ-Ý0-9🔨⚒️🍳🎒])/u).map(t => `<li>${t}</li>`).join('');
      body = `<h2>${TIPS[key].title}</h2><ul class="tip-bullets">${bullets}</ul>`;
      onBack = () => this.openTipLibrary(from, gi); backLabel = '← Retour';
    } else if (gi !== null && TIP_LIBRARY[gi]) {   // 2) les aides d'une rubrique, en rectangles
      const g = TIP_LIBRARY[gi];
      body = `<h2>${g.icon} ${g.label}</h2><div class="tip-grid one">${g.tips.map(([k, cond]) => open(k, cond)
        ? `<button class="tip-tile" data-tip-open="${k}">${TIPS[k].title}${state.seenTips[k] ? '' : ' <em>nouveau</em>'}</button>`
        : `<div class="tip-tile locked">🔒 ${TIPS[k].title.replace(/^\S+\s/, '')}<small>à découvrir en jouant</small></div>`).join('')}</div>`;
      onBack = () => this.openTipLibrary(from); backLabel = '← Rubriques';
    } else {   // 1) les rubriques, en grille
      body = `<h2>📖 Aides de Tiki</h2><p class="tip-lib-lead">Choisis un sujet.</p><div class="tip-grid">${TIP_LIBRARY.map((g, n) => {
        const nb = g.tips.filter(([k, cond]) => open(k, cond)).length, nw = g.tips.filter(([k, cond]) => open(k, cond) && !state.seenTips[k]).length;
        return `<button class="tip-tile${nb ? '' : ' locked'}" data-tip-grp="${n}"><span class="tt-ic">${g.icon}</span><strong>${g.label}</strong><small>${nb ? `${nb} aide${nb > 1 ? 's' : ''}${nw ? ' · nouveau' : ''}` : '🔒'}</small></button>`; }).join('')}</div>`;
      onBack = () => from === 'help' ? this.openHelpModal() : this.closeModal(); backLabel = from === 'help' ? '← Retour' : 'Fermer';
    }
    this.openModal(`<div class="help-box"><div class="tiki tiki-lg tip-mini" data-mood="happy">${Art.tiki()}</div>${body}${back(backLabel, null, 'tiplib-back')}</div>`);
    document.getElementById('tiplib-back').addEventListener('click', onBack);
    document.querySelectorAll('#modal-box [data-tip-grp]').forEach(b => b.addEventListener('click', () => { if (!b.classList.contains('locked')) this.openTipLibrary(from, Number(b.dataset.tipGrp)); }));
    document.querySelectorAll('#modal-box [data-tip-open]').forEach(b => b.addEventListener('click', () => { state.seenTips[b.dataset.tipOpen] = true; this.openTipLibrary(from, gi, b.dataset.tipOpen); }));
  }
});
