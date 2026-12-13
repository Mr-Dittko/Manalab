/* ==========================================================================
   [8. UI - MARCHÉ]
   Boutique de Tiki : articles en Éclats, soldes du jour avec calcul de la remise à la caisse.
   Aucune règle ici : tout passe par GameEngine.market*.
   ========================================================================== */
Object.assign(UI, {
  // Étal du Marché (le village — js/8-ui-village.js — choisit quel écran afficher)
  marketShopHtml() {
    const M = CONFIG.MARKET, mk = state.market, sale = GameEngine.marketSale();
    const cards = MARKET_DATA.ORDER.map(id => {
      const it = MARKET_DATA.ITEMS[id], base = GameEngine.marketPrice(id), onSale = !!sale && sale.id === id;
      let extra = '', label = 'Acheter';
      if (id === 'reservoir') extra = base === null ? '<div class="mk-note">✅ Niveau maximal</div>'
        : `<div class="mk-note">Niveau ${mk.reservoir} → ${mk.reservoir + 1} : capacité ×${(1 + mk.reservoir * M.RESERVOIR_BONUS).toFixed(2).replace('.', ',')} → ×${(1 + (mk.reservoir + 1) * M.RESERVOIR_BONUS).toFixed(2).replace('.', ',')}</div>`;
      if (id === 'egg') extra = `<div class="mk-note">${mk.targetEgg ? `🎯 Prochain œuf : ${ARENA_DATA.TYPE_ICON[mk.targetEgg]} ${mk.targetEgg}` : 'Aucun œuf ciblé en attente'}</div>`;
      if (id === 'potion') extra = `<div class="mk-note">En stock : ${mk.potions} / ${M.POTION_MAX} · soin ${Math.round(M.POTION_HEAL * 100)} % des PV max</div>`;
      if (id === 'potion3') extra = `<div class="mk-note">Soit ${GameEngine._mkFmt(base / M.LOT_SIZE)} ✦ la potion, au lieu de ${M.PRICES.potion} ✦.</div>`;
      if (onSale) label = '🧮 Passer à la caisse';
      const price = base === null ? '—' : onSale ? `<s>${Utils.formatNum(base)} ✦</s> <strong class="mk-sale">−${sale.pct} % : à calculer !</strong>` : `${Utils.formatNum(base)} ✦`;
      const can = base !== null && state.shards >= base;
      return `<div class="mk-card ${onSale ? 'sale' : ''}">
        <div class="mk-ic">${it.icon}</div>
        <div class="mk-body"><strong>${it.name}</strong>${onSale ? '<span class="pill-new">🏷️ SOLDES</span>' : ''}
          <small>${it.desc}</small>${extra}<div class="mk-price">${price}</div></div>
        <button class="btn ${can ? 'btn-gold' : 'btn-ghost'}" data-action="market" data-do="buy" data-id="${id}" ${base === null ? 'disabled' : ''}>${label}</button>
      </div>`;
    }).join('');
    return `<div class="panel">
      <div class="panel-header"><div><div class="panel-title">🛖 Marché ${this.tipBtn('market')}</div>
        ${sale ? `<div class="panel-desc">🏷️ <strong>−${sale.pct} % sur ${MARKET_DATA.ITEMS[sale.id].name}</strong> : calcule le prix à la caisse.</div>` : ''}</div></div>
      <div class="mk-list">${cards}${this.offersCardHtml()}${this.chestsCardHtml()}</div></div>${this.economyHtml()}`;
  },

  // Carte « Offres du jour » (comparateur) : une réponse et un achat par journée de jeu
  offersCardHtml() {
    const m = GameEngine.marketOffers(); if (!m) return '';
    const o = GameEngine.marketOfferState(), st = o.bought ? '✅ Acheté aujourd’hui' : o.pick ? 'Résultat à voir' : '3 offres à comparer';
    return `<div class="mk-card"><div class="mk-ic">🧮</div>
      <div class="mk-body"><strong>Offres du jour</strong><small>Trois offres sur les potions : laquelle revient le moins cher <em>par potion</em> ?</small><div class="mk-note">${st}</div></div>
      <button class="btn ${o.pick ? 'btn-ghost' : 'btn-gold'}" data-action="market" data-do="of-open">${o.pick ? 'Revoir' : 'Comparer'}</button></div>`;
  },

  offerAction(d) {
    const G = GameEngine;
    if (d.do === 'of-pick') {
      const r = G.marketOfferPick(d.id);
      if (r) { this.showToast(r.ok ? '🧮 Bien vu : c’est l’offre la plus avantageuse !' : '🧮 Pas tout à fait : regarde le calcul.', r.ok ? 'gold' : 'cyan'); AudioFX.play(r.ok ? 'correct' : 'click'); }
      return this._offerModal();
    }
    if (d.do === 'of-buy') {
      const r = G.marketOfferBuy();
      this.showToast(r.ok ? `🧪 +${r.offer.n} potions (−${Utils.formatNum(r.paid)} ✦)` : r.msg, r.ok ? 'gold' : 'danger');
      if (r.ok) AudioFX.play('correct');
      this.closeModal();
      return this.renderMarket();
    }
    this._offerModal();
  },

  _offerModal() {
    const G = GameEngine, m = G.marketOffers(), o = G.marketOfferState(), M = CONFIG.MARKET;
    if (!m) return;
    const done = !!o.pick, fmt = Utils.formatNum;
    const rows = m.offers.map(of => {
      const mark = !done ? '' : of.id === m.best ? ' ✅' : of.id === o.pick ? ' ❌' : '';
      return done
        ? `<div class="ord-row btn ${of.id === m.best ? 'btn-gold' : 'btn-ghost'}" style="text-align:left;"><span class="ord-top"><strong>${of.id} · ${of.label}${mark}</strong>${of.id === o.pick ? '<span class="pill-new">ton choix</span>' : ''}</span><small>${of.calc}</small></div>`
        : `<button class="btn btn-primary ord-row" data-action="market" data-do="of-pick" data-id="${of.id}"><span class="ord-top"><strong>${of.id} · ${of.label}</strong></span><small>Prix à payer : ${fmt(of.total)} ✦</small></button>`;
    }).join('');
    let foot = '';
    if (done) {
      const ch = m.offers.find(x => x.id === o.pick), best = m.offers.find(x => x.id === m.best), good = o.pick === m.best;
      const verdict = good ? `<p style="text-align:center;margin:8px 0;"><strong>Bien vu !</strong> L’offre ${best.id} revient à ${best.unit} ✦ la potion, au lieu de ${m.base} ✦ au prix normal.</p>`
        : `<p style="text-align:center;margin:8px 0;">Il fallait comparer le prix <strong>par potion</strong> : l’offre ${best.id} (${best.unit} ✦) est plus avantageuse que la ${ch.id} (${ch.unit} ✦). Prendre la ${ch.id} te coûte ${(ch.unit - best.unit) * ch.n} ✦ de plus pour ${ch.n} potions que la ${best.id}.</p>`;
      const room = M.POTION_MAX - state.market.potions >= ch.n, can = !o.bought && room && state.shards >= ch.total;
      foot = `${verdict}<p style="text-align:center;font-size:0.85rem;">Ton choix : ${ch.label}, ${fmt(ch.total)} ✦ (au lieu de ${fmt(ch.normal)} ✦). Tu as ${fmt(state.shards)} ✦ et ${state.market.potions} / ${M.POTION_MAX} potions.</p>
        <button class="btn btn-gold" style="width:100%;margin-bottom:6px;" data-action="market" data-do="of-buy" ${can ? '' : 'disabled'}>${o.bought ? '✅ Déjà acheté aujourd’hui' : room ? `🧪 Acheter l’offre ${ch.id} (${fmt(ch.total)} ✦)` : 'Stock de potions trop plein'}</button>`;
    }
    this.openModal(`<h2 style="text-align:center;margin-bottom:6px;">🧮 Offres du jour</h2>
      <p style="text-align:center;margin-bottom:10px;">${done ? 'Voici le prix de chaque potion.' : `Une potion coûte normalement ${m.base} ✦. <strong>Quelle offre revient le moins cher par potion ?</strong> Une seule réponse par jour.`}</p>
      ${rows}${foot}<button class="btn btn-ghost" style="width:100%;" id="btn-of-close">Fermer</button>`);
    document.querySelectorAll('#modal-box [data-action="market"]').forEach(b => b.addEventListener('click', () => this.offerAction({ do: b.dataset.do, id: b.dataset.id })));
    document.getElementById('btn-of-close').addEventListener('click', () => this.closeModal());
  },

  // Carte « Coffres du jour » : une réponse et une ouverture par journée de jeu
  chestsCardHtml() {
    const m = GameEngine.marketChests(); if (!m) return '';
    const o = GameEngine.marketChestState(), st = o.opened ? (o.win ? '🎉 Jackpot aujourd’hui !' : '✅ Ouvert aujourd’hui') : o.pick ? 'Coffre choisi : à ouvrir' : '3 coffres à comparer';
    return `<div class="mk-card"><div class="mk-ic">🎁</div>
      <div class="mk-body"><strong>Coffres du jour</strong><small>Même prix pour trois coffres : lequel rapporte le plus <em>en moyenne</em> ?</small><div class="mk-note">${st}</div></div>
      <button class="btn ${o.pick ? 'btn-ghost' : 'btn-gold'}" data-action="market" data-do="ch-open">${o.pick ? 'Voir' : 'Comparer'}</button></div>`;
  },

  chestAction(d) {
    const G = GameEngine;
    if (d.do === 'ch-pick') {
      const r = G.marketChestPick(d.id);
      if (r) { this.showToast(r.ok ? '🎁 Bien vu : meilleur gain moyen !' : '🎁 Pas tout à fait : regarde le calcul.', r.ok ? 'gold' : 'cyan'); AudioFX.play(r.ok ? 'correct' : 'click'); }
      return this._chestModal();
    }
    if (d.do === 'ch-go') {
      const r = G.marketChestOpen();
      if (!r.ok) { this.showToast(r.msg, 'danger'); return this._chestModal(); }
      this.showToast(r.win ? `🎉 Jackpot ! +${Utils.formatNum(r.gain)} ✦ et +${CONFIG.MARKET.CHESTS.BONUS_MANA} Mana brut` : `🎁 Lot de consolation : +${Utils.formatNum(r.gain)} ✦`, r.win ? 'gold' : 'cyan');
      AudioFX.play(r.win ? 'correct' : 'click');
      return this._chestModal();
    }
    this._chestModal();
  },

  _chestModal() {
    const G = GameEngine, m = G.marketChests(), o = G.marketChestState(), fmt = Utils.formatNum;
    if (!m) return;
    const picked = !!o.pick, mana = CONFIG.MARKET.CHESTS.BONUS_MANA;
    const line = c => `${c.p} % de gagner <strong>${fmt(c.g)} ✦</strong> (+ ${mana} Mana brut), sinon ${fmt(c.c)} ✦`;
    const rows = m.chests.map(c => {
      const mark = !picked ? '' : c.id === m.best ? ' ✅' : c.id === o.pick ? ' ❌' : '';
      return picked
        ? `<div class="ord-row btn ${c.id === m.best ? 'btn-gold' : 'btn-ghost'}" style="text-align:left;"><span class="ord-top"><strong>Coffre ${c.id}${mark}</strong>${c.id === o.pick ? '<span class="pill-new">ton choix</span>' : ''}</span><small>${line(c)}<br>${c.calc}</small></div>`
        : `<button class="btn btn-primary ord-row" data-action="market" data-do="ch-pick" data-id="${c.id}"><span class="ord-top"><strong>🎁 Coffre ${c.id}</strong></span><small>${line(c)}</small></button>`;
    }).join('');
    let foot = '';
    if (picked) {
      const ch = m.chests.find(x => x.id === o.pick), best = m.chests.find(x => x.id === m.best), good = o.pick === m.best;
      const verdict = good ? `<p style="text-align:center;margin:8px 0;"><strong>Bien vu !</strong> Le coffre ${best.id} rapporte ${fmt(best.ev)} ✦ en moyenne pour une mise de ${fmt(m.price)} ✦ : ça paie à la longue, mais pas à chaque ouverture.</p>`
        : `<p style="text-align:center;margin:8px 0;">Il fallait comparer le <strong>gain moyen</strong> : le coffre ${best.id} rapporte ${fmt(best.ev)} ✦ en moyenne, ton coffre ${ch.id} seulement ${fmt(ch.ev)} ✦ (mise : ${fmt(m.price)} ✦).</p>`;
      const res = o.opened ? `<p style="text-align:center;margin:8px 0;">${o.win ? `🎉 <strong>Jackpot : +${fmt(o.gain)} ✦ et +${mana} Mana brut !</strong>` : `🎁 Lot de consolation : +${fmt(o.gain)} ✦.`} Reviens demain pour un nouveau coffre.</p>` : '';
      foot = `${verdict}${res}${o.opened ? '' : `<p style="text-align:center;font-size:0.85rem;">Tu as ${fmt(state.shards)} ✦. L’ouverture coûte ${fmt(m.price)} ✦ ; le résultat dépend du hasard.</p>
        <button class="btn btn-gold" style="width:100%;margin-bottom:6px;" data-action="market" data-do="ch-go" ${state.shards >= m.price ? '' : 'disabled'}>🎁 Ouvrir le coffre ${ch.id} (${fmt(m.price)} ✦)</button>`}`;
    }
    this.openModal(`<h2 style="text-align:center;margin-bottom:6px;">🎁 Coffres du jour</h2>
      <p style="text-align:center;margin-bottom:10px;">${picked ? 'Voici le calcul de chaque coffre.' : `Chaque coffre coûte <strong>${fmt(m.price)} ✦</strong>. <strong>Lequel rapporte le plus en moyenne ?</strong> Une seule réponse et une seule ouverture par jour.`}</p>
      ${rows}${foot}<button class="btn btn-ghost" style="width:100%;" id="btn-ch-close">Fermer</button>`);
    document.querySelectorAll('#modal-box [data-action="market"]').forEach(b => b.addEventListener('click', () => this.chestAction({ do: b.dataset.do, id: b.dataset.id })));
    document.getElementById('btn-ch-close').addEventListener('click', () => { this.closeModal(); this.renderMarket(); });
  },

  _mkToast(r, pct) {
    if (!r.ok) return this.showToast(r.msg, 'danger');
    this.showToast(pct ? `🏷️ Bien calculé ! Tu paies ${Utils.formatNum(r.paid)} ✦ au lieu de ${Utils.formatNum(r.base)} ✦.` : `✅ Achat : −${Utils.formatNum(r.paid)} ✦`, 'gold');
    AudioFX.play('correct');
  },

  marketAction(d) {
    if (d.do === 'vil') return this.villageAction(d);
    if (d.do === 'chat') return this.villageChat(d);
    if (d.do.startsWith('bk-')) return this.bankAction(d);
    if (d.do.startsWith('kt-')) return this.kitchenAction(d);
    if (d.do.startsWith('of-')) return this.offerAction(d);
    if (d.do.startsWith('ch-')) return this.chestAction(d);
    if (d.do.startsWith('ord-') || d.do.startsWith('cv-')) return this.economyAction(d);
    if (d.do === 'type') { this.closeModal(); this._mkCheckout('egg', d.type); return; }
    if (d.do !== 'buy') return;
    if (d.id === 'egg') {
      if (state.market.targetEgg) { this.showToast('Tu as déjà un œuf ciblé en attente.', 'cyan'); return; }
      this.openModal(`<h2 style="text-align:center;margin-bottom:10px;">🎯 Quel type d’œuf ?</h2>
        <div class="arena-actions">${MARKET_DATA.TYPES.map(t => `<button class="btn btn-primary" data-action="market" data-do="type" data-type="${t}">${ARENA_DATA.TYPE_ICON[t]} ${t}</button>`).join('')}</div>
        <button class="btn btn-ghost" style="width:100%;" id="btn-mk-cancel">Annuler</button>`);
      document.querySelectorAll('#modal-box [data-do="type"]').forEach(b => b.addEventListener('click', () => this.marketAction({ do: 'type', type: b.dataset.type })));
      document.getElementById('btn-mk-cancel').addEventListener('click', () => this.closeModal());
      return;
    }
    this._mkCheckout(d.id, null);
  },

  // Caisse : article normal = achat direct ; article en soldes = calcul de la remise (pont d'effort)
  _mkCheckout(id, type) {
    const sale = GameEngine.marketSale(), onSale = !!sale && sale.id === id, base = GameEngine.marketPrice(id);
    if (!onSale) { this._mkToast(GameEngine.marketBuy(id, { type }), 0); this.renderMarket(); return; }
    if (state.shards < base) { this.showToast(`Il te faut au moins ${Utils.formatNum(base)} ✦ : si le calcul est faux, tu paies plein tarif.`, 'cyan'); return; }
    EffortBridge.requestAction('MARKET_DISCOUNT', 'medium',
      () => { this._mkToast(GameEngine.marketBuy(id, { type, pct: sale.pct }), sale.pct); this.renderMarket(); },
      () => { this.showToast('Calcul raté : tu paies le prix normal.', 'cyan'); this._mkToast(GameEngine.marketBuy(id, { type, pct: 0 }), 0); this.renderMarket(); },
      { question: GameEngine.marketQuestion(id, sale.pct), title: '🏷️ Caisse de Tiki : calcule la remise' });
  }
});
