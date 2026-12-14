/* ==========================================================================
   [6. EFFORT BRIDGE]
   Pont unique entre la boucle de jeu et la source d'effort.
   En mode 'PEDAGO' : lance un exercice/flash-quiz adapté.
   En futur mode 'COMMERCIAL' : brancher ici SDK Pub Récompensée ou Gemmes.
   ========================================================================== */
const EffortBridge = {
  _pedagoHandler: null,

  setPedagoHandler(fn) {
    this._pedagoHandler = fn;
  },

  /**
   * @param {string} actionType - 'EARN_MANA' | 'STABILIZE' | 'ACCELERATE' | 'OVERCHARGE' | 'COLLECT'
   * @param {string} difficulty - 'easy' | 'medium' | 'hard' | 'flash'
   * @param {Function} onSuccess
   * @param {Function} onFail
   */
  requestAction(actionType, difficulty, onSuccess, onFail, opts = {}) {
    if (CONFIG.MODE === 'COMMERCIAL') {
      // ===================================================================
      // POINT DE BRANCHEMENT VERSION COMMERCIALE (Grand Public)
      // Exemple :
      //   if (actionType === 'ACCELERATE') return AdSDK.showRewardedVideo(onSuccess, onFail);
      //   if (actionType === 'OVERCHARGE') return StoreSDK.spendGems(15, onSuccess, onFail);
      // ===================================================================
      if (onSuccess) onSuccess();
      return;
    }

    // Mode PEDAGO : génération d'une question adaptée à l'action
    let question;
    let timeLimitSec = null, readSec = 0;
    let title = 'Défi ManaLab';

    if (opts.question) {
      // Question fournie par l'appelant (ex. calcul d'une remise au Marché), sans chrono
      question = opts.question;
      title = opts.title || title;
    } else if (actionType === 'TRAIN' && ['easy', 'medium', 'hard'].includes(difficulty)) {
      // Entraînement d'une créature : question de la difficulté choisie, sans chrono ; une erreur ne coûte rien
      question = ExerciseGenerators[difficulty](state.questionHistory);
      title = `🏋️ Entraînement — ${{ easy: 'Facile', medium: 'Moyen', hard: 'Difficile' }[difficulty]} (+${CONFIG.LEVELS.TRAIN.XP[difficulty]} XP si juste)`;
    } else if (actionType === 'ARENA_SPECIAL' && ['easy', 'medium', 'hard'].includes(difficulty)) {
      // Attaque spéciale de l'Arène : question de la difficulté du combat, sans chrono ; une erreur réduit l'effet de moitié
      question = ExerciseGenerators[difficulty](state.questionHistory);
      title = `✨ Attaque spéciale — ${{ easy: 'Facile', medium: 'Moyen', hard: 'Difficile' }[difficulty]} (bonne réponse = effet complet)`;
    } else if (actionType === 'ACCELERATE' && ['easy', 'medium', 'hard'].includes(difficulty)) {
      // Accélération d'incubation : la difficulté choisie décide du temps gagné (sans chrono, c'est de la réflexion)
      question = ExerciseGenerators[difficulty](state.questionHistory);
      const labels = { easy: 'Facile : −1/3 du temps', medium: 'Moyen : −1/2 du temps', hard: 'Difficile : œuf terminé' };
      title = `⚡ Accélération — ${labels[difficulty]}`;
    } else if (difficulty === 'flash' || actionType === 'STABILIZE' || actionType === 'ACCELERATE' || actionType === 'COLLECT' || actionType === 'ARENA_BOOST') {
      question = ExerciseGenerators.flashcard(state.questionHistory);
      timeLimitSec = question.isMethodReview ? null : CONFIG.FLASH_QUIZ_SEC;   // le rappel de méthode (réflexion) se fait sans chrono
      title = actionType === 'STABILIZE' ? '🧬 Stabilisation ADN (Flash-Quiz Mémoire)'
        : actionType === 'COLLECT' ? '💎 Récolte des Éclats (Flash-Quiz)'
        : actionType === 'ARENA_BOOST' ? '🎯 Concentration (Flash-Quiz)'
        : '⚡ Accélération d’Incubation (Flash-Quiz)';
    } else if (actionType === 'OVERCHARGE') {
      const hard = Math.random() < 0.5;
      question = hard ? ExerciseGenerators.hard() : ExerciseGenerators.medium();
      timeLimitSec = CONFIG.OVERCHARGE_QUIZ_SEC[hard ? 'hard' : 'medium']; readSec = CONFIG.OVERCHARGE_READ_SEC;
      title = '⚡ SURCHARGE : Stop ou Encore !';
    } else {
      question = ExerciseGenerators[difficulty] ? ExerciseGenerators[difficulty](state.questionHistory) : ExerciseGenerators.easy(state.questionHistory);
      const labels = { easy: 'Facile (Mana Brut)', medium: 'Moyen (Mana Pur)', hard: 'Difficile (Mana Prismatique)' };
      title = `🧪 Extraction de Mana — ${labels[difficulty] || ''}`;
    }

    if (this._pedagoHandler) {
      this._pedagoHandler({ title, question, timeLimitSec, readSec, actionType, difficulty }, onSuccess, onFail);
    }
  }
};
