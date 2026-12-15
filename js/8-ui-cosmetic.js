/* ==========================================================================
   [8. UI - COSMÉTIQUES]
   Marché › 🎨 Déco : accessoires de créature et décors d'enclos (aucun effet sur la puissance).
   Aucune règle ici : tout passe par GameEngine.cosm*.
   ========================================================================== */
Object.assign(UI, {
  // Accessoire porté, posé sur le dessin de la créature (enclos)
  cosmPetHtml(uid) {
    const id = GameEngine.cosmOf(uid);
    return id ? `<span class="cos-pet" aria-hidden="true">${MARKET_DATA.COSM.PETS[id].icon}</span>` : '';
  },
  // Décor d'un enclos : petit bandeau d'icône + voile d'ambiance
  cosmDecorHtml(encId) {
    const id = GameEngine.cosmDecorOf(encId);
    return id ? `<div class="cos-decor cos-${id}" aria-hidden="true"><span>${MARKET_DATA.COSM.DECOR[id].icon}</span></div>` : '';
  },

  decoShopHtml() {
    const G = GameEngine, C = CONFIG.COSMETICS, D = MARKET_DATA.COSM, fmt = Utils.formatNum;
    const tile = (group, id) => {
      const d = D[group][id], c = C[group][id], own = G.cosmOwned(id), open = G.cosmOpen(id), can = open && state.shards >= G.cosmPrice(id);
      const line = own ? '✅ Acheté' : open ? `${fmt(G.cosmPrice(id))} ✦` : `🔒 ${MARKET_DATA.TIERS[c.tier]}`;
      return this._mkTile(`data-action="market" data-do="co-open" data-id="${id}"`, d.icon, d.name, line, own ? '' : open ? '' : 'Boss à apaiser', `mk-item${own ? ' owned' : open ? (can ? '' : ' poor') : ' off'}`, '');
    };
    const nPet = Object.keys(C.PETS).filter(id => G.cosmOwned(id)).length, nDec = Object.keys(C.DECOR).filter(id => G.cosmOwned(id)).length;
    return `<h3 class="it-h">🐾 Pour les créatures</h3><div class="mk-grid mk-items">${Object.keys(C.PETS).map(id => tile('PETS', id)).join('')}</div>
      <button class="btn btn-ghost co-wear" data-action="market" data-do="co-pets" ${nPet ? '' : 'disabled'}>🎀 Habiller mes créatures</button>
      <h3 class="it-h">🏝️ Pour les enclos</h3><div class="mk-grid mk-items">${Object.keys(C.DECOR).map(id => tile('DECOR', id)).join('')}</div>
      <button class="btn btn-ghost co-wear" data-action="market" data-do="co-enc" ${nDec ? '' : 'disabled'}>🪴 Décorer mes enclos</button>
      <p class="mk-note" style="margin-top:6px;text-align:center;">Juste pour le style : aucun bonus. Achetés une fois, utilisables partout.</p>`;
  },

  cosmAction(d) {
    const G = GameEngine, D = MARKET_DATA.COSM;
    const nm = id => (D.PETS[id] || D.DECOR[id]);
    if (d.do === 'co-open') return this._cosmModal(d.id);
    if (d.do === 'co-buy') {
      const r = G.cosmBuy(d.id);
      if (!r.ok) this.showToast(r.msg, 'danger'); else { AudioFX.play('correct'); this.showToast(`${nm(d.id).icon} ${nm(d.id).name} acheté (−${Utils.formatNum(r.paid)} ✦) !`, 'gold'); }
      this._cosmModal(d.id); return this.renderMarket();
    }
    if (d.do === 'co-pets') return this._cosmPets();
    if (d.do === 'co-enc') return this._cosmEnc();
    if (d.do === 'co-pet') { this._cosmSel = d.uid; return this._cosmPets(); }
    if (d.do === 'co-wear') { G.cosmWear(this._cosmSel, d.id || null); this.renderDirty(); return this._cosmPets(); }
    if (d.do === 'co-esel') { this._cosmEncSel = Number(d.id); return this._cosmEnc(); }
    if (d.do === 'co-set') { G.cosmDecorSet(this._cosmEncSel, d.id || null); this.renderDirty(); return this._cosmEnc(); }
  },

  _cosmBind() {
    document.querySelectorAll('#modal-box [data-action="market"]').forEach(b => b.addEventListener('click', () => this.cosmAction({ do: b.dataset.do, id: b.dataset.id, uid: b.dataset.uid })));
    const c = document.getElementById('btn-co-close'); if (c) c.addEventListener('click', () => { this.closeModal(); this.renderDirty(); });
  },

  _cosmModal(id) {
    const G = GameEngine, d = G.cosmDef(id), n = MARKET_DATA.COSM[d.kind === 'pet' ? 'PETS' : 'DECOR'][id], own = G.cosmOwned(id), open = G.cosmOpen(id), can = open && !own && state.shards >= G.cosmPrice(id);
    const lock = ['', 'le Léviathan du Lagon', 'l’Ancien Banian', 'le Grand Migrateur'][d.tier];
    this.openModal(`<h2 style="text-align:center;margin-bottom:6px;">${n.icon} ${n.name}</h2>
      <p style="text-align:center;margin-bottom:8px;">${d.kind === 'pet' ? 'Un accessoire à faire porter à tes créatures.' : 'Un décor pour tes enclos.'} Aucun bonus : c’est juste pour le style.</p>
      <p class="mk-price" style="text-align:center;margin:10px 0;">${own ? '✅ Déjà acheté' : open ? `${Utils.formatNum(G.cosmPrice(id))} ✦` : `🔒 Apaise ${lock}`}</p>
      ${own ? `<button class="btn btn-primary" style="width:100%;margin-bottom:6px;" data-action="market" data-do="${d.kind === 'pet' ? 'co-pets' : 'co-enc'}">${d.kind === 'pet' ? '🎀 Habiller une créature' : '🪴 Décorer un enclos'}</button>`
        : `<button class="btn ${can ? 'btn-gold' : 'btn-ghost'}" style="width:100%;margin-bottom:6px;min-height:48px;" data-action="market" data-do="co-buy" data-id="${id}" ${can ? '' : 'disabled'}>Acheter</button>`}
      <button class="btn btn-ghost" style="width:100%;" id="btn-co-close">Fermer</button>`);
    this._cosmBind();
  },

  // Habiller : choisir une créature, puis un accessoire
  _cosmPets() {
    const G = GameEngine, C = CONFIG.COSMETICS, D = MARKET_DATA.COSM.PETS, own = Object.keys(C.PETS).filter(id => G.cosmOwned(id));
    const roster = G.arenaRoster();
    if (!roster.length) { this.openModal('<p class="mk-note" style="text-align:center;">Aucune créature à habiller.</p><button class="btn btn-ghost" style="width:100%;" id="btn-co-close">Fermer</button>'); return this._cosmBind(); }
    if (!roster.some(r => r.uid === this._cosmSel)) this._cosmSel = roster[0].uid;
    const sel = this._cosmSel, cur = G.cosmOf(sel);
    const strip = roster.map(r => `<button type="button" class="co-chip${r.uid === sel ? ' on' : ''}" data-action="market" data-do="co-pet" data-uid="${r.uid}" aria-label="${r.name}" aria-pressed="${r.uid === sel}"><span class="it-fig">${Art.species(r.speciesId, r.chromatic)}${this.cosmPetHtml(r.uid)}</span></button>`).join('');
    const opts = own.map(id => `<button type="button" class="co-opt${cur === id ? ' on' : ''}" data-action="market" data-do="co-wear" data-id="${id}" aria-pressed="${cur === id}">${D[id].icon}<small>${D[id].name}</small></button>`).join('')
      + `<button type="button" class="co-opt${cur ? '' : ' on'}" data-action="market" data-do="co-wear" data-id="" aria-pressed="${!cur}">∅<small>Aucun</small></button>`;
    this.openModal(`<h2 style="text-align:center;margin-bottom:6px;">🎀 Habiller mes créatures</h2>
      <p class="mk-note" style="text-align:center;margin-bottom:6px;">1) Touche une créature. 2) Choisis son accessoire.</p>
      <div class="co-strip">${strip}</div><div class="co-opts">${opts}</div>
      <button class="btn btn-primary" style="width:100%;margin-top:10px;min-height:48px;" id="btn-co-close">✔ Terminé</button>`);
    this._cosmBind();
  },

  // Décorer : choisir un enclos, puis un décor
  _cosmEnc() {
    const G = GameEngine, C = CONFIG.COSMETICS, D = MARKET_DATA.COSM.DECOR, own = Object.keys(C.DECOR).filter(id => G.cosmOwned(id));
    const encs = state.enclosures.filter(e => e.unlocked);
    if (!encs.some(e => e.id === this._cosmEncSel)) this._cosmEncSel = encs[0] ? encs[0].id : 0;
    const sel = this._cosmEncSel, cur = G.cosmDecorOf(sel);
    const strip = encs.map(e => `<button type="button" class="co-chip co-encchip${e.id === sel ? ' on' : ''}" data-action="market" data-do="co-esel" data-id="${e.id}" aria-pressed="${e.id === sel}"><b>B${e.id + 1}</b><span>${G.cosmDecorOf(e.id) ? D[G.cosmDecorOf(e.id)].icon : '·'}</span></button>`).join('');
    const opts = own.map(id => `<button type="button" class="co-opt${cur === id ? ' on' : ''}" data-action="market" data-do="co-set" data-id="${id}" aria-pressed="${cur === id}">${D[id].icon}<small>${D[id].name}</small></button>`).join('')
      + `<button type="button" class="co-opt${cur ? '' : ' on'}" data-action="market" data-do="co-set" data-id="" aria-pressed="${!cur}">∅<small>Aucun</small></button>`;
    this.openModal(`<h2 style="text-align:center;margin-bottom:6px;">🪴 Décorer mes enclos</h2>
      <p class="mk-note" style="text-align:center;margin-bottom:6px;">1) Touche un bassin. 2) Choisis son décor.</p>
      <div class="co-strip">${strip}</div><div class="co-opts">${opts}</div>
      <button class="btn btn-primary" style="width:100%;margin-top:10px;min-height:48px;" id="btn-co-close">✔ Terminé</button>`);
    this._cosmBind();
  }
});
