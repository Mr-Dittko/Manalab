/* ==========================================================================
   [8. UI - FUSION : ACCUEIL EN SCÈNE]
   Plus de long écran : un accueil « laboratoire » (deux cuves + 2 entrées) et des sous-pages courtes (UI._fu.page) :
   simple (grille des doublons en réserve), sheet (fiche d'une espèce : chances, Sûre / Risquée, Recyclage),
   cross (une recette de croisement par écran, ◀ ▶). Les chances ne sont affichées que dans la fiche.
   Aucune règle ici : tout vient de GameEngine (getFusableGroups, fusionPool, getCrossFusions…).
   ========================================================================== */
Object.assign(UI, {
  _fu: { page: 'hub', species: null, ci: 0 },

  // Navigation (data-action="fu-page" data-page="hub|simple|sheet|cross" [data-species])
  fuPage(page, species) {
    this._fu.page = ['simple', 'sheet', 'cross'].includes(page) ? page : 'hub';
    if (species) this._fu.species = species;
    this.renderFusion();
    this.dirty.fusion = false;
  },

  // Recette de croisement précédente / suivante (data-action="fu-cross" data-d="-1|1")
  fuCross(d) {
    this._fu.ci += Number(d) || 0;
    this.renderFusion();
    this.dirty.fusion = false;
  },

  _fuData() {
    const groups = GameEngine.getFusableGroups(), cross = GameEngine.getCrossFusions();
    const ready = groups.filter(g => !this.fusionBlocked(g.speciesDef, g.stars));
    return { groups, cross, ready, crossReady: cross.filter(c => c.canSafe || c.canRisky) };
  },

  renderFusion() {
    const container = document.getElementById('tab-fusion'), D = this._fuData(), F = this._fu;
    const back = (title, to) => `<div class="panel-header inc-head"><button class="btn btn-sm btn-ghost ah-back" data-action="fu-page" data-page="${to}">← ${to === 'hub' ? 'Labo' : 'Fusions'}</button><div class="panel-title">${title}</div></div>`;
    const sheetGroup = D.groups.find(g => g.key === F.species);
    if (F.page === 'sheet' && !sheetGroup) F.page = 'simple';   // l'espèce n'a plus de doublon (fusion faite, recyclage…)
    if (F.page === 'cross' && !D.cross.length) F.page = 'hub';
    if (F.page === 'simple') container.innerHTML = `<div class="panel">${back('🧬 Fusion simple ' + this.tipBtn('fusion'), 'hub')}${this._fuGridHtml(D)}</div>`;
    else if (F.page === 'sheet') container.innerHTML = `<div class="panel">${back(sheetGroup.speciesDef.name, 'simple')}${this._fuSheetHtml(sheetGroup)}</div>`;
    else if (F.page === 'cross') {
      F.ci = Math.max(0, Math.min(D.cross.length - 1, F.ci));
      container.innerHTML = `<div class="panel">${back('🧪 Croisements', 'hub')}${this._fuCrossHtml(D.cross, F.ci)}</div>`;
    } else { container.innerHTML = this._fuHubHtml(D); this._fhFit(container.querySelector('.fh-scene')); }
  },

  // Vignette d'une espèce (créature, ×N, rareté → rareté suivante)
  _fuTileHtml(g) {
    const def = g.speciesDef, up = g.stars < CONFIG.STARS.MAX, next = GameEngine.fusionPool(def).targetRarity, ok = !this.fusionBlocked(def, g.stars);
    return `<button type="button" class="dex-tile res-tile rar-b-${def.rarity} ${ok ? '' : 'fu-final'}" data-action="fu-page" data-page="sheet" data-species="${g.key}" aria-label="${def.name} ${g.stars} étoile${g.stars > 1 ? 's' : ''} ×${g.list.length}">
      <span class="dex-tile-art">${Art.species(def.id, false)}</span><span class="dex-tile-name">${def.name}</span>
      <span class="res-tile-rate">${up ? this.starsHtml(g.stars + 1).replace('class="stars', 'class="stars next') : ok ? (next ? '→ ' + CONFIG.RARITY_LABELS[next] : '') : '⭐ ♻️ recycler'}</span><span class="res-count">×${g.list.length}</span><span class="res-stars">${this.starsHtml(g.stars)}</span></button>`;
  },

  _fuGridHtml(D) {
    return `<div class="dex-grid res-grid">${D.groups.map(g => this._fuTileHtml(g)).join('')}</div>`;
  },

  // Fiche d'une espèce : chances, Fusion Sûre / Risquée, recyclage des formes finales
  _fuSheetHtml(g) {
    const def = g.speciesDef, fp = GameEngine.fusionPool(def), blocked = this.fusionBlocked(def, g.stars), up = g.stars < CONFIG.STARS.MAX;
    const canSafe = !blocked && g.list.length >= CONFIG.FUSION_SAFE_COUNT;
    return `<div class="fu-sheet">
      <div class="fu-head"><div class="creature-svg-md">${Art.species(def.id, false)}</div><div>
        <div style="font-size:0.82rem;color:var(--text-muted);">En réserve : <strong style="color:#fff;">×${g.list.length}</strong></div>
        <div style="margin-top:4px;display:flex;align-items:center;gap:6px;">${this.starsHtml(g.stars)}<span class="rarity-pill rar-${def.rarity}">${CONFIG.RARITY_LABELS[def.rarity]}</span>
          ${!up && fp.targetRarity ? `<span>→</span><span class="rarity-pill rar-${fp.targetRarity}">${CONFIG.RARITY_LABELS[fp.targetRarity]}</span>` : ''}</div></div></div>
      ${this.fusionOddsHtml(def, g.stars)}
      ${!up && fp.final ? '' : `<div class="fu-btns">
        <button class="btn btn-primary" data-action="fuse" data-species="${def.id}" data-stars="${g.stars}" data-mode="safe" ${canSafe ? '' : 'disabled'}>🛡️ Fusion Sûre : 3 identiques (100 %)</button>
        <button class="btn btn-purple" data-action="fuse" data-species="${def.id}" data-stars="${g.stars}" data-mode="risky" ${blocked ? 'disabled' : ''}>🎲 Fusion Risquée : 2 identiques (65 % / 35 % de perte)</button></div>`}</div>`;
  },

  // Une recette de croisement : A + B = hybride, avec ◀ ▶ pour changer de recette
  _fuCrossHtml(list, i) {
    const c = list[i], r = c.recipe, A = SPECIES[r.a], B = SPECIES[r.b], H = c.resultDef;
    const par = (d, n) => `<div class="cross-parent"><div class="creature-svg-sm">${Art.species(d.id, false)}</div><div class="cross-name">${d.name}<br><small>×${n}</small></div></div>`;
    return `<div class="fu-cross">
      <div class="fu-nav"><button class="btn btn-sm btn-ghost" data-action="fu-cross" data-d="-1" ${i <= 0 ? 'disabled' : ''} aria-label="Recette précédente">◀</button><span>Recette ${i + 1} / ${list.length}</span><button class="btn btn-sm btn-ghost" data-action="fu-cross" data-d="1" ${i >= list.length - 1 ? 'disabled' : ''} aria-label="Recette suivante">▶</button></div>
      <div class="cross-row">${par(A, c.haveA)}<div class="cross-plus">+</div>${par(B, c.haveB)}<div class="cross-plus">=</div>
        <div class="cross-parent ${c.resultKnown ? '' : 'mystery'}"><div class="creature-svg-sm">${Art.species(H.id, false)}</div><div class="cross-name">${c.resultKnown ? H.name : 'Hybride inconnu'}<br><small>${CONFIG.RARITY_LABELS[H.rarity]} • ${H.type}</small></div></div></div>
      <div class="fu-btns">
        <button class="btn btn-primary" data-action="fuse-cross" data-recipe="${r.id}" data-mode="safe" ${c.canSafe ? '' : 'disabled'}>🛡️ Sûr : ${CONFIG.FUSION_CROSS_SAFE_COUNT} exemplaires dont 1 de chaque (100 %)</button>
        <button class="btn btn-purple" data-action="fuse-cross" data-recipe="${r.id}" data-mode="risky" ${c.canRisky ? '' : 'disabled'}>🎲 Risqué : 1 de chaque (65 % / 35 % de perte)</button></div></div>`;
  },

  // Accueil : laboratoire, deux cuves (la fusion prête, sinon vides) et deux entrées
  _fuHubHtml(D) {
    const feat = D.ready[0], cr = D.crossReady[0];
    const A = feat ? feat.speciesDef.id : cr ? cr.recipe.a : null, B = feat ? feat.speciesDef.id : cr ? cr.recipe.b : null;
    const vat = (id, side) => `<div class="fh-vat ${side} ${id ? 'on' : ''}">${id ? Art.species(id, false) : '<span class="fh-q">?</span>'}</div>`;
    const counts = {};
    Object.values(state.specimens).forEach(sp => { const k = sp.speciesId + ':' + GameEngine.starsOf(sp); counts[k] = (counts[k] || 0) + 1; });
    const placed = [...new Set(Object.entries(counts).filter(([k, n]) => n >= 2 && !D.groups.some(g => g.key === k)).map(([k]) => SPECIES[k.split(':')[0]].name))];
    const msg = D.groups.length || D.cross.length ? '' : `Il te faut au moins <strong>2 créatures identiques (même espèce, même nombre d’étoiles) en réserve</strong> pour fusionner.${placed.length ? `<br>💡 Tes doublons de <strong>${placed.join(', ')}</strong> sont en enclos : retire-les vers la réserve.` : ''}`;
    return `<div class="panel">
      <div class="panel-header"><div class="panel-title">🧬 Fusion ${this.tipBtn('fusion')}</div></div>
      <div class="ih-scene fh-scene">
        <img class="ah-bg" src="img/fusion/fusion_labo.webp" alt="" draggable="false" decoding="async" onerror="this.remove()">
        <div class="ah-shade"></div>
        <div class="fh-stage">${vat(A, 'a')}<span class="fh-plus">＋</span>${vat(B, 'b')}</div>
        ${msg ? `<div class="fh-msg">${msg}</div>` : ''}
        <div class="fh-bar">
          <button class="btn btn-lg btn-gold fh-btn" data-action="fu-page" data-page="simple" ${D.groups.length ? '' : 'disabled'}>🧬 Fusion simple<small>${D.ready.length ? D.ready.length + ' prête' + (D.ready.length > 1 ? 's' : '') : D.groups.length ? 'formes finales : recyclage' : 'aucun doublon'}</small>${D.ready.length ? '<span class="en-dot"></span>' : ''}</button>
          <button class="btn btn-lg btn-purple fh-btn" data-action="fu-page" data-page="cross" ${D.cross.length ? '' : 'disabled'}>🧪 Croisements<small>${D.crossReady.length ? D.crossReady.length + ' possible' + (D.crossReady.length > 1 ? 's' : '') : D.cross.length ? 'il manque des créatures' : 'pas encore de recette'}</small>${D.crossReady.length ? '<span class="en-dot"></span>' : ''}</button>
        </div>
      </div></div>`;
  },

  // Cadre le décor : l'image du labo (1080×1680) est affichée en « cover » ; on donne au repère des cuves la taille exacte de l'image affichée
  // (en pixels, sans dépendre des unités de conteneur) et on le recalcule si l'écran change de taille.
  _fhFit(scene) {
    if (!scene) return;
    const fit = () => {
      const st = scene.querySelector('.fh-stage'); if (!st || !scene.isConnected) return;
      const W = scene.clientWidth, H = scene.clientHeight, k = Math.max(W / 1080, H / 1680);
      if (!W || !H) return;
      st.style.width = Math.round(1080 * k) + 'px'; st.style.height = Math.round(1680 * k) + 'px';
    };
    fit();
    if (!this._fhResize) { this._fhResize = () => this._fhFit(document.querySelector('.fh-scene, .fx-lab')); window.addEventListener('resize', this._fhResize); }
  }
});
