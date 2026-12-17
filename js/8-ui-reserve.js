/* ==========================================================================
   [8. UI - RÉSERVE]
   Réserve de l'onglet Enclos : vignettes compactes (4 par ligne), regroupées par espèce (badge ×N),
   tri et filtres (type, rareté, chroma) ; un appui ouvre une fiche avec le choix de l'enclos.
   Un emplacement libre ouvre un sélecteur de la réserve (meilleurs d'abord). État UI non sauvegardé.
   ========================================================================== */
Object.assign(UI, {
  _res: { sort: 'rarity', type: 'all', rar: 'all', chroma: false, group: true },
  _resList: [],
  RES_TYPES: ['Marin', 'Flore', 'Faune'],
  RES_SORTS: [['rarity', '⭐ Rareté'], ['prod', '⚡ Production'], ['type', '🧬 Type'], ['name', '🔤 Nom']],

  // Réserve filtrée, triée, regroupée : [{ def, chromatic, companion, rate, uids }] (logique pure)
  reserveItems(F) {
    const map = new Map();
    GameEngine.getReserveSpecimens().forEach(sp => {
      const def = SPECIES[sp.speciesId];
      if (!def || (F.type !== 'all' && def.type !== F.type) || (F.rar !== 'all' && def.rarity !== F.rar) || (F.chroma && !sp.chromatic)) return;
      const companion = GameEngine.isCompanionAny(sp.uid);
      const stars = GameEngine.starsOf(sp), level = GameEngine.levelOf(sp), key = companion || !F.group ? sp.uid : sp.speciesId + (sp.chromatic ? '*' : '') + ':' + stars + ':' + level;
      if (!map.has(key)) map.set(key, { def, chromatic: !!sp.chromatic, companion, stars, level, rate: Utils.specimenRate(def, sp.chromatic, stars), uids: [] });
      map.get(key).uids.push(sp.uid);
    });
    const R = CONFIG.RARITY_ORDER, byRar = (a, b) => R.indexOf(b.def.rarity) - R.indexOf(a.def.rarity) || b.stars - a.stars;
    const byRate = (a, b) => b.rate - a.rate, byName = (a, b) => a.def.name.localeCompare(b.def.name, 'fr') || (b.chromatic - a.chromatic);
    const cmp = {
      rarity: (a, b) => byRar(a, b) || byRate(a, b) || byName(a, b),
      prod: (a, b) => byRate(a, b) || byRar(a, b) || byName(a, b),
      type: (a, b) => a.def.type.localeCompare(b.def.type, 'fr') || byRar(a, b) || byName(a, b),
      name: byName
    }[F.sort] || byName;
    return [...map.values()].sort(cmp);
  },

  // Enclos débloqués ayant au moins une place libre : [{ enc, free }]
  reserveFreeEnclosures() {
    return state.enclosures.filter(e => e.unlocked).map(e => ({ enc: e, free: e.slots.filter(s => s === null).length })).filter(x => x.free > 0);
  },

  reserveTileHtml(it, i, attr) {
    return `<button type="button" class="dex-tile res-tile rar-b-${it.def.rarity} ${it.chromatic ? 'chromatic-card' : ''}" ${attr}="${i}" aria-label="${it.def.name}${it.uids.length > 1 ? ' ×' + it.uids.length : ''}">
      <span class="dex-tile-art">${Art.species(it.def.id, it.chromatic)}</span>
      <span class="dex-tile-name">${it.def.name}</span>
      <span class="res-tile-rate">+${Utils.formatRate(it.rate)}/s${GameEngine.arenaOpen() ? ` · Niv.${it.level}` : ''}</span>
      ${it.uids.length > 1 ? `<span class="res-count">×${it.uids.length}</span>` : ''}
      ${it.companion ? '' : `<span class="res-stars">${this.starsHtml(it.stars)}</span>`}
      ${it.chromatic ? '<span class="dex-tile-chroma" aria-hidden="true">🌈</span>' : ''}
      ${it.companion ? '<span class="res-comp" aria-hidden="true">💞</span>' : ''}
    </button>`;
  },

  // Contenu du panneau Réserve (réécrit seul quand on change un filtre : le reste de l'onglet n'est pas touché)
  reserveInnerHtml(noHead) {   // noHead : le titre est déjà dans la barre « ← Enclos » de la page
    const F = this._res, total = GameEngine.getReserveSpecimens().length;
    const head = noHead ? '' : `<div class="panel-header"><div><div class="panel-title">📦 Réserve (${total})</div></div></div>`;
    if (total === 0) return head + `<div style="text-align:center;padding:18px;color:var(--text-muted);font-size:0.86rem;">Réserve vide. Fais éclore des œufs !</div>`;
    const list = this._resList = this.reserveItems(F);
    const chip = (k, v, label, on) => `<button type="button" class="dex-chip ${on ? 'on' : ''}" data-action="res-f" data-k="${k}" data-v="${v}" aria-pressed="${on}">${label}</button>`;
    const filters = total < 7 ? '' : `<div class="dex-filters res-filters">
        <div class="dex-row">${[['all', '🗂️ Tous'], ...this.RES_TYPES.map(t => [t, t])].map(t => chip('type', t[0], t[1], F.type === t[0])).join('')}${chip('chroma', '', '🌈 Chroma', F.chroma)}${chip('group', '', '📚 Grouper', F.group)}</div>
        <div class="dex-row">${[['all', 'Toutes'], ...Object.keys(CONFIG.RARITY_LABELS).map(r => [r, CONFIG.RARITY_LABELS[r]])].map(r => chip('rar', r[0], r[1], F.rar === r[0])).join('')}</div>
        <div class="dex-row">${this.RES_SORTS.map(s => chip('sort', s[0], s[1], F.sort === s[0])).join('')}</div>
      </div>`;
    const n = list.reduce((a, it) => a + it.uids.length, 0);
    return head + filters + `<div class="dex-count">${n} créature${n > 1 ? 's' : ''} affichée${n > 1 ? 's' : ''}${F.group ? ` • ${list.length} espèce${list.length > 1 ? 's' : ''}` : ''}</div>
      <div class="dex-grid res-grid">${list.length ? list.map((it, i) => this.reserveTileHtml(it, i, 'data-action="res-open" data-i')).join('') : '<p class="dex-empty">Aucune créature avec ces filtres.</p>'}</div>`;
  },

  renderReservePanel() {
    const el = document.getElementById('reserve-panel');
    if (el) el.innerHTML = this.reserveInnerHtml(true);
  },

  reserveFilter(d) {
    const F = this._res;
    if (d.k === 'chroma' || d.k === 'group') F[d.k] = !F[d.k]; else F[d.k] = d.v;
    this.renderReservePanel();
  },

  // Place un spécimen dans l'enclos choisi puis ferme la fiche
  reservePlace(uid, encId) {
    if (GameEngine.assignSpecimenToEnclosure(uid, encId)) {
      const sp = state.specimens[uid];
      this.showToast(`${SPECIES[sp.speciesId].name} placé dans ${state.enclosures[encId].name}`, 'cyan');
    } else this.showToast('Cet enclos est plein.', 'cyan');
    this.closeModal();
  },

  // Fiche d'un monstre (ou d'un groupe) de la réserve, avec un bouton par enclos disposant d'une place
  reserveOpen(i) {
    const it = this._resList[Number(i)];
    if (!it) return;
    const def = it.def, free = this.reserveFreeEnclosures(), uid = it.uids[0];
    this.openModal(`<div class="res-modal">
      <div class="dex-card ${it.chromatic ? 'chromatic-card' : ''}">
        <div class="creature-svg-md">${Art.species(def.id, it.chromatic)}</div>
        <div style="font-weight:800;font-size:0.98rem;">${def.name} ${this.starsHtml(it.stars)}${it.uids.length > 1 ? ` <span class="res-count-inline">×${it.uids.length}</span>` : ''}</div>
        <div style="display:flex;gap:4px;flex-wrap:wrap;justify-content:center;">
          <span class="rarity-pill rar-${def.rarity}">${CONFIG.RARITY_LABELS[def.rarity]}</span>
          <span class="type-pill">${def.type}</span>
          ${it.chromatic ? '<span class="chromatic-badge">🌈 Chroma</span>' : ''}
          ${it.companion ? '<span class="type-pill">💞 Compagnon</span>' : ''}
        </div>
        <div style="font-size:0.82rem;color:var(--accent-cyan);font-weight:700;">+${Utils.formatRate(it.rate)} Éclats/s</div>
        ${this._levelBoxHtml(uid)}
      </div>
      <div class="res-place-row">
        ${free.length ? free.map(x => `<button type="button" class="btn btn-primary" data-res-place="${x.enc.id}">🏝️ ${x.enc.name} <small>(${x.free} libre${x.free > 1 ? 's' : ''})</small></button>`).join('') : '<p class="dex-empty" style="padding:6px;">Enclos pleins : retire un monstre (×) pour libérer une place.</p>'}
        <button type="button" class="btn" id="res-close">Fermer</button>
      </div></div>`);
    document.querySelectorAll('#modal-box [data-res-place]').forEach(b => b.addEventListener('click', () => { AudioFX.play('click'); this.reservePlace(uid, Number(b.dataset.resPlace)); }));
    document.getElementById('res-close').addEventListener('click', () => this.closeModal());
    const trn = document.getElementById('res-train'); if (trn) trn.addEventListener('click', () => { AudioFX.play('click'); this.openTrainChoice(uid); });
  },

  // Niveau, barre d'XP et bouton d'entraînement d'une créature (fiche de la Réserve)
  _levelBoxHtml(uid) {
    const sp = state.specimens[uid]; if (!sp || !GameEngine.arenaOpen()) return '';   // niveaux, XP, spéciale : cachés jusqu'à l'Arène
    const li = GameEngine.levelInfo(sp), pct = li.need ? Math.min(100, Math.round(li.into / li.need * 100)) : 100;
    const def = SPECIES[sp.speciesId], sd = ARENA_DATA.SPECIAL[def.type], lock = li.level < CONFIG.ARENA.SPECIAL.LEVEL ? ` <small>(niv. ${CONFIG.ARENA.SPECIAL.LEVEL})</small>` : '';
    return `<div class="res-level"><strong>Niv. ${li.level} / ${li.cap}</strong>${li.banked ? ' <small>XP en réserve : gagne une ★ pour monter</small>' : li.maxed ? ' <small>niveau max</small>' : ` <small>${li.into} / ${li.need} XP</small>`}
      <span class="progress-track tr-bar"><span class="progress-fill" style="width:${li.atCap && !li.banked ? 100 : pct}%"></span></span>
      <small class="res-special">✨ ${sd.icon} <b>${sd.name}</b>${lock} : ${ARENA_DATA.specialText(def.type, def.rarity)}</small>
      ${GameEngine.trainingOpen() ? '<button type="button" class="btn btn-sm btn-ghost" id="res-train">🏋️ Entraîner</button>' : ''}</div>`;
  },

  // Emplacement libre d'un enclos : choisir qui y mettre (meilleurs d'abord, espèces regroupées)
  reservePick(encId) {
    const enc = state.enclosures[encId];
    if (!enc || !enc.slots.includes(null)) return;
    const list = this.reserveItems({ sort: 'prod', type: 'all', rar: 'all', chroma: false, group: true });
    if (!list.length) { this.showToast('Aucun spécimen en réserve. Incube un œuf !', 'cyan'); return; }
    AudioFX.play('click');
    this.openModal(`<div class="res-modal"><div class="panel-title" style="margin-bottom:8px;">🏝️ Qui placer dans ${enc.name} ?</div>
      <div class="dex-grid res-grid">${list.map((it, i) => this.reserveTileHtml(it, i, 'data-res-pick')).join('')}</div>
      <button type="button" class="btn" id="res-close" style="width:100%;margin-top:10px;">Fermer</button></div>`);
    document.querySelectorAll('#modal-box [data-res-pick]').forEach(b => b.addEventListener('click', () => { const it = list[Number(b.dataset.resPick)]; if (it) { AudioFX.play('click'); this.reservePlace(it.uids[0], encId); } }));
    document.getElementById('res-close').addEventListener('click', () => this.closeModal());
  }
});
