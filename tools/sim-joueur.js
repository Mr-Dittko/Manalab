/* Simulateur de joueur ManaLab : fait jouer un élève virtuel du début jusqu'à la fin (Gardien Alpha + fin choisie) avec le VRAI moteur.
   Usage : node sim_joueur.js <profil> <graines> [--trace]
   Horloge virtuelle (Date truquée) : le temps ACTIF (questions, combats, lecture) est compté à part du temps CALENDAIRE (pauses entre séances). */
const fs = require('fs'), vm = require('vm'), path = require('path');
const root = process.env.MANALAB_ROOT || path.join(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const scripts = [...html.matchAll(/<script src="([^"]+)"/g)].map(m => m[1]);

// ---------- Profils de joueurs « lambda » ----------
// acc = taux de bonnes réponses par palier ; secQ = secondes par question (lecture + réflexion + toucher) ; skill = part des tours de combat où il choisit
// bien (attaque à meilleure espérance) ; sessions : minutes actives par séance et séances par jour ; plan = fait le plan de bataille ; train = s'entraîne
const PROFILS = {
  faible:  { label: 'Élève en difficulté', acc: { easy: 0.62, medium: 0.45, hard: 0.28 }, secQ: { easy: 18, medium: 32, hard: 55 }, skill: 0.35, plan: 0.4, train: 0.3, sessMin: 15, sessPerDay: 1, retryAfterLoss: 2 },
  moyen:   { label: 'Élève moyen',         acc: { easy: 0.85, medium: 0.68, hard: 0.48 }, secQ: { easy: 12, medium: 24, hard: 42 }, skill: 0.65, plan: 0.7, train: 0.6, sessMin: 20, sessPerDay: 1, retryAfterLoss: 1 },
  fort:    { label: 'Bon élève',           acc: { easy: 0.95, medium: 0.85, hard: 0.7 },  secQ: { easy: 8,  medium: 16, hard: 30 }, skill: 0.9,  plan: 0.9, train: 0.8, sessMin: 25, sessPerDay: 1, retryAfterLoss: 1 }
};

function run(profKey, seed, opts = {}) {
  const P = PROFILS[profKey];
  // PRNG graine (mulberry32) : remplace Math.random dans le contexte du jeu
  let a = seed >>> 0; const rnd = () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const clock = { t: Date.UTC(2027, 0, 11, 17, 0, 0) };
  class FakeDate extends Date { constructor(...x) { if (x.length) super(...x); else super(clock.t); } static now() { return clock.t; } }
  const mkEl = () => ({ style: {}, dataset: {}, classList: { add() {}, remove() {}, toggle() {}, contains() { return false; } }, addEventListener() {}, appendChild() {}, querySelector: () => mkEl(), querySelectorAll: () => [], textContent: '', innerHTML: '', remove() {}, click() {} });
  const store = {}, FM = Object.create(Math); FM.random = rnd;
  const ctx = { document: { getElementById: () => mkEl(), querySelector: () => mkEl(), querySelectorAll: () => [], createElement: () => mkEl(), addEventListener() {}, documentElement: mkEl() },
    localStorage: { getItem: k => store[k] || null, setItem: (k, v) => { store[k] = v; }, removeItem: k => { delete store[k]; } }, console: { log() {}, warn() {} },
    setInterval() {}, setTimeout() {}, requestAnimationFrame() {}, navigator: {}, Math: FM, Date: FakeDate, JSON, btoa, atob, TextEncoder, TextDecoder, Uint8Array, unescape, escape };
  ctx.window = ctx; ctx.addEventListener = () => {};
  vm.createContext(ctx);
  vm.runInContext(scripts.map(f => fs.readFileSync(path.join(root, f), 'utf8')).join('\n;\n') + '\n;this.__t = { CONFIG, state: () => state, GameEngine, ExerciseGenerators, Storage, SPECIES, BIOMES, ARENA_DATA, GUIDE_STEPS, TestLab, METHODS };', ctx);
  const T = ctx.__t, G = T.GameEngine, C = T.CONFIG, S = () => T.state();
 
  T.Storage.load(); S().story.introSeen = true; S().story.name = 'Sim';

  // ---------- Comptabilité du temps ----------
  const R = { active: 0, calendar: 0, marks: {}, calMarks: {}, byAct: {}, q: 0, qOk: 0, fights: 0, fightsWon: 0, bossTries: {}, stuck: [], log: [], idleWaits: 0, sessions: 0, days: 0 };
  let sessionSecs = 0, day0 = clock.t;
  const mark = (k) => { if (!(k in R.marks)) { R.marks[k] = R.active / 60; R.calMarks[k] = (clock.t - day0) / 86400000; } };
  const adv = (sec, act) => {   // avance l'horloge et le moteur de `sec` secondes de jeu actif
    for (let left = sec; left > 0;) { const d = Math.min(left, 20); G.tick(d); clock.t += d * 1000; left -= d; }
    R.active += sec; sessionSecs += sec; R.byAct[act] = (R.byAct[act] || 0) + sec;
  };
  const away = (sec) => {   // pause entre deux séances : production hors-ligne (plafonnée à 8 h) + instabilité…
    clock.t += sec * 1000; S().lastSavedAt = clock.t - sec * 1000; T.Storage.applyOfflineProgress(sec); S().lastSavedAt = clock.t; for (const e of S().enclosures) if (e.unlocked) e.unstable = e.unstable || false;
  };
  const accOf = d => P.acc[d] != null ? P.acc[d] : 0.6;
  const secOf = d => P.secQ[d] != null ? P.secQ[d] : 25;
  const ask = (diff, act) => { adv(secOf(diff), act); const ok = rnd() < accOf(diff); return ok; };

  // ---------- Actions du joueur ----------
  const tierBest = () => G.isExerciseTierOpen('hard') ? 'hard' : G.isExerciseTierOpen('medium') ? 'medium' : 'easy';
  const doExercise = (act = 'exercices') => {
    const diff = rnd() < 0.2 ? 'easy' : tierBest();   // un élève mélange facile et le palier le plus haut
    const q = T.ExerciseGenerators[diff](S().questionHistory), ok = ask(diff, act);
    G.recordQuestionResult(q, ok); R.q++; if (ok) { R.qOk++; G.grantExerciseReward(diff); }
    return ok;
  };
  const flash = (act) => { const q = T.ExerciseGenerators.flashcard(S().questionHistory), ok = ask('easy', act); G.recordQuestionResult(q, ok); R.q++; if (ok) R.qOk++; return ok; };
  const wonFlash = () => { return flash('flash') ; };

  const eggCost = () => G.getEggCost();
  const tryIncubate = () => {
    const s = S(), free = s.incubators.find(i => i.unlocked && !i.egg);
    if (!free || s.shards < eggCost()) return false;
    const tot = s.mana.raw + s.mana.pure + s.mana.prismatic; if (tot < 1) return false;
    const sel = { raw: 0, pure: 0, prismatic: 0 }; let n = 0;
    for (const k of ['prismatic', 'pure', 'raw']) while (s.mana[k] > sel[k] && n < 2) { sel[k]++; n++; }
    s.manaSelection = sel; adv(8, 'œufs'); return !!G.startIncubation();
  };
  const hatchReady = () => { let n = 0; for (const inc of S().incubators) if (inc.unlocked && inc.egg && inc.egg.remainingSec <= 0) { adv(6, 'œufs'); if (G.hatchEgg(inc.id)) n++; } return n; };
  const buys = () => {
    const s = S();
    for (const enc of s.enclosures) if (!enc.unlocked) { if (G.unlockEnclosure(enc.id)) { adv(6, 'achats'); mark('enclos ' + (enc.id + 1)); return true; } break; }
    for (const inc of s.incubators) if (!inc.unlocked) { if (G.unlockIncubator(inc.id)) { adv(6, 'achats'); mark('incubateur ' + (inc.id + 1)); return true; } break; }
    if (s.shards >= (C.LAB_BOOST_COSTS[s.labBoostLevel] ?? 1e12) && G.buyLabBoost()) { adv(5, 'achats'); return true; }
    return false;
  };

  // --- Combat d'Arène normal (IA du joueur : choisit l'attaque de meilleure espérance avec proba `skill`) ---
  const pickAttack = (f) => {
    const me = f.team[f.front], foe = f.foes[f.foeFront], ids = C.ARENA && Object.keys(C.ARENA.ATTACKS);
    let best = ids[0], bv = -1;
    for (const id of ids) { const i = G.arenaAttackInfo(me, foe, id, { bonus: f.bonus, crit: f.crit }); if (i.expected > bv) { bv = i.expected; best = id; } }
    return rnd() < P.skill ? best : ids[Math.floor(rnd() * ids.length)];
  };
  const playFight = (f, boss) => {
    let guard = 0;
    while (!f.over && guard++ < 400) {
      if (f.boss && f.boss.pending) { const ev = G.bossSpecialChoice(f, rnd() < P.skill ? 'parry' : 'dodge'); adv(6, 'combats'); continue; }
      if (f.foePending) { G.arenaFoeSpecialChoice(f, rnd() < P.skill ? 'parry' : 'dodge'); adv(6, 'combats'); continue; }
      if (boss && G.bossWeakReady(f)) { const ok = ask('medium', 'combats'); G.bossWeakResult(f, ok); }
      if (boss && G.bossAnalysisReady && G.bossAnalysisReady(f)) { const ok = ask('medium', 'combats'); G.bossAnalysisResult(f, ok); }
      const me = f.team[f.front];
      if (me.hp <= 0) { const i = f.team.findIndex(t => t.hp > 0); if (i < 0) break; G.arenaTurn(f, { type: 'swap', index: i }); continue; }
      // spéciale prête : le joueur la lance (question de maths)
      const sp = G.arenaSpecialInfo(f, me);
      if (sp && sp.ok && rnd() < 0.8) { const ok = ask('medium', 'combats'); G.arenaTurn(f, { type: 'special', ok }); adv(5, 'combats'); continue; }
      G.arenaTurn(f, { type: 'attack', id: pickAttack(f) }); adv(7, 'combats');
    }
    return !!f.won;
  };
  const fightArena = () => {
    const s = S(); if (!G.arenaOpen()) return false;
    const biome = G.getBiome(), diffs = ['hard', 'medium', 'easy'].filter(d => G.arenaDiffOpen(biome, d));
    const roster = G.arenaRoster(); if (!roster.length) return false;
    // le joueur choisit la difficulté la plus haute qu'il a gagné récemment ; s'il perd, il redescend
    const lvl = s.__simDiff || 'easy'; let diff = diffs.includes(lvl) ? lvl : diffs[diffs.length - 1] || 'easy';
    if (s.shards < G.arenaCost(biome, diff)) { diff = 'easy'; if (s.shards < G.arenaCost(biome, diff)) return false; }
    const foes = G.arenaPreview(biome, diff);
    adv(10, 'combats');   // préparer : choisir terrain/équipe
    const team = G.arenaAutoTeam(roster, foes).slice(0, 3);
    let plan = 0; if (rnd() < P.plan) { const ok = ask(diff, 'combats'); if (ok) plan = G.arenaPlanBonus(diff); }
    const f = G.arenaStart(team, biome, diff, foes, plan); if (!f) return false;
    adv(5, 'combats'); const won = playFight(f, false);
    R.fights++; if (won) R.fightsWon++;
    s.__simDiff = won ? (diff === 'easy' ? 'medium' : 'hard') : (diff === 'hard' ? 'medium' : 'easy');
    return true;
  };
  const trainSome = () => {
    if (!G.trainingOpen() || !(rnd() < P.train)) return false;
    let n = 0; const roster = G.arenaRoster().slice(0, 3);
    while (G.trainingLeft() > 0 && n < 10 && roster.length) {
      const diff = tierBest(); const q = T.ExerciseGenerators[diff](S().questionHistory), ok = ask(diff, 'entraînement'); G.recordQuestionResult(q, ok); R.q++; if (ok) { R.qOk++; G.trainSpecimen(roster[n % roster.length].uid, diff); } n++;
    }
    return n > 0;
  };

  // --- Boss ---
  const nextBoss = () => ['lagoon', 'forest', 'plain'].find(id => !S().bosses[id]);
  const bossAttempt = (id) => {
    const roster = G.arenaRoster(), foe = G.bossFighter(id);
    adv(15, 'boss'); const team = G.arenaAutoTeam(roster, [foe]).slice(0, 3).map(u => (u.uid || u));
    let plan = 0; if (rnd() < P.plan) { const ok = ask('hard', 'boss'); if (ok) plan = G.bossPlanBonus(); }
    const f = G.bossFightStart(team, id, plan); if (!f) return null;
    const won = playFight(f, true); R.bossTries[id] = (R.bossTries[id] || 0) + 1; return won;
  };
  const cooldown = {};
  const doBoss = () => {
    const s = S(), id = nextBoss(); if (!id) return false;
    if (!G.canChallengeBoss(id) || !G.biomeOpen(id)) return false;
    mark(`boss ${id} prêt`);
    if ((cooldown[id] || 0) > 0) return false;
    const won = bossAttempt(id);
    if (won) { mark(`boss ${id} vaincu`); return true; }
    cooldown[id] = P.retryAfterLoss * 6;   // il va s'entraîner / combattre avant de réessayer
    R.log.push(`${((R.active) / 60).toFixed(0)} min : boss ${id} perdu (tentative ${R.bossTries[id]})`);
    return true;
  };
  const doTravel = () => {
    const id = G.travelPending(); if (!id) return false;
    for (let i = 0; i < 3; i++) { const ok = ask('medium', 'traversée'); G.travelAnswer(ok); }   // distance, durée, heure de départ (on recommence jusqu'à réussir)
    adv(30, 'traversée'); G.travelComplete(id); mark('traversée ' + id); return true;
  };
  const doFinal = () => {
    const s = S(); if (s.guardianDefeated || !G.canChallengeGuardian()) return false;
    mark('Gardien Alpha prêt');
    if ((cooldown.final || 0) > 0) return false;
    const won = bossAttempt('final'); R.bossTries.final = R.bossTries.final || 0;
    if (won) { mark('Gardien Alpha vaincu'); return true; }
    cooldown.final = P.retryAfterLoss * 6; R.log.push(`${(R.active / 60).toFixed(0)} min : Gardien Alpha perdu`); return true;
  };
  const doEnding = () => { const s = S(); if (!s.guardianDefeated || s.ending && (s.ending.planted || s.ending.choice)) return false; adv(60, 'fin'); try { G.plantGerms(); } catch (e) {} if (s.ending && s.ending.planted) mark('FIN du jeu (germes plantés)'); else mark('FIN du jeu'); return true; };

  // ---------- Politique : que fait le joueur maintenant ? ----------
  const missionOf = () => { try { return G.getMission().text; } catch (e) { return ''; } };
  let ended = false, lastCollect = -1e9, lastReport = 0;
  const step = () => {
    const s = S();
    if (hatchReady() > 0) return;
    const unstable = s.enclosures.find(e => e.unlocked && e.unstable);
    if (unstable) { if (wonFlash()) { G.stabilizeEnclosure(unstable.id); } return; }
    if (doEnding()) { ended = true; return; }
    if (doTravel()) return;
    if (doFinal()) return;
    if (doBoss()) return;
    if (buys()) return;
    if (tryIncubate()) return;
    if (G.getCollectGain() > 0 && (G.isReservoirWorth ? G.isReservoirWorth() : true) && R.active - lastCollect > 120) { lastCollect = R.active; if (flash('récolte')) G.collectReservoir(); return; }
    // mana / Éclats manquants → exercices ; sinon combats d'Arène (xp, préparation du boss, Éclats)
    for (const k of Object.keys(cooldown)) if (cooldown[k] > 0) cooldown[k]--;
    if (G.arenaOpen() && rnd() < 0.35 && fightArena()) return;
    if (G.trainingOpen() && rnd() < 0.08 && trainSome()) return;
    doExercise();
  };
  const checkMarks = () => {
    const s = S();
    if (s.stats.eggsHatched >= 1) mark('1er œuf éclos'); if (s.stats.eggsHatched >= 5) mark('5 œufs'); if (s.stats.eggsHatched >= 10) mark('10 œufs');
    if (s.unlocked.market) mark('Marché'); if (s.unlocked.arena) mark('Arène ouverte'); if (s.unlocked.guardian) mark('Boss du Lagon annoncé (7 espèces)');
    if (s.stats.exercisesWon >= C.EXERCISE_TIER_REQ.medium) mark('palier Moyen'); if (s.stats.exercisesWon >= C.EXERCISE_TIER_REQ.hard) mark('palier Difficile');
    if (G.volcanoOpen()) mark('Caldeira ouverte');
    if (G.getDiscoveredCount() >= 20) mark('20 espèces'); if (G.getDiscoveredCount() >= 30) mark('30 espèces');
  };

  // ---------- Séances : jours successifs ----------
  const maxDays = opts.maxDays || 120;
  for (let d = 0; d < maxDays && !ended; d++) {
    R.days = d + 1;
    const sessions = P.sessPerDay;
    for (let k = 0; k < sessions && !ended; k++) {
      sessionSecs = 0; R.sessions++;
      const budget = P.sessMin * 60 * (0.7 + rnd() * 0.6);
      let guard = 0;
      while (sessionSecs < budget && !ended && guard++ < 5000) { const before = R.active; step(); checkMarks(); if (R.active === before) adv(5, 'attente'); }
      if (R.sessions % 5 === 0) R.log.push(`jour ${d + 1} · ${(R.active / 60).toFixed(0)} min · mission : ${missionOf()}`);
      if (!ended) away((24 / sessions) * 3600 - sessionSecs);
    }
  }
  R.ended = ended; R.finalActive = R.active / 60; R.calDays = (clock.t - day0) / 86400000;
  R.final = { eggs: S().stats.eggsHatched, species: G.getDiscoveredCount(), won: S().stats.exercisesWon, shards: Math.floor(S().shards), bosses: { ...S().bosses }, guardian: !!S().guardianDefeated, bossLosses: { ...S().arena.bossLosses } };
  return R;
}
module.exports = { run, PROFILS };
if (require.main === module) {
  const [prof = 'moyen', n = '1'] = process.argv.slice(2);
  for (let i = 0; i < Number(n); i++) {
    const r = run(prof, 1000 + i);
    console.log(`\n=== ${PROFILS[prof].label} · graine ${1000 + i} · fini=${r.ended} · ${r.finalActive.toFixed(0)} min actives · ${r.calDays.toFixed(0)} jours`);
    console.log(Object.entries(r.marks).sort((a, b) => a[1] - b[1]).map(([k, v]) => `  ${v.toFixed(0).padStart(5)} min  (jour ${(r.calMarks[k] + 1).toFixed(0).padStart(2)})  ${k}`).join('\n'));
    console.log('  temps par activité (min):', Object.entries(r.byAct).map(([k, v]) => `${k} ${(v / 60).toFixed(0)}`).join(' · '));
    console.log('  questions :', r.q, ' réussite', (100 * r.qOk / Math.max(1, r.q)).toFixed(0) + ' %', ' combats', r.fights, 'gagnés', r.fightsWon, ' tentatives de boss', JSON.stringify(r.bossTries));
    console.log('  fin :', JSON.stringify(r.final)); console.log(r.log.slice(-12).join('\n'));
  }
}
