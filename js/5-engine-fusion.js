/* ==========================================================================
   [5. ENGINE - FUSIONS : type + famille conservés & fusion croisée (hybrides)]
   ZÉRO DOM. Étend GameEngine (Object.assign).
   - Fusion simple : même TYPE et même FAMILLE (SPECIES[id].family), rareté suivante, hors hybrides (fusionOnly).
     Seul un légendaire marqué `fusionLegend` (Tupa d'Or Solaire) est atteignable ; on peut lui « sauter » une rareté vide
     (ex. : 3 Tupa Cristal -> Solaire ; les Tupa de Lave donnent d'abord un Tupa Cristal). Sans rareté supérieure = « forme finale » : pas de fusion simple (recyclage possible).
   - Fusion croisée : 2 espèces d'une recette (FUSION_RECIPES) => un hybride précis.
   ========================================================================== */
Object.assign(GameEngine, {
  // --- Étoiles ★ (1 à 3) : champ `stars` du spécimen (absent = 1 : anciennes sauvegardes sans migration) ---
  starsOf(sp) { return Math.min(CONFIG.STARS.MAX, Math.max(1, (sp && sp.stars | 0) || 1)); },
  // Étoile tirée à l'éclosion : 1★ très probable, 2★ plus rare, jamais 3★ d'emblée (CONFIG.STARS.HATCH, somme 100)
  rollHatchStars() { return Number(Utils.rollWeighted(CONFIG.STARS.HATCH)); },
  starsMult(kind, stars) { return CONFIG.STARS[kind === 'power' ? 'POWER_MULT' : 'PROD_MULT'][Math.min(CONFIG.STARS.MAX, Math.max(1, stars | 0 || 1)) - 1]; },

  // Tous les résultats possibles (sans tenir compte des biomes fermés) : { targetRarity, pool } ; targetRarity null = forme finale
  fusionTargets(srcDef) {
    const order = CONFIG.RARITY_ORDER, i = order.indexOf(srcDef.rarity);
    const eligible = SPECIES_LIST.filter(s => !s.fusionOnly && s.type === srcDef.type && s.family === srcDef.family && (s.rarity !== 'legendary' || s.fusionLegend));
    for (let r = i + 1; r < order.length; r++) {
      const pool = eligible.filter(s => s.rarity === order[r]);
      if (pool.length) return (r === i + 1 || order[r] === 'legendary') ? { targetRarity: order[r], pool } : { targetRarity: null, pool: [] };
    }
    return { targetRarity: null, pool: [] };
  },

  // Forme finale : aucune fusion simple possible (légendaires compris)
  isFinalForm(srcDef) { return !this.fusionTargets(srcDef).targetRarity; },

  // Résultats possibles (équiprobables) : ceux du même biome d'abord, sinon ceux des biomes ouverts
  fusionPool(srcDef) {
    const { targetRarity, pool: all } = this.fusionTargets(srcDef);
    if (!targetRarity) return { targetRarity: null, pool: [], final: true };
    const biome = srcDef.biome || 'lagoon', open = this.openBiomes();
    let pool = all.filter(s => (s.biome || 'lagoon') === biome);
    if (!pool.length) pool = all.filter(s => open.includes(s.biome || 'lagoon'));
    return { targetRarity, pool, final: false };
  },

  // --- Recyclage d'une forme finale : +X % du prix d'un œuf du biome (1 exemplaire non chromatique, jamais le dernier) ---
  recycleInfo(srcDef) {
    const R = CONFIG.RECYCLE, pct = R.REFUND_PCT[srcDef.rarity], eggCost = CONFIG.BIOME_EGG_COST[srcDef.biome || 'lagoon'];
    return { pct, eggCost, gain: Math.round(eggCost * pct / 100) };
  },
  recycleBonusPct() { return CONFIG.RECYCLE.BONUS_PCT + this.methodPerk('pct'); },
  recyclableCount(speciesId) {
    const all = this.fusionReserve().filter(s => s.speciesId === speciesId);
    return Math.max(0, Math.min(all.filter(s => !s.chromatic).length, all.length - CONFIG.RECYCLE.KEEP));
  },
  // Questions de pourcentage du recyclage : 5 variantes en « sac » (gain, pourcentage, prix de l'œuf, deux doublons, bonus)
  recycleQuestion(srcDef) {
    const { pct, eggCost, gain: R } = this.recycleInfo(srcDef), Bp = this.recycleBonusPct(), name = srcDef.name, EG = ExerciseGenerators;
    const kind = EG.nextVariant('recycle', ['gain', 'pct', 'egg', 'two', 'bonus']), bonusAmt = Math.round(R * Bp / 100);
    const V = {
      gain: { ans: R, wr: [eggCost - R, pct, R * 2, Math.round(R / 2), eggCost + R], fmt: v => `${v} ✦`, step: 10,
        q: `Un œuf de cette zone coûte ${eggCost} ✦. Recycler ${name} rend ${pct} % de ce prix. Combien d'Éclats ça rapporte ?`, ex: `${pct} % de ${eggCost} = ${eggCost} × ${pct} ÷ 100 = ${R} ✦.` },
      pct: { ans: pct, wr: [100 - pct, pct * 2, Math.round(pct / 2), pct + 10, pct - 10, pct + 5], fmt: v => `${v} %`, step: 5,
        q: `Un œuf de cette zone coûte ${eggCost} ✦. En recyclant ${name}, on te rend ${R} ✦. Quel pourcentage du prix de l'œuf cela représente-t-il ?`, ex: `${R} ÷ ${eggCost} × 100 = ${pct} %.` },
      egg: { ans: eggCost, wr: [R + pct, R * 2, Math.round(eggCost / 2), eggCost + R, R * 10], fmt: v => `${v} ✦`, step: 10,
        q: `Recycler ${name} rend ${pct} % du prix d'un œuf de la zone, soit ${R} ✦. Combien coûte un œuf ?`, ex: `${R} ÷ ${pct} × 100 = ${eggCost} ✦.` },
      two: { ans: 2 * R, wr: [R, R + pct, 2 * eggCost, R * 3], fmt: v => `${v} ✦`, step: 10,
        q: `Tu recycles 2 doublons de ${name} : chacun rend ${pct} % du prix d'un œuf (${eggCost} ✦). Combien d'Éclats au total, sans bonus ?`, ex: `Un doublon : ${pct} % de ${eggCost} = ${R} ✦. Deux : 2 × ${R} = ${2 * R} ✦.` },
      bonus: { ans: R + bonusAmt, wr: [R + Bp, R * 2, R + Math.round(bonusAmt / 2), bonusAmt], fmt: v => `${v} ✦`, step: 10,
        q: `Recycler ${name} rapporte ${R} ✦. Si ton calcul est juste, tu gagnes un bonus de +${Bp} %. Combien d'Éclats reçois-tu alors ?`, ex: `${Bp} % de ${R} = ${bonusAmt} ✦ ; ${R} + ${bonusAmt} = ${R + bonusAmt} ✦.` }
    }[kind];
    const ch = EG._numChoices(V.ans, V.wr, V.fmt, V.step);
    return EG._remember({ key: `recycle_${kind}_${srcDef.id}`, cat: 'pourcentage', difficulty: 'medium', prompt: `♻️ ${V.q}`, choices: ch.choices, answerIndex: ch.answerIndex, explain: V.ex, kind });
  },
  // bonus = vrai si le calcul du pourcentage était juste : +BONUS_PCT % d'Éclats
  recycleSpecimen(speciesId, bonus = false) {
    const def = SPECIES[speciesId];
    if (!def || !this.isFinalForm(def)) return { ok: false, msg: 'Cette espèce peut encore fusionner.' };
    if (this.recyclableCount(speciesId) < 1) return { ok: false, msg: 'Garde au moins un exemplaire (et jamais un Chromatique).' };
    const victim = this.fusionReserve().filter(s => s.speciesId === speciesId && !s.chromatic).sort((a, b) => this.starsOf(a) - this.starsOf(b))[0];   // le moins étoilé d'abord
    delete state.specimens[victim.uid];
    const base = this.recycleInfo(def).gain, gain = bonus ? Math.round(base * (100 + this.recycleBonusPct()) / 100) : base;
    state.shards += gain;
    AudioFX.play('correct');
    this.emit('stateChanged', { areas: ['fusion', 'enclosures', 'hud', 'nav'] });
    return { ok: true, gain, base, bonus, def };
  },

  // Chances affichables (entiers, somme exacte de 100)
  fusionOdds(pool) {
    const n = pool.length;
    if (!n) return [];
    const base = Math.floor(100 / n);
    return pool.map((def, i) => ({ def, pct: base + (i === 0 ? 100 - base * n : 0) }));
  },

  recipeOf(idA, idB) {
    return FUSION_RECIPES.find(r => (r.a === idA && r.b === idB) || (r.a === idB && r.b === idA)) || null;
  },

  // Recettes dont les deux parents sont découverts (les autres restent secrètes)
  getCrossFusions() {
    const reserve = this.fusionReserve();
    const have = id => reserve.filter(s => s.speciesId === id).length;
    const known = id => !!(state.manadex[id] && state.manadex[id].discovered);
    return FUSION_RECIPES.filter(r => known(r.a) && known(r.b)).map(r => {
      const na = have(r.a), nb = have(r.b);
      return { recipe: r, resultDef: SPECIES[r.result], haveA: na, haveB: nb, resultKnown: known(r.result),
        canRisky: na >= 1 && nb >= 1 && na + nb >= CONFIG.FUSION_CROSS_RISKY_COUNT,
        canSafe: na >= 1 && nb >= 1 && na + nb >= CONFIG.FUSION_CROSS_SAFE_COUNT };
    });
  },

  // mode 'safe' (100 %, 3 exemplaires dont 1 de chaque) ou 'risky' (65 %, 1 de chaque)
  executeCrossFusion(recipeId, mode) {
    const r = FUSION_RECIPES.find(x => x.id === recipeId);
    if (!r) return { ok: false, msg: 'Recette inconnue.' };
    const need = mode === 'safe' ? CONFIG.FUSION_CROSS_SAFE_COUNT : CONFIG.FUSION_CROSS_RISKY_COUNT;
    const reserve = this.fusionReserve();
    const byChroma = (a, b) => Number(a.chromatic) - Number(b.chromatic) || this.starsOf(a) - this.starsOf(b);   // non-chromatiques, puis les moins étoilés d'abord
    const poolA = reserve.filter(s => s.speciesId === r.a).sort(byChroma);
    const poolB = reserve.filter(s => s.speciesId === r.b).sort(byChroma);
    if (!poolA.length || !poolB.length || poolA.length + poolB.length < need) return { ok: false, msg: 'Spécimens insuffisants en réserve.' };

    const consumed = [poolA[0], poolB[0]];
    if (need > 2) consumed.push(poolA.length >= poolB.length ? poolA[1] : poolB[1]);
    const success = mode === 'safe' ? true : (Math.random() < CONFIG.FUSION_RISKY_CHANCE);

    if (!success) {
      const lost = consumed[Math.floor(Math.random() * 2)];
      const lostDef = SPECIES[lost.speciesId];
      delete state.specimens[lost.uid];
      AudioFX.play('wrong');
      this.emit('stateChanged', { areas: ['fusion', 'enclosures', 'hud', 'nav'] });
      return { ok: true, success: false, lostDef };
    }
    const hadChromatic = consumed.some(c => c.chromatic);
    for (const c of consumed) delete state.specimens[c.uid];
    const chromatic = hadChromatic || (Math.random() < ProbaEngine.getChromaticChance());
    const newDef = SPECIES[r.result];
    const isNewDiscovery = !state.manadex[newDef.id]?.discovered;
    const created = this.createSpecimen(newDef.id, chromatic);
    state.stats.fusionsWon++;
    AudioFX.play('hatch_' + newDef.rarity);
    if (chromatic) AudioFX.play('chromatic');
    this.emit('fx', { kind: 'burst', rarity: newDef.rarity, chromatic });
    this.emit('stateChanged', { areas: ['fusion', 'enclosures', 'manadex', 'hud', 'nav'] });
    return { ok: true, success: true, created, newDef, targetRarity: newDef.rarity, chromatic, isNewDiscovery };
  }
});
