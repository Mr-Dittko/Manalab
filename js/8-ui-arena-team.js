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
      const key = r.companion || !F.group ? r.uid : r.speciesId + (r.chromatic ? '*' : '');
      if (!map.has(key)) {
        const m = GameEngine.arenaMatch(r, foes);
        map.set(key, { speciesId: r.speciesId, name: r.name, type: r.type, rarity: SPECIES[r.speciesId].rarity, chromatic: r.chromatic, companion: r.companion, power: r.power, energy: r.energy, adv: m.adv, dis: m.dis, uids: [] });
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
      <span class="res-tile-rate">${I[it.type]} ⚔️ ${it.power}${it.energy < 100 ? ` ⚡${it.energy}%` : ''}</span>
      ${m ? `<span class="atp-ms">${m}</span>` : ''}
      ${it.uids.length > 1 ? `<span class="res-count">×${it.uids.length}</span>` : ''}
      ${k ? `<span class="atp-sel">✓${k > 1 ? k : ''}</span>` : ''}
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
      return r ? `<button type="button" class="arena-slot full atp-slot" data-atp-rm="${r.uid}" aria-label="Retirer ${r.name}"><span class="arena-order">${i + 1}</span><div class="afm-fig">${Art.species(r.speciesId, r.chromatic)}</div><strong>${r.name}</strong><small>${this.starsHtml(r.stars)} ${ARENA_DATA.TYPE_ICON[r.type]} ⚔️ ${r.power}</small></button>`
        : `<div class="arena-slot atp-slot"><span class="arena-order">${i + 1}</span><div class="arena-plus">＋</div><small>Libre</small></div>`;
    }).join('');
    const types = [['all', '🗂️ Tous'], ...['Marin', 'Flore', 'Faune'].map(t => [t, `${ARENA_DATA.TYPE_ICON[t]} ${t}`])];
    return `<div class="atp">
      <div class="panel-title" style="margin-bottom:6px;">🧩 Ton équipe <small>(${team.length}/${A.TEAM_SIZE} · ordre 1·2·3)</small></div>
      ${this.typeLegendHtml(foes)}
      <div class="arena-slots">${slots}</div>
      <div class="dex-filters">
        <div class="dex-row">${types.map(t => chip('type', t[0], t[1], F.type === t[0])).join('')}${chip('group', '', '📚 Grouper', F.group)}</div>
        <div class="dex-row">${this.ATP_SORTS.map(s => chip('sort', s[0], s[1], F.sort === s[0])).join('')}</div>
      </div>
      <div class="dex-count">▲ avantage de type · ▼ désavantage · touche une vignette pour l'ajouter, un emplacement pour la retirer</div>
      <div class="dex-grid res-grid atp-grid">${items.length ? items.map((it, i) => this.atpTileHtml(it, i, team, foes.length)).join('') : '<p class="dex-empty">Aucune créature avec ce filtre.</p>'}</div>
      <div class="atp-actions"><button type="button" class="btn btn-ghost" id="atp-auto" title="Les plus puissantes ; celle qui a l'avantage de type sur le 1er ennemi passe en premier">⭐ Conseillée</button><button type="button" class="btn btn-primary" id="atp-done">✔ Terminé</button></div>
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
  }
});
