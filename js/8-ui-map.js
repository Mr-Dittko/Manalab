/* ==========================================================================
   [8. UI - CARTE]
   Écran principal : la carte de l'île de Fenua. Chaque lieu regroupe une partie
   du jeu (la barre du bas = la base : Œufs, Enclos, Exercices, Fusion ; Village : Marché ;
   Forêt, Plaine : Zone ; Volcan : Gardien, fins). Aucune règle de jeu ici : navigation et lecture de `state`.
   ========================================================================== */
Object.assign(UI, {
  // Onglet -> lieu (sert à n'afficher que la navigation du lieu courant)
  SUB_TABS: ['biome', 'market', 'volcano'], // écrans de la carte (la Zone d'un biome) : le bouton Carte reste allumé (l'Arène est un écran à part, avec sa flèche ←)
  isSubTab(tab) { return this.SUB_TABS.includes(tab); },
  PLACE_OF: { map: 'map', arena: 'arena', market: 'village', volcano: 'volcano', enclosures: 'lab', biome: 'lagoon', incubator: 'lab', exercises: 'lab', fusion: 'lab', manadex: 'lab', journal: 'lab' },
  lastLabTab: null,
  viewBiome: 'lagoon', // biome affiché dans l'onglet Zone (change seulement via la carte)
  _mapSig: '',

  PLACES: [
    { id: 'village', icon: '🛖', label: 'Village' },
    { id: 'lagoon', icon: '🏝️', label: 'Lagon' },
    { id: 'forest', icon: '🌿', label: 'Forêt' },
    { id: 'plain', icon: '⛰️', label: 'Plaine' },
    { id: 'arena', icon: '🏟️', label: 'Arène' },
    { id: 'volcano', icon: '🌋', label: 'Caldeira' }
  ],

  // Onglet (ou cible de mission « biome:forest ») -> lieu
  placeOfTab(tab) {
    if (tab === 'guardian' || tab === 'volcano') return 'volcano';
    if (tab && tab.startsWith('biome:')) return tab.split(':')[1];
    return this.PLACE_OF[tab] || null;
  },

  // Lieu actuellement affiché (l'onglet Zone suit le biome visité)
  currentPlace() { return this.activeTab === 'biome' ? this.viewBiome : (this.PLACE_OF[this.activeTab] || 'lab'); },

  // Appelé à chaque changement d'onglet : lieu courant pour le CSS
  applyPlace(tabName) {
    const place = tabName === 'biome' ? this.viewBiome : (this.PLACE_OF[tabName] || 'lab');
    document.documentElement.dataset.place = place;
  },

  // État d'un lieu : open | locked | done, et pastille d'alerte
  placeInfo(id) {
    const readyEggs = state.incubators.filter(i => i.unlocked && i.egg && i.egg.remainingSec <= 0).length;
    switch (id) {
      case 'arena': return { status: GameEngine.arenaOpen() ? 'open' : 'locked', badge: 0, sub: GameEngine.arenaOpen() ? '' : CONFIG.PROGRESSION.arena.short };
      case 'village': return { status: state.unlocked.market ? 'open' : 'locked', badge: (GameEngine.marketSaleIsNew() ? 1 : 0) + (state.unlocked.market && GameEngine.kitchenHungry().length ? 1 : 0), sub: !state.unlocked.market ? '🔒' : GameEngine.kitchenHungry().length ? '🍳 Faim' : '' };
      case 'lagoon': {
        const boss = !state.bosses.lagoon && GameEngine.canChallengeBoss('lagoon') ? 1 : 0;
        return { status: 'open', badge: boss, sub: state.bosses.lagoon ? BIOMES.lagoon.germ.icon + ' Germe' : (boss ? '⚔️ Boss prêt' : '') };
      }
      case 'forest':
      case 'plain': {
        const open = GameEngine.biomeOpen(id), route = GameEngine.travelPending() === id;   // route : boss précédent vaincu, Traversée à faire
        const boss = open && !state.bosses[id] && GameEngine.canChallengeBoss(id) ? 1 : 0;
        return { status: !open ? 'locked' : (state.bosses[id] ? 'done' : 'open'), badge: route ? 1 : boss, sub: route ? '🧭 Route à tracer' : state.bosses[id] ? BIOMES[id].germ.icon + ' Germe' : (boss ? '⚔️ Boss prêt' : '') };
      }
      case 'volcano': {
        const e = state.ending, n = GameEngine.germCount();
        if (GameEngine.travelPending() === 'volcano') return { status: 'locked', badge: 1, sub: '🧭 Route à tracer' };
        const open = GameEngine.volcanoOpen();
        const pending = open && (GameEngine.canChallengeGuardian() && !state.guardianDefeated ? 1 : 0);
        return { status: e.choice ? 'done' : (open ? 'open' : 'locked'), badge: pending, sub: open ? '' : `🔒 ${n}/${BIOME_ORDER.length} germes` };
      }
      default: return { status: 'open', badge: 0 };
    }
  },

  goToPlace(id) {
    const info = this.placeInfo(id);
    if (id === 'village') {
      this._vil = 'square';   // on arrive toujours sur la place du village
      this.goToTab('market');
    } else if (id === 'lagoon') {
      this.viewBiome = 'lagoon'; this._zv.lagoon = 'scene'; this.switchTab('biome');
    } else if (GameEngine.travelPending() === id) {
      this.openTravel(id);   // lieu débloqué par son boss : la Traversée l'ouvre
    } else if (id === 'volcano') {
      this.goToTab('guardian');
    } else if (id === 'arena') {
      this._ar.boss = null; this._ar.view = 'prep'; this._ar.fight = null; this._ar.foes = null; // l'Arène normale (pas un combat de boss)
      this.goToTab('arena');
    } else if (info.status === 'locked') {
      this.showToast('🔒 Apaise d’abord le boss du biome précédent.', 'cyan');
    } else {
      GameEngine.setBiome(id);
      this.viewBiome = id;
      if (this._zv[id]) this._zv[id] = 'scene';   // on arrive dans la scène du biome
      this.switchTab('biome');
    }
  },

  mapSignature() {
    const ids = this.PLACES.map(p => { const i = this.placeInfo(p.id); return `${i.status}${i.badge}`; });
    ids.push(`k${Object.values(this.mapColorLevels()).join('')}${state.guardianDefeated ? 'g' : ''}`);
    const m = GameEngine.getMission();
    const sp = GameEngine.companionSpecimen();
    return ids.join('|') + `|c${sp ? sp.speciesId + (sp.nick || '') : ''}${GameEngine.companionQuest() ? 'q' : ''}${GameEngine.companionReadyCount()}` + `|t${GameEngine.travelPending()}|z${GameEngine.treasureGridOpen() ? 1 : 0}${state.treasure.cur ? 1 : 0}` + (m ? this.placeOfTab(m.tab) : '');
  },

  // Couleurs de l'île : grise au départ, elle reprend ses couleurs zone après zone (ouverte = pâle, gardien apaisé = pleine)
  mapColorLevels() {
    const calmed = id => id === 'volcano' ? !!state.guardianDefeated : !!state.bosses[id];
    const lv = { village: 1 };
    ['lagoon', 'forest', 'plain', 'volcano'].forEach(id => { lv[id] = calmed(id) ? 1 : (this.placeInfo(id).status === 'locked' ? 0 : 0.4); });
    lv.arena = GameEngine.germCount() > 0 ? 1 : 0.4;
    return lv;
  },
  mapColorHtml() {
    const lv = this.mapColorLevels(), full = !!state.guardianDefeated || state.teacherMode;
    if (full) return '';
    return Object.keys(lv).filter(id => lv[id] > 0).map(id => {
      const p = MapArt.spotsImg[id], r = id === 'village' ? 105 : 92;
      return `<img class="map-photo map-color" src="img/carte/carte_ile.webp" alt="" draggable="false" decoding="async" aria-hidden="true"
        style="opacity:${lv[id]};--mx:${(p.x / MapArt.W * 100).toFixed(1)}%;--my:${(p.y / MapArt.H * 100).toFixed(1)}%;--mrx:${(r / MapArt.W * 100).toFixed(1)}%;--mry:${(r / MapArt.H * 100).toFixed(1)}%">`;
    }).join('');
  },

  _fogPrev: {},   // zones qui étaient fermées au dernier affichage (la brume se dissipe quand elles s'ouvrent)

  // Brume de Mana sur les zones fermées (Forêt, Plaine, Volcan) ; à l'ouverture, elle se dissipe en fondu (.lift)
  mapFogHtml() {
    return Object.keys(MapArt.FOG).map(id => {
      const locked = this.placeInfo(id).status === 'locked', lift = !locked && this._fogPrev[id];
      this._fogPrev[id] = locked;
      if (!locked && !lift) return '';
      const f = MapArt.FOG[id];
      return `<img class="map-fog${lift ? ' lift' : ''}" src="img/carte/carte_brume.webp" alt="" draggable="false" decoding="async" onerror="this.remove()" data-fog="${id}"
        style="left:${(f.x / MapArt.W * 100).toFixed(2)}%;top:${(f.y / MapArt.H * 100).toFixed(2)}%;width:${(f.w / MapArt.W * 100).toFixed(2)}%;"${lift ? ' onanimationend="this.remove()"' : ''}>`;
    }).join('');
  },

  _mapGrid: false,   // grille de carreaux affichée (la Traversée la force)

  // Grille de carreaux (1 carreau = CONFIG.TRAVEL.CELL unités du repère de la carte)
  mapGridSvg() {
    const W = MapArt.W, H = MapArt.H, C = CONFIG.TRAVEL.CELL, lines = [];
    for (let i = 1; i < W / C; i++) lines.push(`<path d="M${i * C} 0V${H}"/>`);
    for (let j = 1; j < H / C; j++) lines.push(`<path d="M0 ${j * C}H${W}"/>`);
    return `<svg class="map-svg map-grid" viewBox="0 0 ${W} ${H}" aria-hidden="true" focusable="false" xmlns="http://www.w3.org/2000/svg"><g>${lines.join('')}</g></svg>`;
  },

  // Barre d'échelle graphique (3 carreaux) ; cellCqw = largeur d'un carreau en cqw du conteneur
  mapScaleBarHtml(cellCqw, id) {
    const x = GameEngine.travelScale(id), fmt = n => String(n).replace('.', ',');
    return `<div class="map-scale" role="img" aria-label="Échelle : 1 carreau de la grille = ${fmt(x)} km" style="--cell:${cellCqw.toFixed(3)}cqw">
        <div class="ms-bar"><i></i><i></i><i></i></div>
        <div class="ms-ticks"><span>0</span><span>${fmt(x)}</span><span>${fmt(x * 2)}</span><span>${fmt(x * 3)} km</span></div>
        <small>1 carreau = ${fmt(x)} km</small>
      </div>`;
  },

  // Échelle de la carte : grille + barre en bas à droite (dans l'image, elle suit sa taille) + bouton ▦
  mapScaleHtml() {
    return `${this.mapGridSvg()}${this.mapScaleBarHtml(CONFIG.TRAVEL.CELL / MapArt.W * 100)}
      <button type="button" class="map-grid-btn${this._mapGrid ? ' on' : ''}" data-action="map-grid" aria-pressed="${this._mapGrid}" aria-label="Afficher la grille de carreaux">▦</button>`;
  },

  toggleMapGrid() {
    this._mapGrid = !this._mapGrid;
    const w = document.querySelector('.map-wrap'), b = document.querySelector('.map-grid-btn');
    if (w) w.classList.toggle('grid', this._mapGrid);
    this.treasureRefresh();
    if (b) { b.classList.toggle('on', this._mapGrid); b.setAttribute('aria-pressed', String(this._mapGrid)); }
  },

  renderMap() {
    const container = document.getElementById('tab-map');
    const open = { lagoon: true, forest: GameEngine.biomeOpen('forest'), plain: GameEngine.biomeOpen('plain'), volcano: GameEngine.volcanoOpen() };
    const spots = this.PLACES.map(p => {
      const info = this.placeInfo(p.id);
      const pos = MapArt.spots[p.id], pi = MapArt.spotsImg[p.id];
      const sub = info.sub || (info.status === 'locked' ? '🔒' : (info.status === 'done' ? '✅' : ''));
      return `<button class="map-spot ${info.status}" data-action="go-place" data-place="${p.id}" aria-label="${p.label}"
          style="--x:${(pi.x / MapArt.W * 100).toFixed(2)}%;--y:${(pi.y / MapArt.H * 100).toFixed(2)}%;--fx:${(pos.x / MapArt.W * 100).toFixed(2)}%;--fy:${(pos.y / MapArt.H * 100).toFixed(2)}%;">
        <span class="map-ic img"><img src="img/carte/${MapArt.ICON_FILE[p.id]}.webp" alt="" draggable="false" decoding="async" onerror="this.parentNode.classList.remove('img');this.replaceWith('${p.icon}')"></span>
        ${info.badge > 0 ? `<span class="map-badge">${info.badge}</span>` : ''}
        <span class="map-label">${p.label}${sub ? `<small>${sub}</small>` : ''}</span>
      </button>`;
    }).join('');

    container.innerHTML = `
      <div class="panel map-panel">
        ${this.questChipHtml()}${this.travelCardHtml()}
        <div class="map-wrap${state.guardianDefeated || state.teacherMode ? ' restored' : ''}${this._mapGrid ? ' grid' : ''}${this.treasureOn() ? ' tr-on' : ''}${state.treasure.cur ? ' tr-hunt' : ''}">${MapArt.svg(open, this.mapColorHtml())}${this.mapFogHtml()}${this.mapScaleHtml()}${this.treasureWrapHtml()}${spots}</div>
        ${this.treasurePanelHtml()}
      </div>`;
    this._mapSig = this.mapSignature();
    const mission = GameEngine.getMission();
    if (mission) this.pulseMissionTarget(mission);
  },

  // Fait pulser l'endroit à toucher : lieu sur la carte, bouton Carte, ou onglet du lieu courant
  pulseMissionTarget(mission) {
    document.querySelectorAll('.pulse').forEach(b => b.classList.remove('pulse'));
    const place = this.placeOfTab(mission.tab), base = mission.tab.split(':')[0];
    const navBtn = document.querySelector(`.nav-tab[data-tab="${base}"]`) || (base === 'manadex' ? document.getElementById('btn-manadex') : null); // ManaDex : bouton de l'en-tête
    const onSub = this.isSubTab(this.activeTab);
    let target = null;
    if (navBtn) {
      // Onglet de la barre du bas (Œufs, Exercices, Fusion, ManaDex, Carte)
      if (base !== this.activeTab) target = navBtn;
    } else if (this.activeTab === 'map') {
      target = document.querySelector(`.map-spot[data-place="${place}"]`);
    } else if (!onSub || (base === 'biome' && place !== this.currentPlace())) {
      target = document.querySelector('.nav-tab[data-tab="map"]');
    } else if (base !== this.activeTab) {
      target = document.querySelector(`.place-tab[data-target="${base}"]`);
    }
    if (target) target.classList.add('pulse');
  }
});
