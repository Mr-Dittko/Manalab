/* ==========================================================================
   [8. UI - VILLAGE]
   Le lieu « Village » est une place avec des maisons à toucher : le Marché, la Cuisine de Tiki
   la Banque (Coffre de Tiki) et le Camp d'expédition. Le Marché, la Cuisine et la Banque s'ouvrent dans leur propre
   écran (flèche ← pour revenir à la place). Aucune règle ici : tout passe par GameEngine.*.
   Onglet `market` (#tab-market), vue courante : UI._vil = 'square' | 'market' | 'kitchen' | 'bank'.
   ========================================================================== */
Object.assign(UI, {
  _vil: 'square',

  // État de chaque maison : pastille, état allumé / soldes, cadenas
  villageInfo() {
    GameEngine.bankAccrue();
    const hungry = GameEngine.kitchenHungry().length, open = GameEngine.marketOpen(), sale = GameEngine.marketSaleIsNew();
    return {
      market: { badge: sale ? 1 : 0, sale: !!GameEngine.marketSale() && open, locked: !open, sub: sale ? '🏷️ Soldes' : '' },
      kitchen: { badge: hungry, lit: hungry > 0, locked: !open, sub: hungry ? '⚡ Faim' : '' },
      bank: { badge: GameEngine.bankIsNew() ? 1 : 0, locked: !GameEngine.bankOpen(), sub: GameEngine.bankIsNew() ? '💰 Intérêts' : '' },
      forge: { badge: 0, lit: GameEngine.forgeBusy(), locked: !GameEngine.forgeOpen(), sub: GameEngine.forgeBusy() ? '🔥 Prête' : '' },
      expedition: { away: !!GameEngine.expeditionRun() && !GameEngine.expeditionReady(), badge: GameEngine.expeditionReady() ? 1 : 0, locked: !GameEngine.expeditionOpen(), sub: GameEngine.expeditionReady() ? '🎒 Retour !' : GameEngine.expeditionRun() ? '⏳ En route' : '' }
    };
  },

  villageHtml() {
    const info = this.villageInfo(), A = VillageArt, hour = new Date().getHours();
    this._vilPrev = this._vilPrev || {};   // maisons qui étaient fermées au dernier affichage : elles se révèlent quand elles s'ouvrent
    const houses = Object.keys(A.HOUSES).map(id => {
      const h = A.HOUSES[id], i = info[id], reveal = this._vilPrev[id] === true && !i.locked;
      this._vilPrev[id] = !!i.locked;
      return `<button class="vil-house ${i.locked ? 'locked' : ''} ${reveal ? 'reveal' : ''} ${i.lit ? 'pulse' : ''}" data-action="market" data-do="vil" data-id="${id}" data-house="${id}"
          aria-label="${h.label}${i.locked ? ' (fermé)' : ''}" style="left:${h.left}%;top:${h.top}%;width:${h.w}%;">
        ${A.house(id, i)}
        ${i.badge > 0 ? `<span class="map-badge vil-badge">${i.badge}</span>` : ''}${i.away ? '<span class="vil-away" aria-hidden="true">🥾</span>' : ''}
        <span class="vil-label">${h.icon} ${h.label}${i.sub ? `<small>${i.sub}</small>` : ''}</span>
      </button>`;
    }).join('');
    return `<div class="vil-full"><div class="vil-scene vil-${A.period(hour)}">${A.scene(A.period(hour))}${houses}${this.villageLifeHtml(A.period(hour))}</div></div>`;
  },

  _villageBack() {
    return `<button class="btn btn-sm btn-ghost vil-back" data-action="market" data-do="vil" data-id="square" aria-label="Retour au village">← Village</button>`;
  },

  // Dessine l'écran du Village : la place, l'étal du Marché ou la Cuisine
  renderMarket() {
    const c = document.getElementById('tab-market');
    if (!c) return;
    if (this._vil === 'market') {
      state.market.saleSeen = GameEngine.marketDayKey();   // les soldes sont « vus » quand on entre dans le Marché
      this.markDirty(['nav']);
      c.innerHTML = `${this._villageBack()}${this.marketShopHtml()}`;
    } else if (this._vil === 'bank') {
      c.innerHTML = `${this._villageBack()}${this.bankHtml()}`;
      this.markDirty(['market', 'nav']);
    } else if (this._vil === 'kitchen') {
      c.innerHTML = `${this._villageBack()}${this.kitchenHtml()}`;
    } else {
      c.innerHTML = this.villageHtml();
    }
  },

  villageAction(d) {
    if (d.id === 'expedition') { if (!GameEngine.expeditionOpen()) { this.showToast('🔒 Le camp d’expédition ouvre après le boss du Lagon.', 'cyan'); return; } this.openExpedition(); return; }   // le Carnet de méthodes reste dans Exercices ▸ Méthodes
    if (d.id === 'forge') { this.openForge(); return; }
    if ((d.id === 'market' || d.id === 'kitchen') && !GameEngine.marketOpen()) { this.showToast('🔒 Le village ouvre après quelques éclosions.', 'cyan'); return; }
    if (d.id === 'bank' && !GameEngine.bankOpen()) { this.showToast('🔒 Le Coffre de Tiki ouvre après le boss de la Forêt.', 'cyan'); return; }
    this._vil = ['market', 'kitchen', 'bank'].includes(d.id) ? d.id : 'square';
    this.markDirty(['market', 'map']);
    this.renderMarket();
    window.scrollTo(0, 0);
  }
});
