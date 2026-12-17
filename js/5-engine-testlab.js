/* ==========================================================================
   [5. ENGINE - ATELIER DE TEST]
   Points de reprise pour tester une nouveauté « comme un nouveau compte », sans refaire tout le jeu, avec les RÈGLES ACTIVES
   (≠ mode enseignant, qui ouvre tout). Les états sont construits dans l'emplacement de sauvegarde « test » (Storage.slot) :
   la vraie partie n'est jamais touchée. ZÉRO accès au DOM.

   AJOUTER UN POINT DE REPRISE : une entrée dans TestLab.PRESETS = { id, icon, label, desc, guide, steps: [noms d'étapes] }.
   - `steps` : étapes appliquées dans l'ordre (méthodes TestLab._xxx ci-dessous, ou { companion: n, evolve } …) ;
   - `guide` : id de l'étape du guide de Tiki qui doit rester « à vivre » (toutes les précédentes sont marquées faites) ; null = tout fait.
   Pour une nouvelle mécanique : écrire une étape _monEtape(s) qui prépare l'état, la citer dans un preset, puis ajouter un test
   dans tests/run.js (« Atelier : … ») qui vérifie que l'étape attendue est bien disponible.
   ========================================================================== */
const TestLab = {
  PRESETS: [
    { id: 'hatchlab', group: '🧰 Outils de test', icon: '📒', label: 'Carnet d\'éclosions', desc: 'Éclosions instantanées, Mana et Éclats illimités (rechargés à chaque œuf), 3 incubateurs, carnet ouvert : tester les probabilités à volonté.', guide: null, unlimited: true, steps: ['hatchLab'] },
    { id: 'menagerie', group: '🧰 Outils de test', icon: '🦁', label: 'Ménagerie de test (niveaux et étoiles)', desc: 'Les 3 types × 4 raretés, chacun en ★1 niv. 1, ★1 niv. 5, ★★ niv. 8 et ★★★ niv. 10, tous les biomes d\'Arène ouverts, ressources illimitées : tester techniques, spéciales par rareté et équilibrage.', guide: null, unlimited: true,
      steps: ['player', 'lagoonDone', 'forestOpen', 'forestDone', 'plainOpen', 'plainDone', 'volcanoOpen', 'menagerie'] },
    { id: 'new', group: '📖 Début de partie', icon: '🌱', label: 'Nouveau compte', desc: 'Le vrai départ : un élève qui découvre le jeu.', guide: undefined, steps: [] },
    { id: 'arena_eve', group: '📖 Début de partie', icon: '🏟️', label: 'Avant l\'Arène', desc: 'Chapitre 1 bouclé : il manque 1 œuf à faire éclore pour que l\'Arène s\'ouvre (message de Tiki, puis tutoriel de l\'Arène et des types).', guide: 'c3_arena', steps: ['arenaEve'] },
    { id: 'lagoon_ready', group: '📖 Début de partie', icon: '🌊', label: 'Boss du Lagon prêt', desc: 'Toutes les conditions du boss remplies, équipe de 6 créatures.', guide: 'c4_guardian', steps: ['player', 'lagoonTeam', 'legends', 'meetLagoon'] },
    { id: 'forest_route', group: '🌿 Forêt, Plaine, Caldeira', icon: '🧭', label: 'Forêt : route à tracer', desc: 'Boss du Lagon vaincu : la Traversée vers la Forêt attend (guide et brume).', guide: 'c5_meteor', steps: ['player', 'lagoonTeam', 'legends', 'meetLagoon', 'lagoonDone'] },
    { id: 'forest_ready', group: '🌿 Forêt, Plaine, Caldeira', icon: '🌿', label: 'Forêt ouverte, compagnon prêt', desc: 'Forêt atteinte, boss de la Forêt prêt, compagnon Véri au stade 1 avec 2 leçons sur 3 maîtrisées.', guide: 'c6_plain',
      steps: ['player', 'lagoonTeam', 'legends', 'meetLagoon', 'lagoonDone', { companion: 2 }, 'forestOpen', 'meetForest'] },
    { id: 'forest_camp', group: '🌿 Forêt, Plaine, Caldeira', icon: '⛺', label: 'Forêt : clairière et campement', desc: 'Forêt ouverte : scène à 4 lieux (Banian, nids, campement, échelle de corde). Le plan du camp se joue une fois par journée.', guide: null,
      steps: ['player', 'lagoonTeam', 'legends', 'meetLagoon', 'lagoonDone', 'forestOpen', 'meetForest'] },
    { id: 'plain_route', group: '🌿 Forêt, Plaine, Caldeira', icon: '🌾', label: 'Plaine : route à tracer', desc: 'Boss de la Forêt vaincu, compagnon au stade 2 : le stade 3 attend un Plan de bataille réussi contre le boss de la Forêt.', guide: 'c6_plain',
      steps: ['player', 'lagoonTeam', 'legends', 'meetLagoon', 'lagoonDone', { companion: 3, evolve: true }, 'forestOpen', 'meetForest', 'forestDone'] },
    { id: 'plain_farm', group: '🌿 Forêt, Plaine, Caldeira', icon: '🚜', label: 'Plaine : ferme et moulin', desc: 'Plaine ouverte : scène à 4 lieux (rocher de Tōrea, hautes herbes, ferme, moulin). Le champ du jour se joue une fois par journée.', guide: null,
      steps: ['player', 'lagoonTeam', 'legends', 'meetLagoon', 'lagoonDone', { companion: 3, evolve: true, stage3: true }, 'forestOpen', 'meetForest', 'forestDone', 'plainOpen', 'meetPlain'] },
    { id: 'volcano_route', group: '🌿 Forêt, Plaine, Caldeira', icon: '🌋', label: 'Caldeira : route à tracer', desc: 'Les trois germes réunis, compagnon au stade 3 : la Traversée vers la Caldeira attend.', guide: 'c7_volcano',
      steps: ['player', 'lagoonTeam', 'legends', 'meetLagoon', 'lagoonDone', { companion: 3, evolve: true, stage3: true }, 'forestOpen', 'meetForest', 'forestDone', 'plainOpen', 'meetPlain', 'plainDone'] },
    { id: 'guardian', group: '🌿 Forêt, Plaine, Caldeira', icon: '👑', label: 'Avant le Gardien Alpha', desc: 'Caldeira atteinte : le boss final est accessible.', guide: null,
      steps: ['player', 'lagoonTeam', 'legends', 'meetLagoon', 'lagoonDone', { companion: 3, evolve: true, stage3: true }, 'forestOpen', 'meetForest', 'forestDone', 'plainOpen', 'meetPlain', 'plainDone', 'volcanoOpen'] },
    { id: 'bank_1', group: '🏦 Banque', icon: '🏦', label: 'Banque : intérêts simples', desc: 'Boss de la Forêt vaincu, 3 000 ✦ en poche : le Coffre de Tiki (village) est ouvert. Bouton « ⏭️ Avancer d\'un jour » pour voir les intérêts.', guide: null,
      steps: ['player', 'lagoonTeam', 'legends', 'meetLagoon', 'lagoonDone', 'forestOpen', 'meetForest', 'forestDone', 'bankLab'] },
    { id: 'bank_2', group: '🏦 Banque', icon: '🏦', label: 'Banque : intérêts composés', desc: 'Boss de la Plaine vaincu : intérêts composés et tableau simples / composés. 3 000 ✦ en poche.', guide: null,
      steps: ['player', 'lagoonTeam', 'legends', 'meetLagoon', 'lagoonDone', { companion: 3, evolve: true, stage3: true }, 'forestOpen', 'meetForest', 'forestDone', 'plainOpen', 'meetPlain', 'plainDone', 'bankLab'] },
    { id: 'treasure_1', group: '🗺️ Chasse au trésor', icon: '🗺️', label: 'Chasse au trésor : trésor 1', desc: 'Forêt atteinte, grille de la carte ouverte : l\'indice du 1er éclat vient d\'apparaître dans le Journal (page « Nouveau », rien d\'autre à lire).', guide: 'c6_plain',
      steps: ['player', 'lagoonTeam', 'legends', 'meetLagoon', 'lagoonDone', 'forestOpen', 'treasure'] },
    { id: 'treasure_2', group: '🗺️ Chasse au trésor', icon: '🗺️', label: 'Chasse au trésor : trésor 2', desc: '1er éclat déjà trouvé (page du labo lue), boss de la Forêt vaincu : l\'indice relatif du 2e éclat vient d\'apparaître.', guide: 'c6_plain',
      steps: ['player', 'lagoonTeam', 'legends', 'meetLagoon', 'lagoonDone', 'forestOpen', 'meetForest', 'forestDone', { treasureFound: ['t1'] }, 'treasure'] },
    { id: 'treasure_3', group: '🗺️ Chasse au trésor', icon: '🗺️', label: 'Chasse au trésor : trésor 3', desc: 'Éclats 1 et 2 trouvés, boss de la Plaine vaincu : l\'indice en kilomètres (échelle) du 3e éclat vient d\'apparaître.', guide: 'c6_plain',
      steps: ['player', 'lagoonTeam', 'legends', 'meetLagoon', 'lagoonDone', { companion: 3, evolve: true, stage3: true }, 'forestOpen', 'meetForest', 'forestDone', 'plainOpen', 'meetPlain', 'plainDone', { treasureFound: ['t1', 't2'] }, 'treasure'] },
    { id: 'treasure_4', group: '🗺️ Chasse au trésor', icon: '🗺️', label: 'Chasse au trésor : trésor 4', desc: 'Éclats 1 à 3 trouvés, Gardien Alpha vaincu (trésor bonus) : l\'indice à coordonnées négatives (origine au centre de la caldeira) du dernier éclat vient d\'apparaître.', guide: 'c6_plain',
      steps: ['player', 'lagoonTeam', 'legends', 'meetLagoon', 'lagoonDone', { companion: 3, evolve: true, stage3: true }, 'forestOpen', 'meetForest', 'forestDone', 'plainOpen', 'meetPlain', 'plainDone', 'volcanoOpen', 'guardianDone', { treasureFound: ['t1', 't2', 't3'] }, 'treasure'] }
  ],

  // Vrai si le point de reprise actif (emplacement de test uniquement) donne ressources illimitées et éclosions instantanées
  unlimited() {
    try { const p = Storage.slot() === 'test' && this.preset(localStorage.getItem(CONFIG.SAVE_KEY + '_preset')); return !!(p && p.unlimited); } catch (e) { return false; }
  },
  // Remet Éclats et Mana au maximum (appelé avant chaque lancement et après chaque éclosion)
  refill() {
    state.shards = Math.max(state.shards, this.LAB_SHARDS);
    for (const k of ['raw', 'pure', 'prismatic']) state.mana[k] = Math.max(state.mana[k], this.LAB_MANA);
  },
  LAB_SHARDS: 1000000,
  LAB_MANA: 99,

  preset(id) { return this.PRESETS.find(p => p.id === id) || null; },

  // Construit l'état d'un point de reprise (l'état global n'est modifié que le temps de la construction)
  build(id) {
    const p = this.preset(id);
    if (!p) return null;
    const prev = state, s = createDefaultState();
    state = s;
    try {
      for (const step of p.steps) typeof step === 'string' ? this['_' + step](s) : step.treasureFound ? this._treasureFound(s, step.treasureFound) : this._companion(s, step);
      for (const a of ACHIEVEMENTS) if (!s.achievements[a.id] && a.test(s)) s.achievements[a.id] = true;   // succès déjà gagnés : pas de pluie de notifications au démarrage
      if (p.guide !== undefined) this._guideUpTo(s, p.guide);
      s.lastSavedAt = Date.now();
    } finally { state = prev; }
    return s;
  },

  // Marque faites toutes les étapes du guide de Tiki avant `id` (null = toutes) ; l'élève vit la suite
  _guideUpTo(s, id) {
    const i = id ? GUIDE_STEPS.findIndex(g => g.id === id) : GUIDE_STEPS.length;
    GUIDE_STEPS.forEach((g, k) => { if (k < i) s.guide.done[g.id] = true; });
  },

  // --- Étapes ---
  _player(s) {
    s.story.introSeen = true; s.story.name = 'Testeur';
    for (const k of Object.keys(s.unlocked)) s.unlocked[k] = true;
    s.shards = 3000; s.totalShardsEarned = 3000; s.mana = { raw: 20, pure: 8, prismatic: 4 };
    s.stats.eggsHatched = 30; s.stats.collects = 6;
    for (const k of Object.keys(TIPS)) s.seenTips[k] = true;
  },

  // La veille de l'Arène : chapitre 1 bouclé, il reste 1 éclosion (Arène = éclosions + espèces du Lagon) ; Tiki annonce l'ouverture puis guide l'Arène
  _arenaEve(s) {
    const P = CONFIG.PROGRESSION;
    s.story.introSeen = true; s.story.name = 'Testeur';
    for (const k of ['enclosures', 'producer', 'manadex', 'market']) s.unlocked[k] = true;
    s.stats.eggsHatched = P.arena.eggsHatched - 1; s.stats.collects = 6; s.stats.exercisesWon = 15; s.stats.exercisesTotal = 18;
    s.shards = 3000; s.totalShardsEarned = 3000; s.mana = { raw: 20, pure: 8, prismatic: 4 };
    GameEngine.biomeSpecies('lagoon').filter(d => !d.companionOnly && !d.ritualOnly && !d.fusionOnly).slice(0, P.arena.lagoonSpecies).forEach(d => GameEngine.createSpecimen(d.id, false));
    for (const k of ['pity', 'streak', 'manadex']) s.seenTips[k] = true;
  },

  // Banc d'essai du carnet d'éclosions : tout ouvert, 3 incubateurs, ressources hautes (l'illimité est géré par `unlimited`/`refill`)
  _hatchLab(s) {
    this._player(s);
    s.stats.eggsHatched = CONFIG.HATCH_LOG.UNLOCK_AT; s.seenTips.hatchlog = true;
    s.incubators.forEach(i => { i.unlocked = true; });
    s.shards = this.LAB_SHARDS; s.totalShardsEarned = this.LAB_SHARDS; s.mana = { raw: this.LAB_MANA, pure: this.LAB_MANA, prismatic: this.LAB_MANA };
  },

  // Un représentant de chaque type et rareté, en 4 versions (étoiles, niveau) pour tester l'Arène
  _menagerie(s) {
    this._hatchLab(s);
    const list = Object.values(SPECIES).filter(d => !d.companionOnly && !d.ritualOnly && !d.fusionOnly);
    const VERSIONS = [[1, 1], [1, 5], [2, 8], [3, 10]];
    for (const type of ['Faune', 'Marin', 'Flore']) for (const rarity of ['common', 'rare', 'epic', 'legendary']) {
      const d = list.find(x => x.type === type && x.rarity === rarity);
      if (!d) continue;
      for (const [stars, level] of VERSIONS) { const sp = GameEngine.createSpecimen(d.id, false, stars); sp.xp = GameEngine.levelXpTotal(level); }
    }
  },

  _bankLab(s) { this._player(s); s.shards = 3000; s.totalShardsEarned = Math.max(s.totalShardsEarned, 3000); s.unlocked.market = true; },

  // Chasse au trésor : trésors déjà trouvés (récompenses non rejouées : le preset fixe l'état)
  _treasureFound(s, ids) { s.treasure.found = ids.slice(); s.treasure.prev = null; },
  // Cache le trésor dont l'indice est débloqué ; les pages du Journal déjà débloquées sont marquées lues, seule la page d'indice reste « Nouveau »
  _treasure(s) {
    for (const f of STORY.fragments) if (f.test(s) && !/^treasure_clue$/.test(f.id)) { s.story.known[f.id] = true; s.story.read[f.id] = true; }
    s.story.known.prologue = true; s.story.read.prologue = true;
    GameEngine.treasureSync();
    delete s.story.read.treasure_clue;
  },

  // Une créature de chaque espèce du Lagon (ManaDex complet de la zone) + 2 copies des 3 plus productives (équipes)
  _lagoonTeam(s) {
    const list = GameEngine.biomeSpecies('lagoon').filter(d => !d.companionOnly && !d.ritualOnly && !d.fusionOnly);
    list.forEach(d => GameEngine.createSpecimen(d.id, false));
    list.slice().sort((a, b) => (b.prod || 0) - (a.prod || 0)).slice(0, 3).forEach(d => { GameEngine.createSpecimen(d.id, false); GameEngine.createSpecimen(d.id, false); });
  },

  // Équipe de choc pour voir les fins de boss : 2 légendaires ★★★ niv. 10 par type (Faune, Marin, Flore), de n'importe quel biome
  _legends(s) {
    s.expedition.mats = { coral: 30, sap: 30, plume: 30 };   // matériaux pour essayer la Forge
    s.shards = Math.max(s.shards, 100000); s.totalShardsEarned = Math.max(s.totalShardsEarned, 100000);   // de quoi acheter les objets (prix × zone) pendant les essais
    const list = Object.values(SPECIES).filter(d => d.rarity === 'legendary' && !d.companionOnly && !d.ritualOnly && !d.fusionOnly);
    for (const type of ['Faune', 'Marin', 'Flore']) list.filter(d => d.type === type).slice(0, 2).forEach(d => {
      const sp = GameEngine.createSpecimen(d.id, false, 3); sp.xp = GameEngine.levelXpTotal(10);
    });
  },

  // Remplit les conditions d'un boss (réussite récente, bonnes réponses, compétences, espèces)
  _meet(s, id) {
    const recent = (hard) => Array.from({ length: CONFIG.LAGOON_BOSS.window }, (_, i) => ({ ok: true, d: i < hard ? 'hard' : 'medium' }));
    if (id === 'lagoon') {
      const M = CONFIG.LAGOON_BOSS;
      s.stats.exercisesWon = Math.max(s.stats.exercisesWon, M.minWins + 10); s.stats.exercisesTotal = s.stats.exercisesWon + 20;
      s.recentAnswers = recent(M.minHard + 2);
      return;
    }
    const R = CONFIG.BOSS_REQ[id];
    GameEngine.biomeSpecies(id).filter(d => !d.companionOnly && !d.ritualOnly && !d.fusionOnly).slice(0, R.species + 1).forEach(d => GameEngine.createSpecimen(d.id, false));
    s.stats.exercisesWon += R.wins + 5; s.stats.exercisesTotal = s.stats.exercisesWon + 20;
    for (const [cat, need] of Object.entries(R.cat)) { const c = s.catStats[cat] || (s.catStats[cat] = { ok: 0, total: 0 }); c.ok += need + 5; c.total += need + 6; }
    s.recentAnswers = recent(0);
  },
  _meetLagoon(s) { this._meet(s, 'lagoon'); },
  _meetForest(s) { this._meet(s, 'forest'); },
  _meetPlain(s) { this._meet(s, 'plain'); },

  _lagoonDone(s) { s.bosses.lagoon = true; },
  _forestDone(s) { s.bosses.forest = true; },
  _plainDone(s) { s.bosses.plain = true; },
  // Un biome « atteint » : Traversée faite, source d'œufs, compteurs repartis de zéro
  _open(s, id) { s.travel.done[id] = true; s.biome = id; s.biomeStart[id] = Storage.snapshot(s); },
  _forestOpen(s) { this._open(s, 'forest'); },
  _plainOpen(s) { this._open(s, 'plain'); },
  _guardianDone(s) { s.guardianDefeated = true; },
  _volcanoOpen(s) { s.travel.done.volcano = true; },

  // Compagnon Véri (lignée proportionnalité) : `companion` leçons maîtrisées, `evolve` = stade 2, `stage3` = stade 3 (plan de bataille réussi)
  _companion(s, o) {
    const E = CONFIG.COMPANION, G = GameEngine;
    G.chooseCompanion('veri_braise'); s.stats.exercisesWon += E.QUEST.WARM; G.companionQuestHatch({ rare: E.QUEST.RARE_MIN });
    const sp = G.finishCompanionQuest(E.QUEST.TRIAL_PASS).specimen, m = E.EXTRA.CAT[G.companionLineOf(sp.speciesId)];
    Object.keys(METHODS[m].lessons).slice(0, o.companion).forEach(k => { s.methods[m].kinds[k] = { ok: E.EVO.LESSON_OK, total: E.EVO.LESSON_OK }; });
    if (o.evolve) G.evolveCompanion(true);
    if (o.stage3) { s.bosses[E.EVO.S3_BOSS] = true; sp.bossPlans = { [E.EVO.S3_BOSS]: true }; G.evolveCompanion(false); }
  }
};
