/* ==========================================================================
   [8. UI - MODALES]
   Extension de UI (defini dans 8-ui.js)
   ========================================================================== */
Object.assign(UI, {
  // --- MODALE DE QUIZ (branchée dans EffortBridge) ---
  openQuizModal(config, onSuccess, onFail) {
    const { title, question, timeLimitSec } = config, readSec = config.readSec || 0;
    let answered = false;

    this.openModal(`
      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
        <div style="font-weight:800;font-size:1rem;color:var(--accent-cyan);">${title}</div>
        ${timeLimitSec ? `<span id="quiz-sec-left" class="biome-pill">${readSec ? `📖 ${readSec}s` : `${timeLimitSec}s`}</span>` : '<span class="biome-pill">Sans chrono</span>'}
      </div>
      ${question.isMethodReview ? `<div style="margin-top:6px;font-size:0.76rem;color:#bae6fd;">${METHODS[question.method].icon} Rappel de méthode : ${METHODS[question.method].name}</div>` : ''}
      ${question.isReview ? '<div style="margin-top:6px;font-size:0.76rem;color:#fef08a;">🧠 Question de répétition espacée (déjà rencontrée)</div>' : ''}
      ${timeLimitSec ? `<div class="quiz-timer-track"><div id="quiz-timer-fill" class="quiz-timer-fill" style="width:100%;"></div></div>` : '<div style="height:10px;"></div>'}
      <div class="quiz-question-box">${question.prompt}</div>
      ${readSec ? `<div id="quiz-read" class="quiz-feedback show" style="margin:6px 0;text-align:center;">📖 Lis bien la question : le chrono démarre dans <strong id="quiz-read-n">${readSec}</strong> s (tu as ${timeLimitSec} s pour répondre).</div>` : ''}
      <div class="quiz-choices">
        ${question.choices.map((ch, idx) => `<button class="quiz-choice-btn" data-choice="${idx}" ${readSec ? 'disabled' : ''}>${ch}</button>`).join('')}
      </div>
      <div id="quiz-feedback" class="quiz-feedback"></div>
    `);
    this._quizLive = true;

    const finish = (isCorrect, timedOut = false) => {
      if (answered) return;
      answered = true;
      this._clearQuizTimer();
      GameEngine.recordQuestionResult(question, isCorrect);

      const btns = document.querySelectorAll('#modal-box .quiz-choice-btn');
      btns.forEach((b, i) => {
        b.disabled = true;
        if (i === question.answerIndex) b.classList.add('correct');
      });

      const fb = document.getElementById('quiz-feedback');
      fb.className = `quiz-feedback show ${isCorrect ? 'ok' : 'ko'}`;
      fb.innerHTML = isCorrect
        ? `✅ <strong>Bravo !</strong><div class="quiz-ok-actions"><button class="btn btn-primary" id="quiz-continue">Continuer</button><button class="btn" id="quiz-explain">💡 Voir l’explication</button></div><div id="quiz-explain-txt" style="display:none;margin-top:6px;">${question.explain}</div>`
        : `❌ <strong>${timedOut ? 'Temps écoulé !' : 'Raté !'}</strong> ${question.explain}`;

      AudioFX.play(isCorrect ? 'correct' : 'wrong');
      if (!isCorrect) { try { navigator.vibrate && navigator.vibrate(120); } catch (e) {} }

      // Question à méthode (Carnet) ratée : le jeu attend, Tiki peut proposer son aide (jamais pendant le chrono)
      const inFight = ['BOSS_WEAK', 'BOSS_ANALYSE', 'ARENA_PLAN', 'ARENA_BOOST'].includes(config.actionType);
      if (!isCorrect && question.method && question.schema && inFight) GameEngine.methodDefer(question);   // en combat : on garde l'erreur pour le bilan de fin
      else if (!isCorrect && question.method && question.schema) {
        this.methodAfterError(question, () => { this.closeModal(); if (onFail) onFail(); this.renderDirty(); });
        return;
      }

      const done = () => {
        this.closeModal();
        if (isCorrect) { if (onSuccess) onSuccess(); }
        else { if (onFail) onFail(); }
        this.renderDirty();
      };
      if (isCorrect) {   // bonne réponse : l'élève valide lui-même (il a pu cliquer au hasard et vouloir comprendre) ; erreur : correction affichée puis fermeture auto
        document.getElementById('quiz-continue').addEventListener('click', done);
        document.getElementById('quiz-explain').addEventListener('click', e => {
          document.getElementById('quiz-explain-txt').style.display = 'block'; e.currentTarget.remove();
        });
      } else setTimeout(done, 1350);
    };

    document.querySelectorAll('#modal-box .quiz-choice-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const idx = Number(btn.dataset.choice);
        if (idx !== question.answerIndex) btn.classList.add('wrong');
        finish(idx === question.answerIndex, false);
      });
    });

    // Phase de lecture (Surcharge) : réponses bloquées, chrono à l'arrêt ; puis le chrono démarre
    const startTimer = () => {
      const start = Date.now(), totalMs = timeLimitSec * 1000;
      document.querySelectorAll('#modal-box .quiz-choice-btn').forEach(b => { b.disabled = false; });
      const rd = document.getElementById('quiz-read'); if (rd) rd.remove();
      this._quizInterval = setInterval(() => {
        const leftMs = Math.max(0, totalMs - (Date.now() - start));
        const pct = (leftMs / totalMs) * 100;
        const bar = document.getElementById('quiz-timer-fill');
        const lbl = document.getElementById('quiz-sec-left');
        if (bar) {
          bar.style.width = `${pct}%`;
          if (pct < 30) bar.classList.add('danger');
        }
        if (lbl) lbl.textContent = `${Math.ceil(leftMs / 1000)}s`;
        if (leftMs <= 0) finish(false, true);
      }, 80);
    };
    if (timeLimitSec && readSec) {
      const t0 = Date.now();
      this._quizInterval = setInterval(() => {
        const left = Math.max(0, readSec * 1000 - (Date.now() - t0));
        const n = document.getElementById('quiz-read-n'), lbl = document.getElementById('quiz-sec-left');
        if (n) n.textContent = Math.ceil(left / 1000);
        if (lbl) lbl.textContent = `📖 ${Math.ceil(left / 1000)}s`;
        if (left <= 0) { this._clearQuizTimer(); startTimer(); }
      }, 100);
    } else if (timeLimitSec) startTimer();
  },

  // --- MODALE D'ÉCLOSION (SUSPENSE + STOP OU ENCORE) ---
  openHatchModal(incId) {
    const inc = state.incubators[incId];
    if (!inc || !inc.egg || inc.egg.remainingSec > 0) return;
    const o = inc.egg.odds;
    const previewOvercharge = ProbaEngine.computeOverchargedOdds(o);

    this.openModal(`
      <div style="text-align:center;">
        <span class="biome-pill">Incubateur #${incId + 1}</span>
        <h2 style="margin:8px 0 4px;">${inc.egg.overchargeWon ? '⚡ ŒUF SURCHARGÉ PRÊT !' : '🥚 L’Œuf Mutant va éclore !'}</h2>
        <p style="font-size:0.84rem;color:var(--text-muted);margin-bottom:12px;">
          ${inc.egg.overchargeTried
            ? (inc.egg.overchargeWon ? 'Surcharge réussie ! La rareté minimale a été éliminée !' : 'Surcharge échouée : les probabilités sont retombées au niveau de base.')
            : 'Ouvre maintenant pour sécuriser tes pourcentages, ou tente le Stop ou Encore !'}
        </p>
        <div class="egg-visual egg-wobble" style="width:96px;height:96px;">${Art.egg(inc.egg.overchargeWon)}</div>

        <div class="proba-bar-track" style="margin:14px 0 8px;">
          <div class="proba-seg common" style="width:${o.common}%">${o.common >= 12 ? o.common + '%' : ''}</div>
          <div class="proba-seg rare" style="width:${o.rare}%">${o.rare >= 12 ? o.rare + '%' : ''}</div>
          <div class="proba-seg epic" style="width:${o.epic}%">${o.epic >= 10 ? o.epic + '%' : ''}</div>
          <div class="proba-seg legendary" style="width:${o.legendary}%">${o.legendary >= 8 ? o.legendary + '%' : ''}</div>
        </div>
        <div style="font-size:0.78rem;color:var(--text-muted);margin-bottom:16px;">
          Commun <strong>${o.common}%</strong> • Rare <strong>${o.rare}%</strong> • Épique <strong>${o.epic}%</strong> • Légendaire <strong>${o.legendary}%</strong>
        </div>

        <div style="display:flex;flex-direction:column;gap:10px;">
          <button id="btn-hatch-now" class="btn btn-lg btn-gold">✨ Ouvrir l'Œuf maintenant</button>
          ${!inc.egg.overchargeTried && state.unlocked.producer ? `
            <button id="btn-overcharge" class="btn btn-purple">
              ⚡ STOP OU ENCORE : Surcharger (défi chronométré)
            </button>
            <div style="font-size:0.74rem;color:var(--text-muted);">
              Si réussi → <strong style="color:#facc15;">C:${previewOvercharge.common}% • R:${previewOvercharge.rare}% • É:${previewOvercharge.epic}% • L:${previewOvercharge.legendary}%</strong><br>
              Si raté → retombe à 65% / 25% / 9% / 1%
            </div>
          ` : ''}
          <button id="btn-hatch-cancel" class="btn btn-sm btn-ghost">Fermer</button>
        </div>
      </div>
    `);

    document.getElementById('btn-hatch-cancel').addEventListener('click', () => this.closeModal());
    document.getElementById('btn-hatch-now').addEventListener('click', () => {
      const res = GameEngine.hatchEgg(incId);
      if (res) this.showSpecimenRevealModal(res, '✨ Éclosion Réussie !');
    });

    const overBtn = document.getElementById('btn-overcharge');
    if (overBtn) {
      overBtn.addEventListener('click', () => {
        EffortBridge.requestAction(
          'OVERCHARGE',
          'medium',
          () => {
            GameEngine.applyOverchargeResult(incId, true);
            this.showToast('⚡ SURCHARGE RÉUSSIE ! Rareté minimale éliminée !', 'gold');
            this.openHatchModal(incId);
          },
          () => {
            GameEngine.applyOverchargeResult(incId, false);
            this.showToast('💥 Surcharge ratée : retour aux probabilités de base.', 'danger');
            this.openHatchModal(incId);
          }
        );
      });
    }
  },

  // --- MODALE DE RÉVÉLATION DE SPÉCIMEN (Éclosion ou Fusion) ---
  showSpecimenRevealModal(res, headerText) {
    const { speciesDef, rarity, chromatic, isNewDiscovery, autoPlacedEnc, chance } = res, stars = res.stars || 1;
    let whyHtml = '';
    if (typeof chance === 'number') {
      const verdict = res.pityTriggered ? 'la jauge de chance garantie a joué !'
        : chance >= 50 ? 'c’était le résultat le plus probable.'
        : chance <= 10 ? 'quelle chance, c’était peu probable !'
        : 'c’était possible.';
      whyHtml = `<div class="why-box">🎲 Tu avais <strong>${chance} %</strong> de chances d’obtenir « ${CONFIG.RARITY_LABELS[rarity]} » : ${verdict}</div>`;
    }
    this.openModal(`
      <div style="text-align:center;">
        <div style="font-size:0.84rem;font-weight:800;color:var(--accent-cyan);margin-bottom:6px;">${headerText}</div>
        ${isNewDiscovery ? '<div style="margin-bottom:8px;"><span class="biome-pill" style="background:rgba(250,204,21,0.2);border-color:#facc15;color:#fef08a;">★ NOUVELLE ESPÈCE AU MANADEX !</span></div>' : ''}
        <div class="creature-svg-lg reveal-shell">${Art.egg(false, 'coquille')}${Art.species(speciesDef.id, chromatic)}</div>
        <h2 style="margin:8px 0 6px;">${speciesDef.name} ${this.starsHtml(stars)}</h2>
        <div style="display:flex;gap:6px;justify-content:center;flex-wrap:wrap;margin-bottom:10px;">
          <span class="rarity-pill rar-${rarity}">${CONFIG.RARITY_LABELS[rarity]}</span>
          <span class="type-pill">${speciesDef.type}</span>
          ${chromatic ? '<span class="chromatic-badge">🌈 CHROMATIQUE ×3 !</span>' : ''}
        </div>
        <p style="font-size:0.86rem;color:var(--text-muted);margin-bottom:10px;">${speciesDef.desc}</p>
        ${whyHtml}
        <div style="font-size:0.95rem;font-weight:800;color:#2ef2e0;margin-bottom:14px;">
          Production : +${Utils.formatRate(Utils.specimenRate(speciesDef, chromatic, stars))} Éclats/s
        </div>
        <div style="font-size:0.78rem;color:var(--text-muted);margin-bottom:16px;">
          ${res.evolved ? '💞 Il garde sa place, son surnom et ses statistiques.' : autoPlacedEnc ? `🏝️ Placé automatiquement dans <strong>${autoPlacedEnc}</strong>.` : '📦 Envoyé dans ta <strong>Réserve</strong> (enclos pleins).'}
        </div>
        <button id="btn-reveal-ok" class="btn btn-lg btn-primary" style="width:100%;">Super !</button>
      </div>
    `);
    document.getElementById('btn-reveal-ok').addEventListener('click', () => {
      this.closeModal();
      this.renderDirty();
    });
  },

  // --- MODALE DE SUSPENSE DE FUSION ---
  openFusionSuspenseModal(speciesId, mode, stars = CONFIG.STARS.MAX) {
    const def = SPECIES[speciesId];
    const chanceText = mode === 'safe' ? '100% (Sécurisée)' : '65% de réussite / 35% de perte';
    AudioFX.play('fuse_charge');
    this.openModal(`
      <div style="text-align:center;">
        <h2 style="margin-bottom:6px;">🧬 Fusion en cours...</h2>
        <p style="font-size:0.85rem;color:var(--text-muted);">Combinaison de ${def.name} ${this.starsHtml(stars)} • Probabilité : <strong>${chanceText}</strong></p>
        <div class="creature-svg-lg">${Art.species(def.id, false)}</div>
        <div class="fusion-spinner-bar"><div id="fusion-fill" class="fusion-spinner-fill"></div></div>
        <div style="font-size:0.8rem;color:var(--accent-cyan);">Stabilisation moléculaire...</div>
      </div>
    `);
    requestAnimationFrame(() => {
      const fill = document.getElementById('fusion-fill');
      if (fill) fill.style.width = '100%';
    });
    setTimeout(() => {
      const res = GameEngine.executeFusion(speciesId, mode, stars);
      if (!res.ok) {
        this.closeModal();
        this.showToast(res.msg, 'danger');
        return;
      }
      if (res.success) {
        this.showSpecimenRevealModal(
          { speciesDef: res.newDef, rarity: res.targetRarity, chromatic: res.chromatic, stars: res.stars, isNewDiscovery: res.isNewDiscovery, autoPlacedEnc: null },
          res.starUp ? '🌟 ÉTOILE GAGNÉE !' : '🧬 FUSION RÉUSSIE !'
        );
      } else {
        this.openModal(`
          <div style="text-align:center;">
            <h2 style="color:var(--accent-danger);margin-bottom:8px;">💥 Fusion Instable (35%)</h2>
            <p style="font-size:0.88rem;color:var(--text-muted);margin-bottom:14px;">
              L'expérience à 65% a échoué : un <strong>${res.lostDef.name}</strong> a été perdu, le second est retourné en réserve.
            </p>
            <p style="font-size:0.8rem;color:#bae6fd;margin-bottom:16px;">
              💡 En probabilités, même avec 65% de chance de succès, le risque de 35% finit toujours par tomber environ 1 fois sur 3 !
            </p>
            <button id="btn-fuse-fail-ok" class="btn btn-primary" style="width:100%;">Compris</button>
          </div>
        `);
        document.getElementById('btn-fuse-fail-ok').addEventListener('click', () => {
          this.closeModal();
          this.renderDirty();
        });
      }
    }, 1450);
  },

  // (Combats de boss et Gardien Alpha : js/8-ui-biome.js)

  // --- MODALE DE CONFIRMATION RESET & HORS-LIGNE ---
  openResetConfirmModal() {
    this.openModal(`
      <div style="text-align:center;">
        <h2 style="margin-bottom:8px;">↺ Réinitialiser la partie ?</h2>
        <p style="font-size:0.86rem;color:var(--text-muted);margin-bottom:16px;">
          Toute ta progression (spécimens, Éclats, ManaDex) sera effacée et tu recommenceras avec 1 Tupa Corail et 2 Mana Brut.
        </p>
        <div style="display:flex;gap:10px;justify-content:center;">
          <button id="btn-reset-cancel" class="btn btn-ghost" style="flex:1;">Annuler</button>
          <button id="btn-reset-confirm" class="btn btn-danger" style="flex:1;">Oui, réinitialiser</button>
        </div>
      </div>
    `);
    document.getElementById('btn-reset-cancel').addEventListener('click', () => this.closeModal());
    document.getElementById('btn-reset-confirm').addEventListener('click', () => {
      Storage.reset();
      this.closeModal();
      this.markDirty(['hud', 'nav', 'enclosures', 'incubator', 'exercises', 'fusion', 'manadex']);
      this.renderDirty();
      this.showToast('Nouvelle partie démarrée !', 'cyan');
    });
  },

  showOfflineModal(report) {
    this.openModal(`
      <div style="text-align:center;">
        <span class="biome-pill">Bon retour au labo !</span>
        <h2 style="margin:8px 0;">⏳ Gains hors-ligne</h2>
        <p style="font-size:0.86rem;color:var(--text-muted);margin-bottom:12px;">
          Pendant ton absence (<strong>${Utils.formatDuration(report.elapsedSec)}</strong>), tes enclos ont continué à produire :
        </p>
        <div style="font-size:1.35rem;font-weight:800;color:#2ef2e0;margin-bottom:10px;">
          +${Utils.formatNum(report.gained)} Éclats dans ton réservoir ✦
        </div>
        <div style="font-size:0.8rem;color:var(--text-muted);margin-bottom:10px;">${report.full ? 'Réservoir plein ! ' : ''}Va dans l’onglet Enclos et réponds à un flash-quiz pour les récolter.</div>
        ${report.eggsReady > 0 ? `<div style="color:#facc15;font-weight:700;margin-bottom:12px;">🥚 ${report.eggsReady} œuf(s) prêt(s) à éclore !</div>` : ''}
        <button id="btn-offline-ok" class="btn btn-primary" style="width:100%;">OK</button>
      </div>
    `);
    document.getElementById('btn-offline-ok').addEventListener('click', () => this.closeModal());
  },
});
