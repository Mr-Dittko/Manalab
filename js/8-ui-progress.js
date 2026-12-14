/* ==========================================================================
   [8. UI - PROGRESSION]
   Onglets verrouillés, HUD progressif, « Mission du moment », mode enseignant
   Extension de UI (défini dans 8-ui.js)
   ========================================================================== */
Object.assign(UI, {
  // Onglet -> clé de CONFIG.PROGRESSION (les onglets absents sont toujours ouverts)
  TAB_LOCKS: { enclosures: 'enclosures', fusion: 'fusion', manadex: 'manadex', arena: 'arena', market: 'market' },

  isTabLocked(tabName) {
    const key = this.TAB_LOCKS[tabName];
    return !!key && !state.unlocked[key];
  },

  lockedHint(tabName) {
    const key = this.TAB_LOCKS[tabName];
    return `🔒 Débloqué après : ${CONFIG.PROGRESSION[key].hint}`;
  },

  renderProgress() {
    Story.checkNew();
    // Onglets verrouillés (visibles, grisés, avec la condition d'accès)
    document.querySelectorAll('.nav-tab').forEach(btn => {
      const tab = btn.dataset.tab || null;
      btn.classList.toggle('locked', !!tab && this.isTabLocked(tab));
    });

    const dexBtn = document.getElementById('btn-manadex');
    if (dexBtn) dexBtn.classList.toggle('locked', this.isTabLocked('manadex'));

    // Compteurs du HUD révélés progressivement
    const show = (id, visible, display = '') => {
      const el = document.getElementById(id);
      if (el) el.style.display = visible ? display : 'none';
    };
    show('badge-mana-pure', state.unlocked.enclosures, 'inline-flex');
    show('badge-mana-prismatic', state.unlocked.fusion, 'inline-flex');

    // Mission du moment + pulsation de l'onglet à ouvrir
    const mission = GameEngine.getMission();
    const bubble = document.getElementById('mission-bubble');
    document.querySelectorAll('.pulse').forEach(b => b.classList.remove('pulse'));
    if (!mission) {
      bubble.style.display = 'none';
      bubble.dataset.tab = '';
      return;
    }
    bubble.style.display = '';
    bubble.dataset.tab = mission.tab;
    const txt = Mascot.ensure(bubble);
    if (!Mascot.isSpeaking()) txt.textContent = mission.text;
    this.pulseMissionTarget(mission);
  },

  // Ouvre l'onglet visé, ou affiche la condition de déblocage s'il est verrouillé
  goToTab(tabName) {
    if (this.isTabLocked(tabName)) {
      this.showToast(this.lockedHint(tabName), 'cyan');
      return;
    }
    if (tabName === 'guardian' || tabName === 'volcano') {
      if (GameEngine.volcanoOpen()) { this._vol = 'scene'; this.switchTab('volcano'); }
      else this.showToast(`🔒 Il faut les ${BIOME_ORDER.length} germes (${GameEngine.germCount()}/${BIOME_ORDER.length}) : apaise le boss de chaque biome.`, 'cyan');
    } else if (tabName.startsWith('biome')) {
      const id = tabName.split(':')[1];
      if (id && GameEngine.biomeOpen(id)) { this.viewBiome = id; if (this._zv[id]) this._zv[id] = 'scene'; }
      else if (!id && !GameEngine.biomeOpen(this.viewBiome)) this.viewBiome = 'lagoon';
      this.switchTab('biome');
    } else this.switchTab(tabName);
  },

  // Liste des conditions de maîtrise d'un déblocage ('' si aucune ou déjà remplies)
  reqHtml(kind, idx) {
    const r = GameEngine.getUnlockRequirement(kind, idx);
    if (r.met || r.items.length === 0) return '';
    return `<div class="req-list">${r.items.map(it =>
      `<div>${it.done ? '✅' : '⬜'} ${it.have}${it.unit || ''} / ${it.need}${it.unit || ''} ${it.label}</div>`).join('')}</div>`;
  },

  // --- Réservoir d'Éclats : bandeau compact posé en haut de la scène de l'onglet Enclos ---
  reservoirHtml() {
    const cap = GameEngine.getReservoirCap();
    const pct = Math.round(GameEngine.getReservoirRatio() * 100);
    const gain = GameEngine.getCollectGain();
    return `
      <div class="reservoir-box">
        <div class="rb-main">
          <div class="rb-top"><strong>💎 ${this.tipBtn('reservoir')}</strong><span data-res-txt>${Utils.formatNum(Math.floor(state.reservoir))} / ${Utils.formatNum(Math.floor(cap))} ✦</span></div>
          <div class="progress-track"><div data-res-bar class="progress-fill" style="width:${pct}%;background:linear-gradient(90deg,#14b8a6,#facc15);"></div></div>
        </div>
        <button class="btn btn-gold" data-action="collect" ${gain > 0 ? '' : 'disabled'}>💎 Récolter <span data-res-gain>+${Utils.formatNum(gain)}</span> ✦</button>
      </div>`;
  },

  // Mise à jour légère (1 Hz) du réservoir, sans redessiner l'onglet
  updateReservoirDisplay() {
    const txt = document.querySelector('[data-res-txt]');
    if (!txt) return;
    const cap = GameEngine.getReservoirCap();
    txt.textContent = `${Utils.formatNum(Math.floor(state.reservoir))} / ${Utils.formatNum(Math.floor(cap))} ✦`;
    document.querySelector('[data-res-bar]').style.width = `${Math.round(GameEngine.getReservoirRatio() * 100)}%`;
    const gainEl = document.querySelector('[data-res-gain]');
    if (gainEl) gainEl.textContent = `+${Utils.formatNum(GameEngine.getCollectGain())}`;
    const btn = document.querySelector('[data-action="collect"]');
    if (btn) btn.disabled = GameEngine.getCollectGain() <= 0;
  },

  // --- Aides contextuelles (bouton ❓) ---
  tipBtn(key) {
    return `<button class="tip-btn" data-action="show-tip" data-tip="${key}" aria-label="Aide">❓</button>`;
  },

  showTip(key) {
    const tip = TIPS[key];
    if (!tip) return;
    const firstTime = !state.seenTips[key], ms = firstTime ? Math.min(CONFIG.TIP_LOCK_MAX_MS, Math.max(CONFIG.MODAL_LOCK_MS, tip.text.split(' ').length * CONFIG.TIP_LOCK_PER_WORD_MS)) : CONFIG.MODAL_LOCK_MS;
    state.seenTips[key] = true;
    this.openModal(`
      <div style="text-align:center;">
        <div class="tiki tiki-lg" data-mood="happy">${Art.tiki()}</div>
        <h2 style="margin-bottom:10px;">${tip.title}</h2>
        <p style="font-size:0.95rem;line-height:1.45;margin-bottom:16px;">${tip.text}</p>
        <button id="btn-tip-ok" class="btn btn-primary" data-lock data-lock-ms="${ms}" style="width:100%;">OK, compris !</button>
        <button id="btn-tip-lib" class="btn btn-sm btn-ghost" style="width:100%;margin-top:8px;">📖 Toutes les aides</button>
      </div>
    `);
    document.getElementById('btn-tip-ok').addEventListener('click', () => this.closeModal());
    document.getElementById('btn-tip-lib').addEventListener('click', () => this.openTipLibrary('tip'));
  },

  // Explication contextuelle, une seule fois, au moment où la mécanique apparaît. Jamais pendant un guide ou une autre fenêtre,
  // et pas deux d'affilée (CONFIG.TIP_GAP_MS) : on ne noie pas le joueur ; si c'est trop tôt, l'occasion se représente au prochain affichage.
  maybeTip(key, force = false) {
    if (!TIPS[key] || state.seenTips[key] || this._modalOpen || (Guide.active() && Guide.current())) return false;
    if (!force && Date.now() - (this._lastAutoTip || 0) < CONFIG.TIP_GAP_MS) return false;
    this._lastAutoTip = Date.now();
    setTimeout(() => { if (!this._modalOpen && !state.seenTips[key]) { this.afterQuiz(() => { if (!this._modalOpen) { this.showTip(key); Storage.save(); } }); } }, CONFIG.TIP_DELAY_MS);
    return true;
  },

  // Explication d'une seule phrase à la 1re visite d'un onglet
  maybeShowFirstTip(tabName) {
    if (FIRST_VISIT_TIPS.includes(tabName) && !state.seenTips[tabName] && !this._modalOpen && !(Guide.active() && Guide.current())) {
      this.afterQuiz(() => { if (!this._modalOpen && !state.seenTips[tabName]) { this.showTip(tabName); Storage.save(); } });
    }
  },

  // Bouton de lancement d'un exercice, ou condition de déblocage du palier
  tierButton(diff, cls) {   // bouton compact (à droite d'une ligne de niveau)
    if (GameEngine.isExerciseTierOpen(diff)) {
      return `<button class="btn ${cls} tier-go" data-action="start-exercise" data-diff="${diff}">▶ Lancer</button>`;
    }
    const need = CONFIG.EXERCISE_TIER_REQ[diff];
    return `<button class="btn btn-ghost tier-go" disabled>🔒 ${state.stats.exercisesWon}/${need}<small>bonnes rép.</small></button>`;
  },

  openTeacherModal() {
    this.openModal(`
      <div style="text-align:center;">
        <h2 style="margin-bottom:8px;">🎓 Mode enseignant</h2>
        <p style="font-size:0.86rem;color:var(--text-muted);margin-bottom:12px;">
          Saisis le code enseignant.
        </p>
        <input id="teacher-code" type="password" autocomplete="off" autocapitalize="off"
          style="width:100%;min-height:44px;padding:10px;border-radius:10px;border:1px solid var(--glass-border);background:rgba(0,0,0,0.35);color:#fff;font-size:1rem;margin-bottom:12px;">
        <div style="display:flex;gap:10px;justify-content:center;">
          <button id="btn-teacher-cancel" class="btn btn-ghost" style="flex:1;">Annuler</button>
          <button id="btn-teacher-ok" class="btn btn-primary" style="flex:1;">Valider</button>
        </div>
      </div>
    `);
    const submit = () => {
      const val = document.getElementById('teacher-code').value.trim();
      if (val === CONFIG.TEACHER_CODE) {
        GameEngine.unlockAll(); // le mode enseignant débloque tout dès la saisie du code
        Storage.save();
        this.renderDirty();
        this.showToast('🎓 Mode enseignant : tout est débloqué.', 'gold');
        this.openTeacherPanel();
      } else {
        this.showToast('Code incorrect.', 'danger');
      }
    };
    document.getElementById('btn-teacher-cancel').addEventListener('click', () => this.closeModal());
    document.getElementById('btn-teacher-ok').addEventListener('click', submit);
    document.getElementById('teacher-code').addEventListener('keydown', (e) => { if (e.key === 'Enter') submit(); });
  }
});
