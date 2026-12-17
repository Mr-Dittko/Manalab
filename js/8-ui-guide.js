/* ==========================================================================
   [8. UI - GUIDE DE TIKI]
   Moteur du guide pas à pas. Le scénario est dans 2-guide.js.
   - Non bloquant : l'écran s'assombrit autour de l'élément à toucher, mais les
     clics passent toujours (on ne piège jamais l'élève).
   - Piloté par l'état du jeu : à chaque rendu, on cherche la 1re étape non faite.
   - Se cache pendant les fenêtres modales (quiz, éclosion...) et revient après.
   Lecture de `state` + écriture de `state.guide` uniquement.
   ========================================================================== */
const Guide = {
  _stepKey: '',
  _targetKey: '',
  _arrived: '',   // dernière étape « OK » dont l'écran visé a été atteint

  active() {
    return !!state.guide && !state.guide.off && !state.teacherMode && !!state.story.introSeen;
  },

  // Étape à afficher : la 1re ni faite ni déjà acquise (skipIf)
  current() {
    for (const st of GUIDE_STEPS) {
      if (state.guide.done[st.id]) continue;
      if (st.when && !st.when(state)) continue; // pas encore le moment : on passe, sans l'oublier
      if (st.skipIf && st.skipIf(state)) { state.guide.done[st.id] = true; this._ahead(st); continue; }
      if (st.kind === 'spot' && st.done && st.done(state)) { const shown = state.guide.shown[st.id]; this.finish(st); if (!shown) this._ahead(st); continue; }
      if (st.kind === 'note') { UI.showToast(typeof st.text === 'function' ? st.text(state) : st.text, 'cyan'); this.finish(st); continue; }   // simple message, sans écran ni clic
      return st;
    }
    return null;
  },

  // Le joueur a fait l'étape AVANT qu'on la lui demande : assez de fois, il est autonome et le guide passe en mode discret
  _ahead(st) {
    if (!st.ahead || state.guide.soft) return;
    state.guide.ahead = (state.guide.ahead || 0) + 1;
    if (state.guide.ahead >= CONFIG.GUIDE.AHEAD_FOR_SOFT) state.guide.soft = true;
    Storage.save();
  },
  // Mode discret : l'étape le demande (rappels), ou le joueur a montré son autonomie
  soft(st) { return !!(st.soft || state.guide.soft); },

  finish(st) {
    state.guide.done[st.id] = true;
    if (st.onDone) st.onDone(state);
    Storage.save();
  },

  turnOn() {
    state.guide.off = false;
    Storage.save();
    this._stepKey = '';
    this.update();
  },

  // Repositionne l'éclairage quand l'écran défile ou change de taille
  bind() {
    let pending = false;
    const refresh = () => {
      if (pending) return;
      pending = true;
      requestAnimationFrame(() => { pending = false; this.update(); });
    };
    window.addEventListener('scroll', refresh, { passive: true });
    window.addEventListener('resize', refresh);
  },

  restart() {
    state.guide = { done: {}, off: false, soft: false, ahead: 0, shown: {} };
    Storage.save();
    this._stepKey = '';
    this.update();
  },

  turnOff() {
    state.guide.off = true;
    Storage.save();
    this.update();
    UI.showToast('Guide désactivé. Tu peux le relancer avec 💡 Aide.', 'cyan');
  },

  // Cible à éclairer : l'élément voulu, ou le chemin pour y arriver (lieu, bouton Carte, onglet)
  resolve(aim) {
    const want = aim.tab;
    if (want === 'exercises' && UI._exSub !== 'play') {   // les boutons « Lancer » sont dans le sous-onglet ⚡ Jouer d'Exercices
      if (UI.activeTab === 'exercises') return { el: document.querySelector('[data-exsub="play"]'), route: true };
      UI._exSub = 'play'; UI.markDirty(['exercises']);
    }
    if (UI.activeTab === want) return { el: aim.sel ? document.querySelector(aim.sel) : null, route: false };
    const navBtn = document.querySelector(`.nav-tab[data-tab="${want}"]`) || (want === 'manadex' ? document.getElementById('btn-manadex') : null); // ManaDex : bouton de l'en-tête
    if (navBtn) return { el: navBtn, route: true }; // barre du bas
    const place = UI.placeOfTab(want);
    if (UI.activeTab === 'map') return { el: document.querySelector(`.map-spot[data-place="${place}"]`), route: true };
    const onSub = UI.isSubTab(UI.activeTab);
    if (!onSub || (want === 'biome' && UI.currentPlace() !== place)) return { el: document.querySelector('.nav-tab[data-tab="map"]'), route: true };
    return { el: document.querySelector(`.place-tab[data-target="${want}"]`), route: true };
  },

  layer() {
    let l = document.getElementById('guide-layer');
    if (!l) {
      l = document.createElement('div');
      l.id = 'guide-layer';
      l.className = 'guide-layer';
      document.body.appendChild(l);
      l.addEventListener('click', (e) => {
        const b = e.target.closest('[data-guide]');
        if (!b) return;
        AudioFX.play('click');
        if (b.dataset.guide === 'skip') return this.turnOff();   // « Désactiver le guide » : tout s'arrête
        // « Passer cette étape » (ou OK) : seule l'étape en cours est terminée, le guide continue ensuite
        const st = this.current();
        if (st) { this.finish(st); this._stepKey = ''; this.update(); UI.markDirty(['nav']); }
      });
    }
    return l;
  },

  hide() {
    const l = document.getElementById('guide-layer');
    if (l) { l.style.display = 'none'; l.innerHTML = ''; }
    document.documentElement.classList.remove('guide-on');
    this._stepKey = '';
    this._targetKey = '';
  },

  // Appelé après chaque rendu, à l'ouverture/fermeture d'une modale et au redimensionnement
  update() {
    // Pendant un combat d'Arène/de boss et son bilan (victoire, récompenses), Tiki attend : on ne couvre pas l'animation
    const inFight = UI.activeTab === 'arena' && UI._ar && UI._ar.view !== 'prep';
    if (!this.active() || UI._modalOpen || (inFight && !UI._ar.guided)) { this.hide(); return; }
    const st = this.current();
    if (!st || (inFight && !st.fight)) { this.hide(); return; }
    // Bulles du 1er combat : on attend la fin des animations (écran VS, tour, victoire), puis on revient
    if (st.fight && (UI._ar.busy || document.querySelector('.as-intro, .as-banner'))) { this.hide(); clearTimeout(this._wait); this._wait = setTimeout(() => this.update(), 600); return; }
    const l = this.layer();
    l.style.display = '';
    document.documentElement.classList.add('guide-on');
    if (st.kind === 'dialog') this.showDialog(st, l);
    else this.showSpot(st, l);
  },

  showDialog(st, l) {
    const key = `d:${st.id}`;
    if (key === this._stepKey) return;
    this._stepKey = key;
    const text = typeof st.text === 'function' ? st.text(state) : st.text;
    l.className = 'guide-layer guide-full';
    l.innerHTML = `
      <div class="guide-dialog">
        <div class="tiki tiki-lg" data-mood="celebrate">${Art.tiki()}</div>
        ${st.chapter ? `<div class="guide-chapter">${st.chapter}</div>` : ''}
        <h2>${st.title}</h2>
        <p>${text}</p>
        <button class="btn btn-primary btn-lg" data-lock data-guide="next">${st.button || 'OK'}</button>
        <button class="guide-skip" data-guide="skip">Désactiver le guide</button>
      </div>`;
    UI.lockButtons(l);
  },

  showSpot(st, l) {
    const aim = st.aim(state);
    const { el, route } = this.resolve(aim);
    // Étape « OK » : une fois arrivé sur l'écran visé, si l'élève le quitte (il a touché le lieu au lieu de « OK »), l'étape est faite.
    // Sans cela Tiki le renvoyait à la carte, en boucle.
    if (st.ok) {
      if (!route) this._arrived = st.id;
      else if (this._arrived === st.id) { this._arrived = ''; this.finish(st); this._stepKey = ''; this.update(); return; }
    }
    const text = route ? st.go : aim.text;
    const showOk = !route && (st.ok || aim.ok) && !aim.wait;
    const soft = this.soft(st), key = `s:${st.id}|${text}|${showOk}|${soft}`;
    l.className = soft ? 'guide-layer soft' : 'guide-layer';
    state.guide.shown[st.id] = true;
    if (key !== this._stepKey) {
      this._stepKey = key;
      l.innerHTML = `
        <div class="guide-hole${soft ? ' soft' : ''}"></div>
        <div class="guide-bubble">
          <span class="tiki" data-mood="point">${Art.tiki('point')}</span>
          <div class="guide-msg"><p>${text}</p>
            <div class="guide-btns">${showOk ? '<button class="btn btn-sm btn-primary" data-guide="next">OK</button>' : ''}
              <button class="guide-skip" data-guide="next">Passer cette étape</button>
              <button class="guide-skip" data-guide="skip">Désactiver le guide</button></div>
          </div>
        </div>`;
    }
    this.place(el, l);
  },

  // Positionne le trou lumineux sur la cible et le message du côté opposé
  place(el, l) {
    const hole = l.querySelector('.guide-hole');
    const bubble = l.querySelector('.guide-bubble');
    if (!hole || !bubble) return;
    if (!el || !el.offsetParent) { hole.style.display = 'none'; bubble.classList.add('bottom'); return; }
    const tk = el.id || el.className + (el.dataset ? JSON.stringify(el.dataset) : '');
    if (tk !== this._targetKey) {
      this._targetKey = tk;
      el.scrollIntoView({ block: 'center', behavior: 'smooth' });
    }
    const r = el.getBoundingClientRect();
    const pad = 6;
    hole.style.display = '';
    hole.style.left = `${r.left - pad}px`;
    hole.style.top = `${r.top - pad}px`;
    hole.style.width = `${r.width + pad * 2}px`;
    hole.style.height = `${r.height + pad * 2}px`;
    const center = r.top + r.height / 2;
    bubble.classList.toggle('bottom', center < window.innerHeight * 0.5);
  }
};
