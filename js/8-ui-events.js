/* ==========================================================================
   [8. UI - EVENEMENTS]
   Extension de UI (defini dans 8-ui.js)
   ========================================================================== */
Object.assign(UI, {
  // --- LIAISON DES ÉVÉNEMENTS (Délégation propre) ---
  switchTab(tabName) {
    this.activeTab = tabName;
    if (tabName === 'fusion') this._fu.page = 'hub';   // on arrive toujours sur le labo
    if (tabName === 'enclosures') this._en.page = 'hub';   // on arrive toujours sur l'accueil des enclos
    if (tabName === 'incubator') this._inc.page = 'hub';   // on arrive toujours sur le couvoir
    if (tabName === 'map') this.treasureReset();
    document.documentElement.dataset.tab = tabName; // l'en-tête s'adapte à l'écran (Mana seulement sur Œufs/Exercices)
    this.applyPlace(tabName);
    this._arenaChrome(); // plein écran d'Arène seulement pendant un combat
    // La Zone est un écran de la carte : le bouton Carte reste allumé
    const sub = this.isSubTab(tabName);
    const navTab = sub || tabName === 'arena' ? 'map' : tabName; // l'Arène s'ouvre depuis la Carte : le bouton Carte reste allumé
    document.querySelectorAll('.nav-tab[data-tab]').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.tab === navTab);
    });
    document.querySelectorAll('.tab-section').forEach(sec => {
      sec.classList.toggle('active', sec.id === `tab-${tabName}`);
    });
    this.markDirty([tabName, 'nav']);
    this.renderDirty();
    this.maybeShowFirstTip(tabName);
  },

  bindEvents() {
    // Boutons HUD
    document.getElementById('btn-journal').addEventListener('click', () => {
      AudioFX.play('click');
      this.goToTab('journal');
    });

    document.getElementById('btn-methods').addEventListener('click', () => {
      AudioFX.play('click');
      this.openCarnet('methods');
    });

    document.getElementById('btn-manadex').addEventListener('click', () => {
      AudioFX.play('click');
      this.goToTab('manadex');
    });

    document.getElementById('btn-help').addEventListener('click', () => {
      AudioFX.play('click');
      this.openHelpModal();
    });

    document.getElementById('btn-settings').addEventListener('click', () => {
      AudioFX.play('click');
      this.openSettingsModal();
    });

    document.getElementById('mission-bubble').addEventListener('click', (ev) => {
      const tab = ev.currentTarget.dataset.tab;
      if (tab) { AudioFX.play('click'); this.goToTab(tab); }
    });

    // Navigation par onglets
    document.querySelector('.nav-bar').addEventListener('click', (e) => {
      const btn = e.target.closest('button');
      if (!btn) return;
      AudioFX.play('click');
      if (btn.dataset.tab) this.goToTab(btn.dataset.tab);
    });

    // Délégation globale sur le contenu principal
    document.querySelector('main').addEventListener('click', (e) => {
      const el = e.target.closest('[data-action]');
      if (!el || el.disabled) return;
      const action = el.dataset.action;

      switch (action) {
        case 'open-quest':
          AudioFX.play('click');
          this.openQuestModal();
          break;

        case 'comp-open':
          AudioFX.play('click');
          this.openCompanionSheet();
          break;

        case 'travel-open':
          AudioFX.play('click');
          this.openTravel(el.dataset.id);
          break;

        case 'tr-cell':
          this.treasureTap(e, el);
          break;

        case 'tr-dig':
          this.treasureDigAction();
          break;

        case 'map-grid':
          AudioFX.play('click');
          this.toggleMapGrid();
          break;

        case 'go-place':
          AudioFX.play('click');
          this.goToPlace(el.dataset.place);
          break;

        case 'set-biome':
          AudioFX.play('click');
          this.setBiomeView(el.dataset.biome);
          break;

        case 'boss-fight':
          AudioFX.play('click');
          this.bossFightEnter(el.dataset.boss);
          break;

        case 'market':
          AudioFX.play('click');
          this.marketAction(el.dataset);
          break;

        case 'volcano':
          AudioFX.play('click');
          this.volcanoAction(el.dataset);
          break;

        case 'lagoon':
          AudioFX.play('click');
          this.lagoonAction(el.dataset);
          break;

        case 'plain':
          AudioFX.play('click');
          this.plainAction(el.dataset);
          break;

        case 'forest':
          AudioFX.play('click');
          this.forestAction(el.dataset);
          break;

        case 'arena':
          AudioFX.play('click');
          this.arenaAction(el.dataset);
          break;

        case 'go-tab':
          AudioFX.play('click');
          this.goToTab(el.dataset.target);
          break;

        case 'goto-tab':
          AudioFX.play('click');
          this.switchTab(el.dataset.target);
          break;

        case 'remove-specimen':
          AudioFX.play('click');
          GameEngine.removeSpecimenFromEnclosure(el.dataset.uid);
          break;

        case 'res-f':
          AudioFX.play('click');
          this.reserveFilter(el.dataset);
          break;

        case 'res-open':
          AudioFX.play('click');
          this.reserveOpen(el.dataset.i);
          break;

        case 'item-open':
          AudioFX.play('click');
          this.openItemEquip(el.dataset.uid);
          break;

        case 'quick-fill':
          this.reservePick(Number(el.dataset.enc));
          break;

        case 'unlock-enclosure':
          GameEngine.unlockEnclosure(Number(el.dataset.enc));
          break;

        case 'buy-lab-boost':
          GameEngine.buyLabBoost();
          break;

        case 'stabilize': {
          const encId = Number(el.dataset.enc);
          EffortBridge.requestAction(
            'STABILIZE',
            'flash',
            () => GameEngine.stabilizeEnclosure(encId),
            () => this.showToast('Stabilisation ratée — réessaie le flash-quiz !', 'danger')
          );
          break;
        }

        case 'mana-step':
          GameEngine.adjustManaSelection(el.dataset.mana, Number(el.dataset.delta));
          break;

        case 'start-incubation': {
          const res = GameEngine.startIncubation();
          if (!res.ok) this.showToast(res.msg, 'danger');
          else if (this._inc.page !== 'hub') this.incPage('hub');   // l'œuf part : retour au couvoir, où on le voit
          break;
        }

        case 'fu-page':
          AudioFX.play('click');
          this.fuPage(el.dataset.page, el.dataset.species);
          break;

        case 'fu-cross':
          AudioFX.play('click');
          this.fuCross(el.dataset.d);
          break;

        case 'en-page':
          AudioFX.play('click');
          this.enPage(el.dataset.page, el.dataset.enc);
          break;

        case 'inc-page':
          this.incPage(el.dataset.page);
          break;

        case 'unlock-incubator':
          GameEngine.unlockIncubator(Number(el.dataset.inc));
          break;

        case 'hatchlog':
          this.hatchLogAction(el.dataset.do, el.dataset.n);
          break;

        case 'instant-egg':
          GameEngine.instantHatch(el.dataset.inc === undefined ? null : Number(el.dataset.inc));
          break;

        case 'accelerate-egg':
          this.openAccelerateChoice(Number(el.dataset.inc));
          break;

        case 'open-hatch-modal':
          AudioFX.play('click');
          this.openHatchModal(Number(el.dataset.inc));
          break;

        case 'collect-pile':
        case 'collect': {
          if (GameEngine.getCollectGain() <= 0) break;
          EffortBridge.requestAction(
            'COLLECT',
            'flash',
            () => {
              const gain = GameEngine.collectReservoir();
              this.showToast(`💎 +${Utils.formatNum(gain)} Éclats récoltés !`, 'gold');
              Mascot.react('collect');
            },
            () => { this.showToast('Récolte ratée : ton réservoir est intact, réessaie !', 'danger'); Mascot.react('fail'); }
          );
          break;
        }

        case 'show-tip':
          AudioFX.play('click');
          this.showTip(el.dataset.tip);
          break;

        case 'start-exercise': {
          const diff = el.dataset.diff;
          if (!GameEngine.isExerciseTierOpen(diff)) break;
          EffortBridge.requestAction(
            'EARN_MANA',
            diff,
            () => {
              const rew = GameEngine.grantExerciseReward(diff);
              const names = { raw: 'Mana Brut', pure: 'Mana Pur', prismatic: 'Mana Prismatique' };
              this.showToast(`+${rew.gained} ${names[rew.manaKey]} & +${rew.shardBonus} ✦ !`, rew.bonusDose ? 'gold' : 'cyan');
              Mascot.react('win');
            },
            () => { this.showToast('Série réinitialisée ! Analyse l’explication et retente.', 'danger'); Mascot.react('fail'); }
          );
          break;
        }

        case 'fuse':
          this.openFusionSuspenseModal(el.dataset.species, el.dataset.mode, Number(el.dataset.stars) || 1);
          break;

        case 'meth-defer': {   // revoir une erreur gardée pendant le combat
          AudioFX.play('click');
          const d = GameEngine.methodDeferTake(Number(el.dataset.i));
          if (d) this.openMethodLesson(d.schema, () => { this.closeModal(); this.renderArena(); }, { id: d.method });
          break;
        }

        case 'recycle': {
          const sid = el.dataset.species, def = SPECIES[sid];
          if (!def || GameEngine.recyclableCount(sid) < 1) { this.showToast(GameEngine.recycleSpecimen(sid).msg, 'cyan'); break; }
          const done = (r, good) => { this.showToast(r.ok ? `${good ? '🎯 Bon calcul ! ' : 'Calcul raté : gain de base. '}🌿 ${r.def.name} relâché dans la nature : +${r.gain} ✦` : r.msg, r.ok && good ? 'gold' : 'cyan'); this.markDirty(['fusion', 'hud']); this.renderDirty(); };
          EffortBridge.requestAction('RECYCLE_BONUS', 'medium',
            () => done(GameEngine.recycleSpecimen(sid, true), true),
            () => done(GameEngine.recycleSpecimen(sid, false), false),
            { question: GameEngine.recycleQuestion(def), title: '🌿 Relâcher : calcule le pourcentage' });
          break;
        }

        case 'fuse-cross':
          this.openCrossFusionModal(el.dataset.recipe, el.dataset.mode);
          break;
      }
      this.renderDirty();
    });
  }
});
