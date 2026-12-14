/* ==========================================================================
   [8. UI - ŒUFS : ACCUEIL EN SCÈNE]
   Plus de long écran : un accueil sans défilement (décor de couvoir, chances de l'œuf en une barre, les incubateurs
   visibles avec leur œuf, gros bouton « Préparer un œuf ») + sous-pages courtes (UI._inc.page) :
   prep (Mana, chances en direct, chance garantie, lancer), log (Carnet d'éclosions).
   Aucune règle ici : tout vient de GameEngine / ProbaEngine. Les barres d'incubation se mettent à jour dans 8-ui.js
   (data-inc-timer / data-inc-bar / .incubator-pod / .egg-visual).
   ========================================================================== */
Object.assign(UI, {
  _inc: { page: 'hub' },

  // Navigation entre l'accueil et les sous-pages (data-action="inc-page" data-page="hub|prep|odds|log")
  incPage(page) {
    this._inc.page = ['prep', 'log'].includes(page) ? page : 'hub';
    if (this._inc.page === 'log') this._hl.open = true;   // le Carnet s'ouvre directement
    this.renderIncubator();
    this.dirty.incubator = false;
  },

  _incData() {
    const sel = state.manaSelection, totalSel = sel.raw + sel.pure + sel.prismatic, simple = !state.unlocked.enclosures && !state.teacherMode;
    const eggCost = GameEngine.getEggCost(), freeInc = state.incubators.find(i => i.unlocked && !i.egg);
    const startWhy = !freeInc ? 'Tes incubateurs sont occupés : ouvre d’abord un œuf prêt.'
      : totalSel === 0 ? 'Il te faut au moins 1 dose de Mana.'
      : state.shards < eggCost ? `Il te faut ${Utils.formatNum(eggCost)} ✦ (tu en as ${Utils.formatNum(state.shards)}).` : '';
    const odds = ProbaEngine.computeOdds(sel), sec = GameEngine.incubationSec(totalSel, odds);
    return { sel, totalSel, simple, eggCost, freeInc, startWhy, sec, odds, chromaPct: Math.round(ProbaEngine.getChromaticChance() * 100) };
  },

  renderIncubator() {
    const container = document.getElementById('tab-incubator');
    const D = this._incData();
    if (D.simple) { GameEngine.setAutoDose(); Object.assign(D, this._incData()); }   // mode simplifié : dosage automatique
    const page = this._inc.page;
    const back = title => `<div class="panel-header inc-head"><button class="btn btn-sm btn-ghost ah-back" data-action="inc-page" data-page="hub">← Œufs</button><div class="panel-title">${title}</div></div>`;
    if (page === 'prep') container.innerHTML = `<div class="panel">${back('🥚 Préparer un œuf')}${this._incPrepHtml(D)}</div>`;
    else if (page === 'log') container.innerHTML = `<div class="panel">${back('📒 Carnet d’éclosions')}</div>${this.hatchLogHtml(D.odds)}`;
    else { container.innerHTML = this._incHubHtml(D); if (state.stats.eggsHatched >= 1 && state.incubators.some(i => i.unlocked && i.egg && i.egg.remainingSec > 0)) this.maybeTip('incubation'); }
  },

  // Barre de distribution des 4 raretés (commune à l'accueil, version fine, et à la page Probabilités)
  _incBarHtml(odds) {
    return `<div class="proba-bar-track">
      <div class="proba-seg common" style="width:${odds.common}%">${odds.common >= 11 ? odds.common + '%' : ''}</div>
      <div class="proba-seg rare" style="width:${odds.rare}%">${odds.rare >= 11 ? odds.rare + '%' : ''}</div>
      <div class="proba-seg epic" style="width:${odds.epic}%">${odds.epic >= 9 ? odds.epic + '%' : ''}</div>
      <div class="proba-seg legendary" style="width:${odds.legendary}%">${odds.legendary >= 8 ? odds.legendary + '%' : ''}</div></div>`;
  },

  // Chances de l'œuf en cours de préparation (barre + pourcentages qui bougent avec les doses, chance garantie)
  _incOddsHtml(D) {
    const o = D.odds, pityOn = state.unlocked.producer || state.teacherMode;
    return `<div class="proba-bar-wrap inc-odds">
      <strong style="font-size:0.84rem;">${o.pityTriggered ? '🔥 Épique ou Légendaire GARANTI !' : 'Chances de ton œuf'}</strong>
      ${this._incBarHtml(o)}
      <div class="proba-legend">
        <div class="proba-legend-item"><span class="rarity-pill rar-common">Commun</span><strong>${o.common}%</strong></div>
        <div class="proba-legend-item"><span class="rarity-pill rar-rare">Rare</span><strong>${o.rare}%</strong></div>
        <div class="proba-legend-item"><span class="rarity-pill rar-epic">Épique</span><strong>${o.epic}%</strong></div>
        <div class="proba-legend-item"><span class="rarity-pill rar-legendary">Légendaire</span><strong>${o.legendary}%</strong></div></div>
      ${pityOn ? `<div class="pity-bar-wrap"><div style="display:flex;justify-content:space-between;font-size:0.78rem;"><span>🍀 <strong>Chance garantie</strong> ${this.tipBtn('pity')}</span><strong style="color:#facc15;">${state.pity}% / 100%</strong></div>
        <div class="progress-track"><div class="progress-fill" style="width:${state.pity}%;background:linear-gradient(90deg,#c084fc,#facc15);"></div></div></div>` : ''}
      ${state.unlocked.producer ? `<p class="ac-help">🌈 Variante Chroma : ${D.chromaPct} %</p>` : ''}
    </div>`;
  },

  // Page « Préparer un œuf » : origine, doses de Mana (compactes), chances en une ligne, bouton Lancer
  _incPrepHtml(D) {
    const sel = D.sel, o = D.odds;
    const rows = [['raw', 'Mana Brut', 'mana-raw', 'Facile'], ['pure', 'Mana Pur', 'mana-pure', 'Moyen'], ['prismatic', 'Mana Prismatique', 'mana-prismatic', 'Difficile']].map(([k, label, badge, lvl]) => `
      <div class="mana-control inc-mana">
        <div class="im-name"><span class="mana-badge ${badge}">${label}</span><small>${lvl} · stock <strong>${state.mana[k]}</strong></small></div>
        <div class="mana-stepper">
          <button class="stepper-btn" data-action="mana-step" data-mana="${k}" data-delta="-1" ${sel[k] <= 0 ? 'disabled' : ''}>−</button>
          <span style="font-size:1.15rem;font-weight:800;">${sel[k]}</span>
          <button class="stepper-btn" data-action="mana-step" data-mana="${k}" data-delta="1" ${(sel[k] >= state.mana[k] || D.totalSel >= CONFIG.MAX_MANA_PER_EGG) ? 'disabled' : ''}>+</button>
        </div></div>`).join('');
    return `<button class="btn btn-lg btn-primary inc-launch" data-action="start-incubation" ${D.startWhy ? 'disabled' : ''}>
        ${D.simple ? '🥚 Lancer l’œuf' : '🥚 Lancer l’incubation'} (${D.sec}s • ${Utils.formatNum(D.eggCost)} ✦)</button>
      ${D.startWhy ? `<div class="why-disabled">👉 ${D.startWhy}</div>` : ''}
      ${this._incOddsHtml(D)}
      <div class="mana-selector-grid" ${D.simple ? 'style="display:none;"' : ''}>${rows}</div>
      ${this.biomeChipsHtml()}`;
  },

  // Condition de déblocage en une ligne (la première non remplie)
  _incReq(id) {
    const r = GameEngine.getUnlockRequirement('incubator', id), it = r.items.find(x => !x.done);
    return r.met || !it ? '' : `<small class="req-line">⬜ ${it.have}${it.unit || ''} / ${it.need}${it.unit || ''} ${it.label}</small>`;
  },

  _incPodHtml(inc) {
    if (!inc.unlocked) return `<div class="inc-pod locked"><span class="ip-lock">🔒</span><small>#${inc.id + 1}</small></div>`;
    if (!inc.egg) return `<div class="inc-pod empty"><span class="ip-plus"><img class="ip-nest" src="img/oeufs/nid_vide.webp" alt="" draggable="false" onerror="this.parentNode.textContent='＋'"></span><small>Libre</small></div>`;
    const ready = inc.egg.remainingSec <= 0, pct = Math.min(100, Math.round(((inc.egg.durationSec - inc.egg.remainingSec) / inc.egg.durationSec) * 100));
    return `<div class="incubator-pod inc-pod ${ready ? 'ready' : ''}">
      <span class="biome-pill" data-inc-timer="${inc.id}">${ready ? 'PRÊT !' : Math.ceil(inc.egg.remainingSec) + 's'}</span>
      <div class="ip-nestbox"><img class="ip-nest" src="img/oeufs/nid_vide.webp" alt="" draggable="false" onerror="this.remove()"><div class="egg-visual ${ready ? 'egg-wobble' : ''}">${Art.egg(inc.egg.overchargeWon, Art.eggStage(pct, ready))}</div></div>
      <div class="progress-track"><div class="progress-fill" data-inc-bar="${inc.id}" style="width:${pct}%;background:${ready ? 'linear-gradient(90deg,#facc15,#fef08a)' : 'linear-gradient(90deg,#14b8a6,#38bdf8)'};"></div></div>
      ${ready ? `<button class="btn btn-sm btn-gold" data-action="open-hatch-modal" data-inc="${inc.id}">✨ Ouvrir</button>`
        : state.teacherMode ? `<button class="btn btn-sm btn-gold" data-action="instant-egg" data-inc="${inc.id}" aria-label="Mode test : terminer l’œuf tout de suite">⚡ Éclore (test)</button>`
        : `<button class="btn btn-sm btn-purple" data-action="accelerate-egg" data-inc="${inc.id}" aria-label="Accélérer en répondant à une question">⚡ Accélérer</button>`}</div>`;
  },

  // Choix de la difficulté pour accélérer : plus la question est dure, plus on gagne de temps
  openAccelerateChoice(incId) {
    const inc = state.incubators[incId];
    if (!inc || !inc.egg || inc.egg.remainingSec <= 0) return;
    const left = Math.ceil(inc.egg.remainingSec), P = CONFIG.ACCEL_PART;
    const rows = [['easy', 'Facile', '🟢'], ['medium', 'Moyen', '🔵'], ['hard', 'Difficile', '🟣']].map(([k, label, ic]) => {
      const gain = P[k] >= 1 ? left : Math.ceil(left * P[k]);
      return `<button class="btn btn-primary ord-row" data-diff="${k}"><span class="ord-top"><strong>${ic} ${label}</strong></span><small>${P[k] >= 1 ? 'Œuf terminé tout de suite' : `Retire ${gain} s sur ${left} s`}</small></button>`;
    }).join('');
    this.openModal(`<h2 style="text-align:center;margin-bottom:6px;">⚡ Accélérer l’œuf</h2>
      <p style="text-align:center;margin-bottom:10px;">Il reste ${left} s. Une erreur ne retire rien : plus la question est difficile, plus tu gagnes de temps.</p>
      ${rows}<button class="btn btn-ghost" style="width:100%;" id="btn-acc-cancel">Annuler</button>`);
    document.querySelectorAll('#modal-box [data-diff]').forEach(b => b.addEventListener('click', () => {
      const diff = b.dataset.diff;
      this.closeModal();
      EffortBridge.requestAction('ACCELERATE', diff,
        () => GameEngine.accelerateEgg(incId, diff),
        () => this.showToast('Accélération ratée, l’incubation continue normalement.', 'danger'));
    }));
    document.getElementById('btn-acc-cancel').addEventListener('click', () => this.closeModal());
  },

  _incHubHtml(D) {
    const nextLocked = state.incubators.find(i => !i.unlocked);
    const testAll = state.teacherMode && state.incubators.some(i => i.unlocked && i.egg && i.egg.remainingSec > 0) ? `<button class="btn btn-sm btn-gold" data-action="instant-egg">⚡ Tout éclore (mode test)</button>` : '';
    const unlock = (testAll || nextLocked) ? `<div class="inc-unlock">${testAll}${nextLocked ? `<button class="btn btn-sm btn-gold" data-action="unlock-incubator" data-inc="${nextLocked.id}" ${(state.teacherMode || (state.shards >= CONFIG.INCUBATOR_COSTS[nextLocked.id] && GameEngine.getUnlockRequirement('incubator', nextLocked.id).met)) ? '' : 'disabled'}>🔓 Incubateur #${nextLocked.id + 1} (${Utils.formatNum(CONFIG.INCUBATOR_COSTS[nextLocked.id])} ✦)</button>${this._incReq(nextLocked.id)}` : ''}</div>` : '';
    const main = D.simple
      ? `<button class="btn btn-lg btn-gold ih-main" data-action="start-incubation" ${D.startWhy ? 'disabled' : ''}>🥚 Lancer l’œuf<small>${D.sec}s • ${Utils.formatNum(D.eggCost)} ✦</small></button>`
      : `<button class="btn btn-lg btn-gold ih-main" data-action="inc-page" data-page="prep">🥚 Préparer un œuf<small>Mana et origine</small></button>`;
    return `<div class="panel">
      <div class="panel-header"><div class="panel-title">🥚 Œufs ${this.tipBtn(D.simple ? 'incubator' : 'mana')}</div>${state.unlocked.producer ? `<span class="chromatic-badge">🌈 Chroma : ${D.chromaPct}%</span>` : ''}</div>
      <div class="ih-scene">
        <img class="ah-bg" src="img/oeufs/couvoir_fond.webp" alt="" draggable="false" decoding="async" onerror="this.remove()">
        <div class="ah-shade"></div>
        ${D.simple ? `<div class="proba-bar-wrap ih-odds">${this._incBarHtml(D.odds)}</div>` : ''}
        <div class="ih-mid"><div class="ih-pods">${state.incubators.map(i => this._incPodHtml(i)).join('')}</div>${unlock}</div>
        <div class="ih-bar">
          <span class="ah-spot-s ghost"></span>
          ${main}
          ${GameEngine.hatchLogOpen() ? `<button class="ah-spot-s" data-action="inc-page" data-page="log" aria-label="Carnet d’éclosions"><span>📒</span><small>Carnet</small></button>` : '<span class="ah-spot-s ghost"></span>'}
        </div>
      </div></div>`;
  }
});
