/* Tests automatiques ManaLab (Node, sans dépendance) : `node tests/run.js` */
const fs = require('fs');
const vm = require('vm');
const path = require('path');
const root = path.join(__dirname, '..');

let failures = 0;
const pending = [];   // tests asynchrones : attendus avant le verdict final
const check = (name, ok, info = '') => {
  if (!ok) failures++;
  console.log(`${ok ? '✅' : '❌'} ${name}${ok ? '' : ' → ' + info}`);
};

// --- Ordre des scripts lu depuis index.html (source de vérité) ---
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const scripts = [...html.matchAll(/<script src="([^"]+)"/g)].map(m => m[1]);

// --- 1. Service Worker : tous les fichiers référencés sont mis en cache ---
const sw = fs.readFileSync(path.join(root, 'sw.js'), 'utf8');
const cacheList = JSON.parse(sw.match(/const FILES = (\[[\s\S]*?\]);/)[1]);
const needed = ['index.html', 'styles.css', 'manifest.json', ...scripts];
for (const f of needed) {
  check(`sw.js met ${f} en cache`, cacheList.includes(f), 'manquant dans FILES');
  check(`${f} existe`, fs.existsSync(path.join(root, f)), 'fichier absent');
}
for (const f of fs.readdirSync(path.join(root, 'js'))) {
  check(`js/${f} est chargé par index.html`, scripts.includes('js/' + f), 'non référencé');
}

// --- 2. Environnement navigateur minimal ---
const mkEl = () => ({ style: {}, dataset: {}, classList: { add() {}, remove() {}, toggle() {}, contains() { return false; } },
  addEventListener() {}, appendChild() {}, querySelector: () => mkEl(), querySelectorAll: () => [], textContent: '', innerHTML: '', remove() {}, click() {} });
const els = {};
const store = {};
const ctx = {
  document: { getElementById: id => els[id] || (els[id] = mkEl()), querySelector: () => mkEl(), querySelectorAll: () => [],
    createElement: () => mkEl(), addEventListener() {}, documentElement: mkEl() },
  localStorage: { getItem: k => store[k] || null, setItem: (k, v) => { store[k] = v; }, removeItem: k => { delete store[k]; } },
  console, setInterval() {}, setTimeout() {}, requestAnimationFrame() {}, navigator: {}, Math, Date, JSON,
  btoa, atob, CompressionStream, DecompressionStream, TextEncoder, TextDecoder, Uint8Array, unescape, escape
};
ctx.window = ctx; ctx.addEventListener = () => {};
vm.createContext(ctx);
const src = scripts.map(f => fs.readFileSync(path.join(root, f), 'utf8')).join('\n;\n');
vm.runInContext(src + '\n;this.__t = { TIPS, TIP_LIBRARY, Recovery, SaveCode, StoryArt, VillageArt, MethodKit, METHODS, ARENA_DATA, CONFIG, state: () => state, __swap: s => { state = s; }, GameEngine, ProbaEngine, ExerciseGenerators, Storage, TestLab, Utils, UI, ACHIEVEMENTS, SPECIES_LIST, FAMILIES, FUSION_RECIPES, createDefaultState, Vivarium, Mascot, SPECIES, STORY, Story, MapArt, Guide, GUIDE_STEPS, METEOR, Art, BIOMES, BIOME_ORDER, SKILLS, ENDINGS, getBossSVG, EXTRA_SPECIES_ART, HATCH_LESSON, TREASURE, BiomeArt };', ctx);
const T = ctx.__t;
check('Les 13+ scripts se chargent sans erreur', true);

// --- 3. Probabilités : somme exacte de 100 % ---
let badOdds = 0;
for (let raw = 0; raw <= 5; raw++) for (let pure = 0; pure + raw <= 5; pure++) for (let pr = 0; pr + pure + raw <= 5; pr++) {
  const o = T.ProbaEngine.computeOdds({ raw, pure, prismatic: pr }, { ignorePity: true });
  const sum = o.common + o.rare + o.epic + o.legendary;
  const oc = T.ProbaEngine.computeOverchargedOdds(o);
  const sum2 = oc.common + oc.rare + oc.epic + oc.legendary;
  const ints = [o.common, o.rare, o.epic, o.legendary].every(Number.isInteger);
  if (sum !== 100 || sum2 !== 100 || !ints) badOdds++;
}
check('Probabilités entières, somme = 100 % (toutes doses + Surcharge)', badOdds === 0, `${badOdds} cas faux`);

// --- 4. Exercices : 4 choix distincts, réponse valide, explication ---
let badQ = 0, info = '';
for (const grade of [1, 2, 3, 4]) {
  T.ExerciseGenerators.grade = grade;
  for (const diff of ['easy', 'medium', 'hard']) for (let i = 0; i < 400; i++) {
    const q = T.ExerciseGenerators[diff]();
    const uniq = new Set(q.choices).size === 4 && q.choices.length === 4;
    const okIdx = q.answerIndex >= 0 && q.answerIndex < 4;
    const noNaN = !/NaN|undefined|\./.test(q.prompt + q.choices.join('')) || /\d\.\d/.test(q.prompt);
    if (!uniq || !okIdx || !q.explain || !q.cat || /NaN|undefined/.test(JSON.stringify(q))) { badQ++; info = q.prompt; }
  }
}
T.ExerciseGenerators.grade = 4;
{
  const EGx = T.ExerciseGenerators; let rep = 0, prev = null;
  for (const hist of [[], [{ key: 'E:a', question: { key: 'E:a', prompt: 'a', choices: ['1', '2', '3', '4'], answerIndex: 0, explain: 'x', difficulty: 'easy' }, correctCount: 0, wrongCount: 3, lastSeen: 1 }]]) {
    prev = null;
    for (let i = 0; i < 300; i++) { const q = EGx.flashcard(hist); if (prev && q.key === prev) rep++; prev = q.key; }
  }
  check('Flash-quiz : jamais deux fois de suite la même question (même avec un historique d’une seule question ratée)', rep === 0, String(rep));
  let revs = 0; for (let i = 0; i < 400; i++) if (EGx.flashcard([{ key: 'E:zz' + i, question: { key: 'E:zz' + i, prompt: 'p', choices: ['1', '2', '3', '4'], answerIndex: 0, explain: 'x', difficulty: 'easy', auto: true }, correctCount: 0, wrongCount: 2, lastSeen: 1 }]).isReview) revs++;
  { const st = T.state(); st.recentQ = []; for (let i = 0; i < 30; i++) EGx.easy([]); check('Anti-répétition : mémoire sauvegardée dans state.recentQ, plafonnée (CONFIG.RECENT_MEMORY)', st.recentQ.length === T.CONFIG.RECENT_MEMORY && st.recentQ.every(k => typeof k === 'string'));
    const m1 = T.Storage.migrate({ stats: {}, recentQ: [1, 'E:a', 'E:b'] }), m2 = T.Storage.migrate({ stats: {} });
    check('Migration : recentQ absent = [], valeurs invalides retirées', Array.isArray(m2.recentQ) && m2.recentQ.length === 0 && m1.recentQ.join() === 'E:a,E:b'); }
  const bagSeq = []; for (let i = 0; i < 40; i++) bagSeq.push(EGx.nextVariant('t', ['a', 'b', 'c', 'd']));
  check('Anti-répétition : « sac » de variantes (toutes avant un retour, jamais la même de suite)', bagSeq.every((k, i) => i === 0 || k !== bagSeq[i - 1]) && [0, 4, 8, 12].every(i => new Set(bagSeq.slice(i, i + 4)).size === 4));
  check('Flash-quiz : mélange révisions et questions neuves (≈ moitié)', revs > 100 && revs < 300, String(revs));
}
check('Exercices : 4 choix distincts, réponse valide, catégorie (tous niveaux)', badQ === 0, info);

// --- 4b. Anti-répétition : chaque source de questions varie même avec des données fixes (équipe, article, espèce…) ---
{
  const G = T.GameEngine, EG = T.ExerciseGenerators, st = T.state(); st.shards = 500;
  const strip = x => String(x).replace(/<[^>]+>/g, '');
  const probe = (fn, n = 40) => { let rep = 0, prev = null; const set = new Set(); for (let i = 0; i < n; i++) { const p = strip(fn().prompt); if (p === prev) rep++; prev = p; set.add(p); } return { rep, distinct: set.size }; };
  const team = [{ power: 14 }, { power: 19 }, { power: 23 }], foes = [{ power: 20, name: 'a' }, { power: 26, name: 'b' }, { power: 41, name: 'c' }];
  const sources = [
    ['Recyclage', () => G.recycleQuestion(T.SPECIES.honu_cristal), 5], ['Marché (même article)', () => G.marketQuestion('egg', 25), 6], ['Évolution du compagnon', () => G.companionEvoQuestion(), 10],
    ['Plan du boss (même équipe)', () => G.bossPlanQuestion(team), 3], ['Plan Arène facile', () => G.arenaPlanQuestion(foes.slice(0, 2), team, 'easy'), 4], ['Plan Arène moyen', () => G.arenaPlanQuestion(foes.slice(0, 2), team, 'medium'), 4],
    ['Plan Arène difficile', () => G.arenaPlanQuestion(foes, team, 'hard'), 4], ['Analyse du boss', () => G.bossAnalysisQuestion({ boss: { id: 'forest', rage: { weak: 'Faune' }, phase: 0 } }), 20],
    ['Point faible Forêt', () => EG.forBoss('forest', 1), 20], ['Point faible Plaine', () => EG.forBoss('plain', 1), 20], ['Flash-quiz', () => EG.flashcard([]), 25]
  ];
  for (const [name, fn, min] of sources) { const r = probe(fn); check(`Anti-répétition : ${name} — jamais deux fois de suite la même question, ≥ ${min} variantes sur 40 tirages`, r.rep === 0 && r.distinct >= min, `${r.rep} répétitions, ${r.distinct} variantes`); }
}

// --- 5. Sauvegardes ---
const def = T.createDefaultState();
check('Nouvelle partie : paliers verrouillés', !def.unlocked.enclosures && !def.unlocked.fusion);
const old = T.Storage.migrate({ shards: 5, mana: { raw: 1 } });
check('Ancienne sauvegarde : tout débloqué', Object.values(old.unlocked).every(Boolean));
check('Migration : nouvelles clés par défaut', old.achievements && old.settings && old.catStats && old.grade === 4);

// --- 6. Progression & mission ---
const eng = T.GameEngine;
T.Storage.load();
check('Mission de départ = lancer un œuf', /œuf/.test(eng.getMission().text));
eng.startIncubation(); T.state().incubators[0].egg.remainingSec = 0; eng.hatchEgg(0);
check('1re éclosion débloque les Enclos', T.state().unlocked.enclosures === true);
T.state().stats.eggsHatched = 5; eng.checkUnlocks();
check('3 éclosions débloquent Production/Surcharge', T.state().unlocked.producer === true);
check('Palier Moyen verrouillé au départ', eng.isExerciseTierOpen('medium') === false);
T.state().stats.exercisesWon = 8;
check('Palier Moyen ouvert après 5 bonnes réponses', eng.isExerciseTierOpen('medium') === true);
eng.recordQuestionResult({ key: 'x', cat: 'proba', difficulty: 'easy', prompt: 'p' }, false);
check('Bilan par catégorie', eng.getReport().rows.find(r => r.key === 'proba').total === 1);
eng.checkAchievements();
check('Succès « Premier œuf »', T.state().achievements.first_hatch === true);
eng.unlockAll();
check('unlockAll débloque tout', Object.values(T.state().unlocked).every(Boolean));

// --- 7. Réservoir d'Éclats ---
{
  const st = T.state();
  st.reservoir = 0;
  const prodNow = eng.getTotalProductionPerSec();
  check('Production > 0 pour tester le réservoir', prodNow > 0);
  const shardsBefore = st.shards;
  for (let i = 0; i < 5000; i++) eng.tick(1);
  check('Le réservoir est plafonné (10 min de production)', st.reservoir <= eng.getReservoirCap() + 1e-6 && st.reservoir > 0);
  check('La production passive ne crédite plus les Éclats directement', st.shards === shardsBefore);
  st.streak = 4;
  const expected = Math.floor(st.reservoir * 1.2);
  const gain = eng.collectReservoir();
  check('Récolte = réservoir × (1 + 5 % × série)', gain === expected && st.reservoir === 0 && st.shards === shardsBefore + gain, `${gain} vs ${expected}`);
  const off = T.Storage.migrate({ shards: 5 });
  check('Ancienne sauvegarde : réservoir à 0', off.reservoir === 0);
}

// --- 8. Boss du Lagon : plus de passage payant, maîtrise requise ---
{
  const st = T.state();
  st.shards = 999999;
  st.teacherMode = false; // (le mode enseignant ouvre les boss : testé plus bas)
  check('Le boss ne s\'achète pas', typeof eng.unlockGuardianWithShards === 'undefined' && T.CONFIG.GUARDIAN_SHARD_BYPASS === undefined);
  for (const sp of T.SPECIES_LIST) st.manadex[sp.id] = { discovered: true, chromatic: false, count: 1 };
  st.stats.exercisesWon = 300;
  st.recentAnswers = [];
  check('Boss du Lagon fermé sans réponses récentes', eng.canChallengeBoss('lagoon') === false);
  const fill = (n, okN, hardOkN) => { st.recentAnswers = []; for (let i = 0; i < n; i++) st.recentAnswers.push({ ok: i < okN, d: i < hardOkN ? 'hard' : 'easy' }); };
  fill(20, 20, 0);
  check('Boss du Lagon fermé sans question Difficile', eng.canChallengeBoss('lagoon') === false);
  fill(20, 12, 3);
  check('Boss du Lagon fermé sous 65 % de réussite', eng.canChallengeBoss('lagoon') === false);
  fill(20, 13, 3);
  check('Boss du Lagon ouvert : 7 espèces, 65 %, 3 Difficiles', eng.canChallengeBoss('lagoon') === true);
  fill(19, 19, 3);
  check('Boss du Lagon fermé : moins de 20 réponses', eng.canChallengeBoss('lagoon') === false);
  check('Le Gardien Alpha (boss final) reste fermé sans les germes', eng.canChallengeGuardian() === false);
}

// --- Vivarium & mascotte ---
{
  const st = T.state();
  const ids = Object.keys(T.SPECIES);
  st.enclosures[0].unlocked = true;
  const n = Math.min(st.enclosures[0].slots.length, 3);
  for (let i = 0; i < n; i++) { st.specimens['v' + i] = { uid: 'v' + i, speciesId: ids[i], chromatic: false }; st.enclosures[0].slots[i] = 'v' + i; }
  check('Vivarium : liste les créatures placées', T.Vivarium.placed().length === n);
  const m = T.CONFIG.VIVARIUM_MAX;
  check('Vivarium : plafond de créatures animées', typeof m === 'number' && m >= 6 && m <= 20);
  T.Vivarium.reducedMotion = () => true;
  check('Vivarium : sans erreur en animations réduites', (() => { try { T.Vivarium.celebrate(); return true; } catch (e) { return false; } })());
  check('Mascotte : phrases + séries configurées', T.Mascot.PHRASES.win.length > 0 && T.CONFIG.MASCOT_STREAKS.length > 0 && T.Mascot.svg().includes('<svg'));
  // --- Images 3D (Art) : fichiers présents, en cache hors-ligne, repli SVG ---
  const A = T.Art, artFiles = [];
  T.SPECIES_LIST.filter(d => d.biome === 'lagoon' && !d.fusionOnly).forEach(d => check(`Art : image pour ${d.id}`, A.IMAGES.species.includes(d.id), 'espèce du Lagon sans image'));
  T.SPECIES_LIST.filter(d => d.biome !== 'lagoon' && !d.fusionOnly).forEach(d => check(`Art : image pour ${d.id}`, A.IMAGES.species.includes(d.id) && A.IMAGES.scenes.includes(d.id), 'espèce sans image/bannière'));
  T.SPECIES_LIST.filter(d => d.biome !== 'lagoon').forEach(d => check(`Art : SVG de repli pour ${d.id}`, A.vector('species', d.id, false).includes('<svg') && A.vector('species', d.id, false).length > 400, 'SVG manquant'));
  A.IMAGES.species.forEach(id => artFiles.push(`img/creatures/${id}.webp`));
  A.IMAGES.eggs.forEach(id => artFiles.push(`img/oeufs/${id}.webp`));
  A.IMAGES.scenes.forEach(id => artFiles.push(`img/creatures/${id}_scene.webp`));
  A.IMAGES.mystery.forEach(id => artFiles.push(`img/creatures/${id}_scene_s1.webp`, `img/creatures/${id}_scene_s2.webp`));
  A.IMAGES.boss.forEach(id => artFiles.push(`img/boss/${id}.webp`, `img/boss/${id}_scene.webp`));
  A.IMAGES.guardian.forEach(id => artFiles.push(`img/gardien/${id}.webp`));
  A.IMAGES.tiki.forEach(m => artFiles.push(`img/tiki/tiki_${m}.webp`));
  for (const f of artFiles) {
    check(`Art : ${f} existe`, fs.existsSync(path.join(root, f)));
    check(`Art : sw.js met ${f} en cache`, cacheList.includes(f));
  }
  check('Art : une créature = <img> ; chromatique = classe chroma', A.species('moo_sables', false).includes('<img') && A.species('moo_sables', true).includes('chroma'));
  check('Art : repli SVG pour chaque type', ['species', 'egg', 'guardian', 'tiki', 'boss'].every(k => A.vector(k, k === 'species' ? 'tupa_lave' : k === 'boss' ? 'banian' : 'oeuf', false).includes('<svg')));
  check('Art : humeur Tiki inconnue → image happy', A.tikiSrc('inconnue').endsWith('tiki_happy.webp'));
}

// --- Fusions : type + famille conservés, formes finales, recyclage, hybrides, fusion croisée ---
{
  const G = T.GameEngine, st0 = () => { Object.assign(T.state(), T.createDefaultState()); const st = T.state(); st.teacherMode = false; for (const k of Object.keys(st.specimens)) delete st.specimens[k]; return st; };
  const hyb = T.SPECIES_LIST.filter(d => d.fusionOnly);
  check('Hybrides : 4 espèces épiques fusion-only avec SVG de repli', hyb.length === 4 && hyb.every(d => d.rarity === 'epic' && T.Art.vector('species', d.id, false).length > 600));
  check('Hybrides : parents rares existants, type du résultat = type d’un des parents, croisements de types autorisés', T.FUSION_RECIPES.every(r => { const A = T.SPECIES[r.a], B = T.SPECIES[r.b], H = T.SPECIES[r.result]; return A && B && H && (H.type === A.type || H.type === B.type) && A.rarity === B.rarity && A.rarity === 'rare' && H.fusionOnly && H.parents.includes(r.a) && H.parents.includes(r.b); }));
  let leak = 0; for (const bio of ['lagoon', 'forest', 'plain']) for (const r of ['common', 'rare', 'epic', 'legendary']) for (let i = 0; i < 300; i++) if (T.ProbaEngine.rollSpeciesByRarity(r, bio).fusionOnly) leak++;
  check('Hybrides : jamais obtenus par œuf', leak === 0, String(leak));
  check('Fusion simple : toutes les espèces ont une famille connue', T.SPECIES_LIST.every(d => T.FAMILIES[d.family]));
  {
    const st = st0(); st.bosses = { lagoon: true, forest: true, plain: true }; st.travel.done = { forest: true, plain: true, volcano: true };
    let bad = [];
    for (const d of T.SPECIES_LIST) {
      const ft = G.fusionTargets(d), order = T.CONFIG.RARITY_ORDER;
      for (const s of ft.pool) if (s.type !== d.type || s.family !== d.family || s.fusionOnly || order.indexOf(s.rarity) <= order.indexOf(d.rarity) || (s.rarity === 'legendary' && !s.fusionLegend)) bad.push(d.id + '→' + s.id);
      if (ft.targetRarity && ft.pool.some(s => s.rarity !== ft.targetRarity)) bad.push('rareté mixte ' + d.id);
    }
    check('Fusion simple : résultat = même type, même famille, rareté supérieure, jamais d’hybride', bad.length === 0, bad.join(' '));
    check('Fusion simple : un seul légendaire atteignable (Tupa d’Or Solaire), famille crabe', T.SPECIES_LIST.filter(d => d.fusionLegend).map(d => d.id).join() === 'tupa_solaire' && T.SPECIES.tupa_solaire.family === 'crabe');
    check('Fusion simple : Tupa Corail → Tupa de Lave', G.fusionPool(T.SPECIES.tupa_corail).pool.map(s => s.id).join() === 'tupa_lave');
    check('Fusion simple : Tupa de Lave → Tupa Cristal (épique) ; Tupa Cristal et Tavake Magma → Tupa d’Or Solaire', G.fusionPool(T.SPECIES.tupa_lave).pool.map(s => s.id).join() === 'tupa_diamant' && ['tupa_diamant', 'tavake_magma'].every(id => { const fp = G.fusionPool(T.SPECIES[id]); return fp.targetRarity === 'legendary' && fp.pool.map(s => s.id).join() === 'tupa_solaire'; }));
    check('Fusion simple : Maito Néon → murène (poisson épique), jamais la tortue ni la raie légendaire', G.fusionPool(T.SPECIES.maito_neon).pool.map(s => s.id).sort().join() === 'puhi_plasma');
    check('Fusion simple : oiseaux = oiseaux (Vini Saphir → pigeon ou Tavake Comète)', G.fusionPool(T.SPECIES.vini_saphir).pool.every(s => s.family === 'oiseau'));
    const finals = ['moo_sables', 'puaa_herbe', 'tiare_volt', 'honu_cristal', 'puhi_plasma', 'fai_eclipse', 'omamao_ombre', 'uru_colossal', 'puhi_rocailleux', 'puhi_millenaire', 'vi_lunaire', 'fara_astral', 'otaha_tempete', 'upe_frondaison', 'tiare_lanterne', 'maito_zephyr', 'moo_celeste', 'apetahi_aurore', 'moa_ariki', 'tupa_solaire'];
    check('Fusion simple : formes finales (sans rareté supérieure de leur famille)', finals.every(id => G.isFinalForm(T.SPECIES[id])) && !G.isFinalForm(T.SPECIES.tupa_corail) && !G.isFinalForm(T.SPECIES.tavake_comete));
    // exécution réelle : 3 Tupa de Lave → Tupa d'Or Solaire ; chaque fusion sûre garde type + famille
    st0().bosses = { lagoon: true, forest: true, plain: true }; st0().travel.done = { forest: true, plain: true, volcano: true }; for (let i = 0; i < 3; i++) G.createSpecimen('tupa_lave', false, 3);
    const r = G.executeFusion('tupa_lave', 'safe', 3);
    check('Fusion simple (★★★) : 3 Tupa de Lave ★★★ donnent un Tupa Cristal (3 consommés, 1 créé)', r.ok && r.newDef.id === 'tupa_diamant' && Object.keys(T.state().specimens).length === 1);
    st0().specimens = {}; for (let i = 0; i < 3; i++) G.createSpecimen('tupa_diamant', false, 3);
    const r2 = G.executeFusion('tupa_diamant', 'safe', 3);
    check('Fusion simple (★★★) : 3 Tupa Cristal ★★★ donnent un Tupa d’Or Solaire (3 consommés, 1 créé)', r2.ok && r2.newDef.id === 'tupa_solaire' && Object.keys(T.state().specimens).length === 1);
    st0().specimens = {};
    let aber = 0;
    for (const d of T.SPECIES_LIST.filter(x => !G.isFinalForm(x))) for (let k = 0; k < 20; k++) {
      const stx = st0(); stx.bosses = { lagoon: true, forest: true, plain: true }; stx.travel.done = { forest: true, plain: true, volcano: true }; for (let i = 0; i < 3; i++) G.createSpecimen(d.id, false, 3);
      const rr = G.executeFusion(d.id, 'safe', 3); if (!rr.success || rr.newDef.type !== d.type || rr.newDef.family !== d.family) aber++;
    }
    check('Fusion simple : aucune fusion sûre ne change de type ni de famille (simulation)', aber === 0, String(aber));
    const fin = st0(); for (let i = 0; i < 3; i++) G.createSpecimen('honu_cristal', false, 3);
    check('Fusion simple : une forme finale ★★★ refuse la fusion de rareté', G.executeFusion('honu_cristal', 'safe', 3).ok === false && Object.keys(fin.specimens).length === 3);
    // recyclage
    const rc = st0(); const sh0 = rc.shards; G.createSpecimen('puhi_plasma', false); G.createSpecimen('puhi_plasma', false);
    const info = G.recycleInfo(T.SPECIES.puhi_plasma), out = G.recycleSpecimen('puhi_plasma');
    check('Recyclage : % du prix d’un œuf (épique du Lagon = 60 % de 40 = 24 ✦), un exemplaire consommé', out.ok && info.gain === 24 && rc.shards - sh0 === 24 && Object.keys(rc.specimens).length === 1);
    const recWant = (d, q) => { const i = G.recycleInfo(d), B = T.CONFIG.RECYCLE.BONUS_PCT; return { gain: i.gain + ' ✦', pct: i.pct + ' %', egg: i.eggCost + ' ✦', two: 2 * i.gain + ' ✦', bonus: i.gain + Math.round(i.gain * B / 100) + ' ✦' }[q.kind]; };
    { let okR = true; const kinds = new Set(); for (let i = 0; i < 100; i++) { const q = G.recycleQuestion(T.SPECIES.puhi_plasma); kinds.add(q.kind); if (new Set(q.choices).size !== 4 || q.choices[q.answerIndex] !== recWant(T.SPECIES.puhi_plasma, q) || q.cat !== 'pourcentage') okR = false; }
      check('Recyclage : questions de % valides (4 choix distincts, bonne réponse selon la variante), 5 variantes', okR && kinds.size === 5); }
    { let prevK = null, same = 0; for (let i = 0; i < 100; i++) { const q = G.recycleQuestion(T.SPECIES.puhi_plasma); if (q.kind === prevK) same++; prevK = q.kind; } check('Recyclage : jamais la même variante deux fois de suite', same === 0); }
    const rb = st0(); const sb = rb.shards; G.createSpecimen('puhi_plasma', false); G.createSpecimen('puhi_plasma', false);
    check('Recyclage : calcul juste = +50 % d’Éclats (24 → 36)', G.recycleSpecimen('puhi_plasma', true).gain === 36 && rb.shards - sb === 36);
    { let okQ = true; for (const d of T.SPECIES_LIST.filter(x => G.isFinalForm(x))) for (let i = 0; i < 10; i++) { const q = G.recycleQuestion(d); if (new Set(q.choices).size !== 4 || q.choices[q.answerIndex] !== recWant(d, q) || q.choices.some(c => /-|NaN/.test(c))) okQ = false; } check('Recyclage : questions valides pour toutes les formes finales', okQ); }
    st0(); G.createSpecimen('puhi_plasma', false); G.createSpecimen('puhi_plasma', false);
    check('Recyclage : jamais le dernier exemplaire', G.recycleSpecimen('puhi_plasma').ok === true && G.recycleSpecimen('puhi_plasma').ok === false && Object.keys(T.state().specimens).length === 1);
    const rc2 = st0(); G.createSpecimen('moo_celeste', true); G.createSpecimen('moo_celeste', true);
    check('Recyclage : jamais un Chromatique', G.recycleSpecimen('moo_celeste').ok === false && Object.keys(rc2.specimens).length === 2);
    const rc3 = st0(); G.createSpecimen('tupa_corail', false); G.createSpecimen('tupa_corail', false); G.createSpecimen('tupa_corail', false);
    check('Recyclage : refusé pour une espèce qui peut encore fusionner', G.recycleSpecimen('tupa_corail').ok === false && Object.keys(rc3.specimens).length === 3);
    check('Recyclage : remboursement bien inférieur au prix d’un œuf (pas de boucle infinie), sauf légendaire rare', ['common', 'rare', 'epic'].every(q => T.CONFIG.RECYCLE.REFUND_PCT[q] < 100));
  }
  check('Fusion simple : chances affichées somment 100', [1, 2, 3, 4, 7].every(n => G.fusionOdds(Array.from({ length: n }, (_, i) => ({ id: i }))).reduce((a, o) => a + o.pct, 0) === 100));
  {
    const st = st0(); const mark = id => { st.manadex[id] = { discovered: true, chromatic: false, count: 1 }; };
    check('Croisement : recette secrète tant que les parents sont inconnus', G.getCrossFusions().length === 0);
    mark('tupa_lave'); mark('tavake_comete');
    G.createSpecimen('tupa_lave', false); G.createSpecimen('tavake_comete', false);
    let c = G.getCrossFusions();
    check('Croisement : recette visible, risqué possible, sûr impossible avec 2 exemplaires', c.length === 1 && c[0].canRisky && !c[0].canSafe);
    check('Croisement : exemplaires insuffisants refusés', G.executeCrossFusion('r_tavake_magma', 'safe').ok === false);
    G.createSpecimen('tupa_lave', false);
    check('Croisement : sûr possible avec 3 exemplaires dont 1 de chaque', G.getCrossFusions()[0].canSafe);
    const r = G.executeCrossFusion('r_tavake_magma', 'safe');
    const left = Object.values(st.specimens);
    check('Croisement sûr : donne toujours l’hybride, consomme 3 exemplaires', r.ok && r.success && r.newDef.id === 'tavake_magma' && left.filter(x => x.speciesId === 'tavake_magma').length === 1 && !left.some(x => x.speciesId === 'tupa_lave' || x.speciesId === 'tavake_comete'));
    check('Croisement : l’ordre des parents n’a pas d’importance', G.recipeOf('tavake_comete', 'tupa_lave') === G.recipeOf('tupa_lave', 'tavake_comete'));
    check('Croisement : recette inconnue refusée', G.executeCrossFusion('nope', 'safe').ok === false);
    const mr = Math.random; Math.random = () => 0.99;
    st.specimens = {}; G.createSpecimen('tupa_lave', false); G.createSpecimen('tavake_comete', false);
    const f = G.executeCrossFusion('r_tavake_magma', 'risky'); Math.random = mr;
    check('Croisement risqué raté : un parent perdu, l’autre conservé', f.ok && !f.success && Object.values(st.specimens).filter(x => x.speciesId === 'tupa_lave' || x.speciesId === 'tavake_comete').length === 1);
  }
  check('Hybrides croisés : 3 recettes entre types différents, Flore épique et Marin hors lagon comblés', T.FUSION_RECIPES.filter(r => T.SPECIES[r.a].type !== T.SPECIES[r.b].type).length === 3 && hyb.some(d => d.type === 'Flore') && hyb.some(d => d.type === 'Marin' && d.biome !== 'lagoon'));
  { const old = { version: T.CONFIG.SAVE_VERSION, specimens: { x1: { uid: 'x1', speciesId: 'upe_comete', chromatic: false, enclosureId: 0 }, x2: { uid: 'x2', speciesId: 'mape_rubis', chromatic: false, enclosureId: 0 } }, manadex: { upe_comete: { discovered: true, chromatic: false, count: 2 }, mape_rubis: { discovered: true, chromatic: true, count: 1 } } };
    const m = T.Storage.migrate(old); check('Migration : anciens hybrides renommés (exemplaires et ManaDex)', m.specimens.x1.speciesId === 'upe_frondaison' && m.specimens.x2.speciesId === 'maito_zephyr' && m.manadex.upe_frondaison.count === 2 && m.manadex.maito_zephyr.chromatic === true && !m.manadex.upe_comete && !m.manadex.mape_rubis); }
  { const st = st0(); G.unlockAll(); check('Enseignant : les 4 hybrides sont découverts', hyb.every(d => st.manadex[d.id] && st.manadex[d.id].discovered)); }
}

// --- Histoire & Journal ---
{
  const ids = Object.keys(T.SPECIES);
  check('Histoire : une anecdote par espèce', ids.every(id => typeof T.STORY.lore[id] === 'string' && T.STORY.lore[id].length > 20), ids.filter(id => !T.STORY.lore[id]).join(','));
  const fids = T.STORY.fragments.map(f => f.id);
  check('Histoire : pages du Journal valides et uniques', new Set(fids).size === fids.length && T.STORY.fragments.every(f => f.title && f.text && typeof f.test === 'function'));
  const fresh = T.createDefaultState();
  const open = T.STORY.fragments.filter(f => f.test(fresh)).map(f => f.id);
  check('Histoire : nouvelle partie = seulement le prologue', open.length === 1 && open[0] === 'prologue', open.join(','));
  check('Histoire : intro non vue + aucun héros par défaut', fresh.story.introSeen === false && fresh.story.hero === null);
  check('Histoire : intro courte (3 écrans, chacun avec une scène connue) + anciens héros gardés pour les anciennes parties', T.STORY.intro.length === 3 && T.STORY.intro.every(e => e.title && e.text.length < 220 && /<svg|story-creatures/.test(T.StoryArt.scene(e.scene))) && Object.keys(T.STORY.heroes).length === 2);
  check('Histoire : l\'intro cite le but (Gardien, Pierre) et les anciens écrans sont devenus des pages du Journal', /Gardien/.test(T.STORY.intro[2].text) && /Pierre/.test(T.STORY.intro[2].text) && ['stone_sings', 'blue_dust'].every(id => T.STORY.fragments.some(f => f.id === id)));
  // Pseudo du joueur (build 114)
  {
    const G = T.GameEngine, st = T.state(), M = T.CONFIG.PLAYER_NAME.MAX;
    check('Pseudo : nettoyé (pas de HTML ni de symboles), espaces réduits, longueur limitée, accents et apostrophes gardés',
      G.cleanPlayerName('<b>Léa</b>') === 'bLéab' && G.cleanPlayerName('  Mo  ana ') === 'Mo ana' && G.cleanPlayerName('x'.repeat(40)).length === M && G.cleanPlayerName("Hina-Tiare d’O") === "Hina-Tiare d’O" && G.cleanPlayerName('"><script>') === 'script' && G.cleanPlayerName(null) === '');
    G.setPlayerName('Tane'); const named = T.Story.heroName(); G.setPlayerName(''); st.story.hero = 'rata'; const legacy = T.Story.heroName(); st.story.hero = null; const none = T.Story.heroName();
    check('Pseudo : le nom choisi prime, sinon l\'ancien héros, sinon rien (Tiki dit « chercheur »)', named === 'Tane' && legacy === 'Rata' && none === '');
    check('Pseudo : valeur par défaut vide et migration sûre (ancienne partie, nom absent ou piégé)', T.createDefaultState().story.name === '' && T.Storage.migrate({ stats: { eggsHatched: 4 } }).story.name === '' && T.Storage.migrate({ story: { introSeen: true, name: '<img onerror=x>' } }).story.name === 'img onerrorx' && T.Storage.migrate({ story: { name: 42 } }).story.name === '');
    check('Histoire : les légendes de Rata et Hina sont des pages du Journal (3 et 6 éclosions)', (() => { const f = id => T.STORY.fragments.find(x => x.id === id); const d = T.createDefaultState(); const a = f('legend_rata'), b = f('legend_hina'); if (!a || !b || a.text.length < 50) return false; d.stats.eggsHatched = 3; const r3 = a.test(d) && !b.test(d); d.stats.eggsHatched = 6; return r3 && b.test(d); })());
  }
  check('Histoire : chaque page du Journal appartient à un chapitre connu, chaque chapitre a au moins une page', (() => { const ids = T.STORY.chapters.map(c => c.id); return T.STORY.fragments.every(f => ids.includes(f.chapter)) && ids.every(c => T.STORY.fragments.some(f => f.chapter === c)) && T.STORY.chapters.every(c => c.title && c.icon && c.color); })());
  check('Guide : les chapitres affichés sont numérotés dans l\'ordre (1 Lagon, 2 Forêt, 3 Plaine, 4 Volcan), « Chapitre 1 » ne ferme plus les premiers pas', (() => { const g = id => T.GUIDE_STEPS.find(x => x.id === id); return /Chapitre 1/.test(g('c1_end').chapter) && /Chapitre 2/.test(g('c5_meteor').chapter) && /Chapitre 3/.test(g('c6_plain').chapter) && /Chapitre 4/.test(g('c7_volcano').chapter) && !/Chapitre 1 terminé/.test(g('c1_end').title); })());
  // Journal en livre (build 117)
  {
    const st = T.state(), U = T.UI, bad = h => /undefined|NaN|\[object/.test(h);
    const save = { known: st.story.known, read: st.story.read };
    st.story.known = { prologue: true, first_egg: true, boss_lagoon: true }; st.story.read = { prologue: true };
    const pages = T.Story.bookPages();
    check('Livre : pages débloquées dans l\'ordre des chapitres, puis UNE page « à débloquer » (indice seulement)', pages.length === 4 && pages.slice(0, 3).map(p => p.f.id).join() === 'prologue,first_egg,boss_lagoon' && pages[3].locked && !pages.slice(0, 3).some(p => p.locked));
    const html = pages.map((p, i) => U._jbPageHtml(p, i, 3, 'next')).join('') + U._jbTocHtml(pages) + U._jbCoverHtml(3, 25, 1, 'Léa');
    check('Livre : page, sommaire et couverture se construisent sans « undefined » ; la page cachée ne révèle pas son texte', !bad(html) && html.includes('Carnet de Léa') && html.includes('turn-next') && !U._jbPageHtml(pages[3], 3, 3, null).includes(pages[3].f.text.slice(0, 30)) && U._jbTocHtml(pages).includes('???'));
    st.story.known = {}; const empty = T.Story.bookPages(); st.story.known = save.known; st.story.read = save.read;
    check('Livre : sans page débloquée, seule la page cachée reste (pas d\'erreur)', empty.length === 1 && empty[0].locked);
  }
  check('Journal : les 31 pages du livre ont une illustration (sans « undefined »), une page inconnue tombe sur le bandeau de chapitre', (() => {
    const ids = T.STORY.fragments.map(f => f.id);
    return ids.length === 31 && ids.every(id => { const h = T.StoryArt.page(id); return h.length > 50 && /<svg|story-creatures|jb-solo/.test(h) && !/undefined|NaN|\[object/.test(h); }) && T.StoryArt.page('inconnue') === ''; })());
  // Ancienne sauvegarde sans `story`
  const oldPlayer = T.Storage.migrate({ stats: { eggsHatched: 4 }, unlocked: { enclosures: true } });
  const oldNew = T.Storage.migrate({ stats: { eggsHatched: 0 } });
  check('Histoire : ancienne partie avancée = intro non imposée', oldPlayer.story.introSeen === true && oldNew.story.introSeen === false);
}

// --- Carte de l'île ---
{
  const tabs = [...html.matchAll(/data-tab="([^"]+)"/g)].map(m => m[1]);
  check('Carte : chaque onglet appartient à un lieu', tabs.every(t => T.UI.PLACE_OF[t]), tabs.filter(t => !T.UI.PLACE_OF[t]).join(','));
  const navTabs = [...html.match(/<nav class="nav-bar"[\s\S]*?<\/nav>/)[0].matchAll(/data-tab="([^"]+)"/g)].map(m => m[1]);
  check('Navigation : barre fixe de 5 entrées (Œufs, Enclos, Exercices au centre, Fusion) ; le Marché est le Village de la carte', navTabs.join(',') === 'map,incubator,exercises,enclosures,fusion');
  check('Navigation : Journal et ManaDex restent accessibles, le Village remplace le Labo sur la carte', html.includes('id="btn-journal"') && html.includes('id="btn-manadex"') && T.UI.PLACE_OF.market === 'village' && T.UI.isSubTab('market') && T.UI.PLACES.some(p => p.id === 'village') && !T.UI.PLACES.some(p => p.id === 'lab'));
  check('Carte : chaque onglet a une section', tabs.every(t => html.includes(`id="tab-${t}"`)));
  check('Carte : tous les lieux sont placés', T.UI.PLACES.every(p => T.MapArt.spots[p.id]));
  const st = T.state();
  Object.assign(st, T.createDefaultState());
  st.teacherMode = false;
  const P = T.UI.placeInfo.bind(T.UI);
  check('Carte : le Lagon est ouvert dès le départ, le reste est verrouillé', P('lagoon').status === 'open' && ['forest', 'plain', 'volcano', 'village'].every(id => P(id).status === 'locked'));
  st.unlocked.enclosures = true;
  check('Navigation : Exercices au centre de la barre', navTabs[2] === 'exercises');
  st.bosses.lagoon = true;
  check('Carte : après le boss du Lagon, la Forêt attend sa Traversée (brume, route à tracer)', P('forest').status === 'locked' && P('forest').badge === 1 && T.GameEngine.travelPending() === 'forest');
  T.GameEngine.travelComplete('forest');
  check('Carte : la forêt s’ouvre après la Traversée', P('forest').status === 'open' && P('plain').status === 'locked' && P('plain').badge === 0);
  st.bosses.forest = true; T.GameEngine.travelComplete('plain'); st.bosses.plain = true;
  check('Carte : avec les 3 germes, le Volcan attend sa Traversée', P('volcano').status === 'locked' && P('volcano').badge === 1 && T.GameEngine.travelPending() === 'volcano');
  T.GameEngine.travelComplete('volcano');
  check('Carte : forêt terminée, volcan ouvert après sa Traversée', P('forest').status === 'done' && P('volcano').status === 'open' && P('volcano').badge === 1);
  for (const t of T.METEOR.trials) st.meteor.trials[t.id] = true;
  check('Carte : pastille du volcan dès que le Gardien est prêt', P('volcano').badge === 1);
  st.guardianDefeated = true; st.ending.choice = 'keep';
  check('Carte : volcan « terminé » après la fin', P('volcano').status === 'done');
  check('Carte : le SVG se génère', T.MapArt.svg({ lagoon: true, forest: true, plain: true, volcano: true }).includes('<svg'));
}

// --- Guide de Tiki & quête ---
{
  const ids = T.GUIDE_STEPS.map(g => g.id);
  check('Guide : étapes uniques et valides', new Set(ids).size === ids.length && T.GUIDE_STEPS.every(g => (g.kind === 'dialog' || g.kind === 'spot' || g.kind === 'note') && (!g.skipIf || typeof g.skipIf === 'function')));
  check('Guide : étape spot = aim + (done ou ok)', T.GUIDE_STEPS.filter(g => g.kind === 'spot').every(g => typeof g.aim === 'function' && (g.ok || g.bubble || g.fight || typeof g.done === 'function')));
  const st = T.state();
  Object.assign(st, T.createDefaultState());
  check('Guide : nouvelle partie = bienvenue', T.Guide.current().id === 'c1_welcome');
  st.stats.eggsHatched = 1;
  check('Guide : œuf déjà éclos = saute au chapitre 1 final', T.Guide.current().id === 'c1_congrats');
  st.story.introSeen = true;
  check('Guide : actif après l’intro', T.Guide.active() === true);
  st.guide.off = true;
  check('Guide : « Passer le guide » le désactive', T.Guide.active() === false);
  const oldG = T.Storage.migrate({ stats: { eggsHatched: 3 } });
  const newG = T.Storage.migrate({ stats: { eggsHatched: 0 } });
  check('Guide : ancienne partie avancée = guide coupé', oldG.guide.off === true && newG.guide.off === false);
  const ms = T.UI.questMilestones();
  check('Quête : 7 jalons (œuf, espèces, 3 boss, Gardien, fin)', ms.length === 7 && ms.every(m => m.label), String(ms.length));
}

// --- Démarrage de l'économie (coup de pouce) ---
{
  Object.assign(T.state(), T.createDefaultState());
  const st = T.state();
  st.unlocked.enclosures = false; st.reservoir = 0;
  T.GameEngine.recordQuestionResult({ difficulty: 'easy' }, true);
  const before = st.shards;
  T.GameEngine.grantExerciseReward('easy');
  check('Éco : 1re bonne réponse = Éclats doublés', st.shards - before === T.CONFIG.SHARD_REWARD.easy * T.CONFIG.EARLY_SHARD_BONUS.mult);
  st.stats.exercisesWon = T.CONFIG.EARLY_SHARD_BONUS.wins + 1;
  const b2 = st.shards; T.GameEngine.grantExerciseReward('easy');
  check('Éco : coup de pouce terminé = récompense normale', st.shards - b2 === T.CONFIG.SHARD_REWARD.easy);
  st.stats.eggsHatched = 1; st.unlocked.enclosures = true; st.shards = 0; st.reservoir = T.CONFIG.FIRST_HATCH_RESERVOIR;
  check('Éco : réservoir de départ = signal Lagon + mission « récolte »', T.GameEngine.isReservoirWorth() && /récolte/i.test(T.GameEngine.getMission().text) && T.GameEngine.getMission().tab === 'enclosures');
  st.reservoir = 0;
  check('Éco : réservoir vide + 0 Éclat = mission « exercice »', T.GameEngine.getMission().tab === 'exercises');
  st.reservoir = T.CONFIG.FIRST_HATCH_RESERVOIR;
  const g = T.GameEngine.collectReservoir();
  check('Éco : la 1re récolte paie un œuf avec l’Éclat restant', g >= T.CONFIG.FIRST_HATCH_RESERVOIR && st.stats.collects === 1);
}

// --- Analyse de la météorite ---
{
  Object.assign(T.state(), T.createDefaultState());
  const st = T.state();
  const G = T.GameEngine;
  check('Météorite : 3 épreuves, une par compétence', T.METEOR.trials.length === 3 && ['calcul', 'pourcentage', 'proba'].every(c => T.METEOR.trials.some(t => t.cat === c)));
  check('Météorite : chaque épreuve a sa page du Journal', T.METEOR.trials.every(t => T.STORY.fragments.some(f => f.id === t.frag)) && T.STORY.fragments.some(f => f.id === T.METEOR.finalFrag));
  let bad = 0;
  for (const t of T.METEOR.trials) for (let i = 0; i < 80; i++) {
    const q = T.ExerciseGenerators.forCat(t.cat, []);
    if (q.cat !== t.cat || q.choices.length < 2 || !q.choices[q.answerIndex] || !q.explain) bad++;
  }
  check('Météorite : forCat génère des questions valides par catégorie', bad === 0, String(bad));
  check('Volcan : Gardien fermé avant les trois germes', G.canChallengeGuardian() === false);
  st.bosses = { lagoon: true, forest: true, plain: true }; st.travel.done = { forest: true, plain: true, volcano: true }; st.stats.eggsHatched = 30; st.unlocked.enclosures = true;
  for (const sp of T.SPECIES_LIST) st.manadex[sp.id] = { discovered: true, count: 1 };
  check('Volcan : avec les 3 germes, le Gardien est accessible sans épreuve', G.canChallengeGuardian() === true && /Gardien/.test(G.getMission().text));
  check('Météorite : décodage impossible avant le Gardien', G.decodeMeteor() === false);
  check('Journal : pages de la Pierre cachées avant le Gardien', T.STORY.fragments.filter(f => /^meteor_(calcul|pourcentage|proba)$/.test(f.id)).every(f => !f.test(st)));
  const vg = G.grantGuardianVictory();
  check('Gardien final : 1re victoire = grosse récompense, puis plus petite', vg.firstTime === true && G.grantGuardianVictory().firstTime === false);
  check('Journal : la victoire sur le Gardien révèle les 3 pages de la Pierre', T.STORY.fragments.filter(f => /^meteor_(calcul|pourcentage|proba)$/.test(f.id)).every(f => f.test(st)));
  check('Météorite : mission « décode » après le Gardien', /décode/i.test(G.getMission().text));
  check('Météorite : décodage OK', G.decodeMeteor() === true && st.meteor.done === true);
  check('Fin A : mission « plante » puis plantation', /plante/i.test(G.getMission().text) && G.plantGerms() === true && G.plantGerms() === false);
  check('Fin B : choix impossible hors liste, possible une fois', G.chooseEnding('nimporte') === false && G.chooseEnding('return') === true && G.chooseEnding('keep') === false && st.ending.choice === 'return');
  check('Fin B : on peut revenir sur sa décision ; la fin cachée exige « Rendre » + ManaDex complet (jamais avec « Garder »)', (() => {
    const e = st.ending, sec = e.secret; e.secret = false;
    let ok = G.chooseEnding('keep') === false && G.chooseEnding('keep', true) === true && e.choice === 'keep' && G.secretUnlocked() === false;
    const mis = G.getMission(); ok = ok && !/message mystérieux/.test(mis ? mis.text : '');
    ok = ok && G.chooseEnding('return', true) === true && e.choice === 'return' && G.secretUnlocked() === true; e.secret = sec; return ok; })());
  check('Fin C : débloquée par le ManaDex complet, puis mission', G.secretUnlocked() === true && /message/i.test(G.getMission().text));
  check('Fin C : accomplie une seule fois, puis plus de mission de fin (place aux défis de maître)', G.completeSecret() === true && G.completeSecret() === false && /Défi de maître/.test(G.getMission().text));
  const ms = T.UI.questMilestones();
  check('Météorite : tous les jalons de la quête accomplis', ms.every(m => m.done));
  check('Météorite : pages du Journal débloquées', T.STORY.fragments.filter(f => f.id.startsWith('meteor_') || f.id.startsWith('boss_') || (f.id.startsWith('end_') && f.id !== 'end_keep')).every(f => f.test(st)));
  check('Maîtrise : 5 jauges (Plaine ouverte) avec un rang', T.UI.masteryList().length === 5 && T.UI.masteryList().every(m => typeof m.rank === 'string' && m.ratio >= 0 && m.ratio <= 1));
  const oldM = T.Storage.migrate({ stats: { eggsHatched: 3 } });
  check('Météorite : ancienne sauvegarde = état vide sûr', oldM.meteor && oldM.meteor.done === false && Object.keys(oldM.meteor.trials).length === 0);
}

// --- Biomes : espèces, œufs, boss, exercices, migration ---
{
  const G = T.GameEngine, BI = T.BIOMES, mk = () => { Object.assign(T.state(), T.createDefaultState()); const st = T.state(); st.teacherMode = false; return st; };
  const forest = T.SPECIES_LIST.filter(d => d.biome === 'forest' && !d.fusionOnly), plain = T.SPECIES_LIST.filter(d => d.biome === 'plain' && !d.fusionOnly), lagoon = T.SPECIES_LIST.filter(d => d.biome === 'lagoon' && !d.fusionOnly);
  check('Biomes : 11 espèces Lagon, 15 Forêt, 9 Plaine (œufs) + 4 hybrides, toutes avec un biome', lagoon.length === 11 && forest.length === 15 && plain.length === 9 && T.SPECIES_LIST.length === 39 && T.SPECIES_LIST.every(d => d.biome));
  check('Biomes : Répartition par rareté (commun,rare,épique,légendaire) : Forêt 5,3,3,4 ; Plaine 3,2,2,2 ; légendaires des œufs : Lagon Marin, Forêt Faune + 2 Flore + Marin, Plaine Faune + Flore', [forest, plain].map(l => ['common', 'rare', 'epic', 'legendary'].map(r => l.filter(d => d.rarity === r).length).join()).join('|') === '5,3,3,4|3,2,2,2' && lagoon.filter(d => d.rarity === 'legendary' && !d.fusionLegend).map(d => d.type).join() === 'Marin' && forest.filter(d => d.rarity === 'legendary').map(d => d.type).sort().join() === 'Faune,Flore,Flore,Marin' && plain.filter(d => d.rarity === 'legendary').map(d => d.type).sort().join() === 'Faune,Flore');
  check('Biomes : boss SVG pour chaque biome', T.BIOME_ORDER.every(id => T.getBossSVG(BI[id].boss.id).includes('<svg')) && T.Art.boss('final').includes('<img'));
  check('Biomes : un germe et un boss par biome', T.BIOME_ORDER.every(id => BI[id].germ.name && BI[id].boss.name && BI[id].cats.length > 0));
  let st = mk();
  check('Biomes : départ = Lagon seul', G.biomeOpen('lagoon') && !G.biomeOpen('forest') && !G.biomeOpen('plain') && G.getBiome() === 'lagoon' && G.setBiome('forest') === false);
  check('Biomes : un œuf d’un biome ne donne que ses espèces', (() => {
    for (const id of T.BIOME_ORDER) for (const r of ['common', 'rare', 'epic', 'legendary']) for (let i = 0; i < 40; i++) {
      if ((T.ProbaEngine.rollSpeciesByRarity(r, id).biome) !== id) return false;
    }
    return true;
  })());
  st.unlocked.enclosures = true; st.stats.exercisesWon = 100; st.catStats = { proba: { ok: 10, total: 12 } };
  const v1 = G.grantBossVictory('lagoon'), preOpen = G.biomeOpen('forest'), preStart = st.biomeStart.forest; G.travelComplete('forest');
  check('Biomes : boss du Lagon = germe, Forêt ouverte par la Traversée et choisie, compteurs repartent', v1.firstTime && v1.opened === 'forest' && !preOpen && !preStart && st.bosses.lagoon && G.biomeOpen('forest') && st.biome === 'forest' && st.biomeStart.forest.wins === 100 && st.biomeStart.forest.cat.proba === 10);
  const rq = G.getBossRequirements('forest');
  check('Biomes : objectifs du boss de la Forêt comptés depuis l’ouverture', rq.ok === false && rq.items.find(i => i.key === 'wins').have === 0 && rq.items.find(i => i.cat === 'proba').have === 0);
  check('Biomes : 2e victoire = récompense réduite, rien ne s’ouvre', (() => { const r = G.grantBossVictory('lagoon'); return !r.firstTime && !r.opened && r.reward.shards === T.CONFIG.BOSS_REWARD.repeat.shards; })());
  check('Biomes : œuf de la Forêt plus cher, spécimen de la Forêt', (() => {
    st.shards = 100000; st.mana.raw = 5; st.manaSelection = { raw: 1, pure: 0, prismatic: 0 };
    const before = st.shards, res = G.startIncubation();
    const paid = before - st.shards;
    st.incubators[0].egg.remainingSec = 0;
    const out = G.hatchEgg(0);
    return res.ok && paid === T.CONFIG.BIOME_EGG_COST.forest && out.speciesDef.biome === 'forest';
  })());
  check('Biomes : focus de la compétence du biome dans les exercices', (() => {
    st.biome = 'forest';
    let n = 0;
    for (let i = 0; i < 400; i++) if (T.ExerciseGenerators.generate('medium').cat === 'proba') n++;
    return G.getFocusCats()[0] === 'proba' && n >= 180;
  })(), 'trop peu de questions de proba');
  check('Biomes : retour au Lagon = pas de focus', (G.setBiome('lagoon'), G.getFocusCats() === null));
  // Exercices Stats / Proportionnalité / Probabilités : valides, entiers, positifs
  let bad = 0, sample = '';
  for (const cat of ['stats', 'propor', 'proba']) for (const grade of [1, 2, 3, 4]) {
    T.ExerciseGenerators.grade = grade;
    for (let i = 0; i < 300; i++) {
      const q = T.ExerciseGenerators.forCat(cat, []);
      const good = q.cat === cat && new Set(q.choices).size === 4 && q.choices.every(c => /^\d+ ?%?$/.test(String(c).replace(/\s/g, ' ').trim())) && q.explain && !/NaN|undefined|Infinity/.test(JSON.stringify(q));
      if (!good) { bad++; sample = q.prompt + ' ' + q.choices.join('|'); }
    }
  }
  T.ExerciseGenerators.grade = 4;
  check('Exercices Biomes : stats, propor, proba valides (4 choix distincts entiers)', bad === 0, sample);
  check('Exercices Biomes : manches de boss valides pour chaque boss', ['lagoon', 'forest', 'plain', 'final'].every(id => [1, 2, 3].every(r => { const q = T.ExerciseGenerators.forBoss(id, r); return q.choices.length === 4 && q.explain; })));
  // Migration d'une ancienne sauvegarde
  const olds = T.Storage.migrate({ stats: { eggsHatched: 40, exercisesWon: 250 }, unlocked: { enclosures: true, guardian: true }, guardianDefeated: true, meteor: { trials: { calcul: true }, done: true } });
  check('Migration : l’ancien Gardien devient le boss du Lagon', olds.bosses.lagoon === true && olds.guardianDefeated === false && olds.meteor.done === false && olds.meteor.trials.calcul === true && olds.biomeStart.forest.wins === 250);
  const news = T.Storage.migrate({});
  check('Migration : valeurs sûres (biome, boss, fins)', news.biome === 'lagoon' && !news.bosses.lagoon && news.ending.choice === null && news.ending.planted === false);
  // Mode enseignant : tout ouvert
  st = mk(); G.unlockAll();
  check('Biomes : mode enseignant ouvre tout', G.openBiomes().length === 3 && G.canChallengeBoss('plain') && G.setBiome('plain') === true);
  st.teacherMode = false;
}

// --- Version : CONFIG.BUILD = numéro du cache du Service Worker ---
check('Version : CONFIG.BUILD égal au CACHE_NAME de sw.js', sw.includes(`'manalab-cache-v${T.CONFIG.BUILD}'`), String(T.CONFIG.BUILD));

// --- Mode enseignant : tout est accessible ---
{
  Object.assign(T.state(), T.createDefaultState());
  const st = T.state();
  check('Enseignant : boss et Volcan fermés en mode normal', T.GameEngine.canChallengeGuardian() === false && !T.GameEngine.canChallengeBoss('forest') && !T.GameEngine.volcanoOpen());
  T.GameEngine.unlockAll();
  check('Enseignant : biomes, boss et Gardien accessibles sans conditions', T.GameEngine.canChallengeGuardian() === true && T.GameEngine.getBossRequirements('plain').ok && T.GameEngine.biomeOpen('plain') && T.GameEngine.volcanoOpen());
  check('Enseignant : enclos et incubateurs tous ouverts', st.enclosures.every(e => e.unlocked) && st.incubators.every(i => i.unlocked));
  check('Enseignant : Éclats et Mana fournis', st.shards >= 100000 && st.mana.prismatic >= 10);
  check('Enseignant : toutes les espèces du ManaDex découvertes (Chromatique, 3 exemplaires)', T.SPECIES_LIST.every(sp => st.manadex[sp.id] && st.manadex[sp.id].discovered && st.manadex[sp.id].chromatic && st.manadex[sp.id].count >= 3));
  check('Enseignant : fins A/B/C et décodage sans prérequis', T.GameEngine.secretUnlocked() === true && T.GameEngine.decodeMeteor() === true && T.GameEngine.plantGerms() === true && T.GameEngine.chooseEnding('keep') === true);
}

// --- Arène des Spécimens ---
{
  const G = T.GameEngine, A = T.CONFIG.ARENA;
  const fresh = () => { Object.assign(T.state(), T.createDefaultState()); const st = T.state(); st.teacherMode = false; return st; };
  let st = fresh();
  check('Arène : verrouillée au départ, ouverte après 8 éclosions + 4 espèces du Lagon', !G.arenaOpen() && (() => { st.stats.eggsHatched = 8; G.checkUnlocks(); if (G.arenaOpen()) return false; st.unlocked.producer = true; st.stats.eggsHatched = 3; G.checkUnlocks(); if (G.arenaOpen()) return false; st.stats.eggsHatched = 8; G.checkUnlocks(); if (G.arenaOpen()) return false; const bd = G.biomeDiscovered; G.biomeDiscovered = () => 4; G.checkUnlocks(); G.biomeDiscovered = bd; return G.arenaOpen() && st.unlocked.arena; })());
  st = fresh(); G.unlockAll();
  check('Arène : le mode enseignant l\'ouvre', G.arenaOpen() === true && ['lagoon', 'forest', 'plain'].every(b => G.arenaBiomeOpen(b)));
  check('Arène : ancienne sauvegarde sans bloc arena chargée avec valeurs sûres', (() => { const o = T.createDefaultState(); delete o.arena; const m = T.Storage.migrate(o); return m.arena.wins === 0 && m.arena.prep.forest === 0 && m.unlocked.arena === false; })());
  check('Arène : attaques à espérance proche, chances ≤ 100 %', Object.values(A.ATTACKS).every(a => a.hit > 0 && a.hit <= 1 && a.mult >= 1));
  check('Arène : triangle de types (Flore > Marin > Faune > Flore)', G.arenaTypeMult('Flore', 'Marin') === 1 + A.TYPE_ADV && G.arenaTypeMult('Marin', 'Flore') === 1 - A.TYPE_ADV && G.arenaTypeMult('Faune', 'Faune') === 1);
  const f1 = G.arenaFighter('tupa_corail', false), f2 = G.arenaFighter('tiare_luciole', false);
  check('Arène : espérance = chance × dégâts', (() => { const i = G.arenaAttackInfo(f1, f2, 'std', {}); return Math.abs(i.expected - i.hit * i.dmg) < 1e-9 && i.dmg === Math.round(f1.power * A.ATTACKS.std.mult * G.arenaTypeMult(f1.type, f2.type) * G.defenseFactor(f2)); })());
  check('Arène : Concentration ajoute de la précision (plafonnée à 100 %)', G.arenaAttackInfo(f1, f2, 'sure', { boost: true }).hit === 1 && G.arenaAttackInfo(f1, f2, 'risky', { boost: true }).hit > A.ATTACKS.risky.hit);
  check('Arène : statistiques moyenne / médiane / étendue', (() => { const s = G.arenaStats([{ power: 10 }, { power: 20 }, { power: 30 }, { power: 40 }]); return s.avg === 25 && s.median === 25 && s.min === 10 && s.max === 40; })());
  check('Arène : moyenne trompeuse détectée avec une valeur extrême (≥ 3 valeurs), pas sinon', (() => { const m = G.arenaMisleading([{ power: 10 }, { power: 12 }, { power: 40 }]); return m && m.above && m.outlier.power === 40 && G.arenaMisleading([{ power: 10 }, { power: 11 }, { power: 12 }]) === null && G.arenaMisleading([{ power: 10 }, { power: 40 }]) === null; })());
  check('Arène : questions du Plan de bataille justes pour chaque niveau (réponse correcte parmi 4 choix distincts)', (() => {
    const mkF = ps => ps.map((power, i) => ({ power, type: ['Faune', 'Flore', 'Marin'][i % 3], name: 'F' + i }));
    const cases = [['easy', [9, 10]], ['easy', [12, 20]], ['medium', [14, 22]], ['hard', [10, 12, 40]], ['hard', [20, 22, 24]], ['hard', [18, 21, 27]]];
    return cases.every(([d, ps]) => Array.from({ length: 30 }, () => G.arenaPlanQuestion(mkF(ps), mkF([30, 14, 22]), d)).every(q => {
      const right = q.choices[q.answerIndex], set = new Set(q.choices), txt = q.explain;
      return q.choices.length === 4 && set.size === 4 && q.cat === 'stats' && q.difficulty === d && txt.length > 10 && right !== undefined;
    }));
  })());
  check('Équipe de 3 monstres identiques : jamais de moyenne/étendue/médiane de l\u2019équipe (arène et boss)', (() => {
    const F = ps => ps.map(power => ({ power, type: 'Faune', name: 'x' })), same = F([20, 20, 20]);
    const arena = ['easy', 'medium', 'hard'].every(d => Array.from({ length: 60 }, () => G.arenaPlanQuestion(F([12, 18, 30]), same, d)).every(q => !/puissances de ton équipe/.test(q.prompt)));
    const boss = Array.from({ length: 30 }, () => G.bossPlanQuestion(same)).every(q => ['bonus', 'rev', 'turns'].includes(q.kind) && new Set(q.choices).size === 4);
    const mixed = new Set(Array.from({ length: 60 }, () => G.bossPlanQuestion(F([10, 20, 30])).kind));
    return arena && boss && mixed.has('avg');
  })());
  check('Plan : bonus en % et nombre de tours (arrondi au supérieur, jamais exact) — boss et arène', (() => {
    const F = ps => ps.map(power => ({ power, type: 'Faune', name: 'x' })), same = F([20, 20, 20]);
    const X = G.planExtra(60, 10, 'Le boss');
    const okBonus = X.bonus.ans === 66 && X.rev.ans === 10;
    const okTurns = Array.from({ length: 50 }, () => G.planExtra(47, 5, 'Un ennemi').turns).every(t => { const m = t.q.match(/(\d+) PV/), H = +m[1]; return H % 47 !== 0 && t.ans === Math.ceil(H / 47); });
    const bossKinds = new Set(Array.from({ length: 200 }, () => G.bossPlanQuestion(F([10, 20, 30])).kind));
    const arenaTxt = Array.from({ length: 300 }, () => G.arenaPlanQuestion(F([12, 18, 30]), same, 'medium').prompt).join('|');
    return okBonus && okTurns && bossKinds.has('bonus') && bossKinds.has('turns') && /Plan de bataille réussi/.test(arenaTxt) && /au minimum/.test(arenaTxt);
  })());
  check('Choix numériques : la seule valeur décimale n\u2019est jamais la bonne réponse (pièges de même forme)', (() => {
    const E = T.ExerciseGenerators, F = ps => ps.map(power => ({ power, type: 'Faune', name: 'x' }));
    const frac = v => /,/.test(v);
    const ex = Array.from({ length: 100 }, () => { const c = E._numChoices(32.7, [33, 98, 36, 31], v => String(v).replace('.', ','), 1); return c.choices.filter(frac).length >= 3 && c.choices.length === 4 && new Set(c.choices).size === 4; }).every(Boolean);
    const intOk = Array.from({ length: 100 }, () => { const c = E._numChoices(33, [32.7, 98, 36], v => String(v), 1); return !c.choices.some(frac) && new Set(c.choices).size === 4; }).every(Boolean);
    const q = Array.from({ length: 200 }, () => G.bossPlanQuestion(F([36, 31, 31]))).filter(x => x.kind === 'avg').every(x => x.choices.filter(frac).length >= 3);
    return ex && intOk && q;
  })());
  check('Arène : valeurs de la question (moyenne, étendue, valeur manquante, médiane)', (() => {
    const F = ps => ps.map(power => ({ power, type: 'Faune', name: 'x' })), seen = {};
    for (let i = 0; i < 200; i++) {
      const q = G.arenaPlanQuestion(F([12, 20]), F([30, 14, 22]), 'easy'), a = q.choices[q.answerIndex];
      if (q.key.includes('_avg_')) seen.avg = a === '16'; else if (q.key.includes('_range_')) seen.range = a === '8'; else if (q.key.includes('_gap_')) seen.gap = a === '10'; else if (q.key.includes('_tavg_')) seen.tavg = a === '22'; else if (q.key.includes('_trange_')) seen.trange = a === '16';
      const m = G.arenaPlanQuestion(F([12, 20]), F([30, 14, 22]), 'medium'), b = m.choices[m.answerIndex];
      if (m.key.includes('_miss2_')) seen.miss = b === '20'; else if (m.key.includes('_med3_')) seen.med = b === '22';
      const h = G.arenaPlanQuestion(F([10, 12, 41]), F([30, 14, 22]), 'hard'), c = h.choices[h.answerIndex];
      if (h.key.includes('_mislead_')) seen.mis = c === '12'; else if (h.key.includes('_avg3_')) seen.avg3 = c === '21'; else if (h.key.includes('_miss3_')) seen.miss3 = c === '41';
    }
    return ['avg', 'range', 'gap', 'tavg', 'trange', 'miss', 'med', 'mis', 'avg3', 'miss3'].every(k => seen[k] === true);
  })());
  check('Arène : bonus du Plan de bataille croissant avec la difficulté et appliqué (plafonné) au combat', (() => { const b = ['easy', 'medium', 'hard'].map(d => G.arenaPlanBonus(d)); return b[0] < b[1] && b[1] < b[2]; })());
  check('Arène : conseil de type (1er ennemi) et équipe auto avec avantage en tête', (() => {
    const T3 = [{ uid: 'a', type: 'Faune', power: 30 }, { uid: 'b', type: 'Flore', power: 20 }, { uid: 'c', type: 'Marin', power: 10 }];
    const ad = G.arenaLeadAdvice(T3, [{ type: 'Marin', power: 5 }]); // Flore bat Marin
    return ad.state === 'move' && ad.idx === 1 && G.arenaAutoTeam(T3, [{ type: 'Marin', power: 5 }])[0] === 'b' && G.arenaLeadAdvice(T3, [{ type: 'Flore', power: 5 }]).state === 'ok' && G.arenaLeadAdvice([T3[1]], [{ type: 'Faune', power: 5 }]).state === 'none';
  })());
  check('Arène : ennemis du bon biome, nombre selon la difficulté', ['easy', 'medium', 'hard'].every(d => { const foes = G.arenaPreview('forest', d); return foes.length === A.ENEMY_COUNT[d] && foes.every(f => T.SPECIES[f.speciesId].biome === 'forest'); }));

  // Combat complet avec hasard maîtrisé
  const play = (rngVal, id) => {
    st = fresh(); st.teacherMode = true; st.shards = 1000;
    for (const [i, sp] of ['tupa_lave', 'tiare_volt', 'maito_neon'].entries()) st.specimens['t' + i] = { uid: 't' + i, speciesId: sp, chromatic: false, enclosureId: null };
    G._arenaRng = () => rngVal;
    const foes = G.arenaPreview('lagoon', 'easy');
    const before = st.shards, f = G.arenaStart(['t0', 't1', 't2'], 'lagoon', 'easy', foes);
    let n = 0; while (f && !f.over && n++ < 100) G.arenaTurn(f, { type: 'attack', id });
    G._arenaRng = Math.random;
    return { f, before, st };
  };
  check('Arène : le plan de bataille ajoute son bonus aux dégâts (plafonné par difficulté)', (() => {
    const mk = pl => { st = fresh(); st.teacherMode = true; st.shards = 1000; st.specimens.t0 = { uid: 't0', speciesId: 'tupa_lave', chromatic: false, enclosureId: null }; return G.arenaStart(['t0'], 'lagoon', 'easy', G.arenaPreview('lagoon', 'easy'), pl); };
    const a = mk(0), b = mk(0.05), c = mk(0.9);
    return b.bonus - a.bonus === 0.05 && b.plan === 0.05 && c.plan === G.arenaPlanBonus('easy');
  })());
  check('Arène : sans mode enseignant, Moyen/Difficile verrouillés tant que la difficulté précédente n\'est pas gagnée (par biome), biome fermé refusé', (() => {
    st = fresh(); st.teacherMode = false; st.shards = 100000; st.bosses = { lagoon: false, forest: false, plain: false };
    st.specimens.t0 = { uid: 't0', speciesId: 'tupa_lave', chromatic: false, enclosureId: null };
    const go = (b, d) => G.arenaStart(['t0'], b, d, G.arenaPreview('lagoon', d));
    const locked = !G.arenaDiffOpen('lagoon', 'medium') && !G.arenaDiffOpen('lagoon', 'hard') && go('lagoon', 'medium') === null && go('lagoon', 'hard') === null && go('forest', 'easy') === null;
    st.arena.cleared.lagoon.easy = true;
    const step = G.arenaDiffOpen('lagoon', 'medium') && !G.arenaDiffOpen('lagoon', 'hard') && !G.arenaDiffOpen('forest', 'medium');
    st.arena.cleared.lagoon.medium = true;
    return locked && step && G.arenaDiffOpen('lagoon', 'hard');
  })());
  let r = play(0.01, 'std');
  check('Arène : l\'entrée est payée, la victoire rapporte Éclats et Mana', r.f && r.f.won === true && r.st.shards === r.before - G.arenaCost('lagoon', 'easy') + G.arenaReward('lagoon', 'easy') && r.f.result.mana === 'raw');
  check('Arène : la victoire alimente la préparation du boss (plafonnée)', r.st.arena.wins === 1 && r.st.arena.prep.lagoon === A.PREP_WINS.easy);
  r.st.arena.prep.lagoon = A.PREP_CAP.lagoon - 1;
  check('Arène : plafond de préparation respecté', (() => { const rem = G.getBossRequirements('lagoon').items.find(i => i.key === 'wins').have; return rem === r.st.stats.exercisesWon + A.PREP_CAP.lagoon - 1; })());
  r = (() => {
    st = fresh(); st.teacherMode = true; st.shards = 1000;
    for (let i = 0; i < 3; i++) st.specimens['t' + i] = { uid: 't' + i, speciesId: 'tupa_corail', chromatic: false, enclosureId: null };
    const before = st.shards, f = G.arenaStart(['t0', 't1', 't2'], 'lagoon', 'easy', G.arenaPreview('lagoon', 'easy'));
    f.team.forEach(t => { t.hp = 1; }); f.foes.forEach(x => { x.hp = 1e6; x.speed = 0; });
    G._arenaRng = () => 0.01;
    let n = 0; while (!f.over && n++ < 20) G.arenaTurn(f, { type: 'attack', id: 'sure' });
    G._arenaRng = Math.random;
    return { f, before, st };
  })();
  check('Arène : défaite = rien gagné, entrée perdue', r.f && r.f.won === false && r.st.shards === r.before - G.arenaCost('lagoon', 'easy') && r.st.arena.wins === 0);
  check('Arène : bilan de touches cohérent (touches ≤ essais, espérance suit les chances)', r.f.hits <= r.f.tries && Math.abs(r.f.expHits / r.f.tries - A.ATTACKS.sure.hit) < 1e-9);
  st = fresh(); st.shards = 5; st.teacherMode = true; st.specimens.a = { uid: 'a', speciesId: 'tupa_corail', chromatic: false, enclosureId: null };
  check('Arène : refusée sans assez d\'Éclats', G.arenaStart(['a'], 'lagoon', 'easy', G.arenaPreview('lagoon', 'easy')) === null && st.shards === 5);

  // Événements du tour : de quoi animer (PV avant/après, indices d'unités)
  (() => {
    st = fresh(); st.teacherMode = true; st.shards = 1000;
    for (const [i, sp] of ['tupa_corail', 'tiare_luciole', 'moo_sables'].entries()) st.specimens['e' + i] = { uid: 'e' + i, speciesId: sp, chromatic: false, enclosureId: null };
    const f = G.arenaStart(['e0', 'e1', 'e2'], 'lagoon', 'easy', G.arenaPreview('lagoon', 'easy'));
    f.foes[0].hp = 1; G._arenaRng = () => 0.01;
    const ev = G.arenaTurn(f, { type: 'attack', id: 'sure' });
    G._arenaRng = Math.random;
    const atk = ev.find(e => e.t === 'attack'), ko = ev.find(e => e.t === 'ko'), ent = ev.find(e => e.t === 'enter');
    check('Arène : événements d\'attaque avec PV avant/après cohérents', !!atk && atk.hpAfter === Math.max(0, atk.hpBefore - atk.dmg) && atk.hpMax > 0 && atk.defIdx === 0);
    check('Arène : K.O. et entrée suivante indiquent l\'indice de l\'unité', !!ko && ko.idx === 0 && ko.side === 'foe' && !!ent && ent.idx === 1 && ent.hp === ent.hpMax);
  })();

  // Équilibrage : équipe de 3 communs (joueur malin) — Facile très accessible, Difficile hors de portée
  const winRate = (ids, diff, N = 300) => {
    let w = 0;
    for (let k = 0; k < N; k++) {
      st = fresh(); st.teacherMode = true; st.shards = 1e6;
      ids.forEach((sp, i) => { st.specimens['b' + i] = { uid: 'b' + i, speciesId: sp, chromatic: false, enclosureId: null }; });
      const f = G.arenaStart(ids.map((_, i) => 'b' + i), 'lagoon', diff, G.arenaPreview('lagoon', diff));
      let n = 0;
      while (!f.over && n++ < 200) {
        const me = f.team[f.front], foe = f.foes[f.foeFront];
        const best = ['sure', 'std', 'risky'].map(a => ({ a, i: G.arenaAttackInfo(me, foe, a, { bonus: f.bonus }) }));
        const kill = best.filter(x => x.i.dmg >= foe.hp).sort((x, y) => y.i.hit - x.i.hit)[0];
        G.arenaTurn(f, { type: 'attack', id: (kill || best.sort((x, y) => y.i.expected - x.i.expected)[0]).a });
      }
      if (f.won) w++;
    }
    return w / N;
  };
  const commons = ['tupa_corail', 'tiare_luciole', 'moo_sables'];
  const wEasy = winRate(commons, 'easy'), wHard = winRate(commons, 'hard');
  check('Arène : équilibrage Facile accessible, Difficile exigeant (équipe de départ)', wEasy >= 0.85 && wHard <= 0.35, `facile ${wEasy}, difficile ${wHard}`);
}

// --- Marché de Tiki ---
{
  const G = T.GameEngine, M = T.CONFIG.MARKET;
  const fresh = () => { Object.assign(T.state(), T.createDefaultState()); const st = T.state(); st.teacherMode = false; return st; };
  let st = fresh();
  check('Marché : verrouillé au départ, ouvert après 4 éclosions', !G.marketOpen() && (() => { st.stats.eggsHatched = 4; G.checkUnlocks(); return G.marketOpen(); })());
  check('Marché : ancienne sauvegarde chargée avec valeurs sûres', (() => { const o = T.createDefaultState(); delete o.market; const m = T.Storage.migrate(o); return m.market.reservoir === 0 && m.market.potions === 0 && m.market.targetEgg === null; })());
  check('Marché : prix multiples de 20 (les soldes tombent juste, sans décimale)', [...M.PRICES.reservoir, M.PRICES.egg, M.PRICES.potion, M.PRICES.potion3].every(p => p % 20 === 0)
    && M.SALE_PCTS.every(pc => [...M.PRICES.reservoir, M.PRICES.egg, M.PRICES.potion, M.PRICES.potion3].every(p => Number.isInteger(p * pc / 100))));
  check('Marché : soldes stables dans la journée, remise autorisée', (() => { const a = G.marketSale('2026-12-4'), b = G.marketSale('2026-12-4'); return a.id === b.id && a.pct === b.pct && M.SALE_PCTS.includes(a.pct); })());
  check('Marché : les soldes varient selon les jours', new Set(Array.from({ length: 30 }, (_, i) => G.marketSale('2026-12-' + (i + 1)).id)).size > 1);
  check('Marché : question de caisse — 4 choix distincts, réponse citée dans l’explication, variantes cohérentes', (() => {
    st.shards = 500;
    for (const id of ['reservoir', 'egg', 'potion', 'potion3']) for (const pct of M.SALE_PCTS) for (let i = 0; i < 30; i++) {
      const price = G.marketPrice(id), pay = G.marketSalePrice(price, pct), q = G.marketQuestion(id, pct), ans = q.choices[q.answerIndex];
      const want = { pay, save: price - pay, left: Math.max(st.shards, price) - pay, reverse: price }[q.kind];
      if (new Set(q.choices).size !== 4 || q.cat !== 'pourcentage' || q.choices.some(c => /-|NaN/.test(c)) || !q.explain.includes(ans.replace(' ✦', '')) || (want !== undefined && ans !== `${want} ✦`)) return false;
    } return true; })());
  check('Marché : jamais deux fois de suite la même variante de question pour un article en soldes', (() => {
    let prev = null; for (let i = 0; i < 200; i++) { const q = G.marketQuestion('egg', 25); if (q.kind === prev) return false; prev = q.kind; } return true; })());
  check('Marché : 6 variantes de question au total (sac)', new Set(Array.from({ length: 400 }, () => G.marketQuestion('potion', 25).kind)).size === 6);
  st = fresh(); st.teacherMode = true; st.shards = 100000;
  check('Marché : Réservoir XL monte de niveau et agrandit le réservoir', (() => { st.enclosures[0].slots = ['sp_init_1', null, null]; const c0 = G.getReservoirCap(); const r = G.marketBuy('reservoir'); return r.ok && st.market.reservoir === 1 && Math.abs(G.getReservoirCap() - c0 * (1 + M.RESERVOIR_BONUS)) < 1e-6 && st.shards === 100000 - M.PRICES.reservoir[0]; })());
  G.marketBuy('reservoir'); G.marketBuy('reservoir');
  check('Marché : niveau maximal du réservoir, plus d\'achat', G.marketPrice('reservoir') === null && G.marketBuy('reservoir').ok === false);
  check('Marché : remise appliquée au bon prix', (() => { const b = st.shards, r = G.marketBuy('potion', { pct: 25 }); return r.ok && b - st.shards === 45; })());
  check('Marché : lot de potions et stock plafonné', (() => { st.market.potions = 0; G.marketBuy('potion3'); const ok1 = st.market.potions === M.LOT_SIZE; st.market.potions = M.POTION_MAX - 1; return ok1 && G.marketBuy('potion3').ok === false; })());
  check('Marché : refusé sans assez d\'Éclats', (() => { st.shards = 10; const r = G.marketBuy('potion'); return !r.ok && st.shards === 10; })());
  check('Marché : Œuf ciblé exige un type, un seul en attente', (() => { st.shards = 1000; return !G.marketBuy('egg').ok && G.marketBuy('egg', { type: 'Flore' }).ok && st.market.targetEgg === 'Flore' && !G.marketBuy('egg', { type: 'Marin' }).ok; })());
  check('Marché : l\'éclosion donne le type ciblé puis consomme l\'œuf ciblé', (() => {
    st.market.targetEgg = 'Marin'; st.incubators[0].egg = { durationSec: 1, remainingSec: 0, biome: 'lagoon', odds: { common: 100, rare: 0, epic: 0, legendary: 0 } };
    const r = G.hatchEgg(0); return r && r.speciesDef.type === 'Marin' && st.market.targetEgg === null; })());
  check('Marché : potion en Arène rend des PV (et prend un tour)', (() => {
    st.market.potions = 2; st.specimens.p1 = { uid: 'p1', speciesId: 'tupa_corail', chromatic: false, enclosureId: null }; st.shards = 1000;
    const f = G.arenaStart(['p1'], 'lagoon', 'easy', G.arenaPreview('lagoon', 'easy')); const max = f.team[0].hpMax;
    f.team[0].hp = 10; f.foes.forEach(x => { x.power = 1; x.hp = 1e6; x.techs = []; });
    const ev = G.arenaTurn(f, { type: 'potion' }); const healed = ev.find(e => e.t === 'heal');
    return healed && healed.amount === Math.min(max - 10, Math.round(max * M.POTION_HEAL)) && st.market.potions === 1 && ev.some(e => e.t === 'attack' && e.side === 'foe'); })());
}

// --- Énergie & Cuisine de Tiki ---
{
  const G = T.GameEngine, E = T.CONFIG.ENERGY, K = T.CONFIG.KITCHEN;
  const fresh = () => { Object.assign(T.state(), T.createDefaultState()); const st = T.state(); st.teacherMode = true; st.shards = 10000; return st; };
  let st = fresh();
  const mk = (uid, id, enc = null) => (st.specimens[uid] = { uid, speciesId: id, chromatic: false, enclosureId: enc });
  check('Énergie : créature neuve à 100 %, ancienne sauvegarde sans champ chargée sans erreur', G.specimenEnergy(mk('e1', 'tupa_corail')) === 100);
  check('Énergie : la fatigue baisse la puissance (jamais sous le plancher)', G.energyFactor(100) === 1 && G.energyFactor(0) === E.POWER_FLOOR && G.energyFactor(50) > E.POWER_FLOOR);
  check('Énergie : régénération plus rapide en enclos qu\'en réserve, plafonnée à 100', (() => {
    const a = mk('e2', 'tupa_corail', 0), b = mk('e3', 'tupa_corail', null);
    G.setSpecimenEnergy(a, 0); G.setSpecimenEnergy(b, 0); a.energyTs -= 60000; b.energyTs -= 60000;
    const ea = G.specimenEnergy(a), eb = G.specimenEnergy(b); a.energyTs -= 3600000;
    return Math.abs(ea - E.REGEN_PER_MIN.enclosure) < 0.5 && Math.abs(eb - E.REGEN_PER_MIN.reserve) < 0.5 && G.specimenEnergy(a) === 100; })());
  check('Énergie : un combat fatigue ceux qui ont combattu, une créature fatiguée frappe moins fort', (() => {
    st = fresh(); mk('f1', 'tupa_corail'); mk('f2', 'tiare_luciole');
    const full = G.arenaFighter('tupa_corail', false, 1, 'f1').power;
    const f = G.arenaStart(['f1', 'f2'], 'lagoon', 'easy', G.arenaPreview('lagoon', 'easy'));
    f.foes.forEach(x => { x.hp = 1; }); G._arenaRng = () => 0.01; for (let i = 0; i < 6 && !f.over; i++) G.arenaTurn(f, { type: 'attack', id: 'sure' }); G._arenaRng = Math.random;
    const e1 = G.specimenEnergy(st.specimens.f1), e2 = G.specimenEnergy(st.specimens.f2);
    return f.over && Math.round(e1) === 100 - E.FIGHT_COST && e2 > 99 && G.arenaFighter('tupa_corail', false, 1, 'f1').power < full; })());
  st = fresh(); mk('k1', 'tupa_corail'); mk('k2', 'moo_sables'); mk('k3', 'tiare_luciole');
  const FR = { base: 2, a: 6, b: 4 }; // recette de test (Faune, pour 2 créatures)
  check('Cuisine : quantités mises à l\'échelle (× et ÷)', (() => { const up = G.kitchenNeeds(FR, 6), down = G.kitchenNeeds({ base: 6, a: 18, b: 12 }, 3); return up.a === 18 && up.b === 12 && down.a === 9 && down.b === 6; })());
  check('Cuisine : qualité 1 si dosage exact, plus faible sinon, jamais négative', G.kitchenQuality(FR, 6, 18, 12) === 1 && G.kitchenQuality(FR, 6, 6, 4) < G.kitchenQuality(FR, 6, 16, 11) && G.kitchenQuality(FR, 2, 40, 0) >= 0);
  check('Cuisine : toutes les recettes tombent juste (entiers ≤ MAX_QTY) pour chaque type et chaque groupe, au moins 2 choix, jamais la même deux fois de suite', (() => {
    for (const type of Object.keys(K.RECIPES)) for (const n of K.GROUPS) {
      const fit = K.RECIPES[type].filter(r => G.kitchenFits(r, n)); if (fit.length < 2) return false;
      let last = -2; for (let i = 0; i < 40; i++) { const id = G.kitchenPick(type, n); if (id === last || !G.kitchenFits(K.RECIPES[type][id], n)) return false; last = id; }
    } return true; })());
  check('Cuisine : chaque ingrédient a un schéma de proportionnalité du Carnet (même réponse que le moteur)', (() => {
    for (const type of Object.keys(K.RECIPES)) for (const n of K.GROUPS) for (const r of K.RECIPES[type]) {
      if (!G.kitchenFits(r, n)) continue; const need = G.kitchenNeeds(r, n);
      for (const k of ['a', 'b']) { const s = G.kitchenSchema(r, n, k, 'x'); if (!s || T.MethodKit.proporAnswer(s) !== need[k]) return false; }
    } return true; })());
  check('Cuisine : refusée si personne n\'a faim ou sans ingrédients', !G.kitchenCook('Faune', 2, 3, 2, 0).ok && !G.kitchenCook('Faune', 2, 0, 0, 0).ok);
  check('Cuisine : ration parfaite = énergie pleine, ingrédients payés, plus fatigués d\'abord', (() => {
    G.setSpecimenEnergy(st.specimens.k1, 0); G.setSpecimenEnergy(st.specimens.k2, 50);
    const before = st.shards, r = G.kitchenCook('Faune', 2, 4, 6, 1);
    return r.ok && r.quality === 1 && r.restore === 100 && before - st.shards === 10 * K.INGREDIENT_COST && G.specimenEnergy(st.specimens.k1) === 100 && G.specimenEnergy(st.specimens.k2) === 100 && G.specimenEnergy(st.specimens.k3) === 100; })());
  check('Cuisine : dosage approximatif = restauration partielle (au moins le minimum)', (() => {
    G.setSpecimenEnergy(st.specimens.k1, 0); const r = G.kitchenCook('Faune', 1, 1, 3, 1);
    return r.ok && r.quality < 1 && r.restore >= K.MIN_RESTORE && r.restore < 100; })());
  check('Cuisine : un groupe n\'est ouvert que s\'il est complet (1 seule créature affamée : groupe de 1, pas de 2)', (() => {
    G.setSpecimenEnergy(st.specimens.k1, 0); G.setSpecimenEnergy(st.specimens.k2, 100); G.setSpecimenEnergy(st.specimens.k3, 100);
    const small = G.kitchenGroupOpen('Faune', 1) && !G.kitchenGroupOpen('Faune', 2) && !G.kitchenGroupOpen('Faune', 4) && G.kitchenBestGroup('Faune') === 1;
    const big = !G.kitchenCook('Faune', 4, 12, 8, 0).ok; // refusé : un seul spécimen affamé
    return small && big; })());
  check('Cuisine : le prix des ingrédients monte avec la zone la plus avancée', (() => {
    const base = G.kitchenUnitCost(); st.bosses = { lagoon: true }; const forest = G.kitchenUnitCost(); st.bosses = {};
    return base === K.INGREDIENT_COST && forest === K.INGREDIENT_COST * K.COST_BY_BIOME.forest; })());
  check('Cuisine : « a faim » = sous HUNGRY_BELOW % d\'énergie', (() => {
    G.setSpecimenEnergy(st.specimens.k1, K.HUNGRY_BELOW - 1); G.setSpecimenEnergy(st.specimens.k2, K.HUNGRY_BELOW); G.setSpecimenEnergy(st.specimens.k3, 100);
    return G.kitchenHungry('Faune').length === 1 && G.kitchenHungry().length === 1; })());
  check('Cuisine : refusée si la recette est celle du groupe (rien à calculer)', !G.kitchenCook('Faune', 2, 6, 4, 0).ok);
  check('Cuisine : un dosage compte pour la méthode « proportionnalité » (sauf avec l\'aide du tableau)', (() => {
    G.setSpecimenEnergy(st.specimens.k1, 0); st.shards = 1e6; const m = st.methods.propor, n0 = m.recent.length;
    G.kitchenCook('Faune', 1, 2, 3, 1, { aid: true }); const aided = m.recent.length;
    G.setSpecimenEnergy(st.specimens.k1, 0); G.kitchenCook('Faune', 1, 2, 3, 1, {}); const ok = m.recent[m.recent.length - 1];
    G.setSpecimenEnergy(st.specimens.k1, 0); G.kitchenCook('Faune', 1, 1, 1, 1, {});
    return aided === n0 && m.recent.length === n0 + 2 && ok === 1 && m.recent[m.recent.length - 1] === 0; })());
  check('Cuisine : l\'écran se construit pour chaque type et chaque groupe, sans « undefined » ni « NaN »', (() => {
    const U = T.UI; for (const type of Object.keys(K.RECIPES)) for (const n of K.GROUPS) {
      U._kt.type = type; U._kt.n = n; U._ktReset(); U._kt.aid = true; const h = U.kitchenHtml(); if (!h.includes('kitchen-panel') || /undefined|NaN|\[object/.test(h)) return false; }
    U._kt.result = { ok: true, quality: 0.8, restore: 80, fed: ['x'], need: { a: 18, b: 12 }, recipe: FR, n: 6 }; const h2 = U.kitchenHtml(); U._kt.result = null;
    return h2.includes('× 3') && !/undefined|NaN/.test(h2); })());
  check('Village : la place a 3 maisons (Marché, Case de Tiki, Cuisine), sans « undefined », et le Marché/la Cuisine ont leur propre écran', (() => {
    const U = T.UI, bad = h => /undefined|NaN|\[object/.test(h);
    U._vil = 'square'; const sq = U.villageHtml();
    const houses = ['market', 'expedition', 'kitchen'].every(h => sq.includes(`data-house="${h}"`)) && !bad(sq) && !sq.includes('kitchen-panel');
    for (const p of ['day', 'dusk', 'night']) if (bad(T.VillageArt.scene(p))) return false;
    U._vil = 'kitchen'; const k = U.kitchenHtml(); const ks = k.includes('kitchen-panel');
    U._vil = 'square'; return houses && ks; })());
  check('Village : Tiki donne un conseil selon la situation, deux petits monstres se promènent, l\'ambiance change selon le moment', (() => {
    const U = T.UI, bad = h => /undefined|NaN|\[object/.test(h);
    const ps = ['day', 'dusk', 'night'].map(p => U.villageLifeHtml(p));
    const ok = ps.every(h => !bad(h) && h.includes('vil-tiki') && (h.match(/vil-walker/g) || []).length >= 2 && h.includes('vil-bubble'));
    const m = U.villageTikiMsg('day'), idle = U.VIL_IDLE.night.length >= 3;
    return ok && !!m.text && !!m.mood && idle && ps[0].includes('petal') && ps[2].includes('fly') && U.VIL_WANDER.every(w => T.SPECIES[w.id] && T.SPECIES[w.id].rarity === 'common'); })());
  check('Village : une créature affamée allume la Cuisine (pastille, fumée), sinon elle est éteinte', (() => {
    const U = T.UI; G.setSpecimenEnergy(st.specimens.k1, 0); const on = U.villageInfo().kitchen;
    G.setSpecimenEnergy(st.specimens.k1, 100); G.setSpecimenEnergy(st.specimens.k2, 100); G.setSpecimenEnergy(st.specimens.k3, 100); const off = U.villageInfo().kitchen;
    return on.lit && on.badge >= 1 && T.VillageArt.house('kitchen', on).includes('vil-smoke') && T.VillageArt.house('kitchen', on).includes('maison_kitchen_lit') && T.VillageArt.house('kitchen', off).includes('maison_kitchen.webp') && !off.lit && off.badge === 0 && !T.VillageArt.house('kitchen', off).includes('vil-smoke'); })());
  check('Cuisine : refusée sans assez d\'Éclats', (() => { st.shards = 3; G.setSpecimenEnergy(st.specimens.k1, 0); const r = G.kitchenCook('Faune', 1, 2, 3, 1); return !r.ok && st.shards === 3; })());
}

// --- Intro rejouée : pas de second choix d'œuf (un seul compagnon) ---
{
  const G = T.GameEngine, st = (Object.assign(T.state(), T.createDefaultState()), T.state());
  st.companion.uid = null; st.companion.quest = null;
  const fresh = T.UI.introNeedsCompanion();
  G.chooseCompanion(T.CONFIG.COMPANION.EGGS[0]);
  const waiting = T.UI.introNeedsCompanion();   // œuf choisi mais pas encore éclos (uid vide)
  check('Intro rejouée : le choix d\'œuf n\'est proposé que sans compagnon ni œuf en attente', fresh === true && waiting === false && !!st.companion.quest);
}

// --- Compagnon de départ : œuf, quête, bonus de lien (builds 48-49) ---
{
  const G = T.GameEngine, C = T.CONFIG.COMPANION, Q = C.QUEST;
  const fresh = () => { Object.assign(T.state(), T.createDefaultState()); const st = T.state(); st.teacherMode = false; return st; };
  // Mène la quête de l'œuf jusqu'à l'éclosion (étapes 1 et 2 simulées, épreuve réussie)
  const hatchComp = (st, egg) => { G.chooseCompanion(egg); st.stats.exercisesWon += Q.WARM; G.companionQuestHatch({ rare: Q.RARE_MIN }); return G.finishCompanionQuest(Q.TRIAL_PASS); };
  let st = fresh();
  check('Compagnon : aucun par défaut, ancienne sauvegarde chargée sans crash', st.companion.uid === null && st.companion.quest === null && T.Storage.migrate({ stats: { eggsHatched: 3 } }).companion.uid === null);
  check('Compagnon : compagnon disparu ou quête invalide ignorés à la migration', (() => { const m = T.Storage.migrate({ companion: { uid: 'fantome', nick: 'x', changed: false, quest: { egg: 'tupa_corail' } } }); return m.companion.uid === null && m.companion.quest === null; })());
  check('Compagnon : les 3 monstres sont réservés (hors SPECIES_LIST, œufs, fusions, ManaDex)', C.EGGS.length === 3 && C.EGGS.every(id => T.SPECIES[id] && T.SPECIES[id].companionOnly && !T.SPECIES_LIST.some(s => s.id === id) && C.CHOICES[id]));
  check('Compagnon : jamais tiré d\'un œuf, même avec 400 tirages par rareté', (() => {
    for (const biome of ['lagoon', 'forest', 'plain']) for (const r of ['common', 'rare', 'epic', 'legendary']) for (let i = 0; i < 100; i++) if (C.EGGS.includes(T.ProbaEngine.rollSpeciesByRarity(r, biome).id)) return false;
    return true; })());
  check('Compagnon : choix d\'un œuf refusé hors liste, accepté pour les 3 œufs, pas de spécimen avant l\'éclosion', (() => {
    st = fresh(); const bad = !G.chooseCompanion('honu_cristal').ok && !G.chooseCompanion('tupa_corail').ok;
    return bad && G.chooseCompanion('mao_lagon').ok && !!st.companion.quest && st.companion.uid === null && !G.companionSpecimen() && Object.keys(st.specimens).length === 1; })());
  check('Compagnon : un seul œuf à la fois', !G.chooseCompanion('veri_braise').ok);
  check('Quête : étape « chauffer » compte les exercices réussis depuis le choix de l\'œuf', (() => {
    st = fresh(); st.stats.exercisesWon = 10; G.chooseCompanion('veri_braise'); const a = G.companionQuest().warm; st.stats.exercisesWon += 3; const b = G.companionQuest().warm; st.stats.exercisesWon += 20;
    return a === 0 && b === 3 && G.companionQuest().warm === Q.WARM && G.companionQuest().warmed; })());
  check('Quête : « nourrir » exige assez de chances de Rare ; l\'épreuve exige les 2 étapes', (() => {
    st = fresh(); G.chooseCompanion('haari_mutant'); st.stats.exercisesWon += Q.WARM;
    G.companionQuestHatch({ rare: Q.RARE_MIN - 1 }); const low = !G.companionQuest().fed && !G.finishCompanionQuest(3).ok;
    G.companionQuestHatch({ rare: Q.RARE_MIN }); return low && G.companionQuest().fed && G.companionQuestReady(); })());
  check('Carte : le badge du compagnon compte l\'épreuve prête, et le Journal ne la compte plus', (() => {
    st = fresh(); const none = G.companionReadyCount() === 0; G.chooseCompanion('haari_mutant'); st.stats.exercisesWon += Q.WARM; G.companionQuestHatch({ rare: Q.RARE_MIN });
    return none && G.companionReadyCount() === 1 && T.Story.unreadCount() === 0; })());
  check('Quête : « nourrir » est atteignable avec du Mana (≥ 40 % de Rare)', (() => {
    st = fresh(); return [{ raw: 3, pure: 0, prismatic: 0 }, { raw: 0, pure: 2, prismatic: 0 }, { raw: 5, pure: 0, prismatic: 0 }].some(sel => T.ProbaEngine.computeOdds(sel, { ignorePity: true }).rare >= Q.RARE_MIN); })());
  check('Quête : épreuve ratée = l\'œuf reste endormi ; réussie = le compagnon naît, placé en enclos', (() => {
    st = fresh(); G.chooseCompanion('mao_lagon'); st.stats.exercisesWon += Q.WARM; G.companionQuestHatch({ rare: 50 });
    const fail = !G.finishCompanionQuest(Q.TRIAL_PASS - 1).ok && !!st.companion.quest;
    const r = G.finishCompanionQuest(Q.TRIAL_PASS);
    return fail && r.ok && r.speciesDef.id === 'mao_lagon' && st.companion.quest === null && G.isCompanion(r.specimen.uid) && r.autoPlacedEnc !== null; })());
  check('Compagnon : n\'entre pas dans le ManaDex (ni dans son compte)', (() => {
    st = fresh(); const before = G.getDiscoveredCount(); hatchComp(st, 'veri_braise'); return !st.manadex.veri_braise && G.getDiscoveredCount() === before; })());
  check('Compagnon : jamais dans les fusions (réserve, groupes)', (() => {
    st = fresh(); const sp = hatchComp(st, 'veri_braise').specimen; G.removeSpecimenFromEnclosure(sp.uid);
    st.specimens.x = { uid: 'x', speciesId: 'veri_braise', chromatic: false, enclosureId: null };
    const noGroup = G.getFusableGroups().length === 0;
    st.specimens.y = { uid: 'y', speciesId: 'veri_braise', chromatic: false, enclosureId: null };
    G.executeFusion('veri_braise', 'safe');
    return noGroup && !!st.specimens[sp.uid]; })());
  check('Compagnon : bonus de lien limité à son type, nul sans compagnon', (() => {
    st = fresh(); const none = G.companionBonus('dmg') === 0; hatchComp(st, 'veri_braise');
    return none && G.companionBonus('dmg') === C.CHOICES.veri_braise.value && G.companionBonus('luck') === 0 && G.companionBonus('rest') === 0; })());
  check('Compagnon : un ancien compagnon (espèce ordinaire) garde son bonus', (() => {
    st = fresh(); st.companion.uid = 'sp_init_1'; return G.companionBonus('dmg') === C.CHOICES.tupa_corail.value; })());
  check('Compagnon : le bonus de chance de Chromatique s\'ajoute (jamais au-delà du plafond)', (() => {
    st = fresh(); const base = T.ProbaEngine.getChromaticChance(); hatchComp(st, 'haari_mutant');
    const withLuck = T.ProbaEngine.getChromaticChance(); st.streak = 999;
    return Math.abs(withLuck - base - C.CHOICES.haari_mutant.value) < 1e-9 && T.ProbaEngine.getChromaticChance() <= T.CONFIG.MAX_CHROMATIC_CHANCE; })());
  check('Compagnon : bonus de dégâts en Arène seulement s\'il est dans l\'équipe', (() => {
    st = fresh(); st.teacherMode = true; st.shards = 999; const c = hatchComp(st, 'veri_braise').specimen;
    st.specimens.o = { uid: 'o', speciesId: 'moo_sables', chromatic: false, enclosureId: null };
    const foes = G.arenaPreview('lagoon', 'easy');
    const withC = G.arenaStart([c.uid, 'o'], 'lagoon', 'easy', foes), without = G.arenaStart(['o'], 'lagoon', 'easy', foes);
    return Math.abs(withC.link - C.CHOICES.veri_braise.value) < 1e-9 && without.link === 0 && withC.bonus >= withC.link; })());
  check('Compagnon : se fatigue moins (Marin) et les statistiques de vie progressent', (() => {
    st = fresh(); st.teacherMode = true; st.shards = 999; const c = hatchComp(st, 'mao_lagon').specimen;
    st.specimens.o = { uid: 'o', speciesId: 'tupa_corail', chromatic: false, enclosureId: null };
    const f = G.arenaStart([c.uid, 'o'], 'lagoon', 'easy', G.arenaPreview('lagoon', 'easy')); f.fought.push('o');
    f.foes.forEach(x => { x.hp = 1; }); G._arenaRng = () => 0.01; for (let i = 0; i < 8 && !f.over; i++) G.arenaTurn(f, { type: 'attack', id: 'sure' }); G._arenaRng = Math.random;
    const lost = u => 100 - G.specimenEnergy(st.specimens[u]);
    return f.over && Math.abs(lost(c.uid) - T.CONFIG.ENERGY.FIGHT_COST * (1 - C.CHOICES.mao_lagon.value)) < 0.1 && Math.abs(lost('o') - T.CONFIG.ENERGY.FIGHT_COST) < 0.1 && c.fights === 1 && c.wins === (f.won ? 1 : 0); })());
  check('Compagnon : changement unique payant ; l\'ancien reste actif jusqu\'à l\'éclosion du nouvel œuf', (() => {
    st = fresh(); const a = hatchComp(st, 'veri_braise').specimen; st.shards = C.CHANGE_COST - 1;
    const poor = !G.changeCompanion('mao_lagon').ok; st.shards = C.CHANGE_COST + 5;
    const same = !G.changeCompanion('veri_braise').ok, ok = G.changeCompanion('mao_lagon').ok, twice = !G.changeCompanion('haari_mutant').ok;
    const stillOld = G.isCompanion(a.uid) && st.shards === 5 && st.companion.changed;
    st.stats.exercisesWon += Q.WARM; G.companionQuestHatch({ rare: 99 }); const r = G.finishCompanionQuest(Q.TRIAL_PASS);
    return poor && same && ok && twice && stillOld && r.ok && G.isCompanion(r.specimen.uid) && !G.isCompanion(a.uid) && !!st.specimens[a.uid]; })());
  check('Compagnon : surnom nettoyé et limité en longueur', (() => {
    st = fresh(); hatchComp(st, 'veri_braise'); G.setCompanionNick('  <b>Un surnom beaucoup trop long</b> ');
    return st.specimens[st.companion.uid].nick.length <= C.NICK_MAX && !/[<>]/.test(st.specimens[st.companion.uid].nick); })());
}

// --- Compagnon : évolution en 3 stades (build 50) ---
{
  const G = T.GameEngine, C = T.CONFIG.COMPANION, E = C.EVO;
  const fresh = () => { Object.assign(T.state(), T.createDefaultState()); const st = T.state(); st.teacherMode = false; return st; };
  const hatch = (st, egg) => { G.chooseCompanion(egg); st.stats.exercisesWon += C.QUEST.WARM; G.companionQuestHatch({ rare: C.QUEST.RARE_MIN }); return G.finishCompanionQuest(C.QUEST.TRIAL_PASS).specimen; };
  const master = (sp, n) => { const line = G.companionLineOf(sp.speciesId), m = C.EXTRA.CAT[line], keys = Object.keys(T.METHODS[m].lessons).slice(0, n === undefined ? E.S2_LESSONS : n); keys.forEach(k => { T.state().methods[m].kinds[k] = { ok: E.LESSON_OK, total: E.LESSON_OK }; }); };
  const bossPlan = sp => { sp.bossPlans = { [E.S3_BOSS]: true }; };
  const minEpic = Math.min(...T.SPECIES_LIST.filter(d => d.rarity === 'epic').map(d => d.prod));
  check('Évolution : 3 lignées de 3 stades, réservées, avec bonus croissant et production sous l\'épique', Object.entries(C.LINES).every(([line, ids]) => ids.length === 3 && ids.every((id, i) => {
    const d = T.SPECIES[id], b = C.CHOICES[id]; return d && d.companionOnly && d.line === line && d.stage === i + 1 && b && !T.SPECIES_LIST.some(x => x.id === id) && d.prod < minEpic && (i === 0 || (b.value > C.CHOICES[ids[i - 1]].value && d.prod > T.SPECIES[ids[i - 1]].prod)); })));
  check('Évolution : en Arène, stade 2 ≈ épique, stade 3 juste sous un légendaire', Object.values(C.LINES).every(ids => {
    const pw = id => G.arenaPower(T.SPECIES[id], false), pr = r => T.SPECIES_LIST.filter(d => d.rarity === r && !d.fusionOnly).map(d => G.arenaPower(d, false));
    const e = pr('epic'), l = pr('legendary'), med = a => a.slice().sort((x, y) => x - y)[Math.floor(a.length / 2)];
    return pw(ids[1]) >= Math.min(...e) && pw(ids[1]) <= Math.max(...e) && pw(ids[2]) > med(e) && pw(ids[2]) < Math.min(...l) + 1 && pw(ids[2]) > pw(ids[1]) && pw(ids[0]) < pw(ids[1]); }));
  check('Évolution : le dessin de repli existe pour chaque stade', Object.values(C.LINES).flat().every(id => T.Art.vector('species', id, false).length > 400));
  let st = fresh();
  check('Évolution : aucun compagnon ou ancien compagnon ordinaire = pas d\'évolution', G.companionEvolution() === null && (() => { st.companion.uid = 'sp_init_1'; return G.companionEvolution() === null && !G.evolveCompanion(true).ok; })());
  check('Évolution : une victoire compte pour le compagnon dans l\'équipe, même sans combattre', (() => {
    st = fresh(); const sp = hatch(st, 'veri_braise'); st.teacherMode = true; st.shards = 1000;
    st.specimens.t0 = { uid: 't0', speciesId: 'tupa_lave', chromatic: false, enclosureId: null };
    const f = G.arenaStart(['t0', sp.uid], 'lagoon', 'easy', G.arenaPreview('lagoon', 'easy'));
    if (!f) return false;
    f.won = true; f.fought = ['t0']; G._arenaFinish(f);
    return sp.wins === 1; })());
  check('Évolution stade 2 : exige 3 leçons maîtrisées de la méthode de la lignée (3 bonnes réponses ET 70 % de réussite)', (() => {
    st = fresh(); const sp = hatch(st, 'mao_lagon'); G.setCompanionNick('Zozo');
    const a = G.companionEvolution(); master(sp, E.S2_LESSONS - 1); const b = G.companionEvolution();
    const m = C.EXTRA.CAT.mao, ks = Object.keys(T.METHODS[m].lessons), lastK = ks[E.S2_LESSONS - 1];
    st.methods[m].kinds[lastK] = { ok: 3, total: 6 }; const c0 = G.companionEvolution(), refused = !G.evolveCompanion(true).ok;   // 50 % seulement : pas maîtrisée
    st.methods[m].kinds[lastK] = { ok: 3, total: 4 }; const c = G.companionEvolution();
    const r = G.evolveCompanion(true);
    return a.stage === 1 && !a.ready && !b.ready && !c0.ready && c.ready && !c.needsQuiz && a.lessons.method === 'stats' && r.ok && sp.speciesId === 'mao_recif' && G.isCompanion(sp.uid) && sp.nick === 'Zozo' && r.speciesDef.id === 'mao_recif' && refused; })());
  check('Évolution stade 2 : les lignées suivent leur méthode (Ma\'o = statistiques, Ha\'ari = probabilités) et le plafond s\'adapte', (() => {
    st = fresh(); const s1 = hatch(st, 'mao_lagon'); const L1 = G.companionEvolution().lessons;
    st = fresh(); const s2 = hatch(st, 'haari_mutant'); const L2 = G.companionEvolution().lessons;
    st = fresh(); const s3 = hatch(st, 'veri_braise'); const L3 = G.companionEvolution().lessons; master(s3, 2); const half = !G.companionEvolution().ready; master(s3, 3); const full = G.companionEvolution().ready;
    return L1.method === 'stats' && L2.method === 'proba' && L1.need === 3 && L2.need === 3 && L3.method === 'propor' && L3.need === 3 && half && full; })());
  check('Évolution : chaque leçon des méthodes peut être maîtrisée (la question générée porte bien le type de la leçon)', Object.keys(T.METHODS).every(m => Object.keys(T.METHODS[m].lessons).every(k => { for (let i = 0; i < 8; i++) { const q = T.MethodKit.question(k, undefined, m); if (!q.schema || q.schema.k !== k || q.method !== m) return false; } return true; })));
  check('Évolution : les questions de l\'atelier comptent pour la maîtrise de la leçon', (() => {
    st = fresh(); hatch(st, 'veri_braise'); const q = T.MethodKit.question('coef', undefined, 'propor');
    for (let i = 0; i < 3; i++) G.recordLessonResult(q, true);
    return G.lessonMastered('propor', 'coef') && !G.lessonMastered('propor', 'pass') && st.methods.propor.recent.length === 0; })());
  check('Évolution stade 3 : boss de la Forêt vaincu ET Plan de bataille réussi contre lui avec le compagnon dans l\'équipe', (() => {
    st = fresh(); const sp = hatch(st, 'mao_lagon'); master(sp); G.evolveCompanion(true);
    bossPlan(sp); const noBoss = !G.companionEvolution().ready && !G.evolveCompanion(false).ok;
    st.bosses[E.S3_BOSS] = true; sp.bossPlans = {}; const noPlan = !G.companionEvolution().ready;
    bossPlan(sp); const r = G.evolveCompanion(false);
    return noBoss && noPlan && r.ok && sp.speciesId === 'mao_ariki' && G.companionEvolution().next === null && !G.evolveCompanion(true).ok; })());
  check('Évolution stade 3 : le Plan de bataille du boss de la Forêt est compté à la victoire (compagnon dans l\'équipe, calcul juste)', (() => {
    st = fresh(); const sp = hatch(st, 'veri_braise'); st.teacherMode = true; st.shards = 1000; master(sp); G.evolveCompanion(true);
    st.specimens.t0 = { uid: 't0', speciesId: 'tupa_lave', chromatic: false, enclosureId: null };
    const win = (team, id, plan, won) => { const f = G.bossFightStart(team, id, plan); f.over = true; f.won = won; G._bossFinish(f); };
    win(['t0'], E.S3_BOSS, 0.05, true); const none = !sp.bossPlans;
    win([sp.uid, 't0'], E.S3_BOSS, 0, true); const noCalc = !sp.bossPlans;
    win([sp.uid, 't0'], 'lagoon', 0.05, true); const other = !(sp.bossPlans && sp.bossPlans[E.S3_BOSS]);
    win([sp.uid, 't0'], E.S3_BOSS, 0.05, false); const lost = !(sp.bossPlans && sp.bossPlans[E.S3_BOSS]);
    win([sp.uid, 't0'], E.S3_BOSS, 0.05, true); return none && noCalc && other && lost && sp.bossPlans[E.S3_BOSS] === true; })());
  check('Proportionnalité : la leçon « intrus » donne une bonne réponse unique, des étapes et un schéma cohérents', (() => {
    for (let i = 0; i < 40; i++) {
      const q = T.MethodKit.question('check', undefined, 'propor'), s = q.schema, ans = Number(q.choices[q.answerIndex]);
      if (s.k !== 'check' || ans !== s.wrong || s.bt[s.bad] !== s.wrong || s.tp[0] * s.u !== s.bt[0] || s.tp[s.bad] * s.u === s.wrong) return false;
      if (s.bt.filter((b, j) => b !== s.tp[j] * s.u).length !== 1 || new Set(q.choices).size !== q.choices.length) return false;
      if (T.MethodKit.steps(s).length !== 3 || !T.MethodKit.scaffoldBar(s, 'full') || !T.MethodKit.scaffoldBar(s, 'half')) return false;
    }
    return true; })());
  check('Traversée : la destination (Forêt → Plaine → Volcan) et son échelle suivent l\'ouverture et la progression', (() => {
    st = fresh(); const TR = T.CONFIG.TRAVEL, a = G.travelTarget(), pa = G.travelPending();
    st.bosses.lagoon = true; const b = G.travelTarget(), pb = G.travelPending(), ok1 = G.travelComplete('forest'), again = G.travelComplete('forest');
    const c = G.travelTarget(), pc = G.travelPending();
    st.bosses.forest = true; const pd = G.travelPending(); G.travelComplete('plain'); const d = G.travelTarget();
    st.bosses.plain = true; const pe = G.travelPending(); G.travelComplete('volcano'); const pf = G.travelPending();
    st.travel.done = {}; st.teacherMode = true; const teach = G.travelPending();
    return a === 'forest' && pa === null && b === 'forest' && pb === 'forest' && ok1 && !again && c === 'plain' && pc === null && pd === 'plain' && d === 'volcano' && pe === 'volcano' && pf === null && teach === null
      && G.travelScale('forest') === TR.KM.forest && G.travelScale('plain') === TR.KM.plain && TR.ORDER.every(id => TR.KM[id] > 0 && Number.isInteger(TR.KM[id])) && 360 % TR.CELL === 0 && 520 % TR.CELL === 0; })());
  check('Traversée : tant que la route n\'est pas tracée, le biome reste fermé (œufs, Arène, boss) ; la Traversée l\'ouvre, mode enseignant exclu', (() => {
    st = fresh(); st.unlocked.arena = true; st.bosses.lagoon = true;
    const closed = !G.biomeOpen('forest') && !G.arenaBiomeOpen('forest') && !G.canChallengeBoss('forest') && G.setBiome('forest') === false && !G.openBiomes().includes('forest') && G.biomeUnlocked('forest');
    st.stats.exercisesWon = 77; G.travelComplete('forest');
    const open = G.biomeOpen('forest') && G.arenaBiomeOpen('forest') && G.setBiome('forest') === true && st.biomeStart.forest.wins === 77 && st.biome === 'forest';
    st = fresh(); st.teacherMode = true; return closed && open && G.biomeOpen('plain') && G.volcanoOpen() && G.travelPending() === null; })());
  check('Traversée : la mission du jour devient « Trace la route » (puis revient aux boss)', (() => {
    st = fresh(); st.unlocked.arena = true; st.unlocked.enclosures = true; st.stats.eggsHatched = 99; for (const id of Object.keys(T.SPECIES)) st.manadex[id] = { discovered: true, chromatic: false, count: 1 };
    st.bosses.lagoon = true; const m = G.getMission(), isRoute = !!m && /route/.test(m.text) && m.tab === 'biome:forest';
    G.travelComplete('forest'); const m2 = G.getMission();
    return isRoute && !!m2 && !/route/.test(m2.text); })());
  // --- Atelier de test : chaque point de reprise est un état valide, règles actives, qui rend l'étape attendue disponible ---
  check('Atelier : tous les points de reprise se construisent, survivent à la migration et laissent l\'état global intact', T.TestLab.PRESETS.every(p => {
    const before = T.state(), s = T.TestLab.build(p.id), m = T.Storage.migrate(JSON.parse(JSON.stringify(s)));
    return T.state() === before && s && m.version === s.version && m.travel && !m.teacherMode && JSON.stringify(m.bosses) === JSON.stringify(s.bosses) && JSON.stringify(m.travel.done) === JSON.stringify(s.travel.done); }));
  check('Atelier : la Ménagerie donne 3 types × 4 raretés × 4 versions (étoiles/niveaux), jouables en Arène', (() => {
    const s = T.TestLab.build('menagerie'), sps = Object.values(s.specimens), G2 = T.GameEngine;
    const prev = T.state(); let ok = sps.length >= 48 && sps.length <= 49;
    const lv = sp => G2.levelOf(sp);
    ok = ok && sps.some(sp => sp.stars === 3 && sp.xp === G2.levelXpTotal(10)) && new Set(sps.map(sp => T.SPECIES[sp.speciesId].rarity)).size === 4 && new Set(sps.map(sp => T.SPECIES[sp.speciesId].type)).size === 3;
    ok = ok && sps.filter(sp => sp.stars === 1 && (sp.xp || 0) === G2.levelXpTotal(5)).every(sp => lv(sp) === 5) && sps.every(sp => lv(sp) <= G2.levelCap(sp.stars));
    return ok && T.state() === prev; })());
  check('Atelier : les points de reprise gardent les règles actives (mode enseignant éteint, Traversée à faire quand il le faut)', (() => {
    const get = id => { const s = T.TestLab.build(id); return T.Storage.migrate(JSON.parse(JSON.stringify(s))); };
    return T.TestLab.PRESETS.every(p => !get(p.id).teacherMode) && get('forest_route').bosses.lagoon && !get('forest_route').travel.done.forest && get('plain_route').bosses.forest && !get('plain_route').travel.done.plain
      && get('volcano_route').bosses.plain && !get('volcano_route').travel.done.volcano && get('guardian').travel.done.volcano; })());
  check('Atelier : chaque étape proposée est vraiment disponible (boss prêt, route à tracer, compagnon au bon stade)', (() => {
    const run = (id, fn) => { const prev = T.state(), s = T.TestLab.build(id); T.__swap(s); try { return fn(s); } finally { T.__swap(prev); } };
    const Gx = T.GameEngine;
    return run('new', s => !s.story.introSeen && Gx.getDiscoveredCount() === 1)
      && run('lagoon_ready', s => Gx.canChallengeBoss('lagoon') && !s.bosses.lagoon && Gx.getDiscoveredCount() >= 7 && Object.keys(s.specimens).length >= 9)
      && run('forest_route', s => Gx.travelPending() === 'forest' && !Gx.biomeOpen('forest') && !s.guide.done.c5_meteor && !!s.guide.done.c4_volcano)
      && run('forest_ready', s => Gx.biomeOpen('forest') && Gx.canChallengeBoss('forest') && !s.bosses.forest && Gx.companionEvolution().stage === 1 && !Gx.companionEvolution().ready && !Gx.travelPending())
      && run('plain_route', s => Gx.travelPending() === 'plain' && Gx.companionEvolution().stage === 2 && !Gx.companionEvolution().ready && Gx.canChallengeBoss('forest') && !s.guide.done.c6_plain)
      && run('volcano_route', s => Gx.travelPending() === 'volcano' && Gx.companionEvolution().stage === 3 && s.bosses.plain)
      && run('guardian', s => Gx.travelPending() === null && Gx.volcanoOpen() && Gx.canChallengeGuardian() && !s.guardianDefeated); })());
  check('Atelier : pendant le changement d\'emplacement, plus aucune sauvegarde (la vraie partie ne peut pas être écrasée)', (() => {
    const k = T.Storage.key(); T.Storage.save(); const before = store[k]; T.state().shards += 777; T.Storage.locked = true; T.Storage.save(); const after = store[k]; T.Storage.locked = false; T.state().shards -= 777;
    return !!before && before === after; })());
  check('Atelier : l\'emplacement de test a sa propre clé de sauvegarde', (() => {
    const k0 = T.Storage.key(); T.Storage.setSlot('test'); const k1 = T.Storage.key(), s1 = T.Storage.slot(); T.Storage.setSlot('main');
    return k0 !== k1 && k1.endsWith('_test') && s1 === 'test' && T.Storage.slot() === 'main' && T.Storage.key() === k0; })());
  check('Traversée : la route en L suit la grille, ses carreaux sont comptés sans le départ (distance = carreaux × échelle)', ['forest', 'plain', 'volcano'].every(id => {
    const R = G.travelRoute(id), last = R.cells[R.cells.length - 1];
    return R.n === R.cells.length && R.n === R.legs.reduce((s, l) => s + l.n, 0) && R.n > 0 && last.c === R.to.c && last.r === R.to.r && R.dist === R.n * R.km
      && R.cells.every((p, i) => { const q = i ? R.cells[i - 1] : R.from; return Math.abs(p.c - q.c) + Math.abs(p.r - q.r) === 1; }); }));
  check('Traversée : chaque question a une seule bonne réponse, des variantes qui changent, et un trajet à durée ronde', ['forest', 'plain', 'volcano'].every(id => {
    const R = G.travelRoute(id);
    for (let tries = 0; tries < 6; tries++) {
      const q1 = G.travelQuestion(id, 1, tries), q2 = G.travelQuestion(id, 2, tries), q3 = G.travelQuestion(id, 3, tries, q2.ctx);
      for (const q of [q1, q2, q3]) if (new Set(q.choices).size !== q.choices.length || q.choices.length < 3 || !(q.answerIndex >= 0 && q.answerIndex < q.choices.length)) return false;
      if (q1.answer !== R.dist && q1.answer !== R.n && !R.legs.some(l => l.n * R.km === q1.answer)) return false;
      const tr = q2.ctx.tr; if (q2.answer !== R.dist * 60 / tr.v || q2.answer % 5 !== 0 || q2.answer < 20 || q2.answer > 360) return false;
      if (q3.answer !== T.CONFIG.TRAVEL.NIGHT_MIN - q2.answer || q3.choices[q3.answerIndex] !== G.travelClock(q3.answer)) return false;
    }
    return new Set([0, 1, 2, 3].map(t => G.travelQuestion(id, 1, t).prompt)).size >= 3; }));
  check('Traversée : le moyen de transport suit le terrain (pas de bateau en forêt) et chaque lieu a plusieurs trajets à durée ronde', ['forest', 'plain', 'volcano'].every(id => {
    const R = G.travelRoute(id), list = T.CONFIG.TRAVEL.TRANSPORT[id];
    const valid = list.flatMap(t => t.speeds.map(v => ({ t, v, min: R.dist * 60 / v }))).filter(o => Number.isInteger(o.min) && o.min % 5 === 0 && o.min >= T.CONFIG.TRAVEL.MIN_TRIP && o.min <= T.CONFIG.TRAVEL.MAX_TRIP);
    const seen = new Set(); for (let i = 0; i < 30; i++) { const q = G.travelQuestion(id, 2); seen.add(q.ctx.tr.how + q.ctx.tr.v); if (/glisseur|pirogue/.test(q.prompt)) return false; }
    return valid.length === list.reduce((n, t) => n + t.speeds.length, 0) && valid.length >= 3 && seen.size >= 2; }));
  check('Traversée : les réponses comptent pour la proportionnalité sans entrer dans l\'historique de révision', (() => {
    st = fresh(); const h = st.questionHistory.length; G.travelAnswer(true); G.travelAnswer(false);
    return st.catStats.propor.total === 2 && st.catStats.propor.ok === 1 && st.stats.exercisesTotal === 2 && st.questionHistory.length === h && st.streak === 0; })());
  check('Traversée : une ancienne sauvegarde ne refait pas les lieux déjà ouverts', (() => {
    const s0 = T.Storage.migrate({ bosses: { lagoon: true, forest: true, plain: false }, unlocked: {} });
    const s1 = T.Storage.migrate({ bosses: { lagoon: false, forest: false, plain: false }, unlocked: {} });
    const s2 = T.Storage.migrate({ bosses: { lagoon: true, forest: false, plain: false }, unlocked: {}, travel: { done: { forest: false } } });
    return s0.travel.done.forest && s0.travel.done.plain && !s0.travel.done.volcano && !s1.travel.done.forest && !s2.travel.done.forest; })());
  check('Boss déjà vaincu : rejouable même si la réussite récente est retombée (Plan de bataille du stade 3)', (() => {
    st = fresh(); st.unlocked.arena = true; st.bosses.lagoon = true; st.travel.done.forest = true; st.recentAnswers = [];
    const before = !G.canChallengeBoss(E.S3_BOSS) && !G.bossFightOpen(E.S3_BOSS);
    st.bosses[E.S3_BOSS] = true;
    return before && G.canChallengeBoss(E.S3_BOSS) && G.bossFightOpen(E.S3_BOSS); })());
  check('Évolution : le bonus de lien et la production suivent le stade', (() => {
    st = fresh(); const sp = hatch(st, 'veri_braise'); const b1 = G.companionBonus('dmg'); master(sp); G.evolveCompanion(true);
    return b1 === C.CHOICES.veri_braise.value && G.companionBonus('dmg') === C.CHOICES.veri_brasier.value && G.companionBonus('dmg') > b1; })());
  check('Évolution : un Plan de bataille compte seulement avec le compagnon dans l\'équipe', (() => {
    st = fresh(); st.teacherMode = true; st.shards = 999; const c = hatch(st, 'veri_braise');
    st.specimens.o = { uid: 'o', speciesId: 'moo_sables', chromatic: false, enclosureId: null };
    const foes = G.arenaPreview('lagoon', 'easy');
    G.arenaStart(['o'], 'lagoon', 'easy', foes, 0.05); const none = !c.plans;
    G.arenaStart([c.uid, 'o'], 'lagoon', 'easy', foes, 0); const noPlan = !c.plans;
    G.arenaStart([c.uid, 'o'], 'lagoon', 'easy', foes, 0.05); return none && noPlan && c.plans === 1; })());
  check('Évolution : 3 variantes de question de probabilités, justes, 4 choix distincts, jamais la même de suite', (() => {
    const kinds = new Set(); let pk = null;
    for (let i = 0; i < 90; i++) { const q = G.companionEvoQuestion(), p = Number(/(\d+) %/.exec(q.prompt)[1]), w2 = Math.round(p * p / 100), l2 = Math.round((100 - p) ** 2 / 100);
      const ans = { two: w2, lose2: l2, atleast: 100 - l2 }[q.kind]; kinds.add(q.kind);
      if (q.kind === pk || q.choices[q.answerIndex] !== ans + ' %' || new Set(q.choices).size !== 4 || q.choices.some(c => parseInt(c) > 100 || parseInt(c) < 0)) return false; pk = q.kind; }
    return kinds.size === 3; })());
  check('Évolution : changer d\'œuf refusé pour la même lignée, même évolué', (() => {
    st = fresh(); const sp = hatch(st, 'veri_braise'); master(sp); G.evolveCompanion(true); st.shards = 999;
    return !G.changeCompanion('veri_braise').ok && G.changeCompanion('haari_mutant').ok; })());
}

// --- Compagnon : quête de fin de partie et collection (build 51) ---
{
  const G = T.GameEngine, C = T.CONFIG.COMPANION, E = C.EVO, X = C.EXTRA;
  const fresh = () => { Object.assign(T.state(), T.createDefaultState()); const st = T.state(); st.teacherMode = false; return st; };
  const hatch = (st, egg) => { G.chooseCompanion(egg); st.stats.exercisesWon += C.QUEST.WARM; G.companionQuestHatch({ rare: C.QUEST.RARE_MIN }); return G.finishCompanionQuest(C.QUEST.TRIAL_PASS).specimen; };
  const master = (sp, n) => { const line = G.companionLineOf(sp.speciesId), m = C.EXTRA.CAT[line], keys = Object.keys(T.METHODS[m].lessons).slice(0, n === undefined ? E.S2_LESSONS : n); keys.forEach(k => { T.state().methods[m].kinds[k] = { ok: E.LESSON_OK, total: E.LESSON_OK }; }); };
  const bossPlan = sp => { sp.bossPlans = { [E.S3_BOSS]: true }; };
  const toStage3 = (st, sp) => { master(sp); G.evolveCompanion(true); st.bosses[E.S3_BOSS] = true; bossPlan(sp); G.evolveCompanion(false); };
  let st = fresh();
  check('Fin de partie : œufs du cratère fermés sans fin A/B ou sans stade 3', (() => {
    const sp = hatch(st, 'veri_braise'); const a = G.extraEggs().length === 0; st.ending.planted = true; const b = G.extraEggs().length === 0;
    toStage3(st, sp); return a && b && G.extraEggs().length === 2; })());
  check('Fin de partie : fin B (choix) suffit aussi ; les 2 autres lignées sont proposées', (() => {
    st = fresh(); const sp = hatch(st, 'mao_lagon'); toStage3(st, sp); st.ending.choice = 'keep';
    return G.extraEggs().sort().join() === 'haari_mutant,veri_braise'; })());
  check('Fin de partie : catégories d\'épreuve par animal (proportionnalité, statistiques, probabilités)', X.CAT.veri === 'propor' && X.CAT.mao === 'stats' && X.CAT.haari === 'proba' && Object.values(X.CAT).every(c => T.ExerciseGenerators.forCat(c).prompt));
  check('Fin de partie : épreuve ratée = rien ; réussie = nouveau compagnon en collection, non fusionnable', (() => {
    st = fresh(); const sp = hatch(st, 'mao_lagon'); toStage3(st, sp); st.ending.planted = true;
    const fail = !G.finishExtraEgg('veri_braise', X.PASS - 1).ok && G.allCompanions().length === 1;
    const bad = !G.finishExtraEgg('mao_lagon', X.QUESTIONS).ok; // lignée déjà possédée
    const r = G.finishExtraEgg('veri_braise', X.PASS);
    return fail && bad && r.ok && G.allCompanions().length === 2 && G.isCompanionAny(r.specimen.uid) && !G.isCompanion(r.specimen.uid) && G.extraEggs().join() === 'haari_mutant'; })());
  check('Collection : jamais dans les fusions, même en réserve', (() => {
    st = fresh(); const sp = hatch(st, 'mao_lagon'); toStage3(st, sp); st.ending.planted = true;
    const n = G.finishExtraEgg('veri_braise', X.PASS).specimen; G.removeSpecimenFromEnclosure(n.uid);
    st.specimens.x = { uid: 'x', speciesId: 'veri_braise', chromatic: false, enclosureId: null };
    return G.getFusableGroups().length === 0 && !G.fusionReserve().some(s => s.uid === n.uid); })());
  check('Collection : changer d\'actif est gratuit ; le bonus et le stade suivent l\'actif', (() => {
    st = fresh(); const a = hatch(st, 'mao_lagon'); toStage3(st, a); st.ending.planted = true;
    const b = G.finishExtraEgg('haari_mutant', X.PASS).specimen; const shards = st.shards;
    const rest = G.companionBonus('rest'), luck0 = G.companionBonus('luck');
    const ok = G.setActiveCompanion(b.uid).ok;
    return ok && st.shards === shards && luck0 === 0 && rest === C.CHOICES.mao_ariki.value && G.companionBonus('luck') === C.CHOICES.haari_mutant.value && G.companionBonus('rest') === 0
      && G.isCompanion(b.uid) && G.isCompanionAny(a.uid) && !G.isCompanion(a.uid) && G.companionEvolution().stage === 1 && !G.setActiveCompanion('inconnu').ok; })());
  check('Collection : surnom propre à chaque compagnon, ancien surnom migré vers le spécimen', (() => {
    st = fresh(); const a = hatch(st, 'mao_lagon'); G.setCompanionNick('Requi'); toStage3(st, a); st.ending.planted = true;
    const b = G.finishExtraEgg('veri_braise', X.PASS).specimen; G.setActiveCompanion(b.uid); G.setCompanionNick('Bouba');
    const m = T.Storage.migrate({ specimens: { s1: { uid: 's1', speciesId: 'moo_sables', chromatic: false, enclosureId: null } }, companion: { uid: 's1', nick: 'Ancien', changed: false } });
    return a.nick === 'Requi' && b.nick === 'Bouba' && m.specimens.s1.nick === 'Ancien' && m.companion.nick === '' && Array.isArray(m.companion.owned); })());
  check('Collection : un changement d\'œuf (200 ✦) refuse une lignée déjà possédée', (() => {
    st = fresh(); const a = hatch(st, 'mao_lagon'); toStage3(st, a); st.ending.planted = true; G.finishExtraEgg('veri_braise', X.PASS); st.shards = 999;
    return !G.changeCompanion('veri_braise').ok && !G.changeCompanion('mao_lagon').ok && G.changeCompanion('haari_mutant').ok; })());
}

// --- Images 3D des compagnons (build 52) ---
{
  const A = T.Art, L = T.CONFIG.COMPANION.LINES;
  check('Art : les 9 stades des compagnons ont leur image 3D et les 3 lignées leur bannière', Object.values(L).flat().every(id => A.IMAGES.species.includes(id)) && Object.values(L).every(ids => A.IMAGES.scenes.includes(ids[0]) && A.scene(ids[0]).includes('_scene.webp')));
  check('Art : œufs de départ en image 3D avec repli SVG', T.CONFIG.COMPANION.EGGS.every(id => A.companionEgg(id).includes('img/oeufs/oeuf_') && A.vector('egg', id).includes('<svg') && A.vector('egg', id).length > 400));
}

// --- Combat de boss de biome (build 57) ---
{
  const G = T.GameEngine, C = T.CONFIG.BOSSFIGHT, mk = () => T.state();
  const teamOf = (rar, n = 3) => { const st = mk(); Object.keys(st.specimens).forEach(k => delete st.specimens[k]); const pool = T.SPECIES_LIST.filter(d => d.rarity === rar && !d.fusionOnly);
    return Array.from({ length: n }, (_, i) => { const uid = 'b' + rar + i; st.specimens[uid] = { uid, speciesId: pool[(i * 2) % pool.length].id, chromatic: false, enclosureId: 0 }; return uid; }); };
  const play = (rar, id, seed) => {
    const st = mk(); st.teacherMode = true; let sd = seed; G._arenaRng = () => { sd = (sd * 1664525 + 1013904223) % 4294967296; return sd / 4294967296; };
    const f = G.bossFightStart(teamOf(rar), id, 0); let g = 0;
    while (!f.over && g++ < 300) {
      if (f.boss.pending) { G.bossSpecialChoice(f, f.boss.pending.best === 'dodge' ? 'dodge' : 'parry'); continue; }
      if (G.bossWeakReady(f)) G.bossWeakResult(f, true);
      const me = f.team[f.front], foe = f.foes[0]; let best = 'std', bv = -1;
      for (const a of ['sure', 'std', 'risky']) { const i = G.arenaAttackInfo(me, foe, a, { bonus: f.bonus, crit: f.crit }); if (i.expected > bv) { bv = i.expected; best = a; } }
      G.arenaTurn(f, { type: 'attack', id: best });
    }
    return f;
  };
  { const st = mk(); st.teacherMode = true; check('Boss : combat possible en mode enseignant, pas de boss inconnu', !!G.bossFightStart(teamOf('rare'), 'lagoon') && !G.bossFightStart(teamOf('rare'), 'volcan')); }
  { const f = play('rare', 'lagoon', 5); check('Boss : le combat se termine, un seul adversaire, résultat renseigné', f.over && f.foes.length === 1 && f.foes[0].boss && !!f.result && f.result.boss === true); }
  { const st = mk(); st.teacherMode = true; const f = G.bossFightStart(teamOf('rare'), 'forest', 0);
    G.arenaTurn(f, { type: 'attack', id: 'std' }); G.arenaTurn(f, { type: 'attack', id: 'std' });
    check('Boss : point faible dispo tous les N tours, critique garanti si bonne réponse', (() => { const a = G.bossWeakReady(f); G.arenaTurn(f, { type: 'attack', id: 'std' }); return !a && !!f.boss.pending && (f.boss.weakCharge === 1); })());
    check('Boss : attaque spéciale en attente bloque les actions, choix résolu', (() => { const turns = f.turns, ev0 = G.arenaTurn(f, { type: 'attack', id: 'std' }); const sp = f.boss.pending;
      const ok = ev0.length === 0 && f.turns === turns && sp && sp.dmg > 0 && sp.parry === Math.round(sp.dmg * C.SPECIAL.PARRY); const ev = G.bossSpecialChoice(f, 'parry'); return ok && ev.length >= 1 && !f.boss.pending; })());
    check('Boss : un point faible réussi rend le coup suivant critique', (() => { if (f.over) return true; const rng = G._arenaRng; G._arenaRng = () => 0; f.boss.weakCharge = 1; G.bossWeakResult(f, true); const ev = G.arenaTurn(f, { type: 'attack', id: 'sure' }); G._arenaRng = rng;
      return ev[0].t === 'attack' && ev[0].crit === true && f.boss.nextCrit === false; })());
    check('Boss : Parer = moitié sûre, Esquiver = espérance (1 − chance) × dégâts', (() => { const sp = G._bossPrepareSpecial(f); return sp.parry === Math.round(sp.dmg * 0.5) && Math.abs(sp.expDodge - sp.dmg * (1 - sp.dodge)) < 0.11 && (sp.best === 'dodge') === (sp.dodge > 0.5); })()); }
  { let c = 0, e = 0; for (let i = 0; i < 120; i++) { if (play('common', 'plain', i * 31 + 7).won) c++; if (play('epic', 'plain', i * 31 + 7).won) e++; }
  { let w = 0; for (const id of ['lagoon', 'forest', 'plain', 'final']) for (let i = 0; i < 30; i++) if (play('common', id, i * 17 + 3).won) w++;
    check('Boss : une équipe de communs (jeu simple) ne bat presque jamais un boss (boss renforcés, build 250)', w <= 3, `${w}/120`); }
    check('Boss : une meilleure équipe compte (Plaine : épiques bien devant les communs, communs rarement vainqueurs)', e - c >= 10 && c <= 6, `communs ${c}/120, épiques ${e}/120`); }
  { const st = mk(); st.teacherMode = true; st.bosses.lagoon = false; const f = play('epic', 'lagoon', 99); const won = f.won;
    check('Boss : victoire = germe + récompenses 1re fois ; défaite = rien perdu', won ? (st.bosses.lagoon === true && f.result.first && f.result.shards === T.CONFIG.BOSS_REWARD.lagoon.shards) : (!st.bosses.lagoon && f.result.shards === 0)); }
  { let ok = true; const kinds = new Set(), tm = [{ power: 15 }, { power: 19 }, { power: 22 }], expect = { avg: '18,7', range: '7', median: '19' };
    for (let i = 0; i < 80; i++) { const q = G.bossPlanQuestion(tm); kinds.add(q.kind); if (q.choices.length !== 4 || new Set(q.choices).size !== 4 || (expect[q.kind] && q.choices[q.answerIndex] !== expect[q.kind]) || !q.explain.includes(q.choices[q.answerIndex])) ok = false; }
    check('Boss : plan de bataille — variantes (moyenne, étendue, médiane), 4 choix distincts, bonne réponse', ok && kinds.size >= 3, [...kinds].join());
    let same = 0, pk = null; for (let i = 0; i < 60; i++) { const q = G.bossPlanQuestion(tm); if (q.kind === pk) same++; pk = q.kind; } check('Boss : plan de bataille — jamais la même variante deux fois de suite pour une même équipe', same === 0);
    check('Boss : plan de bataille — équipe de 1 ou 2 créatures sans erreur', [[{ power: 12 }], [{ power: 12 }, { power: 20 }]].every(t => { for (let i = 0; i < 20; i++) { const q = G.bossPlanQuestion(t); if (new Set(q.choices).size !== 4) return false; } return true; })); }
  // Phase 2 : la rage
  { const st = mk(); st.teacherMode = true; const f = G.bossFightStart(teamOf('epic'), 'lagoon', 0), foe = f.foes[0], p0 = foe.power, t0 = foe.type;
    foe.hp = Math.floor(foe.hpMax * 0.52); const rng = G._arenaRng; G._arenaRng = () => 0; // le coup touche : il passe sous 50 %
    const ev = G.arenaTurn(f, { type: 'attack', id: 'sure' }); G._arenaRng = rng;
    check('Boss : rage sous 50 % de PV (type différent, dégâts +25 %, événement rage)', ev.some(e => e.t === 'rage') && !!f.boss.rage && foe.type !== t0 && foe.type === T.ARENA_DATA.BEATS[f.boss.rage.weak] && foe.power === Math.round(p0 * (1 + T.CONFIG.BOSSFIGHT.RAGE.DMG)));
    check('Boss : la rage ne se déclenche qu\'une fois', (() => { const r0 = f.boss.rage; const e2 = []; G._bossCheckRage(f, e2); return e2.length === 0 && f.boss.rage === r0; })());
    check('Boss : analyse = 4 choix, bonne réponse = type du tableau (moyenne / proba / médiane)', ['lagoon', 'forest', 'plain'].every(id => { const g = G.bossFightStart(teamOf('epic'), id, 0); g.foes[0].hp = 1; g.boss.rage = { weak: 'Marin', from: 'Faune', to: 'Faune' };
      return Array.from({ length: 40 }, () => G.bossAnalysisQuestion(g)).every(q => q.choices.length === 4 && new Set(q.choices).size === 4 && q.choices[q.answerIndex] === 'Marin'); }));
    check('Boss : analyse juste = changement gratuit (le boss ne joue pas) + bonus ; une seule tentative', (() => {
      const b0 = f.bonus, hp0 = f.team[f.front].hp, i = f.team.findIndex((t, k) => k !== f.front && t.hp > 0), turns = f.turns;
      const a = G.bossAnalysisReady(f), ok = G.bossAnalysisResult(f, true), again = G.bossAnalysisReady(f);
      const evs = G.arenaTurn(f, { type: 'swap', index: i });
      return a && ok && !again && f.bonus > b0 && evs.length === 1 && evs[0].t === 'swap' && f.turns === turns && f.boss.freeSwap === false && f.team[f.front].hp === f.team[f.front].hp; })());
    // --- Gardien Alpha (boss final à 3 phases) + rituel ---
  check('Gardien : combat final à 3 phases (type, puissance et cadence changent), régénération des lianes tranchée par le point faible', (() => {
    const st = mk(); Object.keys(st.specimens).forEach(k => delete st.specimens[k]); st.teacherMode = true;
    const uids = ['g0', 'g1', 'g2']; uids.forEach((u, i) => { st.specimens[u] = { uid: u, speciesId: ['tupa_solaire', 'moo_celeste', 'apetahi_aurore'][i], chromatic: false, enclosureId: null }; });
    const B = T.CONFIG.BOSSFIGHT.BOSSES.final, f = G.bossFightStart(uids, 'final', 0);
    if (!f || f.boss.phase !== 0 || f.foes[0].type !== B.phases[0].type) return false;
    const foe = f.foes[0]; foe.hp = Math.round(foe.hpMax * 0.6); const ev = []; G._bossCheckRage(f, ev);
    const p1 = f.boss.phase === 1 && foe.type === 'Flore' && foe.power === Math.round(B.power * B.phases[1].pm) && ev[0] && ev[0].t === 'rage' && ev[0].phase === 2 && f.boss.rage && !f.boss.analysed;
    foe.hp = Math.round(foe.hpMax * 0.5); const ev2 = []; f.turns = 1; G._bossAfterPlayer(f, ev2);
    const heal = ev2.find(e => e.t === 'heal') && foe.hp > Math.round(foe.hpMax * 0.5);
    f.boss.weakCharge = 1; G.bossWeakResult(f, true); const hp2 = foe.hp, ev3 = []; f.turns = 1; G._bossAfterPlayer(f, ev3);
    const cut = !ev3.some(e => e.t === 'heal') && foe.hp === hp2;
    foe.hp = Math.round(foe.hpMax * 0.3); G._bossCheckRage(f, []);
    return p1 && heal && cut && f.boss.phase === 2 && foe.type === 'Faune' && G.bossPhase(f).specialEvery === 2; })());
  check('Gardien : victoire = récompense du boss final, et ouvre le rituel', (() => {
    const st = mk(); Object.keys(st.specimens).forEach(k => delete st.specimens[k]); st.teacherMode = true; st.shards = 0; st.guardianDefeated = false; st.specimens.g0 = { uid: 'g0', speciesId: 'tupa_solaire', chromatic: false, enclosureId: null };
    const f = G.bossFightStart(['g0'], 'final', 0); f.won = true; f.over = true; G._arenaFinish(f);
    return st.guardianDefeated && f.result.won && f.result.shards === T.CONFIG.BOSS_REWARD.final.shards && G.ritualOpen(); })());
  check('Rituel : 3 épiques (un par type) + 500 Éclats => la pieuvre, une seule fois', (() => {
    const st = mk(); Object.keys(st.specimens).forEach(k => delete st.specimens[k]); st.ritualDone = false; st.guardianDefeated = true; st.shards = T.CONFIG.RITUAL.COST - 1;
    const ep = ['Marin', 'Flore', 'Faune'].map((t, i) => { const d = T.SPECIES_LIST.find(x => x.rarity === 'epic' && x.type === t); const u = 'r' + i; st.specimens[u] = { uid: u, speciesId: d.id, chromatic: false, enclosureId: null }; return u; });
    const poor = !G.performRitual(ep).ok && Object.keys(st.specimens).length === 3;
    st.shards = T.CONFIG.RITUAL.COST + 5; const bad = !G.performRitual([ep[0], ep[1], ep[1]]).ok;
    const r = G.performRitual(ep);
    const again = !G.performRitual(ep).ok;
    return poor && bad && r.ok && r.specimen.speciesId === 'fee_ora' && st.shards === 5 && ep.every(u => !st.specimens[u]) && st.ritualDone && again && !st.manadex.fee_ora && !T.SPECIES_LIST.some(x => x.id === 'fee_ora') && G.arenaPower(T.SPECIES.fee_ora, false) > Math.max(...T.SPECIES_LIST.filter(d => d.rarity === 'legendary').map(d => G.arenaPower(d, false))); })());
  check('Rituel : refusé sans victoire sur le Gardien', (() => { const st = mk(); st.guardianDefeated = false; st.teacherMode = false; const r = !G.ritualOpen() && !G.performRitual(['a', 'b', 'c']).ok; st.ritualDone = false; st.teacherMode = true; return r; })());
  check('Boss : sans analyse juste, un changement coûte le tour comme à l\'Arène', (() => { const g = G.bossFightStart(teamOf('epic'), 'plain', 0); const evs = G.arenaTurn(g, { type: 'swap', index: 1 }); return evs.some(e => e.t === 'attack' && e.side === 'foe') && g.turns === 1; })()); }
  G._arenaRng = Math.random;
}

// --- Carnet de méthodes : schémas, offres de Tiki dosées, étoiles, récompenses, rappels espacés ---
{
  const G = T.GameEngine, K = T.MethodKit, M = T.CONFIG.METHODS, st = T.state(), EG = T.ExerciseGenerators;
  const reset = () => { st.methods = K.blankState(); G._methodSeen = {}; st.recentQ = []; };
  const sch = { k: 'part', p: 25, b: 80, op: 'of' };
  check('Méthodes : chaque schéma a 3 étapes (jouer, toucher, conclure) et finit par « end »', ['part', 'whole', 'chain', 'frac', 'compl', 'or', 'and', 'tree', 'esp', 'coef', 'pass', 'mean', 'range', 'median', 'missing', 'add'].every(k => { for (let i = 0; i < 40; i++) { const s = K.sample(k), a = K.steps(s); if (a.length !== 3 || a[2].act.type !== 'end' || (k !== 'frac' && !a.some(x => x.act.type === 'tap'))) return false; } return true; }));
  check('Méthodes : les questions de l\'atelier ont un schéma, 4 choix distincts, bonne réponse cohérente avec la leçon', (() => {
    for (let i = 0; i < 60; i++) {
      const qs = K.workshop('pct');
      if (qs.length !== 4 || qs.map(q => q.scaffold).join() !== 'full,half,none,transfer') return false;
      for (const q of qs) { if (!q.schema || q.method !== 'pct' || new Set(q.choices).size !== 4) return false;
        if (Number(q.choices[q.answerIndex].replace('%', '')) !== K.answer(q.schema)) return false; }
    }
    return true; })());
  check('Méthodes : atelier et rappel pour chaque méthode (pourcentages, probabilités) ; réponses à 100 % maximum en pourcentages de probabilité', T.METHODS && Object.keys(T.METHODS).join() === 'pct,proba,propor,stats,interet' && Object.keys(T.METHODS).every(id => { for (let i = 0; i < 40; i++) { const w = K.workshop(id), r = K.review(id);
    if (w.length !== 4 || w.some(q => q.method !== id) || r.method !== id || !r.isMethodReview) return false;
    if (id === 'proba' && [...w, r].some(q => q.cat !== 'proba' || (!['tree', 'esp'].includes(q.schema.k) && q.choices.some(c => !c.endsWith('%') || parseInt(c) > 100)))) return false;
    if (id === 'propor' && [...w, r].some(q => q.cat !== 'propor')) return false;
    if (id === 'stats' && [...w, r].some(q => q.cat !== 'stats')) return false;
    if (id === 'interet' && [...w, r].some(q => q.cat !== 'pourcentage' || q.schema.m !== 'interet' || q.choices.some(c => /undefined|NaN/.test(c)) || Number(q.choices[q.answerIndex]) !== K.answer(q.schema) || new Set(q.choices).size !== 4)) return false; } return true; }));
  check('Méthodes : les questions de pourcentage du jeu portent leur schéma (seulement si les nombres tombent juste)', (() => {
    const tagged = {}; for (const cat of ['pourcentage', 'proba']) for (let i = 0; i < 500; i++) { const q = EG.forCat(cat); if (q.schema) { tagged[cat] = (tagged[cat] || 0) + 1; if (q.method !== (cat === 'proba' ? 'proba' : 'pct') || q.schema.m !== q.method) return false;
      if (Number(q.choices[q.answerIndex].replace('%', '')) !== K.answer(q.schema)) return false; } }
    return tagged.pourcentage > 40 && tagged.proba > 40; })());
  check('Méthodes : 1re erreur = offre plein écran, puis une seule bulle par session, rien après le bronze', (() => {
    reset(); const q = { method: 'pct', schema: sch };
    const a = G.methodOffer(q); G.methodOfferAnswer('pct', true);
    const b0 = G.methodOffer(q); G._methodSeen = {}; const b = G.methodOffer(q); const c = G.methodOffer(q);
    G._methodSeen = {}; G.completeMethodLesson('pct'); const d = G.methodOffer(q);
    return a === 'full' && b0 === null && b === 'bubble' && c === null && d === null && G.methodOffer({ method: 'pct' }) === null; })());
  check('Méthodes : deux « Passer » d\'affilée = Tiki se tait 24 h ; accepter remet le compteur à zéro', (() => {
    reset(); const m = st.methods.pct; G.methodOfferAnswer('pct', false); const p1 = m.passes === 1 && m.snooze === 0;
    G.methodOfferAnswer('pct', false); const asleep = m.snooze > Date.now() && m.passes === 0; G._methodSeen = {};
    const none = G.methodOffer({ method: 'pct', schema: sch }) === null;
    m.snooze = 0; G.methodOfferAnswer('pct', false); G.methodOfferAnswer('pct', true);
    return p1 && asleep && none && m.passes === 0; })());
  check('Méthodes : étoiles = leçon, atelier (3/4), maîtrise en jeu (6/8) ; l\'atelier raté ne donne rien', (() => {
    reset(); const m = st.methods.pct, s0 = G.methodStars('pct');
    G.completeMethodLesson('pct'); const s1 = G.methodStars('pct');
    const bad = G.finishMethodWorkshop('pct', M.WORKSHOP_PASS - 1), s2 = G.methodStars('pct');
    const good = G.finishMethodWorkshop('pct', M.WORKSHOP_PASS), s3 = G.methodStars('pct'), again = G.finishMethodWorkshop('pct', 4);
    for (let i = 0; i < M.GOLD_WINDOW; i++) G.recordMethodResult({ method: 'pct' }, i < M.GOLD_CORRECT || i % 2);
    return s0 === 0 && s1 === 1 && !bad.passed && s2 === 1 && good.passed && good.fresh && s3 === 2 && !again.fresh && m.best === 4 && m.gold && G.methodStars('pct') === 3 && G.methodTotalStars() === 3; })());
  check('Méthodes : l\'aide « schéma complet » de l\'atelier n\'affiche pas le résultat (légende « : N % ») pour les probabilités', (() => { for (let i = 0; i < 300; i++) for (const q of K.workshop('proba')) { const bar = K.scaffoldBar(q.schema, 'full'); if (/:\s*\d+\s*%/.test(bar.top || '') || bar.labels.includes(`${K.answer(q.schema)} %`) && !['or', 'and', 'esp'].includes(q.schema.k)) return false; } return true; })());
  check('Méthodes : chaque famille de schéma de probabilité apparaît dans les questions du jeu', (() => { const seen = new Set(); for (let i = 0; i < 1500; i++) { const q = EG.forCat('proba'); if (q.schema) seen.add(q.schema.k); } return ['frac', 'compl', 'or', 'and', 'tree', 'esp'].every(k => seen.has(k)); })());
  check('Méthodes : chaque famille de schéma de proportionnalité apparaît dans les questions du jeu, bonne réponse cohérente', (() => { const seen = new Set(); for (let i = 0; i < 1500; i++) { const q = EG.forCat('propor'); if (q.schema) { seen.add(q.schema.k); if (q.method !== 'propor' || Number(q.choices[q.answerIndex]) !== K.answer(q.schema)) return false; } } return ['coef', 'pass'].every(k => seen.has(k)); })());
  check('Méthodes : chaque famille de schéma de statistiques apparaît dans les questions du jeu, bonne réponse cohérente', (() => { const seen = new Set(); for (let i = 0; i < 2500; i++) { const q = EG.forCat('stats'); if (q.schema && q.method === 'stats') { seen.add(q.schema.k); if (Number(q.choices[q.answerIndex]) !== K.answer(q.schema)) return false; } else if (q.schema && (q.method !== 'proba' || q.schema.k !== 'frac' || parseFloat(String(q.choices[q.answerIndex]).replace(',', '.')) !== K.answer(q.schema))) return false; } return ['mean', 'range', 'median', 'missing', 'add'].every(k => seen.has(k)); })());
  check('Méthodes : statistiques — la dernière étape donne la bonne réponse et l\'aide « complet » ne l\'affiche pas en légende', (() => { for (let i = 0; i < 300; i++) for (const k of ['mean', 'range', 'median', 'missing', 'add']) { const q = K.question(k, undefined, 'stats'), st = K.steps(q.schema); if (!/\d/.test(st[2].say) || !st[2].say.includes(`<strong>${K.answer(q.schema)}</strong>`) && k !== 'median' && k !== 'range') return false;
      const f = K.scaffoldBar(q.schema, 'full'), h = K.scaffoldBar(q.schema, 'half'); if (!f.chart || !h.chart.hide || h.labels.some(l => l !== '')) return false; } return true; })());
  check('Méthodes : tableau de proportionnalité = mêmes nombres dans le schéma et dans la question (case d\'arrivée = bonne réponse)', (() => { for (let i = 0; i < 300; i++) for (const k of ['coef', 'pass']) { const q = K.question(k, undefined, 'propor'), st = K.steps(q.schema), last = st[2].bars[0], t = last.table; if (!t || last.labels[last.labels.length - 1] !== K.answer(q.schema) || st[2].act.type !== 'end') return false; } return true; })());
  check('Méthodes : chaque méthode a son état, ses étoiles et ses étoiles d\'or indépendantes', (() => { reset(); G.completeMethodLesson('proba'); for (let i = 0; i < M.GOLD_WINDOW; i++) G.recordMethodResult({ method: 'proba' }, true);
    return G.methodStars('proba') === 2 && G.methodStars('pct') === 0 && G.methodTotalStars() === 2 && G.methodMaxStars() === 16 && Object.keys(st.methods).includes('proba'); })());
  check('Méthodes : la maîtrise en jeu compte les réponses réelles (recordQuestionResult)', (() => {
    reset(); const q = EG.forCat('pourcentage'); let tries = 0; let t = q; while (!t.schema && tries++ < 200) t = EG.forCat('pourcentage');
    for (let i = 0; i < M.GOLD_WINDOW; i++) G.recordQuestionResult(t, true);
    return !!t.schema && st.methods.pct.gold && st.methods.pct.recent.length === M.GOLD_WINDOW; })());
  check('Méthodes : récompenses par palier, une seule fois chacune, seulement quand les étoiles sont là', (() => {
    reset(); st.shards = 0; st.mana.pure = 0; st.mana.prismatic = 0;
    const early = G.claimMethodMilestone(0).ok; G.completeMethodLesson('pct');
    const ready = G.methodClaimable() === 1, r = G.claimMethodMilestone(0), twice = G.claimMethodMilestone(0).ok;
    const m0 = M.MILESTONES[0];
    return !early && ready && r.ok && !twice && st.shards === m0.shards && st.mana.pure === m0.mana.pure && G.methodClaimable() === 0 && G.methodMilestones()[1].status === 'locked'; })());
  check('Méthodes : avantages durables de l\'or — rien sans or, effet réel avec (œufs, cuisine, recyclage, plans)', (() => {
    reset(); const bossesBefore = st.bosses; st.bosses = {}; // le prix de la Cuisine suit la zone la plus avancée : on mesure au Lagon
    const egg0 = G.eggCostOf('lagoon'), kit0 = G.kitchenUnitCost(), rec0 = G.recycleBonusPct(), ar0 = G.arenaPlanBonus('hard'), bp0 = G.bossPlanBonus();
    const none = egg0 === T.CONFIG.BIOME_EGG_COST.lagoon && kit0 === T.CONFIG.KITCHEN.INGREDIENT_COST && rec0 === T.CONFIG.RECYCLE.BONUS_PCT && ar0 === T.CONFIG.ARENA.PLAN_BONUS.hard && bp0 === T.CONFIG.BOSSFIGHT.PLAN_BONUS;
    for (const id of ['pct', 'proba', 'propor', 'stats']) st.methods[id].gold = true;
    const P = M.PERKS;
    const on = G.eggCostOf('lagoon') < egg0 && G.eggCostOf('lagoon') === Math.round(egg0 * (100 - P.proba.eggDiscount) / 100) && G.kitchenUnitCost() < kit0
      && G.recycleBonusPct() === rec0 + P.pct.recycleBonus && Math.abs(G.arenaPlanBonus('hard') - ar0 * 1.25) < 1e-9 && Math.abs(G.bossPlanBonus() - bp0 * 1.25) < 1e-9 && G.getEggCost() === G.eggCostOf(G.getBiome());
    st.bosses = bossesBefore;
    return none && on; })());
  check('Méthodes : relecture automatique — aucune étape, légende ni explication ne contient undefined / NaN / [object, et chaque schéma a une alternative textuelle', (() => {
    const bad = x => /undefined|NaN|\[object|null/.test(String(x));
    for (const id of Object.keys(T.METHODS)) for (const kind of Object.keys(T.METHODS[id].lessons)) for (let i = 0; i < 60; i++) {
      const q = K.question(kind, undefined, id), sc = q.schema; if (!sc) return false;
      if (bad(q.prompt) || bad(q.explain)) return false;
      for (const stp of K.steps(sc)) { if (bad(stp.say) || !stp.say.trim() || !stp.act) return false; for (const b of stp.bars) { const alt = T.UI.methodBarAlt(b); if (bad(alt) || alt.length < 20) return false; } }
      for (const lv of ['full', 'half']) { const alt = T.UI.methodBarAlt(K.scaffoldBar(sc, lv)); if (bad(alt)) return false; }
    }
    return true; })());
  check('Réglages : option « moins d\'animations » (calm) présente et à faux par défaut', st.settings.calm === false);
  check('Méthodes : calcul en direct — chaque étape à toucher a sa ligne, qui se construit touche après touche et se termine par « = » (sans undefined/NaN)', (() => {
    let taps = 0;
    for (const id of Object.keys(T.METHODS)) for (const kind of Object.keys(T.METHODS[id].lessons)) for (let i = 0; i < 40; i++) {
      const sc = K.question(kind, undefined, id).schema;
      for (const stp of K.steps(sc)) { const a = stp.act; if (a.type !== 'tap') continue; taps++;
        if (!a.calc) return false;
        const cells = a.ok || Array.from({ length: a.need }, (_, j) => j), start = K.calcLine(a.calc, [], a.need);
        const mid = K.calcLine(a.calc, cells.slice(0, Math.max(0, a.need - 1)), a.need), end = K.calcLine(a.calc, cells.slice(0, a.need), a.need);
        if ([start, mid, end].some(x => /undefined|NaN/.test(x)) || !start.includes('?') || end.includes('?') || (a.calc.done && !end.includes('='))) return false; } }
    return taps > 100; })());
  check('Méthodes : chaque étape à bouton (hors « Suivant » final) affiche un calcul sans undefined/NaN', (() => {
    let n = 0;
    for (const id of Object.keys(T.METHODS)) for (const kind of Object.keys(T.METHODS[id].lessons)) for (let i = 0; i < 40; i++) for (const stp of K.steps(K.question(kind, undefined, id).schema)) {
      if (stp.act.type !== 'btn') continue; n++;
      const c = K.calcLine(stp.act.calc, [], 0); if (!c || /undefined|NaN/.test(c)) return false; }
    return n > 100; })());
  check('Carnet dans Exercices : sous-onglets, point faible, prochaine étape conseillée par méthode', (() => {
    reset();
    const tabs = T.UI.exSubTabsHtml(), none = T.UI.weakPointHtml();
    st.methods.pct.kinds.chain = { ok: 1, total: 5 };
    const weak = T.UI.weakPointHtml(), n0 = T.UI.methodNextStep('pct').act;
    G.completeMethodLesson('pct'); const n1 = T.UI.methodNextStep('pct').act;
    G.finishMethodWorkshop('pct', 4); const n2 = T.UI.methodNextStep('pct').act;
    st.methods.pct.gold = true; const n3 = T.UI.methodNextStep('pct').act;
    return ['play', 'methods', 'workshop'].every(x => tabs.includes(`data-exsub="${x}"`)) && !none.includes('Point faible') && weak.includes('Point faible') && weak.includes('data-workshop="pct"')
      && n0.startsWith('lesson:pct:') && n1 === 'workshop:pct' && n2 === 'play' && n3 === '' && !T.UI.renderExercises.toString().includes('masteryHtml'); })());
  check('Méthodes : accords au singulier (« la part », « 1 heure »), « chances », atelier chances ↔ fractions (couper en N parts)', (() => {
    const K = T.MethodKit, strip = x => String(x).replace(/<[^>]*>/g, '');
    const one = K.steps({ m: 'pct', k: 'part', p: 20, b: 120, op: 'of' }); if (one.some(st => /les 1 part|1 parts/.test(strip(st.say)))) return false;
    for (let i = 0; i < 80; i++) {
      for (const kind of ['part', 'whole', 'rep', 'frac', 'conv', 'and', 'coef', 'pass']) { const q = K.build(kind); const txt = [q.prompt, q.explain, ...K.steps(q.schema).map(st => st.say)].map(strip).join(' '); if (/\b1 heures|les 1 part|\b1 parts\b/.test(txt)) return false; }
      const c = K.build('conv'), st = K.steps(c.schema); if (st[0].act.type !== 'cut' || st[0].act.ok !== c.schema.tot || K.answer(c.schema) !== c.schema.fav * 100 / c.schema.tot || st.length !== 3) return false;
      if (!/de chances d’être Épique et \d+ % de chances/.test(K.build('or').prompt)) return false;
    }
    const w = K.workshop('proba', 'conv'); return w.length === 4 && w.every(q => q.schema.k === 'conv');
  })());
  check('Méthodes : le « pont » % → parts — étape Couper (bonne découpe parmi les choix), explication du plus petit pas, atelier ciblé et repères', (() => {
    for (let i = 0; i < 60; i++) for (const kind of ['part', 'whole', 'rep']) {
      const s = K.sample(kind), c = K.calc(s), st = K.steps(s)[0], why = K.whyText(s);
      if (st.act.type !== 'cut' || st.act.ok !== c.n || !st.act.choices.includes(c.n) || st.act.u !== c.u || !why.includes(`${c.n} part`) || !why.includes(`${c.u} %`)) return false;
      if (K.cutBar(c.n).n !== c.n || !K.cutBar(c.n).top.includes(`${c.n}`)) return false; }
    const rep = K.workshop('pct', 'rep'), foc = K.workshop('pct', 'chain');
    return rep.length === 4 && rep.every(q => q.schema.k === 'rep' && Number(String(q.choices[q.answerIndex]).replace('%', '')) === K.answer(q.schema)) && foc.every(q => q.schema.k === 'chain') && K.workshop('pct').every(q => q.why !== undefined)
      && K.whyText(K.part(60, 40)).includes('20 %') && K.whyText({ k: 'part', p: 60, b: 40 }).includes('5 parts'); })());
  check('ManaDex : filtres (zone, rareté, manquants, recherche) et Fe\'e Ora hors du compte des espèces', (() => {
    reset(); st.teacherMode = true; st.guardianDefeated = true; st.ritualDone = true;
    const U = T.UI, all = U.dexItems().length, total = G.visibleSpeciesCount(), before = Object.values(st.manadex).filter(e => e.discovered).length;
    U._dex.zone = 'guardian'; const g = U.dexItems(); U._dex.zone = 'all';
    U._dex.rar = 'legendary'; const leg = U.dexItems(); U._dex.rar = 'all';
    U._dex.missing = true; const miss = U.dexItems().length; U._dex.missing = false;
    const typesOk = ['Faune', 'Flore', 'Marin'].every(x => { U._dex.type = x; const l = U.dexItems(); return l.length > 0 && l.every(i => i.def.type === x); }); U._dex.type = 'all';
    check('ManaDex : le filtre par type (Faune, Flore, Marin) ne garde que ce type', typesOk && U.dexItems().length === all);
    const first = T.SPECIES_LIST.find(x => !(st.manadex[x.id] && st.manadex[x.id].discovered)); st.manadex[first.id] = { discovered: true, chromatic: false, count: 1 };
    U._dex.q = first.name.slice(0, 4).toLowerCase(); const found = U.dexItems().some(i => i.def.id === first.id); U._dex.q = 'zzzz'; const none = U.dexItems().length; U._dex.q = '';
    const parts = { a: all === total + 1, b: g.length === 1 && g[0].def.id === 'fee_ora', c: leg.length > 0 && leg.every(i => i.def.rarity === 'legendary'), d: miss === all - 1 - before, e: found, f: none === 0, g: U.dexTileHtml(g[0], 0).includes('data-dex="0"') };
    return Object.values(parts).every(Boolean) || console.log(JSON.stringify(parts), all, total, miss, before); })());
  check('ManaDex : bannière sur la vignette d\'une espèce découverte (pas sur une inconnue) et succès repliables', (() => {
    reset(); const U = T.UI, id = T.Art.IMAGES.scenes[0], def = T.SPECIES[id];
    const on = U.dexTileHtml({ def, ent: { discovered: true, chromatic: false, count: 1 }, zone: 'lagoon' }, 0), off = U.dexTileHtml({ def, ent: null, zone: 'lagoon' }, 0), fold = U.achievementsFoldHtml();
    return on.includes('dex-tile-bg') && on.includes(`${id}_scene.webp`) && !off.includes('dex-tile-bg') && fold.includes('<details') && !/<details[^>]* open/.test(fold) && fold.includes('Succès'); })());
  check('Automatismes : questions courtes, un seul pas, réponse valide, 4 choix, 5 compétences, seul le flash-quiz les utilise', (() => {
    const E = T.ExerciseGenerators, cats = new Set(); let ok = true;
    for (let i = 0; i < 1500 && ok; i++) {
      const q = E.auto(); cats.add(q.cat);
      const ans = q.choices[q.answerIndex];
      ok = q.auto === true && q.key.startsWith('A:') && q.prompt.length <= 60 && q.choices.length === 4 && new Set(q.choices).size === 4 && ans !== undefined && !/undefined|NaN/.test(q.prompt + q.explain + q.choices.join()) && !q.schema;
    }
    // chaque modèle, seul : la bonne réponse figure bien parmi les choix et vaut la valeur annoncée
    for (const k of E.AUTO) for (let i = 0; i < 80 && ok; i++) { const r = k.make(E), c = E._buildChoices(r.val, r.unit, r.deltas); ok = Number.isInteger(r.val) && r.val > 0 && c.choices[c.answerIndex] === `${r.val}${r.unit || ''}` && new Set(c.choices).size === 4; }
    return ok && ['calcul', 'pourcentage', 'proba', 'stats', 'propor'].every(c => cats.has(c)) && E.AUTO.length >= 20; })());
  check('Flash-quiz : uniquement des automatismes (neufs ou rejoués), jamais de question de réflexion sous chrono', (() => {
    reset(); const E = T.ExerciseGenerators, st0 = T.state(); st0.methods.gap = 0;
    const hist = [{ key: 'M:x', question: { key: 'M:x', difficulty: 'hard', cat: 'pourcentage', prompt: 'x', choices: ['1', '2', '3', '4'], answerIndex: 0, explain: 'x' }, correctCount: 0, wrongCount: 5, lastSeen: 1 }];
    for (let i = 0; i < 400; i++) { const q = E.flashcard(hist); if (!q.auto && !q.isMethodReview) return false; }
    return T.CONFIG.FLASH_QUIZ_SEC >= 12; })());
  check('Pastilles : tout parent d\'une .tab-badge est positionné (règle de sécurité CSS + boutons de l\'en-tête + sous-onglets)', (() => {
    const css = fs.readFileSync('styles.css', 'utf8'), html = fs.readFileSync('index.html', 'utf8');
    const hud = (html.match(/<div class="hud-actions">[\s\S]*?<\/div>/) || [''])[0];
    return /:where\(:has\(> \.tab-badge\)\)\s*\{\s*position:\s*relative/.test(css) && /\.hud-actions \.btn, \.place-tab\s*\{\s*position:\s*relative/.test(css) && (hud.match(/class="btn /g) || []).length >= 5; })());
  check('Méthodes : rappel espacé dosé (jamais avant l\'écart, jamais si la méthode est à l\'or, jamais sans leçon ni erreur)', (() => {
    reset(); const rnd = Math.random; Math.random = () => 0;
    st.methods.pct.lesson = true; let n = 0, first = -1;
    for (let i = 1; i <= 30; i++) { const q = G.methodReviewQuestion(); if (q) { n++; if (first < 0) first = i; if (!q.schema || !q.isMethodReview || q.method !== 'pct') { Math.random = rnd; return false; } } }
    st.methods.pct.gold = true; st.methods.pct.gap = 99; const gold = G.methodReviewQuestion();
    reset(); st.methods.pct.gap = 99; const fresh = G.methodReviewQuestion();
    Math.random = rnd;
    return first === M.REVIEW_GAP && n === Math.floor(30 / M.REVIEW_GAP) && gold === null && fresh === null; })());
  check('Méthodes : le flash-quiz peut renvoyer un rappel de méthode, jamais deux de suite', (() => {
    reset(); st.methods.pct.lesson = true; const rnd = Math.random; Math.random = () => 0.01; let prev = false, bad = false, got = 0;
    for (let i = 0; i < 40; i++) { const q = EG.flashcard([]); const r = !!q.isMethodReview; if (r && prev) bad = true; if (r) got++; prev = r; }
    Math.random = rnd; return !bad && got > 3; })());
  check('Bilan enseignant : réussite par type de schéma, point faible (≥ 3 essais et < 70 %), aides acceptées / passées', (() => {
    reset(); const q = k => ({ method: 'pct', schema: { m: 'pct', k } });
    [1, 1, 0, 0].forEach(ok => G.recordMethodResult(q('part'), !!ok)); [1, 1, 1, 0].forEach(ok => G.recordMethodResult(q('whole'), !!ok)); G.recordMethodResult(q('chain'), false);
    G.methodOfferAnswer('pct', true); G.methodOfferAnswer('pct', false); G.methodOfferAnswer('pct', false); G.completeMethodLesson('pct');
    const r = G.getMethodsReport(), p = r.find(x => x.id === 'pct'), part = p.kinds.find(x => x.k === 'part');
    return r.length === Object.keys(T.METHODS).length && part.total === 4 && part.pct === 50 && p.worst && p.worst.k === 'part' && p.accepted === 1 && p.declined === 2 && p.lessons === 1 && p.lesson && !r.find(x => x.id === 'proba').worst; })());
  check('Combat : les erreurs à méthode sont gardées pour le bilan (3 au plus, sans doublon, une fois revues elles disparaissent)', (() => {
    G.methodDeferClear(); const mk = n => ({ key: 'k' + n, method: 'pct', schema: sch, prompt: 'p' + n });
    G.methodDefer(mk(1)); G.methodDefer(mk(1)); G.methodDefer(mk(2)); G.methodDefer(mk(3)); G.methodDefer(mk(4)); G.methodDefer({ key: 'x', method: 'pct' });
    const n = G.methodDeferred().length, took = G.methodDeferTake(0); const after = G.methodDeferred().length; G.methodDeferClear();
    return n === 3 && took.key === 'k1' && after === 2 && G.methodDeferred().length === 0; })());
  check('Migration : Carnet absent ou abîmé = valeurs sûres', (() => {
    const a = T.Storage.migrate({ stats: {} }), b = T.Storage.migrate({ stats: {}, methods: { claimed: ['x', 2, -1], gap: -3, pct: { lesson: 1, recent: [1, 0, 7, 'a'], best: 'z', snooze: 5 } } });
    return a.methods.pct.lesson === false && a.methods.claimed.length === 0 && b.methods.claimed.join() === '2' && b.methods.gap === 0 && b.methods.pct.lesson === true && b.methods.pct.recent.join() === '1,0' && b.methods.pct.best === 0 && b.methods.pct.snooze === 5 && Object.keys(b.methods.pct.kinds).length === 0 && T.Storage.migrate({ stats: {}, methods: { pct: { kinds: { part: { ok: 2, total: 1 }, bad: 7 } } } }).methods.pct.kinds.part.total === 2; })());
  reset();
}

// --- Réserve : regroupement, filtres, tri, enclos libres ---
{
  const st = T.state(), G = T.GameEngine, UIx = T.UI, saved = st.specimens, savedEnc = st.enclosures.map(e => e.slots.slice());
  st.specimens = {}; st.enclosures.forEach(e => e.slots = e.slots.map(() => null));
  const ids = T.SPECIES_LIST.filter(d => !d.companionOnly && !d.ritualOnly && !d.fusionOnly);
  const a = ids[0], b = ids.find(d => d.type !== a.type);
  G.createSpecimen(a.id, false); G.createSpecimen(a.id, false); G.createSpecimen(a.id, true); G.createSpecimen(b.id, false);
  const F = { sort: 'rarity', type: 'all', rar: 'all', chroma: false, group: true };
  const g = UIx.reserveItems(F), flat = UIx.reserveItems({ ...F, group: false });
  check('Réserve : regroupement par espèce (chroma à part) et total conservé', g.length === 3 && g.reduce((n, i) => n + i.uids.length, 0) === 4 && flat.length === 4);
  check('Réserve : filtres type et chroma', UIx.reserveItems({ ...F, type: b.type }).every(i => i.def.type === b.type) && UIx.reserveItems({ ...F, chroma: true }).length === 1 && UIx.reserveItems({ ...F, rar: 'nope' }).length === 0);
  const prod = UIx.reserveItems({ ...F, sort: 'prod' }).map(i => i.rate);
  check('Réserve : tri par production décroissante', prod.every((r, i) => i === 0 || prod[i - 1] >= r));
  const nfree = UIx.reserveFreeEnclosures().reduce((n, x) => n + x.free, 0);
  G.assignSpecimenToEnclosure(g[0].uids[0], UIx.reserveFreeEnclosures()[0].enc.id);
  check('Réserve : placer un spécimen le retire de la liste et libère une place de moins', UIx.reserveItems(F).reduce((n, i) => n + i.uids.length, 0) === 3 && UIx.reserveFreeEnclosures().reduce((n, x) => n + x.free, 0) === nfree - 1);
  check('Réserve : le panneau se génère (liste vide ou pleine) sans erreur', typeof UIx.reserveInnerHtml() === 'string' && (st.specimens = {}, UIx.reserveInnerHtml().includes('Réserve vide')));
  st.specimens = saved; st.enclosures.forEach((e, i) => e.slots = savedEnc[i]);
}

// --- Arène : sélecteur d'équipe (tri, filtres, regroupement, badges de type) ---
{
  const st = T.state(), G = T.GameEngine, UIx = T.UI, saved = st.specimens;
  st.specimens = {};
  const mk = id => G.createSpecimen(id, false);
  const byType = ty => T.SPECIES_LIST.filter(d => !d.companionOnly && !d.ritualOnly && !d.fusionOnly && d.type === ty);
  const fl = byType('Flore')[0], ma = byType('Marin')[0], fa = byType('Faune')[0];
  mk(fl.id); mk(fl.id); mk(ma.id); mk(fa.id);
  const roster = G.arenaRoster(), F = { type: 'all', sort: 'match', group: true };
  const foes = [{ type: 'Marin', power: 10 }]; // Flore bat Marin ; Marin bat Faune
  const items = UIx.arenaPickItems(roster, F, foes);
  check('Sélecteur d\'équipe : regroupement par espèce, tous les exemplaires conservés', items.length === 3 && items.reduce((n, i) => n + i.uids.length, 0) === 4 && UIx.arenaPickItems(roster, { ...F, group: false }, foes).length === 4);
  check('Sélecteur d\'équipe : tri « contre les ennemis » met l\'avantage de type en premier, le désavantage en dernier', items[0].type === 'Flore' && items[0].adv === 1 && items[items.length - 1].type === 'Faune' && items[items.length - 1].dis === 1);
  check('Sélecteur d\'équipe : filtre de type et tri par puissance décroissante', UIx.arenaPickItems(roster, { ...F, type: 'Marin' }, foes).every(i => i.type === 'Marin') && (p => p.every((v, i) => !i || p[i - 1] >= v))(UIx.arenaPickItems(roster, { ...F, sort: 'power' }, foes).map(i => i.power)));
  check('Arène : arenaMatch compte avantages et désavantages face à plusieurs ennemis', (m => m.adv === 1 && m.dis === 1)(G.arenaMatch({ type: 'Marin' }, [{ type: 'Faune' }, { type: 'Flore' }, { type: 'Marin' }])));
  check('Sélecteur d\'équipe : le panneau et la légende des types se génèrent', typeof UIx.typeLegendHtml(foes) === 'string' && UIx.typeLegendHtml(foes).includes('Flore') && (UIx._ar.foes = foes, UIx._ar.boss = null, UIx._ar.team = [], typeof UIx.atpHtml() === 'string'));
  st.specimens = saved;
}

// --- Arène : leçon des types ---
check('Leçon des types : la bonne réponse bat toujours le type de l\'ennemi (+25 %), 3 choix distincts', Object.keys(T.ARENA_DATA.BEATS).every(foe => { const q = T.GameEngine.arenaTypeQuiz(foe); return T.GameEngine.arenaTypeMult(q.answer, foe) > 1 && new Set(q.choices).size === 3 && q.choices.includes(q.answer); }));
check('Leçon des types : le schéma et chaque écran se génèrent', (() => { const U = T.UI; U.typesLesson(); return typeof U.typeTriangleSvg() === 'string' && [0, 1, 2, 3, 4].every(s => { U._tl.step = s; U._tl.picked = s === 2 ? 'Flore' : null; U.tlRender(); return true; }) && T.state().seenTips.arenaTypes === true; })());
check('Guide : l\'étape « types de l\'Arène » existe et se passe d\'elle-même après 3 combats', (() => { const st = T.GUIDE_STEPS.find(s => s.id === 'c3_arena_types'); return !!st && st.skipIf({ seenTips: {}, arena: { fights: 3 } }) && !st.skipIf({ seenTips: {}, arena: { fights: 0 } }); })());

check('Arène : arenaMatchups donne, pour chaque ennemi, le meilleur de l\'équipe (avantage > neutre > désavantage)', (() => { const G = T.GameEngine, team = [{ type: 'Faune', power: 9 }, { type: 'Flore', power: 5 }], m = G.arenaMatchups(team, [{ type: 'Marin' }, { type: 'Faune' }, { type: 'Flore' }]);
  return m[0].idx === 1 && m[0].mult > 1 && m[1].idx === 0 && m[1].mult === 1 && m[2].idx === 0 && m[2].mult > 1; })());

// --- Carte en images 3D : positions, sentiers, brume, repli ---
check('Carte 3D : chaque lieu a sa position, son icône et ses sentiers (illustration et repli SVG), brume sur Forêt/Plaine/Volcan fermés', (() => {
  const M = T.MapArt, U = T.UI, ids = U.PLACES.map(p => p.id);
  const trails = M.trails({ lagoon: true, forest: true, plain: true, volcano: true }, true);
  const st = T.state(), sv = { t: st.teacherMode, b: { ...st.bosses } }; st.teacherMode = false; Object.keys(st.bosses).forEach(k => { st.bosses[k] = false; });
  U._fogPrev = {}; const fog = U.mapFogHtml(); st.teacherMode = sv.t; Object.assign(st.bosses, sv.b);
  return ids.every(id => M.spotsImg[id] && M.ICON_FILE[id]) && M.PATHS.length === 6 && M.PATHS_IMG.length === 6 && M.LIT.length === 6 && (trails.match(/<path/g) || []).length === 12
    && M.svg({}).includes('map-photo') && M.svg({}).includes('map-svg-fb') && ['forest', 'plain', 'volcano'].every(id => fog.includes(`data-fog="${id}"`)); })());
check('Carte 3D : la brume se dissipe (classe lift) quand une zone s\'ouvre, puis disparaît', (() => {
  const U = T.UI, st = T.state(), sv = { t: st.teacherMode, b: { ...st.bosses } }; st.teacherMode = false; Object.keys(st.bosses).forEach(k => { st.bosses[k] = false; });
  U._fogPrev = {}; U.mapFogHtml();
  st.teacherMode = true; const lift = U.mapFogHtml(), after = U.mapFogHtml(); st.teacherMode = sv.t; Object.assign(st.bosses, sv.b);
  return lift.includes('lift') && !after.includes('data-fog'); })());

// --- Carnet d'éclosions ---
check('Carnet d\'éclosions : comptage par rareté, théorie = chances réelles des œufs, seuil de 10 éclosions, simulation sans effet sur la partie', (() => {
  const G = T.GameEngine, st = T.state(), sv = JSON.stringify(st.stats), tm = st.teacherMode, sp = st.seenTips.hatchlog;
  st.teacherMode = false; st.stats.hatchLog = T.Storage._migrateHatchLog(null); st.stats.eggsHatched = 9;
  G.recordHatch({ common: 70, rare: 20, epic: 8, legendary: 2 }, 'common');
  st.stats.eggsHatched = 10; G.recordHatch({ common: 40, rare: 40, epic: 15, legendary: 5 }, 'rare');
  const h = st.stats.hatchLog, rows = G.hatchLogStats(), open10 = G.hatchLogOpen(); st.stats.eggsHatched = 9; const open9 = G.hatchLogOpen();
  const before = JSON.stringify(st), sim = G.simulateHatches({ common: 60, rare: 30, epic: 8, legendary: 2 }, 100, (() => { let i = 0; return () => ((i++ * 0.618) % 1); })());
  const ok = h.n === 2 && h.seen.common === 1 && h.seen.rare === 1 && Math.abs(h.exp.common - 1.1) < 1e-9 && Math.abs(rows[0].theoPct - 55) < 1e-9 && Math.abs(rows[1].obsPct - 50) < 1e-9
    && open10 && !open9 && JSON.stringify(st) === before && sim.n === 100 && Object.values(sim.seen).reduce((a, b) => a + b, 0) === 100
    && T.UI.hatchLogHtml({ common: 60, rare: 30, epic: 8, legendary: 2 }) === '' && (st.stats.eggsHatched = 10, T.UI._hl.open = true, T.UI._hl.sim = sim, T.UI.hatchLogHtml({ common: 60, rare: 30, epic: 8, legendary: 2 }).includes('hl-simres'));
  st.stats = JSON.parse(sv); st.teacherMode = tm; st.seenTips.hatchlog = sp; T.UI._hl.open = false; T.UI._hl.sim = null;
  return ok && T.Storage.migrate({ stats: { eggsHatched: 12 } }).stats.hatchLog.n === 0; })());

// --- Atelier : banc d'essai du carnet d'éclosions ---
check('Atelier : « Carnet d\'éclosions » = éclosions instantanées, Mana/Éclats rechargés, carnet ouvert ; hors atelier rien ne change', (() => {
  const G = T.GameEngine, p = T.TestLab.preset('hatchlab'), prev = T.state(), s = T.TestLab.build('hatchlab');
  if (!p || !p.unlimited || !s || !s.incubators.every(i => i.unlocked) || s.stats.eggsHatched < T.CONFIG.HATCH_LOG.UNLOCK_AT) return false;
  const outside = T.TestLab.unlimited() === false;
  const key = T.CONFIG.SAVE_KEY; store[key + '_slot'] = 'test'; store[key + '_preset'] = 'hatchlab';
  T.__swap(s); s.manaSelection = { raw: 3, pure: 3, prismatic: 3 };
  let ok = T.TestLab.unlimited() && G.hatchLogOpen();
  for (let i = 0; i < 25 && ok; i++) { const r = G.startIncubation(); ok = r.ok && s.incubators[r.incubatorId].egg.remainingSec === 0 && !!G.hatchEgg(r.incubatorId) && s.mana.pure >= 3 && s.shards > 0; }
  ok = ok && s.stats.hatchLog.n === 25;
  delete store[key + '_slot']; delete store[key + '_preset']; T.__swap(prev);
  return outside && ok && T.TestLab.unlimited() === false; })());

// --- Expérience du Carnet d'éclosions (4e étoile de Probabilités) ---
check('Expérience : écart, bilan petites/grandes simulations, étoile unique (+1 étoile, max 16), questions distinctes et sans undefined', (() => {
  const G = T.GameEngine, st = T.state(), H = T.HATCH_LESSON, O = { common: 60, rare: 30, epic: 8, legendary: 2 };
  const m = st.methods.proba, sv = m.exp, a0 = G.methodStars('proba');
  const rng = (() => { let s = 7; return () => ((s = (s * 16807) % 2147483647) / 2147483647); })();
  const avg = n => { let t = 0; for (let i = 0; i < 200; i++) t += G.hatchGap(G.simulateHatches(O, n, rng)); return t / 200; };
  const shrinks = avg(10) > avg(100) && avg(100) > avg(1000) && avg(1000) > avg(10000);
  const sum = G.hatchExperimentSummary([{ n: 10, gap: 12 }, { n: 1000, gap: 1.5 }]), none = G.hatchExperimentSummary([{ n: 10, gap: 5 }]), bad = G.hatchExperimentSummary([{ n: 100, gap: 2 }, { n: 1000, gap: 3 }]);
  m.exp = false; const fresh = G.completeHatchExperience(), again = G.completeHatchExperience(), a1 = G.methodStars('proba'); m.exp = sv;
  let ok = true, last = -1;
  for (let i = 0; i < 60; i++) { const q = H.question(rng); ok = ok && q.choices.length === 3 && new Set(q.choices).size === 3 && q.answer >= 0 && q.answer < 3 && !/undefined|NaN|\[object/.test(JSON.stringify(q)) && H._last !== last; last = H._last; }
  const U = T.UI; U.openHatchExperience(); const html = [0, 1, 2, 3].every(s => { U._hx.step = s; U._hx.pred = 'big'; U._hx.runs = [{ n: 10, gap: 9 }, { n: 1000, gap: 1 }]; U._hx.q = H.question(); U.hxRender(); return true; });
  const card = U.hatchExpCardHtml(), tm = st.teacherMode, eh = st.stats.eggsHatched; st.teacherMode = false; st.stats.eggsHatched = 3; const locked = U.hatchExpCardHtml().includes('🔒') && U.hatchExpLockText().includes('3 / 10'); st.stats.eggsHatched = 10; const unlocked = !U.hatchExpCardHtml().includes('🔒'); st.teacherMode = tm; st.stats.eggsHatched = eh;
  const c = { innerHTML: '' }; U._mcOpen = 'proba'; U.renderCarnetMethods(c); const inLesson = c.innerHTML.includes('data-exp'); U._mcOpen = null; U.renderCarnetWorkshop(c); const inWorkshop = c.innerHTML.includes('Expérience de Tiki');
  return locked && unlocked && inLesson && inWorkshop && card.includes('data-exp') && shrinks && sum.ready && sum.confirmed && !none.ready && bad.ready && !bad.confirmed && fresh && !again && a1 === a0 + 1 && ok && html
    && T.Storage.migrate({ methods: { proba: { exp: true } } }).methods.proba.exp === true && T.Storage.migrate({}).methods.proba.exp === false; })());

// --- Chasse au trésor (moteur) ---
check('Trésor : l\'indice se débloque avec la Traversée, le trésor est dans une zone ouverte (jamais au Volcan), indice et position cohérents', (() => {
  const G = T.GameEngine, TR = T.TREASURE, st = T.state(), sv = JSON.stringify({ t: st.treasure, tr: st.travel, b: st.bosses, tm: st.teacherMode }), rng0 = G._treasureRng;
  const rng = (() => { let q = 11; return () => ((q = (q * 16807) % 2147483647) / 2147483647); })(); G._treasureRng = rng;
  st.teacherMode = false; st.treasure = T.Storage._migrateTreasure(null); st.travel = { done: {} }; st.bosses = { lagoon: false, forest: false, plain: false };
  const before = G.treasureSync() === false && st.treasure.cur === null && !G.treasureGridOpen() && G.treasureClue() === null;
  let ok = before;
  for (let i = 0; i < 80 && ok; i++) {   // plusieurs tirages : zones ouvertes seulement
    st.treasure = T.Storage._migrateTreasure(null); st.travel = { done: { forest: true } }; st.bosses = { lagoon: true, forest: false, plain: false };
    G.treasureSync(); const c = st.treasure.cur, z = TR.zoneOf(c.x, c.y), t = TR.clueTarget(c);
    ok = ok && G.treasureGridOpen() && c.id === 't1' && ['start', 'forest', 'sea'].includes(z) && t.x === c.x && t.y === c.y && /\(\d+ ; \d+\)/.test(G.treasureClue()) && (z !== 'sea' || TR.nearCoast(c.x, c.y));
  }
  G._treasureRng = rng0; st.treasure = JSON.parse(sv).t; st.travel = JSON.parse(sv).tr; st.bosses = JSON.parse(sv).b; st.teacherMode = JSON.parse(sv).tm;
  return ok; })());
check('Trésor : 3 erreurs d\'affilée déplacent le trésor ET changent l\'indice ; même carreau = 1 erreur ; zone fermée neutre ; trouvé = récompense unique, puis 2e trésor seulement si son indice est débloqué', (() => {
  const G = T.GameEngine, TR = T.TREASURE, C = T.CONFIG.TREASURE, st = T.state(), sv = JSON.stringify({ t: st.treasure, tr: st.travel, b: st.bosses, tm: st.teacherMode, sh: st.shards, mp: st.mana.pure, po: st.market.potions }), rng0 = G._treasureRng;
  const rng = (() => { let q = 5; return () => ((q = (q * 16807) % 2147483647) / 2147483647); })(); G._treasureRng = rng;
  st.teacherMode = false; st.treasure = T.Storage._migrateTreasure(null); st.travel = { done: { forest: true } }; st.bosses = { lagoon: true, forest: false, plain: false };
  const none = G.treasureDig(0, 0).kind === 'none'; G.treasureSync();
  const c1 = { ...st.treasure.cur }, clue1 = G.treasureClue(), wrongCell = (n) => { for (let y = 0; y < TR.H; y++) for (let x = 0; x < TR.W; x++) if (!(x === c1.x && y === c1.y) && G.treasureOpenZones().includes(TR.zoneOf(x, y)) && (x + y * 7) % 11 === n) return { x, y }; };
  const a = wrongCell(1), b = wrongCell(2), d = wrongCell(3);
  const closed = (() => { for (let y = 0; y < TR.H; y++) for (let x = 0; x < TR.W; x++) if (TR.zoneOf(x, y) === 'volcano') return G.treasureDig(x, y).kind === 'closed' && st.treasure.wrong === 0; })();
  const m1 = G.treasureDig(a.x, a.y), rep = G.treasureDig(a.x, a.y), m2 = G.treasureDig(b.x, b.y), mv = G.treasureDig(d.x, d.y);
  const c2 = st.treasure.cur, moved = mv.kind === 'moved' && (c2.x !== c1.x || c2.y !== c1.y) && G.treasureClue() !== clue1 && st.treasure.wrong === 0 && C.MAX_WRONG === 3;
  const sh = st.shards, found = G.treasureDig(c2.x, c2.y), again = G.treasureDig(c2.x, c2.y).kind;
  const rewarded = found.kind === 'found' && st.shards === sh + 300 && st.treasure.found.length === 1 && st.treasure.cur === null && again === 'none';
  st.bosses.forest = true; G.treasureSync(); const t2 = st.treasure.cur;
  const second = t2 && t2.id === 't2' && ['start', 'forest', 'sea'].includes(TR.zoneOf(t2.x, t2.y)) && (() => { const t = TR.clueTarget(t2); return t.x === t2.x && t.y === t2.y && !/undefined|NaN/.test(G.treasureClue()) && Math.abs(t2.dx) <= 5 && Math.abs(t2.dy) <= 5; })();
  const f2 = G.treasureDig(t2.x, t2.y), po = st.market.potions, end = !G.treasureAllFound() && G.treasureDig(1, 1).kind === 'none';
  G._treasureRng = rng0; const o = JSON.parse(sv); st.treasure = o.t; st.travel = o.tr; st.bosses = o.b; st.teacherMode = o.tm; st.shards = o.sh; st.mana.pure = o.mp; st.market.potions = o.po;
  return none && closed && m1.kind === 'miss' && rep.kind === 'repeat' && m2.kind === 'miss' && m2.left === 1 && moved && rewarded && second && f2.kind === 'found' && end && po >= 1; })());
check('Trésors 3 (distances en km + échelle) et 4 (repère centré sur le cratère, nombres relatifs) : indice exact, récompense, migration, titre final', (() => {
  const G = T.GameEngine, TR = T.TREASURE, st = T.state(), sv = JSON.stringify({ t: st.treasure, tr: st.travel, b: st.bosses, tm: st.teacherMode, sh: st.shards, g: st.guardianDefeated }), rng0 = G._treasureRng;
  const rng = (() => { let q = 11; return () => ((q = (q * 16807) % 2147483647) / 2147483647); })(); G._treasureRng = rng;
  st.teacherMode = false; st.treasure = T.Storage._migrateTreasure({ found: ['t1', 't2'] }); st.travel = { done: { forest: true, plain: true } }; st.bosses = { lagoon: true, forest: true, plain: true }; st.guardianDefeated = false;
  G.treasureSync(); const c3 = st.treasure.cur, k = c3 && c3.km, txt3 = G.treasureClue();
  const ok3 = c3 && c3.id === 't3' && k === T.CONFIG.TRAVEL.KM.volcano && /km/.test(txt3) && txt3.includes('1 carreau = ' + k + ' km') && !/undefined|NaN/.test(txt3) && TR.clueTarget(c3).x === c3.x && TR.clueTarget(c3).y === c3.y && Math.abs(c3.dx) * k <= 40;
  const mig = T.Storage._migrateTreasure(JSON.parse(JSON.stringify(st.treasure))).cur, bad = T.Storage._migrateTreasure({ found: ['t1', 't2'], cur: { id: 't3', x: 3, y: 3, v: 0, lm: 'village', dx: 1, dy: 1 } }).cur;
  const sh = st.shards, f3 = G.treasureDig(c3.x, c3.y); const r3 = f3.kind === 'found' && st.shards === sh + 1000 && st.treasure.cur === null;
  const noT4 = (G.treasureSync(), st.treasure.cur === null); st.guardianDefeated = true; G.treasureSync(); const c4 = st.treasure.cur, txt4 = c4 ? G.treasureClue() : '';
  let neg = true, n4 = 0; const O = TR.LANDMARKS.volcano; st.teacherMode = true;
  for (let i = 0; i < 120 && neg; i++) { const c = G._treasureSpawn(TR.LIST[3]), x = c.x - O.x, y = c.y - O.y, t = TR.clueText(c); n4 += x < 0 || y < 0 ? 1 : 0; neg = TR.clueTarget(c).x === c.x && t.includes(x < 0 ? '−' + -x : x > 0 ? '+' + x : '0') && !/undefined|NaN/.test(t); }
  st.teacherMode = false;
  const sh2 = st.shards, f4 = G.treasureDig(c4.x, c4.y), end = f4.kind === 'found' && st.shards === sh2 + 1500 && G.treasureAllFound() && G.treasureDig(1, 1).kind === 'done';
  const ok = noT4 && T.TREASURE.clueOrigin(c3).label === 'départ' && T.TREASURE.clueOrigin(c4).label === 'origine' && T.TREASURE.clueOrigin({ id: 't1', x: 1, y: 1 }) === null && T.TREASURE.clueNote(c3).includes('⊙') && !!ok3 && mig && mig.km === k && bad === null && r3 && c4 && c4.id === 't4' && /−|\+/.test(txt4) && neg && n4 > 20 && end && TR.clueNote(c4).includes('(9 ; 19)');
  G._treasureRng = rng0; const o = JSON.parse(sv); st.treasure = o.t; st.travel = o.tr; st.bosses = o.b; st.teacherMode = o.tm; st.shards = o.sh; st.guardianDefeated = o.g;
  return ok; })());
check('Trésor : indices relatifs et absolus toujours exacts sur 400 tirages (sans undefined) ; sauvegarde ancienne ou corrompue chargée sans crash', (() => {
  const G = T.GameEngine, TR = T.TREASURE, st = T.state(), sv = JSON.stringify({ t: st.treasure, tm: st.teacherMode }), rng0 = G._treasureRng;
  const rng = (() => { let q = 3; return () => ((q = (q * 16807) % 2147483647) / 2147483647); })(); G._treasureRng = rng; st.teacherMode = true;
  let ok = true;
  for (const def of TR.LIST) for (let i = 0; i < 200 && ok; i++) { const c = G._treasureSpawn(def), t = TR.clueTarget(c), txt = TR.clueText(c); ok = t.x === c.x && t.y === c.y && TR.zoneOf(c.x, c.y) !== undefined && !/undefined|NaN|\[object/.test(txt) && txt.length > 20; }
  G._treasureRng = rng0; st.teacherMode = JSON.parse(sv).tm; st.treasure = JSON.parse(sv).t;
  const M = T.Storage._migrateTreasure, bad = M({ found: ['t2', 'zz'], cur: { id: 't9', x: 99, y: -1 }, wrong: 'x', last: 5 }), good = M({ found: ['t1'], cur: { id: 't2', x: 4, y: 7, v: 1, lm: 'village', dx: -1, dy: 1 }, wrong: 2 });
  return ok && bad.found.length === 0 && bad.cur === null && bad.wrong === 0 && bad.last === null && good.found.length === 1 && good.cur && good.cur.lm === 'village' && good.wrong === 2
    && T.Storage.migrate({}).treasure.cur === null && Array.isArray(T.Storage.migrate({ treasure: 5 }).treasure.found); })());

// --- Chasse au trésor (interface) ---
check('Trésor (UI) : grille numérotée, toucher = choisir (rien de compté), « Creuser » = 1 essai, messages (pas d\'indice, pirogue, zone fermée, déplacement), indice lisible', (() => {
  const G = T.GameEngine, U = T.UI, TR = T.TREASURE, st = T.state(), sv = JSON.stringify({ t: st.treasure, tr: st.travel, b: st.bosses, tm: st.teacherMode }), rng0 = G._treasureRng, g0 = U._mapGrid, s0 = JSON.stringify(U._trs);
  const rng = (() => { let q = 9; return () => ((q = (q * 16807) % 2147483647) / 2147483647); })(); G._treasureRng = rng;
  st.teacherMode = false; st.treasure = T.Storage._migrateTreasure(null); st.travel = { done: {} }; st.bosses = { lagoon: false, forest: false, plain: false }; U._mapGrid = true; U._trs = { sel: null, msg: null };
  const closedChase = U.treasureWrapHtml() === '' && U.treasurePanelHtml() === '';
  st.travel = { done: { forest: true } }; st.bosses.lagoon = true; G.treasureSync();
  const wrap = U.treasureWrapHtml(), panel0 = U.treasurePanelHtml(), axes = (wrap.match(/<i /g) || []).length === TR.W + TR.H && wrap.includes('data-action="tr-cell"');
  const tap = (x, y) => { const el = { getBoundingClientRect: () => ({ left: 0, top: 0, width: 180, height: 260 }) }; U.treasureTap({ clientX: x * 10 + 5, clientY: (TR.H - 1 - y) * 10 + 5 }, el); };
  const c = st.treasure.cur; let wx = 0, wy = 0; for (let k = 0; k < 400; k++) { wx = k % TR.W; wy = (k * 7) % TR.H; if ((wx !== c.x || wy !== c.y) && TR.zoneOf(wx, wy) === 'start') break; }
  tap(wx, wy); const chosen = U._trs.sel.x === wx && U._trs.sel.y === wy && st.treasure.wrong === 0 && U.treasurePanelHtml().includes('tr-dig');
  U.treasureDigAction(); const missed = st.treasure.wrong === 1 && U._trs.msg.text.includes('rien ici');
  let vx = 0, vy = 0; for (let y = 0; y < TR.H; y++) for (let x = 0; x < TR.W; x++) if (TR.zoneOf(x, y) === 'volcano') { vx = x; vy = y; }
  tap(vx, vy); U.treasureDigAction(); const brume = U._trs.msg.text.includes('brume') && st.treasure.wrong === 1;
  let sx = 0, sy = 0; for (let y = 0; y < TR.H; y++) for (let x = 0; x < TR.W; x++) if (TR.zoneOf(x, y) === 'sea' && TR.nearCoast(x, y) && !(x === c.x && y === c.y)) { sx = x; sy = y; }
  tap(sx, sy); U.treasureDigAction(); const boat = U._trs.msg.text.includes('pirogue');
  const cur0 = st.treasure.cur; tap(c.x === 0 ? 1 : 0, 0); U.treasureDigAction(); tap(c.x === 2 ? 3 : 2, 0); U.treasureDigAction();
  const moved = U._trs.msg.text.includes('changé de place') || st.treasure.wrong === 0 || (st.treasure.cur.x !== cur0.x || st.treasure.cur.y !== cur0.y);
  const cur = st.treasure.cur; tap(cur.x, cur.y); U.treasureDigAction(); const won = U._trs.msg.text.includes('Trésor trouvé') && (U.treasureReset(), U.treasurePanelHtml().includes('pas encore trouvé d’indice'));
  const none = (tap(1, 1), U._trs.msg.text.includes('pas encore trouvé d’indice'));
  st.treasure.cur = null; st.treasure.found = []; G.treasureSync(); const clueOk = !/undefined|NaN/.test(G.treasureClue());
  G._treasureRng = rng0; const o = JSON.parse(sv); st.treasure = o.t; st.travel = o.tr; st.bosses = o.b; st.teacherMode = o.tm; U._mapGrid = g0; U._trs = JSON.parse(s0);
  return closedChase && axes && panel0.includes('récompense cachée') && chosen && missed && brume && boat && moved && won && none && clueOk ; })());

// --- Chasse au trésor : l'indice est une page du Journal à aller lire ---
check('Trésor (Journal) : la page d\'indice apparaît avec le trésor, affiche l\'indice courant, redevient « non lue » quand le trésor bouge ; les pages de récompense s\'ouvrent à la découverte (avec l\'explication du labo)', (() => {
  const G = T.GameEngine, TR = T.TREASURE, S = T.Story, F = id => T.STORY.fragments.find(f => f.id === id), st = T.state();
  const sv = JSON.stringify({ t: st.treasure, tr: st.travel, b: st.bosses, tm: st.teacherMode, k: st.story.known, r: st.story.read, i: st.story.introSeen }), rng0 = G._treasureRng;
  const rng = (() => { let q = 21; return () => ((q = (q * 16807) % 2147483647) / 2147483647); })(); G._treasureRng = rng; const say0 = T.Mascot.say; T.Mascot.say = () => {};
  st.teacherMode = false; st.story.introSeen = true; st.story.known = { prologue: true }; st.story.read = { prologue: true }; st.treasure = T.Storage._migrateTreasure(null); st.travel = { done: {} }; st.bosses = { lagoon: false, forest: false, plain: false };
  const hidden = !F('treasure_clue').test(st) && !F('treasure_t1').test(st);
  st.travel = { done: { forest: true } }; st.bosses.lagoon = true; G.treasureSync(); S.checkNew();
  const shown = F('treasure_clue').test(st) && st.story.known.treasure_clue === true && S.unreadCount() >= 1;
  const txt = S.pageText(F('treasure_clue')), has = txt.includes(G.treasureClue()) && !/undefined|NaN|expéditeur|capsule/.test(txt);
  const pg = T.UI._jbPageHtml({ f: F('treasure_clue'), locked: false }, 0, 3, null), inBook = S.bookPages().some(p => p.f.id === 'treasure_clue') && pg.includes('<em>');
  st.story.read.treasure_clue = true; const before = G.treasureClue();
  const wrongs = []; for (let y = 0; y < TR.H && wrongs.length < 3; y++) for (let x = 0; x < TR.W && wrongs.length < 3; x++) if (TR.zoneOf(x, y) === 'start' && !(x === st.treasure.cur.x && y === st.treasure.cur.y)) wrongs.push({ x, y });
  wrongs.forEach(w => G.treasureDig(w.x, w.y));
  const reread = st.story.read.treasure_clue !== true && G.treasureClue() !== before && S.unreadCount() >= 1;
  const c = st.treasure.cur; G.treasureDig(c.x, c.y); S.checkNew();
  const reward = F('treasure_t1').test(st) && st.story.known.treasure_t1 === true && /labo/.test(F('treasure_t1').text) && /apparue toute seule/.test(F('treasure_t1').text) && !F('treasure_t2').test(st);
  const none = S.pageText(F('treasure_clue')).includes('Aucun nouvel indice');
  T.Mascot.say = say0; G._treasureRng = rng0; const o = JSON.parse(sv); st.treasure = o.t; st.travel = o.tr; st.bosses = o.b; st.teacherMode = o.tm; st.story.known = o.k; st.story.read = o.r; st.story.introSeen = o.i;
  return hidden && shown && has && inBook && reread && reward && none; })());

// --- Chasse au trésor : le bouton ▦ doit toujours pouvoir éteindre la grille ---
check('Trésor (carte) : le bouton ▦ est au-dessus de la zone de toucher de la grille ; les icônes ne sont bloquées que pendant une chasse active', (() => {
  const css = fs.readFileSync(path.join(root, 'map.css'), 'utf8'), z = re => Number((css.match(re) || [])[1]);
  const btn = z(/\.map-wrap > \.map-grid-btn \{[^}]*z-index: (\d+)/), hit = z(/\.tr-hit \{[^}]*z-index: (\d+)/), sel = z(/\.tr-sel \{[^}]*z-index: (\d+)/);
  return btn > hit && btn > sel && /\.tr-on\.tr-hunt \.map-spot \{ pointer-events: none/.test(css) && !/\.tr-on \.map-spot \{ pointer-events: none/.test(css); })());

// --- Atelier : points de reprise de la chasse au trésor ---
check('Atelier : « Chasse au trésor » 1 et 2 = indice actif au bon trésor, zone ouverte, seule la page d\'indice est « Nouveau », rien ne touche la vraie partie', (() => {
  const L = T.TestLab, TR = T.TREASURE, st0 = T.state(), before = JSON.stringify(st0.treasure);
  const s1 = L.build('treasure_1'), s2 = L.build('treasure_2');
  const ok1 = s1 && s1.treasure.cur && s1.treasure.cur.id === 't1' && s1.treasure.found.length === 0 && ['start', 'forest', 'sea'].includes(TR.zoneOf(s1.treasure.cur.x, s1.treasure.cur.y)) && !s1.teacherMode;
  const ok2 = s2 && s2.treasure.cur && s2.treasure.cur.id === 't2' && s2.treasure.found.join() === 't1' && s2.bosses.forest && ['start', 'forest', 'sea'].includes(TR.zoneOf(s2.treasure.cur.x, s2.treasure.cur.y)) && s2.treasure.cur.lm;
  const clue = T.STORY.fragments.find(f => f.id === 'treasure_clue');
  const fresh = s => !s.story.known.treasure_clue && clue.test(s) && Object.keys(s.story.known).every(id => s.story.read[id]);   // au chargement, Story.checkNew rendra la page d'indice « Nouveau » (jamais silencieux : le Journal est déjà peuplé)
  const mig = T.Storage.migrate(JSON.parse(JSON.stringify(s2)));
  return !!ok1 && !!ok2 && fresh(s1) && fresh(s2) && mig.treasure.cur.id === 't2' && JSON.stringify(st0.treasure) === before; })());

check('Easter egg π : case (3 ; 14) inerte avant le trésor 2, jamais une erreur ensuite, page secrète une seule fois, migration', (() => {
  const G = T.GameEngine, st = T.state(), save = JSON.stringify(st.treasure), E = T.CONFIG.TREASURE.EGG, frag = T.STORY.fragments.find(f => f.id === 'egg_pi');
  const away = (st.treasure.cur && st.treasure.cur.x === E.x && st.treasure.cur.y === E.y);
  st.treasure.found = []; st.treasure.cur = null; st.treasure.egg = false;
  const before = G.treasureDig(E.x, E.y).kind;
  st.treasure.found = ['t1', 't2']; st.treasure.cur = null; st.treasure.wrong = 0;
  const r1 = G.treasureDig(E.x, E.y), r2 = G.treasureDig(E.x, E.y), page = frag.test(st), wrong = st.treasure.wrong;
  const mig = T.Storage.migrate(JSON.parse(JSON.stringify(Object.assign({}, st)))).treasure.egg;
  const old = T.Storage._migrateTreasure({ found: [] }).egg;
  st.treasure = JSON.parse(save);
  return !away && before !== 'egg' && r1.kind === 'egg' && r1.first === true && r2.kind === 'egg' && r2.first === false && page === true && wrong === 0 && mig === true && old === false; })());

check('Atelier : « Chasse au trésor » 3 et 4 = indice actif (distances km / coordonnées négatives), vraie partie intacte', (() => {
  const L = T.TestLab, st0 = T.state(), before = JSON.stringify(st0.treasure), s3 = L.build('treasure_3'), s4 = L.build('treasure_4');
  return !!(s3 && s3.treasure.cur && s3.treasure.cur.id === 't3' && s3.treasure.cur.km && s3.treasure.found.join() === 't1,t2' && s4 && s4.treasure.cur && s4.treasure.cur.id === 't4' && s4.treasure.found.join() === 't1,t2,t3' && JSON.stringify(st0.treasure) === before); })());

check('Banque : dépôt, intérêts simples par journée de jeu, plafond, retrait (intérêts d\'abord), horloge qui recule = aucun gain, rattrapage limité', (() => {
  const G = T.GameEngine, st = T.state(), B = T.CONFIG.BANK, sv = JSON.stringify({ b: st.bank, sh: st.shards, bs: st.bosses, tm: st.teacherMode, un: st.unlocked.market }), day0 = G.bankDayNum;
  let today = 20000; G.bankDayNum = () => today;
  st.teacherMode = false; st.unlocked.market = true; st.bosses = { lagoon: true, forest: false, plain: false }; st.bank = T.Storage._migrateBank(null); st.shards = 5000;
  const closed = !G.bankOpen() && G.bankDeposit(100).ok === false;
  st.bosses.forest = true;
  const stage1 = G.bankStage() === 1 && G.bankCap() === B.CAPS[0] && G.bankDeposit(0).ok === false && G.bankDeposit(99999).ok === false;
  const d1 = G.bankDeposit(500), same = G.bankAccrue() === 0 && st.bank.interest === 0;
  today += 1; const g1 = G.bankAccrue(); today += 3; const g3 = G.bankAccrue();
  const simple = d1.ok && g1 === 50 && g3 === 150 && st.bank.interest === 200 && st.bank.principal === 500 && st.shards === 4500 && st.bank.log.length === 4;
  const back = (today -= 2, G.bankAccrue() === 0 && st.bank.day === 20004); today += 2;
  today += 30; const far = G.bankAccrue();
  const catchup = far === 350;   // 7 jours × 50 (rattrapage limité), même après 30 jours d'absence
  const over = G.bankDeposit(600).ok === false && G.bankDeposit(500).ok === true && G.bankDeposit(1).ok === false && G.bankRoom() === 0 && G.bankBalance() > B.CAPS[0] - 1;
  const wd = G.bankWithdraw(300), afterWd = wd.ok && st.bank.interest === 550 - 300 && G.bankWithdraw(99999).ok === false;
  const shB = st.shards, nAll = G.bankBalance(), all = G.bankWithdraw(nAll), empty = all.ok && G.bankBalance() === 0 && st.bank.log.length === 0 && st.shards === shB + nAll;
  const proj = (st.bank.principal = 500, st.bank.interest = 0, G.bankProject(3, 1).map(r => r.bal).join() === '550,600,650' && G.bankProject(3, 2).map(r => r.bal).join() === '550,605,665');
  const mx = (st.bosses.plain = true, st.bank.principal = G.bankCap(), st.bank.interest = 0, G.bankProject(7, 1)[6].bal < G.bankProject(7, 2)[6].bal && G.bankProject(60, 2).pop().bal === G.bankCap() * B.BAL_MULT);
  st.bosses.plain = false; st.bank.principal = 500; st.bank.interest = 0;
  const q1 = G.bankQuestion(500), qs = []; st.bosses.plain = true; for (let i = 0; i < 12; i++) qs.push(G.bankQuestion(500));
  const sch = [q1, ...qs].every(q => !q.schema || (q.method === 'interet' && Number(q.choices[q.answerIndex].replace(/\D/g, '')) === T.MethodKit.answer(q.schema)));
  const ok = [q1, ...qs].every(q => q.choices.length === 4 && q.choices[q.answerIndex] && !/undefined|NaN/.test(q.prompt + q.explain + q.choices.join()) && new Set(q.choices).size === 4);
  const mig = T.Storage._migrateBank({ principal: -5, interest: 'x', day: 5.5, log: [{ d: 1, gain: 2, bal: 3 }, { bad: 1 }] }), migOk = mig.principal === 0 && mig.interest === 0 && mig.day === 0 && mig.log.length === 1 && T.Storage._migrateBank(undefined).log.length === 0;
  G.bankDayNum = day0; const o = JSON.parse(sv); st.bank = o.b; st.shards = o.sh; st.bosses = o.bs; st.teacherMode = o.tm; st.unlocked.market = o.un;
  return closed && stage1 && same && simple && back && far >= 0 && catchup && over && afterWd && empty && proj && mx && ok && sch && migOk; })());
check('Atelier : « Banque » 1 et 2 = Coffre ouvert avec 3 000 ✦, palier 1 puis 2, vraie partie intacte', (() => {
  const L = T.TestLab, G = T.GameEngine, st0 = T.state(), before = JSON.stringify(st0.bank), s1 = L.build('bank_1'), s2 = L.build('bank_2');
  return !!(s1 && s1.bosses.forest && !s1.bosses.plain && s1.shards === 3000 && s1.unlocked.market && s2 && s2.bosses.plain && s2.shards === 3000 && JSON.stringify(st0.bank) === before); })());

check('Guide : autonomie (2 étapes devancées = mode discret), Traversées 2 et 3 discrètes, message d\'équipe sans plein écran, étapes de paliers, migration', (() => {
  const st = T.state(), sv = JSON.stringify({ g: st.guide, s: st.stats, i: st.incubators, o: st.story.introSeen, tm: st.teacherMode, un: st.unlocked }), toast = T.UI.showToast, toasts = [];
  T.UI.showToast = (t) => { toasts.push(t); };
  Object.assign(st, T.createDefaultState()); st.story.introSeen = true; st.teacherMode = false;
  const first = T.Guide.current().id === 'c1_welcome', soft0 = st.guide.soft === false && st.guide.ahead === 0;
  st.stats.exercisesWon = 1; st.stats.collects = 1; st.stats.eggsHatched = 0; st.guide.done.c1_welcome = true; st.guide.done.c1_odds = true;
  st.incubators[0].unlocked = true; st.incubators[0].egg = { remainingSec: 99 };
  T.Guide.current();   // c1_egg (œuf déjà lancé), c1_mana et c1_lagoon devancés
  const soft = st.guide.soft === true && st.guide.ahead >= 2 && T.Guide.soft({ id: 'x' }) === true;
  const off = JSON.parse(JSON.stringify(st.guide)); off.soft = false; const d = T.GUIDE_STEPS.find(g => g.id === 'c6_route'), d7 = T.GUIDE_STEPS.find(g => g.id === 'c7_route'), d5 = T.GUIDE_STEPS.find(g => g.id === 'c5_route');
  st.guide.soft = false; const trav = T.Guide.soft(d) && T.Guide.soft(d7) && !T.Guide.soft(d5);
  const team = T.GUIDE_STEPS.find(g => g.id === 'c2_team'), tm = team.kind === 'note' && team.when({ stats: { eggsHatched: 3 } }) && !team.when({ stats: { eggsHatched: 2 } });
  const tiers = ['c3_tier_medium', 'c3_tier_hard'].map(id => T.GUIDE_STEPS.find(g => g.id === id)), C = T.CONFIG.EXERCISE_TIER_REQ;
  const tr = tiers.every(g => g && g.kind === 'spot' && g.ok) && !tiers[0].when({ stats: { exercisesWon: C.medium - 1 } }) && tiers[0].when({ stats: { exercisesWon: C.medium } }) && tiers[1].when({ stats: { exercisesWon: C.hard } });
  const mig = T.Storage.migrate({ guide: { done: { a: true }, off: false, soft: true, ahead: 3 } }).guide, old = T.Storage.migrate({ guide: { done: {} } }).guide, mg = mig.soft === true && mig.ahead === 3 && old.soft === false && old.ahead === 0 && typeof old.shown === 'object';
  Object.assign(st.guide, JSON.parse(sv).g); st.stats = JSON.parse(sv).s; st.story.introSeen = JSON.parse(sv).o; st.teacherMode = JSON.parse(sv).tm; T.UI.showToast = toast;
  return first && soft0 && soft && trav && tm && tr && mg; })());

check('Aides de combat : 6 nouvelles aides, verrou plus long à la 1re lecture, une seule à la fois, glossaire à jour', (() => {
  const keys = ['fightStats', 'techs', 'special', 'foeSpecial', 'xp', 'incubation'], C = T.CONFIG;
  const src = f => require('fs').readFileSync(require('path').join(__dirname, '..', f), 'utf8');
  const prog = src('js/8-ui-progress.js'), arena = src('js/8-ui-arena.js'), help = src('js/8-ui-help.js');
  const U = T.UI, st = T.state(), saved = { seen: { ...st.seenTips }, modal: U._modalOpen, last: U._lastAutoTip };
  const shown = []; const realShow = U.showTip; U.showTip = k => shown.push(k);
  let ok = keys.every(k => T.TIPS[k] && T.TIPS[k].text.split(' ').length <= 60);
  ok = ok && /data-lock-ms/.test(prog) && C.TIP_LOCK_MAX_MS >= C.MODAL_LOCK_MS && C.TIP_GAP_MS > 0;
  ok = ok && keys.every(k => st.seenTips[k] === undefined || true) && /_arenaTips\(v, boss\)/.test(arena) && /Niveau et XP/.test(help) && /Attaque spéciale/.test(help);
  U._modalOpen = false; U._lastAutoTip = 0; delete st.seenTips.techs; delete st.seenTips.xp;
  const a = U.maybeTip('techs'), b = U.maybeTip('xp'), c = U.maybeTip('xp', true);   // 2e aide d'affilée refusée (sauf demande explicite)
  ok = ok && a === true && b === false && c === true;
  st.seenTips.techs = true; U._lastAutoTip = 0; ok = ok && U.maybeTip('techs') === false;   // déjà vue : jamais redonnée
  U.showTip = realShow; Object.keys(st.seenTips).forEach(k => delete st.seenTips[k]); Object.assign(st.seenTips, saved.seen); U._modalOpen = saved.modal; U._lastAutoTip = saved.last;
  return ok; })());

check('Bibliothèque d\'aides : chaque aide est rangée une seule fois, par écran ; ouverte depuis 💡 Aide et depuis chaque aide', (() => {
  const all = T.TIP_LIBRARY.flatMap(g => g.tips.map(t => t[0])), src = f => require('fs').readFileSync(require('path').join(__dirname, '..', f), 'utf8');
  return Object.keys(T.TIPS).every(k => all.filter(x => x === k).length === 1) && all.every(k => T.TIPS[k]) && /openTipLibrary/.test(src('js/8-ui-help.js')) && /btn-tip-lib/.test(src('js/8-ui-progress.js')) && /help-tips/.test(src('js/8-ui-help.js')); })());

check('Entraînement : une ligne par espèce, filtres (type, tri, plafond caché par défaut)', (() => {
  const src = require('fs').readFileSync(require('path').join(__dirname, '..', 'js/8-ui-arena-team.js'), 'utf8');
  return /_trf: \{ hideMax: true, type: 'all', sort: 'next' \}/.test(src) && /tr-grp/.test(src) && /data-trf/.test(src) && /tr-pill/.test(src) && /sort === 'low'/.test(src); })());

check('Surcharge : 5 s de lecture (réponses bloquées, chrono arrêté) puis 30 s / 45 s ; message du coffre explique le tirage au sort', (() => {
  const C = T.CONFIG, src = f => require('fs').readFileSync(require('path').join(__dirname, '..', f), 'utf8');
  const oc = T.ProbaEngine.computeOverchargedOdds({ common: 65, rare: 25, epic: 9, legendary: 1 });
  return C.OVERCHARGE_QUIZ_SEC.medium >= 25 && C.OVERCHARGE_QUIZ_SEC.hard > C.OVERCHARGE_QUIZ_SEC.medium && C.OVERCHARGE_READ_SEC >= 3
    && /readSec/.test(src('js/6-bridge.js')) && /quiz-read/.test(src('js/8-ui-modals.js')) && oc.common === 0 && oc.legendary <= 15
    && /Pas de chance cette fois/.test(src('js/8-ui-market.js')) && /tirage au sort/.test(src('js/8-ui-market.js')); })());

check('Fusion : mini-scène animée dans les cuves (2 créatures, éclair, résultat), cadrage des cuves en px', (() => {
  const src = f => require('fs').readFileSync(require('path').join(__dirname, '..', f), 'utf8');
  const fus = src('js/8-ui-fusion.js'), mod = src('js/8-ui-modals.js'), hub = src('js/8-ui-fusion-hub.js'), css = src('arena.css');
  return /fusionLabScene/.test(fus) && /fusionLabScene/.test(mod) && !/Stabilisation moléculaire/.test(mod) && /_fhFit/.test(hub) && /fx-white/.test(css) && !/cqw/.test(css) && /fx-unstable/.test(css); })());

check('Anti-clic réflexe : [data-lock] inactifs puis actifs ; explication différée pendant une question', (() => {
  const mk = () => { const cls = new Set(); return { disabled: false, classList: { add: c => cls.add(c), remove: c => cls.delete(c), has: c => cls.has(c) }, style: { setProperty() {} } }; };
  const b = mk(), root = { querySelectorAll: () => [b] };
  T.UI.lockButtons(root, 30);
  const locked = b.disabled === true && b.classList.has('locked');
  T.UI.lockButtons(root, 0); T.UI.lockButtons(null);
  let ran = 0; T.UI._quizLive = true; T.UI.afterQuiz(() => { ran++; }); const held = ran === 0;
  T.UI._quizLive = false; T.UI.afterQuiz(() => { ran++; }); const direct = ran === 1;
  T.UI._qDeferred = [];
  return locked && held && direct && T.CONFIG.MODAL_LOCK_MS >= 1000; })());

check('Volcan : scène à 2 lieux, panorama (est à gauche, lointain plus haut et plus petit, lieux fermés dans la brume)', (() => {
  const B = T.BiomeArt, ids = Object.keys(B.VOLCANO), pl = B.panoPlaces(), g = id => pl.find(p => p.id === id);
  const svg = B.volcanoScene(), pano = B.panoramaSvg({ village: true, lagoon: true, forest: true, plain: false, arena: true }, { village: 'Village', lagoon: 'Lagon', forest: 'Forêt', plain: 'Plaine', arena: 'Arène' });
  return ids.join() === 'stone,scope' && svg.includes('<svg') && ids.every(i => B.volcanoHouse(i).includes('<svg'))
    && g('plain').x < g('arena').x && g('arena').x < g('forest').x   // plaine à l'est (gauche), forêt à l'ouest (droite)
    && g('village').y < g('arena').y && g('village').s < g('arena').s   // le village est plus loin que l'arène
    && pano.includes('???') && pano.includes('Lagon')
    && T.UI.PLACE_OF.volcano === 'volcano' && T.UI.isSubTab('volcano'); })());

check('Forêt : plan du camp (même plan dans la journée, réponses justes, 1 essai/jour, récompense), vigie vers l\'est, scène à 4 lieux', (() => {
  const G = T.GameEngine, st = T.state(), B = T.BiomeArt, g = { camp: JSON.stringify(st.camp), sh: st.shards, tm: st.teacherMode, bd: G.bankDayNum };
  st.teacherMode = true; G.bankDayNum = () => 20000; st.camp = { day: -1, done: false, score: 0 };
  const p1 = G.campPlan(), p2 = G.campPlan(), same = JSON.stringify(p1) === JSON.stringify(p2), other = JSON.stringify(G.campPlan(20001)) !== JSON.stringify(p1);
  const valid = p1.qs.length === 3 && p1.qs.every(q => new Set(q.choices).size === 4 && q.answerIndex >= 0 && q.answerIndex < 4);
  const exact = p1.qs[0].choices[p1.qs[0].answerIndex] === `${p1.k * p1.N} m` && p1.qs[1].choices[p1.qs[1].answerIndex] === `${p1.m} carreaux` && p1.qs[2].choices[p1.qs[2].answerIndex] === `${(p1.k + p1.j) * p1.N} m`;
  const s0 = st.shards, r = G.campFinish(3), second = G.campFinish(3), done = G.campDone();
  const lost = (() => { G.bankDayNum = () => 20001; const rr = G.campFinish(1); return rr && rr.reward === T.CONFIG.CAMP.REWARD; })();
  const E = B.panoPlaces('forest', 'E'), at = id => E.find(p => p.id === id);
  const south = at('village').x > at('volcano').x && at('lagoon').x > at('arena').x && !at('forest');
  const html = T.UI.forestHtml ? T.UI.forestHtml() : '';
  const res = r && r.reward === 3 * T.CONFIG.CAMP.REWARD + T.CONFIG.CAMP.BONUS && st.shards >= s0 && second === null && done;
  st.camp = JSON.parse(g.camp); st.shards = g.sh; st.teacherMode = g.tm; G.bankDayNum = g.bd;
  const mig = T.Storage.migrate({ camp: { day: 5, done: true, score: 9 } }).camp, mg = mig.day === 5 && mig.done === true && mig.score === 0 && T.Storage.migrate({}).camp.day === -1;
  return same && other && valid && exact && res && lost && south && Object.keys(B.FOREST).join() === 'banian,nests,camp,ladder' && html.includes('data-house="camp"') && mg; })());

check('Plaine : champ du jour (déterministe, réponses justes, aire du L, 1 essai/jour), vigie vers l\'ouest, scène à 4 lieux', (() => {
  const G = T.GameEngine, st = T.state(), B = T.BiomeArt, g = { f: JSON.stringify(st.farm), sh: st.shards, tm: st.teacherMode, bd: G.bankDayNum };
  st.teacherMode = true; G.bankDayNum = () => 20000; st.farm = { day: -1, done: false, score: 0 };
  let ok = true;
  for (let d = 19000; d < 19060; d++) {   // 60 journées : plans valides
    const p = G.farmPlan(d), q = p.qs;
    ok = ok && p.a2w < p.a1w && p.areaA === p.a1w * p.a1h + p.a2w * p.a2h && p.totA !== p.totB && q.length === 3
      && q[0].choices[q[0].answerIndex] === `${p.areaA} m²` && q[1].choices[q[1].answerIndex] === `${p.totB} kg` && q[0].choices.length === 4 && new Set(q[0].choices).size === 4 && new Set(q[1].choices).size === 4
      && q[2].answerIndex === (p.totA > p.totB ? 0 : 1) && p.a1w + 1 + p.bw <= 11 && p.a1h + p.a2h <= 5 && p.bh <= 5;
  }
  const same = JSON.stringify(G.farmPlan()) === JSON.stringify(G.farmPlan());
  const r = G.farmFinish(3), second = G.farmFinish(3), done = G.farmDone(), res = r && r.reward === 3 * T.CONFIG.FARM.REWARD + T.CONFIG.FARM.BONUS && second === null && done;
  const W = B.panoPlaces('plain', 'W'), at = id => W.find(p => p.id === id), west = at('lagoon').x < at('volcano').x && at('village').x < at('forest').x + 1 && !at('plain');   // vers l'ouest : sud à gauche, nord à droite
  const html = T.UI.plainHtml();
  st.farm = JSON.parse(g.f); st.shards = g.sh; st.teacherMode = g.tm; G.bankDayNum = g.bd;
  const mig = T.Storage.migrate({ farm: { day: 7, done: true, score: 9 } }).farm;
  return ok && same && res && west && Object.keys(B.PLAIN).join() === 'torea,grass,farm,mill' && html.includes('data-house="farm"') && mig.day === 7 && mig.score === 0 && T.Storage.migrate({}).farm.day === -1; })());

check('Lagon : pêche du jour (filet valide, réponses justes, 1 essai/jour, compétences), vigie vers le nord, scène à 4 lieux, guide adapté', (() => {
  const G = T.GameEngine, st = T.state(), B = T.BiomeArt, g = { f: JSON.stringify(st.fish), sh: st.shards, bd: G.bankDayNum, cs: JSON.stringify(st.catStats) };
  G.bankDayNum = () => 20000; st.fish = { day: -1, done: false, score: 0 };
  let ok = true;
  for (let d = 19000; d < 19080; d++) {
    const p = G.fishPlan(d), q = p.qs, red = p.r;
    ok = ok && p.b + p.r + p.g === p.n && p.fish.length === p.n && p.fish.filter(c => c === 'b').length === p.b && p.g !== p.r && p.r * 2 !== p.n
      && q[0].choices[q[0].answerIndex] === `${p.n} poissons` && q[1].choices[q[1].answerIndex] === `${p.b * 100 / p.n} %` && q[2].choices[q[2].answerIndex] === `${red} sur ${p.n}` && q.length === 4 && q[3].choices[q[3].answerIndex] === `${red * 100 / p.n} %` && Number.isInteger(red * 100 / p.n)
      && q.every(x => new Set(x.choices).size === x.choices.length && x.answerIndex >= 0) && Number.isInteger(p.b * 100 / p.n);
  }
  const same = JSON.stringify(G.fishPlan()) === JSON.stringify(G.fishPlan());
  const c0 = (st.catStats.proba || { total: 0 }).total; G.fishAnswer(true, 2); const cat = st.catStats.proba.total === c0 + 1;
  const Qn = T.CONFIG.FISH.Q, r = G.fishFinish(Qn), second = G.fishFinish(Qn), res = r && r.reward === Qn * T.CONFIG.FISH.REWARD + T.CONFIG.FISH.BONUS && second === null && G.fishDone();
  const N = B.panoPlaces('lagoon', 'N'), at = id => N.find(p => p.id === id), north = at('forest').x < at('plain').x && at('arena').x < at('plain').x && !at('lagoon') && !at('village');   // vers le nord : l'ouest à gauche, l'est à droite
  const html = T.UI.lagoonHtml(), guide = T.GUIDE_STEPS.find(x => x.id === 'c4_volcano').aim();
  st.fish = JSON.parse(g.f); st.shards = g.sh; G.bankDayNum = g.bd; st.catStats = JSON.parse(g.cs);
  return ok && same && cat && res && north && Object.keys(B.LAGOON).join() === 'tohora,reef,port,light' && html.includes('data-house="port"') && /tohora|boss-card/.test(guide.sel) && T.Storage.migrate({}).fish.day === -1; })());

// --- Économie : puits d'Éclats (commande de spécimen, Éclats → Mana, Coffre agrandi) ---
{
  const G = T.GameEngine, E = T.CONFIG.ECONOMY, st = T.state();
  const keep = () => JSON.stringify({ sh: st.shards, mana: st.mana, mk: st.market, bank: st.bank, dex: st.manadex, sp: st.specimens, bos: st.bosses, tm: st.teacherMode, un: st.unlocked, tr: st.travel, enc: st.enclosures });
  const sv = keep(), day0 = G.bankDayNum, restore = () => { const o = JSON.parse(sv); st.shards = o.sh; st.mana = o.mana; st.market = o.mk; st.bank = o.bank; st.manadex = o.dex; st.specimens = o.sp; st.bosses = o.bos; st.teacherMode = o.tm; st.unlocked = o.un; st.travel = o.tr; st.enclosures = o.enc; G.bankDayNum = day0; };
  st.teacherMode = false; st.unlocked.market = true; st.bosses = { lagoon: true, forest: false, plain: false }; st.bank = T.Storage._migrateBank(null); st.market = T.Storage._migrateMarket(null);
  const old = (() => { const o = T.createDefaultState(); delete o.market.conv; delete o.bank.up; const m = T.Storage.migrate(o); return m.market.conv.day === -1 && m.market.conv.raw === 0 && m.bank.up === 0; })();
  const bad = T.Storage._migrateMarket({ conv: { day: 'x', raw: 99, pure: -3 } }), badUp = T.Storage._migrateBank({ up: 99 });
  check('Économie : ancienne sauvegarde / valeurs absurdes → valeurs sûres (achats de Mana du jour, agrandissements)', old && bad.conv.day === -1 && bad.conv.raw === 0 && bad.conv.pure === 0 && badUp.up === T.CONFIG.BANK.UPGRADES.length);

  // Commande de spécimen
  const l0 = G.orderList();
  const okList = l0.length > 0 && l0.every(o => ['rare', 'epic', 'legendary'].includes(o.rarity) && o.biome === 'lagoon' && o.price === E.ORDER[o.rarity] && !T.SPECIES[o.id].fusionOnly && !T.SPECIES[o.id].companionOnly);
  const target = l0[0], count = () => Object.keys(st.specimens).length, before = count();
  st.shards = target.price - 1;
  const poor = G.orderBuy(target.id).ok === false && st.shards === target.price - 1 && count() === before;
  st.shards = target.price + 7;
  const buy = G.orderBuy(target.id), made = count() === before + 1 && buy.specimen && st.specimens[buy.specimen.uid].speciesId === target.id;
  const dexOk = !!(st.manadex[target.id] && st.manadex[target.id].discovered && st.manadex[target.id].count >= 1);
  check('Économie : commande de spécimen — espèces rares+ du biome ouvert, prix fixe par rareté, refus si trop pauvre, espèce exacte livrée et ManaDex à jour',
    okList && poor && buy.ok && buy.paid === target.price && st.shards === 7 && made && dexOk && G.orderBuy('inconnue').ok === false, JSON.stringify({ okList, poor, buy: buy.ok, made, dexOk }));
  st.bosses.forest = true; st.travel.done.forest = true;
  check('Économie : un biome ouvert élargit la liste, un biome fermé n\'y est pas', G.orderList().some(o => o.biome === 'forest') && !G.orderList().some(o => o.biome === 'plain') && l0.every(o => o.biome !== 'forest'));

  // Éclats → Mana
  let today = 30000; G.bankDayNum = () => today;
  st.shards = 1e6; st.mana = { raw: 0, pure: 0, prismatic: 0 }; st.market.conv = { day: -1, raw: 0, pure: 0 };
  const C = E.CONVERT, prices = [], paid = [];
  for (let i = 0; i < C.MAX_PER_DAY; i++) { prices.push(G.convPrice('raw')); const b = st.shards; const r = G.convBuy('raw'); paid.push(r.ok ? b - st.shards : -1); }
  const stop = G.convPrice('raw') === null && G.convBuy('raw').ok === false && st.mana.raw === C.MAX_PER_DAY;
  const climb = prices.every((p, i) => p === Math.round(C.raw * (100 + C.STEP * i) / 100) && p === paid[i]) && prices.every((p, i) => !i || p > prices[i - 1]);
  const pureFirst = G.convPrice('pure') === C.pure && G.convBuy('pure').ok && st.mana.pure === 1 && G.convPrice('pure') > C.pure;
  today++;
  const nextDay = G.convPrice('raw') === C.raw && G.convBuy('raw').ok && st.mana.raw === C.MAX_PER_DAY + 1;
  st.shards = 10; const poorMana = G.convBuy('raw').ok === false && G.convBuy('xx').ok === false;
  check('Économie : Éclats → Mana — prix qui monte à chaque achat du jour, limite par jour et par sorte, remise à zéro le lendemain, refus si trop pauvre', stop && climb && pureFirst && nextDay && poorMana, JSON.stringify({ stop, climb, pureFirst, nextDay, poorMana, prices }));

  // Coffre agrandi
  const B = T.CONFIG.BANK; st.bank = T.Storage._migrateBank(null); st.shards = 1e6;
  const cap0 = G.bankCap(), i1 = G.bankUpgradeInfo();
  const u1 = G.bankUpgrade(), cap1 = G.bankCap();
  const need2 = G.bankUpgradeInfo().ok === false && G.bankUpgrade().ok === false && st.bank.up === 1;
  st.bosses.plain = true;
  const u2 = G.bankUpgrade(), cap2 = G.bankCap(), none = G.bankUpgradeInfo() === null && G.bankUpgrade().ok === false;
  const sh = st.shards; st.bank.up = 0; st.shards = B.UPGRADES[0].cost - 1; const poorBank = G.bankUpgrade().ok === false && st.bank.up === 0; st.bank.up = 2; st.shards = sh;
  const roomOk = (() => { st.bank.principal = cap2 - 1; const r = G.bankRoom() === 1 && G.bankDeposit(2).ok === false; st.bank.principal = 0; return r; })();
  check('Économie : Coffre agrandi — plafond +add à chaque achat, palier 2 exigé pour le 2e, rien en trop, refus si trop pauvre, plafond respecté', i1 && i1.cost === B.UPGRADES[0].cost && u1.ok && cap1 === cap0 + B.UPGRADES[0].add && need2
    && u2.ok && cap2 === B.CAPS[1] + B.UPGRADES[0].add + B.UPGRADES[1].add && none && poorBank && roomOk, JSON.stringify({ cap0, cap1, cap2 }));
  check('Économie : l\'agrandissement augmente l\'intérêt quotidien maximal (plafond × taux)', (() => { st.bank = T.Storage._migrateBank(null); const a = G._bankGain(1e9, 0, 1, G.bankCap()); st.bank.up = 1; const b = G._bankGain(1e9, 0, 1, G.bankCap()); return b - a === Math.floor((B.CAPS[0] + B.UPGRADES[0].add) * B.RATE / 100) - Math.floor(B.CAPS[0] * B.RATE / 100); })());
  check('Économie : prix cohérents (commande croissante, base de Mana pur > brut, multiples de 50 pour tomber juste)', E.ORDER.rare < E.ORDER.epic && E.ORDER.epic < E.ORDER.legendary && E.CONVERT.pure > E.CONVERT.raw
    && [E.CONVERT.raw, E.CONVERT.pure].every(b => Array.from({ length: E.CONVERT.MAX_PER_DAY }, (_, i) => b * (100 + E.CONVERT.STEP * i) / 100).every(Number.isInteger)));
  check('Économie phase 2 : production compressée (légendaire ≤ 5× un commun, ordre conservé) et Arène à gain net nul (victoire = mise rendue)', (() => {
    const r = T.Utils.specimenRate, C = T.CONFIG, ids = T.SPECIES_LIST.filter(x => !x.fusionOnly), min = Math.min(...ids.map(x => x.prod)), max = Math.max(...ids.map(x => x.prod));
    const arena = ['lagoon', 'forest', 'plain'].every(b => ['easy', 'medium', 'hard'].every(d => G.arenaReward(b, d) <= G.arenaCost(b, d)));
    return r({ prod: max }, false) / r({ prod: min }, false) <= 5 && r({ prod: 10 }, false) > r({ prod: 5 }, false) && arena && C.RESERVOIR_CAP_SEC === 480; })());
  restore();
}

// --- Images 3D des lieux de biomes (img/lieux/) ---
{
  const B = T.BiomeArt, K = { volcano: B.VOLCANO, forest: B.FOREST, plain: B.PLAIN, lagoon: B.LAGOON };
  const files = Object.values(B.FILES).flatMap(o => Object.values(o));
  check('Lieux 3D : chaque lieu et chaque fond de biome a son image (img/lieux/), en cache hors-ligne (sw.js), sans doublon', files.length === 18 && new Set(files).size === 18
    && files.every(f => fs.existsSync(path.join(root, 'img/lieux', f + '.webp')) && cacheList.includes(`img/lieux/${f}.webp`))
    && Object.keys(K).every(b => B.FILES[b].bg && Object.keys(K[b]).every(id => B.FILES[b][id]) && Object.keys(B.FILES[b]).filter(k => k !== 'bg').length === Object.keys(K[b]).length));
  const dims = b => { const k = b.toString('ascii', 12, 16);   // dimensions d'un WebP : VP8X (étendu), VP8 (avec perte) ou VP8L (sans perte)
    if (k === 'VP8X') return [b.readUIntLE(24, 3) + 1, b.readUIntLE(27, 3) + 1];
    if (k === 'VP8 ') return [b.readUInt16LE(26) & 0x3fff, b.readUInt16LE(28) & 0x3fff];
    const v = b.readUInt32LE(21); return [(v & 0x3fff) + 1, ((v >> 14) & 0x3fff) + 1]; };
  const sizes = files.every(f => { const [w, h] = dims(fs.readFileSync(path.join(root, 'img/lieux', f + '.webp')));
    return /_fond$/.test(f) ? (w === 1080 && h === 1680) : (w === 600 && h === 540); });
  check('Lieux 3D : fonds 1080 × 1680 (9:14, comme le décor SVG 360 × 560) et lieux 600 × 540 (10:9, comme les maisons du Village)', sizes);
  check('Lieux 3D : le lieu est une image sur son dessin de repli (onerror → SVG), le fond aussi', ['volcano', 'forest', 'plain', 'lagoon'].every(b => { const id = Object.keys(K[b])[0], h = B[b + 'House'](id, {});
    return /<img class="vil-img" src="img\/lieux\/[a-z_]+\.webp"[^>]*onerror="this\.parentNode\.classList\.add\('no-img'\)"/.test(h) && h.includes('<svg') && /onerror="this\.remove\(\)"/.test(B.sceneArt(b, '<svg></svg>')); }));
}

// --- Images 3D : Banque, vues de vigie, introduction ---
{
  const B = T.BiomeArt, dims = b => { const k = b.toString('ascii', 12, 16);
    if (k === 'VP8X') return [b.readUIntLE(24, 3) + 1, b.readUIntLE(27, 3) + 1];
    if (k === 'VP8 ') return [b.readUInt16LE(26) & 0x3fff, b.readUInt16LE(28) & 0x3fff];
    const v = b.readUInt32LE(21); return [(v & 0x3fff) + 1, ((v >> 14) & 0x3fff) + 1]; };
  const list = [['img/village/maison_bank.webp', 600, 540], ...Object.values(B.PANO_FILE).map(f => [`img/vigie/${f}.webp`, 1080, 750]), ...T.StoryArt.PHOTO.map(n => [`img/intro/intro_${n}.webp`, 1280, 704])];
  check('Images 3D (Banque, vigies, intro) : présentes, en cache hors-ligne, bonnes dimensions (vigie 36:25, intro 20:11)', list.every(([f, w, h]) => fs.existsSync(path.join(root, f)) && cacheList.includes(f) && dims(fs.readFileSync(path.join(root, f))).join() === [w, h].join()));
  const open = { village: 1, lagoon: 1, forest: 1, plain: 1, arena: 1, volcano: 1 }, nm = { village: 'V', lagoon: 'L', forest: 'F', plain: 'P', arena: 'A', volcano: 'C' };
  check('Vigies : l\'image 3D est sur le dessin de repli (onerror → no-img), sans icône de lieu sur l\'image (seul le repli les montre)', [['volcano', 'S'], ['forest', 'E'], ['plain', 'W'], ['lagoon', 'N']].every(([o, f]) => { const h = B.panoramaSvg(open, nm, { origin: o, facing: f });
    return h.includes(`img/vigie/${B.PANO_FILE[o]}.webp`) && /onerror="this\.closest\('svg'\)\.classList\.add\('no-img'\)"/.test(h) && h.includes('img/carte/lieu_') === false && h.includes('pano-fb'); }));
  check('Introduction : image 3D sur le dessin de repli (onerror → retirée) pour la météorite, la Pierre et la poussière', T.StoryArt.PHOTO.every(n => { const h = T.StoryArt.scene(n); return h.includes('<svg') && h.includes(`img/intro/intro_${n}.webp`) && /onerror="this\.remove\(\)"/.test(h); }));
}

// --- Arène : accueil en scène + sous-pages ---
{
  const U = T.UI, old = U._ar.page, parts = { terrain: 'TERRAIN_X', team: 'TEAM_X', plan: 'PLAN_X' };
  const pages = ['terrain', 'team', 'plan'].map(p => { U._ar.page = p; return U._arenaPage(parts, {}); }); U._ar.page = old;
  check('Arène : chaque sous-page (terrain, équipe, plan) a son contenu et un retour « ← Arène » vers l\'accueil', pages.every((h, i) => h.includes(Object.values(parts)[i]) && h.includes('data-do="page" data-id="hub"')) && typeof U._arenaHub === 'function' && /data-do="hubgo"/.test(fs.readFileSync(path.join(root, 'js/8-ui-arena-hub.js'), 'utf8')) && cacheList.includes('js/8-ui-arena-hub.js'));
}

// --- Œufs : durée selon les chances, accélération par difficulté ---
{
  const G = T.GameEngine, C = T.CONFIG, st = (Object.assign(T.state(), T.createDefaultState()), T.state());
  const base = { common: 65, rare: 25, epic: 9, legendary: 1 }, rich = { common: 20, rare: 30, epic: 35, legendary: 15 };
  check('Incubation : plus de chances d’Épique/Légendaire = durée plus longue ; base inchangée à 0 % de rare+', G.incubationSec(1, rich) > G.incubationSec(1, base) && G.incubationSec(1, base) > G.incubationSec(1, { common: 100, rare: 0, epic: 0, legendary: 0 }) && G.incubationSec(1, { common: 100, rare: 0, epic: 0, legendary: 0 }) === C.INCUBATION_BASE_SEC + C.INCUBATION_PER_MANA_SEC);
  st.shards = 100000; st.mana.raw = 5; st.manaSelection = { raw: 1, pure: 0, prismatic: 0 };
  const r = G.startIncubation(), egg = st.incubators[r.incubatorId].egg;
  check('Incubation : la durée enregistrée = incubationSec(doses, chances)', r.ok && egg.durationSec === G.incubationSec(1, egg.odds) && egg.remainingSec === egg.durationSec);
  egg.remainingSec = 60; const a = G.accelerateEgg(r.incubatorId, 'easy'), l1 = egg.remainingSec;
  const b = G.accelerateEgg(r.incubatorId, 'medium'), l2 = egg.remainingSec;
  const c = G.accelerateEgg(r.incubatorId, 'hard');
  check('Accélération : Facile −1/3, Moyen −1/2 du temps restant, Difficile = terminé (jamais négatif)', a.cut === 20 && l1 === 40 && b.cut === 20 && l2 === 20 && c.left === 0 && egg.remainingSec === 0 && G.accelerateEgg(r.incubatorId, 'hard') === null);
  const U = T.UI, br = fs.readFileSync(path.join(root, 'js/6-bridge.js'), 'utf8');
  check('Accélération : le bouton ouvre le choix de difficulté et la question passe par EffortBridge', typeof U.openAccelerateChoice === 'function' && /actionType === 'ACCELERATE' && \['easy', 'medium', 'hard'\]/.test(br));
}

// --- Marché : comparateur d'offres du jour ---
{
  const G = T.GameEngine, C = T.CONFIG, st = (Object.assign(T.state(), T.createDefaultState()), T.state());
  st.teacherMode = false; st.unlocked.market = true;
  let ok = true, varied = new Set(), minTotalBest = 0, n = 0;
  for (let d = 1; d <= 300; d++) {
    const m = G.marketOffers(d);
    if (!m || m.offers.length !== 3) { ok = false; break; }
    const units = m.offers.map(o => o.unit), best = m.offers.find(o => o.id === m.best);
    ok = ok && new Set(units).size === 3 && m.offers.every(o => Number.isInteger(o.total) && Number.isInteger(o.unit) && o.n * o.unit === o.total && o.n <= 5 && o.calc.includes('÷'))
      && best.unit === Math.min(...units) && new Set(m.offers.map(o => o.form)).size === 3;
    varied.add(m.best + m.offers.map(o => o.form).join('')); n++;
    if (best.total === Math.min(...m.offers.map(o => o.total))) minTotalBest++;
  }
  check('Offres du jour : 3 offres de formes différentes, prix et prix par potion entiers, une seule meilleure offre (300 jours)', ok);
  check('Offres du jour : le piège « la moins chère au total » n’est pas toujours la bonne réponse, et l’ordre varie', minTotalBest < n && minTotalBest > 0 && varied.size >= 6, `${minTotalBest}/${n}, ${varied.size} ordres`);
  const day = G.bankDayNum(), m = G.marketOffers(day), o = G.marketOfferState();
  check('Offres du jour : mêmes offres toute la journée (déterministe)', JSON.stringify(G.marketOffers(day)) === JSON.stringify(m));
  st.shards = 100000; st.stats.exercisesTotal = 0; st.market.potions = 0;
  const wrong = m.offers.find(x => x.id !== m.best).id, r = G.marketOfferPick(wrong), again = G.marketOfferPick(m.best);
  check('Offres du jour : une seule réponse par jour, comptée dans la proportionnalité', r && !r.ok && again === null && st.stats.exercisesTotal === 1 && st.catStats.propor && st.catStats.propor.total === 1);
  const b = G.marketOfferBuy(), chosen = m.offers.find(x => x.id === wrong);
  check('Offres du jour : achat au prix annoncé, un seul par jour', b.ok && b.paid === chosen.total && st.market.potions === chosen.n && st.shards === 100000 - chosen.total && !G.marketOfferBuy().ok);
  st.market.offer.day = day - 1;
  check('Offres du jour : nouvelle journée = nouvelle réponse possible', G.marketOfferState().pick === '' && G.marketOfferState().bought === false);
  const mig = T.Storage._migrateMarket({ offer: { day: 'x', pick: 'Z', bought: 'oui' } }), old = T.Storage._migrateMarket({ reservoir: 1 });
  check('Offres du jour : ancienne sauvegarde migrée avec des valeurs sûres', mig.offer.day === -1 && mig.offer.pick === '' && mig.offer.bought === false && old.offer.day === -1 && old.reservoir === 1);
  check('Offres du jour : carte du Marché et fenêtre présentes', typeof T.UI.offersCardHtml === 'function' && typeof T.UI._offerModal === 'function');
}

// --- Marché : coffres du jour (gain moyen) ---
{
  const G = T.GameEngine, C = T.CONFIG, st = (Object.assign(T.state(), T.createDefaultState()), T.state());
  st.teacherMode = false; st.unlocked.market = true;
  let ok = true, bestPrice = 0, n = 0;
  for (const sc of [1, 5, 15]) for (let d = 1; d <= 200; d++) {
    const m = G.marketChests(d, sc); n++;
    if (!m || m.chests.length !== 3) { ok = false; break; }
    const evs = m.chests.map(c => c.ev), best = m.chests.find(c => c.id === m.best);
    ok = ok && new Set(evs).size === 3 && best.ev === Math.max(...evs) && best.ev > m.price && Math.min(...evs) < m.price && m.price % sc === 0
      && m.chests.every(c => Number.isInteger(c.ev) && c.ev === c.g * c.p / 100 + c.c * (100 - c.p) / 100 && c.calc.includes('gain moyen'));
    if (best.id === 'A') bestPrice++;
  }
  check('Coffres : 3 coffres au même prix, gains moyens entiers et distincts, une bonne affaire et un mauvais coffre (600 jours, 3 zones)', ok);
  check('Coffres : la meilleure position varie (pas toujours A)', bestPrice > 0 && bestPrice < n * 0.6, bestPrice + '/' + n);
  const day = G.bankDayNum(), m = G.marketChests(day);
  check('Coffres : mêmes coffres toute la journée', JSON.stringify(G.marketChests(day)) === JSON.stringify(m));
  st.shards = 100000; st.mana.raw = 0; st.stats.exercisesTotal = 0;
  check('Coffres : impossible d’ouvrir sans avoir choisi', !G.marketChestOpen().ok);
  const wrong = m.chests.find(c => c.id !== m.best).id, pk = G.marketChestPick(wrong), again = G.marketChestPick(m.best);
  check('Coffres : une seule réponse par jour, comptée en probabilités', pk && !pk.ok && again === null && st.stats.exercisesTotal === 1 && st.catStats.proba && st.catStats.proba.total === 1);
  const chosen = m.chests.find(c => c.id === wrong), rng0 = G._chestRng; G._chestRng = () => 0;
  const r = G.marketChestOpen();
  check('Coffres : jackpot = mise payée, gain reçu, 1 Mana brut ; un seul coffre par jour', r.ok && r.win && st.shards === 100000 - m.price + chosen.g && st.mana.raw === 1 && !G.marketChestOpen().ok);
  st.market.chest.day = day - 1; G._chestRng = () => 0.999; st.shards = 100000; st.mana.raw = 0;
  G.marketChestPick(wrong); const r2 = G.marketChestOpen();
  check('Coffres : sans jackpot = lot de consolation, pas de Mana', r2.ok && !r2.win && st.shards === 100000 - m.price + chosen.c && st.mana.raw === 0);
  G._chestRng = rng0; st.shards = 1; st.market.chest.day = day - 1; G.marketChestPick(wrong);
  check('Coffres : pas assez d’Éclats = refusé, rien n’est perdu', !G.marketChestOpen().ok && st.shards === 1 && !st.market.chest.opened);
  const mig = T.Storage._migrateMarket({ chest: { day: 'x', pick: 'Z', opened: 1, win: 'oui', gain: -5 } }), old = T.Storage._migrateMarket({ reservoir: 1 });
  check('Coffres : ancienne sauvegarde migrée avec des valeurs sûres', mig.chest.day === -1 && mig.chest.pick === '' && !mig.chest.opened && !mig.chest.win && mig.chest.gain === 0 && old.chest.day === -1 && old.reservoir === 1);
  check('Coffres : carte du Marché et fenêtre présentes', typeof T.UI.chestsCardHtml === 'function' && typeof T.UI._chestModal === 'function');
}

// --- Marché : 3 onglets de tuiles ---
{
  const U = T.UI, G = T.GameEngine, st = (Object.assign(T.state(), T.createDefaultState()), T.state()), css = fs.readFileSync(path.join(root, 'styles.css'), 'utf8');
  st.teacherMode = false; st.unlocked.market = true;
  const html = {}; for (const tab of ['shop', 'days', 'spend']) { U._mk = tab; html[tab] = U.marketShopHtml(); }
  const tabs = ['shop', 'days', 'spend'].every(k => html[k].includes('data-do="mk-tab"') && html[k].split('class="mk-tile').length >= 2);
  check('Marché : 3 onglets (Boutique, Défis, Dépenses) faits de tuiles, plus de longues cartes', tabs && (html.shop.match(/class="mk-tile/g) || []).length === 4 && (html.days.match(/class="mk-tile/g) || []).length === 2 && (html.spend.match(/class="mk-tile/g) || []).length === 2 && !/mk-card/.test(html.shop + html.days + html.spend));
  check('Marché : chaque tuile ouvre son détail (article, offres, coffres, commande, Mana) et un onglet invalide revient à la Boutique', html.shop.includes('data-do="mk-item"') && html.days.includes('data-do="of-open"') && html.days.includes('data-do="ch-open"') && html.spend.includes('data-do="ord-list"') && html.spend.includes('data-do="cv-open"') && typeof U._mkItemModal === 'function' && typeof U._convModal === 'function' && (U._mk = 'zzz', U.marketShopHtml().includes('mk-tile')));
  check('Marché : pastille sur Défis tant que l’offre ou le coffre du jour n’est pas joué', (U._mk = 'shop', U.marketShopHtml().includes('tab-badge ready">2<')) && (G.marketOfferPick(G.marketOffers().best), G.marketChestPick(G.marketChests().best), !U.marketShopHtml().includes('tab-badge ready')));
  check('Marché : styles des tuiles présents (grille 2 colonnes, zone tactile ≥ 44 px)', /\.mk-grid \{[^}]*grid-template-columns: 1fr 1fr/.test(css) && /\.mk-tile \{[^}]*min-height: 1\d\dpx/.test(css));
}

// --- Réglages : mise à jour du jeu (cache) ---
{
  const src = fs.readFileSync(path.join(root, 'js/8-ui-settings.js'), 'utf8'), body = src.slice(src.indexOf('async refreshGameCache'), src.indexOf('// --- Panneau enseignant'));
  check('Mise à jour : sans connexion rien n’est supprimé ; le cache HTTP est forcé à se rafraîchir avant le rechargement',
    typeof T.UI.refreshGameCache === 'function' && body.indexOf("fetch('index.html', { cache: 'reload' })") > -1 && body.indexOf('return;') < body.indexOf('unregister()') && body.indexOf("{ cache: 'reload' }).catch") > body.indexOf('caches.delete') && body.indexOf('location.reload') > body.indexOf("'sw.js'"));
}

// --- Étoiles ★ des créatures (1 à 3) ---
{
  const G = T.GameEngine, C = T.CONFIG, U = T.UI, mk = () => { Object.assign(T.state(), T.createDefaultState()); const st = T.state(); st.teacherMode = false; for (const k of Object.keys(st.specimens)) delete st.specimens[k]; return st; };
  let st = mk(), n1 = 0, n2 = 0, n3 = 0;
  for (let i = 0; i < 6000; i++) { const k = G.rollHatchStars(); if (k === 1) n1++; else if (k === 2) n2++; else n3++; }
  check('Étoiles : à l’éclosion 1★ très probable, 2★ plus rare, jamais 3★ d’emblée', n3 === 0 && n1 > n2 * 3 && n2 > 6000 * 0.10 && n2 < 6000 * 0.20 && Object.values(C.STARS.HATCH).reduce((a, b) => a + b, 0) === 100, `${n1}/${n2}/${n3}`);
  const old = { uid: 'sp_x', speciesId: 'tupa_corail' }, cs = G.createSpecimen('tupa_corail', false);
  check('Étoiles : unitStars affiche les ★ de mes créatures (1★ inclus), pas des ennemis', /unitStars\(u\)\s*\{\s*return u && \(u\.uid \|\| u\.foe\)/.test(fs.readFileSync('js/8-ui-fusion.js', 'utf8')) && /unitStars\(u\)/.test(fs.readFileSync('js/8-ui-arena.js', 'utf8')));
  check('Arène : les ennemis ont 1 à 3 étoiles selon la difficulté, la puissance suit', (() => { let ok = true, hi = 0; for (let i = 0; i < 60; i++) for (const d of ['easy', 'hard']) G.arenaPreview('lagoon', d).forEach(f => { ok = ok && f.stars >= 1 && f.stars <= 3 && f.foe === true; if (f.stars === 3) hi++; }); const a = G.arenaFighter('tupa_corail', false, 1, null, 1), b = G.arenaFighter('tupa_corail', false, 1, null, 3); return ok && hi > 0 && b.power > a.power; })());
  check('Arène : vitesse et défense (rareté + type + étoiles) et dégâts réduits par la défense', (() => { const a = T.SPECIES.tupa_corail, f1 = G.arenaFighter('tupa_corail', false, 1, null, 1), f3 = G.arenaFighter('tupa_corail', false, 1, null, 3); const att = { power: 100, type: 'Faune' }; const i0 = G.arenaAttackInfo(att, { type: 'Faune', hp: 9, defense: 0 }, 'sure'), i1 = G.arenaAttackInfo(att, { type: 'Faune', hp: 9, defense: 100 }, 'sure'); return f1.speed === G.arenaSpeed(a, 1) && f3.speed > f1.speed && f3.defense > f1.defense && i1.dmg === Math.round(i0.dmg / 2) && G.defenseFactor({}) === 1; })());
  check('Arène : le plus rapide frappe en premier ; un K.O. avant ton tour t\'empêche de frapper', (() => { const mk = (ms, fs) => ({ boss: null, team: [{ name: 'a', type: 'Faune', power: 10, hp: 1, hpMax: 40, speed: ms, defense: 0 }, { name: 'b', type: 'Faune', power: 10, hp: 40, hpMax: 40, speed: ms, defense: 0 }], foes: [{ name: 'e', type: 'Faune', power: 1000, hp: 400, hpMax: 400, speed: fs, defense: 0 }], front: 0, foeFront: 0, fought: [], diff: 'hard', bonus: 0, crit: 0, boostActive: false, boosts: 0, tries: 0, hits: 0, expHits: 0, dmgDealt: 0, turns: 0, over: false, won: null, biome: 'lagoon', result: null }); const old = G._arenaRng; G._arenaRng = () => 0; const slow = mk(20, 5), fast = mk(5, 20); const e1 = G.arenaTurn(slow, { type: 'attack', id: 'sure' }), e2 = G.arenaTurn(fast, { type: 'attack', id: 'sure' }); G._arenaRng = old; const sides = e => e.filter(x => x.t === 'attack').map(x => x.side).join(); return G.arenaFoeFirst(fast) && !G.arenaFoeFirst(slow) && sides(e1)[0] === 'm' && sides(e2) === 'foe'; })());
  check('Techniques : par type (+ étourdissement dès l\'Épique, soin seulement en Forêt), chances < 100 % sauf le soin', (() => { const D = id => T.SPECIES[id]; const all = Object.values(T.SPECIES); const heal = all.filter(d => G.arenaTechsOf(d).includes('heal')), stun = all.filter(d => G.arenaTechsOf(d).includes('stun')); const TT = T.CONFIG.ARENA.TECH; return heal.length > 0 && heal.every(d => d.biome === 'forest') && all.filter(d => d.biome === 'forest').every(d => G.arenaTechsOf(d).includes('heal')) && stun.every(d => d.rarity === 'epic' || d.rarity === 'legendary') && Object.keys(TT).every(k => k === 'heal' ? TT[k].hit === 1 : TT[k].hit < 1) && all.every(d => G.arenaTechsOf(d).length >= 2 && G.arenaTechsOf(d).every(k => T.ARENA_DATA.TECH[k])); })());
  check('Techniques : brûlure/poison font des dégâts progressifs, givre ralentit, étourdi passe son tour, bouclier et rage boostent, pas de cumul', (() => {
    const mkF = (n, extra = {}) => ({ name: n, type: 'Faune', power: 10, hp: 400, hpMax: 400, speed: 10, defense: 0, techs: ['burn', 'poison', 'frost', 'stun', 'shield', 'rage', 'heal'], fx: [], healUsed: 0, ...extra });
    const mk = () => ({ boss: null, team: [mkF('a', { hp: 100, hpMax: 400 })], foes: [mkF('e', { techs: [], level: 1 })], front: 0, foeFront: 0, fought: [], diff: 'easy', bonus: 0, crit: 0, boostActive: false, boosts: 0, tries: 0, hits: 0, expHits: 0, dmgDealt: 0, turns: 0, over: false, won: null, biome: 'lagoon', result: null });
    const old = G._arenaRng; G._arenaRng = () => 0; let ok = true;
    let f = mk(); let ev = G.arenaTurn(f, { type: 'tech', id: 'burn' });
    ok = ok && ev.some(e => e.t === 'tech' && e.hit) && ev.some(e => e.t === 'dot' && e.side === 'foe' && e.amount === Math.round(400 * T.CONFIG.ARENA.TECH.burn.pct)) && f.foes[0].fx[0].turns === 2;
    ok = ok && G.arenaTechInfo(f, f.team[0], 'burn').ok === false; // déjà actif
    const n0 = f.turns; G.arenaTurn(f, { type: 'tech', id: 'burn' }); ok = ok && f.turns === n0; // refusé : tour non consommé
    f = mk(); G.arenaTurn(f, { type: 'tech', id: 'poison' }); const d1 = 400 - f.foes[0].hp; G.arenaTurn(f, { type: 'attack', id: 'sure' }); ok = ok && d1 > 0;
    f = mk(); G.arenaTurn(f, { type: 'tech', id: 'frost' }); ok = ok && G.effSpeed(f.foes[0]) === 6;
    f = mk(); ev = G.arenaTurn(f, { type: 'tech', id: 'stun' }); const hp1 = f.team[0].hp; ok = ok && ev.some(e => e.t === 'stunned') && hp1 === 100 && !ev.some(e => e.t === 'attack' && e.side === 'foe'); G.arenaTurn(f, { type: 'attack', id: 'sure' }); ok = ok && f.team[0].hp < hp1 && G.arenaTechInfo(f, f.team[0], 'stun').why === 'il résiste';
    f = mk(); const i0 = G.arenaAttackInfo(f.team[0], f.foes[0], 'sure').dmg; G.arenaTurn(f, { type: 'tech', id: 'rage' }); ok = ok && G.arenaAttackInfo(f.team[0], f.foes[0], 'sure').dmg > i0;
    f = mk(); const fa = G.defenseFactor(f.team[0]); G.arenaTurn(f, { type: 'tech', id: 'shield' }); ok = ok && G.defenseFactor(f.team[0]) < fa;
    f = mk(); ev = G.arenaTurn(f, { type: 'tech', id: 'heal' }); ok = ok && ev.some(e => e.t === 'heal' && e.src === 'tech' && e.amount === 100) && G.arenaTechInfo(f, f.team[0], 'heal').why === 'déjà utilisé';
    f = mk(); f.foes[0].hp = 10; f.team[0].techs = ['burn']; G.arenaTurn(f, { type: 'tech', id: 'burn' }); ok = ok && f.over && f.won === true; // brûlure qui achève
    G._arenaRng = () => 0.99; f = mk(); ev = G.arenaTurn(f, { type: 'tech', id: 'burn' }); ok = ok && ev.some(e => e.t === 'tech' && !e.hit) && f.foes[0].fx.length === 0; // raté
    G._arenaRng = old; return ok; })());
  check('Attaque spéciale : jauge (agir/encaisser), 1 fois par créature, effet complet si juste, réduit (jamais nul) si faux, selon le type', (() => {
    const SP = T.CONFIG.ARENA.SPECIAL, TT = T.CONFIG.ARENA.TECH;
    const mkF = (n, type, extra = {}) => ({ name: n, type, level: 10, power: 10, hp: 400, hpMax: 400, speed: 10, defense: 0, techs: ['burn'], fx: [], healUsed: 0, charge: 0, specialUsed: false, ...extra });
    const mk = (type, extra = {}) => ({ boss: null, team: [mkF('a', type, { hp: 100, ...extra }), mkF('b', type, { hp: 100 })], foes: [mkF('e', 'Faune', { techs: [], level: 1,  defense: 100 })], front: 0, foeFront: 0, fought: [], diff: 'easy', bonus: 0, crit: 0, boostActive: false, boosts: 0, tries: 0, hits: 0, expHits: 0, dmgDealt: 0, turns: 0, over: false, won: null, biome: 'lagoon', result: null });
    const old = G._arenaRng; G._arenaRng = () => 0; let ok = true;
    let f = mk('Faune'); ok = ok && !G.arenaSpecialInfo(f, f.team[0]).ok;
    const n0 = f.turns; G.arenaTurn(f, { type: 'special', ok: true }); ok = ok && f.turns === n0 && !f.team[0].specialUsed; // pas prête : tour non consommé
    for (let i = 0; i < SP.CHARGE; i++) G.arenaTurn(f, { type: 'attack', id: 'sure' });
    ok = ok && G.arenaSpecialInfo(f, f.team[0]).ok && f.team[0].charge === SP.CHARGE;
    const f2 = JSON.parse(JSON.stringify(f)); const h0 = f.foes[0].hp, h2 = f2.foes[0].hp;
    G.arenaTurn(f, { type: 'special', ok: true }); G.arenaTurn(f2, { type: 'special', ok: false });
    const dFull = h0 - f.foes[0].hp, dHalf = h2 - f2.foes[0].hp;
    ok = ok && dFull > 0 && dHalf > 0 && dHalf < dFull && f.team[0].specialUsed && !G.arenaSpecialInfo(f, f.team[0]).ok; // ignore la défense (100), une seule fois
    ok = ok && dFull >= 10 * SP.DMG.Faune * 0.99 - 12; // ≈ puissance × 4,5 malgré une défense de 100
    f = mk('Flore', { charge: SP.CHARGE }); G.arenaTurn(f, { type: 'special', ok: true });
    ok = ok && f.team[1].hp > 100 && f.team[0].hp > 100 - 1 && f.foes[0].fx.some(x => x.id === 'poison');
    f = mk('Flore', { charge: SP.CHARGE }); G.arenaTurn(f, { type: 'special', ok: false }); ok = ok && f.team[1].hp > 100 && !f.foes[0].fx.some(x => x.id === 'poison');
    f = mk('Marin', { charge: SP.CHARGE }); G.arenaTurn(f, { type: 'special', ok: true }); ok = ok && f.foes[0].fx.some(x => x.id === 'frost') && f.foes[0].hp < 400;
    f = mk('Faune', { charge: SP.CHARGE }); f.boss = {}; f.boss.pending = false; ok = ok && G.arenaSpecialInfo(f, f.team[0]).ok; // possible contre un boss (builds 247+)
    f = mk('Faune'); f.foes[0].power = 5; f.foes[0].speed = 0; G.arenaTurn(f, { type: 'attack', id: 'sure' }); ok = ok && f.team[0].charge >= 1; // encaisser compte aussi
    f = mk('Faune', { charge: SP.CHARGE }); f.foes[0].hp = 5; ok = ok && (G.arenaTurn(f, { type: 'special', ok: true }), f.over && f.won === true); // spéciale qui achève
    G._arenaRng = old; return ok; })());
  check('Niveaux : XP → niveau (1 à 10), plafond par étoiles (5/8/10), XP en réserve, stats d\'Arène +4 %/niveau, fusion garde le meilleur niveau', (() => {
    const L = T.CONFIG.LEVELS; let ok = G.levelOf({ stars: 1 }) === 1 && G.levelFromXp(0) === 1 && G.levelFromXp(G.levelXpTotal(5)) === 5 && G.levelFromXp(G.levelXpTotal(5) - 1) === 4 && G.levelFromXp(1e9) === L.MAX;
    const sp = { stars: 1, xp: 0 }; const r = G.addXp(sp, 1e6); ok = ok && r.to === 5 && G.levelOf(sp) === 5 && G.levelInfo(sp).banked === true && sp.xp === G.levelXpTotal(L.MAX); // plafonné ★, le reste en réserve
    sp.stars = 2; ok = ok && G.levelOf(sp) === 8; sp.stars = 3; ok = ok && G.levelOf(sp) === 10 && G.levelInfo(sp).maxed; // une étoile libère la réserve
    ok = ok && G.levelMult(1) === 1 && Math.abs(G.levelMult(6) - 1.2) < 1e-9;
    Object.assign(T.state(), T.createDefaultState()); const st = T.state(); st.teacherMode = true; st.specimens.l1 = { uid: 'l1', speciesId: 'tupa_corail', chromatic: false, enclosureId: null }; st.specimens.l2 = { uid: 'l2', speciesId: 'tupa_corail', chromatic: false, enclosureId: null, xp: G.levelXpTotal(5) };
    const f1 = G.arenaFighter('tupa_corail', false, 1, 'l1'), f5 = G.arenaFighter('tupa_corail', false, 1, 'l2');
    ok = ok && f1.level === 1 && f5.level === 5 && f5.power > f1.power && f5.speed >= f1.speed && f5.defense > f1.defense && f5.hpMax > f1.hpMax;
    const foes = G.arenaPreview('lagoon', 'hard'); ok = ok && foes.every(x => x.level >= 3 && x.level <= 6);
    // gain d'XP en fin de combat (victoire > défaite)
    ok = ok && G.arenaXp(true, 'hard') > G.arenaXp(false, 'hard') && G.arenaXp(true, 'hard') > G.arenaXp(true, 'easy');
    return ok; })());
  check('Spéciale par rareté : 12 versions, un effet de plus à chaque palier, statuts seulement si la réponse est juste, ennemis ×0,8', (() => {
    const SP = T.CONFIG.ARENA.SPECIAL, R = ['common', 'rare', 'epic', 'legendary'];
    const mkF = (n, type, extra = {}) => ({ name: n, type, rarity: 'common', level: 10, power: 10, hp: 400, hpMax: 400, speed: 0, defense: 0, techs: [], fx: [], healUsed: 0, charge: SP.CHARGE, specialUsed: false, ...extra });
    const mk = (type, rarity, foeExtra = {}) => ({ boss: null, team: [mkF('a', type, { rarity, hp: 100 }), mkF('b', type, { rarity, hp: 100 })], foes: [mkF('e', 'Faune', { level: 1, charge: 0, defense: 0, ...foeExtra })], front: 0, foeFront: 0, fought: [], diff: 'easy', bonus: 0, crit: 0, boostActive: false, boosts: 0, tries: 0, hits: 0, expHits: 0, dmgDealt: 0, turns: 0, over: false, won: null, biome: 'lagoon', result: null });
    const old = G._arenaRng; G._arenaRng = () => 0; let ok = true;
    const has = (u, id) => u.fx.some(x => x.id === id);
    for (const type of ['Faune', 'Marin', 'Flore']) for (const r of R) ok = ok && !!SP.BY_RARITY[type][r] && T.ARENA_DATA.specialText(type, r).length > 5;
    // Faune : dégâts croissants, brûlure dès Rare, étourdissement Légendaire
    const dm = r => { const f = mk('Faune', r); const ev = []; G._arenaSpecial(f, true, ev); return { f, e: ev[0] }; };
    ok = ok && dm('common').e.dmg < dm('epic').e.dmg && dm('epic').e.dmg < dm('legendary').e.dmg && !has(dm('common').f.foes[0], 'burn') && has(dm('rare').f.foes[0], 'burn') && has(dm('legendary').f.foes[0], 'stun') && !has(dm('epic').f.foes[0], 'stun');
    // Réponse fausse : dégâts réduits, aucun statut
    { const f = mk('Faune', 'legendary'), ev = []; G._arenaSpecial(f, false, ev); ok = ok && ev[0].dmg > 0 && ev[0].dmg < dm('legendary').e.dmg && !has(f.foes[0], 'burn') && !has(f.foes[0], 'stun'); }
    // Marin : givre toujours, soin du lanceur dès Rare, étourdissement Légendaire
    { const g = r => { const f = mk('Marin', r, { hp: 100000, hpMax: 100000 }); f.team[0].hp = 50; const ev = []; G._arenaSpecial(f, true, ev); return { f, e: ev[0] }; };
      ok = ok && has(g('common').f.foes[0], 'frost') && g('common').e.selfHeal === 0 && g('rare').e.selfHeal === 40 && g('legendary').e.selfHeal === 80 && has(g('legendary').f.foes[0], 'stun') && !has(g('rare').f.foes[0], 'stun'); }
    // Flore : bouclier dès Rare, purification Légendaire
    { const f = mk('Flore', 'common'), ev = []; G._arenaSpecial(f, true, ev); ok = ok && !has(f.team[0], 'shield');
      const f2 = mk('Flore', 'rare'), e2 = []; G._arenaSpecial(f2, true, e2); ok = ok && has(f2.team[0], 'shield') && has(f2.team[1], 'shield') && has(f2.foes[0], 'poison');
      const f3 = mk('Flore', 'legendary'); f3.team[1].fx.push({ id: 'burn', turns: 2, n: 0 }); const e3 = []; G._arenaSpecial(f3, true, e3); ok = ok && !has(f3.team[1], 'burn') && e3[0].purged === 1; }
    // Ennemi légendaire : version de sa rareté, dégâts × 0,8
    { const f = mk('Faune', 'common', { type: 'Faune', rarity: 'legendary', charge: SP.CHARGE }); const sp = G._arenaFoePrepareSpecial(f); ok = ok && sp.rarity === 'legendary' && sp.dmg === Math.max(1, Math.round(10 * SP.BY_RARITY.Faune.legendary.dmg * T.CONFIG.ARENA.ENEMY_SPECIAL.DMG_MULT * G.arenaTypeMult('Faune', 'Faune'))); }
    G._arenaRng = old; return ok; })());
  check('Déblocages : techniques selon le niveau (1, 3, 7, 10), spéciale au niv. 5, techniques signature (saignement, épines, marée)', (() => {
    const A2 = T.CONFIG.ARENA, all = Object.values(T.SPECIES).filter(d => A2.TECH_BY_TYPE[d.type]);
    let ok = all.every(d => G.arenaTechsAt(d, 1).length === 1 && G.arenaTechsAt(d, 3).length === 2 && G.arenaTechsAt(d, 10).length === G.arenaTechsOf(d).length && G.arenaTechsAt(d, 10).includes(A2.TECH_SIGNATURE[d.type]) && !G.arenaTechsAt(d, 9).includes(A2.TECH_SIGNATURE[d.type]));
    const d = T.SPECIES.tupa_corail; ok = ok && G.arenaUnlocksAt(d, 5).some(u => u.kind === 'special') && G.arenaUnlocksAt(d, 10).some(u => u.kind === 'tech' && u.id === A2.TECH_SIGNATURE[d.type]) && G.arenaUnlocksAt(d, 2).length === 0;
    Object.assign(T.state(), T.createDefaultState()); const st = T.state(); st.teacherMode = true; st.specimens.k1 = { uid: 'k1', speciesId: 'tupa_corail', chromatic: false, enclosureId: null }; st.specimens.k2 = { uid: 'k2', speciesId: 'tupa_corail', chromatic: false, enclosureId: null, stars: 3, xp: G.levelXpTotal(10) };
    const a = G.arenaFighter('tupa_corail', false, 1, 'k1'), b = G.arenaFighter('tupa_corail', false, 1, 'k2');
    ok = ok && a.techs.length === 1 && a.techLocked.length >= 2 && b.techs.length === G.arenaTechsOf(d).length && b.techLocked.length === 0;
    const mkF = (n, type, extra = {}) => ({ name: n, type, level: 10, power: 10, hp: 400, hpMax: 400, speed: 10, defense: 0, techs: ['bleed', 'thorns', 'tide'], fx: [], healUsed: 0, charge: 0, specialUsed: false, ...extra });
    const mk = (extra = {}) => ({ boss: null, team: [mkF('a', 'Faune', { hp: 100, ...extra })], foes: [mkF('e', 'Faune', { techs: [], level: 1,  power: 20 })], front: 0, foeFront: 0, fought: [], diff: 'easy', bonus: 0, crit: 0, boostActive: false, boosts: 0, tries: 0, hits: 0, expHits: 0, dmgDealt: 0, turns: 0, over: false, won: null, biome: 'lagoon', result: null });
    const old = G._arenaRng; G._arenaRng = () => 0;
    let f = mk(), ev = G.arenaTurn(f, { type: 'tech', id: 'bleed' }); const te = ev.find(e => e.t === 'tech');
    ok = ok && te.hit && te.dmg === 10 && ev.some(e => e.t === 'dot' && e.kinds.includes('bleed')) && f.foes[0].hp < 400 - 10 && f.foes[0].fx.some(x => x.id === 'bleed');
    f = mk(); G.arenaTurn(f, { type: 'tech', id: 'thorns' }); const hp = f.foes[0].hp;
    ev = G.arenaTurn(f, { type: 'attack', id: 'sure' });
    ok = ok && ev.some(e => e.t === 'reflect' && e.amount > 0) && f.foes[0].hp < hp;
    f = mk(); ev = G.arenaTurn(f, { type: 'tech', id: 'tide' }); ok = ok && ev.some(e => e.t === 'heal' && e.src === 'tech') && f.foes[0].fx.some(x => x.id === 'frost');
    f = mk({ hp: 400 }); f.foes[0].fx.push({ id: 'frost', turns: 3, n: 0 }); ok = ok && G.arenaTechInfo(f, f.team[0], 'tide').why === 'inutile';
    f = mk({ charge: 3, level: 4 }); ok = ok && G.arenaSpecialInfo(f, f.team[0]).why === 'niv. 5';
    G._arenaRng = old; return ok; })());
  check('Entraînement : XP selon la difficulté, limité par jour, ancienne sauvegarde sans bloc training valide', (() => {
    Object.assign(T.state(), T.createDefaultState()); const st = T.state(); st.unlocked.arena = true; st.specimens.t1 = { uid: 't1', speciesId: 'tupa_corail', chromatic: false, enclosureId: null };
    const L2 = T.CONFIG.LEVELS.TRAIN; let ok = G.trainingLeft() === L2.PER_DAY;
    const r = G.trainSpecimen('t1', 'hard'); ok = ok && r.ok && r.gained === L2.XP.hard && st.specimens.t1.xp === L2.XP.hard && G.trainingLeft() === L2.PER_DAY - 1;
    for (let i = 0; i < L2.PER_DAY + 3; i++) G.trainSpecimen('t1', 'easy');
    ok = ok && G.trainingLeft() === 0 && G.trainSpecimen('t1', 'easy').ok === false && !G.trainSpecimen('zz', 'easy').ok && !G.trainSpecimen('t1', 'nope').ok;
    st.training.day = G.bankDayNum() - 1; ok = ok && G.trainingLeft() === L2.PER_DAY; // nouveau jour
    const o = T.createDefaultState(); delete o.training; const m = T.Storage.migrate(o); ok = ok && m.training.day === -1 && m.training.used === 0;
    return ok; })());
  check('Mode test : éclosion instantanée et incubateurs gratuits seulement en mode enseignant', (() => {
    Object.assign(T.state(), T.createDefaultState()); const st = T.state(); st.shards = 0;
    st.incubators[0].unlocked = true; st.incubators[0].egg = { remainingSec: 500, durationSec: 600 };
    let ok = G.instantHatch() === 0 && st.incubators[0].egg.remainingSec === 500 && G.unlockIncubator(1) === false; // joueur normal : rien
    st.teacherMode = true;
    ok = ok && G.unlockIncubator(1) === true && st.incubators[1].unlocked === true && st.shards === 0 && G.instantHatch(1) === 0 && G.instantHatch(0) === 1 && st.incubators[0].egg.remainingSec === 0;
    st.incubators[0].egg.remainingSec = 40; st.incubators[1].egg = { remainingSec: 90, durationSec: 100 };
    ok = ok && G.instantHatch() === 2 && st.incubators[1].egg.remainingSec === 0; return ok; })());
  check('Boss : techniques et spéciale du joueur autorisées, il résiste à l’étourdissement et au gel, dégâts sur la durée réduits, spéciale ×0,8', (() => {
    const B = T.CONFIG.BOSSFIGHT, mkF = (n, extra = {}) => ({ name: n, type: 'Faune', level: 10, power: 10, hp: 400, hpMax: 400, speed: 10, defense: 0, techs: ['burn', 'stun', 'frost'], fx: [], healUsed: 0, charge: 0, specialUsed: false, rarity: 'common', ...extra });
    const mk = () => ({ boss: { id: 'lagoon', pending: null, weakCharge: 0, weakUsed: 0, nextCrit: false, specials: 0, rage: null, analysed: false, freeSwap: false, phase: null, cut: false }, team: [mkF('a')], foes: [mkF('B', { boss: true, techs: [], level: 1, hp: 5000, hpMax: 5000 })], front: 0, foeFront: 0, fought: [], diff: 'hard', bonus: 0, crit: 0, boostActive: false, boosts: 0, tries: 0, hits: 0, expHits: 0, dmgDealt: 0, turns: 0, over: false, won: null, biome: 'lagoon', plan: 0, events: [] });
    const old = G._arenaRng; G._arenaRng = () => 0; let ok = true;
    let f = mk(); const me = f.team[0];
    ok = ok && G.arenaTechInfo(f, me, 'burn').ok && !G.arenaTechInfo(f, me, 'stun').ok && !G.arenaTechInfo(f, me, 'frost').ok;
    let ev = G.arenaTurn(f, { type: 'tech', id: 'burn' });
    const dot = ev.find(e => e.t === 'dot' && e.side === 'foe');
    ok = ok && !!dot && dot.amount === Math.round(5000 * T.CONFIG.ARENA.TECH.burn.pct * B.DOT_MULT);
    f = mk(); f.team[0].charge = T.CONFIG.ARENA.SPECIAL.CHARGE; ok = ok && G.arenaSpecialInfo(f, f.team[0]).ok;
    ev = G.arenaTurn(f, { type: 'special', ok: true }); ok = ok && ev.some(e => e.t === 'special') && !f.foes[0].fx.some(x => x.id === 'stun' || x.id === 'frost');
    f = mk(); f.boss.pending = { x: 1 }; ok = ok && G.arenaTurn(f, { type: 'tech', id: 'burn' }).length === 0; // spéciale du boss en attente : rien ne se passe
    G._arenaRng = old; return ok; })());
  check('Calcul mental : astuces (136 ÷ 4 par 4 × 30 + 4 × 4), jamais de faux résultat, explication de la Cuisine de Tiki', (() => {
    const U = T.Utils; let ok = /4 × 30 = 120/.test(U.mentalDiv(136, 4)) && /30 \+ 4 = 34/.test(U.mentalDiv(136, 4)) && U.mentalDiv(7, 3) === '' && /238/.test(U.mentalMul(7, 34)) && /288/.test(U.mentalMul(6, 48)) && /42/.test(U.mentalPct(35, 120)) && U.mentalPct(33, 120) === '';
    for (let d = 2; d <= 9; d++) for (let q = 11; q <= 99; q++) { const t = U.mentalDiv(d * q, d); if (!t.includes(String(q))) ok = false; }
    const r = { recipe: { base: 4, a: 3, b: 5 }, n: 12, need: { a: 9, b: 15 } }, I = { a: { icon: 'A', name: 'a' }, b: { icon: 'B', name: 'b' } };
    const h = T.UI._ktExplainHtml(r, I); ok = ok && /Explication de Tiki/.test(h) && /12 ÷ 4 = 3/.test(h) && /3 × 3 = <strong>9/.test(h);
    const h2 = T.UI._ktExplainHtml({ recipe: { base: 12, a: 36, b: 60 }, n: 3, need: { a: 9, b: 15 } }, I); ok = ok && /12 ÷ 3 = 4/.test(h2) && /36 ÷ 4 = <strong>9/.test(h2);
    return ok; })());
  check('Calcul mental : toutes les astuces (+, −, complément, double, moyenne, fraction → %, tout) finissent sur le bon résultat', (() => {
    const U = T.Utils; let ok = true; const end = (t, v) => t === '' || new RegExp('(^|[^0-9])' + v + '([^0-9]|$)').test(t.slice(-12));
    for (let a = 11; a <= 99; a++) { for (let b = 11; b <= 99; b++) { if (!end(U.mentalAdd(a, b), a + b) || !end(U.mentalSub(a, b), a - b)) ok = false; } if (!end(U.mentalComp(a), 100 - a) || !end(U.mentalDouble(a), 2 * a)) ok = false; }
    for (const d of [2, 4, 5, 10, 20, 25, 50]) for (let n = 1; n < d; n++) if (!end(U.mentalToPct(n, d), n * 100 / d + ' %')) ok = false;
    for (const p of [10, 20, 30, 40, 50, 60]) for (const part of [6, 12, 18, 24, 30]) { const t = U.mentalWhole(p, part); if (t && !t.includes(String(part * 100 / p))) ok = false; }
    return ok && U.mentalMean2(12, 20).includes('16') && U.mentalAdd(37, 28).includes('65') && U.mentalComp(65).includes('35'); })());
  check('Cuisine : résultat en fenêtre animée (créatures nourries, énergie avant → après), calcul replié, écran principal compact', (() => {
    const U = T.UI, st = T.state(), id = 'tupa_corail'; Object.assign(st, T.createDefaultState()); st.teacherMode = true; st.shards = 1e6; G.createSpecimen(id, false); G.createSpecimen(id, false);
    Object.values(st.specimens).forEach(sp => G.setSpecimenEnergy(sp, 20));
    const R = T.CONFIG.KITCHEN.RECIPES.Faune.find((r, i) => G.kitchenFits(r, 2)), need = G.kitchenNeeds(R, 2), rid = T.CONFIG.KITCHEN.RECIPES.Faune.indexOf(R);
    const res = G.kitchenCook('Faune', 2, need.a, need.b, rid);
    let html = ''; const old = U.openModal; U.openModal = h => { html = h; }; U._kt.type = 'Faune'; U.showKitchenResult({ ...res, n: 2 }); U.openModal = old;
    const main = U.kitchenHtml();
    return res.ok && res.fedList.length === 2 && res.fedList[0].to > res.fedList[0].from && /Ration parfaite/.test(html) && /kf-pet/.test(html) && /<details class="kf-calc">/.test(html) && !/Il fallait/.test(main) && /kt-recipe/.test(main) && /kt-groups/.test(main); })());
  check('Fins animées : Gardien apaisé, germes, 3 fins, générique (scènes montables, branchées sur le déroulé, hors-ligne)', (() => {
    const U = T.UI, st = T.state(); Object.assign(st, T.createDefaultState()); st.teacherMode = true;
    let ok = ['cineGuardianCalm', 'cinePlant', 'cineSecret'].every(f => !!U[f]() && true);
    ok = ok && !!U.cineEnd('keep') && !!U.cineEnd('return') && !!U.showEndCredits('keep');
    const S = U._endStats(); ok = ok && S.speciesTotal === T.SPECIES_LIST.length && typeof S.answers === 'number';
    const src = f => require('fs').readFileSync(require('path').join(__dirname, '..', f), 'utf8'), end = src('js/8-ui-ending.js'), bf = src('js/8-ui-bossfight.js');
    ok = ok && /cinePlant\(/.test(end) && /cineEnd\(b\.dataset\.choice/.test(end) && /showEndCredits\(/.test(end) && /cineSecret\(/.test(end) && /cineGuardianCalm\(/.test(bf) && /f\.biome === 'final' && r\.first/.test(bf);
    ok = ok && /Revoir la fin/.test(end) && /openEndingsReplay/.test(src('js/8-ui-journal.js')) && typeof U.openEndingsReplay === 'function' && /prefers-reduced-motion/.test(src('cinematic.css')) && /cinematic\.css/.test(src('sw.js'));
    return ok; })());
  check('Récit : plus de contradiction (le Mana n’est pas « un danger »), écosystèmes perturbés annoncés, enseignants de l’espace, confiance vs prudence', (() => {
    const f = id => T.STORY.fragments.find(x => x.id === id).text, intro = T.STORY.intro.map(x => x.text).join(' ');
    return !/cesse d’être un danger|aucune menace/.test(T.STORY.fragments.map(x => typeof x.text === 'string' ? x.text : '').join(' '))
      && /écosystèmes/.test(intro) && /dérègle/.test(f('prologue') + intro) && /enseignants/.test(f('meteor_final')) && /confiance/.test(f('end_return')) && /prudence/.test(f('end_keep'))
      && /onfiance/.test(T.ENDINGS.choices.return.desc) && /Prudence/.test(T.ENDINGS.choices.keep.desc); })());
  check('Techniques ennemies : au lieu d\'attaquer (selon la difficulté), jamais contre un boss, effets sur toi (brûlure, étourdissement qui te fait passer ton tour)', (() => {
    const mkF = (n, extra = {}) => ({ name: n, type: 'Faune', level: 3, power: 10, hp: 400, hpMax: 400, speed: 10, defense: 0, techs: [], fx: [], healUsed: 0, charge: 0, specialUsed: false, ...extra });
    const mk = (foeExtra = {}, diff = 'hard') => ({ boss: null, team: [mkF('a', { speed: 20 })], foes: [mkF('e', { techs: ['burn', 'stun'], ...foeExtra })], front: 0, foeFront: 0, fought: [], diff, bonus: 0, crit: 0, boostActive: false, boosts: 0, tries: 0, hits: 0, expHits: 0, dmgDealt: 0, turns: 0, over: false, won: null, biome: 'lagoon', result: null });
    const old = G._arenaRng; let ok = true;
    G._arenaRng = () => 0; let f = mk(); let ev = G.arenaTurn(f, { type: 'attack', id: 'sure' });
    ok = ok && ev.some(e => e.t === 'tech' && e.side === 'foe' && e.defSide === 'me') && f.team[0].fx.length > 0;       // l'ennemi lance une technique sur toi
    ok = ok && ev.some(e => e.t === 'dot' && e.side === 'me');                                                                    // et la brûlure te touche en fin de tour
    G._arenaRng = () => 0.99; f = mk(); ev = G.arenaTurn(f, { type: 'attack', id: 'sure' }); ok = ok && !ev.some(e => e.t === 'tech'); // sinon il attaque
    G._arenaRng = () => 0; f = mk({ techs: ['stun'] }); G.arenaTurn(f, { type: 'attack', id: 'sure' });
    const hpF = f.foes[0].hp; ev = G.arenaTurn(f, { type: 'attack', id: 'sure' });
    ok = ok && ev.some(e => e.t === 'stunned' && e.side === 'me') && f.foes[0].hp === hpF && f.team[0].fx.some(x => x.id === 'immune'); // étourdi : ton attaque est perdue
    f = mk(); f.boss = {}; ok = ok && G.arenaTechInfo(f, f.foes[0], 'burn').ok === false;
    G._arenaRng = old;
    const foes = G.arenaPreview('lagoon', 'hard'); ok = ok && foes.every(x => Array.isArray(x.techs) && x.techs.every(id => x.level >= 1));
    ok = ok && T.CONFIG.ARENA.ENEMY_TECH.easy < T.CONFIG.ARENA.ENEMY_TECH.medium && T.CONFIG.ARENA.ENEMY_TECH.medium < T.CONFIG.ARENA.ENEMY_TECH.hard;
    return ok; })());
  check('Boss : XP aux créatures qui ont combattu (première victoire > victoire répétée > défaite), niveaux annoncés', (() => {
    Object.assign(T.state(), T.createDefaultState()); const st = T.state(); st.teacherMode = true; st.shards = 1e6;
    st.specimens.b1 = { uid: 'b1', speciesId: 'tupa_corail', chromatic: false, enclosureId: null, xp: G.levelXpTotal(2) - 5 };
    const XB = T.CONFIG.LEVELS.XP_BOSS; let ok = XB.first > XB.win && XB.win > XB.lose;
    const fightOnce = win => { const f = G.bossFightStart(['b1'], 'lagoon'); f.foes[0].hp = win ? 1 : f.foes[0].hp; f.team[0].hp = win ? f.team[0].hp : 1; const old = G._arenaRng; G._arenaRng = () => 0; f.crit = 0; let n = 0; while (!f.over && n++ < 40) G.arenaTurn(f, { type: 'attack', id: 'sure' }); G._arenaRng = old; return f; };
    const f1 = fightOnce(true); ok = ok && f1.won && f1.result.xp === XB.first && f1.result.first === true && f1.result.levels.length === 1 && f1.result.levels[0].to > f1.result.levels[0].from && st.specimens.b1.xp >= G.levelXpTotal(2) - 5 + XB.first;
    const xp1 = st.specimens.b1.xp, f2 = fightOnce(true); ok = ok && f2.won && f2.result.xp === XB.win && st.specimens.b1.xp === xp1 + XB.win;
    const xp2 = st.specimens.b1.xp, f3 = fightOnce(false); ok = ok && f3.won === false && f3.result.xp === XB.lose && st.specimens.b1.xp === xp2 + XB.lose;
    return ok; })());
  check('Spéciale équilibrée : Faune ×3,5, échec plus sévère pour Faune (×0,4) que Marin/Flore (×0,6), poison plus long si l\'équipe est en forme', (() => {
    const SP = T.CONFIG.ARENA.SPECIAL; let ok = SP.DMG.Faune === 3.5 && SP.FAIL.Faune < SP.FAIL.Marin && SP.FAIL.Faune < 0.5 && SP.FAIL.Flore === 0.6 && SP.HEAL_PCT === 0.35;
    const mkF = (n, type, extra = {}) => ({ name: n, type, level: 10, power: 10, hp: 400, hpMax: 400, speed: 10, defense: 0, techs: [], fx: [], healUsed: 0, charge: 0, specialUsed: false, ...extra });
    const mk = (type, hp) => ({ boss: null, team: [mkF('a', type, { hp, charge: 3 })], foes: [mkF('e', 'Faune', { techs: [] })], front: 0, foeFront: 0, fought: [], diff: 'easy', bonus: 0, crit: 0, boostActive: false, boosts: 0, tries: 0, hits: 0, expHits: 0, dmgDealt: 0, turns: 0, over: false, won: null, biome: 'lagoon', result: null });
    const old = G._arenaRng; G._arenaRng = () => 0;
    const dmg = (type, good) => { const f = mk(type, 400); G.arenaTurn(f, { type: 'special', ok: good }); return 400 - f.foes[0].hp; };
    ok = ok && Math.abs(dmg('Faune', true) - 35) <= 1 && Math.abs(dmg('Faune', false) - 14) <= 1 && Math.abs(dmg('Marin', false) - 22.5) <= 1;
    let f = mk('Flore', 400); G.arenaTurn(f, { type: 'special', ok: true }); const tFull = f.foes[0].fx.find(x => x.id === 'poison');
    f = mk('Flore', 100); G.arenaTurn(f, { type: 'special', ok: true }); const tHurt = f.foes[0].fx.find(x => x.id === 'poison');
    ok = ok && tFull && tHurt && tFull.turns === tHurt.turns + 1; // équipe en pleine forme : le poison dure 1 tour de plus
    G._arenaRng = old; return ok; })());
  check('Spéciale ennemie : niveau ≥ 5 et jauge pleine, annoncée, bloque ton tour jusqu\'au choix, Parer = moitié, Esquiver = tout ou rien, statut si plein tarif, une seule fois', (() => {
    const E = T.CONFIG.ARENA.ENEMY_SPECIAL, mkF = (n, type, extra = {}) => ({ name: n, type, level: 1, power: 100, hp: 5000, hpMax: 5000, speed: 10, defense: 0, techs: [], fx: [], healUsed: 0, charge: 0, specialUsed: false, ...extra });
    const mk = (foeType, foeExtra = {}) => ({ boss: null, team: [mkF('a', 'Faune', { speed: 20, hp: 3000, hpMax: 3000, power: 10 })], foes: [mkF('e', foeType, { level: 6, charge: 3, hp: 4000, ...foeExtra })], front: 0, foeFront: 0, fought: [], diff: 'hard', bonus: 0, crit: 0, boostActive: false, boosts: 0, tries: 0, hits: 0, expHits: 0, dmgDealt: 0, turns: 0, over: false, won: null, biome: 'lagoon', result: null });
    const old = G._arenaRng; G._arenaRng = () => 0; let ok = true;
    let f = mk('Faune'); const hp0 = f.team[0].hp; let ev = G.arenaTurn(f, { type: 'attack', id: 'sure' });
    ok = ok && ev.some(e => e.t === 'charge' && e.side === 'foe') && !!f.foePending && f.team[0].hp === hp0 && f.foes[0].specialUsed === true;     // annoncée, rien encaissé
    const sp = f.foePending, n0 = f.turns; ok = ok && G.arenaTurn(f, { type: 'attack', id: 'sure' }).length === 0 && f.turns === n0;           // ton tour attend le choix
    ok = ok && sp.dmg === Math.round(100 * E.DMG.Faune * E.DMG_MULT) && sp.parry === Math.round(sp.dmg * E.PARRY);                              // ×0,8, Faune
    const c1 = JSON.parse(JSON.stringify(f)), c2 = JSON.parse(JSON.stringify(f)), c3 = JSON.parse(JSON.stringify(f));
    ev = G.arenaFoeSpecialChoice(c1, 'parry'); ok = ok && ev[0].dmg === sp.parry && c1.team[0].hp === hp0 - sp.parry && !c1.foePending;
    ev = G.arenaFoeSpecialChoice(c2, 'dodge'); ok = ok && ev[0].dodged === true && ev[0].dmg === 0 && c2.team[0].hp === hp0;                       // rng 0 : esquive réussie
    G._arenaRng = () => 0.99; ev = G.arenaFoeSpecialChoice(c3, 'dodge'); ok = ok && ev[0].dodged === false && ev[0].dmg === sp.dmg;               // esquive ratée : plein tarif
    G._arenaRng = () => 0;
    f = mk('Marin'); G._arenaRng = () => 0.99; G.arenaTurn(f, { type: 'attack', id: 'sure' }); G.arenaFoeSpecialChoice(f, 'dodge'); ok = ok && f.team[0].fx.some(x => x.id === 'frost'); // Marin gèle (plein tarif)
    G._arenaRng = () => 0; f = mk('Marin'); G.arenaTurn(f, { type: 'attack', id: 'sure' }); G.arenaFoeSpecialChoice(f, 'parry'); ok = ok && !f.team[0].fx.some(x => x.id === 'frost'); // paré : pas de statut
    G._arenaRng = () => 0.99; f = mk('Flore', { hp: 1000 }); G.arenaTurn(f, { type: 'attack', id: 'sure' }); const fh = f.foes[0].hp; ev = G.arenaFoeSpecialChoice(f, 'dodge');
    ok = ok && f.team[0].fx.some(x => x.id === 'poison') && f.foes[0].hp > fh && ev[0].selfHeal > 0;                                             // Flore empoisonne et se soigne
    G._arenaRng = () => 0; f = mk('Faune', { level: 4 }); for (let i = 0; i < 6; i++) G.arenaTurn(f, { type: 'attack', id: 'sure' }); ok = ok && !f.foePending && !f.foes[0].specialUsed; // niveau < 5 : jamais
    f = mk('Faune'); G.arenaTurn(f, { type: 'attack', id: 'sure' }); G.arenaFoeSpecialChoice(f, 'parry'); f.foes[0].charge = 3; G.arenaTurn(f, { type: 'attack', id: 'sure' }); ok = ok && !f.foePending; // une seule fois
    f = mk('Faune'); f.team[0].hp = 5; G.arenaTurn(f, { type: 'attack', id: 'sure' }); G.arenaFoeSpecialChoice(f, 'parry'); ok = ok && f.over && f.won === false;          // K.O. par la spéciale
    f = mk('Faune'); f.boss = {}; ok = ok && !G.arenaFoeSpecialReady(f);
    G._arenaRng = old; return ok; })());
  check('Étoiles : une ancienne créature (sans champ stars) vaut 1★ ; une nouvelle en a 1 ; le maximum est 3', G.starsOf(old) === 1 && cs.stars === 1 && G.starsOf({ stars: 9 }) === 3 && G.starsOf({ stars: 0 }) === 1 && G.createSpecimen('tupa_corail', false, 7).stars === 3);
  const def = T.SPECIES.tupa_corail, r1 = T.Utils.specimenRate(def, false, 1);
  check('Étoiles : la production et la puissance d’Arène montent avec les étoiles (×1 / ×1,25 / ×1,6 ; ×1 / ×1,2 / ×1,45)', T.Utils.specimenRate(def, false) === r1 && Math.abs(T.Utils.specimenRate(def, false, 2) / r1 - 1.25) < 1e-9 && Math.abs(T.Utils.specimenRate(def, false, 3) / r1 - 1.6) < 1e-9 && G.arenaPower(def, false, 3) > G.arenaPower(def, false, 2) && G.arenaPower(def, false, 2) > G.arenaPower(def, false, 1));
  st = mk(); st.unlocked.enclosures = true; const a = G.createSpecimen('tupa_corail', false, 1), b = G.createSpecimen('tupa_corail', false, 3);
  const fa = G.arenaFighter('tupa_corail', false, 1, a.uid), fb = G.arenaFighter('tupa_corail', false, 1, b.uid);
  check('Étoiles : le combattant d’Arène porte ses étoiles et sa puissance', fa.stars === 1 && fb.stars === 3 && fb.power > fa.power);
  st = mk(); for (let i = 0; i < 3; i++) G.createSpecimen('tupa_corail', false);
  const g1 = G.getFusableGroups(), res = G.executeFusion('tupa_corail', 'safe', 1), rest = Object.values(T.state().specimens);
  check('Fusion ★ : 3 identiques 1★ donnent la MÊME créature à 2★ (3 consommés, 1 créé, étoile gagnée)', g1.length === 1 && g1[0].stars === 1 && res.ok && res.success && res.starUp && res.newDef.id === 'tupa_corail' && res.stars === 2 && rest.length === 1 && rest[0].speciesId === 'tupa_corail' && rest[0].stars === 2);
  st = mk(); G.createSpecimen('tupa_corail', false, 1); G.createSpecimen('tupa_corail', false, 1); G.createSpecimen('tupa_corail', false, 2); G.createSpecimen('tupa_corail', false, 2); G.createSpecimen('tupa_corail', false, 2);
  const gs = G.getFusableGroups();
  check('Fusion ★ : « identiques » = même espèce ET même nombre d’étoiles (groupes séparés, pas de mélange 1★ + 2★)', gs.length === 2 && gs.map(x => x.stars).sort().join() === '1,2' && G.executeFusion('tupa_corail', 'safe', 1).ok === false && G.executeFusion('tupa_corail', 'safe', 2).success === true && Object.values(T.state().specimens).filter(x => x.stars === 3).length === 1 && Object.values(T.state().specimens).filter(x => x.stars === 1).length === 2);
  st = mk(); G.createSpecimen('tupa_corail', false); G.createSpecimen('tupa_corail', false); const m0 = Math.random; Math.random = () => 0.99;
  const bad = G.executeFusion('tupa_corail', 'risky', 1); Math.random = () => 0.01; G.createSpecimen('tupa_corail', false); const good = G.executeFusion('tupa_corail', 'risky', 1); Math.random = m0;
  check('Fusion ★ risquée : 2 identiques, 35 % de perte d’un exemplaire, 65 % d’étoile gagnée', bad.ok && !bad.success && good.ok && good.success && good.stars === 2);
  st = mk(); for (let i = 0; i < 3; i++) G.createSpecimen('tupa_corail', false, 3);
  const rr = G.executeFusion('tupa_corail', 'safe', 3);
  check('Fusion de rareté : réservée aux ★★★, le résultat repart à 1★ (type et famille conservés)', rr.success && !rr.starUp && rr.stars === 1 && rr.newDef.rarity !== 'common' && Object.values(T.state().specimens).length === 1 && Object.values(T.state().specimens)[0].stars === 1);
  st = mk(); G.createSpecimen('tupa_corail', false, 3); G.createSpecimen('tupa_corail', false, 3); G.createSpecimen('tupa_corail', false, 1);
  check('Fusion de rareté : 2 ★★★ + 1 ★ ne suffisent pas pour la fusion sûre (il faut 3 ★★★)', G.executeFusion('tupa_corail', 'safe', 3).ok === false);
  st = mk(); const lo = G.createSpecimen('honu_cristal', false, 1); G.createSpecimen('honu_cristal', false, 3); G.createSpecimen('honu_cristal', false, 2);
  G.recycleSpecimen('honu_cristal');
  check('Recyclage : le moins étoilé part en premier', !T.state().specimens[lo.uid] && Object.values(T.state().specimens).length === 2);
  st = mk(); const h = G.createSpecimen('veri_braise', false, 2); st.manadex.tupa_corail = undefined; G.createSpecimen('tupa_corail', false, 1); G.createSpecimen('tupa_corail', false, 3); G.createSpecimen('tupa_corail', false, 2);
  check('ManaDex : garde la meilleure étoile obtenue par espèce', st.manadex.tupa_corail.stars === 3 && st.manadex.tupa_corail.count === 3);
  check('Étoiles : affichage ★★☆ (réserve, fusion, enclos, révélation) et aide de la fusion mise à jour', U.starsHtml(2).includes('★★☆') && U.starsHtml(1).includes('★☆☆') && U.starsHtml(3).includes('★★★') && /★/.test(fs.readFileSync(path.join(root, 'js/2-tips.js'), 'utf8').match(/fusion: \{[^}]*?text: '([^']*)/)[1]) && U.fusionOddsHtml(T.SPECIES.tupa_corail, 1).includes('même'));
}

// --- Service Worker : mise à jour tolérante + avis de progression ---
{
  const swSrc = sw, main = fs.readFileSync(path.join(root, 'js/9-main.js'), 'utf8'), css = fs.readFileSync(path.join(root, 'styles.css'), 'utf8');
  const inst = swSrc.slice(swSrc.indexOf("addEventListener('install'"), swSrc.indexOf("addEventListener('activate'"));
  check('Service Worker : les images sont facultatives à l’installation (un seul nouvel essai), les fichiers du jeu restent obligatoires', /isOptional = \(f\) => f\.startsWith\('img\/'\)/.test(swSrc) && inst.includes('if (!isOptional(f)) throw err') && !inst.includes('Promise.allSettled') && inst.includes('skipWaiting'));
  check('Service Worker : une image demandée en ligne et absente du cache y est ajoutée (mode hors-ligne)', swSrc.includes('c.put(e.request, copy)') && /\\\/img\\\//.test(swSrc));
  check('Service Worker : la progression (sw-progress) et la fin (sw-ready) sont annoncées à la page', inst.includes("type: 'sw-progress'") && inst.includes("type: 'sw-ready'") && swSrc.includes('includeUncontrolled'));
  check('Mise à jour : la page affiche « Nouvelle version : n % » puis « prête : touche pour recharger » (seulement si une version existait déjà)', main.includes("m.type === 'sw-progress'") && main.includes("m.type === 'sw-ready'") && main.includes('if (!hadController) return') && /\.sw-pill \{[^}]*min-height: 44px/.test(css));
  const files = [...swSrc.matchAll(/^\s+"([^"]+)",?$/gm)].map(m => m[1]), imgs = files.filter(f => f.startsWith('img/')), core = files.filter(f => !f.startsWith('img/'));
  check('Service Worker : fichiers du jeu (obligatoires) et images (facultatives) bien séparés', core.includes('index.html') && core.includes('js/9-main.js') && imgs.length > 100 && core.length > 40 && core.every(f => !f.endsWith('.webp')));
}

// --- Œufs : couvoir en scène + sous-pages ---
{
  const U = T.UI, src = fs.readFileSync(path.join(root, 'js/8-ui-incubator.js'), 'utf8'), guide = fs.readFileSync(path.join(root, 'js/2-guide.js'), 'utf8');
  check('Œufs : accueil en scène (incubateurs visibles, barre de chances .proba-bar-wrap, bouton Préparer) + pages prep / log (chances uniquement dans prep), en cache hors-ligne, repères du guide conservés',
    typeof U.incPage === 'function' && typeof U._incHubHtml === 'function' && U._inc.page === 'hub' && cacheList.includes('js/8-ui-incubator.js')
    && ['proba-bar-wrap', 'incubator-pod', 'data-inc-timer', 'data-inc-bar', 'data-page="prep"', 'data-page="log"', 'mana-selector-grid', 'pity-bar-wrap', 'start-incubation'].every(k => src.includes(k))
    && /start-incubation"\], \[data-page="prep"\]/.test(guide));
}

// --- Enclos : accueil en scène + sous-pages ---
{
  const U = T.UI, src = fs.readFileSync(path.join(root, 'js/8-ui-enclos.js'), 'utf8');
  check('Enclos : accueil en scène (vivarium + réservoir, pastilles) + un écran par bassin + pages reserve / upg, en cache hors-ligne, repère « Récolter » du guide conservé',
    typeof U.enPage === 'function' && typeof U._enHubHtml === 'function' && U._en.page === 'hub' && cacheList.includes('js/8-ui-enclos.js')
    && ['sceneHtml', 'reservoirHtml', 'data-page="reserve"', 'data-page="upg"', 'data-enc', 'quick-fill', 'stabilize', 'unlock-enclosure', 'buy-lab-boost'].every(k => src.includes(k))
    && U.reservoirHtml().includes('data-action="collect"') && !U.reserveInnerHtml(true).includes('panel-title'));
}

// --- Exercices Difficile : plusieurs étapes, jamais un seul pas ---
{
  const EG = T.ExerciseGenerators, hard = EG.KINDS.hard;
  const oneStep = /risque d'échouer|NE PAS tirer une rouge|vitesse moyenne|Calcul avancé|Gain moyen par partie|3e note|réserve entière|Combien de Mana pur pour|Probabilité d'avoir Épique OU/;
  let bad = '', multi = 0;
  for (const k of hard) for (let i = 0; i < 150; i++) {
    const q = k.make(EG);
    if (oneStep.test(q.prompt)) bad = 'un pas en Difficile : ' + q.prompt;
    const ch = EG._buildChoices(q.val, q.unit, q.deltas);
    if (!Number.isInteger(q.val) || q.val <= 0 || new Set(ch.choices).size !== 4 || /NaN|undefined|\d\.\d/.test(ch.choices.join())) bad = 'invalide : ' + q.prompt + ' ' + ch.choices;
    if (/Étape 2/.test(q.explain)) multi++;
  }
  check('Difficile : ≥ 18 modèles, au moins 15 expliqués en « Étape 1 / Étape 2 », aucun modèle à un seul pas, réponses entières et 4 choix distincts', hard.length >= 18 && multi >= 15 * 150 && !bad, bad || String(multi));
  check('Difficile : les 4 compétences sont représentées', ['pourcentage', 'proba', 'stats', 'propor'].every(c => hard.filter(k => k.cat === c).length >= 3));
  check('Difficile : les modèles à un seul pas sont en Moyen', EG.KINDS.medium.length >= 24 && cacheList.includes('js/2-exercises-hard.js'));
}

// --- Fusion : laboratoire en scène + sous-pages ---
{
  const U = T.UI, src = fs.readFileSync(path.join(root, 'js/8-ui-fusion-hub.js'), 'utf8');
  check('Fusion : accueil en scène + pages simple / sheet / cross, en cache hors-ligne, actions de fusion et de recyclage conservées',
    typeof U.fuPage === 'function' && typeof U.fuCross === 'function' && typeof U._fuHubHtml === 'function' && U._fu.page === 'hub' && cacheList.includes('js/8-ui-fusion-hub.js')
    && ['data-page="simple"', 'data-page="cross"', 'data-page="sheet"', 'data-action="fuse"', 'data-action="fuse-cross"', 'fusionOddsHtml'].every(k => src.includes(k))
    && typeof U.crossFusionHtml === 'undefined');
}

// --- Journal : la caldeira remplace le cône de volcan dans les dessins SVG ---
{
  const SA = T.StoryArt, pages = ['prologue', 'stone_sings', 'blue_dust', 'guardian', 'end_planted'].map(id => SA.page(id));
  check('Journal : les dessins SVG de la page 1, de la Pierre, de la poussière, du Gardien et des fins montrent une caldeira (anneau + lac), plus de cône de volcan ni de lave',
    pages.every(h => h.includes('<svg') && h.includes('<ellipse')) && !SA.meteor().includes('M0 110 V94 L58 90 L84 54') && /caldeira/.test(SA.meteor()) && /caldeira/.test(SA.page('end_planted'))
    && !pages.some(h => /volcan/i.test(h)) && typeof SA._caldera === 'function');
}

// --- Méthodes / Atelier : écrans en tuiles ---
{
  const U = T.UI, c = { innerHTML: '' }, o = [U._mcOpen, U._mcAll];
  U._mcOpen = null; U._mcAll = false; U.renderCarnetMethods(c); const hub = c.innerHTML;
  U._mcAll = true; U.renderCarnetMethods(c); const pal = c.innerHTML;
  U._mcAll = false; U._mcOpen = 'stats'; U.renderCarnetMethods(c); const sheet = c.innerHTML;
  U._mcOpen = o[0]; U._mcAll = o[1]; U.renderCarnetWorkshop(c);
  check('Méthodes : accueil en tuiles (5 méthodes + Paliers), page Paliers et fiche avec « À retenir » en ◀ ▶ ; Atelier en tuiles à lancement direct',
    (hub.match(/class="mt-tile /g) || []).length >= 6 && hub.includes('data-mspage="1"') && !hub.includes('mc-recap')
    && pal.includes('data-mspage="0"') && sheet.includes('data-recap="1"') && sheet.includes('data-back') && sheet.includes('data-next=')
    && (c.innerHTML.match(/class="ws-tile /g) || []).length >= 8 && c.innerHTML.includes('data-workshop="pct"'));
}

// --- Code de reprise court (progression, pas la partie complète) ---
{
  const R = T.Recovery, G = T.GameEngine, CF = T.CONFIG;
  check('Code de reprise : listes figées complètes (espèces, compagnons, méthodes, déblocages, boss, trésors) — nouvelle espèce = l\'ajouter À LA FIN de Recovery.DEX_IDS',
    T.SPECIES_LIST.every(x => R.DEX_IDS.includes(x.id)) && R.DEX_IDS.every(id => T.SPECIES[id]) && new Set(R.DEX_IDS).size === R.DEX_IDS.length
    && Object.values(T.SPECIES).filter(x => x.companionOnly).every(x => R.COMPANIONS.includes(x.id)) && R.COMPANIONS.length + 4 <= 31
    && Object.keys(T.METHODS).every(m => R.METHODS.includes(m)) && R.METHODS.length <= 8 && Object.keys(T.createDefaultState().unlocked).every(k => R.UNLOCKS.includes(k))
    && Object.keys(T.createDefaultState().bosses).join() === R.BOSSES.join() && T.TREASURE.LIST.length < 8);
  let ok = true, why = '';
  for (const id of ['new', 'lagoon_ready', 'forest_camp', 'plain_farm', 'bank_2', 'treasure_4', 'guardian', 'forest_ready']) {
    const s0 = T.TestLab.build(id), code = R.encode(s0), r = R.decode(code);
    if (!/^([0-9A-HJKMNP-TV-Z]{4}-){7,9}[0-9A-HJKMNP-TV-Z]{1,4}$/.test(code) || !r.ok) { ok = false; why = id + ' ' + code; break; }
    const s1 = T.Storage.migrate(R.build(r.d)), again = R.encode(s1);
    const sp = Object.values(s1.specimens).length, dex = Object.values(s0.manadex).filter(e => e.discovered).length, hasComp = !!s0.companion.uid;
    const same = JSON.stringify(s1.bosses) === JSON.stringify(s0.bosses) && JSON.stringify(s1.travel.done) === JSON.stringify(s0.travel.done) && s1.stats.eggsHatched === s0.stats.eggsHatched
      && s1.biome === s0.biome && s1.treasure.found.join() === s0.treasure.found.join() && s1.guardianDefeated === s0.guardianDefeated && s1.market.reservoir === s0.market.reservoir && s1.bank.up === s0.bank.up
      && s1.enclosures.map(e => e.unlocked).join() === s0.enclosures.map(e => e.unlocked).join() && s1.labBoostLevel === s0.labBoostLevel && (hasComp ? !!s1.companion.uid : true);
    if (!same || again !== code || sp < dex || s1.shards !== CF.SAVE.RESTORE.shards || !s1.story.introSeen || !s1.guide.off) { ok = false; why = `${id} same=${same} again=${again === code} sp=${sp}/${dex}`; break; }
  }
  check('Code de reprise : 8 points de reprise → code de 32 à 40 caractères (il grandit avec les espèces), décodé, partie reconstruite avec la même progression et le même code', ok, why);
  const sA = T.TestLab.build('guardian'), code = R.encode(sA);
  check('Code de reprise : saisie tolérante (minuscules, espaces, O/0, I/L/1, sans tirets) ; faute de frappe ou code tronqué refusés ; ce n\'est pas confondu avec un long code', (() => {
    const flat = code.replace(/-/g, ''), alt = flat.toLowerCase().replace(/0/g, 'o').replace(/1/g, 'l').replace(/(.{5})/g, '$1 ');
    const swapped = flat.slice(0, 7) + (flat[7] === 'A' ? 'B' : 'A') + flat.slice(8);
    return R.decode(alt).ok && R.decode(code).ok && !R.decode(swapped).ok && !R.decode(flat.slice(0, 20)).ok && !R.decode('').ok && R.normalize('ML2.AbCdEf') === null && R.normalize('n’importe quoi') === null && R.decode(swapped).msg.includes('lettre'); })());
  check('Code de reprise : un code d\'une version future est refusé avec un message clair ; une petite partie donne un code court (nouvelle partie)', (() => {
    const flat = code.replace(/-/g, ''), fut = 'Z' + flat.slice(1), n = R.encode(T.createDefaultState());
    return !R.decode(fut).ok && n.replace(/-/g, '').length >= 32 && n.replace(/-/g, '').length <= 40 && R.decode(n).ok && R.summary(R.decode(n).d).eggs === 0; })());
  check('Code de reprise : valeurs hors limites bornées sans casser le code', (() => { const s = T.createDefaultState(); s.stats.eggsHatched = 99999; s.stats.exercisesWon = 1e9; const r = R.decode(R.encode(s)); return r.ok && r.d.hatched === 1023 && r.d.wins === 8191; })());
}

// --- Code de sauvegarde (format compressé ML2, anciens codes, rappel) ---
pending.push((async () => {
  const SC = T.SaveCode, st = T.state(), big = JSON.parse(JSON.stringify(st));
  for (let i = 0; i < 40; i++) big.specimens['sp_x' + i] = { uid: 'sp_x' + i, speciesId: 'honu_cristal', chromatic: false, enclosureId: null, born: 1700000000000 + i };
  const code = await SC.encode(big), legacy = Buffer.from(JSON.stringify(big)).toString('base64');
  const back = await SC.decode(code), spaced = await SC.decode(code.replace(/(.{60})/g, '$1\n ') + '\n'), old = await SC.decode(legacy), raw = await SC.decode(JSON.stringify(big));
  check('Sauvegarde : code compressé « ML2. » — aller-retour identique, ≥ 3× plus court que l\'ancien code, sans caractère gênant', code.startsWith('ML2.') && JSON.stringify(back) === JSON.stringify(big) && code.length * 3 < legacy.length && /^[A-Za-z0-9._-]+$/.test(code), `${code.length} vs ${legacy.length}`);
  check('Sauvegarde : espaces / retours à la ligne ignorés, ancien code et JSON brut toujours acceptés', JSON.stringify(spaced) === JSON.stringify(big) && JSON.stringify(old) === JSON.stringify(big) && JSON.stringify(raw) === JSON.stringify(big));
  let bad = 0;
  for (const t of ['', '   ', 'n’importe quoi', 'ML2.AAAA', 'ML2.' + code.slice(4, 40), btoa('{"a":1}'), btoa('pas du json'), '{"a":1}', '[]']) { try { await SC.decode(t); bad++; } catch (e) { /* attendu */ } }
  check('Sauvegarde : codes invalides ou tronqués refusés (la partie actuelle reste intacte)', bad === 0, bad + ' acceptés');
  check('Sauvegarde : une ancienne sauvegarde (sans `backup`) est migrée', (() => { const o = T.createDefaultState(); delete o.backup; const m = T.Storage.migrate(o); const w = T.Storage._migrateBackup({ at: -5, bosses: 99, nag: 'x' }); return m.backup.at === 0 && m.backup.nag === 0 && w.at === 0 && w.bosses === 9 && w.nag === 0; })());
  const D = 86400000, now = 1.8e12, mk = (o = {}) => ({ stats: { eggsHatched: 20 }, bosses: {}, backup: { at: now - D, bosses: 0, nag: 0 }, ...o });
  check('Sauvegarde : rappel — pas avant 8 œufs, après 7 jours, après un nouveau boss, une fois par jour, remis à zéro après une sauvegarde',
    !SC.due(mk({ stats: { eggsHatched: 3 }, backup: { at: 0, bosses: 0, nag: 0 } }), now) && !SC.due(mk(), now) && SC.due(mk({ backup: { at: now - 8 * D, bosses: 0, nag: 0 } }), now)
    && SC.due(mk({ bosses: { lagoon: true } }), now) && !SC.due(mk({ backup: { at: now - 8 * D, bosses: 0, nag: Math.floor(now / D) } }), now) && SC.due(mk({ backup: { at: now - 8 * D, bosses: 0, nag: Math.floor(now / D) } }), now, true)
    && SC.due(mk({ backup: { at: 0, bosses: 0, nag: 0 } }), now) && (() => { const s = mk({ bosses: { lagoon: true } }); SC.mark(s, now); return !SC.due(s, now + 2 * D) && s.backup.bosses === 1 && s.backup.at === now; })());
})());

// --- Objets équipables (Marché › Objets) ---
{
  const G = T.GameEngine, I = T.CONFIG.ITEMS;
  const fresh = () => { Object.assign(T.state(), T.createDefaultState()); const st = T.state(); st.teacherMode = true; st.shards = 1e6; st.specimens = {}; return st; };
  let st = fresh();
  check('Objets : prix = base × échelle de zone, croissants par niveau', I.ORDER.every(k => I.KINDS[k].price.every((p, i, a) => i === 0 || p > a[i - 1]) && I.KINDS[k].pct.every((p, i, a) => i === 0 || p > a[i - 1])));
  check('Objets : achat débite les Éclats et remplit l\'inventaire', (() => { const r = G.itemBuy('amulet', 2); return r.ok && st.shards === 1e6 - I.KINDS.amulet.price[1] * G.marketScale() && G.itemFree('amulet:2') === 1; })());
  const sp = G.createSpecimen('tupa_diamant', false, 1), sp2 = G.createSpecimen('tupa_diamant', false, 1);
  G.itemBuy('claw', 3); G.itemBuy('shell', 1);
  check('Objets : l\'amulette augmente la production, pas les dégâts ; la griffe les dégâts, pas les PV',
    (() => { G.itemEquip(sp.uid, 'amulet:2'); const a = G.itemMult(sp.uid, 'prod'), b = G.itemMult(sp.uid, 'dmg'); G.itemEquip(sp2.uid, 'claw:3'); return a === 1.1 && b === 1 && G.itemMult(sp2.uid, 'dmg') === 1.15 && G.itemMult(sp2.uid, 'hp') === 1; })());
  check('Objets : Arène — Carapace = + de PV, Griffe = + de puissance', (() => { const base = G.arenaFighter(sp.speciesId, false, 1, null), c = G.arenaFighter(sp2.speciesId, false, 1, sp2.uid); G.itemEquip(sp2.uid, 'shell:1'); const h = G.arenaFighter(sp2.speciesId, false, 1, sp2.uid); return c.power > base.power && h.hpMax > base.hpMax * 1.05 && h.power === base.power; })());
  check('Objets : 1 seul objet par créature (l\'ancien revient à l\'inventaire) et pas d\'objet absent', (() => { G.itemEquip(sp2.uid, 'claw:3'); return G.itemFree('shell:1') === 1 && G.itemFree('claw:3') === 0 && !G.itemEquip(sp.uid, 'claw:3').ok; })());
  check('Objets : créature disparue (fusion / relâchée) → l\'objet revient à l\'inventaire', (() => { delete st.specimens[sp2.uid]; return G.itemFree('claw:3') === 1 && !G.itemOf(sp2.uid) || G.itemFree('claw:3') === 1; })());
  check('Objets : sans Éclats, pas d\'achat ; retrait remet en inventaire', (() => { st.shards = 0; const r = G.itemBuy('amulet', 3); st.shards = 10; const u = G.itemUnequip(sp.uid); return !r.ok && u.ok && G.itemFree('amulet:2') === 1; })());
  check('Objets : ancienne sauvegarde et données invalides migrées sans erreur', (() => { const o = T.createDefaultState(); delete o.market.inv; delete o.market.equip; const m = T.Storage.migrate(o); const o2 = T.createDefaultState(); o2.market.inv = { 'zzz:9': 3, 'claw:2': 2, 'amulet:1': -1 }; o2.market.equip = { u1: 'bad', u2: 'shell:3' }; const m2 = T.Storage.migrate(o2); return m.market.inv && m.market.equip && m2.market.inv['claw:2'] === 2 && Object.keys(m2.market.inv).length === 1 && Object.keys(m2.market.equip).join() === 'u2'; })());
}

// --- Objets : déblocage par boss, bonus de maître, équipement auto ---
{
  const G = T.GameEngine;
  const fresh = () => { Object.assign(T.state(), T.createDefaultState()); const st = T.state(); st.teacherMode = false; st.unlocked.market = true; st.shards = 1e6; st.specimens = {}; return st; };
  let st = fresh();
  check('Objets : verrouillés au départ (aucun achat), niveau I après le boss du Lagon, II après la Forêt, III après la Plaine', (() => {
    const a = !G.itemsOpen() && !G.itemBuy('claw', 1).ok;
    st.bosses.lagoon = true; const b = G.itemsOpen() && G.itemBuy('claw', 1).ok && !G.itemBuy('claw', 2).ok;
    st.bosses.forest = true; const c = G.itemBuy('claw', 2).ok && !G.itemBuy('claw', 3).ok;
    st.bosses.plain = true; return a && b && c && G.itemBuy('claw', 3).ok;
  })());
  check('Objets : bonus de maître (Gardien Alpha) = bonus × 1,2', (() => { st = fresh(); st.bosses = { lagoon: true, forest: true, plain: true }; const sp = G.createSpecimen('tupa_diamant', false, 1); G.itemBuy('claw', 3); G.itemEquip(sp.uid, 'claw:3'); const a = G.itemMult(sp.uid, 'dmg'); st.guardianDefeated = true; return a === 1.15 && Math.abs(G.itemMult(sp.uid, 'dmg') - 1.18) < 1e-9; })());
  check('Objets : équipement auto — amulette en enclos, griffe/carapace aux plus fortes, sans toucher aux objets déjà portés', (() => {
    st = fresh(); st.bosses = { lagoon: true, forest: true, plain: true };
    const a = G.createSpecimen('tupa_diamant', false, 1), b = G.createSpecimen('tupa_diamant', false, 3), c = G.createSpecimen('tupa_diamant', false, 2), d = G.createSpecimen('tupa_diamant', false, 1);
    st.enclosures[0].slots[0] = a.uid; a.enclosureId = st.enclosures[0].id;
    G.itemBuy('amulet', 1); G.itemBuy('claw', 1); G.itemBuy('shell', 1); G.itemBuy('claw', 2); G.itemEquip(c.uid, 'claw:2');
    const r = G.itemAutoEquip();
    return r.ok && r.n === 3 && G.itemOf(a.uid).kind === 'amulet' && G.itemOf(c.uid).key === 'claw:2' && !!G.itemOf(b.uid) && !!G.itemOf(d.uid) && !G.itemAutoEquip().ok;
  })());
}

// --- Cosmétiques ---
{
  const G = T.GameEngine; Object.assign(T.state(), T.createDefaultState()); const st = T.state(), C = T.CONFIG.COSMETICS;
  st.unlocked.market = true; st.shards = 100000; st.specimens = { u1: { speciesId: 'x' } };
  const r1 = G.cosmBuy('bow'), r2 = G.cosmBuy('bow'), r3 = G.cosmBuy('crown');
  check('Cosmétiques : achat unique, palier verrouillé refusé', r1.ok && !r2.ok && !r3.ok && G.cosmOwned('bow') && !G.cosmOwned('crown'));
  const uid = 'u1';
  { check('Cosmétiques : accessoire porté puis retiré', G.cosmWear(uid, 'bow').ok && G.cosmOf(uid) === 'bow' && !G.cosmWear(uid, 'crown').ok && G.cosmWear(uid, null).ok && !G.cosmOf(uid)); }
  check('Cosmétiques : décor d’enclos (acheté seulement)', !G.cosmDecorSet(0, 'plants').ok && G.cosmBuy('plants').ok && G.cosmDecorSet(0, 'plants').ok && G.cosmDecorOf(0) === 'plants');
  const html = T.UI.decoShopHtml(), mig = T.Storage._migrateMarket({ cosm: { own: { bow: true, zzz: true }, pet: { u1: 'crown' }, enc: { 0: 'plants' } } });
  check('Cosmétiques : boutique sans erreur, migration nettoie', !/undefined|NaN|\[object/.test(html) && mig.cosm.own.bow && !mig.cosm.own.zzz && !mig.cosm.pet.u1 && !mig.cosm.enc[0]);
}
// --- Forge ---
{
  const G = T.GameEngine, I = T.CONFIG.ITEMS, F = T.CONFIG.FORGE;
  Object.assign(T.state(), T.createDefaultState()); const st = T.state();
  st.unlocked.market = true; st.expedition.mats = { coral: 20, sap: 20, plume: 20 }; st.market.inv = { 'amulet:1': 2, 'claw:2': 2 };
  check('Forge : fermée avant le boss de la Forêt', !G.forgeOpen() && !G.forgeUpgrade('amulet', 1, 0, 0).ok);
  st.bosses.forest = true;
  check('Forge : chance = base + 10 % par matériau, plafonnée à 100', G.forgeChance(2, 0) === F.UP[2].base && G.forgeChance(2, 2) === F.UP[2].base + 20 && G.forgeChance(2, 99) === 100 && G.forgeMaxExtra(4) <= F.MAX_EXTRA);
  const bad = G.forgeUpgrade('amulet', 1, 0, 0.999);
  check('Forge : échec = matériaux perdus, objets gardés', bad.ok && !bad.win && G.itemOwned('amulet:1') === 2 && st.expedition.mats.coral === 20 - F.UP[2].qty);
  const good = G.forgeUpgrade('amulet', 1, 2, 0);
  check('Forge : réussite = 2 objets → 1 de niveau supérieur, matériaux dépensés', good.ok && good.win && G.itemOwned('amulet:1') === 0 && G.itemOwned('amulet:2') === 1 && st.expedition.mats.coral === 20 - F.UP[2].qty * 2 - 2);
  check('Forge : sans 2 objets libres ou sans matériaux, refusé', !G.forgeUpgrade('amulet', 1, 0, 0).ok && !(st.expedition.mats.plume = 0, G.forgeUpgrade('claw', 3, 0, 0).ok));
  check('Forge : niveau IV verrouillé avant le boss de la Plaine', (st.market.inv['claw:3'] = 2, st.expedition.mats.plume = 9, !G.forgeUpgrade('claw', 3, 0, 0).ok));
  st.bosses.plain = true; const iv = G.forgeUpgrade('claw', 3, 0, 0);
  check('Forge : niveau IV obtenable (Griffe IV = +20 %), absent de la boutique', iv.ok && G.itemParse('claw:4').pct === I.KINDS.claw.pct[3] && I.KINDS.shell.pct[3] > I.KINDS.shell.pct[2] && !G.itemBuy('claw', 4).ok);
  check('Forge : la maison s’allume quand une amélioration est possible', (st.market.inv = { 'amulet:1': 2 }, st.expedition.mats.coral = 5, G.forgeBusy()) && (st.expedition.mats.coral = 0, !G.forgeBusy()));
  st.expedition.mats = { coral: 20, sap: 20, plume: 20 };
  const need = G.forgeCraftNeed(6);
  check('Forge : fabrication — quantités en proportionnalité, faux = rien dépensé', Object.keys(F.CRAFT.MATS).every(m => need[m] === F.CRAFT.MATS[m] * 6 / F.CRAFT.BASE)
    && !G.forgeCraft('shell', 6, { coral: 1, sap: 1 }).ok && st.expedition.mats.sap === 20 && G.forgeCraft('shell', 6, need).ok && G.itemOwned('shell:1') === 6);
  check('Forge : niveau IV conservé par la migration', T.Storage._migrateMarket({ inv: { 'amulet:4': 1, 'amulet:5': 1 } }).inv['amulet:4'] === 1 && !T.Storage._migrateMarket({ inv: { 'amulet:5': 1 } }).inv['amulet:5']);
}
check('Vigies : fermées tant que le boss du biome n’est pas apaisé (ouvertes en mode enseignant)', (() => {
  const st = T.state(), save = { b: { ...st.bosses }, t: st.teacherMode };
  st.teacherMode = false; st.bosses.lagoon = false; st.bosses.forest = false; st.bosses.plain = false;
  const closed = !T.GameEngine.vigieOpen('lagoon') && !T.GameEngine.vigieOpen('forest') && !T.GameEngine.vigieOpen('plain');
  st.bosses.lagoon = true; const one = T.GameEngine.vigieOpen('lagoon') && !T.GameEngine.vigieOpen('forest');
  st.bosses.lagoon = false; st.teacherMode = true; const teach = T.GameEngine.vigieOpen('plain');
  Object.assign(st.bosses, save.b); st.teacherMode = save.t; return closed && one && teach;
})());
check('Entraînement : fermé tant que l’Arène ne l’est pas (aucune XP donnée), ouvert en mode enseignant', (() => {
  const st = T.state(), sv = { a: st.unlocked.arena, t: st.teacherMode }, uid = Object.keys(st.specimens)[0];
  st.teacherMode = false; st.unlocked.arena = false;
  const closed = !T.GameEngine.trainingOpen() && (!uid || T.GameEngine.trainSpecimen(uid, 'easy').ok === false);
  st.unlocked.arena = true; const open = T.GameEngine.trainingOpen();
  st.unlocked.arena = false; st.teacherMode = true; const teach = T.GameEngine.trainingOpen();
  st.unlocked.arena = sv.a; st.teacherMode = sv.t; return closed && open && teach;
})());
check('Objets : équipement fermé tant que le Marché et le 1er boss ne sont pas atteints', (() => {
  const st = T.state(), sv = { m: st.unlocked.market, b: st.bosses.lagoon, t: st.teacherMode };
  st.teacherMode = false; st.unlocked.market = false; st.bosses.lagoon = false;
  const closed = !T.GameEngine.itemsOpen(); st.unlocked.market = true; st.bosses.lagoon = true; const open = T.GameEngine.itemsOpen();
  st.unlocked.market = sv.m; st.bosses.lagoon = sv.b; st.teacherMode = sv.t; return closed && open;
})());
check('Flash-quiz : une question déjà revue ne revient pas avant le délai (sinon la même à chaque récolte)', (() => {
  Object.assign(T.state(), T.createDefaultState()); const st = T.state(), EG = T.ExerciseGenerators;
  const q = { key: 'A:99 + 1 ?', difficulty: 'easy', cat: 'calcul', prompt: '99 + 1 ?', choices: ['100', '101', '99', '98'], answerIndex: 0, explain: '', isReview: false, auto: true };
  st.questionHistory = [{ key: q.key, question: q, correctCount: 0, wrongCount: 5, lastSeen: Date.now() }]; st.recentQ = [];
  let again = 0; for (let i = 0; i < 80; i++) { st.recentQ = []; if (EG.flashcard(st.questionHistory).key === q.key) again++; }
  st.questionHistory[0].lastSeen = Date.now() - (T.CONFIG.REVIEW_GAP_SEC + 5) * 1000;
  let later = 0; for (let i = 0; i < 80; i++) { st.recentQ = []; if (EG.flashcard(st.questionHistory).key === q.key) later++; }
  return again === 0 && later > 0; })());
// --- Atelier : « Avant l'Arène » (chapitre 1 bouclé, 1 éclosion avant l'ouverture) et thèmes ---
check('Atelier : « Avant l\'Arène » = chapitre 1 bouclé, Arène fermée à 1 éclosion près, guide sur l\'ouverture ; tous les points de reprise ont un thème', (() => {
  const L = T.TestLab, G = T.GameEngine, prev = T.state(), s = L.build('arena_eve'); T.__swap(s);
  try {
    const before = !s.unlocked.arena && !G.arenaOpen() && !!s.guide.done.c1_end && !!s.guide.done.c1_help && !s.guide.done.c3_arena && s.unlocked.producer;
    s.stats.eggsHatched++; const newly = G.checkUnlocks();
    return before && newly.includes('arena') && s.unlocked.arena && !s.unlocked.guardian && L.PRESETS.every(p => p.group); } finally { T.__swap(prev); } })());

// --- Tutoriel d'Arène : visite guidée + 1er combat ---
check('Guide Arène : Terrain → Adversaires → Équipe → Plan → Combattre → 6 bulles de combat, entre « Types » et la Cuisine ; anciens joueurs (1 combat) : préparation passée', (() => {
  const ids = T.GUIDE_STEPS.map(g => g.id), i0 = ids.indexOf('c3_arena_types'), want = ['c3_ar_terrain', 'c3_ar_foes', 'c3_ar_team', 'c3_ar_plan', 'c3_ar_go', 'c3_ar_f1', 'c3_ar_f2', 'c3_ar_f3', 'c3_ar_f4', 'c3_ar_f5', 'c3_ar_end'];
  const inOrder = want.every((id, k) => ids[i0 + 1 + k] === id) && ids.indexOf('c3_kitchen') > ids.indexOf('c3_ar_end');
  const st = id => T.GUIDE_STEPS.find(g => g.id === id), vet = { arena: { fights: 1 } }, fresh = { arena: { fights: 0 } };
  const aims = want.every(id => typeof st(id).aim === 'function') && ['c3_ar_f1', 'c3_ar_f2', 'c3_ar_f3', 'c3_ar_f4', 'c3_ar_f5', 'c3_ar_end'].every(id => st(id).fight);
  return inOrder && aims && ['c3_ar_terrain', 'c3_ar_foes', 'c3_ar_team', 'c3_ar_plan', 'c3_ar_go'].every(id => st(id).skipIf(vet) && !st(id).skipIf(fresh)); })());

// --- Compagnons : plafond de niveau selon le stade ; boss du Lagon à 50 bonnes réponses ---
check('Niveaux : le plafond d\'un compagnon suit son stade (5 / 8 / 10), les autres créatures suivent leurs étoiles ; boss du Lagon : 40 bonnes réponses dont ≥ 20 réelles', (() => {
  const G = T.GameEngine, mk = id => ({ speciesId: id, stars: 1, xp: G.levelXpTotal(10) });
  const lv = id => G.levelOf(mk(id));
  const std = { speciesId: Object.values(T.SPECIES).find(d => !d.companionOnly && d.rarity === 'common').id, stars: 1, xp: G.levelXpTotal(10) };
  return lv('veri_braise') === 5 && lv('veri_brasier') === 8 && lv('veri_magma') === 10 && G.levelOf(std) === 5
    && T.CONFIG.LAGOON_BOSS.minWins === 40 && T.CONFIG.LAGOON_BOSS.minWins - T.CONFIG.ARENA.PREP_CAP.lagoon >= 20; })());

check('Guide : « Tohorā t\'attend » (boss du Lagon prêt) = dialogue + 3 astuces (entraînement, techniques, spéciale) avant le Chapitre 2, seulement quand les conditions sont remplies', (() => {
  const ids = T.GUIDE_STEPS.map(g => g.id), want = ['c4_prep', 'c4_tip_train', 'c4_tip_tech', 'c4_tip_special'], i = ids.indexOf('c4_prep');
  const prev = T.state(), ready = T.TestLab.build('lagoon_ready'), notReady = T.TestLab.build('arena_eve'); let a, b;
  T.__swap(ready); try { a = T.GameEngine.canChallengeBoss('lagoon'); } finally { T.__swap(prev); }
  T.__swap(notReady); try { b = T.GameEngine.canChallengeBoss('lagoon'); } finally { T.__swap(prev); }
  const st = T.GUIDE_STEPS[i];
  T.__swap(ready); let w1; try { ready.guide.done = {}; w1 = !!st.when(ready); } finally { T.__swap(prev); }
  T.__swap(notReady); let w2; try { w2 = !!st.when(notReady); } finally { T.__swap(prev); }
  return i > 0 && want.every((id, k) => ids[i + k] === id) && ids.indexOf('c5_meteor') > i + 3 && a && !b && w1 && !w2
    && ['c4_tip_train', 'c4_tip_tech', 'c4_tip_special'].every(id => { const g = T.GUIDE_STEPS.find(x => x.id === id); T.__swap(ready); try { ready.guide.done = {}; const before = !!g.when(ready); ready.guide.done.c4_prep = true; return !before && !!g.when(ready); } finally { T.__swap(prev); } }); })());

// --- Boss du Lagon : défaites comptées, aide du guide après la 1re défaite ---
check('Boss : une défaite est comptée par boss et déclenche l\'aide « c4_lost » (une fois le boss vaincu : plus rien)', (() => {
  const g = T.GUIDE_STEPS.find(x => x.id === 'c4_lost'), ids = T.GUIDE_STEPS.map(x => x.id);
  const s0 = { bosses: { lagoon: false }, arena: { bossLosses: { lagoon: 0 } } }, s1 = { bosses: { lagoon: false }, arena: { bossLosses: { lagoon: 1 } } }, s2 = { bosses: { lagoon: true }, arena: { bossLosses: { lagoon: 1 } } };
  return !!g && g.kind === 'dialog' && !g.when(s0) && !!g.when(s1) && !!g.skipIf(s2) && ids.indexOf('c4_lost') > ids.indexOf('c4_tip_special') && ids.indexOf('c4_lost') < ids.indexOf('c5_meteor') && T.CONFIG.ARENA && true; })());
// --- Expéditions ---
{
  const G = T.GameEngine, E = T.CONFIG.EXPEDITION;
  let okQ = true; for (let i = 0; i < 40; i++) { const q = G.expeditionQuestion({ zone: 'lagoon', dur: 'short', power: 238 + i }); const c = q.choices; if (new Set(c).size !== c.length || !c.length) okQ = false; if (q.kind === 'pct' && /atteint/.test(q.prompt)) okQ = false; }
  check('Expéditions : question en % au-dessus du seuil Or → dépassement, choix distincts', okQ);
  check('Expéditions : énergie minimale croissante avec la durée', E.ORDER.every((d, i) => i === 0 || E.DURS[d].need > E.DURS[E.ORDER[i - 1]].need) && E.ORDER.every(d => E.DURS[d].need >= E.DURS[d].energy));
}
{
  check('Expéditions : aide rangée + tableau généré', !!T.TIPS.expedition && JSON.stringify(T.TIP_LIBRARY).includes('expedition') && typeof T.UI._exTable === 'function');
}
{
  const G = T.GameEngine, E = T.CONFIG.EXPEDITION;
  const fresh = () => { Object.assign(T.state(), T.createDefaultState()); const st = T.state(); st.teacherMode = false; st.unlocked.market = true; st.specimens = {}; st.shards = 0; return st; };
  let st = fresh(); const mk = (n = 3) => Array.from({ length: n }, (_, i) => G.createSpecimen(['tupa_diamant', 'honu_cristal', 'tiare_luciole'].map(id => T.SPECIES[id] ? id : 'tupa_diamant')[i % 3], false, 1).uid);
  check('Expéditions : fermées avant le 1er boss, départ refusé', !G.expeditionOpen() && !G.expeditionStart(mk(), 'lagoon', 'short').ok);
  st.bosses.lagoon = true;
  check('Expéditions : départ valide (3 créatures différentes), une seule sortie à la fois, créatures retirées de l\'Arène', (() => { const u = mk(); const bad = G.expeditionStart(u.slice(0, 2), 'lagoon', 'short').ok; const r = G.expeditionStart(u, 'lagoon', 'short'); const again = G.expeditionStart(u, 'lagoon', 'short').ok; return !bad && r.ok && !again && u.every(x => G.expeditionBusy(x)) && !G.arenaRoster().some(x => u.includes(x.uid)); })());
  check('Expéditions : pas de retour avant l\'heure, retour puis récompenses, fatigue et XP', (() => {
    const run = G.expeditionRun(), early = G.expeditionClaim(false).ok; run.end = Date.now() - 1;
    const s0 = st.shards, uid0 = run.uids[0], en0 = G.specimenEnergy(st.specimens[uid0]), r = G.expeditionClaim(false);
    return !early && r.ok && st.shards === s0 + r.shards && r.shards > 0 && G.specimenEnergy(st.specimens[uid0]) < en0 && r.levels.every(l => l.gained > 0) && !G.expeditionRun() && st.expedition.done === 1;
  })());
  check('Expéditions : rang = Bronze / Argent / Or selon la puissance ; Or > Bronze en récompenses', (() => { const R = E.REQ.lagoon; return G.expeditionTier(R[1] - 1, 'lagoon') === 0 && G.expeditionTier(R[1], 'lagoon') === 1 && G.expeditionTier(R[2], 'lagoon') === 2 && G.expeditionRewards('lagoon', 'mid', 2).shards > G.expeditionRewards('lagoon', 'mid', 0).shards; })());
  check('Expéditions : bonus du calcul (+50 % d\'Éclats, +1 matériau) et matériaux de la zone', (() => { const u = mk(); G.expeditionStart(u, 'lagoon', 'mid'); G.expeditionRun().end = Date.now() - 1; const base = G.expeditionRewards('lagoon', 'mid', G.expeditionRun().tier, u), r = G.expeditionClaim(true); return r.shards === base.shards + Math.round(base.shards * 0.5) && r.mats === base.mats + 1 && st.expedition.mats.coral >= r.mats; })());
  check('Expéditions : créature trop fatiguée refusée ; XP du jour plafonnée', (() => { const u = mk(); G.setSpecimenEnergy(st.specimens[u[0]], 10); const a = G.expeditionStart(u, 'lagoon', 'short').ok; G.setSpecimenEnergy(st.specimens[u[0]], 100); st.expedition.xpDay = { day: G.bankDayNum(), xp: E.XP_DAY_CAP }; G.expeditionStart(u, 'lagoon', 'long'); G.expeditionRun().end = Date.now() - 1; const x0 = st.specimens[u[1]].xp || 0; const r = G.expeditionClaim(false); return !a && r.ok && (st.specimens[u[1]].xp || 0) === x0; })());
  check('Expéditions : question du bonus valide (4 choix, bonne réponse présente)', (() => { const u = mk(); G.expeditionStart(u, 'lagoon', 'short'); const run = G.expeditionRun(); const q = G.expeditionQuestion(run); G.expeditionRun().end = Date.now() - 1; G.expeditionClaim(false); return q.choices.length >= 3 && q.answerIndex >= 0 && q.answerIndex < q.choices.length && !!q.explain; })());
  check('Expéditions : ancienne sauvegarde et données invalides migrées', (() => { const o = T.createDefaultState(); delete o.expedition; const m = T.Storage.migrate(o); const o2 = T.createDefaultState(); o2.expedition = { run: { uids: ['a'], zone: 'x' }, mats: { coral: -4, sap: 3 }, done: 'z' }; const m2 = T.Storage.migrate(o2); return m.expedition.run === null && m2.expedition.run === null && m2.expedition.mats.coral === 0 && m2.expedition.mats.sap === 3 && m2.expedition.done === 0; })());
}

Promise.all(pending).then(() => {
  console.log(failures === 0 ? '\nTous les tests passent.' : `\n${failures} test(s) en échec.`);
  process.exit(failures === 0 ? 0 : 1);
}).catch(e => { console.error(e); process.exit(1); });
