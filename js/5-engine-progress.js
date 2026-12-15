/* ==========================================================================
   [5. ENGINE - PROGRESSION]
   Déblocages par paliers, mission du moment, paliers d'exercices, succès.
   Extension de GameEngine (défini dans 5-engine.js) — ZÉRO accès au DOM.
   ========================================================================== */
Object.assign(GameEngine, {
  // --- Pseudo du joueur : texte propre (lettres, chiffres, espaces, ' et -), court ; vide = « chercheur » ---
  cleanPlayerName(raw) { return String(raw == null ? '' : raw).replace(/[^\p{L}\p{M}\p{N} '’-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, CONFIG.PLAYER_NAME.MAX); },
  setPlayerName(raw) { state.story.name = this.cleanPlayerName(raw); this.emit('stateChanged', { areas: ['journal'] }); return state.story.name; },

  // --- Progression par paliers (ZÉRO DOM : renvoie des données / émet des événements) ---
  checkUnlocks() {
    const P = CONFIG.PROGRESSION;
    const conds = {
      enclosures: () => state.stats.eggsHatched >= P.enclosures.eggsHatched,
      producer: () => state.stats.eggsHatched >= P.producer.eggsHatched,
      manadex: () => this.getDiscoveredCount() >= P.manadex.species,
      fusion: () => this.getFusableGroups().length > 0,
      guardian: () => this.biomeDiscovered('lagoon') >= CONFIG.LAGOON_BOSS.species,
      arena: () => state.unlocked.producer && state.stats.eggsHatched >= P.arena.eggsHatched && this.biomeDiscovered('lagoon') >= P.arena.lagoonSpecies,
      market: () => state.stats.eggsHatched >= P.market.eggsHatched
    };
    const newly = [];
    for (const key of Object.keys(conds)) {
      if (!state.unlocked[key] && conds[key]()) {
        state.unlocked[key] = true;
        newly.push(key);
        this.emit('toast', { text: `🔓 Débloqué : ${P[key].label} !`, tone: 'gold' });
      }
    }
    this.treasureSync();   // un indice de la chasse au trésor se débloque peut-être
    if (newly.length > 0) {
      AudioFX.play('correct');
      this.emit('stateChanged', { areas: ['hud', 'nav', 'enclosures', 'fusion', 'manadex', 'incubator', 'arena', 'market'] });
    }
    return newly;
  },

  unlockAll() {
    for (const key of Object.keys(state.unlocked)) state.unlocked[key] = true;
    state.teacherMode = true;
    for (const enc of state.enclosures) enc.unlocked = true;
    for (const inc of state.incubators) inc.unlocked = true;
    // Toutes les espèces (et leur version Chromatique) sont découvertes, en 3 exemplaires pour les enclos
    for (const sp of SPECIES_LIST) {
      const d = state.manadex[sp.id] || (state.manadex[sp.id] = { discovered: true, chromatic: true, count: 0 });
      d.discovered = true; d.chromatic = true; d.count = Math.max(d.count || 0, 3);
    }
    // Pour tout tester : Éclats et Mana en abondance (achats d'enclos, d'incubateurs, de boosts)
    state.shards = Math.max(state.shards, 100000);
    for (const k of ['raw', 'pure', 'prismatic']) state.mana[k] = Math.max(state.mana[k], 10);
    // Matériaux d'expédition en abondance (Forge)
    for (const m of ['coral', 'sap', 'plume']) state.expedition.mats[m] = Math.max(state.expedition.mats[m] || 0, 999);
    this.emit('stateChanged', { areas: ['hud', 'nav', 'enclosures', 'fusion', 'manadex', 'incubator', 'exercises'] });
  },

  isExerciseTierOpen(diff) {
    return state.teacherMode || state.stats.exercisesWon >= (CONFIG.EXERCISE_TIER_REQ[diff] || 0);
  },

  // Dosage automatique pour le mode simplifié de l'incubateur (1 dose de Mana Brut)
  setAutoDose() {
    state.manaSelection = { raw: Math.min(1, state.mana.raw), pure: 0, prismatic: 0 };
  },

  // --- Maîtrise requise pour débloquer (en plus des Éclats) ---
  // kind : 'enclosure' | 'incubator' | 'boost' ; renvoie { items:[{label,have,need,done}], met }
  getUnlockRequirement(kind, idx) {
    const table = { enclosure: CONFIG.ENCLOSURE_REQ, incubator: CONFIG.INCUBATOR_REQ, boost: CONFIG.LAB_BOOST_REQ }[kind];
    const req = table && table[idx];
    const items = [];
    if (req) {
      const catLabels = { calcul: 'en calcul mental', pourcentage: 'en pourcentages', proba: 'en probabilités', stats: 'en statistiques', propor: 'en proportionnalité' };
      if (req.wins) items.push({ label: 'bonnes réponses', have: state.stats.exercisesWon, need: req.wins });
      for (const [cat, need] of Object.entries(req.cat || {})) {
        items.push({ label: `bonnes réponses ${catLabels[cat]}`, have: (state.catStats[cat] || { ok: 0 }).ok, need });
      }
      if (req.accuracy) {
        const recent = state.recentAnswers;
        const have = recent.length >= CONFIG.ACCURACY_MIN_ANSWERS
          ? Math.round((recent.filter(a => a.ok).length / recent.length) * 100) : 0;
        items.push({ label: 'Réussite récente', have, need: req.accuracy, unit: ' %' });
      }
    }
    for (const it of items) it.done = it.have >= it.need;
    return { items, met: state.teacherMode || items.every(it => it.done) };
  },

  // --- Réservoir d'Éclats ---
  getReservoirCap() {
    return Math.max(0, this.getTotalProductionPerSec() * CONFIG.RESERVOIR_CAP_SEC * (1 + state.market.reservoir * CONFIG.MARKET.RESERVOIR_BONUS));
  },

  getReservoirRatio() {
    const cap = this.getReservoirCap();
    return cap > 0 ? Math.min(1, state.reservoir / cap) : 0;
  },

  isReservoirAlert() {
    return state.reservoir >= 1 && this.getReservoirRatio() >= CONFIG.RESERVOIR_ALERT_RATIO;
  },

  // Le réservoir contient-il de quoi justifier une récolte ? (pastille du Lagon, mission)
  isReservoirWorth() {
    return state.unlocked.enclosures && this.getCollectGain() >= CONFIG.RESERVOIR_WORTH_MIN;
  },

  // Gain d'une récolte réussie : réservoir × (1 + bonus de série)
  getCollectGain() {
    const bonus = Math.min(state.streak, CONFIG.COLLECT_STREAK_MAX) * CONFIG.COLLECT_STREAK_BONUS;
    return Math.floor(state.reservoir * (1 + bonus));
  },

  // À appeler uniquement après une réponse juste (via EffortBridge 'COLLECT')
  collectReservoir() {
    const gain = this.getCollectGain();
    if (gain <= 0) return 0;
    state.reservoir = 0;
    state.stats.collects = (state.stats.collects || 0) + 1;
    state.shards += gain;
    state.totalShardsEarned += gain;
    this.emit('fx', { kind: 'floatText', text: `+${gain} ✦` });
    this.emit('stateChanged', { areas: ['hud', 'nav', 'enclosures'] });
    return gain;
  },

  // --- Analyse de la météorite (au Volcan, ouvert par les trois germes) ---
  getMeteorProgress() {
    return { decoded: state.meteor.done };
  },

  // La victoire sur le Gardien Alpha révèle les pages `meteor_*` du Journal (anciennes épreuves de la Pierre, retirées au build 76)
  revealMeteorPages() {
    for (const t of METEOR.trials) state.meteor.trials[t.id] = true;
  },

  // Message final décodé (Gardien Alpha apaisé)
  decodeMeteor() {
    if (state.meteor.done) return false;
    if (!state.teacherMode && !state.guardianDefeated) return false;
    state.meteor.done = true;
    AudioFX.play('chromatic');
    this.emit('fx', { kind: 'burst', rarity: 'legendary', chromatic: true });
    this.emit('stateChanged', { areas: ['hud', 'nav', 'journal', 'map'] });
    return true;
  },

  // --- Succès ---
  checkAchievements() {
    const earned = [];
    for (const a of ACHIEVEMENTS) {
      if (!state.achievements[a.id] && a.test(state)) {
        state.achievements[a.id] = true;
        earned.push(a);
        this.emit('toast', { text: `🏆 Succès : ${a.label} !`, tone: 'gold' });
      }
    }
    if (earned.length > 0) {
      AudioFX.play('correct');
      this.emit('stateChanged', { areas: ['manadex'] });
    }
    return earned;
  },

  // Compétences affichées (jauges, bilan) : les deux nouvelles apparaissent avec la Plaine
  getSkillCats() {
    const base = ['calcul', 'pourcentage', 'proba'];
    const extra = ['stats', 'propor'].filter(k => this.biomeOpen('plain') || (state.catStats[k] && state.catStats[k].total > 0));
    return [...base, ...extra];
  },

  // Bilan enseignant : données pures (aucun DOM)
  getReport() {
    const rows = this.getSkillCats().map(k => {
      const c = state.catStats[k] || { ok: 0, total: 0 };
      return { key: k, label: SKILLS[k].skill, ok: c.ok, total: c.total, pct: c.total > 0 ? Math.round((c.ok / c.total) * 100) : null };
    });
    const missed = [...state.questionHistory]
      .filter(h => h.wrongCount > 0)
      .sort((a, b) => b.wrongCount - a.wrongCount)
      .slice(0, 3)
      .map(h => ({ prompt: h.question.prompt, wrong: h.wrongCount, right: h.correctCount }));
    return {
      rows, missed,
      total: state.stats.exercisesTotal,
      won: state.stats.exercisesWon,
      pct: state.stats.exercisesTotal > 0 ? Math.round((state.stats.exercisesWon / state.stats.exercisesTotal) * 100) : null,
      bestStreak: state.bestStreak,
      eggs: state.stats.eggsHatched,
      species: this.getDiscoveredCount()
    };
  },

  // Objectif unique affiché à l'élève (« Mission du moment ») ; null si tout est accompli
  getMission() {
    const P = CONFIG.PROGRESSION;
    const hatched = state.stats.eggsHatched;
    const discovered = this.getDiscoveredCount();
    const eggs = state.incubators.filter(i => i.unlocked && i.egg);
    const totalMana = state.mana.raw + state.mana.pure + state.mana.prismatic;
    if (eggs.some(i => i.egg.remainingSec <= 0)) {
      return { text: 'Ton œuf est prêt ! Ouvre-le.', tab: 'incubator' };
    }
    if (state.unlocked.enclosures && this.isReservoirAlert()) {
      return { text: 'Ton réservoir d’Éclats est presque plein : récolte-le !', tab: 'enclosures' };
    }
    // Plus assez d'Éclats pour relancer un œuf : montrer d'où ils viennent
    if (hatched >= 1 && eggs.length === 0 && hatched < P.producer.eggsHatched && state.shards < this.getEggCost()) {
      if (this.isReservoirWorth()) return { text: 'Il te manque des Éclats ✦ : récolte le réservoir dans l’onglet Enclos !', tab: 'enclosures' };
      return { text: 'Il te manque des Éclats ✦ : fais un exercice (ou attends que tes enclos se remplissent).', tab: 'exercises' };
    }
    if (hatched < 1) {
      if (eggs.length > 0) return { text: 'Ton œuf incube… patiente quelques secondes.', tab: 'incubator' };
      if (totalMana < 1) return { text: 'Réponds à une question facile pour gagner du Mana.', tab: 'exercises' };
      if (state.shards < this.getEggCost()) return { text: 'Il te faut des Éclats ✦ pour lancer un œuf : fais un exercice.', tab: 'exercises' };
      return { text: 'Utilise ton Mana pour lancer ton premier œuf.', tab: 'incubator' };
    }
    if (hatched < P.producer.eggsHatched) {
      const needMana = totalMana < 1 && eggs.length === 0;
      return {
        text: needMana
          ? `Plus de Mana ? Réponds à une question (œufs : ${hatched}/${P.producer.eggsHatched}).`
          : `Fais éclore ${P.producer.eggsHatched} œufs (${hatched}/${P.producer.eggsHatched}).`,
        tab: needMana ? 'exercises' : 'incubator'
      };
    }
    if (discovered < P.manadex.species) {
      return { text: `Découvre ${P.manadex.species} espèces différentes (${discovered}/${P.manadex.species}).`, tab: 'incubator' };
    }
    // Traversée : un lieu débloqué par son boss attend sa route
    const route = this.travelPending();
    if (route) return { text: `Trace la route vers ${CONFIG.TRAVEL.LABEL[route].the} !`, tab: route === 'volcano' ? 'guardian' : `biome:${route}` };
    // Biomes : un boss par biome, dans l'ordre
    for (const id of BIOME_ORDER) {
      if (state.bosses[id]) continue;
      const b = BIOMES[id], tab = id === 'lagoon' ? 'biome' : `biome:${id}`;
      const req = this.getBossRequirements(id);
      if (!req.ok) {
        const it = req.items.find(i => !i.done);
        const toIncubator = it.key === 'species';
        return { text: `Prépare ${b.boss.short} : ${it.have}${it.unit || ''} / ${it.need}${it.unit || ''} ${it.label}.`, tab: toIncubator ? 'incubator' : 'exercises' };
      }
      return { text: `Affronte ${b.boss.name} !`, tab };
    }
    // Volcan : Gardien Alpha, message, fins
    if (!state.guardianDefeated) return { text: 'Affronte le Gardien Alpha, au cœur de la caldeira !', tab: 'guardian' };
    if (!state.meteor.done) return { text: 'Décode le message de la Pierre qui chante !', tab: 'guardian' };
    if (!state.ending.planted) return { text: 'Plante les trois germes au cœur de la caldeira !', tab: 'guardian' };
    if (!state.ending.choice) return { text: 'Fais ton choix pour l’avenir de Fenua.', tab: 'guardian' };
    if (this.secretUnlocked() && !state.ending.secret) return { text: 'Un message mystérieux attend ta réponse, à la Caldeira…', tab: 'guardian' };
    // Après les fins : objectifs de maîtrise (rien à débloquer, juste un défi) — gardiens de zone : 3 créatures à ★★★, puis ManaDex complet
    if (state.ending.choice) {
      const top = Object.values(state.specimens).filter(s => (s.stars || 1) >= 3).length;
      if (top < 3) return { text: `Défi de maître : monte 3 créatures à ★★★ (${top}/3) en les fusionnant.`, tab: 'fusion' };
      const all = SPECIES_LIST.length, got = this.getDiscoveredCount();
      if (got < all) return { text: `Défi de maître : complète le ManaDex (${got}/${all} espèces).${state.ending.choice === 'return' ? ' Les enseignants de l’espace écoutent ceux qui leur font confiance…' : ''}`, tab: 'incubator' };
    }
    return null;
  },
});
