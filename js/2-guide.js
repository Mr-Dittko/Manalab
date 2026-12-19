/* ==========================================================================
   [2. GUIDE DE TIKI - SCÉNARIO]
   Le guide pas à pas : une suite d'étapes validées par l'état du jeu
   (jamais par un simple clic sur « Suivant » quand l'élève doit agir).
   Deux sortes d'étapes :
     - 'dialog' : fenêtre plein écran avec Tiki (moments forts uniquement)
     - 'spot'   : l'écran s'assombrit, seul l'élément à toucher reste éclairé (mode discret `soft` : simple contour qui pulse, sans assombrir)
     - 'note'   : simple message (toast), sans écran ni clic
     `bubble: true` / `fight: true` = étape finie par le bouton OK de la bulle (aim.ok) ; `fight` : reste affichée pendant le 1er combat d'Arène.
     `ahead: true` = étape comptée quand le joueur la devance ; au bout de CONFIG.GUIDE.AHEAD_FOR_SOFT, le guide passe en mode discret.
   Chaque étape : { id, kind, skipIf(s), ... }
     dialog : title, text (texte ou fonction(s)), button, chapter (étiquette facultative « Chapitre N · Lieu »)
     spot   : aim(s) -> { tab, sel, text }, go (texte pendant le trajet), done(s) | ok:true
   Textes courts (25 mots max), pour des élèves de 4e / 3e.
   ========================================================================== */
// --- Tutoriel d'Arène (après « Types ») : visite guidée Terrain → Équipe → Plan → Combattre, puis le 1er combat. L'état d'écran vient de UI._ar (éphémère) ---
const AR_PREP = s => !!UI._ar && UI._ar.view === 'prep' && !UI._ar.boss && s.unlocked.arena;   // étapes de préparation : seulement sur l'accueil/sous-pages d'Arène
const AR_FIGHT = view => () => !!UI._ar && !!UI._ar.guided && !UI._ar.boss && UI._ar.view === view;   // étapes de combat : seulement au 1er combat (UI._ar.guided)
const AR_HOME = () => setTimeout(() => { if (UI._ar) { UI._ar.page = 'hub'; UI.markDirty(['arena']); } }, 0);   // retour à l'accueil de l'Arène après une sous-page
// Sur l'accueil : montre l'élément à toucher (sel) (wait = pas de bouton OK) ; sur sa page : `onPage` ; ailleurs : le bouton de retour
const AR_VISIT = (sel, page, hubText, onPage) => () => {
  const p = (UI._ar && UI._ar.page) || 'hub';
  return p === 'hub' ? { tab: 'arena', sel, text: hubText, wait: true }
    : p === page ? Object.assign({ tab: 'arena' }, onPage)
    : { tab: 'arena', sel: '.ah-back', text: 'Retourne à l’accueil de l’Arène.', wait: true };
};

const GUIDE_INCUBATING = s => s.incubators.some(i => i.unlocked && i.egg);
const GUIDE_HATCHED = s => s.stats.eggsHatched >= 1;

const GUIDE_STEPS = [
  // ---------- Chapitre 1 : Premiers pas ----------
  { id: 'c1_welcome', kind: 'dialog', skipIf: GUIDE_HATCHED,
    title: 'Bienvenue au ManaLab !',
    text: 'Je suis Tiki, ton assistant. Je vais t’aider à faire éclore ton premier œuf mutant, en quelques étapes. Prêt ?',
    button: 'C’est parti !' },

  { id: 'c1_odds', kind: 'spot', ok: true, skipIf: s => GUIDE_HATCHED(s) || GUIDE_INCUBATING(s),
    go: 'D’abord, touche l’onglet Œufs en bas.',
    aim: () => ({ tab: 'incubator', sel: '.proba-bar-wrap',
      text: 'Voici tes chances d’obtenir chaque rareté. Le total fait toujours 100 %.' }) },

  { id: 'c1_egg', kind: 'spot', ahead: true, skipIf: s => GUIDE_HATCHED(s) || GUIDE_INCUBATING(s),
    go: 'Va dans l’Incubateur pour lancer ton œuf.',
    aim: () => ({ tab: 'incubator', sel: '[data-action="start-incubation"], [data-page="prep"]',
      text: `Lance ton premier œuf (il coûte ${CONFIG.EGG_SHARD_COST} Éclats ✦).` }),
    done: s => GUIDE_HATCHED(s) || GUIDE_INCUBATING(s) },

  { id: 'c1_mana', kind: 'spot', ahead: true, skipIf: s => GUIDE_HATCHED(s) || s.stats.exercisesWon >= 1,
    go: 'Pendant que l’œuf incube, gagne du Mana : ouvre « Exercices ».',
    aim: () => ({ tab: 'exercises', sel: '[data-action="start-exercise"][data-diff="easy"]',
      text: 'Réponds à une question Facile : tu gagnes du Mana et des Éclats.' }),
    done: s => GUIDE_HATCHED(s) || s.stats.exercisesWon >= 1 },

  { id: 'c1_hatch', kind: 'spot', skipIf: GUIDE_HATCHED,
    go: 'Retourne à l’Incubateur voir ton œuf.',
    aim: s => {
      const ready = s.incubators.some(i => i.unlocked && i.egg && i.egg.remainingSec <= 0);
      return ready
        ? { tab: 'incubator', sel: '[data-action="open-hatch-modal"]', text: 'Ton œuf est prêt ! Ouvre-le.' }
        : { tab: 'incubator', sel: '.incubator-pod .progress-track', text: 'L’œuf incube… Quand la barre est pleine, ouvre-le !' };
    },
    done: GUIDE_HATCHED },

  { id: 'c1_congrats', kind: 'dialog',
    title: 'Ton premier spécimen !',
    text: () => `Bravo${Story.heroName() ? ' ' + Story.heroName() : ''} ! Ta créature vit dans un enclos et y fabrique déjà des Éclats ✦. Allons les récolter !`,
    button: 'Voir mes enclos' },

  { id: 'c1_lagoon', kind: 'spot', ahead: true, skipIf: s => (s.stats.collects || 0) >= 1,
    go: 'Touche l’onglet Enclos en bas.',
    aim: () => ({ tab: 'enclosures', sel: '[data-action="collect"]',
      text: 'Ici s’accumulent les Éclats de tes créatures. Touche « Récolter » : une bonne réponse au flash-quiz les met dans ta cagnotte.' }),
    done: s => (s.stats.collects || 0) >= 1,
    onDone: s => { s.seenTips.enclosures = true; } },

  { id: 'c2_loop', kind: 'dialog',
    title: 'La boucle du ManaLab',
    text: '🧠 Tes bonnes réponses donnent du Mana : des œufs plus chanceux.\n🦎 Tes créatures donnent des Éclats ✦ : de quoi lancer plus d’œufs.\nPlus tu as de créatures, plus ça rapporte !',
    button: 'Compris !' },

  { id: 'c2_dose', kind: 'spot', ok: true,
    skipIf: s => s.stats.eggsHatched >= 2 || GUIDE_INCUBATING(s) || s.mana.raw + s.mana.pure + s.mana.prismatic < 1,
    go: 'Retourne dans l’onglet Œufs : une nouveauté t’y attend.',
    aim: () => ({ tab: 'incubator', sel: '.mana-selector-grid, [data-page="prep"]',
      text: 'Nouveau ! Ajoute des doses de Mana avec + et −. Chaque dose change tes chances : regarde les pourcentages bouger.' }),
    onDone: s => { s.seenTips.mana = true; } },

  { id: 'c2_egg2', kind: 'spot', ahead: true, skipIf: s => s.stats.eggsHatched >= 2 || GUIDE_INCUBATING(s),
    go: 'Retourne dans l’onglet Œufs pour lancer un 2e œuf.',
    aim: s => s.shards >= CONFIG.EGG_SHARD_COST
      ? { tab: 'incubator', sel: '[data-action="start-incubation"], [data-page="prep"]', text: 'Tu as assez d’Éclats : lance un 2e œuf !' }
      : { tab: 'exercises', sel: '[data-action="start-exercise"][data-diff="easy"]',
          text: `Il te manque ${Math.ceil(CONFIG.EGG_SHARD_COST - s.shards)} ✦ : chaque bonne réponse en rapporte aussi.` },
    done: s => s.stats.eggsHatched >= 2 || GUIDE_INCUBATING(s) },

  { id: 'c1_end', kind: 'dialog', chapter: 'Chapitre 1 · Le Lagon',
    title: 'Premiers pas terminés !',
    text: () => `Prochain objectif : découvrir ${CONFIG.LAGOON_BOSS.species} espèces du Lagon. Le bouton 💡 Aide, en haut, me fait revenir si tu hésites.`,
    button: 'À moi de jouer !' },

  { id: 'c1_help', kind: 'spot', ok: true, when: s => !!s.guide.done.c1_end,
    go: 'Un dernier conseil !',
    aim: () => ({ tab: 'map', sel: '#btn-help', text: 'Ce bouton 💡 ouvre « Aides de Tiki » : une aide par écran, plus les mots du labo. Relis-les quand tu veux !' }) },

  // Message discret (toast), sans bulle plein écran : l'élan de la 3e éclosion n'est pas coupé
  { id: 'c2_team', kind: 'note', when: s => s.stats.eggsHatched >= 3,
    text: '🦎 Tiki : tes créatures forment aussi l’équipe qui explorera l’île. Les types qui se renforcent (synergies) feront la différence !' },

  // Paliers d'exercices : le choix de la difficulté est le 1er vrai choix autonome du joueur
  { id: 'c3_tier_medium', kind: 'spot', ok: true, when: s => s.stats.exercisesWon >= CONFIG.EXERCISE_TIER_REQ.medium,
    go: 'Nouveauté dans les Exercices !',
    aim: () => ({ tab: 'exercises', sel: '[data-action="start-exercise"][data-diff="medium"]',
      text: `Palier Moyen débloqué ! Plus dur, mais il donne du Mana Pur : plus de chances de créatures rares. Le Difficile arrive à ${CONFIG.EXERCISE_TIER_REQ.hard} bonnes réponses.` }) },

  { id: 'c3_tier_hard', kind: 'spot', ok: true, when: s => s.stats.exercisesWon >= CONFIG.EXERCISE_TIER_REQ.hard,
    go: 'Nouveauté dans les Exercices !',
    aim: () => ({ tab: 'exercises', sel: '[data-action="start-exercise"][data-diff="hard"]',
      text: 'Palier Difficile débloqué ! Il donne le Mana Prismatique, le plus précieux. Les boss demandent quelques réponses difficiles.' }) },

  // ---------- Chapitre 3 : la base s'agrandit ----------
  { id: 'c3_pity', kind: 'spot', ok: true, when: s => s.unlocked.producer,
    go: 'Nouveauté : va voir l’onglet Œufs.',
    aim: () => ({ tab: 'incubator', sel: '.pity-bar-wrap, [data-page="prep"]',
      text: 'Nouveau : la Chance garantie ! Chaque Commun la remplit de 10 %. À 100 %, ton prochain œuf est Épique ou Légendaire.' }),
    onDone: s => { s.seenTips.pity = true; } },

  { id: 'c3_streak', kind: 'spot', ok: true, when: s => s.unlocked.producer,
    go: 'Nouveauté dans les Exercices !',
    aim: () => ({ tab: 'exercises', sel: '#tab-exercises .chromatic-badge',
      text: 'Ta Série : chaque bonne réponse d’affilée augmente ta chance d’obtenir une créature Chromatique (production ×3). Une erreur remet la série à 0.' }),
    onDone: s => { s.seenTips.streak = true; } },

  { id: 'c3_manadex', kind: 'spot', ok: true, when: s => s.unlocked.manadex,
    go: 'Un nouvel onglet vient d’apparaître : le ManaDex.',
    aim: () => ({ tab: 'manadex', sel: '#tab-manadex .panel',
      text: 'Le ManaDex est ta collection. Découvre toutes les espèces, et leurs variantes Chromatiques très rares.' }),
    onDone: s => { s.seenTips.manadex = true; } },

  { id: 'c3_fusion', kind: 'spot', ok: true, when: s => s.unlocked.fusion,
    go: 'Tu as des doublons : un nouvel onglet est apparu, la Fusion.',
    aim: () => ({ tab: 'fusion', sel: '#tab-fusion .panel',
      text: 'Avec 3 doublons, la fusion réussit à coup sûr. Avec 2 doublons, 65 % de réussite mais 35 % de risque de perdre une créature. À toi de choisir !' }),
    onDone: s => { s.seenTips.fusion = true; } },

  // ---------- Moment clé : l'Arène s'ouvre ----------
  { id: 'c3_arena', kind: 'dialog', when: s => s.unlocked.arena,
    title: 'L’Arène s’ouvre !',
    text: 'Tu maîtrises la boucle du ManaLab : bravo ! Tu peux maintenant entrer dans l’Arène 🏟️. Ce sont des duels d’entraînement amicaux : personne n’est blessé, les créatures sont juste fatiguées après. Elles y affrontent des spécimens sauvages pour te préparer aux gardiens de zone, puis au Gardien Alpha.',
    button: 'Découvrir l’Arène' },

  { id: 'c3_arena_how', kind: 'spot', ok: true, when: s => s.unlocked.arena,
    go: 'Sur la carte, touche l’Arène.',
    aim: () => ({ tab: 'arena', sel: '.arena-panel',
      text: 'Choisis tes créatures, compare chance de toucher (%) × dégâts, et résous le plan de bataille pour gagner en puissance. Victoire = Éclats, Mana et préparation du boss.' }),
    onDone: s => { s.seenTips.arena = true; } },

  // Le triangle des types : une mini-leçon dans l'Arène (passée d'office après 3 combats ou si l'élève l'a déjà ouverte)
  { id: 'c3_arena_types', kind: 'spot', when: s => s.unlocked.arena,
    skipIf: s => s.seenTips.arenaTypes || (s.arena && s.arena.fights >= 3),
    go: 'Dans l’Arène, apprends à choisir tes créatures selon leur type.',
    aim: () => ({ tab: 'arena', sel: '.arena-types-btn',
      text: 'Touche « 🧠 Types » : Flore, Marin et Faune se battent en triangle. Bien choisir, c’est +25 % de dégâts !' }),
    done: s => !!s.seenTips.arenaTypes },

  // Visite guidée de l'Arène : on touche chaque lieu (Terrain, Équipe, Plan), puis Combattre. Les anciens joueurs (déjà un combat) la passent.
  { id: 'c3_ar_terrain', kind: 'spot', bubble: true, when: AR_PREP, skipIf: s => s.arena && s.arena.fights >= 1,
    go: 'Dans l’Arène, touche Terrain.',
    aim: AR_VISIT('.ah-spot.terrain', 'terrain', 'Touche 🗺️ Terrain : tu y choisis le lieu et la difficulté du combat.',
      { sel: '.arena-diffs', ok: true, text: 'Plus c’est dur, plus il y a d’ennemis et d’✦ à gagner. Les paliers s’ouvrent en gagnant. Reste en Facile pour débuter !' }) },

  { id: 'c3_ar_foes', kind: 'spot', bubble: true, when: AR_PREP, skipIf: s => s.arena && s.arena.fights >= 1,
    go: 'Dans l’Arène, touche Terrain.',
    aim: AR_VISIT('.ah-spot.terrain', 'terrain', 'Touche 🗺️ Terrain pour voir tes adversaires.',
      { sel: '.arena-foes', ok: true, text: 'Tes adversaires : type, niveau, ⚔️ puissance, ⚡ vitesse. Plus ces chiffres sont grands, plus ils sont forts.' }),
    onDone: AR_HOME },

  { id: 'c3_ar_team', kind: 'spot', bubble: true, when: AR_PREP, skipIf: s => s.arena && s.arena.fights >= 1,
    go: 'Dans l’Arène, touche Équipe.',
    aim: AR_VISIT('.ah-spot.team', 'team', 'Touche 🛡️ Équipe : ce sont les créatures qui vont se battre.',
      { sel: '.arena-slots', ok: true, text: 'Ton équipe est déjà prête : tes plus fortes. Le n°1 attaque en premier, ◀ ▶ change l’ordre. ⭐ Conseillée la refait pour toi.' }),
    onDone: AR_HOME },

  { id: 'c3_ar_plan', kind: 'spot', when: AR_PREP, skipIf: s => s.arena && s.arena.fights >= 1,
    go: 'Dans l’Arène, touche Plan.',
    aim: AR_VISIT('.ah-spot.plan', 'plan', 'Touche 🧮 Plan : un petit calcul qui rend tes créatures plus fortes.',
      { sel: '.ac-go', wait: true, text: 'Réussis ce calcul : bonus de dégâts pendant tout le combat. Touche « Calculer » !' }),
    done: () => !!(UI._ar && UI._ar.plan), onDone: AR_HOME },

  { id: 'c3_ar_go', kind: 'spot', bubble: true, when: AR_PREP, skipIf: s => s.arena && s.arena.fights >= 1,
    go: 'Retourne à l’accueil de l’Arène.',
    aim: AR_VISIT('.ah-go', 'hub', 'Tout est prêt ! Touche ⚔️ Combattre : entrer coûte des ✦, la victoire en rapporte plus.', {}) },

  // Le 1er combat : quelques bulles au bon moment (fight: true = Tiki reste affiché pendant le combat, une fois l'animation finie)
  { id: 'c3_ar_f1', kind: 'spot', fight: true, when: AR_FIGHT('fight'),
    aim: () => ({ tab: 'arena', sel: '.arena-scene', ok: true, text: 'Combat au tour par tour : ta créature (en bas) contre l’ennemi (en haut). Chacun a des PV ; à 0, c’est K.O. !' }) },
  { id: 'c3_ar_f2', kind: 'spot', fight: true, when: AR_FIGHT('fight'),
    aim: () => ({ tab: 'arena', sel: '.arena-atks', ok: true, text: 'Chaque attaque affiche sa chance de toucher (%) et ses dégâts. « 80 % · 20 dégâts » = 16 en moyenne par coup : c’est le 🔍 Calcul. Choisis !' }) },
  { id: 'c3_ar_f3', kind: 'spot', fight: true, when: () => AR_FIGHT('fight')() && UI._ar.fight && UI._ar.fight.turns >= 1,
    aim: () => ({ tab: 'arena', sel: '.arena-log', ok: true, text: 'Raté ? C’est le hasard : une attaque à 70 % rate 3 fois sur 10. Sur beaucoup de coups, on se rapproche de la probabilité.' }) },
  { id: 'c3_ar_f4', kind: 'spot', fight: true, when: () => AR_FIGHT('fight')() && UI._ar.fight && UI._ar.fight.turns >= 1 && !!document.querySelector('.arena-special, .arena-special-gauge'),
    aim: () => ({ tab: 'arena', sel: '.arena-special, .arena-special-gauge', ok: true, text: 'La jauge ✨ se charge quand tu frappes ou encaisses. Pleine : une question de maths, bonne réponse = pleine puissance.' }) },
  { id: 'c3_ar_f5', kind: 'spot', fight: true, when: () => AR_FIGHT('fight')() && UI._ar.fight && UI._ar.fight.turns >= 1 && !!document.querySelector('.arena-benchrow'),
    aim: () => ({ tab: 'arena', sel: '.arena-benchrow', ok: true, text: 'Ton banc : changer de créature prend ton tour. Pratique face à un désavantage de type !' }) },
  { id: 'c3_ar_end', kind: 'spot', fight: true, when: AR_FIGHT('result'),
    aim: () => ({ tab: 'arena', sel: '.arena-stats', ok: true, text: 'Le Bilan de maths compare tes touches à la probabilité attendue. Entraîne aussi tes créatures 🏋️ pour qu’elles montent de niveau !' }),
    onDone: s => { s.seenTips.fightStats = true; } },

  // ---------- Quand la fatigue se fait sentir : la Cuisine de Tiki ----------
  { id: 'c3_kitchen', kind: 'spot',
    when: s => (s.unlocked.market || s.teacherMode) && s.arena && s.arena.fights >= 1 && GameEngine.kitchenHungry().length > 0,
    go: 'Tes créatures sont fatiguées : va au Village, la Cuisine de Tiki t’y attend.',
    aim: () => ({ tab: 'market', sel: '.vil-house[data-house="kitchen"]',
      text: 'Touche la Cuisine : la maison qui fume.' }),
    done: () => UI._vil === 'kitchen' },

  { id: 'c3_kitchen_how', kind: 'dialog', when: s => s.guide.done.c3_kitchen, skipIf: () => UI._vil !== 'kitchen',
    title: 'La Cuisine de Tiki',
    text: 'Une créature fatiguée frappe moins fort. Ici, tu la nourris avec une recette… à mettre à l’échelle ! On va voir comment faire, en 4 étapes.',
    button: 'Montre-moi !' },
  { id: 'c3_kitchen_recipe', kind: 'spot', ok: true, when: s => s.guide.done.c3_kitchen_how, skipIf: () => UI._vil !== 'kitchen',
    go: 'Retourne dans la Cuisine de Tiki.',
    aim: () => ({ tab: 'market', sel: '.kt-recipe', text: '1. La recette : elle est donnée pour un petit groupe de créatures. Retiens les quantités.' }) },
  { id: 'c3_kitchen_group', kind: 'spot', ok: true, when: s => s.guide.done.c3_kitchen_recipe, skipIf: () => UI._vil !== 'kitchen',
    go: 'Retourne dans la Cuisine de Tiki.',
    aim: () => ({ tab: 'market', sel: '.kt-groups', text: '2. Choisis combien de créatures tu nourris. Plus ou moins que la recette : il faudra multiplier ou diviser.' }) },
  { id: 'c3_kitchen_ing', kind: 'spot', ok: true, when: s => s.guide.done.c3_kitchen_group, skipIf: () => UI._vil !== 'kitchen',
    go: 'Retourne dans la Cuisine de Tiki.',
    aim: () => ({ tab: 'market', sel: '.kitchen-panel .kt-row', text: '3. Calcule : même coefficient pour chaque ingrédient (nouveau groupe ÷ groupe de la recette). Règle avec + et −.' }) },
  { id: 'c3_kitchen_cook', kind: 'spot', ok: true, when: s => s.guide.done.c3_kitchen_ing, skipIf: () => UI._vil !== 'kitchen',
    go: 'Retourne dans la Cuisine de Tiki.',
    aim: () => ({ tab: 'market', sel: '[data-do="kt-cook"]', text: '4. Cuisine ! Un seul essai. Bloqué ? Mon aide 💡 donne un tableau. Plus c’est juste, plus l’énergie remonte.' }),
    onDone: s => { s.seenTips.kitchen = true; } },

  // ---------- Chapitre 4 : le boss du Lagon ----------
  { id: 'c4_guardian', kind: 'dialog', when: s => s.unlocked.guardian && (!s.unlocked.arena || (s.arena && s.arena.fights >= 1)),   // l'Arène d'abord : on attend un 1er combat pour ne pas couper son tutoriel
    title: 'Une ombre dans le lagon',
    text: () => `Tu as découvert ${CONFIG.LAGOON_BOSS.species} espèces du Lagon. Tohorā, le Léviathan, veille sur l’eau. Pour l’apaiser, il faut maîtriser le calcul, les pourcentages et les probabilités. Tes jauges te montrent où tu en es. Chaque gardien protège un germe tombé du ciel et te le confie une fois apaisé : trois germes ouvrent la Caldeira, où le Gardien Alpha protège la Pierre.`,
    button: 'Voir le Lagon' },

  { id: 'c4_volcano', kind: 'spot', ok: true, when: s => s.unlocked.guardian && (!s.unlocked.arena || (s.arena && s.arena.fights >= 1)),
    go: 'Sur la carte, touche le Lagon.',
    aim: () => UI._zv.lagoon === 'boss'
      ? { tab: 'biome', sel: '.boss-card', text: 'Voici le Léviathan. Le défi se mérite : la liste te dit ce qu’il te manque. Chaque boss vaincu donne un germe !' }
      : { tab: 'biome', sel: '.vil-house[data-house="tohora"]', text: 'Voici la fosse de Tohorā, le Léviathan du Lagon. Touche-la : le défi se mérite, la liste te dit ce qu’il te manque. Chaque boss vaincu donne un germe !' } },

  // Boss du Lagon prêt : le dialogue (c4_prep) puis 3 astuces (elles n'apparaissent qu'APRÈS lui ; ids c4_tip_* : neufs, donc rejouées par ceux qui les avaient vues trop tôt), pour le battre (entraînement, techniques, spéciale), une seule visite de la page Équipe de l'Arène
  { id: 'c4_prep', kind: 'dialog', when: s => s.unlocked.arena && !s.bosses.lagoon && GameEngine.canChallengeBoss('lagoon'), skipIf: s => s.bosses.lagoon,
    title: 'Tohorā t’attend !',
    text: 'Tes conditions sont remplies. Avant de le défier, renforce tes créatures : je te montre 3 astuces pour le battre.',
    button: 'Je t’écoute' },

  { id: 'c4_tip_train', kind: 'spot', bubble: true, when: s => !!s.guide.done.c4_prep && AR_PREP(s), skipIf: s => s.bosses.lagoon,
    go: 'Va dans l’Arène : 3 astuces contre le boss.',
    aim: AR_VISIT('.ah-spot.team', 'team', 'Touche 🛡️ Équipe : l’entraînement s’y trouve.',
      { sel: '[data-do="train"]', ok: true, text: '🏋️ Entraîner : une question de maths = de l’XP pour une créature (10 fois par jour). Plus de niveaux, plus de force !' }) },

  { id: 'c4_tip_tech', kind: 'spot', bubble: true, when: s => !!s.guide.done.c4_prep && AR_PREP(s), skipIf: s => s.bosses.lagoon,
    go: 'Va dans l’Arène : 3 astuces contre le boss.',
    aim: AR_VISIT('.ah-spot.team', 'team', 'Touche 🛡️ Équipe pour la suite.',
      { sel: '.arena-slots', ok: true, text: '✨ Techniques : elles remplacent ton attaque, avec un % de réussite et un statut (brûlure, poison, saignement…). Chaque niveau en débloque.' }) },

  { id: 'c4_tip_special', kind: 'spot', bubble: true, when: s => !!s.guide.done.c4_prep && AR_PREP(s), skipIf: s => s.bosses.lagoon,
    go: 'Va dans l’Arène : 3 astuces contre le boss.',
    aim: AR_VISIT('.ah-spot.team', 'team', 'Touche 🛡️ Équipe pour la suite.',
      { sel: '.arena-slots', ok: true, text: '🌟 Spéciale : dès le niveau 5, une fois par combat. La jauge se charge en combat, puis une question de maths : juste = effet complet.' }),
    onDone: AR_HOME },

  // Après une défaite contre Tohorā : comment faire mieux (une seule fois, de retour sur l'accueil de l'Arène)
  { id: 'c4_lost', kind: 'dialog', when: s => !s.bosses.lagoon && !!s.arena && s.arena.bossLosses && s.arena.bossLosses.lagoon >= 1 && (!UI._ar || UI._ar.view === 'prep'), skipIf: s => s.bosses.lagoon,
    title: 'Pas de panique, Tohorā est costaud',
    text: 'Pour le battre : 📐 fais le Plan de bataille avant (+10 % de dégâts), réponds au ⚡ point faible (ton coup suivant est critique), et face à sa grosse attaque compare : Parer = moitié des dégâts, Esquiver = 0 mais avec une chance annoncée. Entraîne aussi tes créatures : chaque niveau compte !',
    button: 'Compris' },

  // ---------- Chapitres 5 à 7 : Forêt, Plaine, Volcan ----------
  { id: 'c5_meteor', kind: 'dialog', chapter: 'Chapitre 2 · La Forêt des Murmures', when: s => s.bosses && s.bosses.lagoon,
    title: 'Une nouvelle destination !',
    text: 'Le Léviathan t’a confié un germe de corail. La Forêt des Murmures t’attend : ses œufs coûtent plus cher, mais rapportent plus. Pour l’atteindre, il faut tracer la route sur la carte !',
    button: 'Voir la carte' },

  { id: 'c5_route', kind: 'spot', when: s => s.bosses && s.bosses.lagoon, skipIf: s => s.travel.done.forest,
    go: 'Retourne sur la carte.',
    aim: () => ({ tab: 'map', sel: '[data-action="travel-open"]',
      text: 'Touche « Tracer la route » : avec l’échelle de la carte, calcule la distance réelle jusqu’à la Forêt.' }),
    done: s => s.travel.done.forest },

  { id: 'c5_volcano', kind: 'spot', ok: true, when: s => s.bosses && s.bosses.lagoon && s.travel.done.forest,
    go: 'Retourne sur la carte.',
    aim: () => ({ tab: 'map', sel: '.map-spot[data-place="forest"]',
      text: 'Route tracée ! Touche la Forêt pour explorer et choisir l’origine de tes œufs.' }) },

  { id: 'c6_plain', kind: 'dialog', chapter: 'Chapitre 3 · La Plaine des Vents', when: s => s.bosses && s.bosses.forest,
    title: 'La Plaine des Vents',
    text: 'L’Ancien Banian t’a donné sa graine. Trace la route vers la Plaine : moyennes, médianes, échelles et vitesses. Les scientifiques de Fenua y comptent les oiseaux !',
    button: 'Allons-y' },

  { id: 'c6_route', kind: 'spot', soft: true, when: s => s.bosses && s.bosses.forest, skipIf: s => s.travel.done.plain,
    go: 'Retourne sur la carte.',
    aim: () => ({ tab: 'map', sel: '[data-action="travel-open"]', text: `Touche « Tracer la route » : cette fois, 1 carreau = ${CONFIG.TRAVEL.KM.plain} km.` }),
    done: s => s.travel.done.plain },

  { id: 'c7_volcano', kind: 'dialog', chapter: 'Chapitre 4 · La Caldeira', when: s => s.bosses && s.bosses.plain,
    title: 'Les trois germes',
    text: 'Le Grand Migrateur t’a confié la dernière graine. Avec les trois germes réunis, trace la route de la Caldeira, l’ancien volcan effondré sur lui-même : au cœur du lac, la Pierre qui chante et le Gardien Alpha t’attendent.',
    button: 'Tracer la route' },

  { id: 'c7_route', kind: 'spot', soft: true, when: s => s.bosses && s.bosses.plain, skipIf: s => s.travel.done.volcano,
    go: 'Retourne sur la carte.',
    aim: () => ({ tab: 'map', sel: '[data-action="travel-open"]', text: `Dernière traversée : la plus longue, 1 carreau = ${CONFIG.TRAVEL.KM.volcano} km.` }),
    done: s => s.travel.done.volcano }
];
