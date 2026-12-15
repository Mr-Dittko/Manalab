/* ==========================================================================
   [8. UI - EXPÉDITIONS]
   Camp d'expédition du Village : préparer (destination, durée, équipe de 3), suivre la sortie, rapport de retour
   (bonus par un petit calcul). Aucune règle ici : tout passe par GameEngine.expedition*.
   ========================================================================== */
Object.assign(UI, {
  _ex: { zone: 'lagoon', dur: 'short', team: [] },
  _exTimer: null,

  _exFmt(ms) {
    const s = Math.ceil(ms / 1000), h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), r = s % 60;
    return h ? `${h} h ${String(m).padStart(2, '0')} min` : m ? `${m} min ${String(r).padStart(2, '0')} s` : `${r} s`;
  },
  _exStop() { if (this._exTimer) { clearInterval(this._exTimer); this._exTimer = null; } },
  _exMat(id, n) { const m = EXPEDITION_DATA.MATS[id]; return `${m.icon} ${n} ${m.name.toLowerCase()}`; },
  _exRewardsHtml(rw, extra = '') {
    const mana = rw.mana === 'raw' ? 'Mana brut' : 'Mana pur';
    return `<div class="ex-rw"><span>✦ ${Utils.formatNum(rw.shards)}</span><span>💧 ${rw.manaQty} ${mana}</span>${rw.mats ? `<span>${this._exMat(rw.matId, rw.mats)}</span>` : ''}${rw.itemChance ? `<span>🎁 ${Math.round(rw.itemChance * 100)} % d’un objet</span>` : ''}${extra}</div>`;
  },
  _exFig(uid) { const sp = state.specimens[uid]; return sp ? `<span class="it-fig">${Art.species(sp.speciesId, sp.chromatic)}</span>` : '<span class="ex-empty">＋</span>'; },

  openExpedition() {
    this._exStop();
    const G = GameEngine;
    if (!G.expeditionOpen()) { this.showToast('🔒 Apaise d’abord le Léviathan du Lagon pour ouvrir le camp d’expédition.', 'cyan'); return; }
    const run = G.expeditionRun();
    if (run) return G.expeditionReady() ? this._exReady(run) : this._exRunning(run);
    this._exBuild();
    if (!state.seenTips.expedition) { this.showTip('expedition'); const ok = document.getElementById('btn-tip-ok'); if (ok) ok.addEventListener('click', () => this.openExpedition()); }
  },

  // Tableau récapitulatif : généré depuis CONFIG.EXPEDITION (aucune valeur en dur)
  _exTable() {
    const E = CONFIG.EXPEDITION, D = EXPEDITION_DATA, O = E.ORDER, fmt = Utils.formatNum, pc = n => `${Math.round(n * 100)} %`;
    const row = (label, f) => `<tr><th scope="row">${label}</th>${O.map(d => `<td>${f(d, E.DURS[d])}</td>`).join('')}</tr>`;
    const tiers = [0, 1, 2], tm = E.TIER_MULT;
    const rows = [
      row('Durée', (d, c) => c.min >= 60 ? `${c.min / 60} h` : `${c.min} min`),
      row('Fatigue', (d, c) => `−${c.energy} %`),
      row('XP / créature', (d, c) => `+${c.xp}`),
      row('✦ 🥉 Bronze', (d, c) => fmt(c.shards)),
      row('✦ 🥈 Argent', (d, c) => fmt(Math.round(c.shards * tm[1]))),
      row('✦ 🥇 Or', (d, c) => fmt(Math.round(c.shards * tm[2]))),
      row('Mana 🥉/🥈/🥇', (d, c) => tiers.map(t => Math.max(1, Math.round(c.manaQty * tm[t]))).join(' / ') + (c.mana === 'pure' ? ' pur' : '')),
      row('Matériaux 🥉/🥈/🥇', (d, c) => c.mats ? tiers.map(t => Math.round(c.mats * tm[t])).join(' / ') : '—'),
      row('🎁 Objet 🥉/🥈/🥇', (d, c) => c.item[2] ? c.item.map(pc).join(' / ') : '—'),
      row('✦ par heure (🥉)', (d, c) => fmt(Math.round(c.shards * 60 / c.min)))
    ].join('');
    this.openModal(`<h2 style="text-align:center;margin-bottom:4px;">📊 Récompenses</h2>
      <p class="mk-note" style="text-align:center;margin-bottom:8px;">Éclats du Lagon. Le rang multiplie tout : ${tm.map(m => '×' + String(m).replace('.', ',')).join(' · ')}. Forêt ×${E.SCALE.forest}, Plaine ×${E.SCALE.plain}.</p>
      <div class="ex-tbl-wrap"><table class="ex-tbl"><thead><tr><th></th>${O.map(d => `<th>${D.DURS[d].icon}<br>${D.DURS[d].name}</th>`).join('')}</tr></thead><tbody>${rows}</tbody></table></div>
      <ul class="mk-note ex-tbl-notes"><li>🌈 3 types différents : +${pc(E.TYPE_BONUS)} d’Éclats.</li><li>🧮 Petit calcul au retour : +${E.BONUS.shardsPct} % d’Éclats et +${E.BONUS.mats} matériau.</li><li>Court = beaucoup d’Éclats par heure, mais long = objets et matériaux.</li></ul>
      <button class="btn btn-primary" style="width:100%;min-height:48px;margin-top:8px;" data-action="market" data-do="ex-back2">Retour</button>`);
    this._exBind();
  },

  // --- Préparer ---
  _exBuild() {
    const G = GameEngine, E = CONFIG.EXPEDITION, X = this._ex, D = EXPEDITION_DATA;
    if (!G.expeditionZoneOpen(X.zone)) X.zone = 'lagoon';
    X.team = X.team.filter(u => state.specimens[u] && !G.expeditionBusy(u)).slice(0, 3);
    const zones = Object.keys(D.ZONES).map(z => { const o = G.expeditionZoneOpen(z);
      return `<button type="button" class="tr-chip ex-chip${X.zone === z ? ' on' : ''}" data-action="market" data-do="ex-zone" data-v="${z}" ${o ? '' : 'disabled'} aria-pressed="${X.zone === z}">${o ? '' : '🔒 '}${D.ZONES[z].icon} ${D.ZONES[z].name}</button>`; }).join('');
    const full = X.team.length === 3, pv = full ? G.expeditionPreview(X.team, X.zone, X.dur) : null;
    const durs = E.ORDER.map(d => { const rw = G.expeditionRewards(X.zone, d, pv ? pv.tier : 0, X.team), mn = E.DURS[d].min;
      return `<button type="button" class="ex-dur${X.dur === d ? ' on' : ''}" data-action="market" data-do="ex-dur" data-v="${d}" aria-pressed="${X.dur === d}"><b>${D.DURS[d].icon} ${D.DURS[d].name}</b><span>${mn >= 60 ? `${mn / 60} h` : `${mn} min`}</span><small>✦ ${Utils.formatNum(rw.shards)}${rw.mats ? ` · ${D.MATS[rw.matId].icon}${rw.mats}` : ''}${rw.itemChance ? ' · 🎁' : ''}</small></button>`; }).join('');
    const slots = [0, 1, 2].map(i => `<button type="button" class="ex-slot${X.team[i] ? ' full' : ''}" data-action="market" data-do="ex-pick" aria-label="Choisir la créature ${i + 1}">${this._exFig(X.team[i])}</button>`).join('');
    const R = E.REQ[X.zone], tierHtml = pv ? `<div class="ex-prev"><div class="ex-tier t${pv.tier}">${D.TIERS[pv.tier].icon} <strong>Rang prévu : ${D.TIERS[pv.tier].name}</strong></div>
        <div class="ex-bar"><i style="width:${Math.min(100, pv.pctGold)}%"></i></div>
        <small>Puissance de l’équipe : <b>${pv.power}</b> · 🥈 Argent dès ${R[1]} · 🥇 Or dès ${R[2]} (${pv.pctGold} % du seuil Or)</small>
        ${this._exRewardsHtml(pv.rewards, pv.rewards.typesBonus ? '<span>🌈 +25 % (3 types)</span>' : '')}</div>`
      : `<div class="ex-prev"><small>Choisis 3 créatures pour voir le rang et les récompenses prévus. Une équipe de 3 types différents gagne +25 % d’Éclats.</small></div>`;
    const mats = Object.keys(D.MATS).map(id => `${D.MATS[id].icon} ${state.expedition.mats[id]}`).join(' · ');
    this.openModal(`<h2 style="text-align:center;margin-bottom:4px;">🧭 Camp d’expédition ${this.tipBtn('expedition')}</h2>
      <p class="mk-note" style="text-align:center;margin-bottom:8px;">Envoie une équipe de 3 : plus elle est forte, meilleur est le rang. Ça fatigue les créatures et leur donne de l’expérience.</p>
      <h3 class="it-h">Destination</h3><div class="tr-filters">${zones}</div>
      <h3 class="it-h">Durée</h3><div class="ex-durs">${durs}</div>
      <h3 class="it-h">Équipe</h3><div class="ex-slots">${slots}</div>
      <div class="ex-btnrow"><button class="btn btn-ghost" data-action="market" data-do="ex-auto" style="flex:1;min-height:44px;">⭐ Équipe conseillée</button><button class="btn btn-ghost" data-action="market" data-do="ex-table" style="flex:1;min-height:44px;">📊 Tableau</button></div>
      ${tierHtml}
      <button class="btn btn-gold" style="width:100%;margin-top:8px;min-height:48px;" data-action="market" data-do="ex-go" ${full ? '' : 'disabled'}>🧭 Partir en expédition</button>
      <p class="mk-note" style="text-align:center;margin:6px 0;">Matériaux : ${mats}</p>
      <button class="btn btn-ghost" style="width:100%;" id="btn-ex-close">Fermer</button>`);
    this._exBind();
  },

  _exBind() {
    document.querySelectorAll('#modal-box [data-action="market"]').forEach(b => b.addEventListener('click', () => this.expeditionAction({ do: b.dataset.do, v: b.dataset.v, uid: b.dataset.uid })));
    const c = document.getElementById('btn-ex-close'); if (c) c.addEventListener('click', () => { this._exStop(); this.closeModal(); this.renderDirty(); });
  },

  // Choix de l'équipe : liste des créatures disponibles
  _exPick() {
    const G = GameEngine, X = this._ex, I = ARENA_DATA.TYPE_ICON, E = CONFIG.EXPEDITION;
    const rows = G.arenaRoster().map(r => { const sp = state.specimens[r.uid], en = Math.round(G.specimenEnergy(sp)), need = E.DURS[X.dur].need, ok = en >= need, on = X.team.includes(r.uid);
      return `<button class="it-line${on ? ' ex-on' : ''}" data-action="market" data-do="ex-tog" data-uid="${r.uid}" ${ok || on ? '' : 'disabled'}><span class="it-fig">${Art.species(r.speciesId, r.chromatic)}</span>
        <span class="it-main"><strong>${r.name}</strong><small>${r.companion ? '💞' : '★'.repeat(r.stars || 1)} Niv.${r.level} · ${I[r.type] || ''} · ⚔️ ${r.power} · ⚡ ${en} %${ok ? '' : ` (il faut ⚡ ${need} %)`}</small></span>
        <span class="it-add">${on ? '✓' : '＋'}</span></button>`; }).join('');
    this.openModal(`<h2 style="text-align:center;margin-bottom:6px;">Choisis 3 créatures <small>(${X.team.length}/3)</small></h2>
      <p class="mk-note" style="text-align:center;margin-bottom:8px;">Touche pour ajouter ou retirer. Elles ne combattent pas pendant l’expédition.</p>
      <div class="it-lines">${rows || '<p class="mk-note">Aucune créature disponible.</p>'}</div>
      <button class="btn btn-primary" style="width:100%;margin-top:8px;min-height:48px;" data-action="market" data-do="ex-back">✔ Valider l’équipe</button>`);
    this._exBind();
  },

  // --- En route ---
  _exRunning(run) {
    const G = GameEngine, D = EXPEDITION_DATA, total = run.end - run.start, can = state.teacherMode || Storage.slot() === 'test';
    this.openModal(`<h2 style="text-align:center;margin-bottom:4px;">🧭 Expédition en cours</h2>
      <p style="text-align:center;margin-bottom:8px;">${D.ZONES[run.zone].icon} ${D.ZONES[run.zone].name} · ${D.DURS[run.dur].icon} ${D.DURS[run.dur].name}</p>
      <div class="ex-slots">${run.uids.map(u => `<span class="ex-slot full">${this._exFig(u)}</span>`).join('')}</div>
      <div class="ex-prev"><div class="ex-tier t${run.tier}">${D.TIERS[run.tier].icon} <strong>Rang visé : ${D.TIERS[run.tier].name}</strong></div>
        <div class="ex-bar"><i id="ex-prog" style="width:0%"></i></div>
        <p style="text-align:center;font-size:1.05rem;margin:6px 0;">Retour dans <strong id="ex-left"></strong></p>
        ${this._exRewardsHtml(G.expeditionRewards(run.zone, run.dur, run.tier, run.uids))}</div>
      <p class="mk-note" style="text-align:center;margin:8px 0;">Tu peux fermer le jeu : l’équipe rentre toute seule.</p>
      ${can ? '<button class="btn btn-ghost" style="width:100%;margin-bottom:6px;" data-action="market" data-do="ex-skip">⏭️ Terminer maintenant (test)</button>' : ''}
      <button class="btn btn-ghost" style="width:100%;margin-bottom:6px;min-height:44px;" data-action="market" data-do="ex-table">📊 Tableau des récompenses</button>
      <button class="btn btn-ghost" style="width:100%;" id="btn-ex-close">Fermer</button>`);
    this._exBind();
    const tick = () => {
      const left = document.getElementById('ex-left'); if (!left) return this._exStop();
      const ms = G.expeditionLeftMs(); left.textContent = this._exFmt(ms);
      document.getElementById('ex-prog').style.width = `${Math.min(100, Math.round((1 - ms / Math.max(1, total)) * 100))}%`;
      if (ms <= 0) { this._exStop(); this.openExpedition(); }
    };
    tick(); this._exTimer = setInterval(tick, 1000);
  },

  // --- Retour ---
  _exReady(run) {
    const G = GameEngine, D = EXPEDITION_DATA, E = CONFIG.EXPEDITION, rw = G.expeditionRewards(run.zone, run.dur, run.tier, run.uids);
    this.openModal(`<h2 style="text-align:center;margin-bottom:4px;">🎒 L’équipe est rentrée !</h2>
      <div class="ex-slots">${run.uids.map(u => `<span class="ex-slot full">${this._exFig(u)}</span>`).join('')}</div>
      <div class="ex-prev"><div class="ex-tier t${run.tier}">${D.TIERS[run.tier].icon} <strong>Rang obtenu : ${D.TIERS[run.tier].name}</strong></div>${this._exRewardsHtml(rw)}</div>
      <button class="btn btn-gold" style="width:100%;margin-top:8px;min-height:52px;" data-action="market" data-do="ex-bonus">🧮 Rapport bonus <small>(+${E.BONUS.shardsPct} % d’Éclats et +${E.BONUS.mats} matériau si le calcul est juste)</small></button>
      <button class="btn btn-ghost" style="width:100%;margin-top:6px;min-height:44px;" data-action="market" data-do="ex-claim">Récupérer sans bonus</button>`);
    this._exBind();
  },

  // Petites animations (≈ 1 à 2 s, un toucher pour passer ; aucune si « réduire les animations »)
  _exAnim(html, ms, done) {
    if (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) return done();
    const el = document.createElement('div'); el.className = 'ex-anim'; el.innerHTML = html; document.body.appendChild(el);
    let over = false; const end = () => { if (over) return; over = true; el.remove(); done(); };
    el.addEventListener('click', end); setTimeout(end, ms);
  },
  _exDepartAnim(run, done) {
    const figs = run.uids.map((u, i) => { const sp = state.specimens[u]; return sp ? `<span class="exa-walker" style="--i:${i}">${Art.species(sp.speciesId, sp.chromatic)}</span>` : ''; }).join('');
    this._exAnim(`<div class="exa-sky"><div class="exa-title">${EXPEDITION_DATA.ZONES[run.zone].icon} En route !</div><div class="exa-track">${figs}</div></div>`, 1500, done);
  },
  _exReturnAnim(r, done) {
    const D = EXPEDITION_DATA, fly = [`✦`, `💧`, r.mats ? D.MATS[r.matId].icon : '', r.item ? '🎁' : '', '✨', '⭐'].filter(Boolean)
      .map((e, i, a) => `<span class="exa-fly" style="--a:${Math.round(-70 + 140 * (i / Math.max(1, a.length - 1)))}deg;--d:${0.5 + i * 0.12}s">${e}</span>`).join('');
    this._exAnim(`<div class="exa-sky exa-t${r.tier}"><div class="exa-title">${D.TIERS[r.tier].icon} Bienvenue !</div><div class="exa-bag">🎒${fly}</div></div>`, 2300, done);
  },

  _exReport(r) { this._exReturnAnim(r, () => this._exReportModal(r)); },

  _exReportModal(r) {
    const D = EXPEDITION_DATA;
    const lv = r.levels.map(l => `<div class="ex-lv">${l.name} : ${l.gained > 0 ? `+${l.gained} XP` : 'XP au maximum / plafond du jour'}${l.to > l.from ? ` · <b>Niveau ${l.to} !</b>` : ''}</div>`).join('');
    this.openModal(`<div style="text-align:center;"><span class="chromatic-badge">${D.TIERS[r.tier].icon} EXPÉDITION RÉUSSIE · ${D.TIERS[r.tier].name.toUpperCase()}</span>
      <h2 style="margin:10px 0 6px;">${D.ZONES[r.zone].icon} Rapport de ${D.ZONES[r.zone].name}</h2></div>
      <div class="ex-prev"><div class="ex-rw big"><span>✦ +${Utils.formatNum(r.shards)}</span><span>💧 +${r.manaQty} ${r.mana === 'raw' ? 'Mana brut' : 'Mana pur'}</span>${r.mats ? `<span>${this._exMat(r.matId, r.mats)}</span>` : ''}${r.item ? `<span>🎁 ${MARKET_DATA.OBJECTS[r.item.split(':')[0]].name} I !</span>` : ''}</div>
        ${r.bonus ? '<small>🧮 Bonus du calcul inclus.</small>' : ''}</div>
      <h3 class="it-h">Équipe</h3>${lv}<p class="mk-note">⚡ −${r.energy} % d’énergie : un tour à la Cuisine de Tiki les remettra en forme.</p>
      <button class="btn btn-gold" style="width:100%;margin-top:8px;min-height:48px;" id="btn-ex-close">Super !</button>`);
    this._exBind();
  },

  expeditionAction(d) {
    const G = GameEngine, X = this._ex;
    if (d.do === 'ex-zone') { X.zone = d.v; return this._exBuild(); }
    if (d.do === 'ex-dur') { X.dur = d.v; return this._exBuild(); }
    if (d.do === 'ex-pick') return this._exPick();
    if (d.do === 'ex-back') return this._exBuild();
    if (d.do === 'ex-table') return this._exTable();
    if (d.do === 'ex-back2') return this.openExpedition();
    if (d.do === 'ex-tog') { const i = X.team.indexOf(d.uid); if (i >= 0) X.team.splice(i, 1); else if (X.team.length < 3) X.team.push(d.uid); else this.showToast('3 créatures maximum.', 'cyan'); return this._exPick(); }
    if (d.do === 'ex-auto') {
      const E = CONFIG.EXPEDITION, pool = G.arenaRoster().filter(r => G.specimenEnergy(state.specimens[r.uid]) >= E.DURS[X.dur].need), team = [];
      const types = new Set();   // d'abord les plus fortes de types différents (+25 %), puis les suivantes
      pool.forEach(r => { if (team.length < 3 && !types.has(r.type)) { team.push(r.uid); types.add(r.type); } });
      pool.forEach(r => { if (team.length < 3 && !team.includes(r.uid)) team.push(r.uid); });
      X.team = team; return this._exBuild();
    }
    if (d.do === 'ex-go') {
      const r = G.expeditionStart(X.team, X.zone, X.dur);
      if (!r.ok) return this.showToast(r.msg, 'danger');
      AudioFX.play('click'); X.team = []; this.markDirty(['market', 'arena', 'nav']); this.renderDirty(); return this._exDepartAnim(r.run, () => this._exRunning(r.run));
    }
    if (d.do === 'ex-skip') { G.expeditionSkip(); return this.openExpedition(); }
    if (d.do === 'ex-claim') { const r = G.expeditionClaim(false); if (!r.ok) return this.showToast(r.msg, 'danger'); this.markDirty(['market', 'arena', 'enclosures', 'nav', 'hud']); this.renderDirty(); return this._exReport(r); }
    if (d.do === 'ex-bonus') {
      const run = G.expeditionRun();
      this.closeModal();
      EffortBridge.requestAction('EXPEDITION', 'medium',
        () => { const r = G.expeditionClaim(true); this.markDirty(['market', 'arena', 'enclosures', 'nav', 'hud']); this.renderDirty(); this._exReport(r); },
        () => { const r = G.expeditionClaim(false); this.markDirty(['market', 'arena', 'enclosures', 'nav', 'hud']); this.renderDirty(); this._exReport(r); },
        { question: G.expeditionQuestion(run), title: '🧭 Rapport d’expédition : calcule le bonus' });
    }
  }
});
