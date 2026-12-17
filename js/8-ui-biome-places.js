/* ==========================================================================
   [8. UI - LIEUX DES BIOMES]
   Scène du Volcan façon Village (onglet `volcano`, #tab-volcano) : la Pierre (ouvre le hub : Gardien, message, fin)
   et l'Observatoire (longue-vue : panorama de l'île vue du sommet). Vue courante : UI._vol = 'scene' | 'pano'.
   Aucune règle ici ; les décors sont dans js/2-biome-art.js (BiomeArt).
   ========================================================================== */
Object.assign(UI, {
  _vol: 'scene',

  volcanoHtml() {
    const A = BiomeArt, pending = this.placeInfo('volcano').badge > 0;
    const info = { stone: { pulse: pending, sub: pending ? '⚔️ Gardien' : '', badge: pending ? 1 : 0 }, scope: { pulse: false, sub: '', badge: 0 } };
    const spots = Object.keys(A.VOLCANO).map(id => {
      const h = A.VOLCANO[id], i = info[id];
      return `<button class="vil-house ${i.pulse ? 'pulse' : ''}" data-action="volcano" data-do="${id}" data-house="${id}" aria-label="${h.label}" style="left:${h.left}%;top:${h.top}%;width:${h.w}%;">
        ${A.volcanoHouse(id, i)}
        ${i.badge > 0 ? `<span class="map-badge vil-badge">${i.badge}</span>` : ''}
        <span class="vil-label">${h.icon} ${h.label}${i.sub ? `<small>${i.sub}</small>` : ''}</span>
      </button>`;
    }).join('');
    return `<div class="vil-full"><div class="vil-scene vol-scene">${A.sceneArt('volcano', A.volcanoScene())}${spots}</div></div>`;
  },

  // Lieux visibles dans un panorama (les autres restent dans la brume)
  _panoOpen() {
    return { village: !!state.unlocked.market || state.teacherMode, lagoon: true, forest: GameEngine.biomeOpen('forest'), plain: GameEngine.biomeOpen('plain'), arena: GameEngine.arenaOpen(), volcano: GameEngine.volcanoOpen() };
  },
  _panoNames: { village: 'Village', lagoon: 'Lagon', forest: 'Forêt', plain: 'Plaine', arena: 'Arène', volcano: 'Caldeira' },

  panoramaHtml() {
    return `<button class="btn btn-sm btn-ghost vil-back" data-action="volcano" data-do="back" aria-label="Retour à la caldeira">← Caldeira</button>
      <div class="panel pano-panel"><div class="panel-title">🔭 Vue depuis l’Observatoire</div>
        ${BiomeArt.panoramaSvg(this._panoOpen(), this._panoNames)}
        <p class="pano-note">Tu regardes vers le <strong>sud</strong>, depuis la crête. L’<strong>est</strong> (E) est à ta gauche et l’<strong>ouest</strong> (O) à ta droite. Prends le temps d’admirer l’île : sauras-tu reconnaître les lieux ?</p></div>`;
  },

  renderVolcano() {
    const c = document.getElementById('tab-volcano');
    if (!c) return;
    c.innerHTML = this._vol === 'pano' ? this.panoramaHtml() : this.volcanoHtml();
  },

  volcanoAction(d) {
    if (d.do === 'stone') { this.openMeteorModal(); return; }
    this._vol = d.do === 'scope' ? 'pano' : 'scene';
    this.markDirty(['volcano']);
    this.renderDirty();
    window.scrollTo(0, 0);
  }
});

Object.assign(UI, {
  // Vue de chaque biome à scène : 'scene' | 'nests' | 'boss' | 'camp' / 'farm' | 'vigie' (nids et boss = les deux moitiés de l'écran Zone, dans js/8-ui-biome.js)
  _zv: { forest: 'scene', plain: 'scene', lagoon: 'scene' },

  zoneBackHtml(id) {
    return `<button class="btn btn-sm btn-ghost vil-back" data-action="${id}" data-do="back" aria-label="Retour à la scène">← ${BIOMES[id].short}</button>`;
  },

  forestHtml() {
    const A = BiomeArt, boss = GameEngine.canChallengeBoss('forest') && !state.bosses.forest, campNew = GameEngine.campOpen() && !GameEngine.campDone();
    const info = { banian: { pulse: boss, badge: boss ? 1 : 0, sub: boss ? '⚔️ Boss prêt' : state.bosses.forest ? '🌰 Graine' : '' }, nests: {}, camp: { pulse: campNew, badge: campNew ? 1 : 0, sub: campNew ? '📐 Plan du jour' : '' }, ladder: { sub: GameEngine.vigieOpen('forest') ? '' : '🔒 Fermée' } };
    const spots = Object.keys(A.FOREST).map(id => {
      const h = A.FOREST[id], i = info[id];
      return `<button class="vil-house ${i.pulse ? 'pulse' : ''}" data-action="forest" data-do="${id}" data-house="${id}" aria-label="${h.label}" style="left:${h.left}%;top:${h.top}%;width:${h.w}%;">
        ${A.forestHouse(id, i)}
        ${i.badge > 0 ? `<span class="map-badge vil-badge">${i.badge}</span>` : ''}
        <span class="vil-label">${h.icon} ${h.label}${i.sub ? `<small>${i.sub}</small>` : ''}</span>
      </button>`;
    }).join('');
    return `<div class="vil-full"><div class="vil-scene vol-scene">${A.sceneArt('forest', A.forestScene())}${spots}</div></div>`;
  },

  vigieHtml() {
    return `${this.zoneBackHtml('forest')}
      <div class="panel pano-panel"><div class="panel-title">🪜 Vue depuis la canopée</div>
        ${BiomeArt.panoramaSvg(this._panoOpen(), this._panoNames, { origin: 'forest', facing: 'E' })}
        <p class="pano-note">Tu regardes vers l’<strong>est</strong>, depuis la plateforme. Le <strong>nord</strong> (N) est à ta gauche et le <strong>sud</strong> (S) à ta droite. Prends le temps d’admirer l’île : sauras-tu reconnaître les lieux ?</p></div>`;
  },

  plainHtml() {
    const A = BiomeArt, boss = GameEngine.canChallengeBoss('plain') && !state.bosses.plain, farmNew = GameEngine.farmOpen() && !GameEngine.farmDone();
    const info = { torea: { pulse: boss, badge: boss ? 1 : 0, sub: boss ? '⚔️ Boss prêt' : state.bosses.plain ? '🌾 Graine' : '' }, grass: {}, farm: { pulse: farmNew, badge: farmNew ? 1 : 0, sub: farmNew ? '📐 Champ du jour' : '' }, mill: { sub: GameEngine.vigieOpen('plain') ? '' : '🔒 Fermé' } };
    const spots = Object.keys(A.PLAIN).map(id => {
      const h = A.PLAIN[id], i = info[id];
      return `<button class="vil-house ${i.pulse ? 'pulse' : ''}" data-action="plain" data-do="${id}" data-house="${id}" aria-label="${h.label}" style="left:${h.left}%;top:${h.top}%;width:${h.w}%;">
        ${A.plainHouse(id, i)}
        ${i.badge > 0 ? `<span class="map-badge vil-badge">${i.badge}</span>` : ''}
        <span class="vil-label">${h.icon} ${h.label}${i.sub ? `<small>${i.sub}</small>` : ''}</span>
      </button>`;
    }).join('');
    return `<div class="vil-full"><div class="vil-scene vol-scene">${A.sceneArt('plain', A.plainScene())}${spots}</div></div>`;
  },

  plainVigieHtml() {
    return `${this.zoneBackHtml('plain')}
      <div class="panel pano-panel"><div class="panel-title">🌬️ Vue depuis le moulin</div>
        ${BiomeArt.panoramaSvg(this._panoOpen(), this._panoNames, { origin: 'plain', facing: 'W' })}
        <p class="pano-note">Tu regardes vers l’<strong>ouest</strong>, depuis la butte. Le <strong>sud</strong> (S) est à ta gauche et le <strong>nord</strong> (N) à ta droite. Prends le temps d’admirer l’île : sauras-tu reconnaître les lieux ?</p></div>`;
  },

  renderPlain(c) {
    if (this._zv.plain === 'farm') c.innerHTML = `${this.zoneBackHtml('plain')}${this.farmHtml()}`;
    else if (this._zv.plain === 'vigie') c.innerHTML = this.plainVigieHtml();
    else c.innerHTML = this.plainHtml();
  },

  plainAction(d) {
    if (d.do === 'dq-pick') return this._dqPick('farm', +d.i);
    if (d.do === 'dq-next') return this._dqNext('farm');
    const view = { torea: 'boss', grass: 'nests', farm: 'farm', mill: 'vigie' }[d.do] || 'scene';
    if (!this._vigieGuard(view, 'plain')) return;
    if (view === 'farm') { if (!GameEngine.farmOpen()) return; this._farmStart(); }
    this._zv.plain = view;
    this.markDirty(['biome']);
    this.renderDirty();
    window.scrollTo(0, 0);
  },

  lagoonHtml() {
    const A = BiomeArt, boss = GameEngine.canChallengeBoss('lagoon') && !state.bosses.lagoon, fishNew = !GameEngine.fishDone();
    const info = { tohora: { pulse: boss, badge: boss ? 1 : 0, sub: boss ? '⚔️ Boss prêt' : state.bosses.lagoon ? '🪸 Germe' : '' }, reef: {}, port: { pulse: fishNew, badge: fishNew ? 1 : 0, sub: fishNew ? '🎣 Pêche du jour' : '' }, light: { sub: GameEngine.vigieOpen('lagoon') ? '' : '🔒 Éteint' } };
    const spots = Object.keys(A.LAGOON).map(id => {
      const h = A.LAGOON[id], i = info[id];
      return `<button class="vil-house ${i.pulse ? 'pulse' : ''}" data-action="lagoon" data-do="${id}" data-house="${id}" aria-label="${h.label}" style="left:${h.left}%;top:${h.top}%;width:${h.w}%;">
        ${A.lagoonHouse(id, i)}
        ${i.badge > 0 ? `<span class="map-badge vil-badge">${i.badge}</span>` : ''}
        <span class="vil-label">${h.icon} ${h.label}${i.sub ? `<small>${i.sub}</small>` : ''}</span>
      </button>`;
    }).join('');
    return `<div class="vil-full"><div class="vil-scene vol-scene">${A.sceneArt('lagoon', A.lagoonScene())}${spots}</div></div>`;
  },

  lagoonVigieHtml() {
    return `${this.zoneBackHtml('lagoon')}
      <div class="panel pano-panel"><div class="panel-title">🗼 Vue depuis le phare</div>
        ${BiomeArt.panoramaSvg(this._panoOpen(), this._panoNames, { origin: 'lagoon', facing: 'N' })}
        <p class="pano-note">Tu regardes vers le <strong>nord</strong>, depuis le phare. L’<strong>ouest</strong> (O) est à ta gauche et l’<strong>est</strong> (E) à ta droite. Prends le temps d’admirer l’île : sauras-tu reconnaître les lieux ?</p></div>`;
  },

  renderLagoon(c) {
    if (this._zv.lagoon === 'fish') c.innerHTML = `${this.zoneBackHtml('lagoon')}${this.fishHtml()}`;
    else if (this._zv.lagoon === 'vigie') c.innerHTML = this.lagoonVigieHtml();
    else c.innerHTML = this.lagoonHtml();
  },

  // Vigie fermée tant que le boss du biome n'est pas apaisé : message de Tiki, on reste sur la scène
  _vigieGuard(view, biome) {
    if (view !== 'vigie' || GameEngine.vigieOpen(biome)) return true;
    const boss = BIOMES[biome].boss.short, msg = { lagoon: `🗼 Le phare est éteint. Apaise ${boss} pour le rallumer !`, forest: `🪜 La plateforme est fermée. Apaise ${boss} pour y monter !`, plain: `🌬️ Le moulin est à l’arrêt. Apaise ${boss} pour monter sur la butte !` }[biome];
    this.showToast(msg, 'cyan');
    return false;
  },

  lagoonAction(d) {
    if (d.do === 'dq-pick') return this._dqPick('fish', +d.i);
    if (d.do === 'dq-next') return this._dqNext('fish');
    const view = { tohora: 'boss', reef: 'nests', port: 'fish', light: 'vigie' }[d.do] || 'scene';
    if (!this._vigieGuard(view, 'lagoon')) return;
    if (view === 'fish') this._fishStart();
    this._zv.lagoon = view;
    this.markDirty(['biome']);
    this.renderDirty();
    window.scrollTo(0, 0);
  },

  renderForest(c) {
    if (this._zv.forest === 'camp') c.innerHTML = `${this.zoneBackHtml('forest')}${this.campHtml()}`;
    else if (this._zv.forest === 'vigie') c.innerHTML = this.vigieHtml();
    else c.innerHTML = this.forestHtml();
  },

  forestAction(d) {
    if (d.do === 'dq-pick') return this._dqPick('camp', +d.i);
    if (d.do === 'dq-next') return this._dqNext('camp');
    const view = { banian: 'boss', nests: 'nests', camp: 'camp', ladder: 'vigie' }[d.do] || 'scene';
    if (!this._vigieGuard(view, 'forest')) return;
    if (view === 'camp') this._campStart();
    if (view === 'camp' && !GameEngine.campOpen()) return;
    this._zv.forest = view;
    this.markDirty(['biome']);
    this.renderDirty();
    window.scrollTo(0, 0);
  }
});
