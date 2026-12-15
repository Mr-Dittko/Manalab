/* ==========================================================================
   [5. MOTEUR - FORGE]
   Améliorer des objets (2 identiques + matériaux → niveau supérieur, avec un % de réussite) et fabriquer des objets de niveau I
   (recette en proportionnalité). Les matériaux viennent des expéditions (state.expedition.mats). ZÉRO DOM.
   ========================================================================== */
Object.assign(GameEngine, {
  forgeOpen() { return this.marketOpen() && (state.teacherMode || !!state.bosses.forest); },
  // La Forge « brille » quand une amélioration est possible (2 objets libres identiques + assez de matériaux)
  forgeBusy() {
    if (!this.forgeOpen()) return false;
    const F = CONFIG.FORGE;
    return CONFIG.ITEMS.ORDER.some(k => [1, 2, 3].some(l => F.UP[l + 1] && this.itemLevelOpen(l + 1) && this.itemFree(this.itemKey(k, l)) >= 2 && this.forgeMat(F.UP[l + 1].mat) >= F.UP[l + 1].qty));
  },
  forgeMat(id) { return state.expedition.mats[id] || 0; },
  // Chance de réussite (%) pour passer au niveau `to` avec `extra` matériaux en plus
  forgeChance(to, extra = 0) { const F = CONFIG.FORGE; return Math.min(100, F.UP[to].base + F.BOOST * Math.max(0, extra)); },
  forgeMaxExtra(to) { const F = CONFIG.FORGE; return Math.min(F.MAX_EXTRA, Math.ceil((100 - F.UP[to].base) / F.BOOST)); },
  forgeCost(to, extra = 0) { return CONFIG.FORGE.UP[to].qty + Math.max(0, extra); },

  // Améliore 2 objets `kind` de niveau `from` (→ from+1). rnd : tirage dans [0,1[ (injectable pour les tests)
  forgeUpgrade(kind, from, extra = 0, rnd = Math.random()) {
    const F = CONFIG.FORGE, to = from + 1;
    if (!this.forgeOpen()) return { ok: false, msg: 'La Forge est fermée.' };
    if (!CONFIG.ITEMS.KINDS[kind] || !F.UP[to]) return { ok: false, msg: 'Amélioration impossible.' };
    if (!this.itemLevelOpen(to)) return { ok: false, msg: 'Niveau pas encore débloqué : apaise le boss de la Plaine.' };
    extra = Math.max(0, Math.min(this.forgeMaxExtra(to), Math.floor(extra) || 0));
    const src = this.itemKey(kind, from), dst = this.itemKey(kind, to), cost = this.forgeCost(to, extra), mat = F.UP[to].mat;
    if (this.itemFree(src) < 2) return { ok: false, msg: 'Il te faut 2 objets identiques non portés.' };
    if (this.forgeMat(mat) < cost) return { ok: false, msg: 'Il te manque des matériaux.' };
    if (this.itemOwned(dst) >= 99) return { ok: false, msg: 'Stock plein pour cet objet.' };
    const chance = this.forgeChance(to, extra), win = rnd * 100 < chance;
    state.expedition.mats[mat] -= cost;
    if (win) { state.market.inv[src] = this.itemOwned(src) - 2; if (state.market.inv[src] <= 0) delete state.market.inv[src]; state.market.inv[dst] = this.itemOwned(dst) + 1; }
    this.emit('stateChanged', { areas: ['market', 'hud'] });
    return { ok: true, win, chance, cost, mat, key: dst };
  },

  // Matériaux nécessaires pour n objets (proportionnalité sur la recette de base)
  forgeCraftNeed(n) { const C = CONFIG.FORGE.CRAFT, o = {}; for (const m of Object.keys(C.MATS)) o[m] = C.MATS[m] * n / C.BASE; return o; },
  // Fabrique n objets de niveau I : l'élève donne lui-même les quantités (qty : { coral, sap }) ; faux = rien n'est dépensé
  forgeCraft(kind, n, qty) {
    const C = CONFIG.FORGE.CRAFT;
    if (!this.forgeOpen()) return { ok: false, msg: 'La Forge est fermée.' };
    if (!CONFIG.ITEMS.KINDS[kind] || !C.GROUPS.includes(n)) return { ok: false, msg: 'Fabrication impossible.' };
    const need = this.forgeCraftNeed(n), key = this.itemKey(kind, 1);
    const wrong = Object.keys(need).filter(m => Number(qty && qty[m]) !== need[m]);
    if (wrong.length) return { ok: false, wrong, msg: 'Pas tout à fait : revois ton coefficient.' };
    if (Object.keys(need).some(m => this.forgeMat(m) < need[m])) return { ok: false, msg: 'Il te manque des matériaux.' };
    if (this.itemOwned(key) + n > 99) return { ok: false, msg: 'Stock plein pour cet objet.' };
    Object.keys(need).forEach(m => { state.expedition.mats[m] -= need[m]; });
    state.market.inv[key] = this.itemOwned(key) + n;
    this.emit('stateChanged', { areas: ['market', 'hud'] });
    return { ok: true, key, n };
  }
});
