/* ==========================================================================
   [3. STATE & STORAGE]
   État complet du joueur, sauvegarde localStorage, migration et hors-ligne
   ========================================================================== */
function createDefaultState() {
  return {
    version: CONFIG.SAVE_VERSION,
    shards: 60,
    reservoir: 0,   // Éclats produits en attente de récolte (voir CONFIG.RESERVOIR_CAP_SEC)
    totalShardsEarned: 60,
    mana: { raw: 2, pure: 0, prismatic: 0 },
    streak: 0,
    bestStreak: 0,
    pity: 0,
    labBoostLevel: 0,
    soundEnabled: true,
    guardianDefeated: false, // = boss FINAL (Gardien Alpha, Volcan) depuis l'arrivée des biomes
    guardianUnlockedByShards: false,
    ritualDone: false,       // Rituel du Gardien accompli (la pieuvre jouable est obtenue, une seule fois)

    // Progression par paliers (voir CONFIG.PROGRESSION) & mode enseignant
    unlocked: { enclosures: false, producer: false, manadex: false, fusion: false, guardian: false, arena: false, market: false },
    teacherMode: false,
    seenTips: {},
    guide: { done: {}, off: false, soft: false, ahead: 0, shown: {} }, // guide de Tiki : étapes terminées, désactivé ?, mode discret (contour sans assombrir), étapes devancées par le joueur, étapes déjà montrées
    meteor: { trials: {}, done: false }, // analyse de la météorite : épreuves réussies, message décodé

    // Biomes : source des œufs, boss vaincus (= germes), instantané des compteurs à l'ouverture, fins
    biome: 'lagoon',
    bosses: { lagoon: false, forest: false, plain: false },
    biomeStart: {},  // { forest: { wins, cat: {proba: n…} } } : bonnes réponses au moment de l'ouverture
    treasure: { found: [], cur: null, wrong: 0, last: null, prev: null, egg: false }, // chasse au trésor : trésors trouvés, trésor actif { id, x, y, v, lm, dx, dy }, erreurs d'affilée
    travel: { done: {} }, // Traversée de la carte : lieux atteints { forest, plain, volcano }
    ending: { planted: false, choice: null, secret: false },
    story: { introSeen: false, hero: null, name: '', known: {}, read: {} }, // histoire : intro vue, ancien héros (anciennes parties), pseudo du joueur, pages du Journal
    arena: { fights: 0, wins: 0, prep: { lagoon: 0, forest: 0, plain: 0 }, bossLosses: { lagoon: 0, forest: 0, plain: 0 }, cleared: { lagoon: {}, forest: {}, plain: {} } }, // Arène : combats, victoires, points de préparation des boss
    companion: { uid: null, nick: '', changed: false, quest: null, owned: [] }, // compagnon actif, (nick : ancien champ, le surnom est sur le spécimen), déjà changé ?, quête de l'œuf { egg, base, fed }, autres compagnons (uids)
    fish: { day: -1, done: false, score: 0 },   // Pêche du jour du Lagon
    farm: { day: -1, done: false, score: 0 },   // Champ du jour de la Plaine
    camp: { day: -1, done: false, score: 0 },   // Plan du camp de la Forêt : dernière journée jouée
    bank: { principal: 0, interest: 0, day: 0, seen: 0, up: 0, log: [] }, // Banque : dépôt, intérêts cumulés, dernier jour compté / vu, relevé
    backup: { at: 0, bosses: 0, nag: 0 },   // dernière sauvegarde exportée (date, boss vaincus à ce moment-là, dernier jour de rappel)
    training: { day: -1, used: 0 }, // entraînement des créatures : jour (bankDayNum) et nombre de bonnes réponses du jour
    market: { reservoir: 0, potions: 0, targetEgg: null, saleSeen: '', conv: { day: -1, raw: 0, pure: 0 }, offer: { day: -1, pick: '', bought: false }, chest: { day: -1, pick: '', opened: false, win: false, gain: 0 }, inv: {}, equip: {}, cosm: { own: {}, pet: {}, enc: {} } },
    expedition: { run: null, mats: { coral: 0, sap: 0, plume: 0 }, xpDay: { day: -1, xp: 0 }, done: 0 }, // Expéditions : sortie en cours, matériaux, XP du jour, nombre de retours // Marché : niveau du réservoir, potions, œuf ciblé, dernier jour de soldes vu, achats de Mana du jour
    achievements: {},
    catStats: {},   // bilan par catégorie : { calcul: { ok, total }, pourcentage: {...}, proba: {...} }
    settings: { bigFont: false, contrast: false, calm: false },
    grade: 4,       // niveau de classe des exercices (1=6e … 4=3e / tous), réglé par l'enseignant

    // Enclos : 1 débloqué au départ contenant déjà le 1er Tupa Corail
    enclosures: [
      { id: 0, name: 'Bassin du Lagon #1', unlocked: true, unstable: false, slots: ['sp_init_1', null, null] },
      { id: 1, name: 'Bassin Corallien #2', unlocked: false, unstable: false, slots: [null, null, null] },
      { id: 2, name: 'Serre Bioluminescente #3', unlocked: false, unstable: false, slots: [null, null, null] },
      { id: 3, name: 'Sanctuaire Profond #4', unlocked: false, unstable: false, slots: [null, null, null] }
    ],

    // Incubateurs : 1 débloqué au départ
    incubators: [
      { id: 0, unlocked: true, egg: null },
      { id: 1, unlocked: false, egg: null },
      { id: 2, unlocked: false, egg: null }
    ],

    // Tous les spécimens possédés (id unique -> instance)
    specimens: {
      sp_init_1: { uid: 'sp_init_1', speciesId: 'tupa_corail', chromatic: false, enclosureId: 0 }
    },
    nextSpecimenUid: 2,

    // Sélection actuelle de Mana dans l'interface d'incubation
    manaSelection: { raw: 1, pure: 0, prismatic: 0 },

    // ManaDex : { speciesId: { discovered: true, chromatic: false, count: 1 } }
    manadex: {
      tupa_corail: { discovered: true, chromatic: false, count: 1 }
    },

    // Historique des questions vues pour la répétition espacée
    questionHistory: [],
    methods: MethodKit.blankState(), // Carnet de méthodes : étoiles (leçon / atelier / maîtrise), offres de Tiki, récompenses réclamées
    recentQ: [],       // clés des dernières questions posées (anti-répétition, voir ExerciseGenerators._remember)
    recentAnswers: [], // 20 dernières réponses { ok, d } pour la maîtrise du Gardien
    stats: { exercisesWon: 0, exercisesTotal: 0, eggsHatched: 0, fusionsWon: 0, collects: 0,
      hatchLog: { n: 0, seen: { common: 0, rare: 0, epic: 0, legendary: 0 }, exp: { common: 0, rare: 0, epic: 0, legendary: 0 } } }, // carnet d'éclosions : observé vs somme des chances réelles des œufs éclos

    instabilityTimer: CONFIG.INSTABILITY_INTERVAL_SEC,
    lastSavedAt: Date.now()
  };
}

let state = createDefaultState();

const Storage = {
  offlineReport: null,

  // Emplacements de sauvegarde : 'main' (la vraie partie) ou 'test' (Atelier de test, jamais mélangé à la vraie partie)
  slot() { try { return localStorage.getItem(CONFIG.SAVE_KEY + '_slot') === 'test' ? 'test' : 'main'; } catch (e) { return 'main'; } },
  setSlot(slot) { try { if (slot === 'test') localStorage.setItem(CONFIG.SAVE_KEY + '_slot', 'test'); else localStorage.removeItem(CONFIG.SAVE_KEY + '_slot'); } catch (e) { /* stockage indisponible */ } },
  key() { return CONFIG.SAVE_KEY + (this.slot() === 'test' ? '_test' : ''); },

  locked: false,   // vrai pendant le changement d'emplacement : l'état en mémoire ne doit JAMAIS être écrit dans l'autre emplacement

  save() {
    if (this.locked) return;
    try {
      state.lastSavedAt = Date.now();
      localStorage.setItem(this.key(), JSON.stringify(state));
    } catch (err) {
      console.warn('Sauvegarde locale indisponible :', err);
    }
  },

  load() {
    try {
      const raw = localStorage.getItem(this.key());
      if (!raw) {
        state = createDefaultState();
        return;
      }
      const parsed = JSON.parse(raw);
      state = this.migrate(parsed);
      const now = Date.now();
      const elapsedSec = Math.max(0, Math.floor((now - (state.lastSavedAt || now)) / 1000));
      if (elapsedSec >= 10) {
        this.offlineReport = this.applyOfflineProgress(elapsedSec);
      }
    } catch (err) {
      console.warn('Erreur de chargement, nouvelle partie créée :', err);
      state = createDefaultState();
    }
  },

  // Carnet de méthodes : valeurs sûres pour chaque fiche (une ancienne sauvegarde n'en a pas)
  _migrateHatchLog(raw) {
    const R = CONFIG.RARITY_ORDER, num = v => (Number.isFinite(v) && v > 0 ? v : 0), r = raw && typeof raw === 'object' ? raw : {};
    const out = { n: 0, seen: {}, exp: {} };
    for (const k of R) { out.seen[k] = Math.floor(num(r.seen && r.seen[k])); out.exp[k] = num(r.exp && r.exp[k]); out.n += out.seen[k]; }
    return out;
  },

  _migrateBackup(raw) {
    const r = raw && typeof raw === 'object' ? raw : {}, n = v => (Number.isFinite(v) && v >= 0 ? Math.floor(v) : 0);
    return { at: n(r.at), bosses: Math.min(n(r.bosses), 9), nag: n(r.nag) };
  },

  // Marché : valeurs par défaut + achats de Mana du jour (jour de jeu, quantités bornées)
  _migrateMarket(raw) {
    const r = raw && typeof raw === 'object' ? raw : {}, def = createDefaultState().market, c = r.conv && typeof r.conv === 'object' ? r.conv : {};
    const q = v => (Number.isInteger(v) && v >= 0 && v <= CONFIG.ECONOMY.CONVERT.MAX_PER_DAY ? v : 0);
    const o = r.offer && typeof r.offer === 'object' ? r.offer : {}, k = r.chest && typeof r.chest === 'object' ? r.chest : {};
    const K = CONFIG.ITEMS.KINDS, okKey = k => { const [kind, lv] = String(k).split(':'); return !!K[kind] && [1, 2, 3, 4].includes(Number(lv)); };
    const inv = {}, equip = {};
    if (r.inv && typeof r.inv === 'object') for (const [k, n] of Object.entries(r.inv)) if (okKey(k) && Number.isInteger(n) && n > 0 && n < 1000) inv[k] = n;
    if (r.equip && typeof r.equip === 'object') for (const [u, k] of Object.entries(r.equip)) if (okKey(k)) equip[u] = k;
    const C = CONFIG.COSMETICS, cr = r.cosm && typeof r.cosm === 'object' ? r.cosm : {}, cosm = { own: {}, pet: {}, enc: {} };
    for (const id of [...Object.keys(C.PETS), ...Object.keys(C.DECOR)]) if (cr.own && cr.own[id] === true) cosm.own[id] = true;
    if (cr.pet && typeof cr.pet === 'object') for (const [u, id] of Object.entries(cr.pet)) if (C.PETS[id] && cosm.own[id]) cosm.pet[u] = id;
    if (cr.enc && typeof cr.enc === 'object') for (const [e, id] of Object.entries(cr.enc)) if (C.DECOR[id] && cosm.own[id] && Number.isInteger(Number(e))) cosm.enc[e] = id;
    return { ...def, ...r, inv, equip, cosm, conv: { day: Number.isInteger(c.day) ? c.day : -1, raw: q(c.raw), pure: q(c.pure) },
      offer: { day: Number.isInteger(o.day) ? o.day : -1, pick: ['A', 'B', 'C'].includes(o.pick) ? o.pick : '', bought: o.bought === true },
      chest: { day: Number.isInteger(k.day) ? k.day : -1, pick: ['A', 'B', 'C'].includes(k.pick) ? k.pick : '', opened: k.opened === true, win: k.win === true, gain: Number.isInteger(k.gain) && k.gain >= 0 ? k.gain : 0 } };
  },

  _migrateExpedition(raw) {
    const r = raw && typeof raw === 'object' ? raw : {}, E = CONFIG.EXPEDITION, def = createDefaultState().expedition;
    const n = v => (Number.isInteger(v) && v >= 0 && v < 100000 ? v : 0), m = r.mats && typeof r.mats === 'object' ? r.mats : {}, x = r.xpDay && typeof r.xpDay === 'object' ? r.xpDay : {};
    let run = null; const u = r.run;
    if (u && typeof u === 'object' && Array.isArray(u.uids) && u.uids.length === 3 && u.uids.every(s => typeof s === 'string') && E.REQ[u.zone] && E.DURS[u.dur]
      && Number.isFinite(u.start) && Number.isFinite(u.end) && u.end >= u.start && [0, 1, 2].includes(u.tier)) run = { uids: u.uids.slice(), zone: u.zone, dur: u.dur, start: u.start, end: u.end, power: Math.max(0, Math.round(u.power) || 0), tier: u.tier };
    return { ...def, run, mats: { coral: n(m.coral), sap: n(m.sap), plume: n(m.plume) }, xpDay: { day: Number.isInteger(x.day) ? x.day : -1, xp: n(x.xp) }, done: n(r.done) };
  },

  _migrateBank(raw) {
    const r = raw && typeof raw === 'object' ? raw : {}, n = v => (Number.isInteger(v) && v >= 0 ? v : 0);
    const log = (Array.isArray(r.log) ? r.log : []).filter(e => e && Number.isInteger(e.d) && Number.isInteger(e.gain) && Number.isInteger(e.bal)).slice(-CONFIG.BANK.HISTORY).map(e => ({ d: e.d, gain: e.gain, bal: e.bal }));
    const U = CONFIG.BANK.UPGRADES, up = Math.min(n(r.up), U.length), cap = CONFIG.BANK.CAPS[CONFIG.BANK.CAPS.length - 1] + U.reduce((a, u) => a + u.add, 0), principal = Math.min(n(r.principal), cap);
    return { principal, interest: Math.min(n(r.interest), cap - principal), day: n(r.day), seen: n(r.seen), up, log };
  },

  // Jeu du jour (camp, ferme) : dernière journée jouée, terminée ?, score
  _migrateDayGame(raw, max) {
    const r = raw && typeof raw === 'object' ? raw : {};
    return { day: Number.isInteger(r.day) ? r.day : -1, done: r.done === true, score: Number.isInteger(r.score) && r.score >= 0 && r.score <= max ? r.score : 0 };
  },
  _migrateCamp(raw) { return Storage._migrateDayGame(raw, CONFIG.CAMP.Q); },

  _migrateTreasure(raw) {
    const r = raw && typeof raw === 'object' ? raw : {}, int = (v, a, b) => Number.isInteger(v) && v >= a && v < b, cell = c => c && int(c.x, 0, TREASURE.W) && int(c.y, 0, TREASURE.H) ? { x: c.x, y: c.y } : null;
    const ids = TREASURE.LIST.map(t => t.id), out = { found: ids.filter((id, i) => (Array.isArray(r.found) ? r.found : []).includes(id) && ids.slice(0, i).every(p => (r.found || []).includes(p))), cur: null, wrong: 0, last: cell(r.last), prev: cell(r.prev), egg: r.egg === true };
    const c = r.cur, def = c && TREASURE.LIST[out.found.length];
    if (def && c.id === def.id && cell(c)) {
      out.cur = { id: def.id, x: c.x, y: c.y, v: int(c.v, 0, 3) ? c.v : 0 };
      if (def.kind === 'rel' || def.kind === 'dist') { if (TREASURE.LANDMARKS[c.lm] && Number.isInteger(c.dx) && Number.isInteger(c.dy) && (def.kind === 'rel' || int(c.km, 1, 1000))) Object.assign(out.cur, { lm: c.lm, dx: c.dx, dy: c.dy }, def.kind === 'dist' ? { km: c.km } : {}); else out.cur = null; }
      out.wrong = int(r.wrong, 0, CONFIG.TREASURE.MAX_WRONG) ? r.wrong : 0;
    }
    return out;
  },

  _migrateMethods(raw) {
    const m = raw && typeof raw === 'object' ? raw : {};
    const out = MethodKit.blankState(), num = v => (Number.isFinite(v) && v > 0 ? v : 0);
    out.claimed = (Array.isArray(m.claimed) ? m.claimed : []).filter(i => Number.isInteger(i) && i >= 0);
    out.gap = num(m.gap);
    for (const id of Object.keys(METHODS)) {
      const o = m[id] && typeof m[id] === 'object' ? m[id] : {};
      out[id] = { lesson: !!o.lesson, workshop: !!o.workshop, gold: !!o.gold, recent: (Array.isArray(o.recent) ? o.recent : []).filter(v => v === 0 || v === 1).slice(-CONFIG.METHODS.GOLD_WINDOW),
        wrong: num(o.wrong), offers: num(o.offers), passes: num(o.passes), snooze: num(o.snooze), best: num(o.best),
        accepted: num(o.accepted), declined: num(o.declined), lessons: num(o.lessons), exp: !!o.exp, kinds: {} };
      const ks = o.kinds && typeof o.kinds === 'object' ? o.kinds : {};   // réussites par type de schéma (bilan enseignant)
      for (const k of Object.keys(ks).slice(0, 20)) if (ks[k] && typeof ks[k] === 'object') out[id].kinds[k] = { ok: num(ks[k].ok), total: Math.max(num(ks[k].total), num(ks[k].ok)) };
    }
    return out;
  },

  migrate(saved) {
    const def = createDefaultState();
    if (!saved || typeof saved !== 'object') return def;
    // Fusion sécurisée des clés manquantes en cas d'évolution de version
    const merged = {
      ...def,
      ...saved,
      mana: { ...def.mana, ...(saved.mana || {}) },
      manaSelection: { ...def.manaSelection, ...(saved.manaSelection || {}) },
      stats: { ...def.stats, ...(saved.stats || {}), hatchLog: Storage._migrateHatchLog(saved.stats && saved.stats.hatchLog) },
      unlocked: { ...def.unlocked, ...(saved.unlocked || {}) },
      reservoir: Number.isFinite(saved.reservoir) ? Math.max(0, saved.reservoir) : 0,
      seenTips: { ...(saved.seenTips || {}) },
      guide: saved.guide ? { done: { ...(saved.guide.done || {}) }, off: !!saved.guide.off, soft: !!saved.guide.soft, ahead: Number.isInteger(saved.guide.ahead) && saved.guide.ahead > 0 ? saved.guide.ahead : 0, shown: { ...(saved.guide.shown || {}) } }
        : { done: {}, off: ((saved.stats && saved.stats.eggsHatched) || 0) > 0, soft: false, ahead: 0, shown: {} },
      // Anciennes parties : l'intro n'est pas imposée à qui a déjà joué (elle reste dans le Journal)
      story: saved.story
        ? { ...def.story, ...saved.story, known: { ...(saved.story.known || {}) }, read: { ...(saved.story.read || {}) } }
        : { ...def.story, introSeen: ((saved.stats && saved.stats.eggsHatched) || 0) > 0 },
      meteor: { trials: { ...((saved.meteor && saved.meteor.trials) || {}) }, done: !!(saved.meteor && saved.meteor.done) },
      arena: { ...def.arena, ...(saved.arena || {}), prep: { ...def.arena.prep, ...((saved.arena && saved.arena.prep) || {}) }, bossLosses: { ...def.arena.bossLosses, ...((saved.arena && saved.arena.bossLosses) || {}) }, cleared: { lagoon: { ...((saved.arena && saved.arena.cleared && saved.arena.cleared.lagoon) || {}) }, forest: { ...((saved.arena && saved.arena.cleared && saved.arena.cleared.forest) || {}) }, plain: { ...((saved.arena && saved.arena.cleared && saved.arena.cleared.plain) || {}) } } },
      backup: Storage._migrateBackup(saved.backup),
      training: { day: Number.isFinite(saved.training && saved.training.day) ? saved.training.day : -1, used: Math.max(0, (saved.training && saved.training.used) | 0) },
      market: Storage._migrateMarket(saved.market),
      bank: Storage._migrateBank(saved.bank),
      expedition: Storage._migrateExpedition(saved.expedition),
      camp: Storage._migrateCamp(saved.camp),
      farm: Storage._migrateDayGame(saved.farm, CONFIG.FARM.Q),
      fish: Storage._migrateDayGame(saved.fish, CONFIG.FISH.Q),
      treasure: Storage._migrateTreasure(saved.treasure),
      companion: { ...def.companion, ...(saved.companion || {}) },
      achievements: { ...(saved.achievements || {}) },
      catStats: { ...(saved.catStats || {}) },
      settings: { ...def.settings, ...(saved.settings || {}) },
      version: CONFIG.SAVE_VERSION
    };
    // Biomes : valeurs sûres par défaut ; anciennes parties = le Gardien d'alors devient le boss du Lagon
    merged.bosses = { ...def.bosses, ...(saved.bosses || {}) };
    merged.ending = { ...def.ending, ...(saved.ending || {}) };
    merged.biomeStart = { ...(saved.biomeStart || {}) };
    // Traversée : les parties déjà avancées n'ont pas à refaire les lieux déjà ouverts
    merged.travel = { done: { ...(saved.travel && saved.travel.done) } };
    if (!saved.travel) merged.travel.done = { forest: !!merged.bosses.lagoon, plain: !!merged.bosses.forest, volcano: !!(merged.bosses.lagoon && merged.bosses.forest && merged.bosses.plain) };
    if (!['lagoon', 'forest', 'plain'].includes(merged.biome)) merged.biome = 'lagoon';
    if (!saved.bosses) {
      merged.bosses.lagoon = !!saved.guardianDefeated;
      merged.guardianDefeated = false;
      merged.meteor.done = false;
      if (merged.bosses.lagoon) merged.biomeStart.forest = Storage.snapshot(merged);
    }
    // Parties créées avant la progression par paliers : tout reste débloqué
    if (!saved.unlocked) {
      for (const k of Object.keys(merged.unlocked)) merged.unlocked[k] = true;
    }
    if (!Array.isArray(merged.enclosures) || merged.enclosures.length < 4) merged.enclosures = def.enclosures;
    if (!Array.isArray(merged.incubators) || merged.incubators.length < 3) merged.incubators = def.incubators;
    if (!merged.specimens || typeof merged.specimens !== 'object') merged.specimens = def.specimens;
    if (!merged.manadex || typeof merged.manadex !== 'object') merged.manadex = def.manadex;
    // Hybrides renommés au build 54 (nouvelles recettes de fusion croisée) : on convertit les anciens exemplaires et le ManaDex
    for (const [oldId, newId] of Object.entries({ upe_comete: 'upe_frondaison', mape_volt: 'tiare_lanterne', mape_rubis: 'maito_zephyr' })) {
      for (const sp of Object.values(merged.specimens)) if (sp && sp.speciesId === oldId) sp.speciesId = newId;
      const d = merged.manadex[oldId];
      if (d) { const n = merged.manadex[newId]; merged.manadex[newId] = n ? { discovered: true, chromatic: !!(n.chromatic || d.chromatic), count: (n.count || 0) + (d.count || 0) } : d; delete merged.manadex[oldId]; }
    }
    if (merged.companion.uid && !merged.specimens[merged.companion.uid]) merged.companion.uid = null; // compagnon disparu : aucun
    merged.companion.owned = (Array.isArray(merged.companion.owned) ? merged.companion.owned : []).filter(u => merged.specimens[u] && u !== merged.companion.uid);
    if (merged.companion.nick && merged.companion.uid) { merged.specimens[merged.companion.uid].nick = merged.specimens[merged.companion.uid].nick || merged.companion.nick; } // le surnom est désormais sur le spécimen
    merged.companion.nick = '';
    const cq = merged.companion.quest;
    merged.companion.quest = cq && CONFIG.COMPANION.EGGS.includes(cq.egg) ? { egg: cq.egg, base: Number(cq.base) || 0, fed: !!cq.fed } : null;
    merged.story.name = typeof merged.story.name === 'string' ? merged.story.name.replace(/[^\p{L}\p{M}\p{N} '’-]/gu, '').trim().slice(0, CONFIG.PLAYER_NAME.MAX) : '';   // pseudo : texte propre et court
    if (!Array.isArray(merged.questionHistory)) merged.questionHistory = [];
    if (!Array.isArray(merged.recentAnswers)) merged.recentAnswers = [];
    merged.methods = Storage._migrateMethods(merged.methods);
    merged.recentQ = (Array.isArray(merged.recentQ) ? merged.recentQ : []).filter(k => typeof k === 'string').slice(-CONFIG.RECENT_MEMORY);
    return merged;
  },

  // Compteurs de bonnes réponses à l'instant T (pour les objectifs « depuis l'ouverture du biome »)
  snapshot(st) {
    const cat = {};
    for (const [k, v] of Object.entries(st.catStats || {})) cat[k] = v.ok;
    return { wins: st.stats.exercisesWon, cat };
  },

  applyOfflineProgress(elapsedSec) {
    // Plafond à 8 heures hors-ligne pour équilibrer le jeu pédagogique
    const cappedSec = Math.min(elapsedSec, 8 * 3600);
    // Avancer les œufs en cours
    let eggsReady = 0;
    for (const inc of state.incubators) {
      if (inc.egg && inc.egg.remainingSec > 0) {
        inc.egg.remainingSec = Math.max(0, inc.egg.remainingSec - cappedSec);
        if (inc.egg.remainingSec === 0) eggsReady++;
      }
    }
    // Calculer une estimation propre de production hors-ligne (sans dépendre d'Engine)
    const boostMult = 1 + state.labBoostLevel * 0.20;
    let rate = 0;
    for (const enc of state.enclosures) {
      if (!enc.unlocked) continue;
      let encBase = 0;
      for (const uid of enc.slots) {
        if (!uid) continue;
        const sp = state.specimens[uid];
        const def = sp && SPECIES[sp.speciesId];
        if (def) encBase += Utils.specimenRate(def, sp.chromatic, sp.stars) * GameEngine.itemMult(sp.uid, 'prod');
      }
      if (enc.unstable) encBase *= CONFIG.INSTABILITY_PENALTY;
      rate += encBase * boostMult;
    }
    // La production hors-ligne remplit le réservoir (plafonné) : il faudra le récolter avec un flash-quiz
    const cap = rate * CONFIG.RESERVOIR_CAP_SEC * (1 + (state.market.reservoir || 0) * CONFIG.MARKET.RESERVOIR_BONUS);
    const before = state.reservoir;
    state.reservoir = Math.min(cap, state.reservoir + rate * cappedSec);
    const gained = Math.max(0, Math.floor(state.reservoir - before));
    if (gained <= 0 && eggsReady === 0) return null;
    return { elapsedSec: cappedSec, gained, eggsReady, full: state.reservoir >= cap };
  },

  reset() {
    try { localStorage.removeItem(this.key()); } catch (e) {}
    state = createDefaultState();
    this.save();
  }
};
