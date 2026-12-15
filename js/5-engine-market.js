/* ==========================================================================
   [5. ENGINE - MARCHÉ]
   Articles à acheter en Éclats : Réservoir XL (niveaux), Œuf ciblé, Potions de soin.
   Un article est en soldes chaque jour : la remise se calcule à la caisse (pourcentages).
   Extension de GameEngine — ZÉRO accès au DOM.
   ========================================================================== */
Object.assign(GameEngine, {
  marketOpen() { return state.teacherMode || !!state.unlocked.market; },

  marketDayKey() { const d = new Date(); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; },

  // Prix normal d'un article (null s'il n'est plus disponible : réservoir au niveau maximal)
  marketPrice(id) {
    const P = CONFIG.MARKET.PRICES;
    if (id === 'reservoir') return state.market.reservoir < P.reservoir.length ? P.reservoir[state.market.reservoir] : null;
    return P[id];
  },

  _mkFmt(n) { return (Math.round(n * 10) / 10).toString().replace('.', ','); },

  marketSalePrice(price, pct) { return Math.round(price * (100 - pct) / 100); },

  // Soldes du jour : même article et même remise toute la journée (null si l'article est indisponible)
  marketSale(day = this.marketDayKey()) {
    let h = 0;
    for (const ch of day) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
    const id = MARKET_DATA.ORDER[h % MARKET_DATA.ORDER.length];
    if (this.marketPrice(id) === null) return null;
    return { id, pct: CONFIG.MARKET.SALE_PCTS[(h >>> 3) % CONFIG.MARKET.SALE_PCTS.length], day };
  },

  // Nouvelle journée de soldes non encore vue ? (pastille du bouton Marché)
  marketSaleIsNew() { return this.marketOpen() && !!this.marketSale() && state.market.saleSeen !== this.marketDayKey(); },

  // Question de la caisse : prix après remise, avec les erreurs classiques en leurres
  // Question de caisse : 6 variantes en « sac » (payer, remise, plusieurs achats, Éclats restants, prix d'origine, meilleure offre) :
  // toutes passent avant qu'une revienne, jamais la même deux fois de suite, même quand les soldes du jour restent identiques.
  marketQuestion(id, pct) {
    const price = this.marketPrice(id), cut = price * pct / 100, right = price - cut, name = MARKET_DATA.ITEMS[id].name, EG = ExerciseGenerators;
    const purse = Math.max(state.shards, price), n = 2 + Math.floor(Math.random() * 2);
    const alt = cut + 10 * (Math.random() < 0.5 ? -1 : 1), altOk = alt > 0 && alt < price, best = Math.max(cut, altOk ? alt : cut);
    const kind = EG.nextVariant('market:' + id, ['pay', 'save', 'multi', 'left', 'reverse'].concat(altOk ? ['compare'] : []));
    const V = {
      pay: { ans: right, wr: [price - pct, price + cut, cut], q: `Soldes −${pct} % ! ${name} coûte normalement ${price} ✦. Combien payes-tu avec la remise ?`,
        ex: `${pct} % de ${price} = ${price} × ${pct} ÷ 100 = ${cut} ✦ de remise, donc ${price} − ${cut} = ${right} ✦.` },
      save: { ans: cut, wr: [right, pct, cut * 2, Math.round(cut / 2)], q: `Soldes −${pct} % ! ${name} coûte normalement ${price} ✦. Combien d'Éclats la remise te fait-elle économiser ?`,
        ex: `${pct} % de ${price} = ${price} × ${pct} ÷ 100 = ${cut} ✦ économisés.` },
      multi: { ans: n * right, wr: [right, n * price, price + right, n * cut], q: `Soldes −${pct} % ! ${name} coûte normalement ${price} ✦. Combien paierais-tu pour en acheter ${n} avec la remise ?`,
        ex: `Un seul : ${price} − ${pct} % = ${right} ✦. Pour ${n} : ${n} × ${right} = ${n * right} ✦.` },
      left: { ans: purse - right, wr: [purse - price, purse - cut, purse + cut, right], q: `Tu as ${purse} ✦. Soldes −${pct} % sur ${name} (normalement ${price} ✦). Combien te reste-t-il après l'achat ?`,
        ex: `Remise : ${pct} % de ${price} = ${cut} ✦, donc tu paies ${right} ✦. Il te reste ${purse} − ${right} = ${purse - right} ✦.` },
      reverse: { ans: price, wr: [right + pct, right + cut * 2, Math.round(right * 100 / (100 + pct)), right * 2], q: `${name} est en soldes −${pct} % : tu le paierais ${right} ✦. Quel est son prix normal ?`,
        ex: `Tu paies ${100 - pct} % du prix normal : ${right} ÷ ${100 - pct} × 100 = ${price} ✦.` },
      compare: { ans: price - best, wr: [right, price - alt, price - Math.min(cut, alt), price - best + 10], q: `Deux offres sur ${name} (${price} ✦) : A) −${pct} % ; B) −${alt} ✦ de remise fixe. Combien payes-tu avec la meilleure offre ?`,
        ex: `A : ${pct} % de ${price} = ${cut} ✦ de remise. B : ${alt} ✦ de remise. La meilleure remise est ${best} ✦ : ${price} − ${best} = ${price - best} ✦.` }
    }[kind];
    const ch = EG._numChoices(V.ans, V.wr, v => `${v} ✦`, 10);
    return EG._remember({ key: `market_${kind}_${id}_${pct}_${price}_${purse}`, cat: 'pourcentage', difficulty: 'medium', prompt: `🏷️ ${V.q}`, choices: ch.choices, answerIndex: ch.answerIndex, explain: V.ex, kind });
  },

  // ---- Comparateur d'offres du jour (potions) : trois offres de formes différentes, à comparer au prix PAR potion ----
  // Déterministe par journée de jeu ; prix et prix unitaires toujours entiers ; trois prix unitaires distincts (une seule bonne réponse).
  marketOffers(day = this.bankDayNum()) {
    const O = CONFIG.MARKET.OFFERS, base = CONFIG.MARKET.PRICES.potion, rnd = this._dayRng(day, 77), pick = a => a[rnd(a.length)];
    for (let t = 0; t < 60; t++) {
      const pct = pick(O.PCTS), np = pick(O.PCT_N), fr = pick(O.FREE), ln = pick(O.LOT_N), lu = pick(O.LOT_UNIT);
      const list = [
        { form: 'pct', n: np, total: np * base * (100 - pct) / 100, label: `${np} potions à −${pct} %`, how: `${np} × ${base} = ${np * base} ✦, puis −${pct} % → ${np * base * (100 - pct) / 100} ✦` },
        { form: 'free', n: fr[0], total: fr[1] * base, label: `${fr[0]} potions pour le prix de ${fr[1]}`, how: `On paie ${fr[1]} potions : ${fr[1]} × ${base} = ${fr[1] * base} ✦` },
        { form: 'lot', n: ln, total: ln * lu, label: `Lot de ${ln} potions à ${ln * lu} ✦`, how: `Prix du lot : ${ln * lu} ✦` }
      ];
      if (!list.every(o => Number.isInteger(o.total) && Number.isInteger(o.total / o.n))) continue;
      list.forEach(o => { o.unit = o.total / o.n; });
      if (new Set(list.map(o => o.unit)).size < 3) continue;
      for (let i = list.length - 1; i > 0; i--) { const j = rnd(i + 1); [list[i], list[j]] = [list[j], list[i]]; }
      list.forEach((o, i) => { o.id = 'ABC'[i]; o.normal = o.n * base; o.calc = `${o.how} ; ${o.total} ÷ ${o.n} = ${o.unit} ✦ la potion`; });
      const best = list.reduce((m, o) => (o.unit < m.unit ? o : m));
      return { day, base, offers: list, best: best.id };
    }
    return null;
  },

  // État du jour du comparateur (une seule réponse et un seul achat par journée de jeu)
  marketOfferState() {
    const o = state.market.offer, day = this.bankDayNum();
    if (o.day !== day) { o.day = day; o.pick = ''; o.bought = false; }
    return o;
  },

  // Le joueur désigne l'offre la plus avantageuse : bonne réponse = la plus petite dépense par potion. Compte en proportionnalité.
  marketOfferPick(id) {
    const m = this.marketOffers(), o = this.marketOfferState();
    if (!m || o.pick || !m.offers.some(x => x.id === id)) return null;
    o.pick = id;
    const ok = id === m.best;
    this._dayAnswer(ok, 'propor');
    this.emit('stateChanged', { areas: ['market'] });
    return { ok, chosen: m.offers.find(x => x.id === id), best: m.offers.find(x => x.id === m.best) };
  },

  // Achat de l'offre choisie, au prix annoncé (la gagnante revient moins cher par potion : c'est l'enjeu du choix)
  marketOfferBuy() {
    const m = this.marketOffers(), o = this.marketOfferState();
    if (!m || !o.pick) return { ok: false, msg: 'Choisis d’abord une offre.' };
    if (o.bought) return { ok: false, msg: 'Tu as déjà acheté une offre aujourd’hui.' };
    if (!this.marketOpen()) return { ok: false, msg: 'Le Marché est fermé.' };
    const of = m.offers.find(x => x.id === o.pick), M = CONFIG.MARKET;
    if (state.market.potions + of.n > M.POTION_MAX) return { ok: false, msg: `Stock de potions plein (${M.POTION_MAX} max) : il te faut de la place pour ${of.n} potions.` };
    if (state.shards < of.total) return { ok: false, msg: `Il te faut ${Utils.formatNum(of.total)} ✦.` };
    state.shards -= of.total; state.market.potions += of.n; o.bought = true;
    this.emit('stateChanged', { areas: ['hud', 'market', 'nav'] });
    return { ok: true, offer: of, paid: of.total };
  },

  // ---- Coffres du jour : même prix, trois coffres « p % de gagner G ✦ (+ Mana), sinon c ✦ » ; on compare le GAIN MOYEN à la mise ----
  _chestRng() { return Math.random(); },   // remplaçable par les tests

  marketScale() { return this.biomeOpen('plain') ? 15 : this.biomeOpen('forest') ? 5 : 1; },

  marketChests(day = this.bankDayNum(), scale = this.marketScale()) {
    const Q = CONFIG.MARKET.CHESTS, rnd = this._dayRng(day, 91), pick = a => a[rnd(a.length)];
    for (let t = 0; t < 200; t++) {
      const price = pick(Q.PRICE) * scale, list = [];
      for (let i = 0; i < 3; i++) {
        const p = pick(Q.PCT), g = pick(Q.PRIZE) * scale, c = pick(Q.CONSOL) * scale, a = g * p / 100, b = c * (100 - p) / 100;
        list.push({ id: 'ABC'[i], p, g, c, ev: a + b, calc: `${p} % de ${g} = ${a} ✦ ; ${100 - p} % de ${c} = ${b} ✦ ; gain moyen : ${a} + ${b} = ${a + b} ✦` });
      }
      const evs = list.map(x => x.ev);
      if (new Set(evs).size < 3 || !(Math.max(...evs) > price && Math.min(...evs) < price)) continue;   // une bonne affaire, un mauvais coffre, une seule meilleure réponse
      return { day, price, scale, chests: list, best: list.reduce((m, x) => (x.ev > m.ev ? x : m)).id };
    }
    return null;
  },

  marketChestState() {
    const o = state.market.chest, day = this.bankDayNum();
    if (o.day !== day) { o.day = day; o.pick = ''; o.opened = false; o.win = false; o.gain = 0; }
    return o;
  },

  // Le joueur désigne le coffre au meilleur gain moyen (une seule réponse par jour, comptée en probabilités)
  marketChestPick(id) {
    const m = this.marketChests(), o = this.marketChestState();
    if (!m || o.pick || !m.chests.some(x => x.id === id)) return null;
    o.pick = id;
    const ok = id === m.best;
    this._dayAnswer(ok, 'proba');
    this.emit('stateChanged', { areas: ['market'] });
    return { ok, chosen: m.chests.find(x => x.id === id), best: m.chests.find(x => x.id === m.best) };
  },

  // Ouverture du coffre choisi : on paie la mise, puis le hasard décide (jackpot + Mana brut, sinon lot de consolation)
  marketChestOpen() {
    const m = this.marketChests(), o = this.marketChestState();
    if (!this.marketOpen()) return { ok: false, msg: 'Le Marché est fermé.' };
    if (!m || !o.pick) return { ok: false, msg: 'Choisis d’abord un coffre.' };
    if (o.opened) return { ok: false, msg: 'Tu as déjà ouvert un coffre aujourd’hui.' };
    if (state.shards < m.price) return { ok: false, msg: `Il te faut ${Utils.formatNum(m.price)} ✦.` };
    const ch = m.chests.find(x => x.id === o.pick), win = this._chestRng() * 100 < ch.p, gain = win ? ch.g : ch.c;
    state.shards -= m.price; state.shards += gain; o.opened = true; o.win = win; o.gain = gain;
    if (win) state.mana.raw += CONFIG.MARKET.CHESTS.BONUS_MANA;
    this.emit('stateChanged', { areas: ['hud', 'market', 'nav'] });
    return { ok: true, win, gain, price: m.price, chest: ch };
  },

  // Achat. opts : { pct } remise appliquée, { type } pour l'Œuf ciblé
  marketBuy(id, opts = {}) {
    const M = CONFIG.MARKET, base = this.marketPrice(id), mk = state.market;
    if (!this.marketOpen() || base === null || base === undefined) return { ok: false, msg: 'Article indisponible.' };
    const price = this.marketSalePrice(base, opts.pct || 0);
    if (state.shards < price) return { ok: false, msg: `Il te faut ${Utils.formatNum(price)} ✦.` };
    if (id === 'egg') {
      if (mk.targetEgg) return { ok: false, msg: 'Tu as déjà un œuf ciblé en attente.' };
      if (!MARKET_DATA.TYPES.includes(opts.type)) return { ok: false, msg: 'Choisis un type.' };
    }
    const gain = id === 'potion' ? 1 : id === 'potion3' ? M.LOT_SIZE : 0;
    if (gain && mk.potions + gain > M.POTION_MAX) return { ok: false, msg: `Stock de potions plein (${M.POTION_MAX} max).` };
    state.shards -= price;
    if (id === 'reservoir') mk.reservoir++;
    else if (id === 'egg') mk.targetEgg = opts.type;
    else mk.potions += gain;
    this.emit('stateChanged', { areas: ['hud', 'market', 'nav', 'enclosures'] });
    return { ok: true, paid: price, base };
  }
});

// ---- Objets équipables (Amulette / Carapace / Griffe) : inventaire = achetés − portés ; un objet dont la créature a disparu revient seul à l'inventaire ----
Object.assign(GameEngine, {
  itemKey(kind, lvl) { return `${kind}:${lvl}`; },
  itemParse(key) { const [kind, lv] = String(key || '').split(':'), K = CONFIG.ITEMS.KINDS[kind], lvl = Number(lv); if (!K || !(lvl >= 1 && lvl <= 4)) return null; const pct = K.pct[lvl - 1]; return { kind, lvl, stat: K.stat, pct, eff: Math.round(pct * (1 + this.itemMaster()) * 10) / 10, key }; },
  // Bonus de maître : Gardien Alpha apaisé → bonus des objets × 1,2
  itemMaster() { return state.guardianDefeated ? CONFIG.ITEMS.MASTER : 0; },
  // Déblocage par les boss : niveau 1 (Léviathan), 2 (Banian), 3 (Migrateur)
  itemLevelOpen(lvl) { return lvl === 4 ? this.forgeOpen() && this.itemLevelOpen(3) : state.teacherMode || !!state.bosses[CONFIG.ITEMS.UNLOCK_BOSS[lvl - 1]]; },
  itemsOpen() { return this.marketOpen() && this.itemLevelOpen(1); },
  itemPrice(kind, lvl) { return CONFIG.ITEMS.KINDS[kind].price[lvl - 1] * this.marketScale(); },

  // Objets portés par des créatures qui existent encore (les autres sont libérés)
  itemEquipMap() {
    const eq = state.market.equip;
    for (const u of Object.keys(eq)) if (!state.specimens[u]) delete eq[u];
    return eq;
  },
  itemOwned(key) { return state.market.inv[key] || 0; },
  itemFree(key) { const used = Object.values(this.itemEquipMap()).filter(k => k === key).length; return Math.max(0, this.itemOwned(key) - used); },
  itemOf(uid) { return uid ? this.itemParse(state.market.equip[uid]) : null; },
  // Multiplicateur de la stat ('prod' | 'hp' | 'dmg') pour la créature uid (1 sans objet)
  itemMult(uid, stat) { const it = this.itemOf(uid); return it && it.stat === stat ? 1 + it.eff / 100 : 1; },

  itemBuy(kind, lvl) {
    if (!this.marketOpen()) return { ok: false, msg: 'Le Marché est fermé.' };
    if (!CONFIG.ITEMS.KINDS[kind] || ![1, 2, 3].includes(lvl)) return { ok: false, msg: 'Objet inconnu.' };
    if (!this.itemLevelOpen(lvl)) return { ok: false, msg: 'Pas encore débloqué : apaise le boss correspondant.' };
    const price = this.itemPrice(kind, lvl), key = this.itemKey(kind, lvl);
    if (state.shards < price) return { ok: false, msg: `Il te faut ${Utils.formatNum(price)} ✦.` };
    if (this.itemOwned(key) >= 99) return { ok: false, msg: 'Stock plein pour cet objet.' };
    state.shards -= price; state.market.inv[key] = this.itemOwned(key) + 1;
    this.emit('stateChanged', { areas: ['hud', 'market', 'nav'] });
    return { ok: true, paid: price, key };
  },

  // Équipe un objet libre ; l'ancien objet de la créature retourne à l'inventaire (1 seul objet par créature)
  itemEquip(uid, key) {
    if (!state.specimens[uid]) return { ok: false, msg: 'Créature introuvable.' };
    if (!this.itemParse(key)) return { ok: false, msg: 'Objet inconnu.' };
    const cur = state.market.equip[uid];
    if (cur === key) return { ok: true, same: true };
    if (this.itemFree(key) < 1) return { ok: false, msg: 'Tu n’as plus cet objet en inventaire.' };
    state.market.equip[uid] = key;
    this.emit('stateChanged', { areas: ['enclosures', 'arena', 'market', 'hud'] });
    return { ok: true, item: this.itemParse(key), swapped: cur || null };
  },
  itemUnequip(uid) {
    if (!state.market.equip[uid]) return { ok: false, msg: 'Aucun objet porté.' };
    delete state.market.equip[uid];
    this.emit('stateChanged', { areas: ['enclosures', 'arena', 'market', 'hud'] });
    return { ok: true };
  },
  // Équipement auto : donne les objets libres aux créatures SANS objet — Amulettes aux créatures d'enclos les plus productives,
  // Griffes puis Carapaces aux plus puissantes (Arène). Ne touche jamais à un objet déjà porté.
  itemAutoEquip() {
    const free = [];
    CONFIG.ITEMS.ORDER.forEach(kind => [4, 3, 2, 1].forEach(l => { const key = this.itemKey(kind, l); for (let i = this.itemFree(key); i > 0; i--) free.push(this.itemParse(key)); }));
    if (!free.length) return { ok: false, msg: 'Aucun objet libre à équiper.' };
    const bare = () => this.arenaRoster().filter(r => !state.market.equip[r.uid]);
    let n = 0;
    const put = (it, r) => { if (r && this.itemEquip(r.uid, it.key).ok) n++; };
    free.filter(i => i.kind === 'amulet').forEach(it => {
      const r = bare().filter(x => state.specimens[x.uid].enclosureId !== null).sort((a, b) => Utils.specimenRate(SPECIES[b.speciesId], b.chromatic, b.stars) - Utils.specimenRate(SPECIES[a.speciesId], a.chromatic, a.stars))[0];
      put(it, r);
    });
    ['claw', 'shell'].forEach(kind => free.filter(i => i.kind === kind).forEach(it => put(it, bare()[0])));
    return n ? { ok: true, n } : { ok: false, msg: 'Toutes tes créatures portent déjà un objet.' };
  },
  itemInventoryCount() { return Object.keys(state.market.inv).reduce((n, k) => n + this.itemFree(k), 0); }
});

// ---- Cosmétiques (accessoires de créature, décors d'enclos) : achetés une fois, sans effet sur la puissance ----
Object.assign(GameEngine, {
  cosmDef(id) { const C = CONFIG.COSMETICS; return C.PETS[id] ? { ...C.PETS[id], kind: 'pet' } : C.DECOR[id] ? { ...C.DECOR[id], kind: 'decor' } : null; },
  cosmOpen(id) { const d = this.cosmDef(id); return !!d && this.marketOpen() && (d.tier === 1 || this.itemLevelOpen(d.tier)); },
  cosmPrice(id) { return this.cosmDef(id).price * this.marketScale(); },
  cosmOwned(id) { return state.market.cosm.own[id] === true; },
  cosmBuy(id) {
    const d = this.cosmDef(id);
    if (!d) return { ok: false, msg: 'Article inconnu.' };
    if (this.cosmOwned(id)) return { ok: false, msg: 'Tu l’as déjà.' };
    if (!this.cosmOpen(id)) return { ok: false, msg: 'Pas encore débloqué : apaise le boss correspondant.' };
    const price = this.cosmPrice(id);
    if (state.shards < price) return { ok: false, msg: `Il te faut ${Utils.formatNum(price)} ✦.` };
    state.shards -= price; state.market.cosm.own[id] = true;
    this.emit('stateChanged', { areas: ['hud', 'market', 'nav'] });
    return { ok: true, paid: price };
  },
  cosmOf(uid) { const id = state.market.cosm.pet[uid]; return id && state.specimens[uid] && CONFIG.COSMETICS.PETS[id] ? id : null; },
  cosmWear(uid, id) {
    if (!state.specimens[uid]) return { ok: false, msg: 'Créature introuvable.' };
    if (id && (!CONFIG.COSMETICS.PETS[id] || !this.cosmOwned(id))) return { ok: false, msg: 'Accessoire non acheté.' };
    if (id) state.market.cosm.pet[uid] = id; else delete state.market.cosm.pet[uid];
    this.emit('stateChanged', { areas: ['enclosures', 'arena', 'market'] });
    return { ok: true };
  },
  cosmDecorOf(encId) { const id = state.market.cosm.enc[encId]; return id && CONFIG.COSMETICS.DECOR[id] ? id : null; },
  cosmDecorSet(encId, id) {
    if (!state.enclosures[encId]) return { ok: false, msg: 'Enclos inconnu.' };
    if (id && (!CONFIG.COSMETICS.DECOR[id] || !this.cosmOwned(id))) return { ok: false, msg: 'Décor non acheté.' };
    if (id) state.market.cosm.enc[encId] = id; else delete state.market.cosm.enc[encId];
    this.emit('stateChanged', { areas: ['enclosures', 'market'] });
    return { ok: true };
  }
});
