/* ==========================================================================
   [8. UI - FINS DU JEU]
   Fin A : planter les trois germes. Fin B : choisir l'avenir du Mana (garder au labo
   ou rendre à l'île). Fin cachée C : répondre aux expéditeurs avec un message
   codé en probabilités (ManaDex complet de tous les biomes).
   Règles : GameEngine.plantGerms / chooseEnding / completeSecret. Textes : js/2-story.js.
   ========================================================================== */
Object.assign(UI, {
  _endingBox(inner) { this.openModal(`<div class="help-box">${inner}</div>`); },

  openEndingModal() {
    const e = state.ending;
    if (!e.planted) return this.showPlantScene();
    if (!e.choice) return this.showEndingChoice();
    return this.showEpilogue(false);
  },

  showPlantScene() {
    this._endingBox(`
      <div class="germ-row big">${BIOME_ORDER.map(id => `<span class="germ on">${BIOMES[id].germ.icon}</span>`).join('')}</div>
      <h2>Les trois germes</h2>
      <p class="help-sub">Le Gardien a parlé : réunis, les trois germes feront grandir un écosystème stable. Au cœur de la caldeira, tu les déposes l’un après l’autre.</p>
      <button id="end-plant" class="btn btn-lg btn-gold" style="width:100%;">🌱 Planter les trois germes</button>
      <button id="end-close" class="btn btn-ghost" style="width:100%;margin-top:8px;">Plus tard</button>`);
    document.getElementById('end-close').addEventListener('click', () => this.openMeteorModal());
    document.getElementById('end-plant').addEventListener('click', () => {
      GameEngine.plantGerms();
      Storage.save();
      this.closeModal();
      this.cinePlant(() => this._plantedModal());
    });
  },

  _plantedModal() {
      const f = this._fragment('end_planted');
      this._endingBox(`
        <span class="chromatic-badge">🌟 ÉCOSYSTÈME STABLE</span>
        <h2 style="margin-top:10px;">${f.title}</h2>
        <p class="meteor-text">${f.text}</p>
        <button id="end-next" class="btn btn-lg btn-primary" style="width:100%;">Décider de l’avenir du Mana</button>`);
      document.getElementById('end-next').addEventListener('click', () => this.showEndingChoice());
  },

  showEndingChoice(change = false) {
    const cards = Object.entries(ENDINGS.choices).map(([k, c]) => `
      <button class="ending-choice ${change && state.ending.choice === k ? 'current' : ''}" data-choice="${k}"><span>${c.icon}</span><div><strong>${c.label}</strong><small>${c.desc}</small></div></button>`).join('');
    this._endingBox(`
      <h2>L’avenir du Mana</h2>
      <p class="help-sub">Faire confiance aux enseignants de l’espace, ou rester prudent ? Les deux choix sont bons : il n’y a pas de mauvaise réponse.${change ? ' Tu peux changer d’avis : ton choix actuel est marqué ✓.' : ' Que décides-tu ?'}</p>
      <div class="ending-choices">${cards}</div>${change ? '<button id="end-cancel" class="btn btn-ghost" style="width:100%;margin-top:8px;">Garder ma décision</button>' : ''}`);
    const cancel = document.getElementById('end-cancel'); if (cancel) cancel.addEventListener('click', () => this.showEpilogue(false));
    document.querySelectorAll('#modal-box [data-choice]').forEach(b => b.addEventListener('click', () => {
      GameEngine.chooseEnding(b.dataset.choice, change);
      Storage.save();
      this.markDirty(['hud', 'nav', 'map', 'journal']);
      this.closeModal();
      this.cineEnd(b.dataset.choice, () => this.showEndCredits(b.dataset.choice, () => this.showEpilogue(true)));
    }));
  },

  showEpilogue(fresh) {
    const e = state.ending, f = this._fragment(e.choice === 'keep' ? 'end_keep' : 'end_return');
    const secretOk = GameEngine.secretUnlocked();
    const secretBtn = e.secret ? '<button id="end-secret" class="btn btn-ghost" style="width:100%;">📡 Relire la réponse aux expéditeurs</button>'
      : secretOk ? '<button id="end-secret" class="btn btn-gold" style="width:100%;">📡 Un message mystérieux : y répondre</button>'
      : e.choice === 'return' ? '<p class="help-sub" style="font-size:0.78rem;">🔒 Une autre fin se cache peut-être… Les enseignants de l’espace répondent à ceux qui leur font confiance et ont tout observé : complète le ManaDex de chaque biome.</p>'
      : '<p class="help-sub" style="font-size:0.78rem;">🔒 Une autre fin existe, mais les enseignants de l’espace ne répondent qu’à ceux qui leur font confiance : rends le Mana à l’île (bouton « Changer ma décision ») puis complète le ManaDex.</p>';
    this._endingBox(`
      ${fresh ? '<span class="chromatic-badge">🌺 FIN DE L’HISTOIRE</span>' : ''}
      ${fresh && Story.heroName() ? `<p class="help-sub">Bravo ${Story.heroName()} !</p>` : ''}
      <h2 style="margin-top:10px;">${f.title}</h2>
      <p class="meteor-text">${f.text}</p>
      <p class="help-sub">Tu peux continuer à jouer : compléter le ManaDex, chercher les Chromatiques, rejouer les boss.</p>
      ${secretBtn}
      <div class="story-actions">
        <button id="end-replay" class="btn btn-ghost">🎬 Revoir la fin</button>
        <button id="end-credits" class="btn btn-ghost">📜 Ton parcours</button>
        <button id="end-change" class="btn btn-ghost">🔁 Changer ma décision</button>
        <button id="end-journal" class="btn btn-ghost">📖 Journal</button>
        <button id="end-close" class="btn btn-primary">Continuer</button>
      </div>`);
    document.getElementById('end-close').addEventListener('click', () => { this.closeModal(); this.renderDirty(); });
    document.getElementById('end-replay').addEventListener('click', () => this.cineEnd(e.choice, () => {}));
    document.getElementById('end-change').addEventListener('click', () => this.showEndingChoice(true));
    document.getElementById('end-credits').addEventListener('click', () => this.showEndCredits(e.choice, () => {}));
    document.getElementById('end-journal').addEventListener('click', () => { this.closeModal(); this.goToTab('journal'); });
    const sb = document.getElementById('end-secret');
    if (sb) sb.addEventListener('click', () => (e.secret ? this.showSecretEnd(false) : this.runSecret(0, 0, [])));
  },

  // Fin cachée : n questions de probabilités, sans chrono, explication après chaque réponse
  runSecret(i, score, seen) {
    const n = CONFIG.SECRET_QUESTIONS, q = ExerciseGenerators.forCat('proba', seen);
    const dots = Array.from({ length: n }, (_, k) => `<i class="${k < i ? 'on' : (k === i ? 'now' : '')}"></i>`).join('');
    this.openModal(`
      <div class="meteor-head"><span>📡 Message codé</span><span class="biome-pill">${i + 1} / ${n}</span></div>
      <div class="quest-dots meteor-dots">${dots}</div>
      <div class="quiz-question-box">${q.prompt}</div>
      <div class="quiz-choices">${q.choices.map((c, k) => `<button class="quiz-choice-btn" data-choice="${k}">${c}</button>`).join('')}</div>
      <div id="quiz-feedback" class="quiz-feedback"></div>
      <button id="secret-next" class="btn btn-primary" style="display:none;width:100%;margin-top:10px;"></button>`);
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
      const total = score + (ok ? 1 : 0), last = i + 1 >= n;
      const next = document.getElementById('secret-next');
      next.textContent = last ? 'Envoyer le message' : 'Question suivante →';
      next.style.display = '';
      next.addEventListener('click', () => (last ? this.endSecret(total) : this.runSecret(i + 1, total, [...seen, q.prompt])));
    }));
  },

  endSecret(score) {
    const need = CONFIG.SECRET_PASS;
    if (score >= need) {
      GameEngine.completeSecret();
      Storage.save();
      this.markDirty(['hud', 'nav', 'map', 'journal']);
      return this.showSecretEnd(true);
    }
    this._endingBox(`
      <h2>Signal brouillé</h2>
      <p class="help-sub">${score} bonne${score > 1 ? 's' : ''} réponse${score > 1 ? 's' : ''} sur ${CONFIG.SECRET_QUESTIONS}. Il en faut ${need}. Le message n’est pas parti : tu peux le recoder autant de fois que tu veux.</p>
      <div class="story-actions">
        <button id="secret-retry" class="btn btn-primary">Réessayer</button>
        <button id="secret-back" class="btn btn-ghost">Retour</button>
      </div>`);
    document.getElementById('secret-retry').addEventListener('click', () => this.runSecret(0, 0, []));
    document.getElementById('secret-back').addEventListener('click', () => this.showEpilogue(false));
  },

  showSecretEnd(fresh) {
    if (fresh && !this._secretCine) { this._secretCine = true; this.closeModal(); return this.cineSecret(() => { this._secretCine = false; this.showEndCredits('secret', () => this.showSecretEnd(false, true)); }); }
    const f = this._fragment('end_secret');
    this._endingBox(`
      <div class="meteor-stone big">📡</div>
      ${fresh ? '<span class="chromatic-badge">🌟 FIN CACHÉE</span>' : ''}
      <h2 style="margin-top:10px;">${f.title}</h2>
      <p class="meteor-text">${f.text}</p>
      <button id="end-replay" class="btn btn-ghost" style="width:100%;margin-bottom:6px;">🎬 Revoir la scène</button>
      <button id="end-close" class="btn btn-primary" style="width:100%;">Continuer</button>`);
    document.getElementById('end-replay').addEventListener('click', () => this.cineSecret(() => {}));
    document.getElementById('end-close').addEventListener('click', () => { this.closeModal(); this.renderDirty(); });
  }
});
