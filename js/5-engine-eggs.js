/* ==========================================================================
   [5. ENGINE - ŒUFS]
   Incubation, Stop ou Encore (Surcharge), accélération et éclosion des œufs.
   Extension de GameEngine (défini dans 5-engine.js) — ZÉRO accès au DOM.
   ========================================================================== */
Object.assign(GameEngine, {
  // --- Incubation & Stop ou Encore ---
  adjustManaSelection(manaType, delta) {
    const cur = state.manaSelection[manaType] || 0;
    const total = state.manaSelection.raw + state.manaSelection.pure + state.manaSelection.prismatic;
    const next = cur + delta;
    if (next < 0) return;
    if (delta > 0 && (next > state.mana[manaType] || total >= CONFIG.MAX_MANA_PER_EGG)) return;
    state.manaSelection[manaType] = next;
    AudioFX.play('click');
    this.emit('stateChanged', { areas: ['incubator'] });
  },

  unlockIncubator(incId) {
    const inc = state.incubators[incId];
    const cost = CONFIG.INCUBATOR_COSTS[incId];
    const free = !!state.teacherMode; // mode test : incubateurs ouverts sans condition ni coût
    if (!inc || inc.unlocked || (!free && (state.shards < cost || !this.getUnlockRequirement('incubator', incId).met))) return false;
    if (!free) state.shards -= cost;
    inc.unlocked = true;
    AudioFX.play('correct');
    this.emit('toast', { text: `🥚 Incubateur #${incId + 1} activé !`, tone: 'gold' });
    this.emit('stateChanged', { areas: ['incubator', 'hud'] });
    return true;
  },

  // Durée d'incubation (s) : base + doses de Mana + supplément selon les chances de l'œuf (plus de chances d'Épique/Légendaire = plus long)
  incubationSec(totalDoses, odds) {
    const R = CONFIG.INCUBATION_RARITY_SEC;
    const extra = (odds.rare * R.rare + odds.epic * R.epic + odds.legendary * R.legendary) / 100;
    return Math.round(CONFIG.INCUBATION_BASE_SEC + totalDoses * CONFIG.INCUBATION_PER_MANA_SEC + extra);
  },

  startIncubation() {
    const lab = TestLab.unlimited();   // Atelier de test « Carnet d'éclosions » : ressources illimitées, éclosion instantanée
    if (lab) TestLab.refill();
    const freeInc = state.incubators.find(i => i.unlocked && !i.egg);
    if (!freeInc) return { ok: false, msg: 'Aucun incubateur libre.' };

    const sel = state.manaSelection;
    const totalDoses = sel.raw + sel.pure + sel.prismatic;
    if (totalDoses <= 0) return { ok: false, msg: 'Injecte au moins 1 dose de Mana.' };
    if (sel.raw > state.mana.raw || sel.pure > state.mana.pure || sel.prismatic > state.mana.prismatic) {
      return { ok: false, msg: 'Stock de Mana insuffisant.' };
    }

    const cost = this.getEggCost();
    if (state.shards < cost) {
      return { ok: false, msg: `Il faut ${Utils.formatNum(cost)} ✦ pour lancer un œuf : récolte ton réservoir ou fais un exercice.` };
    }
    state.shards -= cost;

    // Consommer le Mana
    state.mana.raw -= sel.raw;
    state.mana.pure -= sel.pure;
    state.mana.prismatic -= sel.prismatic;

    const odds = ProbaEngine.computeOdds(sel);
    const duration = this.incubationSec(totalDoses, odds);
    freeInc.egg = {
      durationSec: duration,
      remainingSec: lab ? 0 : duration,
      biome: this.getBiome(), // la zone d'origine de l'œuf décide des espèces possibles
      odds,
      overchargeTried: false,
      overchargeWon: false
    };

    // Réajuster la sélection pour ne pas dépasser le stock restant
    state.manaSelection.raw = Math.min(state.manaSelection.raw, state.mana.raw);
    state.manaSelection.pure = Math.min(state.manaSelection.pure, state.mana.pure);
    state.manaSelection.prismatic = Math.min(state.manaSelection.prismatic, state.mana.prismatic);

    AudioFX.play('incubate');
    this.emit('stateChanged', { areas: ['incubator', 'hud', 'nav'] });
    return { ok: true, incubatorId: freeInc.id };
  },

  // Accélération : retire une part du temps restant selon la difficulté réussie (Facile 1/3, Moyen 1/2, Difficile = terminé)
  accelerateEgg(incId, difficulty = 'hard') {
    const inc = state.incubators[incId];
    if (!inc || !inc.egg || inc.egg.remainingSec <= 0) return null;
    const part = CONFIG.ACCEL_PART[difficulty] || CONFIG.ACCEL_PART.hard, before = inc.egg.remainingSec;
    inc.egg.remainingSec = part >= 1 ? 0 : Math.max(0, before - Math.ceil(before * part));
    const cut = Math.round(before - inc.egg.remainingSec);
    this.emit('toast', { text: inc.egg.remainingSec <= 0 ? '⚡ Incubation terminée instantanément !' : `⚡ −${cut} s : il reste ${Math.ceil(inc.egg.remainingSec)} s.`, tone: 'gold' });
    this.emit('stateChanged', { areas: ['incubator', 'nav'] });
    return { cut, left: inc.egg.remainingSec };
  },

  // MODE TEST (enseignant) : termine tout de suite l'incubation d'un œuf (incId) ou de tous (sans argument), sans question. Renvoie le nombre d'œufs terminés.
  instantHatch(incId = null) {
    if (!state.teacherMode) return 0;
    let n = 0;
    state.incubators.forEach(inc => { if ((incId === null || inc.id === incId) && inc.unlocked && inc.egg && inc.egg.remainingSec > 0) { inc.egg.remainingSec = 0; n++; } });
    if (n) { this.emit('toast', { text: `⚡ Mode test : ${n} œuf${n > 1 ? 's' : ''} prêt${n > 1 ? 's' : ''} !`, tone: 'gold' }); this.emit('stateChanged', { areas: ['incubator', 'nav'] }); }
    return n;
  },

  applyOverchargeResult(incId, won) {
    const inc = state.incubators[incId];
    if (!inc || !inc.egg) return null;
    inc.egg.overchargeTried = true;
    if (won) {
      inc.egg.overchargeWon = true;
      inc.egg.odds = ProbaEngine.computeOverchargedOdds(inc.egg.odds);
    } else {
      inc.egg.overchargeWon = false;
      inc.egg.odds = { ...CONFIG.BASE_ODDS, pityTriggered: false, overcharged: false };
    }
    this.emit('stateChanged', { areas: ['incubator'] });
    return inc.egg.odds;
  },

  hatchEgg(incId) {
    const inc = state.incubators[incId];
    if (!inc || !inc.egg || inc.egg.remainingSec > 0) return null;
    const odds = inc.egg.odds;
    let rarity = Utils.rollWeighted({
      common: odds.common,
      rare: odds.rare,
      epic: odds.epic,
      legendary: odds.legendary
    });

    const chromatic = Math.random() < ProbaEngine.getChromaticChance();
    const speciesDef = ProbaEngine.rollSpeciesByRarity(rarity, inc.egg.biome || 'lagoon', state.market.targetEgg);
    state.market.targetEgg = null; // l'Œuf ciblé est consommé par cette éclosion
    rarity = speciesDef.rarity;    // (peut différer du tirage si le type n'existe pas dans cette rareté)
    const isNewDiscovery = !state.manadex[speciesDef.id]?.discovered;

    // Mise à jour de la Jauge de Chance Garantie (Pity)
    if (odds.pityTriggered || rarity === 'epic' || rarity === 'legendary') {
      state.pity = 0;
    } else if (rarity === 'common') {
      state.pity = Math.min(CONFIG.PITY_THRESHOLD, state.pity + CONFIG.PITY_STEP);
    }

    const stars = this.rollHatchStars(), specimen = this.createSpecimen(speciesDef.id, chromatic, stars);
    state.stats.eggsHatched++;
    this.recordHatch(odds, rarity);
    this.companionQuestHatch(odds);
    if (state.stats.eggsHatched === 1) state.reservoir += CONFIG.FIRST_HATCH_RESERVOIR;
    inc.egg = null;
    if (TestLab.unlimited()) TestLab.refill();

    // Placer automatiquement s'il y a une place libre dans un enclos débloqué
    let autoPlacedEnc = null;
    for (const enc of state.enclosures) {
      if (enc.unlocked && enc.slots.includes(null)) {
        this.assignSpecimenToEnclosure(specimen.uid, enc.id);
        autoPlacedEnc = enc.name;
        break;
      }
    }

    this.checkUnlocks();
    AudioFX.play('hatch_' + rarity);
    if (chromatic) AudioFX.play('chromatic');
    this.emit('fx', { kind: 'burst', rarity, chromatic });
    this.emit('stateChanged', { areas: ['incubator', 'enclosures', 'fusion', 'manadex', 'hud', 'nav'] });

    return { specimen, speciesDef, rarity, chromatic, stars, isNewDiscovery, autoPlacedEnc, chance: odds[rarity], pityTriggered: !!odds.pityTriggered };
  }
});
