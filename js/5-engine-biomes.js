/* ==========================================================================
   [5. ENGINE - BIOMES, BOSS ET FINS]
   Lagon → Forêt → Plaine, un boss et un germe par biome ; les trois germes
   ouvrent le Volcan (Gardien Alpha, fins A + B, fin cachée C).
   Extension de GameEngine (défini dans 5-engine.js) — ZÉRO accès au DOM.
   ========================================================================== */
Object.assign(GameEngine, {
  // --- Biomes ---
  // Un biome est ouvert quand son boss précédent est vaincu (biomeUnlocked) ET que la Traversée vers lui est faite (voir js/5-engine-travel.js)
  biomeOpen(id) {
    if (!BIOMES[id]) return false;
    if (id === 'lagoon' || state.teacherMode) return true;
    return this.biomeUnlocked(id) && !!state.travel.done[id];
  },
  // Vigie du biome (phare, canopée, moulin) : récompense, ouverte quand le boss du biome est apaisé (mode enseignant : toujours)
  vigieOpen(id) { return !!state.teacherMode || !!state.bosses[id]; },
  biomeUnlocked(id) { return id === 'lagoon' || (id === 'forest' ? !!state.bosses.lagoon : !!state.bosses.forest); },

  // Traversée : lieu dont la route est à tracer (ouvert, pas encore atteint), sinon prochaine destination fermée (Forêt, Plaine, puis Volcan). Aucun DOM.
  travelTarget() { const T = CONFIG.TRAVEL; return this.travelPending() || T.ORDER.find(id => !(id === 'volcano' ? this.volcanoOpen() : this.biomeOpen(id))) || T.ORDER[T.ORDER.length - 1]; },
  travelScale(id = this.travelTarget()) { return CONFIG.TRAVEL.KM[id]; },

  openBiomes() { return BIOME_ORDER.filter(id => this.biomeOpen(id)); },

  getBiome() { return this.biomeOpen(state.biome) ? state.biome : 'lagoon'; },

  eggCostOf(id) { return Math.round((CONFIG.BIOME_EGG_COST[id] || CONFIG.EGG_SHARD_COST) * (100 - this.methodPerk('proba')) / 100); },
  getEggCost() { return this.eggCostOf(this.getBiome()); },

  // Compétences mises en avant dans les exercices du biome courant (null = tout)
  getFocusCats() {
    const b = this.getBiome();
    return b === 'lagoon' || !state.unlocked.enclosures ? null : BIOMES[b].cats;
  },

  setBiome(id) {
    if (!this.biomeOpen(id)) return false;
    state.biome = id;
    this.emit('stateChanged', { areas: ['hud', 'incubator', 'exercises', 'manadex', 'nav', 'map'] });
    return true;
  },

  biomeSpecies(id) { return SPECIES_LIST.filter(s => (s.biome || 'lagoon') === id); },

  biomeDiscovered(id) { return this.biomeSpecies(id).filter(s => state.manadex[s.id] && state.manadex[s.id].discovered).length; },

  // Espèces connues du joueur : celles des biomes ouverts
  visibleSpeciesCount() { return this.openBiomes().reduce((n, id) => n + this.biomeSpecies(id).length, 0); },

  // --- Boss de biome ---
  // Renvoie { items:[{label,have,need,done,cat?,unit?}], ok } (ok = conditions remplies ou mode enseignant)
  getBossRequirements(id) {
    const recent = state.recentAnswers;
    const okCount = recent.filter(a => a.ok).length;
    const accuracy = recent.length > 0 ? Math.round((okCount / recent.length) * 100) : 0;
    const items = [];
    if (id === 'lagoon') {
      const M = CONFIG.LAGOON_BOSS;
      const hardOk = recent.filter(a => a.ok && a.d === 'hard').length;
      items.push({ key: 'species', label: 'espèces du Lagon découvertes', have: this.biomeDiscovered('lagoon'), need: M.species });
      items.push({ key: 'wins', label: 'bonnes réponses (+ victoires d’Arène)', have: state.stats.exercisesWon + state.arena.prep.lagoon, need: M.minWins });
      items.push({ key: 'answers', label: 'dernières réponses données', have: recent.length, need: M.window });
      items.push({ key: 'accuracy', label: 'Réussite récente', have: accuracy, need: Math.round(M.minAccuracy * 100), unit: ' %',
        met: recent.length >= M.window && accuracy >= Math.round(M.minAccuracy * 100) });
      items.push({ key: 'hard', label: 'questions Difficiles réussies récemment', have: hardOk, need: M.minHard });
    } else {
      const R = CONFIG.BOSS_REQ[id];
      const start = state.biomeStart[id] || { wins: 0, cat: {} };
      items.push({ key: 'species', label: `espèces de la ${BIOMES[id].short} découvertes`, have: this.biomeDiscovered(id), need: R.species });
      items.push({ key: 'wins', label: 'bonnes réponses (+ victoires d’Arène) dans ce biome', have: Math.max(0, state.stats.exercisesWon - start.wins) + state.arena.prep[id], need: R.wins });
      for (const [cat, need] of Object.entries(R.cat)) {
        const have = Math.max(0, ((state.catStats[cat] || { ok: 0 }).ok) - (start.cat[cat] || 0));
        items.push({ key: 'cat', cat, label: `bonnes réponses en ${SKILLS[cat].skill.toLowerCase()}`, have, need });
      }
      items.push({ key: 'accuracy', label: 'Réussite récente', have: recent.length >= CONFIG.ACCURACY_MIN_ANSWERS ? accuracy : 0, need: R.accuracy, unit: ' %' });
    }
    for (const it of items) it.done = it.met !== undefined ? it.met : it.have >= it.need;
    return { items, ok: state.teacherMode || items.every(it => it.done) };
  },

  // Un boss déjà vaincu reste rejouable sans reconditions (Plan de bataille du stade 3 du compagnon, récompenses de répétition)
  canChallengeBoss(id) { return this.biomeOpen(id) && (!!state.bosses[id] || this.getBossRequirements(id).ok); },

  germCount() { return BIOME_ORDER.filter(id => state.bosses[id]).length; },

  // Le Volcan s'ouvre avec les trois germes (ou en mode enseignant)
  volcanoUnlocked() { return this.germCount() === BIOME_ORDER.length; },
  volcanoOpen() { return state.teacherMode || (this.volcanoUnlocked() && !!state.travel.done.volcano); },

  // Victoire sur le boss d'un biome. 1re fois : germe + récompense + ouverture du biome suivant
  grantBossVictory(id) {
    const firstTime = !state.bosses[id];
    const r = CONFIG.BOSS_REWARD[firstTime ? id : 'repeat'];
    state.bosses[id] = true;
    this.treasureSync();
    state.shards += r.shards;
    if (firstTime) state.totalShardsEarned += r.shards;
    state.mana.prismatic += r.prismatic;
    let opened = null;
    const next = BIOME_ORDER[BIOME_ORDER.indexOf(id) + 1];
    if (firstTime && next) {
      opened = next;   // destination débloquée : le biome ne s'ouvre qu'à la fin de la Traversée (travelComplete)
      this.emit('toast', { text: `🧭 Nouvelle destination : ${BIOMES[next].name} ! Trace la route sur la carte.`, tone: 'gold' });
    } else if (firstTime && this.germCount() === BIOME_ORDER.length) {
      this.emit('toast', { text: '🌋 Les trois germes sont réunis : trace la route vers la Caldeira !', tone: 'gold' });
    }
    AudioFX.play('hatch_legendary');
    AudioFX.play('chromatic');
    this.emit('fx', { kind: 'burst', rarity: 'legendary', chromatic: true });
    this.emit('stateChanged', { areas: ['hud', 'nav', 'incubator', 'manadex', 'journal', 'map'] });
    return { firstTime, reward: r, opened };
  },

  // --- Volcan : Gardien Alpha = boss FINAL (ouvert dès que les trois germes sont réunis) ---
  canChallengeGuardian() {
    return this.volcanoOpen();
  },

  grantGuardianVictory() {
    const firstTime = !state.guardianDefeated;
    const r = CONFIG.BOSS_REWARD[firstTime ? 'final' : 'repeat'];
    state.guardianDefeated = true;
    this.revealMeteorPages();
    this.treasureSync();   // le dernier éclat (bonus) se révèle après le Gardien Alpha
    state.shards += r.shards;
    if (firstTime) state.totalShardsEarned += r.shards;
    state.mana.prismatic += r.prismatic;
    AudioFX.play('hatch_legendary');
    AudioFX.play('chromatic');
    this.emit('fx', { kind: 'burst', rarity: 'legendary', chromatic: true });
    this.emit('stateChanged', { areas: ['hud', 'nav', 'incubator', 'journal', 'map'] });
    return { firstTime, reward: r };
  },

  // --- Rituel du Gardien (à la Pierre) : 3 spécimens ÉPIQUES, un par type, + des Éclats = la pieuvre jouable ---
  ritualOpen() { return state.guardianDefeated || state.teacherMode; },

  // Spécimens en réserve éligibles, groupés par type
  ritualOptions() {
    const R = CONFIG.RITUAL, out = { Marin: [], Flore: [], Faune: [] };
    this.getReserveSpecimens().forEach(s => { const d = SPECIES[s.speciesId]; if (d && d.rarity === R.RARITY && !d.companionOnly && out[d.type]) out[d.type].push(s); });
    return out;
  },

  // uids : un spécimen par type. Renvoie { ok, msg | specimen }
  performRitual(uids) {
    const R = CONFIG.RITUAL;
    if (!this.ritualOpen()) return { ok: false, msg: 'Bats d’abord le Gardien Alpha.' };
    if (state.ritualDone) return { ok: false, msg: 'Le rituel a déjà été accompli.' };
    const opts = this.ritualOptions(), picked = (uids || []).map(u => state.specimens[u]);
    if (picked.length !== 3 || picked.some(s => !s) || new Set(uids).size !== 3) return { ok: false, msg: 'Choisis trois spécimens différents.' };
    const types = picked.map(s => SPECIES[s.speciesId].type).sort().join();
    if (types !== 'Faune,Flore,Marin' || picked.some(s => !(opts[SPECIES[s.speciesId].type] || []).includes(s))) return { ok: false, msg: 'Il faut un spécimen épique de chaque type (Marin, Flore, Faune) en réserve.' };
    if (state.shards < R.COST) return { ok: false, msg: 'Pas assez d’Éclats.' };
    state.shards -= R.COST;
    const chromatic = picked.some(s => s.chromatic);
    picked.forEach(s => delete state.specimens[s.uid]);
    const sp = this.createSpecimen(R.RESULT, chromatic);
    state.ritualDone = true;
    AudioFX.play('hatch_legendary');
    this.emit('fx', { kind: 'burst', rarity: 'legendary', chromatic });
    this.emit('stateChanged', { areas: ['hud', 'enclosures', 'fusion', 'arena', 'journal', 'map'] });
    return { ok: true, specimen: sp, speciesDef: SPECIES[R.RESULT], chromatic };
  },

  // --- Fins du jeu : A (planter les trois germes) + B (choix) ; C cachée ---
  plantGerms() {
    if (state.ending.planted || !(state.meteor.done || state.teacherMode)) return false;
    state.ending.planted = true;
    AudioFX.play('chromatic');
    this.emit('fx', { kind: 'burst', rarity: 'legendary', chromatic: true });
    this.emit('stateChanged', { areas: ['hud', 'nav', 'journal', 'map'] });
    return true;
  },

  // change = true : on revient sur sa décision (Journal / épilogue). La fin cachée déjà accomplie reste acquise.
  chooseEnding(choice, change = false) {
    if (!(state.ending.planted || state.teacherMode) || (state.ending.choice && !change) || !ENDINGS.choices[choice]) return false;
    state.ending.choice = choice;
    this.emit('stateChanged', { areas: ['hud', 'nav', 'journal', 'map'] });
    return true;
  },

  // Fin cachée : on a fait confiance aux enseignants de l'espace (choix « Rendre le Mana à l'île ») ET le ManaDex est complet (ou mode enseignant)
  secretUnlocked() {
    if (state.ending.secret) return true;
    const dex = SPECIES_LIST.every(s => state.manadex[s.id] && state.manadex[s.id].discovered);
    return state.teacherMode || (dex && state.ending.choice === 'return');
  },

  completeSecret() {
    if (state.ending.secret || !this.secretUnlocked()) return false;
    state.ending.secret = true;
    AudioFX.play('chromatic');
    this.emit('fx', { kind: 'burst', rarity: 'legendary', chromatic: true });
    this.emit('stateChanged', { areas: ['hud', 'nav', 'journal', 'map', 'manadex'] });
    return true;
  }
});
