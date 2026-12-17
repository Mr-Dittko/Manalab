/* ==========================================================================
   [8. UI - ARÈNE : CHOIX DE L'ÉQUIPE]
   Sélecteur plein écran (modale) : vignettes groupées par espèce, filtres de type, tris
   (dont « 🎯 Contre les ennemis »), badges ▲ avantage / ▼ désavantage face aux adversaires affichés.
   Sert à l'Arène et aux combats de boss. État UI non sauvegardé (UI._atp). Aucune règle ici.
   ========================================================================== */
Object.assign(UI, {
  _atp: { type: 'all', sort: 'match', group: true },
  _atpList: [],
  ATP_SORTS: [['match', '🎯 Contre les ennemis'], ['power', '⚔️ Puissance'], ['rarity', '⭐ Rareté'], ['name', '🔤 Nom']],

  // Adversaires du combat en préparation (boss : un seul)
  atpFoes() { const ar = this._ar; return ar.boss ? [GameEngine.bossFighter(ar.boss)] : (ar.foes || []); },

  // Liste filtrée, triée, regroupée par espèce : [{ speciesId, name, type, rarity, chromatic, companion, power, energy, adv, dis, uids }] (logique pure)
  arenaPickItems(roster, F, foes) {
    const map = new Map();
    roster.forEach(r => {
      if (F.type !== 'all' && r.type !== F.type) return;
      const key = r.companion || !F.group ? r.uid : r.speciesId + (r.chromatic ? '*' : '') + ':' + r.stars + ':' + r.level + ':' + (r.item || '');
      if (!map.has(key)) {
        const m = GameEngine.arenaMatch(r, foes);
        map.set(key, { speciesId: r.speciesId, name: r.name, type: r.type, rarity: SPECIES[r.speciesId].rarity, stars: r.stars, level: r.level, chromatic: r.chromatic, companion: r.companion, item: r.item, power: r.power, energy: r.energy, adv: m.adv, dis: m.dis, uids: [] });
      }
      map.get(key).uids.push(r.uid); // le roster est déjà trié par puissance : le 1er uid est le meilleur
    });
    const R = CONFIG.RARITY_ORDER, byPow = (a, b) => b.power - a.power, byName = (a, b) => a.name.localeCompare(b.name, 'fr');
    const cmp = {
      match: (a, b) => ((b.adv - b.dis) - (a.adv - a.dis)) || byPow(a, b) || byName(a, b),
      power: (a, b) => byPow(a, b) || byName(a, b),
      rarity: (a, b) => (R.indexOf(b.rarity) - R.indexOf(a.rarity)) || byPow(a, b) || byName(a, b),
      name: byName
    }[F.sort] || byPow;
    return [...map.values()].sort(cmp);
  },

  // Rappel du triangle + types des adversaires (réutilisé par l'écran de préparation)
  typeLegendHtml(foes) {
    const I = ARENA_DATA.TYPE_ICON, B = ARENA_DATA.BEATS, order = ['Flore', 'Marin', 'Faune'];
    const tri = order.map(t => `<span class="tl-t">${I[t]} ${t}</span>`).join('<span class="tl-ar">bat</span>') + `<span class="tl-ar">bat</span><span class="tl-t">${I.Flore} Flore</span>`;
    const f = (foes || []).length ? `<div class="tl-foes">Face à toi : ${[...new Set(foes.map(x => x.type))].map(t => `<strong>${I[t]} ${t}</strong> (battu par ${I[Object.keys(B).find(k => B[k] === t)]} ${Object.keys(B).find(k => B[k] === t)})`).join(' · ')}</div>` : '';
    return `<div class="type-legend"><div class="tl-tri" aria-label="Flore bat Marin, Marin bat Faune, Faune bat Flore">${tri}</div>${f}</div>`;
  },

  atpTileHtml(it, i, team, nFoes) {
    const k = it.uids.filter(u => team.includes(u)).length, I = ARENA_DATA.TYPE_ICON;
    const m = `${it.adv ? `<span class="atp-m good">▲${nFoes > 1 ? it.adv : ''}</span>` : ''}${it.dis ? `<span class="atp-m bad">▼${nFoes > 1 ? it.dis : ''}</span>` : ''}`;
    return `<button type="button" class="dex-tile res-tile atp-tile rar-b-${it.rarity} ${k ? 'sel' : ''} ${it.chromatic ? 'chromatic-card' : ''}" data-atp-pick="${i}" aria-label="${it.name}, ${it.type}, puissance ${it.power}">
      <span class="dex-tile-art">${Art.species(it.speciesId, it.chromatic)}</span>
      <span class="dex-tile-name">${it.name}</span>${it.companion ? '' : `<span class="res-stars">${this.starsHtml(it.stars)}</span>`}
      <span class="res-tile-rate">${I[it.type]} ⚔️ ${it.power} · Niv.${it.level}${it.energy < 100 ? ` ⚡${it.energy}%` : ''}</span>
      ${m ? `<span class="atp-ms">${m}</span>` : ''}
      ${it.uids.length > 1 ? `<span class="res-count">×${it.uids.length}</span>` : ''}
      ${k ? `<span class="atp-sel">✓${k > 1 ? k : ''}</span>` : ''}
      ${it.item ? this.itemBadgeHtml(it.item, 'corner') : ''}
      ${it.chromatic ? '<span class="dex-tile-chroma" aria-hidden="true">🌈</span>' : ''}${it.companion ? '<span class="res-comp" aria-hidden="true">💞</span>' : ''}
    </button>`;
  },

  atpHtml() {
    const ar = this._ar, A = CONFIG.ARENA, F = this._atp, roster = GameEngine.arenaRoster(), foes = this.atpFoes();
    const team = ar.team.filter(u => roster.some(r => r.uid === u));
    const items = this._atpList = this.arenaPickItems(roster, F, foes);
    const chip = (k, v, label, on) => `<button type="button" class="dex-chip ${on ? 'on' : ''}" data-atp="${k}" data-v="${v}" aria-pressed="${on}">${label}</button>`;
    const slots = Array.from({ length: A.TEAM_SIZE }, (_, i) => {
      const r = team[i] && roster.find(x => x.uid === team[i]);
      return r ? `<button type="button" class="arena-slot full atp-slot" data-atp-rm="${r.uid}" aria-label="Retirer ${r.name}"><span class="arena-order">${i + 1}</span><div class="afm-fig">${Art.species(r.speciesId, r.chromatic)}</div><strong>${r.name}</strong><small>${this.starsHtml(r.stars)} ${ARENA_DATA.TYPE_ICON[r.type]} ⚔️ ${r.power}</small>${r.item ? this.itemBadgeHtml(r.item, 'corner') : ''}</button>`
        : `<div class="arena-slot atp-slot"><span class="arena-order">${i + 1}</span><div class="arena-plus">＋</div><small>Libre</small></div>`;
    }).join('');
    const types = [['all', '🗂️ Tous'], ...['Marin', 'Flore', 'Faune'].map(t => [t, `${ARENA_DATA.TYPE_ICON[t]} ${t}`])];
    return `<div class="atp">
      <div class="panel-title" style="margin-bottom:6px;">🧩 Ton équipe <small>(${team.length}/${A.TEAM_SIZE} · ordre 1·2·3)</small></div>
      ${this.typeLegendHtml(foes)}
      <div class="arena-slots">${slots}</div>${this.itemTeamSummaryHtml(team.map(u => roster.find(r => r.uid === u)))}
      <div class="dex-filters">
        <div class="dex-row">${types.map(t => chip('type', t[0], t[1], F.type === t[0])).join('')}${chip('group', '', '📚 Grouper', F.group)}</div>
        <div class="dex-row">${this.ATP_SORTS.map(s => chip('sort', s[0], s[1], F.sort === s[0])).join('')}</div>
      </div>
      <div class="dex-count">▲ avantage de type · ▼ désavantage · touche une vignette pour l'ajouter, un emplacement pour la retirer</div>
      <div class="dex-grid res-grid atp-grid">${items.length ? items.map((it, i) => this.atpTileHtml(it, i, team, foes.length)).join('') : '<p class="dex-empty">Aucune créature avec ce filtre.</p>'}</div>
      <div class="atp-actions"><button type="button" class="btn btn-ghost" id="atp-train">🏋️ Entraîner</button><button type="button" class="btn btn-ghost" id="atp-auto" title="Les plus puissantes ; celle qui a l'avantage de type sur le 1er ennemi passe en premier">⭐ Conseillée</button><button type="button" class="btn btn-primary" id="atp-done">✔ OK</button></div>
    </div>`;
  },

  atpBind() {
    const box = document.getElementById('modal-box'), ar = this._ar;
    box.querySelectorAll('[data-atp]').forEach(b => b.addEventListener('click', () => {
      AudioFX.play('click');
      if (b.dataset.atp === 'group') this._atp.group = !this._atp.group; else this._atp[b.dataset.atp] = b.dataset.v;
      this.atpRender();
    }));
    box.querySelectorAll('[data-atp-pick]').forEach(b => b.addEventListener('click', () => this.atpPick(Number(b.dataset.atpPick))));
    box.querySelectorAll('[data-atp-rm]').forEach(b => b.addEventListener('click', () => {
      AudioFX.play('click'); ar.teamSet = true; ar.team = ar.team.filter(u => u !== b.dataset.atpRm); this.renderArena(); this.atpRender();
    }));
    document.getElementById('atp-auto').addEventListener('click', () => {
      AudioFX.play('click'); ar.teamSet = true; ar.team = GameEngine.arenaAutoTeam(GameEngine.arenaRoster(), this.atpFoes()); this.renderArena(); this.atpRender();
    });
    const tr = document.getElementById('atp-train'); if (tr) tr.addEventListener('click', () => { AudioFX.play('click'); this.openTraining(); });
    document.getElementById('atp-done').addEventListener('click', () => { AudioFX.play('click'); this.closeModal(); });
  },

  // Redessine le sélecteur sans perdre la position de défilement
  atpRender() {
    const box = document.getElementById('modal-box'), st = box.scrollTop;
    box.innerHTML = this.atpHtml();
    this.atpBind();
    box.scrollTop = st;
  },

  atpPick(i) {
    const ar = this._ar, it = this._atpList[i];
    if (!it) return;
    if (ar.team.length >= CONFIG.ARENA.TEAM_SIZE) { this.showToast(`Équipe complète (${CONFIG.ARENA.TEAM_SIZE}) : retire une créature d’abord.`, 'cyan'); return; }
    const uid = it.uids.find(u => !ar.team.includes(u));
    if (!uid) { this.showToast('Tous les exemplaires de cette créature sont déjà dans l’équipe.', 'cyan'); return; }
    AudioFX.play('click');
    ar.teamSet = true; ar.team.push(uid);
    this.renderArena(); this.atpRender();
  },

  arenaTeamOpen() {
    this.openModal(this.atpHtml());
    this.atpBind();
  },

  // --- Entraînement : une bonne réponse = de l'XP pour la créature choisie (limité par jour, une erreur ne coûte rien) ---
  // Filtres de l'écran d'entraînement (gardés pendant la séance)
  _trf: { hideMax: true, type: 'all', sort: 'next' },

  openTraining() {
    if (!GameEngine.trainingOpen()) return;
    const left = GameEngine.trainingLeft(), F = this._trf, I = ARENA_DATA.TYPE_ICON;
    const all = GameEngine.arenaRoster().map(r => { const sp = state.specimens[r.uid], li = GameEngine.levelInfo(sp); return { r, li, frac: li.need ? li.into / li.need : 1, blocked: li.maxed || (li.atCap && !li.banked) || li.banked }; });
    const visible = all.filter(x => (F.type === 'all' || x.r.type === F.type) && !(F.hideMax && x.blocked));
    const hidden = all.filter(x => (F.type === 'all' || x.r.type === F.type) && F.hideMax && x.blocked).length;
    // Une ligne par espèce ; les exemplaires identiques (★, niveau, XP) sont regroupés « ×2 »
    const groups = new Map();
    visible.forEach(x => { if (!groups.has(x.r.speciesId)) groups.set(x.r.speciesId, { id: x.r.speciesId, r: x.r, pills: new Map() });
      const g = groups.get(x.r.speciesId), k = `${x.r.stars}|${x.li.level}|${x.li.into}`; const pl = g.pills.get(k); if (pl) pl.n++; else g.pills.set(k, { ...x, n: 1 }); });
    const list = [...groups.values()].map(g => { g.list = [...g.pills.values()].sort((a, b) => b.li.level - a.li.level || b.frac - a.frac); g.best = Math.max(...g.list.map(x => x.frac)); g.low = Math.min(...g.list.map(x => x.li.level)); return g; });
    list.sort(F.sort === 'low' ? (a, b) => a.low - b.low || a.r.name.localeCompare(b.r.name) : F.sort === 'name' ? (a, b) => a.r.name.localeCompare(b.r.name) : (a, b) => b.best - a.best || a.r.name.localeCompare(b.r.name));
    const rows = list.map(g => `<div class="tr-grp"><span class="tr-fig">${Art.species(g.r.speciesId, g.r.chromatic)}</span>
      <div class="tr-gmain"><strong>${I[g.r.type] || ''} ${g.r.name}</strong>
        <div class="tr-pills">${g.list.map(x => `<button type="button" class="tr-pill" data-tr="${x.r.uid}" ${left > 0 ? '' : 'disabled'} aria-label="Entraîner ${g.r.name}, niveau ${x.li.level}">
          <span class="tr-pt">${x.r.companion ? '' : '★'.repeat(x.r.stars || 1)} Niv.${x.li.level}${x.n > 1 ? ` ×${x.n}` : ''}</span><span class="progress-track tr-bar"><span class="progress-fill" style="width:${x.blocked ? 100 : Math.round(x.frac * 100)}%"></span></span></button>`).join('')}</div></div></div>`).join('');
    const chip = (grp, val, label) => `<button type="button" class="tr-chip${F[grp] === val ? ' on' : ''}" data-trf="${grp}:${val}" aria-pressed="${F[grp] === val}">${label}</button>`;
    this.openModal(`<div class="res-modal"><div class="tr-head"><span class="panel-title">🏋️ Entraînement</span><span class="tr-left${left > 0 ? '' : ' none'}">${left} restant${left > 1 ? 's' : ''}</span></div>
      <p class="ac-help" style="margin:0 0 6px;">Touche une créature, réponds juste à une question : elle gagne de l’XP. Une erreur ne coûte rien.</p>
      <div class="tr-filters">${chip('type', 'all', 'Tous')}${chip('type', 'Faune', '🐾')}${chip('type', 'Marin', '🌊')}${chip('type', 'Flore', '🌿')}<span class="tr-sep"></span>${chip('sort', 'next', 'Bientôt niv. +')}${chip('sort', 'low', 'Plus faibles')}${chip('sort', 'name', 'A-Z')}</div>
      <button type="button" class="tr-chip wide${F.hideMax ? ' on' : ''}" data-trf="hideMax:${!F.hideMax}" aria-pressed="${F.hideMax}">${F.hideMax ? `👁️ Au plafond cachées (${hidden}) · afficher` : '🙈 Cacher celles au plafond'}</button>
      <div class="tr-list">${rows || '<p class="dex-empty">Rien à entraîner avec ces filtres.</p>'}</div>
      <button type="button" class="btn" id="tr-close" style="width:100%;margin-top:8px;">Fermer</button></div>`);
    document.querySelectorAll('#modal-box [data-tr]').forEach(b => b.addEventListener('click', () => { AudioFX.play('click'); this.openTrainChoice(b.dataset.tr); }));
    document.querySelectorAll('#modal-box [data-trf]').forEach(b => b.addEventListener('click', () => { AudioFX.play('click'); const [k, v] = b.dataset.trf.split(':'); F[k] = k === 'hideMax' ? v === 'true' : v; this.openTraining(); }));
    document.getElementById('tr-close').addEventListener('click', () => { this.closeModal(); this.renderArena(); });
  },

  openTrainChoice(uid) {
    if (!GameEngine.trainingOpen()) return;
    const sp = state.specimens[uid]; if (!sp) return;
    const def = SPECIES[sp.speciesId], li = GameEngine.levelInfo(sp), X = CONFIG.LEVELS.TRAIN.XP;
    const rows = [['easy', 'Facile', '🟢'], ['medium', 'Moyen', '🔵'], ['hard', 'Difficile', '🟣']].map(([k, label, ic]) =>
      `<button class="btn btn-primary ord-row" data-diff="${k}"><span class="ord-top"><strong>${ic} ${label}</strong></span><small>+${X[k]} XP si la réponse est juste</small></button>`).join('');
    this.openModal(`<h2 style="text-align:center;margin-bottom:6px;">🏋️ ${def.name} <small>Niv. ${li.level}</small></h2>
      <p style="text-align:center;margin-bottom:10px;">${li.atCap && !li.maxed ? 'Au plafond de ses étoiles : l’XP sera gardée en réserve et libérée par une étoile (fusion).' : 'Plus la question est difficile, plus il gagne d’XP.'}</p>
      ${rows}<button class="btn btn-ghost" style="width:100%;" id="tr-back">← Retour</button>`);
    document.getElementById('tr-back').addEventListener('click', () => this.openTraining());
    document.querySelectorAll('#modal-box [data-diff]').forEach(b => b.addEventListener('click', () => {
      const diff = b.dataset.diff; this.closeModal();
      EffortBridge.requestAction('TRAIN', diff,
        () => {
          const r = GameEngine.trainSpecimen(uid, diff);
          if (!r.ok) { this.showToast('Plus d’entraînement aujourd’hui.', 'cyan'); return; }
          this.showToast(r.to > r.from ? `🎉 ${def.name} passe niveau ${r.to} !${this.unlockText(def, r.from, r.to)}` : `🏋️ ${def.name} : +${r.gained} XP`, 'gold');
          this.openTraining();
        },
        () => { this.showToast('Raté… pas d’XP, mais rien de perdu : réessaie !', 'cyan'); this.openTraining(); });
    }));
  },

  // Texte des déblocages entre deux niveaux (« · Débloque : Poison, la spéciale »)
  unlockText(def, from, to) {
    const names = [];
    for (let l = from + 1; l <= to; l++) GameEngine.arenaUnlocksAt(def, l).forEach(u => names.push(u.kind === 'special' ? `la spéciale (${ARENA_DATA.SPECIAL[def.type].name})` : ARENA_DATA.TECH[u.id].name));
    return names.length ? ` Débloque : ${names.join(', ')}.` : '';
  }
});
