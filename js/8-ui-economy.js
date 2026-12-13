/* ==========================================================================
   [8. UI - ÉCONOMIE : COMMANDE DE SPÉCIMEN ET MANA]
   Deux cartes en bas du Marché (« Grosses dépenses ») : Commande de spécimen (choix d'une espèce, confirmation) et Éclats → Mana
   (prix qui monte à chaque achat de la journée). Aucune règle ici : tout passe par GameEngine.order* / conv*.
   ========================================================================== */
Object.assign(UI, {
  _ecN(n) { return this._hlN(n); },   // 1 000 (espace fine)

  // Onglet « Dépenses » du Marché : deux tuiles ; les détails s'ouvrent en fenêtre
  economyHtml() {
    const G = GameEngine, E = CONFIG.ECONOMY, p = G.convPrice('raw');
    return this._mkTile('data-action="market" data-do="ord-list"', '📜', 'Commande de spécimen', `dès ${this._ecN(E.ORDER.rare)} ✦`, 'Choisis l’espèce exacte')
      + this._mkTile('data-action="market" data-do="cv-open"', '⚗️', 'Éclats → Mana', p === null ? 'Limite du jour' : `Brut : ${this._ecN(p)} ✦`, 'Le prix monte à chaque achat');
  },

  _convModal() {
    const G = GameEngine, C = CONFIG.ECONOMY.CONVERT;
    const conv = G.CONV_KINDS.map(k => {
      const p = G.convPrice(k), n = C.MAX_PER_DAY - G.convDone(k), ic = k === 'raw' ? '🟢' : '🔵', nm = k === 'raw' ? 'Mana brut' : 'Mana pur';
      return `<button class="btn ${p !== null && state.shards >= p ? 'btn-gold' : 'btn-ghost'}" data-action="market" data-do="cv-buy" data-kind="${k}" ${p === null ? 'disabled' : ''}>${ic} ${nm}<br><small>${p === null ? 'Limite du jour' : `${this._ecN(p)} ✦ · reste ${n}`}</small></button>`;
    }).join('');
    this.openModal(`<h2 style="text-align:center;margin-bottom:6px;">⚗️ Éclats → Mana</h2>
      <p style="text-align:center;margin-bottom:10px;">Le Mana ne se gagne pas si facilement ! À chaque achat du jour, le prix augmente de ${C.STEP} % du prix de départ (${this._ecN(C.raw)} ✦ pour du Mana brut, ${this._ecN(C.pure)} ✦ pour du Mana pur), jusqu’à ${C.MAX_PER_DAY} achats par jour. Tu as ${this._ecN(state.shards)} ✦.</p>
      <div class="arena-actions" style="margin-bottom:8px;">${conv}</div>
      <button class="btn btn-ghost" style="width:100%;" id="btn-ord-cancel">Fermer</button>`);
    this._ordBind();
  },

  economyAction(d) {
    const G = GameEngine;
    if (d.do === 'cv-buy') {
      const r = G.convBuy(d.kind);
      this.showToast(r.ok ? `⚗️ +1 ${d.kind === 'raw' ? 'Mana brut' : 'Mana pur'} (−${this._ecN(r.paid)} ✦) · il en reste ${r.left} aujourd’hui` : r.msg, r.ok ? 'gold' : 'danger');
      if (r.ok) AudioFX.play('correct');
      return this._convModal();
    }
    if (d.do === 'cv-open') return this._convModal();
    if (d.do === 'ord-list') return this._ordList();
    if (d.do === 'ord-ask') return this._ordConfirm(d.id);
    if (d.do === 'ord-buy') {
      this.closeModal();
      const r = G.orderBuy(d.id);
      if (!r.ok) { this.showToast(r.msg, 'danger'); return this.renderMarket(); }
      const sp = r.speciesDef, where = r.autoPlacedEnc ? `placé dans « ${r.autoPlacedEnc} »` : 'à placer dans un enclos (plus de place libre)';
      this.showToast(`📜 ${sp.name} commandé ! (−${this._ecN(r.paid)} ✦)${r.isNewDiscovery ? ' Nouvelle découverte !' : ''} Il est ${where}.`, 'gold');
      return this.renderMarket();
    }
  },

  _ordList() {
    const G = GameEngine, items = G.orderList();
    const rows = items.map(o => `<button class="btn ord-row ${state.shards >= o.price ? 'btn-primary' : 'btn-ghost'}" data-action="market" data-do="ord-ask" data-id="${o.id}">
      <span class="ord-top"><span class="rarity-pill rar-${o.rarity}">${CONFIG.RARITY_LABELS[o.rarity]}</span><strong>${o.known ? o.name : '❓ Espèce inconnue'}</strong></span>
      <small>${ARENA_DATA.TYPE_ICON[o.type] || ''} ${o.type} · ${BIOMES[o.biome].icon} ${BIOMES[o.biome].short} · <b>${this._ecN(o.price)} ✦</b></small></button>`).join('');
    this.openModal(`<h2 style="text-align:center;margin-bottom:6px;">📜 Commande de spécimen</h2>
      <p style="text-align:center;margin-bottom:10px;">Tu as ${this._ecN(state.shards)} ✦. Les espèces des biomes ouverts sont proposées ; celles que tu n’as jamais obtenues restent cachées.</p>
      ${rows || '<p>Aucune espèce disponible pour l’instant.</p>'}
      <button class="btn btn-ghost" style="width:100%;" id="btn-ord-cancel">Fermer</button>`);
    this._ordBind();
  },

  _ordConfirm(id) {
    const o = GameEngine.orderList().find(x => x.id === id);
    if (!o) return this.closeModal();
    const can = state.shards >= o.price;
    this.openModal(`<h2 style="text-align:center;margin-bottom:6px;">📜 Confirmer la commande</h2>
      <p style="text-align:center;margin-bottom:10px;">${o.known ? `<strong>${o.name}</strong>` : '❓ Une espèce que tu ne connais pas encore'} (${CONFIG.RARITY_LABELS[o.rarity]}, ${o.type}, ${BIOMES[o.biome].short}).<br>Prix : <strong>${this._ecN(o.price)} ✦</strong> · il te restera ${this._ecN(Math.max(0, state.shards - o.price))} ✦.</p>
      <div class="arena-actions"><button class="btn btn-gold" data-action="market" data-do="ord-buy" data-id="${o.id}" ${can ? '' : 'disabled'}>Commander</button>
        <button class="btn btn-ghost" data-action="market" data-do="ord-list">Retour</button></div>`);
    this._ordBind();
  },

  // Les boutons d'une fenêtre ne passent pas par la délégation du document : on les relie ici
  _ordBind() {
    document.querySelectorAll('#modal-box [data-action="market"]').forEach(b => b.addEventListener('click', () => this.economyAction({ do: b.dataset.do, id: b.dataset.id, kind: b.dataset.kind })));
    const c = document.getElementById('btn-ord-cancel');
    if (c) c.addEventListener('click', () => this.closeModal());
  }
});
