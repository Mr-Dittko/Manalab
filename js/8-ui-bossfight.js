/* ==========================================================================
   [8. UI - COMBAT DE BOSS DE BIOME]
   Se joue dans l'écran d'Arène (UI._ar.boss = id du biome) : préparation (boss + équipe + Plan de bataille),
   combat (point faible, attaque spéciale annoncée), bilan. Aucune règle ici : tout passe par GameEngine.bossFight*.
   ========================================================================== */
Object.assign(UI, {
  // Illustration d'un combattant : le boss a son propre dessin, les créatures leur espèce
  _unitArt(u) { return u.boss ? Art.boss(u.bossId) : Art.species(u.speciesId, u.chromatic); },

  // Fiche d'affichage d'un boss : biome ou Gardien Alpha (id 'final')
  _bossBiome(id) {
    if (id !== 'final') return BIOMES[id];
    return { icon: '🐙', short: ENDINGS.finalBoss.short, skill: 'toutes les compétences', germ: null, boss: { id: 'guardian', name: 'Gardien Alpha, la pieuvre ancienne', short: ENDINGS.finalBoss.short } };
  },

  // Entrée depuis l'écran Zone ou la Pierre
  bossFightEnter(id) {
    if (!GameEngine.bossFightOpen(id)) { this.showToast('Ce boss n’est pas encore accessible.', 'cyan'); return; }
    const ar = this._ar;
    if (id !== 'final') this.viewBiome = id; // le retour du combat ramène à la Zone de ce boss
    ar.boss = id; ar.view = 'prep'; ar.fight = null; ar.foes = null; ar.plan = null; ar.teamSet = false; ar.team = [];
    this.goToTab('arena');
  },

  // --- Préparation ---
  _bossPrep() {
    const ar = this._ar, id = ar.boss, B = this._bossBiome(id), C = CONFIG.BOSSFIGHT, foe = GameEngine.bossFighter(id), BF = C.BOSSES[id];
    const roster = GameEngine.arenaRoster();
    ar.team = ar.team.filter(u => roster.some(r => r.uid === u));
    if (ar.team.length === 0 && !ar.teamSet && state.arena.fights < 1) ar.team = GameEngine.arenaAutoTeam(roster, [foe]);
    const team = ar.team.map(u => roster.find(r => r.uid === u));
    const sy = GameEngine.arenaSynergy(team), { slots, cards } = this._arenaTeamHtml(roster, team);
    const adv = GameEngine.arenaLeadAdvice(team, [foe]);
    const pct = Math.round(GameEngine.bossPlanBonus() * 100), pl = ar.plan;
    const plan = !pl ? `<p class="ac-help">À calculer avec le bouton violet <strong>🧮 Plan</strong> : <strong>+${pct} % de dégâts</strong> si tu réussis.</p>`
      : pl.ok ? `<div class="ac-ok">✅ Plan réussi : <strong>+${pct} % de dégâts</strong> pour ce combat !</div>`
      : `<div class="ac-alert">❌ Plan raté : pas de bonus cette fois.</div>`;
    const tip = !adv ? '' : adv.state === 'ok' ? `<div class="ac-tip">✅ Ton n°1 a l’avantage de type sur le boss (+${adv.pct} % de dégâts).</div>`
      : adv.state === 'none' ? `<div class="ac-tip">💡 Aucun avantage de type contre le boss ${ARENA_DATA.TYPE_ICON[foe.type]} : compte sur la puissance.</div>`
      : `<div class="ac-tip">💡 ${team[adv.idx].name} a l’avantage de type sur le boss (+${adv.pct} %). <button class="btn btn-sm btn-ghost arena-mini-btn" data-action="arena" data-do="lead" data-id="${team[adv.idx].uid}">⬆️ En 1er</button></div>`;
    // Gardien : sa bannière illustrée ; boss de biome : même visuel que l'écran Zone (décor d'arène + boss détouré)
    const scene = id === 'final' ? Art.scene('gardien_alpha')
      : `<div class="zone-banner" style="background-image:url('img/arena/arene_${id}.webp')"><div class="zone-boss">${Art.boss(B.boss.id)}</div></div>`;
    const chips = BF.phases
      ? BF.phases.map(ph => `<span class="boss-chip">${ph.icon} ${ph.type}</span>`).join('') + '<span class="boss-chip">🧠 Analyse à chaque phase</span>'
      : `<span class="boss-chip">🎯 Point faible : ${C.WEAK_EVERY} tours</span><span class="boss-chip">⚡ Spéciale : ${C.SPECIAL_EVERY} tours</span><span class="boss-chip">🔥 Rage sous ${Math.round(C.RAGE.AT * 100)} %</span>`;
    const rules = BF.phases
      ? `<p>🐙 <strong>3 phases</strong>, un tentacule par biome : à chaque phase, son type, sa force et son rythme changent.<br>
            ${BF.phases.map(ph => `${ph.icon} ${ph.name} (${this._typePill(ph.type)}) : point faible tous les ${ph.weakEvery} tours, attaque spéciale tous les ${ph.specialEvery}${ph.regen ? `, <strong>régénère ${Math.round(ph.regen * 100)} % par tour</strong> tant que tu ne réponds pas juste au point faible` : ''}`).join('<br>')}<br>
            🧠 À chaque nouvelle phase, une analyse de données te donne un changement gratuit et un bonus.</p>`
      : `<p>🎯 Tous les ${C.WEAK_EVERY} tours, une question de point faible : bonne réponse = ton prochain coup est <strong>critique</strong>.<br>
            ⚡ Tous les ${C.SPECIAL_EVERY} tours, il prépare une attaque spéciale : tu choisis <strong>Parer</strong> ou <strong>Esquiver</strong> en comparant les chiffres.<br>
            🔥 Sous ${Math.round(C.RAGE.AT * 100)} % de PV il entre en <strong>rage</strong> (type différent, dégâts +${Math.round(C.RAGE.DMG * 100)} %) : une analyse de données te donne un changement gratuit.</p>`;
    return `
      <div class="panel-header arena-head"><div class="panel-title">⚔️ ${id === 'final' ? 'Boss final' : 'Boss'} ${B.icon}</div></div>
      <div class="boss-hero">${scene || `<div class="boss-hero-art">${Art.boss(B.boss.id)}</div>`}
        <div class="boss-hero-cap"><strong>${B.boss.name}</strong>
          <span>${this._typePill(foe.type)} · ⚔️ ${foe.power} · ❤️ ${foe.hpMax} PV</span></div></div>
      <div class="boss-chips">${chips}</div>
      <details class="boss-more"><summary>📖 Voir les règles</summary>${rules}</details>
      <div class="arena-step"><h3 class="arena-h">Équipe <small>(ordre 1·2·3)</small> <button class="btn btn-sm btn-ghost arena-mini-btn" data-action="arena" data-do="auto" title="Les plus puissantes, celle qui a l’avantage de type en premier">⭐ Conseillée</button></h3>
        <div class="arena-slots">${slots}</div>${this.itemTeamSummaryHtml(team)}<div class="arena-pickrow">${cards}</div></div>
      <div class="arena-stats arena-analysis${pl ? '' : ' plan-todo'}"><h3 class="arena-h">🧮 Plan de bataille ${this.tipBtn('bossPlan')}</h3>${plan}${tip}
        <div class="ac-syn">${sy.syn ? `✨ Synergie <strong>${sy.syn.name}</strong> : +${Math.round(sy.bonus * 100)} % de dégâts` : '💡 Mélange les types pour une synergie.'}</div></div>
      <div class="arena-go-gap"></div>`;
  },

  _bossGo() {
    const n = this._ar.team.length;
    const plan = !this._ar.plan && n ? `<button class="btn btn-purple arena-go-plan" data-action="arena" data-do="bplan">🧮 Plan<small>+${Math.round(GameEngine.bossPlanBonus() * 100)} %</small></button>` : '';
    return `<div class="arena-go${plan ? ' with-plan' : ''}">${plan}<button class="btn ${n ? 'btn-gold' : 'btn-ghost'}" data-action="arena" data-do="bstart" ${n ? '' : 'disabled'}>${n ? '⚔️ Affronter le boss (gratuit)' : 'Choisis une créature'}</button>
      <button class="btn btn-sm btn-ghost" data-action="arena" data-do="back" style="margin-top:6px;">← Retour</button></div>`;
  },

  // --- Combat : point faible + attaque spéciale ---
  _bossPanel(f) {
    const b = f.boss, C = CONFIG.BOSSFIGHT;
    if (b.pending) return this._bossSpecialHtml(f);
    const ph = GameEngine.bossPhase(f), wk = ph ? ph.weakEvery : C.WEAK_EVERY, sp = ph ? ph.specialEvery : C.SPECIAL_EVERY;
    const toSpecial = sp - (f.turns % sp);
    const phaseBar = !ph ? '' : `<div class="arena-adv ${b.phase === 0 ? '' : 'bad'}">${ph.icon} <strong>${ph.name}</strong> · phase ${b.phase + 1}/3${ph.regen && !b.cut ? ` · 🌿 il se soigne de ${Math.round(ph.regen * 100)} % par tour : réponds juste au point faible pour le trancher` : ph.regen ? ' · ✂️ lianes tranchées' : ''}</div>`;
    const weak = GameEngine.bossWeakReady(f)
      ? `<button class="btn btn-purple" style="flex:1;" data-action="arena" data-do="bweak">🎯 Point faible : question → coup critique</button>`
      : `<span class="biome-pill" style="flex:1;text-align:center;">🎯 Point faible dans ${wk - (f.turns % wk)} tour${wk - (f.turns % wk) > 1 ? 's' : ''}</span>`;
    const R = CONFIG.BOSSFIGHT.RAGE, rage = b.rage && !ph ? `<div class="arena-adv bad">🔥 RAGE ! ${f.foes[0].name} passe de ${ARENA_DATA.TYPE_ICON[b.rage.from]} ${b.rage.from} à ${ARENA_DATA.TYPE_ICON[b.rage.to]} ${b.rage.to}, dégâts +${Math.round(R.DMG * 100)} %.</div>` : '';
    const analyse = GameEngine.bossAnalysisReady(f)
      ? `<button class="btn btn-primary" style="flex:1 1 100%;white-space:normal;line-height:1.25;" data-action="arena" data-do="banalyse"><span style="display:flex;flex-direction:column;align-items:center;">🧠 Analyse du boss<small>changement gratuit + ${Math.round(R.ANALYSIS_BONUS * 100)} % de dégâts</small></span></button>` : '';
    return `${phaseBar}${rage}<div class="arena-actions compact" style="margin:6px 0;flex-wrap:wrap;">${analyse}${weak}</div>
      <div class="arena-adv ${b.nextCrit ? 'good' : ''}">${b.nextCrit ? '🎯 Point faible trouvé : ton prochain coup sera critique !' : `⚡ Attaque spéciale du boss dans ${toSpecial} tour${toSpecial > 1 ? 's' : ''}`}</div>`;
  },

  // Choix Parer / Esquiver d'une attaque spéciale annoncée (boss : f.boss.pending ; ennemi d'Arène : f.foePending, action fspecial)
  _bossSpecialHtml(f, sp = f.boss.pending, act = 'bspecial', who = 'Le boss') {
    const ar = this._ar, d = Math.round(sp.dodge * 100);
    return `<div class="arena-stats arena-analysis">
      <h3 class="arena-h">⚡ ${sp.name} !</h3>
      <p class="ac-help">${who} va frapper très fort : <strong>${sp.dmg} PV</strong> de dégâts. Que fais-tu ?</p>
      <div class="arena-atks">
        <button class="arena-atk" data-action="arena" data-do="${act}" data-id="parry"><span class="atk-ic">🛡️</span><strong>Parer</strong>
          <span class="atk-nums">−${sp.parry} PV, sûr</span>${ar.calc ? `<small class="atk-exp">≈ ${this._fx(sp.expParry)} PV perdus</small>` : ''}</button>
        <button class="arena-atk" data-action="arena" data-do="${act}" data-id="dodge"><span class="atk-ic">💨</span><strong>Esquiver</strong>
          <span class="atk-nums">${d} % de ne rien prendre, sinon −${sp.dmg} PV</span>${ar.calc ? `<small class="atk-exp">≈ ${this._fx(sp.expDodge)} PV perdus</small>` : ''}</button>
      </div>
      <small>🔍 Pour choisir : compare les PV perdus en moyenne. Parer : ${sp.dmg} × 50 %. Esquiver : ${sp.dmg} × ${100 - d} %.</small></div>`;
  },

  // --- Actions du combat de boss (appelées depuis arenaAction) ---
  bossAction(d) {
    const ar = this._ar;
    switch (d.do) {
      case 'bplan': {
        const roster = GameEngine.arenaRoster(), team = ar.team.map(u => roster.find(r => r.uid === u)).filter(Boolean);
        if (!team.length) return;
        EffortBridge.requestAction('ARENA_PLAN', 'medium',
          () => { ar.plan = { ok: true }; this.renderArena(); },
          () => { ar.plan = { ok: false }; this.renderArena(); },
          { question: GameEngine.bossPlanQuestion(team), title: '🧮 Plan de bataille' });
        return;
      }
      case 'bstart': {
        const f = GameEngine.bossFightStart(ar.team, ar.boss, ar.plan && ar.plan.ok ? GameEngine.bossPlanBonus() : 0);
        if (!f) { this.showToast('Impossible de lancer ce combat.', 'danger'); return; }
        ar.fight = f; ar.events = []; ar.view = 'fight'; ar.calc = true;
        this.renderArena(); this.arenaIntro();
        return;
      }
      case 'bweak': {
        const f = ar.fight;
        if (!GameEngine.bossWeakReady(f)) return;
        EffortBridge.requestAction('BOSS_WEAK', 'medium',
          () => { GameEngine.bossWeakResult(f, true); this.showToast('🎯 Point faible trouvé : prochain coup critique !', 'gold'); this.renderArena(); },
          () => { GameEngine.bossWeakResult(f, false); this.showToast('Raté… le boss se protège cette fois.', 'cyan'); this.renderArena(); },
          { question: GameEngine.bossWeakQuestion(f), title: '🎯 Point faible' });
        return;
      }
      case 'banalyse': {
        const f = ar.fight;
        if (!GameEngine.bossAnalysisReady(f)) return;
        EffortBridge.requestAction('BOSS_ANALYSE', 'medium',
          () => { GameEngine.bossAnalysisResult(f, true); this.showToast(`🧠 Analyse réussie : changement gratuit et +${Math.round(CONFIG.BOSSFIGHT.RAGE.ANALYSIS_BONUS * 100)} % de dégâts !`, 'gold'); this.renderArena(); },
          () => { GameEngine.bossAnalysisResult(f, false); this.showToast('Analyse ratée… pas de bonus, mais le type du boss est connu.', 'cyan'); this.renderArena(); },
          { question: GameEngine.bossAnalysisQuestion(f), title: '🧠 Analyse du boss en rage' });
        return;
      }
      case 'bspecial': {
        const ev = GameEngine.bossSpecialChoice(ar.fight, d.id);
        ar.events.push(...ev);
        this.arenaPlay(ev).then(() => (ar.fight && ar.fight.over ? this.arenaFinale(ar.fight.won) : null)).then(() => {
          if (ar.fight && ar.fight.over) ar.view = 'result';
          this.renderArena();
        });
      }
    }
  },

  // --- Bilan ---
  _bossResult() {
    const f = this._ar.fight, r = f.result, B = this._bossBiome(f.biome), hero = f.team.find(t => t.hp > 0) || f.team[f.front];
    const win = r.won;
    // Première victoire sur le Gardien Alpha : scène de transition vers son mode apaisé (une seule fois par combat)
    if (win && f.biome === 'final' && r.first && !f._cine) { f._cine = true; setTimeout(() => this.cineGuardianCalm(), 60); }
    if (win && f.biome !== 'final' && r.first && B.germ && !f._cine) { f._cine = true; setTimeout(() => this.cineBiomeCalm(f.biome), 60); }
    return `
      <div class="arena-podium ${win ? 'win' : 'lose'}"><div class="ap-fig">${Art.species(hero.speciesId, hero.chromatic)}</div></div>
      <div style="text-align:center;">
        <h2>${win ? `🏆 ${f.foes[0].name} est vaincu !` : '💫 Le boss résiste…'}</h2>
        ${win ? `<p>${r.first && B.germ ? `${B.germ.icon} <strong>${B.germ.name}</strong> obtenu(e) ! ` : ''}${f.biome === 'final' ? '<br>Le Gardien s’apaise et s’écarte de la Pierre. Un <strong>rituel</strong> t’y attend : il peut te lier à lui.<br>' : ''}+${Utils.formatNum(r.shards)} ✦ · +${r.prismatic} Mana prismatique${r.opened ? `<br>🧭 Nouveau biome ouvert : ${BIOMES[r.opened].name}` : ''}</p>`
          : '<p>Aucune perte : tu peux réessayer. Pense à l’avantage de type, au point faible (critique garanti) et à choisir Parer ou Esquiver en calculant. Une équipe plus puissante aide : fais éclore de nouveaux œufs !</p>'}
      </div>
      <div class="arena-stats">
        ${this._xpHtml(f, r)}
        <div>⚡ ${r.tired} créature${r.tired > 1 ? 's' : ''} fatiguée${r.tired > 1 ? 's' : ''} (−${CONFIG.ENERGY.FIGHT_COST} % d’énergie).${state.unlocked.market || state.teacherMode ? ' Elles mangent à la 🍳 Cuisine du Village.' : ''}</div>
        <div>• ${f.boss.phase !== null ? `🐙 Phase ${f.boss.phase + 1} / 3 atteinte · ` : f.boss.rage ? '🔥 Rage atteinte · ' : 'Rage non atteinte · '}${f.turns} tour${f.turns > 1 ? 's' : ''} · ${f.boss.weakUsed} point${f.boss.weakUsed > 1 ? 's' : ''} faible${f.boss.weakUsed > 1 ? 's' : ''} tenté${f.boss.weakUsed > 1 ? 's' : ''} · ${f.boss.specials} attaque${f.boss.specials > 1 ? 's' : ''} spéciale${f.boss.specials > 1 ? 's' : ''} subie${f.boss.specials > 1 ? 's' : ''}.</div>
      </div>
      ${this.methodDeferCardHtml()}
      <div class="arena-actions">
        ${win ? '' : '<button class="btn btn-primary" data-action="arena" data-do="again">↻ Réessayer</button>'}
        ${win && GameEngine.travelPending() ? `<button class="btn btn-gold" data-action="travel-open" data-id="${GameEngine.travelPending()}">🧭 Tracer la route vers ${CONFIG.TRAVEL.LABEL[GameEngine.travelPending()].the}</button>` : ''}
        <button class="btn btn-ghost" data-action="arena" data-do="back">Retour</button>
      </div>`;
  }
});
