/* ==========================================================================
   [5. ENGINE - ARÈNE]
   Combats au tour par tour entre ton équipe de 3 créatures et des ennemis sauvages.
   Les maths sont dans le choix : chance de toucher × dégâts = espérance.
   Extension de GameEngine — ZÉRO accès au DOM. Le combat (`fight`) n'est pas sauvegardé.
   ========================================================================== */
Object.assign(GameEngine, {
  _arenaRng: Math.random, // remplaçable dans les tests

  arenaOpen() { return state.teacherMode || !!state.unlocked.arena; },

  // --- Combattants ---
  arenaPower(def, chromatic, stars = 1) {
    const A = CONFIG.ARENA;
    return Math.round((A.POWER_BASE + Math.pow(def.arenaProd || def.prod, A.POWER_EXP)) * (chromatic ? A.CHROMA_MULT : 1) * this.starsMult('power', stars));
  },

  // Vitesse et défense : rareté + type + étoiles (cf. CONFIG.ARENA.SPEED / DEFENSE)
  arenaSpeed(def, stars = 1) { const S = CONFIG.ARENA.SPEED; return S.RARITY[def.rarity] + S.TYPE[def.type] + (stars - 1) * S.STAR; },
  arenaDefense(def, stars = 1) { const D = CONFIG.ARENA.DEFENSE; return D.RARITY[def.rarity] + D.TYPE[def.type] + (stars - 1) * D.STAR; },
  // Part des dégâts qui passe malgré la défense (1 si pas de défense : boss)
  defenseFactor(def) { return 100 / (100 + (def.defense || 0) + this.fxBonus(def, 'def')); },

  arenaFighter(speciesId, chromatic, scale = 1, uid = null, starsOverride = null, levelOverride = null) {
    const def = SPECIES[speciesId], sp = uid && state.specimens[uid];
    const energy = sp ? Math.round(this.specimenEnergy(sp)) : 100; // la fatigue réduit la puissance de tes créatures
    const stars = sp ? this.starsOf(sp) : Math.min(CONFIG.STARS.MAX, Math.max(1, starsOverride || 1));
    const level = sp ? this.levelOf(sp) : Math.max(1, levelOverride || 1), lm = this.levelMult(level);
    const basePower = Math.max(1, Math.round(this.arenaPower(def, chromatic, stars) * scale * this.energyFactor(energy) * lm));
    const power = Math.max(1, Math.round(basePower * this.itemMult(uid, 'dmg')));   // Griffe : + de dégâts
    const hpMax = Math.round(basePower * CONFIG.ARENA.HP_MULT * this.itemMult(uid, 'hp'));   // Carapace : + de PV
    const companion = !!uid && this.isCompanion(uid);
    return { uid, speciesId, rarity: def.rarity, name: (sp && this.isCompanionAny(uid) && sp.nick) || def.name, type: def.type, power, level, speed: Math.round(this.arenaSpeed(def, stars) * lm), defense: Math.round(this.arenaDefense(def, stars) * lm), techs: this.arenaTechsAt(def, level), techLocked: this.arenaTechList(def).filter(t => t.lvl > level), fx: [], healUsed: 0, charge: 0, specialUsed: false, hp: hpMax, hpMax, chromatic: !!chromatic, stars, energy, companion, item: (uid && state.market.equip[uid]) || null, foe: !uid && starsOverride !== null };
  },

  _arenaFoeLevel(diff) { const [lo, hi] = CONFIG.ARENA.ENEMY_LEVEL[diff]; return lo + Math.floor(this._arenaRng() * (hi - lo + 1)); },

  // Tous les spécimens possédés, du plus puissant au plus faible
  arenaRoster() {
    return Object.values(state.specimens).filter(sp => !this.expeditionBusy(sp.uid))   // les créatures en expédition ne combattent pas
      .map(sp => this.arenaFighter(sp.speciesId, sp.chromatic, 1, sp.uid))
      .sort((a, b) => b.power - a.power || a.name.localeCompare(b.name));
  },

  // Synergie de l'équipe (mêmes règles qu'en enclos, bonus réduit en dégâts)
  arenaSynergy(team) {
    const types = new Set(team.map(f => f.type));
    const syn = SYNERGIES.find(s => s.types.every(t => types.has(t))) || null;
    return { syn, bonus: syn ? syn.bonus * CONFIG.ARENA.SYNERGY_FACTOR : 0 };
  },

  // Statistiques de puissance d'un groupe : moyenne, médiane, étendue
  arenaStats(list) {
    if (list.length === 0) return { avg: 0, median: 0, min: 0, max: 0 };
    const v = list.map(f => f.power).sort((a, b) => a - b), n = v.length;
    const median = n % 2 ? v[(n - 1) / 2] : (v[n / 2 - 1] + v[n / 2]) / 2;
    return { avg: v.reduce((s, x) => s + x, 0) / n, median, min: v[0], max: v[n - 1] };
  },

  // « Moyenne trompeuse » : une valeur extrême éloigne la moyenne de la médiane (≥ 3 valeurs, seuil CONFIG.ARENA.MISLEAD_GAP)
  arenaMisleading(list) {
    if (list.length < 3) return null;
    const s = this.arenaStats(list);
    if (s.median <= 0 || Math.abs(s.avg - s.median) / s.median <= CONFIG.ARENA.MISLEAD_GAP) return null;
    const out = list.reduce((m, f) => (Math.abs(f.power - s.median) > Math.abs(m.power - s.median) ? f : m), list[0]);
    return { outlier: out, above: out.power > s.median, avg: s.avg, median: s.median };
  },

  // --- Plan de bataille : un calcul sur les puissances (moyenne, médiane, étendue) qui rapporte un bonus de dégâts ---
  arenaPlanBonus(diff) { return (CONFIG.ARENA.PLAN_BONUS[diff] || 0) * (100 + this.methodPerk('stats')) / 100; },
  bossPlanBonus() { return CONFIG.BOSSFIGHT.PLAN_BONUS * (100 + this.methodPerk('stats')) / 100; },

  // Question adaptée à la difficulté des ennemis (facile : moyenne/étendue ; moyen : valeur manquante/médiane ; difficile : 3 ennemis).
  // foes/team : combattants ({ power, ... }). Format = question de quiz classique (cat « stats »).
  arenaPlanQuestion(foes, team, diff) {
    const r1 = x => Math.round(x * 10) / 10, fmt = x => String(r1(x)).replace('.', ','), pick = a => a[Math.floor(Math.random() * a.length)];
    const fp = foes.map(f => f.power), n = fp.length, sum = fp.reduce((a, b) => a + b, 0), avg = sum / n, tp = team.map(f => f.power);
    const sorted = v => v.slice().sort((a, b) => a - b), med = v => this.arenaStats(v.map(power => ({ power }))).median;
    const mk = (type, prompt, right, wrongs, explain) => {
      right = r1(right);
      const w = ExerciseGenerators._balancedWrongs(right, wrongs, 1);
      const all = [right, ...w.slice(0, 3)];
      for (let i = all.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [all[i], all[j]] = [all[j], all[i]]; }
      return { key: `arena_plan_${type}_${fp.join('-')}_${tp.join('-')}`, cat: 'stats', difficulty: diff, prompt, choices: all.map(fmt), answerIndex: all.indexOf(right), explain };
    };
    const list = fp.join(', '), pool = [], add = (name, fn) => pool.push({ name, fn });
    if (n >= 3 && diff === 'hard') {
      const mis = this.arenaMisleading(foes), m = med(fp);
      add('avg3', () => mk('avg3', `🧮 Les 3 ennemis ont pour puissances ${list}. Quelle est leur puissance <strong>moyenne</strong> (arrondie au dixième) ?`, avg, [sum, m, Math.floor(avg), Math.ceil(avg)],
        `Moyenne = somme ÷ nombre de valeurs = ${fp.join(' + ')} = ${sum}, puis ${sum} ÷ ${n} ≈ ${fmt(avg)}.`));
      if (sum % 3 === 0) add('miss3', () => mk('miss3', `🧮 Trois ennemis ont une puissance <strong>moyenne de ${fmt(avg)}</strong>. Deux ont ${fp[0]} et ${fp[1]}. Quelle est la puissance du 3ᵉ ?`, fp[2], [avg, sum, fp[0] + fp[1], fp[2] + 2],
        `La somme est ${fmt(avg)} × 3 = ${sum}. Donc le 3ᵉ vaut ${sum} − ${fp[0]} − ${fp[1]} = ${fp[2]}.`));
      if (mis) { const q = () => mk('mislead', `🧮 Les 3 ennemis ont pour puissances ${list}. L'un d'eux est très éloigné des autres. Quelle valeur représente le mieux un ennemi « typique » ?`, med(fp), [avg, mis.outlier.power, Math.max(...fp) - Math.min(...fp)],
          `La moyenne (${fmt(avg)}) est tirée par ${mis.outlier.name} (${mis.outlier.power}). La médiane (${fmt(med(fp))}), valeur du milieu de ${sorted(fp).join(' ≤ ')}, est plus fiable ici.`);
        add('mislead', q); }
    } else if (diff === 'easy' || n < 2) {
      add('avg', () => mk('avg', `🧮 Les ${n} ennemis ont pour puissances ${list}. Quelle est leur puissance <strong>moyenne</strong> ?`, avg, [sum, Math.max(...fp), Math.min(...fp)],
        `Moyenne = somme ÷ nombre de valeurs = ${fp.join(' + ')} = ${sum}, puis ${sum} ÷ ${n} = ${fmt(avg)}.`));
      add('range', () => mk('range', `🧮 Les ${n} ennemis ont pour puissances ${list}. Quelle est l'<strong>étendue</strong> (écart entre la plus grande et la plus petite) ?`, Math.max(...fp) - Math.min(...fp), [sum, Math.max(...fp), Math.min(...fp)],
        `Étendue = plus grande − plus petite = ${Math.max(...fp)} − ${Math.min(...fp)} = ${Math.max(...fp) - Math.min(...fp)}.`));
    } else {
      add('miss2', () => mk('miss2', `🧮 Deux ennemis ont une puissance <strong>moyenne de ${fmt(avg)}</strong>. L'un a ${fp[0]}. Quelle est la puissance de l'autre ?`, fp[1], [avg, fp[0], sum, fp[1] + 1],
        `La somme est ${fmt(avg)} × 2 = ${sum}. Donc l'autre vaut ${sum} − ${fp[0]} = ${fp[1]}.`));
      if (tp.length >= 3 && Math.max(...tp) !== Math.min(...tp)) add('med3', () => mk('med3', `🧮 Les puissances de ton équipe sont ${tp.slice(0, 3).join(', ')}. Quelle est la <strong>médiane</strong> ?`, med(tp.slice(0, 3)), [tp.reduce((a, b) => a + b, 0) / tp.length, Math.min(...tp), Math.max(...tp)],
        `On range par ordre : ${sorted(tp.slice(0, 3)).join(' ≤ ')}. La médiane est la valeur du milieu : ${med(tp.slice(0, 3))}.`));
    }
    // Variantes communes à tous les niveaux (équipe / écart), pour varier même avec les mêmes ennemis et la même équipe
    const tsum = tp.reduce((a, b) => a + b, 0), tmax = Math.max(...tp), tmin = Math.min(...tp), fmax = Math.max(...fp);
    if (tp.length >= 2 && tmax !== tmin) { // équipe aux puissances identiques : moyenne/étendue triviales, on les évite
      add('tavg', () => mk('tavg', `🧮 Les puissances de ton équipe sont ${tp.join(', ')}. Quelle est leur puissance <strong>moyenne</strong> ?`, tsum / tp.length, [tsum, tmax, tmin],
        `Moyenne = somme ÷ nombre de valeurs = ${tp.join(' + ')} = ${tsum}, puis ${tsum} ÷ ${tp.length} ≈ ${fmt(tsum / tp.length)}.`));
      add('trange', () => mk('trange', `🧮 Les puissances de ton équipe sont ${tp.join(', ')}. Quelle est leur <strong>étendue</strong> ?`, tmax - tmin, [tmax, tmin, tmax + tmin],
        `Étendue = plus grande − plus petite = ${tmax} − ${tmin} = ${tmax - tmin}.`));
    }
    // Bonus du plan (lié à la récompense) et nombre de tours (arrondi au supérieur), proposés à tous les niveaux
    Object.entries(this.planExtra(tsum, Math.round(this.arenaPlanBonus(diff) * 100), 'Un ennemi')).forEach(([k, v]) => add('p' + k, () => mk('p' + k, '🧮 ' + v.q, v.ans, v.wr, v.ex)));
    if (tp.length >= 1 && n >= 1) {
      const gap = Math.abs(fmax - tmax);
      add('gap', () => mk('gap', `🧮 Le plus fort de ton équipe a ${tmax} de puissance, le plus fort des ennemis ${fmax}. Quel est l'écart entre les deux ?`, gap, [tmax + fmax, gap + 1, gap + 2, Math.abs(gap - 1)],
        `Écart = plus grand − plus petit = ${Math.max(fmax, tmax)} − ${Math.min(fmax, tmax)} = ${gap}.`));
    }
    const names = [...new Set(pool.map(x => x.name))], chosen = ExerciseGenerators.nextVariant('arenaplan:' + diff, names);
    return ExerciseGenerators._remember(pool.find(x => x.name === chosen).fn());
  },

  // Conseil de type pour le 1er duel : qui, dans l'équipe, a l'avantage sur le 1er ennemi ?
  arenaLeadAdvice(team, foes) {
    if (!team.length || !foes.length) return null;
    const foe = foes[0], mults = team.map(t => this.arenaTypeMult(t.type, foe.type));
    let best = -1;
    mults.forEach((m, i) => { if (m > 1 && (best < 0 || team[i].power > team[best].power)) best = i; });
    return { foe, state: mults[0] > 1 ? 'ok' : best >= 0 ? 'move' : 'none', idx: best, pct: Math.round(CONFIG.ARENA.TYPE_ADV * 100) };
  },

  // Leçon des types : pour un type d'ennemi, le type qui l'attaque avec avantage + 3 choix (ordre mélangé)
  arenaTypeQuiz(foeType) {
    const B = ARENA_DATA.BEATS, choices = Object.keys(B).sort(() => Math.random() - 0.5);
    return { foe: foeType, answer: Object.keys(B).find(t => B[t] === foeType), choices };
  },

  // Bilan de types d'un combattant face à une liste d'adversaires : nombre d'avantages et de désavantages
  arenaMatch(f, foes) {
    let adv = 0, dis = 0;
    (foes || []).forEach(x => { const m = this.arenaTypeMult(f.type, x.type); if (m > 1) adv++; else if (m < 1) dis++; });
    return { adv, dis };
  },

  // Pour chaque adversaire : le meilleur de l'équipe face à lui (idx, mult > 1 avantage, 1 neutre, < 1 désavantage partout)
  arenaMatchups(team, foes) {
    return (foes || []).map(foe => {
      let best = -1, bm = 0;
      team.forEach((t, i) => { const m = this.arenaTypeMult(t.type, foe.type); if (best < 0 || m > bm || (m === bm && t.power > team[best].power)) { best = i; bm = m; } });
      return { foe, idx: best, mult: bm };
    });
  },

  // Meilleure équipe : les plus puissantes, celle qui a l'avantage de type sur le 1er ennemi passe en premier
  arenaAutoTeam(roster, foes) {
    const team = roster.slice(0, CONFIG.ARENA.TEAM_SIZE), adv = this.arenaLeadAdvice(team, foes || []);
    if (adv && adv.state === 'move') team.unshift(team.splice(adv.idx, 1)[0]);
    return team.map(r => r.uid);
  },

  // --- Règles de dégâts ---
  arenaTypeMult(attType, defType) {
    const adv = CONFIG.ARENA.TYPE_ADV;
    if (ARENA_DATA.BEATS[attType] === defType) return 1 + adv;
    if (ARENA_DATA.BEATS[defType] === attType) return 1 - adv;
    return 1;
  },

  // Chiffres affichés pour une attaque : chance de toucher, dégâts, critique, espérance
  arenaAttackInfo(att, def, attackId, opts = {}) {
    const A = CONFIG.ARENA, at = A.ATTACKS[attackId];
    const hit = Math.min(1, Math.max(0.05, at.hit + (opts.boost ? A.BOOST_ACC : 0)));
    const dmg = Math.max(1, Math.round(att.power * (1 + (opts.bonus || 0) + this.fxBonus(att, 'dmg')) * at.mult * this.arenaTypeMult(att.type, def.type) * this.defenseFactor(def)));
    const crit = opts.crit || 0;
    return { hit, dmg, crit, expected: hit * dmg * (1 + crit * (A.CRIT_MULT - 1)) };
  },

  _arenaPick(weights) {
    const keys = Object.keys(weights), total = keys.reduce((s, k) => s + weights[k], 0);
    let r = this._arenaRng() * total;
    for (const k of keys) { r -= weights[k]; if (r < 0) return k; }
    return keys[keys.length - 1];
  },

  // --- Préparation ---
  arenaCost(biome, diff) { return CONFIG.ARENA.ENTRY_COST[diff] * CONFIG.ARENA.BIOME_MULT[biome]; },
  arenaReward(biome, diff) { return CONFIG.ARENA.REWARD_SHARDS[diff] * CONFIG.ARENA.BIOME_MULT[biome]; },
  // Difficulté ouverte : Facile toujours ; Moyen après une victoire en Facile, Difficile après une victoire en Moyen (par biome). Mode enseignant : tout ouvert.
  arenaDiffOpen(biome, diff) {
    if (state.teacherMode || diff === 'easy') return true;
    const c = (state.arena.cleared && state.arena.cleared[biome]) || {};
    return diff === 'medium' ? !!c.easy : diff === 'hard' ? !!c.medium : false;
  },

  arenaBiomeOpen(biome) { return biome === 'lagoon' ? true : this.biomeOpen(biome); },

  // Ennemis d'un biome et d'une difficulté (tirés au sort, gardés jusqu'au combat)
  arenaPreview(biome, diff) {
    const A = CONFIG.ARENA;
    const pool = SPECIES_LIST.filter(s => s.biome === biome && !s.fusionOnly);
    const foes = [];
    for (let i = 0; i < A.ENEMY_COUNT[diff]; i++) {
      const rarity = this._arenaPick(A.ENEMY_RARITY[diff]);
      const cands = pool.filter(s => s.rarity === rarity);
      const list = cands.length ? cands : pool;
      const sp = list[Math.floor(this._arenaRng() * list.length)];
      foes.push(this.arenaFighter(sp.id, false, A.ENEMY_SCALE[diff], null, Number(this._arenaPick(A.ENEMY_STARS[diff])), this._arenaFoeLevel(diff)));
    }
    return foes;
  },

  // Lance un combat : paie l'entrée, renvoie l'objet `fight` (ou null si impossible)
  arenaStart(uids, biome, diff, foes, plan = 0) {
    const A = CONFIG.ARENA, cost = this.arenaCost(biome, diff);
    if (!this.arenaOpen() || !this.arenaBiomeOpen(biome) || !this.arenaDiffOpen(biome, diff) || state.shards < cost) return null;
    const team = uids.filter(u => state.specimens[u]).slice(0, A.TEAM_SIZE)
      .map(u => this.arenaFighter(state.specimens[u].speciesId, state.specimens[u].chromatic, 1, u));
    if (team.length === 0 || !foes || foes.length === 0) return null;
    state.shards -= cost;
    state.arena.fights++;
    const sy = this.arenaSynergy(team), pl = Math.min(plan || 0, this.arenaPlanBonus(diff)); // plan de bataille : bonus plafonné par difficulté
    const cb = team.some(f => f.companion) ? this.companionBonus('dmg') : 0; // lien avec le compagnon présent dans l'équipe
    if (pl > 0 && team.some(f => f.companion)) { const csp = this.companionSpecimen(); csp.plans = (csp.plans || 0) + 1; } // Plan de bataille réussi avec lui
    this.emit('stateChanged', { areas: ['hud'] });
    return {
      biome, diff, cost, team, foes: foes.map(f => ({ ...f })), bonus: sy.bonus + pl + cb, plan: pl, link: cb, syn: sy.syn,
      front: 0, foeFront: 0, fought: [team[0].uid], boostActive: false, boosts: A.BOOST_PER_FIGHT, crit: A.CRIT[biome] || 0,
      tries: 0, hits: 0, expHits: 0, dmgDealt: 0, turns: 0, over: false, won: null, result: null
    };
  },

  // --- Tour de jeu ---
  // action : { type: 'attack', id: 'sure'|'std'|'risky' } ou { type: 'swap', index }
  // Renvoie la liste d'événements du tour (le joueur, puis l'ennemi s'il est encore debout)
  arenaTurn(fight, action) {
    const ev = [];
    if (fight.over || (fight.boss && fight.boss.pending) || fight.foePending) return ev; // une attaque spéciale (boss ou ennemi) attend ton choix
    fight.turns++;
    if (action.type === 'swap') {
      const t = fight.team[action.index];
      if (!t || t.hp <= 0 || action.index === fight.front) { fight.turns--; return ev; }
      fight.front = action.index; this._arenaMark(fight);
      ev.push({ t: 'swap', side: 'me', name: t.name, idx: action.index, hp: t.hp, hpMax: t.hpMax });
      if (fight.boss && fight.boss.freeSwap) { fight.boss.freeSwap = false; fight.turns--; return ev; } // changement gratuit (analyse réussie) : le boss ne joue pas
    } else if (action.type === 'potion') {
      const t = fight.team[fight.front], M = CONFIG.MARKET;
      if (state.market.potions <= 0 || t.hp >= t.hpMax) { fight.turns--; return ev; }
      const heal = Math.min(t.hpMax - t.hp, Math.round(t.hpMax * M.POTION_HEAL));
      state.market.potions--; t.hp += heal;
      ev.push({ t: 'heal', side: 'me', name: t.name, amount: heal, idx: fight.front, hpBefore: t.hp - heal, hpAfter: t.hp, hpMax: t.hpMax });
    } else {
      // Attaque ou technique. Le plus rapide agit en premier (égalité : toi). S'il met ta créature K.O., tu n'agis pas ce tour-ci.
      const mineAct = () => {
        const me = fight.team[fight.front];
        if (this._arenaMeStunned(fight, ev)) return; // étourdie par un ennemi : elle passe son tour
        if (action.type === 'special') return this._arenaSpecial(fight, !!action.ok, ev);
        if (action.type === 'tech') this._arenaTech(fight, action.id, ev); else this._arenaStrike(fight, 'me', action.id, ev);
        me.charge = Math.min(CONFIG.ARENA.SPECIAL.CHARGE, (me.charge || 0) + 1); // agir remplit la jauge de spéciale
      };
      if (action.type === 'tech' && !fight.team[fight.front].techs.includes(action.id)) { fight.turns--; return ev; }
      if (action.type === 'tech' && !this.arenaTechInfo(fight, fight.team[fight.front], action.id).ok) { fight.turns--; return ev; } // impossible : le tour n'est pas consommé
      if (action.type === 'special' && !this.arenaSpecialInfo(fight, fight.team[fight.front]).ok) { fight.turns--; return ev; }
      if (this.arenaFoeFirst(fight)) {
        const mine = fight.team[fight.front];
        this._arenaFoeAct(fight, ev);
        if (!fight.over && fight.team[fight.front] === mine) mineAct();
        if (!fight.over) this._arenaTick(fight, ev);
        if (fight.over) this._arenaFinish(fight);
        return ev;
      }
      mineAct();
    }
    if (!fight.over && fight.boss) this._bossCheckRage(fight, ev);
    if (!fight.over && fight.boss && this._bossAfterPlayer(fight, ev)) { this._arenaTick(fight, ev); if (fight.over) this._arenaFinish(fight); return ev; } // le boss prépare sa spéciale : pas de frappe normale
    if (!fight.over && fight.foes[fight.foeFront].hp > 0) { if (fight.boss) this._arenaStrike(fight, 'foe', this._arenaFoeChoice(fight), ev); else this._arenaFoeAct(fight, ev); }
    if (!fight.over) this._arenaTick(fight, ev);
    if (fight.over) this._arenaFinish(fight);
    return ev;
  },

  // L'ennemi du devant frappe-t-il avant ta créature ? (combats normaux seulement ; le boss garde son rythme)
  arenaFoeFirst(fight) {
    if (fight.boss) return false;
    const me = fight.team[fight.front], foe = fight.foes[fight.foeFront];
    return !!(me && foe && foe.hp > 0 && this.effSpeed(foe) > this.effSpeed(me));
  },

  // Note qui a combattu (ces créatures seront fatiguées en fin de combat)
  _arenaMark(fight) { const u = fight.team[fight.front].uid; if (u && !fight.fought.includes(u)) fight.fought.push(u); },

  _arenaFoeChoice(fight) {
    const att = fight.foes[fight.foeFront], def = fight.team[fight.front];
    if (fight.boss) return this._arenaPick(fight.boss.rage ? CONFIG.BOSSFIGHT.RAGE.AI : CONFIG.BOSSFIGHT.AI);
    // Difficile : si l'attaque sûre achève ta créature, l'ennemi la choisit
    if (fight.diff === 'hard' && this.arenaAttackInfo(att, def, 'sure', { crit: 0 }).dmg >= def.hp) return 'sure';
    return this._arenaPick(CONFIG.ARENA.ENEMY_AI[fight.diff]);
  },

  _arenaStrike(fight, side, attackId, ev) {
    const me = side === 'me';
    const att = me ? fight.team[fight.front] : fight.foes[fight.foeFront];
    const def = me ? fight.foes[fight.foeFront] : fight.team[fight.front];
    const info = this.arenaAttackInfo(att, def, attackId, { bonus: me ? fight.bonus : 0, boost: me && fight.boostActive, crit: me ? fight.crit : 0 });
    const hit = this._arenaRng() < info.hit;
    const forced = me && hit && fight.boss && fight.boss.nextCrit; // point faible touché : critique garanti
    if (forced) fight.boss.nextCrit = false; // gardé tant qu'il n'a pas touché
    const crit = forced || (hit && info.crit > 0 && this._arenaRng() < info.crit);
    const dmg = hit ? info.dmg * (crit ? CONFIG.ARENA.CRIT_MULT : 1) : 0;
    const defIdx = me ? fight.foeFront : fight.front, hpBefore = def.hp;
    def.hp = Math.max(0, def.hp - dmg);
    if (hit && def.hp > 0) def.charge = Math.min(CONFIG.ARENA.SPECIAL.CHARGE, (def.charge || 0) + 1); // coup reçu : la jauge de spéciale monte
    if (me) {
      fight.tries++; if (hit) fight.hits++;
      fight.expHits += info.hit; fight.dmgDealt += dmg; fight.boostActive = false;
    }
    ev.push({ t: 'attack', side, attackId, att: att.name, attType: att.type, def: def.name, hit, crit, dmg, info, defIdx, hpBefore, hpAfter: def.hp, hpMax: def.hpMax });
    if (def.hp > 0) {
      const th = !me && hit && dmg > 0 && this.fxGet(def, 'thorns'); // épines : une part du coup revient à l'attaquant
      if (th) {
        const amount = Math.max(1, Math.round(dmg * CONFIG.ARENA.TECH.thorns.reflect)), before = att.hp; att.hp = Math.max(0, att.hp - amount);
        ev.push({ t: 'reflect', side: 'foe', name: att.name, amount, idx: fight.foeFront, hpBefore: before, hpAfter: att.hp, hpMax: att.hpMax });
        if (att.hp <= 0) this._arenaKoAdvance(fight, 'foe', fight.foeFront, ev);
      }
      return;
    }
    ev.push({ t: 'ko', side: me ? 'foe' : 'me', name: def.name, idx: defIdx });
    const arr = me ? fight.foes : fight.team;
    const next = arr.findIndex(f => f.hp > 0);
    if (next < 0) { fight.over = true; fight.won = me; return; }
    if (me) fight.foeFront = next; else { fight.front = next; this._arenaMark(fight); }
    ev.push({ t: 'enter', side: me ? 'foe' : 'me', name: arr[next].name, idx: next, hp: arr[next].hp, hpMax: arr[next].hpMax });
  },

  // Concentration (facultative) : active le bonus de précision du prochain tour
  arenaArmBoost(fight) {
    if (fight.over || fight.boosts <= 0 || fight.boostActive) return false;
    fight.boosts--; fight.boostActive = true;
    return true;
  },

  // Fin de combat : récompenses (gagnées en jouant), points de préparation des boss
  _arenaFinish(fight) {
    if (fight.boss) return this._bossFinish(fight);
    const A = CONFIG.ARENA, r = { won: fight.won, shards: 0, mana: null, prep: 0, tired: 0, xp: this.arenaXp(fight.won, fight.diff), levels: [] };
    for (const u of fight.fought) {
      const sp = state.specimens[u];
      if (!sp) continue;
      const cost = CONFIG.ENERGY.FIGHT_COST * (this.isCompanion(u) ? 1 - this.companionBonus('rest') : 1);
      this.setSpecimenEnergy(sp, this.specimenEnergy(sp) - cost); r.tired++;
      sp.fights = (sp.fights || 0) + 1; // statistiques de vie de la créature
      const lv = this.addXp(sp, r.xp); if (lv.to > lv.from) r.levels.push({ uid: u, name: (this.isCompanionAny(u) && sp.nick) || SPECIES[sp.speciesId].name, from: lv.from, to: lv.to });
      if (fight.won) sp.wins = (sp.wins || 0) + 1;
    }
    // Le compagnon compte la victoire dès qu'il est dans l'équipe, même s'il n'est pas entré en combat (évolution)
    if (fight.won) { const cu = state.companion && state.companion.uid, cs = cu && state.specimens[cu]; if (cs && !fight.fought.includes(cu) && fight.team.some(t => t.uid === cu)) cs.wins = (cs.wins || 0) + 1; }
    if (fight.won) {
      r.shards = this.arenaReward(fight.biome, fight.diff);
      state.shards += r.shards; state.totalShardsEarned += r.shards;
      r.mana = A.REWARD_MANA[fight.diff]; state.mana[r.mana] += 1;
      const room = Math.max(0, A.PREP_CAP[fight.biome] - state.arena.prep[fight.biome]);
      r.prep = Math.min(A.PREP_WINS[fight.diff], room);
      state.arena.prep[fight.biome] += r.prep;
      state.arena.wins++;
      if (state.arena.cleared && state.arena.cleared[fight.biome]) state.arena.cleared[fight.biome][fight.diff] = true;
      this.emit('fx', { kind: 'burst', rarity: 'rare' });
    }
    fight.result = r;
    this.emit('stateChanged', { areas: ['hud', 'nav', 'biome', 'map', 'arena'] });
  }
});
