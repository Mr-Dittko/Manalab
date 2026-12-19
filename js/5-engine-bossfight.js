/* ==========================================================================
   [5. ENGINE - COMBAT DE BOSS DE BIOME]
   Ton équipe de 3 affronte le boss d'un biome (Tohorā, Tumu Ora, Tōrea) au tour par tour, avec le moteur d'Arène.
   - Point faible : une question de la compétence du biome devient disponible tous les WEAK_EVERY tours ;
     une bonne réponse rend ton prochain coup critique (×2).
   - Attaque spéciale annoncée : tous les SPECIAL_EVERY tours, le boss prépare un gros coup. Tu choisis entre
     Parer (moitié des dégâts, sûr) et Esquiver (0 dégât avec une chance annoncée, sinon plein tarif) : il faut
     comparer les espérances (0,5 × D contre (1 − q) × D).
   Victoire = grantBossVictory (récompenses inchangées). ZÉRO accès au DOM. Le combat n'est pas sauvegardé.
   ========================================================================== */
Object.assign(GameEngine, {
  bossFightOpen(id) { return !!CONFIG.BOSSFIGHT.BOSSES[id] && this.arenaOpen() && (id === 'final' ? this.canChallengeGuardian() : this.canChallengeBoss(id)); },

  // Fiche du boss : un boss de biome ou le Gardien Alpha (id 'final', boss final du Volcan)
  _bossCard(id) { return id === 'final' ? { id: 'guardian', name: ENDINGS.finalBoss.name } : BIOMES[id].boss; },

  // Phase en cours du Gardien (null pour un boss de biome)
  bossPhase(fight) { const B = CONFIG.BOSSFIGHT.BOSSES[fight.boss.id]; return B.phases ? B.phases[fight.boss.phase] : null; },

  bossFighter(id) {
    const B = CONFIG.BOSSFIGHT.BOSSES[id], boss = this._bossCard(id), hpMax = Math.round(B.power * CONFIG.ARENA.HP_MULT * B.hpMult);
    return { uid: null, speciesId: null, boss: true, bossId: boss.id, name: boss.name.split(',')[0], type: B.type,
      power: B.power, hp: hpMax, hpMax, chromatic: false, energy: 100, companion: false, fx: [] };
  },

  // Démarre le combat (gratuit). Renvoie le même objet `fight` que l'Arène, plus `fight.boss`.
  bossFightStart(uids, id, plan = 0) {
    if (!this.bossFightOpen(id)) return null;
    const A = CONFIG.ARENA, team = uids.filter(u => state.specimens[u]).slice(0, A.TEAM_SIZE)
      .map(u => this.arenaFighter(state.specimens[u].speciesId, state.specimens[u].chromatic, 1, u));
    if (team.length === 0) return null;
    const sy = this.arenaSynergy(team), pl = Math.min(plan || 0, this.bossPlanBonus());
    const cb = team.some(f => f.companion) ? this.companionBonus('dmg') : 0;
    this.emit('stateChanged', { areas: ['hud'] });
    return {
      biome: id, diff: 'hard', cost: 0, team, planCompanion: pl > 0 && team.some(f => f.companion), foes: [this.bossFighter(id)], bonus: sy.bonus + pl + cb, plan: pl, link: cb, syn: sy.syn,
      front: 0, foeFront: 0, fought: [team[0].uid], boostActive: false, boosts: A.BOOST_PER_FIGHT, crit: CONFIG.BOSSFIGHT.BOSSES[id].crit || A.CRIT[id] || 0,
      tries: 0, hits: 0, expHits: 0, dmgDealt: 0, turns: 0, over: false, won: null, result: null,
      boss: { id, weakCharge: 0, weakUsed: 0, nextCrit: false, pending: null, specials: 0, rage: null, analysed: false, freeSwap: false, phase: CONFIG.BOSSFIGHT.BOSSES[id].phases ? 0 : null, cut: false }
    };
  },

  // Questions « bonus du plan » et « nombre de tours » communes au boss et à l'arène (P = dégâts par tour de l'équipe, pct = bonus réel du plan en %).
  // Le nombre de tours ne tombe jamais juste : on arrondit au supérieur. Le pourcentage inverse n'est proposé que s'il tombe rond.
  planExtra(P, pct, foe) {
    const r1 = x => Math.round(x * 10) / 10, fmt = x => String(r1(x)).replace('.', ','), out = {};
    if (pct > 0 && P > 0) {
      const b = P * pct / 100, tot = P + b, exact = Math.abs(b * 10 - Math.round(b * 10)) < 1e-9;
      out.bonus = { ans: tot, wr: [P + pct, b, P - b, tot + 1, P * (1 + pct / 10)], step: 1,
        q: `Le Plan de bataille réussi donne <strong>+${pct} %</strong> de dégâts. Sans plan, ton équipe inflige ${P} dégâts par tour. Combien avec le plan${exact ? '' : ' (arrondi au dixième)'} ?`,
        ex: `+${pct} % de ${P} = ${P} × ${pct} ÷ 100 = ${fmt(b)}. Avec le plan : ${P} + ${fmt(b)} = ${fmt(tot)} dégâts par tour.` };
      if ((P * pct) % 100 === 0) out.rev = { ans: pct, wr: [b, pct + 5, pct * 2, Math.max(1, pct - 5), P], step: 5,
        q: `Sans plan, ton équipe inflige ${P} dégâts par tour. Avec le Plan de bataille, elle en inflige <strong>${fmt(tot)}</strong>. Quel est le bonus en <strong>pourcentage</strong> ?`,
        ex: `Hausse = ${fmt(tot)} − ${P} = ${fmt(b)}. Pourcentage = ${fmt(b)} ÷ ${P} × 100 = ${pct} %.` };
    }
    if (P >= 2) {
      const q = 3 + Math.floor(Math.random() * 4), r = 1 + Math.floor(Math.random() * (P - 1)), H = P * q + r;
      out.turns = { ans: q + 1, wr: [q, q + 2, Math.round(H / P) === q + 1 ? q : Math.round(H / P), q + 3], step: 1,
        q: `${foe} a <strong>${H} PV</strong>. Ton équipe lui inflige ${P} dégâts par tour. Combien de tours faut-il <strong>au minimum</strong> pour le vaincre ?`,
        ex: `${H} ÷ ${P} ≈ ${fmt(H / P)}. Après ${q} tours, il reste ${r} PV : il faut un tour de plus, donc ${q + 1} tours (on arrondit toujours au supérieur).` };
    }
    return out;
  },

  // --- Plan de bataille du boss : un calcul sur la puissance de ton équipe -> bonus de dégâts pendant tout le combat ---
  // 4 variantes en « sac » (moyenne, étendue, médiane, valeur manquante) : une même équipe ne donne plus toujours la même question.
  bossPlanQuestion(team) {
    const tp = team.map(f => f.power), n = tp.length, sum = tp.reduce((a, b) => a + b, 0), r1 = x => Math.round(x * 10) / 10, fmt = x => String(r1(x)).replace('.', ',');
    const avg = r1(sum / n), mx = Math.max(...tp), mn = Math.min(...tp), med = this.arenaStats(team).median, list = tp.join(', ');
    // Équipe aux puissances toutes identiques (ex. 3 monstres identiques) : moyenne/étendue/médiane/valeur manquante deviennent triviales -> bonus du plan et nombre de tours
    const same = n >= 2 && mx === mn, X = this.planExtra(sum, Math.round(this.bossPlanBonus() * 100), 'Le boss');
    const kinds = (same ? [] : ['avg'].concat(n >= 2 ? ['range'] : [], n >= 3 ? ['median'] : [], n >= 2 && sum % n === 0 ? ['missing'] : [])).concat(Object.keys(X));
    const kind = ExerciseGenerators.nextVariant('bossplan', kinds);
    const V = {
      avg: { ans: avg, wr: [r1(Math.round(sum / n)), sum, mx, mn, r1(avg + 1), r1(avg - 1)], step: 1, q: `Les puissances de ton équipe sont ${list}. Quelle est leur puissance <strong>moyenne</strong> (arrondie au dixième) ?`,
        ex: `Moyenne = somme ÷ nombre de valeurs : ${tp.join(' + ')} = ${sum}, puis ${sum} ÷ ${n} ≈ ${fmt(avg)}.` },
      range: { ans: mx - mn, wr: [mx, mn, mx + mn, r1(avg)], step: 1, q: `Les puissances de ton équipe sont ${list}. Quelle est leur <strong>étendue</strong> (plus grande − plus petite) ?`,
        ex: `Étendue = plus grande − plus petite = ${mx} − ${mn} = ${mx - mn}.` },
      median: { ans: med, wr: [r1(avg), mx, mn, med + 1, med - 1], step: 1, q: `Les puissances de ton équipe sont ${list}. Quelle est leur <strong>médiane</strong> ?`,
        ex: `On range : ${tp.slice().sort((a, b) => a - b).join(' ≤ ')}. La médiane est la valeur du milieu : ${fmt(med)}.` },
      missing: { ans: tp[n - 1], wr: [avg, sum, tp[n - 1] + 1, tp[n - 1] - 1, tp[0]], step: 1, q: `Ton équipe de ${n} créatures a une puissance <strong>moyenne de ${fmt(avg)}</strong>. ${n - 1 === 1 ? 'L\u2019une a' : `${n - 1} d\u2019entre elles ont`} ${tp.slice(0, n - 1).join(', ')}. Quelle est la puissance de la dernière ?`,
        ex: `La somme est ${fmt(avg)} × ${n} = ${sum}. La dernière vaut ${sum} − ${tp.slice(0, n - 1).join(' − ')} = ${tp[n - 1]}.` }
    }[kind] || X[kind];
    const ch = ExerciseGenerators._numChoices(V.ans, V.wr.map(r1), fmt, V.step);
    return ExerciseGenerators._remember({ key: `boss_plan_${kind}_${tp.join('-')}`, cat: 'stats', difficulty: 'medium', prompt: `🧮 ${V.q}`, choices: ch.choices, answerIndex: ch.answerIndex, explain: V.ex, kind });
  },

  // --- Point faible ---
  bossWeakReady(fight) { return !!(fight.boss && !fight.over && fight.boss.weakCharge > 0 && !fight.boss.pending); },

  bossWeakQuestion(fight) { const ph = this.bossPhase(fight); return ExerciseGenerators.forBoss(ph ? ph.biome : fight.boss.id, 1); },

  // ok = bonne réponse : le prochain coup sera critique. Dans tous les cas, la charge est consommée.
  bossWeakResult(fight, ok) {
    if (!this.bossWeakReady(fight)) return false;
    fight.boss.weakCharge--; fight.boss.weakUsed++;
    if (ok) { fight.boss.nextCrit = true; fight.boss.cut = true; } // une bonne réponse tranche aussi la régénération du tentacule (phase des lianes)
    return !!ok;
  },

  // --- Phase 2 : la rage ---
  // Appelé par arenaTurn après l'action du joueur : sous RAGE.AT des PV, le boss change de type et frappe plus fort.
  // Le nouveau type est celui que `weak` (le type du tableau d'analyse) bat : BEATS[weak] = nouveau type.
  _bossCheckRage(fight, ev) {
    const b = fight.boss, foe = fight.foes[0], R = CONFIG.BOSSFIGHT.RAGE;
    if (b.phase !== null) return this._bossCheckPhase(fight, ev);
    if (b.rage || foe.hp <= 0 || foe.hp > foe.hpMax * R.AT) return;
    const types = Object.keys(ARENA_DATA.BEATS).filter(t => ARENA_DATA.BEATS[t] !== foe.type); // le nouveau type doit différer de l'ancien
    const weak = types[Math.floor(this._arenaRng() * types.length)];
    b.rage = { weak, from: foe.type, to: ARENA_DATA.BEATS[weak] };
    foe.type = b.rage.to; foe.power = Math.round(foe.power * (1 + R.DMG));
    ev.push({ t: 'rage', side: 'foe', name: foe.name, from: b.rage.from, to: b.rage.to });
  },

  // Gardien Alpha : trois phases. Quand les PV passent sous un seuil, il change de tentacule : type, puissance et cadence changent.
  // L'analyse (changement gratuit + bonus) redevient disponible à chaque phase, avec comme bonne réponse le type qui bat le nouveau type.
  _bossCheckPhase(fight, ev) {
    const b = fight.boss, foe = fight.foes[0], B = CONFIG.BOSSFIGHT.BOSSES[b.id], at = CONFIG.BOSSFIGHT.PHASE_AT;
    if (foe.hp <= 0) return;
    let target = 0;
    at.forEach((x, i) => { if (foe.hp <= foe.hpMax * x) target = i + 1; });
    if (target <= b.phase) return;
    const from = foe.type, ph = B.phases[target];
    b.phase = target; b.cut = false; b.analysed = false; b.weakCharge = 1;
    foe.type = ph.type; foe.power = Math.round(B.power * ph.pm);
    const weak = Object.keys(ARENA_DATA.BEATS).find(t => ARENA_DATA.BEATS[t] === ph.type);
    b.rage = { weak, from, to: ph.type, phase: target + 1 };
    ev.push({ t: 'rage', side: 'foe', name: foe.name, from, to: ph.type, phase: target + 1, label: `${ph.icon} ${ph.name}` });
  },

  // Question d'analyse (compétence du biome) : un tableau de 3 types ; la bonne réponse est le type le plus efficace (b.rage.weak)
  bossAnalysisReady(fight) { return !!(fight.boss && fight.boss.rage && !fight.boss.analysed && !fight.over && !fight.boss.pending); },

  // Anti-répétition : quelques essais pour ne pas retomber sur une analyse récente
  bossAnalysisQuestion(fight) {
    let q;
    for (let i = 0; i < 5; i++) { q = this._bossAnalysisOnce(fight); if (!ExerciseGenerators._isRecent(q.key)) break; }
    return ExerciseGenerators._remember(q);
  },

  _bossAnalysisOnce(fight) {
    const ph = this.bossPhase(fight), kind = { lagoon: 'avg', forest: 'proba', plain: 'median' }[ph ? ph.biome : fight.boss.id] || 'avg', weak = fight.boss.rage.weak;
    const types = Object.keys(ARENA_DATA.BEATS), others = types.filter(t => t !== weak), R = n => 1 + Math.floor(Math.random() * n), fr = x => String(Math.round(x * 10) / 10).replace('.', ',');
    const med = v => v.slice().sort((a, b) => a - b)[1], mean = v => v.reduce((a, b) => a + b, 0) / v.length;
    const data = {}, stat = {}; let prompt, explain;
    if (kind === 'proba') {
      const opts = [[9, 10], [4, 5], [7, 8], [3, 5], [5, 8], [6, 10], [1, 2], [3, 4]];
      let sel;
      do { sel = types.map(() => opts[Math.floor(Math.random() * opts.length)]); const v = types.map((t, i) => sel[i][0] / sel[i][1]); } while (!(() => { const idx = types.indexOf(weak), v = sel.map(x => x[0] / x[1]); return v.every((x, i) => i === idx || v[idx] - x >= 0.07); })());
      types.forEach((t, i) => { data[t] = sel[i]; stat[t] = sel[i][0] / sel[i][1]; });
      prompt = `📊 Contre le boss en colère, tes coups de chaque type ont touché :<br>${types.map(t => `${ARENA_DATA.TYPE_ICON[t]} ${t} : ${data[t][0]} fois sur ${data[t][1]}`).join('<br>')}<br>Quel type a la <strong>meilleure probabilité</strong> de toucher ?`;
      explain = types.map(t => `${t} : ${data[t][0]}/${data[t][1]} ≈ ${fr(stat[t] * 100)} %`).join(' ; ') + `. Le plus grand pourcentage : ${weak}.`;
    } else {
      const m = 22 + R(10);
      data[weak] = kind === 'median' ? [m - 3, m, m + 3] : [m - 3, m, m + 3];
      others.forEach(t => { data[t] = kind === 'median' ? [m - 12 - R(4), m - 6 - R(3), m + 28 + R(8)] : [m - 8 - R(4), m - 6 - R(3), m - 2 - R(2)].sort(() => Math.random() - 0.5); });
      types.forEach(t => { stat[t] = kind === 'median' ? med(data[t]) : mean(data[t]); });
      const word = kind === 'median' ? 'médiane' : 'moyenne';
      prompt = `📊 Dégâts de tes 3 derniers coups sur le boss, par type :<br>${types.map(t => `${ARENA_DATA.TYPE_ICON[t]} ${t} : ${data[t].join(', ')}`).join('<br>')}<br>Quel type a la plus grande <strong>${word}</strong> ?`;
      explain = types.map(t => `${t} : ${word} = ${fr(stat[t])}`).join(' ; ') + `. Le plus grand : ${weak}.`;
    }
    const choices = [...types, 'Ils sont tous égaux'];
    for (let i = choices.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [choices[i], choices[j]] = [choices[j], choices[i]]; }
    return { key: `boss_data_${kind}_${types.map(t => data[t].join('.')).join('-')}`, cat: kind === 'proba' ? 'proba' : 'stats', difficulty: 'medium', prompt, choices, answerIndex: choices.indexOf(weak), explain };
  },

  // ok : analyse juste = changement de créature gratuit + bonus de dégâts pour la suite du combat
  bossAnalysisResult(fight, ok) {
    if (!this.bossAnalysisReady(fight)) return false;
    fight.boss.analysed = true;
    if (ok) { fight.boss.freeSwap = true; fight.bonus += CONFIG.BOSSFIGHT.RAGE.ANALYSIS_BONUS; }
    return !!ok;
  },

  // --- Attaque spéciale annoncée ---
  _bossPrepareSpecial(fight) {
    const S = CONFIG.BOSSFIGHT.SPECIAL, B = this.bossPhase(fight) || CONFIG.BOSSFIGHT.BOSSES[fight.boss.id], foe = fight.foes[0], def = fight.team[fight.front];
    const mult = S.MULTS[Math.floor(this._arenaRng() * S.MULTS.length)], dodge = S.DODGE[Math.floor(this._arenaRng() * S.DODGE.length)];
    const dmg = Math.max(1, Math.round(foe.power * mult * this.arenaTypeMult(foe.type, def.type)));
    const parry = Math.round(dmg * S.PARRY);
    return { name: B.special, dmg, parry, dodge, expParry: parry, expDodge: Math.round(dmg * (1 - dodge) * 10) / 10, best: dodge > S.PARRY ? 'dodge' : 'parry' };
  },

  // choice : 'parry' | 'dodge'. Renvoie les événements joués (même format que arenaTurn).
  bossSpecialChoice(fight, choice) {
    const sp = fight.boss.pending, ev = [];
    if (!sp || fight.over) return ev;
    fight.boss.pending = null; fight.boss.specials++;
    const def = fight.team[fight.front], foe = fight.foes[0];
    const dodged = choice === 'dodge' && this._arenaRng() < sp.dodge;
    const dmg = choice === 'parry' ? sp.parry : dodged ? 0 : sp.dmg;
    const hpBefore = def.hp;
    def.hp = Math.max(0, def.hp - dmg);
    ev.push({ t: 'attack', side: 'foe', attackId: 'risky', label: sp.name + (choice === 'parry' ? ' (paré)' : dodged ? ' (esquivé)' : ''), att: foe.name, attType: foe.type, def: def.name,
      hit: dmg > 0, crit: false, dmg, info: { hit: 1, dmg: sp.dmg, crit: 0, expected: sp.dmg }, defIdx: fight.front, hpBefore, hpAfter: def.hp, hpMax: def.hpMax });
    if (def.hp <= 0) {
      ev.push({ t: 'ko', side: 'me', name: def.name, idx: fight.front });
      const next = fight.team.findIndex(f => f.hp > 0);
      if (next < 0) { fight.over = true; fight.won = false; this._arenaFinish(fight); return ev; }
      fight.front = next; this._arenaMark(fight);
      ev.push({ t: 'enter', side: 'me', name: fight.team[next].name, idx: next, hp: fight.team[next].hp, hpMax: fight.team[next].hpMax });
    }
    return ev;
  },

  // Appelé par arenaTurn après l'action du joueur : cadence des charges et des attaques spéciales.
  // Renvoie true si le boss prépare une attaque spéciale (il ne frappe pas normalement ce tour-là).
  _bossAfterPlayer(fight, ev) {
    const C = CONFIG.BOSSFIGHT, b = fight.boss, ph = this.bossPhase(fight), foe = fight.foes[0];
    const weakEvery = ph ? ph.weakEvery : C.WEAK_EVERY, specialEvery = ph ? ph.specialEvery : C.SPECIAL_EVERY;
    if (fight.turns % weakEvery === 0 && b.weakCharge < 1) b.weakCharge = 1;
    if (ph && ph.regen && !b.cut && foe.hp > 0 && foe.hp < foe.hpMax && ev) { // les lianes soignent le Gardien tant que tu ne les as pas tranchées
      const amount = Math.max(1, Math.round(foe.hpMax * ph.regen)), hpBefore = foe.hp;
      foe.hp = Math.min(foe.hpMax, foe.hp + amount);
      ev.push({ t: 'heal', side: 'foe', name: foe.name, amount: foe.hp - hpBefore, idx: 0, hpBefore, hpAfter: foe.hp, hpMax: foe.hpMax });
    }
    if (foe.hp > 0 && fight.turns % specialEvery === 0) { b.pending = this._bossPrepareSpecial(fight); return true; }
    return false;
  },

  // Fin du combat de boss : fatigue et statistiques comme à l'Arène ; victoire = récompenses du boss (1re fois : germe)
  _bossFinish(fight) {
    const r = { won: fight.won, shards: 0, mana: null, prep: 0, tired: 0, boss: true, first: false, opened: null, prismatic: 0, xp: 0, levels: [] };
    for (const u of fight.fought) {
      const sp = state.specimens[u];
      if (!sp) continue;
      const cost = CONFIG.ENERGY.FIGHT_COST * (this.isCompanion(u) ? 1 - this.companionBonus('rest') : 1);
      this.setSpecimenEnergy(sp, this.specimenEnergy(sp) - cost); r.tired++;
      sp.fights = (sp.fights || 0) + 1;
      if (fight.won) sp.wins = (sp.wins || 0) + 1;
    }
    // Le compagnon compte la victoire dès qu'il est dans l'équipe, même s'il n'est pas entré en combat (évolution)
    if (fight.won) { const cu = state.companion && state.companion.uid, cs = cu && state.specimens[cu]; if (cs && !fight.fought.includes(cu) && fight.team.some(t => t.uid === cu)) cs.wins = (cs.wins || 0) + 1; }
    if (fight.won && fight.planCompanion) { const csp = this.companionSpecimen(); if (csp) (csp.bossPlans || (csp.bossPlans = {}))[fight.boss.id] = true; } // Plan de bataille réussi ET boss vaincu avec le compagnon dans l'équipe (évolution stade 3)
    if (fight.won) {
      const g = fight.boss.id === 'final' ? this.grantGuardianVictory() : this.grantBossVictory(fight.boss.id);
      r.first = g.firstTime; r.shards = g.reward.shards; r.prismatic = g.reward.prismatic; r.opened = g.opened;
    }
    if (!fight.won && state.arena.bossLosses && fight.boss.id in state.arena.bossLosses) state.arena.bossLosses[fight.boss.id]++;   // défaites par boss : déclenche l'aide du guide
    // XP : toutes les créatures qui ont combattu (première victoire sur ce boss = le plus gros gain)
    const XB = CONFIG.LEVELS.XP_BOSS; r.xp = fight.won ? (r.first ? XB.first : XB.win) : XB.lose;
    for (const u of fight.fought) {
      const sp = state.specimens[u]; if (!sp) continue;
      const lv = this.addXp(sp, r.xp);
      if (lv.to > lv.from) r.levels.push({ uid: u, name: (this.isCompanionAny(u) && sp.nick) || SPECIES[sp.speciesId].name, from: lv.from, to: lv.to });
    }
    fight.result = r;
    this.emit('stateChanged', { areas: ['hud', 'nav', 'biome', 'map', 'arena'] });
  }
});
