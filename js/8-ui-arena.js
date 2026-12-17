/* ==========================================================================
   [8. UI - ARÈNE]
   Écrans : préparation (biome, difficulté, équipe) -> combat -> résultat.
   Aucune règle ici : tout passe par GameEngine.arena*. Le combat vit dans UI._ar.
   ========================================================================== */
Object.assign(UI, {
  _ar: { view: 'prep', page: 'hub', biome: 'lagoon', diff: 'easy', foes: null, team: [], fight: null, events: [], calc: true },

  _fx(n) { return (Math.round(n * 10) / 10).toString().replace('.', ','); },
  _hpBar(f) {
    const pct = Math.max(0, Math.round((f.hp / f.hpMax) * 100));
    return `<div class="progress-track arena-hp"><div class="progress-fill" style="width:${pct}%;background:linear-gradient(90deg,${pct > 50 ? '#22d39c,#14b8a6' : pct > 25 ? '#facc15,#f59e0b' : '#fb7185,#e11d48'});"></div></div>
      <small>${Math.ceil(f.hp)} / ${f.hpMax} PV</small>`;
  },
  _typePill(t) { return `<span class="type-pill">${ARENA_DATA.TYPE_ICON[t] || ''} ${t}</span>`; },
  // Écran autonome : la barre du bas et la mission sont masquées dans toute l'Arène, l'en-tête aussi en combat (arena.css)
  _arenaChrome() {
    const de = document.documentElement;
    if (this.activeTab === 'arena') { de.dataset.arena = this._ar.view; de.dataset.arenaPage = this._ar.view === 'prep' && !this._ar.boss ? (this._ar.page || 'hub') : ''; }
    else { delete de.dataset.arena; delete de.dataset.arenaPage; }
  },

  renderArena() {
    const c = document.getElementById('tab-arena');
    if (!c || this._ar.busy) return; // pas de rendu pendant l'animation du tour (8-ui-arena-fx.js)
    const v = this._ar.view;
    if (v !== 'prep') this._ar.page = 'hub';   // on revient toujours à l'accueil de l'Arène
    this._arenaChrome();
    const old = c.querySelector('.arena-roster'), sl = old ? old.scrollLeft : 0; // garde la position du carrousel
    const boss = !!this._ar.boss;
    c.innerHTML = `<div class="panel arena-panel${boss && v === 'fight' ? ' boss-mode' : ''}">${v === 'fight' ? this._arenaFight() : v === 'result' ? (boss ? this._bossResult() : this._arenaResult()) : (boss ? this._bossPrep() : this._arenaPrep())}</div>${v === 'prep' ? (boss ? this._bossGo() : this._arenaGo()) : ''}`;
    const nw = c.querySelector('.arena-roster');
    if (nw && sl) nw.scrollLeft = sl;
    this._arenaTips(v, boss);
  },

  // Explications au bon moment, une fois chacune (maybeTip espace les aides) : stats au 1er combat, statuts/techniques quand ils apparaissent,
  // spéciale quand elle est prête, spéciale ennemie quand elle est annoncée, XP après le résultat
  _arenaTips(v, boss) {
    const f = this._ar.fight; if (!f) return;
    if (v === 'result') { if (f.result && f.result.xp) this.maybeTip('xp'); return; }
    if (v !== 'fight' || f.over || f.boss) return;
    const me = f.team[f.front];
    if (f.foePending) return void this.maybeTip('foeSpecial', true);
    if (me && GameEngine.arenaSpecialInfo(f, me).ok) return void this.maybeTip('special', true);
    if (f.turns === 0) return void (this._ar.guided && Guide.active() || this.maybeTip('fightStats'));   // 1er combat guidé : les bulles de Tiki expliquent déjà les stats
    if (me && ((me.techs || []).length && f.turns >= 3 || [...f.team, ...f.foes].some(u => (u.fx || []).some(x => ARENA_DATA.TECH[x.id])))) this.maybeTip('techs');
  },

  // Emplacements d'équipe + carrousel de créatures (commun à l'Arène et aux combats de boss)
  _arenaTeamHtml(roster, team) {
    const ar = this._ar, A = CONFIG.ARENA, art = u => Art.species(u.speciesId, u.chromatic);
    const slots = Array.from({ length: A.TEAM_SIZE }, (_, i) => {
      const u = team[i];
      return u ? `<div class="arena-slot full slot-${SPECIES[u.speciesId].rarity}"><span class="arena-order">${i + 1}</span>
          <button type="button" class="as-card" data-action="arena" data-do="pick" data-id="${u.uid}" aria-label="Retirer ${u.name}"><div class="afm-fig">${art(u)}</div><strong>${u.companion ? '💞 ' : ''}${u.name}</strong>${u.item ? this.itemBadgeHtml(u.item, 'corner') : ''}${this.unitStars(u) ? `<small>${this.unitStars(u)}</small>` : ''}
            <small>${ARENA_DATA.TYPE_ICON[u.type] || ''} ${u.type} · Niv.${u.level}</small><small>⚔️ ${u.power} · ❤️ ${u.hpMax}</small><small>⚡ ${u.speed} · 🛡️ ${u.defense}</small></button>
          <div class="as-move"><button type="button" data-action="arena" data-do="mv" data-id="${u.uid}" data-dir="-1" aria-label="Reculer d’une place" ${i === 0 ? 'disabled' : ''}>◀</button><button type="button" data-action="arena" data-do="mv" data-id="${u.uid}" data-dir="1" aria-label="Avancer d’une place" ${i === team.length - 1 ? 'disabled' : ''}>▶</button></div></div>`
        : `<div class="arena-slot"><span class="arena-order">${i + 1}</span><div class="arena-plus">＋</div><small>Choisis</small></div>`;
    }).join('');
    // Le carrousel de toutes les créatures est remplacé par le sélecteur (8-ui-arena-team.js)
    const cards = `${team.length ? '' : '<p class="ac-help">Compose ton équipe : choisis tes créatures, ou prends l’équipe conseillée.</p>'}
      <button type="button" class="btn btn-primary arena-pickbtn" data-action="arena" data-do="teamopen">🔎 Choisir mes créatures <small>(${roster.length})</small></button>`;

    return { slots, cards };
  },

  // --- 1. Préparation : 3 gestes (terrain, adversaires, équipe) + bouton Combattre toujours visible ---
  _arenaPrep() {
    const ar = this._ar, A = CONFIG.ARENA;
    const roster = GameEngine.arenaRoster();
    ar.team = ar.team.filter(u => roster.some(r => r.uid === u));
    if (ar.team.length === 0 && !ar.teamSet && state.arena.fights < 1) ar.team = roster.slice(0, A.TEAM_SIZE).map(r => r.uid); // premier combat : équipe prête ; ensuite, c'est à toi de la composer
    if (!ar.foes) { ar.foes = GameEngine.arenaPreview(ar.biome, ar.diff); ar.plan = null; ar.chart = false; } // nouveaux ennemis = nouveau calcul
    const team = ar.team.map(u => roster.find(r => r.uid === u));
    const sy = GameEngine.arenaSynergy(team);
    const art = u => Art.species(u.speciesId, u.chromatic);

    const biomes = BIOME_ORDER.filter(id => GameEngine.arenaBiomeOpen(id)).map(id =>
      `<button class="place-tab ${id === ar.biome ? 'active' : ''}" data-action="arena" data-do="biome" data-id="${id}">${BIOMES[id].icon} ${BIOMES[id].short}</button>`).join('');
    const diffs = ['easy', 'medium', 'hard'].map(d =>
      !GameEngine.arenaDiffOpen(ar.biome, d)
      ? `<button class="arena-diff locked" disabled aria-disabled="true"><strong>🔒 ${ARENA_DATA.DIFF_LABEL[d]}</strong><small>Gagne en ${ARENA_DATA.DIFF_LABEL[d === 'hard' ? 'medium' : 'easy']}</small></button>`
      : `<button class="arena-diff ${d === ar.diff ? 'on' : ''}" data-action="arena" data-do="diff" data-id="${d}">
        <strong>${ARENA_DATA.DIFF_LABEL[d]}</strong><small>${A.ENEMY_COUNT[d]} ennemi${A.ENEMY_COUNT[d] > 1 ? 's' : ''}</small>
        <small>−${Utils.formatNum(GameEngine.arenaCost(ar.biome, d))} / +${Utils.formatNum(GameEngine.arenaReward(ar.biome, d))} ✦</small></button>`).join('');
    const foes = ar.foes.map(f => `<div class="arena-foe-mini"><div class="afm-fig">${art(f)}</div>
      <strong>${f.name}</strong><small>${this.starsHtml(f.stars)}</small><small>${ARENA_DATA.TYPE_ICON[f.type] || ''} ${f.type} · Niv.${f.level}</small><small>⚔️ ${f.power}</small><small>⚡ ${f.speed} · 🛡️ ${f.defense}</small>${f.techs.length ? `<small title="Techniques">✨ ${f.techs.map(id => ARENA_DATA.TECH[id].icon).join(' ')}</small>` : ''}${f.level >= CONFIG.ARENA.SPECIAL.LEVEL ? '<small>🌟 Spéciale</small>' : ''}</div>`).join('');
    const { slots, cards } = this._arenaTeamHtml(roster, team);
    // Accueil en scène (js/8-ui-arena-hub.js) + 3 sous-pages courtes : terrain/adversaires, équipe, plan de bataille
    const parts = {
      terrain: `<div class="arena-step"><h3 class="arena-h">Terrain</h3><div class="place-switch" style="display:flex;">${biomes}</div><div class="arena-diffs">${diffs}</div></div>
      <div class="arena-step"><h3 class="arena-h">Adversaires <span class="arena-h-btns"><button class="btn btn-sm btn-ghost arena-mini-btn arena-types-btn" data-action="arena" data-do="types">🧠 Types</button><button class="btn btn-sm btn-ghost arena-mini-btn" data-action="arena" data-do="reroll">🎲 Autres</button></span></h3>
        <div class="arena-foes">${foes}</div>${this.typeLegendHtml(ar.foes)}</div>`,
      team: `<div class="arena-step"><h3 class="arena-h">Équipe <small>(ordre 1·2·3)</small> <button class="btn btn-sm btn-ghost arena-mini-btn" data-action="arena" data-do="auto" title="Les plus puissantes, celle qui a l’avantage de type en premier">⭐ Conseillée</button></h3>
        <div class="arena-slots">${slots}</div>${this.itemTeamSummaryHtml(team)}
        <div class="arena-pickrow">${cards}<button class="btn btn-sm btn-ghost arena-mini-btn" data-action="arena" data-do="train" style="margin-top:6px;">🏋️ Entraîner mes créatures</button></div></div>`,
      plan: this._arenaPlan(team, ar.foes, sy)
    };
    return this._arenaPage(parts, { team, foes: ar.foes, sy });
  },

  // Bouton collant hors du .panel (backdrop-filter casserait position:fixed/sticky) : toujours visible
  _arenaGo() {
    const ar = this._ar, cost = GameEngine.arenaCost(ar.biome, ar.diff), enough = state.shards >= cost, n = ar.team.length;
    const ok = enough && n, label = !n ? 'Choisis une créature' : !enough ? `Il manque ${Utils.formatNum(cost - state.shards)} ✦` : `⚔️ Combattre (−${Utils.formatNum(cost)} ✦)`;
    // Plan pas encore fait : bouton violet bien visible à côté de « Combattre » (bonus de dégâts offert)
    const plan = !ar.plan && n ? `<button class="btn btn-purple arena-go-plan" data-action="arena" data-do="plan">🧮 Plan<small>+${Math.round(GameEngine.arenaPlanBonus(ar.diff) * 100)} %</small></button>` : '';
    return `<div class="arena-go${plan ? ' with-plan' : ''}">${plan}<button class="btn ${ok ? 'btn-gold' : 'btn-ghost'}" data-action="arena" data-do="start" ${ok ? '' : 'disabled'}>${label}</button></div>`;
  },

  // --- 2. Combat ---
  _arenaLine(e) {
    const me = e.side === 'me', ic = me ? '🟦' : '🟥';
    if (e.t === 'heal') return e.src === 'tech' ? `💚 ${e.name} se soigne : +${e.amount} PV.` : `🧪 ${e.name} récupère ${e.amount} PV.`;
    if (e.t === 'tech') { const d = ARENA_DATA.TECH[e.id]; return `${ic} ${e.att} · ${d.icon} ${d.name} (${Math.round(e.chance * 100)} %) : ${e.hit ? (e.dmg ? `${e.def} est touché ! −${e.dmg} PV` : d.target === 'self' ? 'réussi !' : `${e.def} est touché !`) : 'raté…'}`; }
    if (e.t === 'special') { const d = ARENA_DATA.SPECIAL[e.type], T = ARENA_DATA.TECH, parts = [];
      if (e.dmg) parts.push(`−${e.dmg} PV`);
      if (e.healed.length) parts.push(`l'équipe récupère ${e.healed.map(h => h.amount).reduce((a, b) => a + b, 0)} PV`); else if (e.type === 'Flore') parts.push('équipe déjà en forme');
      if (e.selfHeal) parts.push(`se soigne de ${e.selfHeal} PV`);
      (e.statuses || []).forEach(id => parts.push(`${T[id].icon} ${T[id].name}`)); if (e.purged) parts.push('✨ statuts purifiés');
      return `✨ ${e.att} · ${d.icon} ${d.name}${e.ok ? '' : ' (effet réduit)'} : ${parts.join(' · ')}`; }
    if (e.t === 'dot') return `${ARENA_DATA.TECH[e.kinds[0]].icon} ${e.name} perd ${e.amount} PV.`;
    if (e.t === 'charge') return `⚠️ ${e.name} prépare ${e.special} !`;
    if (e.t === 'foespecial') return `⚡ ${e.att} · ${e.name}${e.choice === 'parry' ? ' (paré)' : e.dodged ? ' (esquivé)' : ''} : ${e.dmg > 0 ? `−${e.dmg} PV` : 'aucun dégât'}${(e.statuses || []).map(id => ` · ${ARENA_DATA.TECH[id].icon} ${ARENA_DATA.TECH[id].name}`).join('')}${e.selfHeal ? ` · se soigne de ${e.selfHeal} PV` : ''}`;
    if (e.t === 'reflect') return `🌵 ${e.name} subit ${e.amount} PV de contre-coup.`;
    if (e.t === 'stunned') return `😴 ${e.name} est étourdi : il passe son tour !`;
    if (e.t === 'rage') return e.phase ? `${e.label} : ${e.name} devient ${e.to} (phase ${e.phase}/3) !` : `🔥 ${e.name} entre en RAGE : il devient ${e.to} !`;
    if (e.t === 'swap') return `🔄 ${e.name} entre au combat.`;
    if (e.t === 'enter') return `➡️ ${e.name} entre au combat.`;
    if (e.t === 'ko') return `💫 ${e.name} est K.O. !`;
    const atk = e.label || ARENA_DATA.ATTACKS[e.attackId].names[e.attType] || 'Attaque';
    return `${ic} ${e.att} · ${atk} : ${e.hit ? (e.crit ? `💥 CRITIQUE ! −${e.dmg} PV` : `touché ! −${e.dmg} PV`) : 'raté…'}`;
  },

  // Scène d'arène : décor CSS (arena.css) + deux créatures face à face + boîtes de PV.
  // Les data-side / data-uid servent aux animations (8-ui-arena-fx.js, étape suivante).
  _arenaScene(f, me, foe) {
    const hud = (u, side, arr, front) => `<div class="as-hud ${side}" data-side="${side}">${this._asHudInner(u, u, arr, front, i => arr[i].hp <= 0)}</div>`;
    const bs = !!f.boss;   // combat de boss : sprite du boss détouré, grand et centré sur son estrade, devant le décor d'arène
    return `<div class="arena-scene biome-${f.biome} diff-${f.diff}${bs ? ' boss-scene' : ''}${bs && f.boss.rage ? ' enraged' : ''}">
      <div class="as-stands"></div><div class="as-light l1"></div><div class="as-light l2"></div>
      <div class="as-floor"></div><div class="as-plat foe"></div><div class="as-plat me"></div>
      <div class="as-turn">${f.boss ? `Tour ${f.turns + 1} · Boss` : `Tour ${f.turns + 1} · Ennemis restants : ${f.foes.filter(x => x.hp > 0).length}`}</div>
      <div class="as-call" aria-live="polite"></div>
      <div class="as-unit foe" data-side="foe"><div class="as-fig">${bs ? `<img class="boss-banner" src="${foe.bossId === 'guardian' ? 'img/gardien/gardien_alpha.webp' : `img/boss/${foe.bossId}.webp`}" alt="" draggable="false">` : this._unitArt(foe)}</div></div>
      <div class="as-unit me" data-side="me"><div class="as-fig">${Art.species(me.speciesId, me.chromatic)}</div></div>
      ${hud(foe, 'foe', f.foes, f.foeFront)}${hud(me, 'me', f.team, f.front)}
      <button class="as-skip" data-action="arena" data-do="skip" aria-label="Passer l'animation"></button>
    </div>`;
  },

  // Contenu d'une boîte de PV (réutilisé par les animations quand une créature entre).
  // hp : { hp, hpMax } affichés ; isDead(i) : pastille K.O. de l'unité i.
  _fxPills(u) { return u && (u.level || (u.fx && u.fx.length)) ? `<span class="as-fx">${(u.fx || []).filter(x => ARENA_DATA.TECH[x.id]).map(x => ARENA_DATA.TECH[x.id].icon).join('')}${u.level ? ` <b>Niv.${u.level}</b>` : ''}</span>` : ''; },
  _asHudInner(u, hp, arr, front, isDead) {
    const dead = typeof isDead === 'function' ? isDead : i => isDead.has(i);
    const pips = arr.map((t, i) => `<i class="${dead(i) ? 'ko' : i === front ? 'on' : ''}"></i>`).join('');
    return `<div class="as-name"><strong>${u.name}</strong>${u.item ? this.itemBadgeHtml(u.item) : ''}${this.unitStars(u)}${this._typePill(u.type)}</div>
      ${this._hpBar({ hp: hp.hp, hpMax: hp.hpMax })}<div class="as-pips" aria-hidden="true">${pips}</div>${this._fxPills(u)}`;
  },

  // Ligne d'XP et niveaux gagnés (résultat d'un combat normal ou de boss)
  _xpHtml(f, r) {
    if (!r.xp) return '';
    return `<div>🏋️ +${r.xp} XP pour ${f.fought.length > 1 ? 'chaque créature qui a combattu' : 'ta créature'}.${(r.levels || []).map(l => `<br>🎉 <strong>${l.name}</strong> passe niveau <strong>${l.to}</strong> !${this.unlockText(SPECIES[state.specimens[l.uid] ? state.specimens[l.uid].speciesId : f.team[0].speciesId], l.from, l.to)}`).join('')}</div>`;
  },

  // Joue un tour (moteur) puis l'animation, puis l'écran final
  _arenaRunTurn(action) { this._arenaPlayEvents(GameEngine.arenaTurn(this._ar.fight, action)); },
  _arenaPlayEvents(ev) {
    const ar = this._ar;
    ar.events.push(...ev);
    this.arenaPlay(ev).then(() => (ar.fight && ar.fight.over ? this.arenaFinale(ar.fight.won) : null)).then(() => {
      if (ar.fight && ar.fight.over) ar.view = 'result';
      this.renderArena();
    });
  },

  _arenaFight() {
    const ar = this._ar, f = ar.fight, me = f.team[f.front], foe = f.foes[f.foeFront];
    const mult = GameEngine.arenaTypeMult(me.type, foe.type);
    const pct = Math.round(Math.abs(mult - 1) * 100);
    const plan = f.plan ? `<div class="arena-adv good">🧮 Plan de bataille : +${Math.round(f.plan * 100)} % de dégâts</div>` : '';
    const banner = plan + (mult > 1 ? `<div class="arena-adv good">🔥 Avantage de type +${pct} %</div>`
      : mult < 1 ? `<div class="arena-adv bad">❄️ Désavantage de type −${pct} %</div>` : '');
    const stunNote = GameEngine.fxGet(me, 'stun') ? `<div class="arena-adv bad">😴 ${me.name} est étourdi : s’il attaque, il passe son tour (change de créature pour y échapper)</div>` : '';
    const fs = !f.boss && !f.foePending && (foe.level || 1) >= CONFIG.ARENA.SPECIAL.LEVEL && !foe.specialUsed ? `<div class="arena-adv bad">⚠️ ${foe.name} a une spéciale (${ARENA_DATA.SPECIAL[foe.type].name}) : ${'●'.repeat(Math.min(foe.charge || 0, CONFIG.ARENA.SPECIAL.CHARGE))}${'○'.repeat(Math.max(0, CONFIG.ARENA.SPECIAL.CHARGE - (foe.charge || 0)))}</div>` : '';
    const first = GameEngine.arenaFoeFirst(f), order = f.boss ? '' : `<div class="arena-adv ${first ? 'bad' : 'good'}">⚡ ${first ? 'Il frappe en premier' : 'Tu frappes en premier'} (${Math.round(GameEngine.effSpeed(me))} contre ${Math.round(GameEngine.effSpeed(foe))}) · 🛡️ il encaisse ${Math.round(GameEngine.defenseFactor(foe) * 100)} %</div>`;
    const atks = ARENA_DATA.ATTACK_ORDER.map(id => {
      const info = GameEngine.arenaAttackInfo(me, foe, id, { bonus: f.bonus, boost: f.boostActive, crit: f.crit });
      const d = ARENA_DATA.ATTACKS[id];
      return `<button class="arena-atk" data-action="arena" data-do="attack" data-id="${id}">
        <span class="atk-ic">${d.icon}</span><strong>${d.names[me.type]}</strong>
        <span class="atk-nums">${Math.round(info.hit * 100)} % · ${info.dmg} dégâts</span>
        ${info.crit && ar.calc ? `<small>critique ${Math.round(info.crit * 100)} % (×${CONFIG.ARENA.CRIT_MULT})</small>` : ''}
        ${ar.calc ? `<small class="atk-exp">≈ ${this._fx(info.expected)} par coup</small>` : ''}</button>`;
    }).join('');
    const techs = (me.techs || []).map(id => {
      const d = ARENA_DATA.TECH[id], T = CONFIG.ARENA.TECH[id], info = GameEngine.arenaTechInfo(f, me, id);
      return `<button class="arena-atk arena-tech" data-action="arena" data-do="tech" data-id="${id}" ${info.ok ? '' : 'disabled'}>
        <span class="atk-ic">${d.icon}</span><strong>${d.name}</strong>
        <span class="atk-nums">${info.ok ? `${Math.round(info.hit * 100)} % de réussite` : info.why}</span>
        <small>${d.target === 'self' ? '🫵 ' : '🎯 '}${d.desc(T)}</small></button>`;
    }).join('') + ((me.techLocked || []).map(t => { const d = ARENA_DATA.TECH[t.id];
      return `<button class="arena-atk arena-tech locked" disabled><span class="atk-ic">🔒</span><strong>${d.name}</strong><span class="atk-nums">niveau ${t.lvl}</span><small>${d.desc(CONFIG.ARENA.TECH[t.id])}</small></button>`; }).join(''));
    const showTech = ar.techOpen && techs;
    const sp = f.boss && f.boss.pending ? null : GameEngine.arenaSpecialInfo(f, me), sd = ARENA_DATA.SPECIAL[me.type], S = CONFIG.ARENA.SPECIAL;
    const special = !sp ? '' : sp.ok
      ? `<button class="btn btn-gold arena-special" data-action="arena" data-do="special">✨ ${sd.icon} ${sd.name} — prête !<small>${ARENA_DATA.specialText(me.type, me.rarity)} · une question de maths : bonne réponse = effet complet, sinon effets réduits et sans statut</small></button>`
      : `<div class="arena-special-gauge" aria-label="Jauge de spéciale ${sp.charge} sur ${sp.need}">✨ ${sd.name} : ${f.team[f.front].specialUsed ? 'déjà utilisée' : (me.level || 1) < S.LEVEL ? `🔒 niveau ${S.LEVEL}` : `${'●'.repeat(sp.charge)}${'○'.repeat(sp.need - sp.charge)} (attaque ou encaisse pour la charger)`}</div>`;
    const bench = f.team.map((t, i) => i === f.front ? '' :
      `<button class="arena-bench" data-action="arena" data-do="swap" data-id="${i}" ${t.hp <= 0 ? 'disabled' : ''}>
        <div class="arena-fig-xs">${Art.species(t.speciesId, t.chromatic)}</div><small>${t.hp <= 0 ? 'K.O.' : `${Math.ceil(t.hp)} PV`}</small></button>`).join('');
    const lastMine = [...ar.events].reverse().find(e => e.t === 'attack' && e.side === 'me');
    const why = ar.calc && lastMine ? `<div class="why-box">🔍 <strong>${ARENA_DATA.ATTACKS[lastMine.attackId].names[lastMine.attType]}</strong> : ${Math.round(lastMine.info.hit * 100)} % × ${lastMine.info.dmg} dégâts = ${this._fx(lastMine.info.hit * lastMine.info.dmg)} en moyenne par coup${lastMine.info.crit ? ' (hors critique)' : ''}.</div>` : '';
    return `
      ${this._arenaScene(f, me, foe)}
      ${banner}${order}${stunNote}${fs}
      ${f.boss ? this._bossPanel(f) : ''}
      ${f.foePending ? this._bossSpecialHtml(f, f.foePending, 'fspecial', foe.name) : `<div class="arena-atks${showTech ? ' techs' : ''}">${f.boss && f.boss.pending ? '' : showTech ? techs : atks}</div>`}
      ${f.foePending ? '' : special}
      <div class="arena-actions compact"${f.foePending ? ' hidden' : ''}>
        ${!techs || (f.boss && f.boss.pending) ? '' : `<button class="btn btn-sm btn-ghost ${showTech ? 'on' : ''}" data-action="arena" data-do="techs" aria-pressed="${!!showTech}">${showTech ? '⚔️ Attaques' : '✨ Techniques'}</button>`}${f.boss ? '' : this.tipBtn(me.level >= CONFIG.ARENA.SPECIAL.LEVEL ? 'special' : techs ? 'techs' : 'fightStats')}
        <button class="btn btn-sm btn-ghost ${ar.calc ? 'on' : ''}" data-action="arena" data-do="calc" aria-label="Afficher ou masquer l’espérance de dégâts" aria-pressed="${!!ar.calc}">🔍 Calcul</button>
        <button class="btn btn-sm btn-purple" data-action="arena" data-do="boost" aria-label="Concentration : plus de précision au prochain coup" ${f.boosts > 0 && !f.boostActive ? '' : 'disabled'}>🎯 ×${f.boosts} ${f.boostActive ? '✓' : ''}</button>
        <button class="btn btn-sm btn-ghost" data-action="arena" data-do="potion" aria-label="Potion de soin" ${state.market.potions > 0 && me.hp < me.hpMax ? '' : 'disabled'}>🧪 ×${state.market.potions}</button>
        <button class="btn btn-sm btn-ghost" data-action="arena" data-do="quit" aria-label="Abandonner le combat">🏳️</button>
      </div>
      ${bench && !f.foePending ? `<div class="arena-benchrow"><small>🔄 Changer ${f.boss && f.boss.freeSwap ? '(<strong>gratuit</strong> : analyse réussie !)' : '(prend ton tour)'}</small>${bench}</div>` : ''}
      ${why}
      <div class="arena-log">${ar.events.slice(-2).map(e => `<div>${this._arenaLine(e)}</div>`).join('') || '<div>Choisis ton attaque !</div>'}</div>`;
  },

  // --- 3. Résultat ---
  _arenaResult() {
    const f = this._ar.fight, r = f.result, A = CONFIG.ARENA;
    const obs = f.tries ? Math.round((f.hits / f.tries) * 100) : 0, exp = f.tries ? Math.round((f.expHits / f.tries) * 100) : 0;
    const left = Math.max(0, A.PREP_CAP[f.biome] - state.arena.prep[f.biome]);
    const hero = f.team.find(t => t.hp > 0) || f.team[f.front];
    return `
      <div class="arena-podium ${r.won ? 'win' : 'lose'}"><div class="ap-fig">${Art.species(hero.speciesId, hero.chromatic)}</div></div>
      <div style="text-align:center;">
        <h2>${r.won ? '🏆 Victoire !' : '💫 Défaite…'}</h2>
        ${r.won ? `<p>+${Utils.formatNum(r.shards)} ✦ · +1 Mana ${{ raw: 'brut', pure: 'pur', prismatic: 'prismatique' }[r.mana]}
          ${r.prep ? `<br>🎯 Préparation du boss : +${r.prep} (${left > 0 ? `encore ${left} possible${left > 1 ? 's' : ''}` : 'plafond atteint, le reste viendra des exercices'})` : ''}</p>`
          : '<p>Tu as perdu ton droit d’entrée. Essaie l’avantage de type, un changement de créature ou la Concentration.</p>'}
      </div>
      <div class="arena-stats">
        ${this._xpHtml(f, r)}
        <div>⚡ ${r.tired} créature${r.tired > 1 ? 's' : ''} fatiguée${r.tired > 1 ? 's' : ''} (−${CONFIG.ENERGY.FIGHT_COST} % d’énergie).${state.unlocked.market || state.teacherMode ? ' Elles mangent à la 🍳 Cuisine du Village.' : ''}</div>
        <div>📊 <strong>Bilan de maths</strong></div>
        <div>• Tes attaques ont touché <strong>${f.hits} fois sur ${f.tries}</strong> (${obs} %).</div>
        <div>• Avec les attaques choisies, on attendait <strong>${exp} %</strong> de touches (${this._fx(f.expHits)} sur ${f.tries}). L’écart vient du hasard : plus on joue de coups, plus le résultat se rapproche de la probabilité.</div>
        <div>• Dégâts moyens par tour : <strong>${this._fx(f.dmgDealt / Math.max(1, f.turns))}</strong> (en ${f.turns} tours).</div>
      </div>
      ${this.methodDeferCardHtml()}
      <div class="arena-actions">
        <button class="btn btn-primary" data-action="arena" data-do="again">↻ Rejouer</button>
        ${r.won ? '' : '<button class="btn btn-ghost" data-action="arena" data-do="types">🧠 Revoir les types</button>'}
        <button class="btn btn-ghost" data-action="arena" data-do="back">Retour</button>
      </div>`;
  },

  // --- Actions (délégation : data-action="arena" data-do="…") ---
  arenaAction(d) {
    const ar = this._ar, A = CONFIG.ARENA;
    if (ar.busy) { if (d.do === 'skip') ar.skip = true; return; } // animation en cours : seul « Passer » compte
    switch (d.do) {
      case 'biome': ar.biome = d.id; if (!GameEngine.arenaDiffOpen(ar.biome, ar.diff)) ar.diff = 'easy'; ar.foes = null; break;
      case 'diff': if (!GameEngine.arenaDiffOpen(ar.biome, d.id)) break; ar.diff = d.id; ar.foes = null; break;
      case 'reroll': ar.foes = null; break;
      case 'auto': ar.teamSet = true; ar.team = GameEngine.arenaAutoTeam(GameEngine.arenaRoster(), ar.boss ? [GameEngine.bossFighter(ar.boss)] : ar.foes); break;
      case 'page': ar.page = d.id; break;
      case 'hubgo': {   // Combattre depuis l'accueil : sans équipe → on t'envoie la composer ; sinon, combat
        const cost = GameEngine.arenaCost(ar.biome, ar.diff);
        if (!ar.team.length) { ar.page = 'team'; this.showToast('Choisis d’abord une créature pour ton équipe.', 'cyan'); break; }
        if (state.shards < cost) { this.showToast(`Il manque ${Utils.formatNum(cost - state.shards)} ✦ pour entrer.`, 'danger'); return; }
        return this.arenaAction({ do: 'start' });
      }
      case 'types': this.typesLesson(); return;
      case 'teamopen': this.arenaTeamOpen(); return;
      case 'train': this.openTraining(); return;
      case 'mv': { const i = ar.team.indexOf(d.id), j = i + Number(d.dir); if (i >= 0 && j >= 0 && j < ar.team.length) [ar.team[i], ar.team[j]] = [ar.team[j], ar.team[i]]; ar.teamSet = true; break; }
      case 'lead': { const i = ar.team.indexOf(d.id); if (i > 0) ar.team.unshift(ar.team.splice(i, 1)[0]); break; }
      case 'bstart': case 'bweak': case 'bspecial': case 'bplan': case 'banalyse': return this.bossAction(d);
      case 'chart': ar.chart = !ar.chart; break;
      case 'plan': {
        const roster = GameEngine.arenaRoster(), team = ar.team.map(u => roster.find(r => r.uid === u)).filter(Boolean), bonus = GameEngine.arenaPlanBonus(ar.diff);
        EffortBridge.requestAction('ARENA_PLAN', ar.diff,
          () => { ar.plan = { ok: true, bonus }; this.renderArena(); },
          () => { ar.plan = { ok: false, bonus: 0 }; this.renderArena(); },
          { question: GameEngine.arenaPlanQuestion(ar.foes, team, ar.diff), title: '🧮 Plan de bataille' });
        return;
      }
      case 'pick': {
        ar.teamSet = true;
        const i = ar.team.indexOf(d.id);
        if (i >= 0) ar.team.splice(i, 1);
        else if (ar.team.length < A.TEAM_SIZE) ar.team.push(d.id);
        else this.showToast(`Équipe complète (${A.TEAM_SIZE}) : retire une créature d’abord.`, 'cyan');
        break;
      }
      case 'start': {
        const first = state.arena.fights < 1;   // le compteur monte dès l'entrée
        const f = GameEngine.arenaStart(ar.team, ar.biome, ar.diff, ar.foes, ar.plan && ar.plan.ok ? ar.plan.bonus : 0);
        if (!f) { this.showToast('Pas assez d’Éclats pour entrer dans l’Arène.', 'danger'); return; }
        ar.guided = !ar.boss && first;   // 1er combat : Tiki commente (js/2-guide.js)
        ar.fight = f; ar.events = []; ar.techOpen = false; ar.view = 'fight'; ar.calc = ar.biome === 'lagoon';
        this.renderArena(); this.arenaIntro(); // écran « VS » (8-ui-arena-show.js)
        return;
      }
      case 'calc': ar.calc = !ar.calc; break;
      case 'techs': ar.techOpen = !ar.techOpen; if (ar.techOpen) this.maybeTip('techs', true); break;
      case 'attack': case 'tech': case 'swap': case 'potion':
        if (d.do === 'tech') ar.techOpen = false;
        this._arenaRunTurn(d.do === 'swap' ? { type: 'swap', index: Number(d.id) } : d.do === 'potion' ? { type: 'potion' } : d.do === 'tech' ? { type: 'tech', id: d.id } : { type: 'attack', id: d.id });
        return;
      case 'fspecial': if (ar.fight && ar.fight.foePending) this._arenaPlayEvents(GameEngine.arenaFoeSpecialChoice(ar.fight, d.id)); return;
      case 'special': {
        const me = ar.fight.team[ar.fight.front];
        if (!GameEngine.arenaSpecialInfo(ar.fight, me).ok) return;
        ar.techOpen = false;
        EffortBridge.requestAction('ARENA_SPECIAL', ar.fight.diff,
          () => { this.showToast('✨ Bonne réponse : attaque spéciale à pleine puissance !', 'gold'); this._arenaRunTurn({ type: 'special', ok: true }); },
          () => { this.showToast('Mauvaise réponse : la spéciale n’a que la moitié de sa puissance.', 'cyan'); this._arenaRunTurn({ type: 'special', ok: false }); });
        return;
      }
      case 'boost':
        EffortBridge.requestAction('ARENA_BOOST', 'flash',
          () => { if (GameEngine.arenaArmBoost(ar.fight)) this.showToast(`🎯 Concentration : +${Math.round(A.BOOST_ACC * 100)} points de précision au prochain coup !`, 'gold'); this.renderArena(); },
          () => { this.showToast('Concentration manquée… pas de bonus.', 'cyan'); });
        return;
      case 'quit': ar.fight = null; ar.view = 'prep'; ar.foes = null; break;
      case 'again': GameEngine.methodDeferClear(); ar.view = 'prep'; ar.foes = null; ar.fight = null; if (ar.boss) ar.plan = null; break;
      case 'back': { GameEngine.methodDeferClear(); const b = ar.boss, won = ar.fight && ar.fight.won; ar.view = 'prep'; ar.foes = null; ar.fight = null; ar.boss = null; if (b === 'final' && won) { this.goToTab('map'); this.openMeteorModal(); return; } this.goToTab(b ? (b === 'final' ? 'map' : 'biome') : 'map'); return; }
    }
    this.renderArena();
  }
});
