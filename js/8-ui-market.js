/* ==========================================================================
   [8. UI - MARCHÉ]
   Boutique de Tiki : articles en Éclats, soldes du jour avec calcul de la remise à la caisse.
   Aucune règle ici : tout passe par GameEngine.market*.
   ========================================================================== */
Object.assign(UI, {
  // Étal du Marché en 3 onglets courts (UI._mk : shop | days | spend), chacun tient sur un écran : des tuiles, le détail dans une fenêtre
  _mk: 'shop',

  _mkInfo(id) {
    const M = CONFIG.MARKET, mk = state.market, sale = GameEngine.marketSale(), it = MARKET_DATA.ITEMS[id], base = GameEngine.marketPrice(id), onSale = !!sale && sale.id === id;
    let extra = '', short = '';
    if (id === 'reservoir') { short = base === null ? 'Niveau max' : `Niv. ${mk.reservoir} → ${mk.reservoir + 1}`;
      extra = base === null ? '<div class="mk-note">✅ Niveau maximal</div>'
        : `<div class="mk-note">Niveau ${mk.reservoir} → ${mk.reservoir + 1} : capacité ×${(1 + mk.reservoir * M.RESERVOIR_BONUS).toFixed(2).replace('.', ',')} → ×${(1 + (mk.reservoir + 1) * M.RESERVOIR_BONUS).toFixed(2).replace('.', ',')}</div>`; }
    if (id === 'egg') { short = mk.targetEgg ? `🎯 ${mk.targetEgg} en attente` : 'Type au choix';
      extra = `<div class="mk-note">${mk.targetEgg ? `🎯 Prochain œuf : ${ARENA_DATA.TYPE_ICON[mk.targetEgg]} ${mk.targetEgg}` : 'Aucun œuf ciblé en attente'}</div>`; }
    if (id === 'potion') { short = `Stock ${mk.potions}/${M.POTION_MAX}`; extra = `<div class="mk-note">En stock : ${mk.potions} / ${M.POTION_MAX} · soin ${Math.round(M.POTION_HEAL * 100)} % des PV max</div>`; }
    if (id === 'potion3') { short = `Stock ${mk.potions}/${M.POTION_MAX}`; extra = `<div class="mk-note">Soit ${GameEngine._mkFmt(base / M.LOT_SIZE)} ✦ la potion, au lieu de ${M.PRICES.potion} ✦.</div>`; }
    const price = base === null ? '—' : onSale ? `<s>${Utils.formatNum(base)} ✦</s> <strong class="mk-sale">−${sale.pct} % : à calculer !</strong>` : `${Utils.formatNum(base)} ✦`;
    return { it, base, onSale, sale, extra, short, price, label: onSale ? '🧮 Passer à la caisse' : 'Acheter', can: base !== null && state.shards >= base };
  },

  _mkTile(attrs, ic, name, line1, line2, cls = '', badge = '') {
    return `<button class="mk-tile ${cls}" ${attrs}>${badge}<span class="mk-tic">${ic}</span><strong>${name}</strong>${line1 ? `<span class="mk-tl">${line1}</span>` : ''}${line2 ? `<small>${line2}</small>` : ''}</button>`;
  },

  marketShopHtml() {
    const G = GameEngine, sale = G.marketSale(), tab = ['shop', 'days', 'spend', 'items'].includes(this._mk) ? this._mk : 'shop';
    const undone = (G.marketOffers() && !G.marketOfferState().pick ? 1 : 0) + (G.marketChests() && !G.marketChestState().pick ? 1 : 0);
    const t = (id, label) => `<button type="button" class="place-tab ${tab === id ? 'active' : ''}" data-action="market" data-do="mk-tab" data-id="${id}" aria-pressed="${tab === id}">${label}</button>`;
    const bar = `<div class="place-switch ex-sub mk-sub" style="display:flex;">${t('shop', `🛒 Boutique${sale ? ' <span class="tab-badge">🏷️</span>' : ''}`)}${t('days', `🧮 Défis${undone ? ` <span class="tab-badge ready">${undone}</span>` : ''}`)}${t('spend', '💎 Dépenses')}${t('items', '🎒 Objets')}</div>`;
    let body;
    if (tab === 'items') body = this.itemsShopHtml();
    else if (tab === 'days') body = `<div class="mk-grid one">${this.offersCardHtml()}${this.chestsCardHtml()}</div>`;
    else if (tab === 'spend') body = `<div class="mk-grid one">${this.economyHtml()}</div>`;
    else body = `<div class="mk-grid">${MARKET_DATA.ORDER.map(id => {
      const i = this._mkInfo(id);
      return this._mkTile(`data-action="market" data-do="mk-item" data-id="${id}"`, i.it.icon, i.it.name, i.base === null ? '—' : i.onSale ? `<s>${Utils.formatNum(i.base)}</s> −${i.sale.pct} %` : `${Utils.formatNum(i.base)} ✦`, i.short,
        `${i.onSale ? 'sale' : ''} ${i.base === null ? 'off' : i.can ? '' : 'poor'}`, i.onSale ? '<span class="pill-new mk-tag">🏷️ SOLDES</span>' : '');
    }).join('')}</div>`;
    return `<div class="panel">
      <div class="panel-header"><div><div class="panel-title">🛖 Marché ${this.tipBtn('market')}</div>
        ${sale && tab === 'shop' ? `<div class="panel-desc">🏷️ <strong>−${sale.pct} % sur ${MARKET_DATA.ITEMS[sale.id].name}</strong> : calcule le prix à la caisse.</div>` : ''}</div></div>
      ${bar}${body}</div>`;
  },

  // Fenêtre d'un article : description, détail, prix, bouton d'achat (la caisse des soldes et le choix du type d'œuf restent inchangés)
  _mkItemModal(id) {
    const i = this._mkInfo(id);
    this.openModal(`<h2 style="text-align:center;margin-bottom:6px;">${i.it.icon} ${i.it.name}</h2>
      <p style="text-align:center;margin-bottom:8px;">${i.it.desc}</p>${i.extra}
      <p class="mk-price" style="text-align:center;margin:10px 0;">${i.price}</p>
      <button class="btn ${i.can ? 'btn-gold' : 'btn-ghost'}" style="width:100%;margin-bottom:6px;" id="btn-mk-buy" ${i.base === null ? 'disabled' : ''}>${i.label}</button>
      <button class="btn btn-ghost" style="width:100%;" id="btn-mk-cancel">Fermer</button>`);
    document.getElementById('btn-mk-buy').addEventListener('click', () => { this.closeModal(); this.marketAction({ do: 'buy', id }); });
    document.getElementById('btn-mk-cancel').addEventListener('click', () => this.closeModal());
  },

  // Carte « Offres du jour » (comparateur) : une réponse et un achat par journée de jeu
  offersCardHtml() {
    const m = GameEngine.marketOffers(); if (!m) return '';
    const o = GameEngine.marketOfferState(), st = o.bought ? '✅ Acheté aujourd’hui' : o.pick ? 'Résultat à voir' : 'À comparer';
    return this._mkTile('data-action="market" data-do="of-open"', '🧮', 'Offres du jour', 'Quelle offre est la moins chère par potion ?', st, o.pick ? '' : 'todo', o.pick ? '' : '<span class="tab-badge ready">!</span>');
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
    const o = GameEngine.marketChestState(), st = o.opened ? (o.win ? '🎉 Jackpot aujourd’hui !' : '✅ Ouvert aujourd’hui') : o.pick ? 'Coffre choisi : à ouvrir' : 'À comparer';
    return this._mkTile('data-action="market" data-do="ch-open"', '🎁', 'Coffres du jour', 'Quel coffre rapporte le plus en moyenne ?', st, o.pick ? '' : 'todo', o.pick ? '' : '<span class="tab-badge ready">!</span>');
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
      const pctWin = Math.round(ch.p);
      const verdict = good ? `<p style="text-align:center;margin:8px 0;"><strong>Bien vu !</strong> Le coffre ${best.id} est le meilleur : ${fmt(best.ev)} ✦ en <em>moyenne</em> pour une mise de ${fmt(m.price)} ✦.</p>`
        : `<p style="text-align:center;margin:8px 0;">Il fallait comparer le <strong>gain moyen</strong> : le coffre ${best.id} rapporte ${fmt(best.ev)} ✦ en moyenne, ton coffre ${ch.id} seulement ${fmt(ch.ev)} ✦ (mise : ${fmt(m.price)} ✦).</p>`;
      const rule = `<p style="text-align:center;margin:8px 0;font-size:0.84rem;color:var(--text-muted);">🎲 Une bonne réponse te donne le <strong>meilleur choix</strong>, pas un résultat garanti : l’ouverture est un tirage au sort. Ton coffre ${ch.id} a <strong>${pctWin} %</strong> de chances de gagner ${fmt(ch.g)} ✦ et ${100 - pctWin} % de ne donner que ${fmt(ch.c)} ✦.</p>`;
      const res = o.opened ? `<p style="text-align:center;margin:8px 0;">${o.win ? `🎉 <strong>Jackpot (${pctWin} % de chances) : +${fmt(o.gain)} ✦ et +${mana} Mana brut !</strong>` : `🎲 <strong>Pas de chance cette fois</strong> : tu es tombé dans les ${100 - pctWin} % qui donnent ${fmt(o.gain)} ✦ (lot de consolation). ${good ? `Ton choix était le bon : sur 10 ouvertures, le coffre ${ch.id} rapporte en moyenne ${fmt(ch.ev)} ✦ chacune.` : 'Compare les gains moyens pour demain.'}`} Reviens demain pour un nouveau coffre.</p>` : '';
      foot = `${verdict}${o.opened ? '' : rule}${res}${o.opened ? '' : `<p style="text-align:center;font-size:0.85rem;">Tu as ${fmt(state.shards)} ✦. L’ouverture coûte ${fmt(m.price)} ✦ ; le résultat dépend du hasard.</p>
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
    if (d.do === 'mk-tab') { this._mk = ['shop', 'days', 'spend', 'items'].includes(d.id) ? d.id : 'shop'; return this.renderMarket(); }
    if (d.do.startsWith('it-')) return this.itemAction(d);
    if (d.do === 'mk-item') return this._mkItemModal(d.id);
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
  },

  // ---- Objets équipables : onglet du Marché, fiche d'un objet, équipement d'une créature ----
  _itemBonus(kind, lvl) { const it = GameEngine.itemParse(GameEngine.itemKey(kind, lvl)); return `+${it.pct} % ${MARKET_DATA.OBJECTS[kind].short}`; },

  itemsShopHtml() {
    const G = GameEngine, K = CONFIG.ITEMS, n = G.itemInventoryCount();
    const tiles = K.ORDER.map(kind => {
      const o = MARKET_DATA.OBJECTS[kind], p = K.KINDS[kind].pct, free = [1, 2, 3].reduce((a, l) => a + G.itemFree(G.itemKey(kind, l)), 0);
      return this._mkTile(`data-action="market" data-do="it-open" data-id="${kind}"`, o.icon, o.name, `+${p[0]} → +${p[2]} %`, `${o.short} · en stock : ${free}`, 'mk-item', '');
    }).join('');
    return `<div class="mk-grid mk-items">${tiles}${this._mkTile('data-action="market" data-do="it-roster"', '🧑‍🔬', 'Équiper', 'Mes créatures', `${n} objet${n > 1 ? 's' : ''} libre${n > 1 ? 's' : ''}`, 'mk-equip', '')}</div>
      <p class="mk-note" style="margin-top:8px;text-align:center;">1 objet par créature. Si elle est fusionnée ou relâchée, l’objet revient à ton inventaire.</p>`;
  },

  itemAction(d) {
    const G = GameEngine;
    if (d.do === 'it-open') return this._itemShopModal(d.id);
    if (d.do === 'it-roster') return this.openItemRoster();
    if (d.do === 'it-buy') {
      const r = G.itemBuy(d.id, Number(d.lvl));
      if (!r.ok) this.showToast(r.msg, 'danger');
      else { this.showToast(`✅ ${MARKET_DATA.OBJECTS[d.id].name} ${MARKET_DATA.TIERS[Number(d.lvl)]} acheté (−${Utils.formatNum(r.paid)} ✦) : équipe-le sur une créature.`, 'gold'); AudioFX.play('correct'); }
      this._itemShopModal(d.id); return this.renderMarket();
    }
    if (d.do === 'it-eq') {
      const r = G.itemEquip(d.uid, d.key);
      if (!r.ok) this.showToast(r.msg, 'danger'); else { AudioFX.play('correct'); this.showToast(r.same ? 'Déjà équipé.' : `${MARKET_DATA.OBJECTS[r.item.kind].icon} Objet équipé !`, 'gold'); }
      this.openItemEquip(d.uid); return this.renderDirty();
    }
    if (d.do === 'it-un') {
      const r = G.itemUnequip(d.uid);
      this.showToast(r.ok ? 'Objet remis dans l’inventaire.' : r.msg, r.ok ? 'cyan' : 'danger');
      this.openItemEquip(d.uid); return this.renderDirty();
    }
    if (d.do === 'it-person') return this.openItemEquip(d.uid);
  },

  // Fiche d'un objet : 3 niveaux, prix, prix par % (à comparer), achat
  _itemShopModal(kind) {
    const G = GameEngine, o = MARKET_DATA.OBJECTS[kind], fmt = Utils.formatNum;
    const rows = [1, 2, 3].map(l => {
      const price = G.itemPrice(kind, l), key = G.itemKey(kind, l), it = G.itemParse(key), can = state.shards >= price;
      return `<div class="it-row t${l}"><div class="it-main"><strong>${o.icon} Niveau ${MARKET_DATA.TIERS[l]}</strong><span>+${it.pct} % ${o.short}</span>
          <small>${fmt(price)} ✦ · soit ${G._mkFmt(price / it.pct)} ✦ par % · en stock : ${G.itemFree(key)}</small></div>
        <button class="btn ${can ? 'btn-gold' : 'btn-ghost'} it-buy" data-action="market" data-do="it-buy" data-id="${kind}" data-lvl="${l}" ${can ? '' : 'disabled'}>Acheter</button></div>`;
    }).join('');
    this.openModal(`<h2 style="text-align:center;margin-bottom:6px;">${o.icon} ${o.name}</h2>
      <p style="text-align:center;margin-bottom:8px;font-size:0.86rem;">${o.desc}</p>
      <p class="mk-note" style="text-align:center;margin-bottom:8px;">Tu as ${fmt(state.shards)} ✦. Compare le prix par % : le plus gros bonus n’est pas toujours le plus rentable.</p>
      <div class="it-list">${rows}</div>
      <button class="btn btn-ghost" style="width:100%;margin-top:8px;" id="btn-it-close">Fermer</button>`);
    document.querySelectorAll('#modal-box [data-do="it-buy"]').forEach(b => b.addEventListener('click', () => this.itemAction({ do: 'it-buy', id: b.dataset.id, lvl: b.dataset.lvl })));
    document.getElementById('btn-it-close').addEventListener('click', () => this.closeModal());
  },

  // Équiper une créature : objet porté + objets libres
  openItemEquip(uid) {
    const G = GameEngine, sp = state.specimens[uid]; if (!sp) return;
    const def = SPECIES[sp.speciesId], cur = G.itemOf(uid), keys = [];
    CONFIG.ITEMS.ORDER.forEach(k => [1, 2, 3].forEach(l => { const key = G.itemKey(k, l); if (G.itemFree(key) > 0) keys.push(key); }));
    const line = key => { const it = G.itemParse(key), o = MARKET_DATA.OBJECTS[it.kind]; return `<button class="it-row t${it.lvl} it-pick" data-action="market" data-do="it-eq" data-uid="${uid}" data-key="${key}"><div class="it-main"><strong>${o.icon} ${o.name} ${MARKET_DATA.TIERS[it.lvl]}</strong><span>+${it.pct} % ${o.short}</span></div><span class="it-go">Équiper (×${G.itemFree(key)})</span></button>`; };
    const curHtml = cur ? `<div class="it-row t${cur.lvl} on"><div class="it-main"><strong>${MARKET_DATA.OBJECTS[cur.kind].icon} ${MARKET_DATA.OBJECTS[cur.kind].name} ${MARKET_DATA.TIERS[cur.lvl]}</strong><span>${this._itemBonus(cur.kind, cur.lvl)}</span></div>
        <button class="btn btn-ghost it-buy" data-action="market" data-do="it-un" data-uid="${uid}">Retirer</button></div>` : '<p class="mk-note" style="text-align:center;">Aucun objet équipé.</p>';
    this.openModal(`<div class="it-head"><span class="it-fig">${Art.species(def.id, sp.chromatic)}</span><div><h2>${def.name}</h2><small>${this.starsHtml ? this.starsHtml(G.starsOf(sp)) : ''} Niv. ${G.levelOf(sp)}</small></div></div>
      <h3 class="it-h">Objet porté</h3>${curHtml}
      <h3 class="it-h">Dans ton inventaire</h3>
      ${keys.length ? `<div class="it-list">${keys.map(line).join('')}</div>` : '<p class="mk-note" style="text-align:center;">Rien de libre. Passe au 🛖 Marché, onglet 🎒 Objets.</p>'}
      <button class="btn btn-ghost" style="width:100%;margin-top:8px;" id="btn-it-close">Fermer</button>`);
    document.querySelectorAll('#modal-box [data-do="it-eq"],#modal-box [data-do="it-un"]').forEach(b => b.addEventListener('click', () => this.itemAction({ do: b.dataset.do, uid: b.dataset.uid, key: b.dataset.key })));
    document.getElementById('btn-it-close').addEventListener('click', () => { this.closeModal(); this.renderDirty(); });
  },

  // Liste de toutes les créatures (enclos et réserve) pour leur équiper un objet
  openItemRoster() {
    const G = GameEngine, list = G.arenaRoster().slice(0, 60);
    const rows = list.map(r => { const it = G.itemOf(r.uid), o = it && MARKET_DATA.OBJECTS[it.kind];
      return `<button class="it-row it-pick" data-action="market" data-do="it-person" data-uid="${r.uid}"><span class="it-fig">${Art.species(r.speciesId, r.chromatic)}</span>
        <div class="it-main"><strong>${r.name}</strong><span>${r.companion ? '' : '★'.repeat(r.stars || 1) + ' '}Niv. ${r.level}</span></div><span class="it-go">${it ? `${o.icon} ${MARKET_DATA.TIERS[it.lvl]}` : '🎒 +'}</span></button>`; }).join('');
    this.openModal(`<h2 style="text-align:center;margin-bottom:6px;">🧑‍🔬 Équiper une créature</h2>
      <p class="mk-note" style="text-align:center;margin-bottom:8px;">Touche une créature pour lui donner (ou retirer) un objet.</p>
      <div class="it-list">${rows || '<p class="mk-note">Aucune créature.</p>'}</div>
      <button class="btn btn-ghost" style="width:100%;margin-top:8px;" id="btn-it-close">Fermer</button>`);
    document.querySelectorAll('#modal-box [data-do="it-person"]').forEach(b => b.addEventListener('click', () => this.openItemEquip(b.dataset.uid)));
    document.getElementById('btn-it-close').addEventListener('click', () => this.closeModal());
  }
});
