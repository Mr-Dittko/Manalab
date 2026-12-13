/* ==========================================================================
   [5. ENGINE - CODE DE REPRISE]
   Code COURT (32 à 40 caractères : il grandit avec les espèces, ex. K7QM-4TZ9-WH2P-8XNB-…) à noter sur papier : il garde la PROGRESSION, pas tous les objets.
   Il stocke : niveau de classe, biome, boss, Traversées, déblocages, enclos/incubateurs, boosts, Marché/Coffre, trésors trouvés,
   compagnon, compteurs (œufs, exercices, Arène), étoiles des méthodes et les espèces découvertes (une case à cocher chacune).
   Au chargement, une partie ÉQUIVALENTE est reconstruite : un exemplaire de chaque espèce découverte (placé dans les enclos, les plus
   productives d'abord), un petit lot d'Éclats et de Mana, guide de Tiki terminé. PERDU : doublons, œufs en cours, Éclats exacts,
   Chromatiques, surnoms, pseudo, bilan par compétence, leçons du compagnon, banque.
   Format (bits) : version 4 · clé de contrôle 15 · champs fixes (voir _fields) · cases des espèces (longueur libre, DEX_IDS).
   ÉVOLUTION : DEX_IDS ne fait que GROSSIR (ajouter les nouvelles espèces À LA FIN, un test le vérifie) ; tout changement d'un champ
   fixe = nouvelle version (VERSION) en gardant le décodage de l'ancienne. Alphabet « Crockford » (sans I, L, O, U : pas d'erreur de lecture ;
   O→0, I/L→1 acceptés à la saisie). ZÉRO accès au DOM.
   ========================================================================== */
const Recovery = {
  VERSION: 1,
  ALPHA: '0123456789ABCDEFGHJKMNPQRSTVWXYZ',
  // Ordre FIGÉ (ne jamais réordonner ni supprimer ; ajouter à la fin)
  DEX_IDS: ['tupa_corail', 'tiare_luciole', 'moo_sables', 'tupa_lave', 'tiare_volt', 'maito_neon', 'honu_cristal', 'puhi_plasma', 'fai_eclipse', 'tupa_diamant', 'moo_celeste', 'tupa_solaire', 'vini_saphir', 'fei_braise', 'mape_racine', 'upe_mousse', 'omamao_ombre', 'apetahi_aurore', 'puaa_herbe', 'aito_vent', 'auti_rubis', 'tavake_comete', 'otaha_tempete', 'moa_ariki', 'tavake_magma', 'upe_frondaison', 'tiare_lanterne', 'maito_zephyr', 'remu_limace', 'oura_fluorescent', 'gingembre_guerisseur', 'opuhi_sucre', 'papayer_nacre', 'uru_colossal', 'puhi_millenaire', 'vi_lunaire', 'momoa_cube', 'puhi_rocailleux', 'fara_astral'],
  COMPANIONS: ['veri_braise', 'mao_lagon', 'haari_mutant', 'veri_brasier', 'veri_magma', 'mao_recif', 'mao_ariki', 'haari_pousse', 'haari_ora'],   // 4 + index = compagnon réveillé ; 1..3 = œuf choisi, pas encore réveillé
  BIOMES: ['lagoon', 'forest', 'plain'], BOSSES: ['lagoon', 'forest', 'plain'], TRAVEL: ['forest', 'plain', 'volcano'], METHODS: ['pct', 'proba', 'propor', 'stats', 'interet'],
  UNLOCKS: ['enclosures', 'producer', 'manadex', 'fusion', 'guardian', 'arena', 'market'], ENDINGS: [null, 'keep', 'return'], DIFFS: ['easy', 'medium', 'hard'],

  // Champs fixes, dans l'ordre : [nom, nombre de bits]
  _fields: [['grade', 2], ['biome', 2], ['bosses', 3], ['travel', 3], ['guardian', 1], ['ritual', 1], ['meteor', 1], ['planted', 1], ['secret', 1], ['choice', 2], ['unlocked', 7], ['encl', 2], ['inc', 2],
    ['lab', 3], ['mkres', 2], ['bankup', 2], ['treasure', 3], ['egg', 1], ['comp', 5], ['hatched', 10], ['wins', 13], ['awins', 10], ['cleared', 9], ['meth0', 3], ['meth1', 3], ['meth2', 3], ['meth3', 3], ['meth4', 3], ['meth5', 3], ['meth6', 3], ['meth7', 3]],

  _crc(bits) {   // clé de contrôle sur 15 bits (CRC-15)
    let h = 0x2A5B;
    for (const b of bits) { const top = (h >> 14) & 1; h = ((h << 1) | 0) & 0x7FFF; if (top ^ b) h ^= 0x4599; }
    return h;
  },
  _put(bits, v, n) { for (let i = n - 1; i >= 0; i--) bits.push((v >> i) & 1); },
  _get(bits, pos, n) { let v = 0; for (let i = 0; i < n; i++) v = (v << 1) | (bits[pos.i++] || 0); return v; },
  _cap(v, n) { return Math.max(0, Math.min((1 << n) - 1, Math.floor(Number.isFinite(v) ? v : 0))); },

  // Données de progression d'une partie
  extract(st) {
    const idx = (list, v) => Math.max(0, list.indexOf(v)), flags = (list, o) => list.reduce((a, k, i) => a | ((o && o[k] ? 1 : 0) << i), 0);
    const comp = st.companion && st.companion.uid && st.specimens[st.companion.uid] ? this.COMPANIONS.indexOf(st.specimens[st.companion.uid].speciesId) : -1;
    const q = st.companion && st.companion.quest ? this.COMPANIONS.indexOf(st.companion.quest.egg) : -1;
    const cl = st.arena && st.arena.cleared || {}, d = { grade: Math.max(0, Math.min(3, (st.grade || 4) - 1)), biome: idx(this.BIOMES, st.biome), bosses: flags(this.BOSSES, st.bosses), travel: flags(this.TRAVEL, st.travel && st.travel.done),
      guardian: st.guardianDefeated ? 1 : 0, ritual: st.ritualDone ? 1 : 0, meteor: st.meteor && st.meteor.done ? 1 : 0, planted: st.ending && st.ending.planted ? 1 : 0, secret: st.ending && st.ending.secret ? 1 : 0,
      choice: idx(this.ENDINGS, st.ending && st.ending.choice), unlocked: flags(this.UNLOCKS, st.unlocked),
      encl: st.enclosures.slice(1).filter(e => e.unlocked).length, inc: st.incubators.slice(1).filter(e => e.unlocked).length,
      lab: st.labBoostLevel || 0, mkres: st.market.reservoir || 0, bankup: st.bank.up || 0, treasure: (st.treasure.found || []).length, egg: st.treasure.egg ? 1 : 0,
      comp: comp >= 0 ? 4 + comp : q >= 0 && q < 3 ? 1 + q : 0, hatched: st.stats.eggsHatched, wins: st.stats.exercisesWon, awins: st.arena ? st.arena.wins : 0,
      cleared: this.BIOMES.reduce((a, b, i) => a | (flags(this.DIFFS, cl[b]) << (i * 3)), 0) };
    this.METHODS.forEach((m, i) => { const o = st.methods && st.methods[m]; d['meth' + i] = o ? (o.lesson ? 1 : 0) | (o.workshop ? 2 : 0) | (o.gold ? 4 : 0) : 0; });
    d.dex = this.DEX_IDS.map(id => (st.manadex[id] && st.manadex[id].discovered ? 1 : 0));
    return d;
  },

  // Partie → code « K7QM-4TZ9-… »
  encode(st) {
    const d = this.extract(st), body = [];
    for (const [k, n] of this._fields) this._put(body, this._cap(d[k] || 0, n), n);
    body.push(...d.dex);
    while ((4 + 15 + body.length) % 5) body.push(0);   // complète au caractère (zéros : « espèce non découverte »)
    const bits = []; this._put(bits, this.VERSION, 4); this._put(bits, this._crc(body), 15); bits.push(...body);
    let s = '';
    for (let i = 0; i < bits.length; i += 5) s += this.ALPHA[(bits[i] << 4) | (bits[i + 1] << 3) | (bits[i + 2] << 2) | (bits[i + 3] << 1) | bits[i + 4]];
    return s.match(/.{1,4}/g).join('-');
  },

  // Saisie tolérante : majuscules, tirets/espaces ignorés, O→0, I/L→1, U→V. null si ce n'est pas un code de reprise.
  normalize(text) {
    const t = String(text || '').toUpperCase().replace(/[^0-9A-Z]/g, '').replace(/O/g, '0').replace(/[IL]/g, '1').replace(/U/g, 'V');
    return /^[0-9A-Z]{32,40}$/.test(t) && [...t].every(c => this.ALPHA.includes(c)) ? t : null;
  },

  // Code → données { ok, d } ou { ok: false, msg }
  decode(text) {
    const t = this.normalize(text);
    if (!t) return { ok: false, msg: 'Ce n’est pas un code de reprise (32 à 40 caractères).' };
    const bits = [];
    for (const c of t) this._put(bits, this.ALPHA.indexOf(c), 5);
    const pos = { i: 0 }, ver = this._get(bits, pos, 4), crc = this._get(bits, pos, 15), body = bits.slice(19);
    if (ver < 1 || ver > this.VERSION) return { ok: false, msg: 'Code créé avec une autre version du jeu : mets le jeu à jour.' };
    if (crc !== this._crc(body)) return { ok: false, msg: 'Code incorrect : une lettre est fausse. Vérifie chaque caractère.' };
    const d = {}, p = { i: 0 };
    for (const [k, n] of this._fields) d[k] = this._get(body, p, n);
    d.dex = this.DEX_IDS.map(() => this._get(body, p, 1));
    return { ok: true, d };
  },

  // Données → partie équivalente (état global échangé le temps de la construction, comme TestLab.build)
  build(d) {
    const G = GameEngine, prev = state, s = createDefaultState(), R = CONFIG.SAVE.RESTORE;
    state = s;
    try {
      const has = (list, v) => list.filter((k, i) => (v >> i) & 1);
      s.grade = d.grade + 1; s.biome = this.BIOMES[d.biome] || 'lagoon';
      has(this.BOSSES, d.bosses).forEach(k => { s.bosses[k] = true; });
      has(this.TRAVEL, d.travel).forEach(k => { s.travel.done[k] = true; });
      s.guardianDefeated = !!d.guardian; s.ritualDone = !!d.ritual; s.meteor.done = !!d.meteor;
      s.ending = { planted: !!d.planted, secret: !!d.secret, choice: this.ENDINGS[d.choice] || null };
      this.UNLOCKS.forEach((k, i) => { s.unlocked[k] = !!((d.unlocked >> i) & 1); });
      s.enclosures.forEach((e, i) => { e.unlocked = i === 0 || i <= d.encl; });
      s.incubators.forEach((e, i) => { e.unlocked = i === 0 || i <= d.inc; });
      s.labBoostLevel = Math.min(d.lab, CONFIG.LAB_BOOST_COSTS.length); s.market.reservoir = Math.min(d.mkres, CONFIG.MARKET.PRICES.reservoir.length); s.bank.up = Math.min(d.bankup, CONFIG.BANK.UPGRADES.length);
      s.stats.eggsHatched = d.hatched; s.stats.exercisesWon = d.wins; s.stats.exercisesTotal = Math.round(d.wins * 1.25); s.stats.collects = Math.min(d.hatched, 20);
      s.arena.wins = d.awins; s.arena.fights = d.awins;
      this.BIOMES.forEach((b, i) => { this.DIFFS.forEach((df, j) => { if ((d.cleared >> (i * 3 + j)) & 1) s.arena.cleared[b][df] = true; }); });
      this.METHODS.forEach((m, i) => { const o = s.methods[m], v = d['meth' + i]; if (o) { o.lesson = !!(v & 1); o.workshop = !!(v & 2); o.gold = !!(v & 4); } });
      s.treasure.found = TREASURE.LIST.slice(0, Math.min(d.treasure, TREASURE.LIST.length)).map(t => t.id); s.treasure.egg = !!d.egg;
      // Histoire, guide et astuces : déjà vus (l'élève a déjà joué) ; les pages du Journal se rattrapent au démarrage
      s.story.introSeen = true;
      for (const k of Object.keys(TIPS)) s.seenTips[k] = true;
      GUIDE_STEPS.forEach(g => { s.guide.done[g.id] = true; }); s.guide.off = true;
      // Collection : un exemplaire de chaque espèce découverte (les plus productives d'abord dans les enclos)
      G.removeSpecimenFromEnclosure('sp_init_1');
      const made = [];
      this.DEX_IDS.forEach((id, i) => { if (d.dex[i] && SPECIES[id]) made.push(id === 'tupa_corail' ? s.specimens.sp_init_1 : G.createSpecimen(id, false)); });
      if (!d.dex[0] && s.specimens.sp_init_1) made.push(s.specimens.sp_init_1);
      const ci = d.comp >= 4 ? d.comp - 4 : -1;
      if (ci >= 0 && this.COMPANIONS[ci]) { const c = G.createSpecimen(this.COMPANIONS[ci], false); s.companion.uid = c.uid; made.unshift(c); }
      else if (d.comp >= 1 && d.comp <= 3) G._startQuest(this.COMPANIONS[d.comp - 1]);
      made.sort((a, b) => (SPECIES[b.speciesId].prod || 0) - (SPECIES[a.speciesId].prod || 0));
      for (const sp of made) for (const enc of s.enclosures) if (enc.unlocked && G.assignSpecimenToEnclosure(sp.uid, enc.id)) break;
      // Compteurs « depuis l'ouverture » repartent d'ici ; petit lot de départ
      for (const b of ['forest', 'plain']) if (s.travel.done[b]) s.biomeStart[b] = Storage.snapshot(s);
      s.shards = R.shards; s.totalShardsEarned = R.shards; s.mana = { raw: R.raw, pure: R.pure, prismatic: 0 };
      G.treasureSync();
      for (const a of ACHIEVEMENTS) if (!s.achievements[a.id] && a.test(s)) s.achievements[a.id] = true;   // pas de pluie de notifications
      s.backup = { at: Date.now(), bosses: has(this.BOSSES, d.bosses).length, nag: 0 };
      s.lastSavedAt = Date.now();
    } finally { state = prev; }
    return s;
  },

  // Résumé pour l'aperçu avant remplacement
  summary(d) { return { eggs: d.hatched, species: d.dex.reduce((a, b) => a + b, 0), bosses: this.BOSSES.filter((k, i) => (d.bosses >> i) & 1).length }; }
};
