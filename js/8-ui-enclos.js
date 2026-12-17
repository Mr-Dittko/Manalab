/* ==========================================================================
   [8. UI - ENCLOS : ACCUEIL EN SCÈNE]
   Un écran par bassin, sans défilement : onglets de bassins, vivarium PROPRE au bassin (décor + ses créatures) avec le
   réservoir d'Éclats posé dessus, ses 3 places, sa production / synergie, boutons Réserve / Améliorations.
   Sous-pages courtes (UI._en.page) : hub (= l'écran du bassin UI._en.enc), reserve (grille + filtres), upg (déblocage, amplificateur).
   Chaque information n'existe que dans UNE page (la production totale est déjà dans la barre du haut).
   Aucune règle ici : tout vient de GameEngine. Le vivarium se met à jour dans 7-fx-vivarium.js, le réservoir via
   data-res-* (8-ui-progress.js).
   ========================================================================== */
Object.assign(UI, {
  _en: { page: 'hub', enc: 0 },

  // Navigation (data-action="en-page" data-page="hub|reserve|upg" [data-enc] : change de bassin)
  enPage(page, enc) {
    this._en.page = ['reserve', 'upg'].includes(page) ? page : 'hub';
    if (enc !== undefined) this._en.enc = Number(enc) || 0;
    this.renderEnclosures();
    this.dirty.enclosures = false;
  },

  // Un achat est-il possible ? (point sur le bouton Améliorations)
  _enUpgState() {
    const nextEnc = state.enclosures.find(e => !e.unlocked), boostCost = CONFIG.LAB_BOOST_COSTS[state.labBoostLevel];
    const canEnc = !!nextEnc && state.shards >= CONFIG.ENCLOSURE_COSTS[nextEnc.id] && GameEngine.getUnlockRequirement('enclosure', nextEnc.id).met;
    const canBoost = boostCost !== undefined && state.shards >= boostCost && GameEngine.getUnlockRequirement('boost', state.labBoostLevel).met;
    return { nextEnc, boostCost, canEnc, canBoost, any: canEnc || canBoost };
  },

  renderEnclosures() {
    const container = document.getElementById('tab-enclosures'), page = this._en.page;
    const back = title => `<div class="panel-header inc-head"><button class="btn btn-sm btn-ghost ah-back" data-action="en-page" data-page="hub">← Bassins</button><div class="panel-title">${title}</div></div>`;
    if (!(state.enclosures[this._en.enc] || {}).unlocked) this._en.enc = 0;   // bassin choisi toujours ouvert
    if (page === 'reserve') container.innerHTML = `<div class="panel">${back(`📦 Réserve (${GameEngine.getReserveSpecimens().length})`)}<div id="reserve-panel">${this.reserveInnerHtml(true)}</div></div>`;
    else if (page === 'upg') container.innerHTML = `<div class="panel">${back('🔬 Améliorations')}${this._enUpgHtml()}</div>`;
    else container.innerHTML = this._enHubHtml();
    Vivarium.mount();   // sans effet (et arrête l'animation) hors écran de bassin : pas de scène à animer
  },

  _enHubHtml() {
    const U = this._enUpgState(), total = GameEngine.getReserveSpecimens().length, cur = state.enclosures[this._en.enc];
    const tabs = state.enclosures.filter(e => e.unlocked).map(e => {
      const n = e.slots.filter(Boolean).length;
      return `<button class="en-pill ${e.id === cur.id ? 'on' : ''} ${e.unstable ? 'unstable' : ''}" data-action="en-page" data-page="hub" data-enc="${e.id}" aria-pressed="${e.id === cur.id}" aria-label="Bassin ${e.id + 1}"><strong>${e.unstable ? '⚠️' : ''}B${e.id + 1}</strong><small>${n}/${e.slots.length}</small></button>`;
    }).join('');
    return `<div class="panel">
      <div class="panel-header en-head"><div class="panel-title">🏝️ ${cur.name} ${this.tipBtn('enclosures')}</div>${this.companionMapHtml(true)}</div>
      ${state.enclosures.filter(e => e.unlocked).length > 1 ? `<div class="en-pills">${tabs}</div>` : ''}
      <div class="en-scene">${this.reservoirHtml()}<div class="cos-wrap">${Vivarium.sceneHtml(cur.id)}${this.cosmDecorHtml(cur.id)}</div></div>
      ${this._enSlotsHtml(cur)}
      <div class="en-bar">
        <button class="btn btn-lg en-btn" data-action="en-page" data-page="reserve">📦 Réserve <strong>(${total})</strong></button>
        <button class="btn btn-lg en-btn btn-purple" data-action="en-page" data-page="upg">🔬 Améliorations${U.any ? '<span class="en-dot"></span>' : ''}</button>
      </div></div>`;
  },

  // Les 3 places du bassin (compactes), sa production et sa synergie
  _enSlotsHtml(enc) {
    const stats = GameEngine.computeEnclosureStats(enc);
    const slotsHtml = enc.slots.map(uid => {
      if (!uid) return `<div class="slot-box empty-clickable en-slot" data-action="quick-fill" data-enc="${enc.id}"><span class="en-plus">＋</span><small>Libre</small></div>`;
      const sp = state.specimens[uid], def = SPECIES[sp.speciesId];
      const it = GameEngine.itemOf(uid), od = it && MARKET_DATA.OBJECTS[it.kind];
      return `<div class="slot-box filled en-slot ${sp.chromatic ? 'chromatic-card' : ''}">
          ${it || GameEngine.itemsOpen() ? `<button class="en-item t${it ? it.lvl : 0}" data-action="item-open" data-uid="${uid}" aria-label="${it ? `${od.name} niveau ${it.lvl} : changer` : 'Équiper un objet'}">${it ? od.icon : '🎒'}</button>` : ''}
          <button class="slot-remove-btn" data-action="remove-specimen" data-uid="${uid}" title="Envoyer en réserve">×</button>
          <div class="creature-svg-sm">${Art.species(def.id, sp.chromatic)}${this.cosmPetHtml(uid)}</div>
          <small class="en-rate">+${Utils.formatRate(Utils.specimenRate(def, sp.chromatic, sp.stars) * GameEngine.itemMult(uid, 'prod'))}/s${sp.chromatic ? ' 🌈' : ''}${GameEngine.arenaOpen() ? ` · N${GameEngine.levelOf(sp)}` : ''}</small><span class="res-stars">${this.starsHtml(GameEngine.starsOf(sp))}</span></div>`;
    }).join('');
    const info = `<strong style="color:#2ef2e0;">+${stats.finalProd.toFixed(1).replace(/\.0$/, '')} ✦/s</strong> · ${stats.activeSynergy
      ? `✨ ${stats.activeSynergy.name} <strong style="color:#2ef2e0;">+${Math.round(stats.synBonus * 100)}%</strong>`
      : '<span style="color:var(--text-muted);">💡 2 types différents = +25 %</span>'}${stats.chromaAura > 0 ? ` · 🌈 +${Math.round(stats.chromaAura * 100)}%` : ''}`;
    return `${enc.unstable ? `<div class="unstable-alert en-unstable"><span>⚠️ <strong>ADN instable</strong> ${this.tipBtn('instability')}</span>
          <button class="btn btn-sm btn-danger" data-action="stabilize" data-enc="${enc.id}">🧬 Stabiliser (10s)</button></div>` : ''}
      <div class="enclosure-slots en-slots">${slotsHtml}</div>
      <div class="en-info">${info}</div>`;
  },

  _enUpgHtml() {
    const U = this._enUpgState(), enc = U.nextEnc;
    const unlock = enc ? `<button class="btn upgrade-pill-btn" data-action="unlock-enclosure" data-enc="${enc.id}" ${U.canEnc ? '' : 'disabled'}>
        <span>🔓 Débloquer ${enc.name} (+3 places)</span><strong>${Utils.formatNum(CONFIG.ENCLOSURE_COSTS[enc.id])} ✦</strong></button>${this.reqHtml('enclosure', enc.id)}`
      : '<span class="biome-pill">🏝️ Tous les enclos sont débloqués</span>';
    const boost = U.boostCost !== undefined ? `<button class="btn upgrade-pill-btn btn-purple" data-action="buy-lab-boost" ${U.canBoost ? '' : 'disabled'}>
        <span>🔬 Amplificateur Labo Niv.${state.labBoostLevel + 1} (+20% prod. globale)</span><strong>${Utils.formatNum(U.boostCost)} ✦</strong></button>${this.reqHtml('boost', state.labBoostLevel)}`
      : '<span class="biome-pill">🔬 Amplificateur au niveau MAX (+80%)</span>';
    return `<div class="upgrades-row en-upg">${unlock}${boost}</div>`;
  }
});
