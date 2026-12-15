/* ==========================================================================
   [5. ENGINE - EXPÉDITIONS]
   Une équipe de 3 créatures part explorer (Lagon / Forêt / Plaine) pour 5 min, 30 min ou 2 h (temps réel, même app fermée).
   Plus l'équipe est forte (somme des puissances d'Arène, objets compris), meilleur est le rang : Bronze / Argent / Or.
   Jamais d'échec. Au retour : Éclats, Mana, matériaux (pour la Forge) et, en Longue, une petite chance d'objet de niveau I ;
   fatigue (énergie) et XP (plafonnée par jour). Un petit calcul au retour donne un bonus. Réglages : CONFIG.EXPEDITION.
   Extension de GameEngine — ZÉRO accès au DOM.
   ========================================================================== */
Object.assign(GameEngine, {
  expeditionOpen() { return this.marketOpen() && (state.teacherMode || !!state.bosses.lagoon); },   // dès le 1er boss
  expeditionZoneOpen(z) { return !!CONFIG.EXPEDITION.REQ[z] && (z === 'lagoon' ? true : this.biomeOpen(z)); },
  expeditionRun() { return state.expedition ? state.expedition.run : null; },
  expeditionBusy(uid) { const r = this.expeditionRun(); return !!r && r.uids.includes(uid); },
  expeditionLeftMs() { const r = this.expeditionRun(); return r ? Math.max(0, r.end - Date.now()) : 0; },
  expeditionReady() { const r = this.expeditionRun(); return !!r && Date.now() >= r.end; },

  // Puissance totale d'une équipe (énergie et objets compris) et rang correspondant
  expeditionPower(uids) { return uids.reduce((a, u) => { const sp = state.specimens[u]; return a + (sp ? this.arenaFighter(sp.speciesId, sp.chromatic, 1, u).power : 0); }, 0); },
  expeditionTier(power, zone) { const R = CONFIG.EXPEDITION.REQ[zone]; return power >= R[2] ? 2 : power >= R[1] ? 1 : 0; },
  expeditionTypesBonus(uids) { return new Set(uids.map(u => state.specimens[u] && SPECIES[state.specimens[u].speciesId].type)).size === 3; },

  // Récompenses prévues (rang, durée, zone) ; l'objet est un tirage au retour
  expeditionRewards(zone, dur, tier, uids = []) {
    const E = CONFIG.EXPEDITION, D = E.DURS[dur], m = E.TIER_MULT[tier], sc = E.SCALE[zone], tb = this.expeditionTypesBonus(uids);
    return { shards: Math.round(D.shards * sc * m * (tb ? 1 + E.TYPE_BONUS : 1)), mana: D.mana, manaQty: Math.max(1, Math.round(D.manaQty * m)), mats: Math.round(D.mats * m), matId: EXPEDITION_DATA.ZONES[zone].mat, itemChance: D.item[tier], typesBonus: tb };
  },

  expeditionPreview(uids, zone, dur) {
    const power = this.expeditionPower(uids), tier = this.expeditionTier(power, zone), R = CONFIG.EXPEDITION.REQ[zone];
    return { power, tier, req: R, pctGold: Math.round(power / R[2] * 100), rewards: this.expeditionRewards(zone, dur, tier, uids) };
  },

  expeditionStart(uids, zone, dur) {
    const E = CONFIG.EXPEDITION;
    if (!this.expeditionOpen()) return { ok: false, msg: 'Apaise d’abord le Léviathan du Lagon.' };
    if (this.expeditionRun()) return { ok: false, msg: 'Une expédition est déjà en cours.' };
    if (!this.expeditionZoneOpen(zone) || !E.DURS[dur]) return { ok: false, msg: 'Destination indisponible.' };
    if (!Array.isArray(uids) || uids.length !== 3 || new Set(uids).size !== 3 || uids.some(u => !state.specimens[u])) return { ok: false, msg: 'Choisis 3 créatures différentes.' };
    const tired = uids.find(u => this.specimenEnergy(state.specimens[u]) < E.DURS[dur].need);
    if (tired) return { ok: false, msg: `${SPECIES[state.specimens[tired].speciesId].name} est trop fatiguée (il faut ${E.DURS[dur].need} % d’énergie pour cette durée). Cuisine de Tiki !` };
    const power = this.expeditionPower(uids), tier = this.expeditionTier(power, zone), now = Date.now();
    state.expedition.run = { uids: uids.slice(), zone, dur, start: now, end: now + E.DURS[dur].min * 60000, power, tier };
    this.emit('stateChanged', { areas: ['market', 'arena', 'nav', 'map'] });
    return { ok: true, run: state.expedition.run };
  },

  // Test / mode enseignant : fait revenir l'équipe tout de suite
  expeditionSkip() {
    const r = this.expeditionRun();
    if (!r || !(state.teacherMode || Storage.slot() === 'test')) return { ok: false };
    r.end = Date.now();
    this.emit('stateChanged', { areas: ['market', 'nav'] });
    return { ok: true };
  },

  // Retour : bonus = true si le petit calcul est juste. Applique récompenses, fatigue et XP (plafonnée par jour).
  expeditionClaim(bonus = false) {
    const E = CONFIG.EXPEDITION, r = this.expeditionRun(), x = state.expedition;
    if (!r) return { ok: false, msg: 'Aucune expédition.' };
    if (!this.expeditionReady()) return { ok: false, msg: 'L’équipe n’est pas encore rentrée.' };
    const rw = this.expeditionRewards(r.zone, r.dur, r.tier, r.uids), D = E.DURS[r.dur];
    const shards = rw.shards + (bonus ? Math.round(rw.shards * E.BONUS.shardsPct / 100) : 0), mats = rw.mats + (bonus ? E.BONUS.mats : 0);
    state.shards += shards; state.totalShardsEarned += shards;
    state.mana[rw.mana] += rw.manaQty;
    x.mats[rw.matId] = Math.min(99999, (x.mats[rw.matId] || 0) + mats);
    let item = null;
    if (rw.itemChance > 0 && this.itemsOpen() && Math.random() < rw.itemChance) {
      const kind = Utils.randomOf(CONFIG.ITEMS.ORDER); item = this.itemKey(kind, 1); state.market.inv[item] = this.itemOwned(item) + 1;
    }
    const today = this.bankDayNum(); if (x.xpDay.day !== today) { x.xpDay.day = today; x.xpDay.xp = 0; }
    const levels = [];
    r.uids.forEach(u => {
      const sp = state.specimens[u]; if (!sp) return;
      this.setSpecimenEnergy(sp, this.specimenEnergy(sp) - D.energy);
      const room = Math.max(0, E.XP_DAY_CAP - x.xpDay.xp), gain = Math.min(D.xp, room);   // plafond du jour (partagé par l'équipe)
      const lv = this.addXp(sp, gain);
      levels.push({ uid: u, name: SPECIES[sp.speciesId].name, gained: lv.gained, from: lv.from, to: lv.to });
    });
    x.xpDay.xp = Math.min(E.XP_DAY_CAP, x.xpDay.xp + D.xp);
    const rep = { ok: true, zone: r.zone, dur: r.dur, tier: r.tier, shards, mana: rw.mana, manaQty: rw.manaQty, matId: rw.matId, mats, item, levels, bonus, energy: D.energy };
    x.run = null; x.done++;
    AudioFX.play('correct');
    this.emit('stateChanged', { areas: ['hud', 'market', 'arena', 'enclosures', 'nav', 'map'] });
    return rep;
  },

  // Petit calcul du retour (bonus) : proportionnalité, vitesse ou pourcentage — jamais la même variante deux fois de suite
  expeditionQuestion(run) {
    const r = run || this.expeditionRun(), EG = ExerciseGenerators, R = CONFIG.EXPEDITION.REQ[r.zone][2], P = Math.max(1, r.power);
    const h = [2, 3, 4, 5][Math.floor(Math.random() * 4)], rate = [4, 6, 8, 12][Math.floor(Math.random() * 4)], v = [6, 8, 9, 12][Math.floor(Math.random() * 4)];
    const over = P > R * 1.05, pct = over ? Math.round(P / R * 100) : Math.min(100, Math.round(P / R * 100)), kind = EG.nextVariant('expedition:' + r.zone, ['rate', 'speed', 'pct']);
    const V = {
      rate: { ans: rate * h, wr: [rate + h, rate * h + rate, rate * (h - 1), rate * h * 2], cat: 'propor', unit: ' matériaux', q: `Ton équipe rapporte ${rate} matériaux par heure d’exploration. Combien en rapporte-t-elle en ${h} h ?`, ex: `Proportionnalité : ${h} fois plus de temps, ${h} fois plus de matériaux : ${rate} × ${h} = ${rate * h}.` },
      speed: { ans: v * h, wr: [v + h, v * h + v, v * (h - 1), v * h * 2], cat: 'propor', unit: ' km', q: `Ton équipe marche à ${v} km/h pendant ${h} h. Quelle distance parcourt-elle ?`, ex: `Distance = vitesse × temps = ${v} × ${h} = ${v * h} km.` },
      pct: over ? { ans: pct - 100, wr: [pct, 100, Math.round((pct - 100) / 2), pct - 100 + 10], cat: 'pourcentage', unit: ' %', q: `Pour décrocher l’Or, il fallait une puissance de ${R}. Ton équipe avait ${P}. De combien de pour cent dépasse-t-elle le seuil Or ?`, ex: `${P} ÷ ${R} × 100 ≈ ${pct} % du seuil, donc ${pct} − 100 = ${pct - 100} % de plus (arrondi à l’unité).` }
        : { ans: pct, wr: [100 - pct, Math.round(pct / 2), Math.min(99, pct + 10), Math.max(5, pct - 10)], cat: 'pourcentage', unit: ' %', q: `Pour décrocher l’Or, il fallait une puissance de ${R}. Ton équipe avait ${P}. Environ quel pourcentage du seuil Or a-t-elle atteint ?`, ex: `${P} ÷ ${R} × 100 ≈ ${pct} % (arrondi à l’unité).` }
    }[kind];
    const ch = EG._numChoices(V.ans, V.wr, x => `${x}${V.unit}`, kind === 'pct' ? 5 : 2);
    return EG._remember({ key: `exped_${kind}_${r.zone}_${r.dur}_${V.ans}_${h}`, cat: V.cat, difficulty: 'medium', prompt: `🧭 ${V.q}`, choices: ch.choices, answerIndex: ch.answerIndex, explain: V.ex, kind });
  }
});
