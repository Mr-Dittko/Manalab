/* ==========================================================================
   [8. UI - COMPAGNON]
   Choix de l'œuf (intro et Journal), quête « Réveiller l'œuf », fiche du compagnon (surnom, stats, lien).
   Lecture de `state` ; toute règle est dans js/5-engine-companion.js.
   ========================================================================== */
Object.assign(UI, {
  // Texte du bonus de lien, calculé depuis CONFIG (aucun chiffre en dur)
  companionBonusText(speciesId) {
    const c = CONFIG.COMPANION.CHOICES[speciesId], pct = Math.round(c.value * 100);
    if (c.bonus === 'dmg') return `+${pct} % de dégâts en Arène`;
    if (c.bonus === 'luck') return `+${pct} point de chance de Chromatique`;
    return `se fatigue ${pct} % moins en combat`;
  },

  // Les œufs au choix : le type et le bonus sont connus, l'animal reste une surprise
  companionPickHtml(selected, exclude) {
    const cards = CONFIG.COMPANION.EGGS.filter(id => id !== exclude).map(id => {
      const d = SPECIES[id];
      return `<button class="hero-card ${selected === id ? 'selected' : ''}" data-comp="${id}">
        <span class="hero-ic" style="width:64px;height:64px;">${Art.companionEgg(id)}</span><strong>Œuf ${ARENA_DATA.TYPE_ICON[d.type] || ''} ${d.type}</strong>
        <small>${d.eggHint}</small><small>${this.companionBonusText(id)}</small></button>`;
    }).join('');
    return `<div class="hero-grid">${cards}</div>`;
  },

  // Quête de l'œuf (Journal) : trois étapes, validées par l'état du jeu
  companionQuestHtml() {
    const c = GameEngine.companionQuest();
    if (!c) return '';
    const Q = CONFIG.COMPANION.QUEST, mark = ok => (ok ? '✅' : '⬜');
    return `<div class="hero-box" style="flex-direction:column;align-items:stretch;gap:6px;">
      <div style="display:flex;gap:10px;align-items:center;"><div class="hero-ic" style="width:56px;height:56px;">${Art.companionEgg(c.egg)}</div>
        <div><strong>🥚 Ton œuf de départ</strong><br><small>Trois étapes pour le faire éclore.</small></div></div>
      <small>${mark(c.warmed)} <strong>Chauffer</strong> : réussis ${c.warmNeed} exercices (${c.warm} / ${c.warmNeed})</small>
      <small>${mark(c.fed)} <strong>Nourrir</strong> : fais éclore un œuf ordinaire avec au moins ${Q.RARE_MIN} % de chances d’obtenir un Rare (ajoute du Mana)</small>
      <small>${mark(false)} <strong>Réveiller</strong> : épreuve de probabilités (${Q.TRIAL_PASS} bonnes réponses sur ${Q.TRIAL_QUESTIONS})</small>
      <button class="btn btn-sm btn-primary" data-comp-do="trial" ${c.ready ? '' : 'disabled'}>${c.ready ? '✨ Réveiller l’œuf' : '🔒 Termine les deux premières étapes'}</button></div>`;
  },

  // Évolution (Journal) : progression vers le stade suivant, validée par l'état du jeu
  companionEvoHtml() {
    const ev = GameEngine.companionEvolution();
    if (!ev) return '';
    const E = CONFIG.COMPANION.EVO, mark = ok => (ok ? '✅' : '⬜'), stageTxt = `Stade ${ev.stage} / 3`;
    if (!ev.next) return `<small>🌟 ${stageTxt} : forme finale atteinte !</small>`;
    const next = SPECIES[ev.next].name;
    let lines;
    if (ev.stage === 1) {
      const L = ev.lessons;
      lines = `<small>${mark(ev.ready)} Maîtriser <strong>${L.need} leçons</strong> de « ${L.name} » (${Math.min(L.done, L.need)} / ${L.need}) : ${E.LESSON_OK} bonnes réponses et ${E.LESSON_PCT} % de réussite par leçon, en jeu ou à l’atelier.</small>
        <div class="comp-lessons">${L.items.map(x => `<button type="button" class="btn btn-sm ${x.mastered ? '' : 'btn-primary'}" data-comp-do="train" data-m="${L.method}" data-k="${x.k}" aria-label="S’entraîner : ${x.label}">${x.mastered ? '✅' : '🏋️'} ${x.label} <small>${Math.min(x.ok, E.LESSON_OK)}/${E.LESSON_OK}</small></button>`).join('')}</div>`;
    } else {
      lines = `<small>${mark(ev.boss)} Vaincre le boss de la ${BIOMES[ev.bossId].short || BIOMES[ev.bossId].name}</small>
         <small>${mark(ev.bossPlan)} Réussir le « Plan de bataille » contre lui avec ton compagnon dans l’équipe</small>`;
    }
    return `<small><strong>🌱 ${stageTxt}</strong> · prochaine forme : <strong>${next}</strong></small>${lines}
      <button class="btn btn-sm btn-gold" data-comp-do="evolve" ${ev.ready ? '' : 'disabled'}>${ev.ready ? '✨ Faire évoluer' : '🔒 Conditions à remplir'}</button>`;
  },

  // Quête de fin de partie : œufs du cratère à réveiller, et collection des compagnons (un seul actif)
  companionExtraHtml() {
    const X = CONFIG.COMPANION.EXTRA, skill = { propor: 'proportionnalité', stats: 'statistiques', proba: 'probabilités' };
    const eggs = GameEngine.extraEggs().map(id => {
      const d = SPECIES[id];
      return `<div style="display:flex;gap:10px;align-items:center;"><div class="hero-ic" style="width:48px;height:48px;">${Art.companionEgg(id)}</div>
        <div style="flex:1;"><strong>Œuf ${ARENA_DATA.TYPE_ICON[d.type] || ''} ${d.type}</strong><br><small>${d.eggHint}<br>Épreuve de ${skill[X.CAT[d.line]]} : ${X.PASS} bonnes réponses sur ${X.QUESTIONS}</small></div>
        <button class="btn btn-sm btn-primary" data-comp-do="extra" data-egg="${id}">Réveiller</button></div>`;
    }).join('');
    const mine = GameEngine.allCompanions();
    const coll = mine.length > 1 ? mine.map((sp, i) => {
      const d = SPECIES[sp.speciesId];
      return `<div style="display:flex;gap:10px;align-items:center;"><div class="hero-ic" style="width:44px;height:44px;">${Art.species(sp.speciesId, false)}</div>
        <div style="flex:1;"><strong>${i === 0 ? '💞 ' : ''}${sp.nick || d.name}</strong><br><small>Stade ${d.stage || 1} / 3 · ${this.companionBonusText(sp.speciesId)}</small></div>
        ${i === 0 ? '<small>Actif</small>' : `<button class="btn btn-sm btn-ghost" data-comp-do="activate" data-uid="${sp.uid}">Choisir</button>`}</div>`;
    }).join('') : '';
    return (eggs ? `<div class="hero-box" style="flex-direction:column;align-items:stretch;gap:8px;"><strong>🌋 Les œufs de la caldeira</strong>
        <small>Après la grande aventure, deux autres œufs dorment près de la Pierre. Un seul compagnon est actif à la fois.</small>${eggs}</div>` : '')
      + (coll ? `<div class="hero-box" style="flex-direction:column;align-items:stretch;gap:8px;"><strong>🤝 Tes compagnons</strong>
        <small>Le compagnon actif donne son bonus. Tu peux en changer quand tu veux, gratuitement : chacun garde son stade.</small>${coll}</div>` : '');
  },

  // Fiche du compagnon (Journal)
  companionCardHtml() {
    const sp = GameEngine.companionSpecimen(), quest = this.companionQuestHtml();
    if (!sp) {
      return quest || `<div class="hero-box" style="flex-direction:column;align-items:stretch;"><strong>💞 Pas encore de compagnon</strong>
        <small>Un œuf à choisir : il faudra le chauffer, le nourrir et le réveiller. Il reste ensuite à tes côtés (non fusionnable).</small>
        <button class="btn btn-sm btn-primary" data-comp-do="choose" style="margin-top:8px;">Choisir mon œuf</button></div>`;
    }
    const d = SPECIES[sp.speciesId], C = CONFIG.COMPANION, nick = sp.nick || '';
    const days = sp.born ? Math.max(0, Math.floor((Date.now() - sp.born) / 86400000)) : 0;
    const fights = sp.fights || 0, wins = sp.wins || 0;
    const canChange = !state.companion.changed && !state.companion.quest;
    const line = GameEngine.companionLineOf(sp.speciesId), banner = line ? Art.companionScene(C.LINES[line][0], C.LINES[line].indexOf(sp.speciesId) + 1) : '';
    return `${quest}${this.companionExtraHtml()}<div class="hero-box" style="flex-direction:column;align-items:stretch;gap:6px;">
      ${banner}<div style="display:flex;gap:10px;align-items:center;"><div class="hero-ic" style="width:56px;height:56px;">${Art.species(sp.speciesId, sp.chromatic)}</div>
        <div><strong>💞 ${nick || d.name}</strong>${nick ? ` <em>(${d.name})</em>` : ''}<br>
        <small>${this.companionBonusText(sp.speciesId)}</small></div></div>
      <small>⚔️ ${fights} combat${fights > 1 ? 's' : ''} · 🏆 ${wins} victoire${wins > 1 ? 's' : ''}${days ? ` · 🗓️ ${days} jour${days > 1 ? 's' : ''} ensemble` : ''}</small>
      ${this.companionEvoHtml()}
      <div style="display:flex;gap:8px;">
        <button class="btn btn-sm btn-ghost" data-comp-do="nick" style="flex:1;">✏️ Surnom</button>
        <button class="btn btn-sm btn-ghost" data-comp-do="change" style="flex:1;" ${canChange ? '' : 'disabled'}>🔁 Changer${state.companion.changed ? ' (déjà fait)' : ` (${C.CHANGE_COST} ✦)`}</button>
      </div></div>`;
  },

  bindCompanionCard(root) {
    root.querySelectorAll('[data-comp-do]').forEach(btn => btn.addEventListener('click', () => {
      AudioFX.play('click');
      const act = btn.dataset.compDo;
      if (act === 'nick') {
        const v = window.prompt(`Surnom de ton compagnon (${CONFIG.COMPANION.NICK_MAX} lettres max) :`, (GameEngine.companionSpecimen() || {}).nick || '');
        if (v === null) return;
        GameEngine.setCompanionNick(v);
        Storage.save(); this.refreshCompanionSheet();
      } else if (act === 'trial') this.runCompanionTrial(0, 0, []);
      else if (act === 'train') { this.closeModal(); this.openMethodWorkshop(btn.dataset.m, btn.dataset.k); }
      else if (act === 'extra') this.runExtraTrial(btn.dataset.egg);
      else if (act === 'activate') {
        const r = GameEngine.setActiveCompanion(btn.dataset.uid);
        if (r.ok) { Storage.save(); this.refreshCompanionSheet(); }
      }
      else if (act === 'evolve') this.startCompanionEvolution();
      else this.openCompanionPicker(act === 'change');
    }));
  },

  // Carte compagnon de l'écran Carte : aperçu + badge, ouvre la fiche complète
  companionMapHtml(mini) {   // mini : pastille ronde (icône + badge) pour les écrans serrés
    if (!state.story.introSeen) return '';
    const sp = GameEngine.companionSpecimen(), n = GameEngine.companionReadyCount();
    const badge = n > 0 ? `<span class="map-badge" style="position:static;">${n}</span>` : '';
    let ic, title, sub;
    if (sp) {
      const d = SPECIES[sp.speciesId], line = GameEngine.companionLineOf(sp.speciesId), stage = line ? CONFIG.COMPANION.LINES[line].indexOf(sp.speciesId) + 1 : 0;
      ic = Art.species(sp.speciesId, sp.chromatic); title = `💞 ${sp.nick || d.name}`; sub = `${stage ? `Stade ${stage}/3 · ` : ''}${this.companionBonusText(sp.speciesId)}`;
    } else if (GameEngine.companionQuest()) {
      const q = GameEngine.companionQuest();
      ic = Art.companionEgg(q.egg); title = '💞 Œuf de départ'; sub = q.ready ? 'Prêt à éclore !' : 'À chauffer, nourrir et réveiller';
    } else { ic = '🥚'; title = '💞 Pas encore de compagnon'; sub = 'Choisis ton œuf'; }
    if (mini) return `<button class="comp-chip comp-mini${sp ? '' : ' comp-wait'}" data-action="comp-open" aria-label="Compagnon : ${title.replace(/"/g, '')}"><span class="comp-chip-ic">${ic}</span>${badge}</button>`;
    return `<button class="comp-chip" data-action="comp-open" aria-label="Ouvrir la fiche du compagnon"><span class="comp-chip-ic">${ic}</span><span class="comp-chip-txt"><strong>${title}</strong><small>${sub}</small></span>${badge}</button>`;
  },

  // Fiche complète en fenêtre (ouverte depuis la carte)
  openCompanionSheet() {
    this.openModal(`<div id="comp-sheet">${this.companionCardHtml()}<div class="story-actions" style="margin-top:10px;"><button id="comp-sheet-close" class="btn btn-ghost">Fermer</button></div></div>`);
    document.getElementById('comp-sheet-close').addEventListener('click', () => this.closeModal());
    this.bindCompanionCard(document.getElementById('comp-sheet'));
  },

  // Après surnom / changement d'actif : rafraîchit la carte et la fiche si elle est ouverte
  refreshCompanionSheet() {
    this.markDirty(['map', 'hud']); this.renderDirty();
    if (document.getElementById('comp-sheet')) this.openCompanionSheet();
  },

  // Fenêtre de choix depuis la fiche (première attribution ou changement unique)
  openCompanionPicker(isChange) {
    const cur = GameEngine.companionSpecimen(), C = CONFIG.COMPANION;
    this.openModal(`<div class="story-slide">
      <h2 class="story-title">${isChange ? 'Changer de compagnon' : 'Ton œuf de départ'}</h2>
      <p class="story-text">${isChange ? `Un seul changement possible, pour ${C.CHANGE_COST} ✦. Ton compagnon actuel reste avec toi jusqu’à l’éclosion du nouvel œuf, puis devient un spécimen ordinaire.` : 'Il faudra le chauffer, le nourrir et le réveiller. Ton compagnon ne pourra pas être fusionné.'}</p>
      ${this.companionPickHtml(null, cur && C.LINES[GameEngine.companionLineOf(cur.speciesId)] ? C.LINES[GameEngine.companionLineOf(cur.speciesId)][0] : null)}
      <div class="story-actions"><button id="comp-cancel" class="btn btn-ghost">Annuler</button></div></div>`);
    document.getElementById('comp-cancel').addEventListener('click', () => this.closeModal());
    document.querySelectorAll('.hero-card[data-comp]').forEach(btn => btn.addEventListener('click', () => {
      const r = isChange ? GameEngine.changeCompanion(btn.dataset.comp) : GameEngine.chooseCompanion(btn.dataset.comp);
      if (!r.ok) { Mascot.say(r.msg, 'sad', 3000); return; }
      AudioFX.play('click'); this.closeModal(); Storage.save(); this.markDirty(['map', 'hud']); this.renderDirty();
    }));
  },

  // Épreuve finale de l'œuf : questions de probabilités, sans chrono, explication après chaque réponse
  runCompanionTrial(i, score, seen, ctx) {
    ctx = ctx || { cat: 'proba', title: '🥚 Réveiller l’œuf', n: CONFIG.COMPANION.QUEST.TRIAL_QUESTIONS, end: s => this.endCompanionTrial(s) };
    const n = ctx.n, q = ExerciseGenerators.forCat(ctx.cat, seen);
    const dots = Array.from({ length: n }, (_, k) => `<i class="${k < i ? 'on' : (k === i ? 'now' : '')}"></i>`).join('');
    this.openModal(`
      <div class="meteor-head"><span>${ctx.title}</span><span class="biome-pill">${i + 1} / ${n}</span></div>
      <div class="quest-dots meteor-dots">${dots}</div>
      <div class="quiz-question-box">${q.prompt}</div>
      <div class="quiz-choices">${q.choices.map((c, k) => `<button class="quiz-choice-btn" data-choice="${k}">${c}</button>`).join('')}</div>
      <div id="quiz-feedback" class="quiz-feedback"></div>
      <button id="comp-next" class="btn btn-primary" style="display:none;width:100%;margin-top:10px;"></button>`);
    let answered = false;
    document.querySelectorAll('#modal-box .quiz-choice-btn').forEach(btn => btn.addEventListener('click', () => {
      if (answered) return;
      answered = true;
      const ok = Number(btn.dataset.choice) === q.answerIndex;
      GameEngine.recordQuestionResult(q, ok);
      document.querySelectorAll('#modal-box .quiz-choice-btn').forEach((b, idx) => { b.disabled = true; if (idx === q.answerIndex) b.classList.add('correct'); });
      if (!ok) btn.classList.add('wrong');
      const fb = document.getElementById('quiz-feedback');
      fb.className = `quiz-feedback show ${ok ? 'ok' : 'ko'}`;
      fb.innerHTML = `${ok ? '✅ <strong>Exact !</strong>' : '❌ <strong>Pas tout à fait.</strong>'} ${q.explain}`;
      AudioFX.play(ok ? 'correct' : 'wrong');
      const total = score + (ok ? 1 : 0), last = i + 1 >= n, next = document.getElementById('comp-next');
      next.textContent = last ? 'Réveiller l’œuf' : 'Question suivante →';
      next.style.display = '';
      next.addEventListener('click', () => (last ? ctx.end(total) : this.runCompanionTrial(i + 1, total, [...seen, q.prompt], ctx)));
    }));
  },

  endCompanionTrial(score) {
    const Q = CONFIG.COMPANION.QUEST, res = GameEngine.finishCompanionQuest(score);
    if (res.ok) {
      Storage.save(); this.markDirty(['map', 'hud', 'nav', 'enclosures']);
      return this.showSpecimenRevealModal(res, '🥚 Ton compagnon est né !');
    }
    this.openModal(`<div style="text-align:center;">
      <h2>L’œuf reste endormi</h2>
      <p class="help-sub">${score} bonne${score > 1 ? 's' : ''} réponse${score > 1 ? 's' : ''} sur ${Q.TRIAL_QUESTIONS}. Il en faut ${Q.TRIAL_PASS}. Tu peux retenter autant de fois que tu veux.</p>
      <div class="story-actions"><button id="comp-retry" class="btn btn-primary">Réessayer</button><button id="comp-close" class="btn btn-ghost">Plus tard</button></div></div>`);
    document.getElementById('comp-retry').addEventListener('click', () => this.runCompanionTrial(0, 0, []));
    document.getElementById('comp-close').addEventListener('click', () => { this.closeModal(); this.renderDirty(); });
  },

  // Évolution : les conditions (leçons maîtrisées, boss + Plan de bataille) sont vérifiées par le moteur ; le bouton lance la cérémonie
  startCompanionEvolution() {
    const ev = GameEngine.companionEvolution();
    if (!ev || !ev.ready) return;
    this.finishCompanionEvolution(true);
  },

  finishCompanionEvolution(quizOk) {
    const res = GameEngine.evolveCompanion(quizOk);
    if (!res.ok) { this.closeModal(); Mascot.say(res.msg, 'sad', 3000); return; }
    Storage.save(); this.markDirty(['map', 'hud', 'nav', 'enclosures']);
    this.showSpecimenRevealModal(res, '🌟 Ton compagnon a évolué !');
  },

  // Épreuve d'un œuf de la caldeira : 3 questions dans la compétence de son animal
  runExtraTrial(eggId) {
    const X = CONFIG.COMPANION.EXTRA, d = SPECIES[eggId];
    this.runCompanionTrial(0, 0, [], { cat: X.CAT[d.line], title: `🥚 Œuf ${d.type}`, n: X.QUESTIONS, end: s => this.endExtraTrial(eggId, s) });
  },

  endExtraTrial(eggId, score) {
    const X = CONFIG.COMPANION.EXTRA, res = GameEngine.finishExtraEgg(eggId, score);
    if (res.ok) {
      Storage.save(); this.markDirty(['map', 'hud', 'nav', 'enclosures']);
      return this.showSpecimenRevealModal(res, '🥚 Un nouveau compagnon !');
    }
    this.openModal(`<div style="text-align:center;">
      <h2>L’œuf reste endormi</h2>
      <p class="help-sub">${score} bonne${score > 1 ? 's' : ''} réponse${score > 1 ? 's' : ''} sur ${X.QUESTIONS}. Il en faut ${X.PASS}. Tu peux retenter autant de fois que tu veux.</p>
      <div class="story-actions"><button id="comp-retry" class="btn btn-primary">Réessayer</button><button id="comp-close" class="btn btn-ghost">Plus tard</button></div></div>`);
    document.getElementById('comp-retry').addEventListener('click', () => this.runExtraTrial(eggId));
    document.getElementById('comp-close').addEventListener('click', () => { this.closeModal(); this.renderDirty(); });
  }
});
