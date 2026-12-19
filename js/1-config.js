/* ==========================================================================
   [1. CONFIG & BALANCE]
   Constantes globales, mode pédagogique, probabilités et équilibrage
   ========================================================================== */
const CONFIG = {
  SAVE_KEY: 'manalab_lagon_v1',
  SAVE_VERSION: 2,
  BUILD: 298, // doit égaler le numéro de CACHE_NAME dans sw.js (affiché dans les Réglages)
  EGG_CRACK_PCT: 70, // % d’incubation à partir duquel l’œuf montre ses premières fissures
  MODE: 'PEDAGO', // 'PEDAGO' | 'COMMERCIAL' (futur pont SDK Pub / Gemmes)
  TICK_MS: 1000,
  AUTOSAVE_MS: 15000,

  // Probabilités de base d'une incubation (somme = 100)
  BASE_ODDS: { common: 65, rare: 25, epic: 9, legendary: 1 },

  // Impact de chaque dose de Mana sur le déplacement des probabilités
  MANA_SHIFTS: {
    raw:       { pullCommon: 9,  addRare: 6.8, addEpic: 1.9, addLegendary: 0.3 },
    pure:      { pullCommon: 18, addRare: 9.0, addEpic: 7.2, addLegendary: 1.8 },
    prismatic: { pullCommon: 30, addRare: 6.0, addEpic: 15.5, addLegendary: 8.5 }
  },
  MAX_MANA_PER_EGG: 5,

  // Chance Chromatique & Jauge de Chance Garantie (Pity)
  CHROMATIC_CHANCE: 0.01,        // 1% de base
  STREAK_CHROMATIC_BONUS: 0.01,  // +1% par niveau de Série/Combo (avant : +5 %, trop de Chromatiques dès le début)
  MAX_CHROMATIC_CHANCE: 0.25,    // Plafond à 25 % (avant : 75 %)
  PRODUCTION_MULT: 0.25,         // échelle globale de la production des créatures (équilibrage)
  PRODUCTION_EXP: 0.5,           // production = √prod × PRODUCTION_MULT : courbe compressée (un légendaire ne produit plus 16× un commun mais ≈ 4×)
  CHROMATIC_PROD_MULT: 3,        // Une créature Chromatique produit x3
  CHROMATIC_AURA_BONUS: 0.10,    // +10% à l'enclos par Chromatique présent
  PITY_STEP: 10,                 // +10% à chaque éclosion Commune
  PITY_THRESHOLD: 100,           // À 100%, garantit Épique (75%) ou Légendaire (25%)

  // Timers rapides pour tester le gameplay en quelques minutes
  INCUBATION_BASE_SEC: 15,
  INCUBATION_PER_MANA_SEC: 2,  // Max ~12 secondes pour 5 doses
  // Secondes ajoutées selon les chances de l'œuf : somme (chance de la rareté % × secondes) ÷ 100 (un œuf plus prometteur est plus long)
  INCUBATION_RARITY_SEC: { rare: 20, epic: 90, legendary: 240 },
  // Accélération : part du temps RESTANT retirée selon la difficulté de la question réussie (Difficile = œuf terminé)
  ACCEL_PART: { easy: 1 / 3, medium: 1 / 2, hard: 1 },
  INSTABILITY_INTERVAL_SEC: 900, // Un enclos devient instable toutes les ~15 min (rare, pour ne pas surcharger ; 150 s avant le build 206)
  INSTABILITY_PENALTY: 0.5,      // -50% de production tant que non stabilisé

  // Chronomètres des défis
  FLASH_QUIZ_SEC: 12,            // chrono des flash-quiz : questions « automatismes » uniquement (js/2-exercises-auto.js)
  RECENT_MEMORY: 12,             // jamais la même question parmi les N dernières posées (sauvegardées dans state.recentQ)
  METHODS: {                     // Carnet de méthodes (schémas en barres, probabilités en schémas, proportionnalité en tableaux, statistiques en barres, atelier, rappels espacés)
    SNOOZE_AFTER_PASSES: 2,      // après N « Passer » d'affilée, Tiki n'insiste plus pendant SNOOZE_HOURS
    SNOOZE_HOURS: 24,
    // Avantages durables de l'étoile d'or (maîtrise en jeu) de chaque méthode
    PERKS: { pct: { recycleBonus: 10 }, proba: { eggDiscount: 5 }, propor: { kitchenDiscount: 10 }, stats: { planBoost: 25 }, interet: { depositBonus: 10 } },
    EXTRA: { proba: { key: 'exp', label: 'Expérience' } }, // étoile en plus (4e) de la méthode : l'Expérience du Carnet d'éclosions (loi des grands nombres)
    WORKSHOP_PASS: 3,            // bonnes réponses sur 4 pour valider l'atelier (★ argent)
    GOLD_WINDOW: 8, GOLD_CORRECT: 6, // ★ or : 6 bonnes réponses sur les 8 dernières questions de la méthode, en jeu
    REVIEW_CHANCE: 0.15,         // flash-quiz : chance d'un rappel de méthode (si la méthode n'est pas encore à l'or)
    REVIEW_GAP: 6,               // au moins N flash-quiz entre deux rappels
    MILESTONES: [                // récompenses selon le total d'étoiles du Carnet (une seule fois chacune)
      { stars: 1, label: 'Apprenti des schémas', shards: 200, mana: { pure: 1 } },
      { stars: 2, label: 'Calculateur de Fenua', shards: 500, mana: { pure: 2 } },
      { stars: 3, label: 'Maître des schémas', shards: 1500, mana: { prismatic: 2 } },
      { stars: 4, label: 'Esprit clair', shards: 800, mana: { pure: 3 } },
      { stars: 6, label: 'Maître des méthodes', shards: 3000, mana: { prismatic: 3 } },
      { stars: 9, label: 'Génie de Fenua', shards: 6000, mana: { prismatic: 5 } },
      { stars: 13, label: 'Banquier de Fenua', shards: 7000, mana: { prismatic: 6 } },
      { stars: 16, label: 'Légende du Carnet', shards: 10000, mana: { prismatic: 8 } }
    ]
  },
  FLASH_REVIEW_CHANCE: 0.5,      // flash-quiz : part de questions déjà vues (répétition espacée) ; le reste = questions neuves
  REVIEW_GAP_SEC: 600,           // une question déjà revue (répétition espacée) ne revient pas avant ce délai : évite la même question à chaque récolte
  // Surcharge d'œuf : 5 s pour LIRE la question (chrono arrêté, réponses bloquées), puis 30 s (moyen) ou 45 s (difficile) pour répondre
  OVERCHARGE_QUIZ_SEC: { medium: 30, hard: 45 }, OVERCHARGE_READ_SEC: 5,
  BOSS_QUIZ_SEC: { lagoon: 15, forest: 20, plain: 25, final: 20 }, // chrono par manche de boss

  // Coûts de progression du laboratoire
  ENCLOSURE_SLOTS: 3,
  ENCLOSURE_COSTS: [0, 300, 2000, 12000],
  INCUBATOR_COSTS: [0, 700, 5000],
  LAB_BOOST_COSTS: [600, 3000, 10000, 30000],

  // Maîtrise requise EN PLUS des Éclats (D). Clés : wins = bonnes réponses au total,
  // cat = bonnes réponses par catégorie (calcul | pourcentage | proba),
  // accuracy = % de réussite sur les dernières réponses (fenêtre LAGOON_BOSS.window)
  ENCLOSURE_REQ: [null, { wins: 8 }, { wins: 30, cat: { pourcentage: 8 } }, { wins: 70, cat: { proba: 10, pourcentage: 10 }, accuracy: 70 }],
  INCUBATOR_REQ: [null, { wins: 18, cat: { pourcentage: 3 } }, { wins: 50, cat: { proba: 6 }, accuracy: 70 }],
  LAB_BOOST_REQ: [{ wins: 10 }, { wins: 35 }, { wins: 70 }, { wins: 120 }],
  ACCURACY_MIN_ANSWERS: 10,      // réponses minimum pour évaluer un % de réussite

  // Éclats : coût d'un œuf et récompense des exercices
  EGG_SHARD_COST: 40,
  SHARD_REWARD: { easy: 3, medium: 8, hard: 15 },
  // Coup de pouce de départ : les premières bonnes réponses rapportent plus d'Éclats (x2),
  // et le 1er éclos laisse un petit stock dans le réservoir (le Lagon rend service tout de suite)
  EARLY_SHARD_BONUS: { wins: 12, mult: 2 },
  FIRST_HATCH_RESERVOIR: 30,
  RESERVOIR_WORTH_MIN: 20,       // à partir de là, le Lagon signale « ça vaut le coup de récolter »
  // Boss du Lagon (biome 1) : espèces du Lagon découvertes ET maîtrise sur les dernières réponses
  LAGOON_BOSS: { species: 7, window: 20, minAccuracy: 0.7, minHard: 3, minWins: 50 },

  // Biomes suivants : coût d'un œuf (puits d'Éclats), maîtrise requise pour le boss
  // (compteurs « depuis l'ouverture du biome »), chance d'un exercice centré sur la compétence du biome
  BIOME_EGG_COST: { lagoon: 40, forest: 400, plain: 1500 },
  BOSS_REQ: {
    forest: { species: 4, wins: 50, cat: { proba: 22 }, accuracy: 70 },
    plain:  { species: 4, wins: 50, cat: { stats: 14, propor: 10 }, accuracy: 70 }
  },
  // Traversée (échelle de la carte) : 1 carreau de la grille = CELL unités du repère 360 x 520 ; KM = km par carreau pour atteindre chaque nouveau lieu.
  // Trajet : durée entre MIN_TRIP et MAX_TRIP minutes (multiples de 5) ; la nuit tombe à NIGHT_MIN (18 h) ; TRANSPORT : vitesses possibles (km/h)
  TRAVEL: { CELL: 20, KM: { forest: 3, plain: 5, volcano: 8 }, ORDER: ['forest', 'plain', 'volcano'], LABEL: { forest: { to: 'à la Forêt', the: 'la Forêt', terrain: '🌿 Forêt dense : des sentiers de terre, pas de route. On avance à pied ou en engin tout-terrain.' },
      plain: { to: 'à la Plaine', the: 'la Plaine', terrain: '🌾 Plaine ouverte : des pistes de terre battue, parfaites pour un cheval ou un véhicule tout-terrain.' },
      volcano: { to: 'à la Caldeira', the: 'la Caldeira', terrain: '🌋 Pentes de cendres et de roche autour du lac : seuls les engins tout-terrain passent.' } }, NIGHT_MIN: 18 * 60, MIN_TRIP: 20, MAX_TRIP: 360,
    // Moyens de transport selon le terrain à traverser (how = « Tu fais … <how> ») ; les vitesses font tomber juste la durée (km/h, minutes entières)
    TRANSPORT: {
      forest: [{ how: 'à pied', icon: '🥾', speeds: [6, 9] }, { how: 'en quad', icon: '🛵', speeds: [12, 18] }, { how: 'à moto', icon: '🏍️', speeds: [36] }],
      plain: [{ how: 'à cheval', icon: '🐎', speeds: [20, 30] }, { how: 'en quad', icon: '🛵', speeds: [38, 57] }, { how: 'en 4x4', icon: '🚙', speeds: [76] }],
      volcano: [{ how: 'en quad', icon: '🛵', speeds: [24, 34] }, { how: 'à moto', icon: '🏍️', speeds: [48] }, { how: 'en 4x4', icon: '🚙', speeds: [51, 68] }]
    } },
  BIOME_FOCUS_CHANCE: 0.6,
  // Récompenses : 1re victoire de chaque boss (germe) puis combat rejoué
  // Rituel du Gardien (à la Pierre, après sa défaite) : 3 spécimens ÉPIQUES, un par type, + des Éclats, donnent la pieuvre jouable
  RITUAL: { RARITY: 'epic', COST: 500, RESULT: 'fee_ora' },
  BOSS_REWARD: {
    lagoon: { shards: 2000, prismatic: 3 }, forest: { shards: 8000, prismatic: 3 },
    plain: { shards: 25000, prismatic: 4 }, final: { shards: 50000, prismatic: 5 },
    repeat: { shards: 500, prismatic: 1 }
  },
  // Arène des Spécimens : combats au tour par tour. Puissance = BASE + prod^EXP, PV = puissance × HP_MULT.
  // Chaque attaque a une chance de toucher (hit) et un multiplicateur de dégâts (mult) : à espérance proche,
  // c'est la situation (PV restants de l'ennemi) qui dicte le bon choix.
  ARENA: {
    TEAM_SIZE: 3,
    POWER_BASE: 10, POWER_EXP: 0.8, HP_MULT: 4,
    CHROMA_MULT: 1.2,              // un Chromatique frappe 20 % plus fort
    TYPE_ADV: 0.25,                // avantage de type : +25 % / −25 % de dégâts
    PLAN_BONUS: { easy: 0.05, medium: 0.10, hard: 0.20 }, // « Plan de bataille » : bonus de dégâts si le calcul sur les ennemis est juste
    MISLEAD_GAP: 0.15,             // « moyenne trompeuse » si moyenne et médiane diffèrent de plus de 15 % (≥ 3 valeurs)
    SYNERGY_FACTOR: 0.5,           // la synergie d'enclos donne la moitié de son bonus en dégâts
    ATTACKS: { sure: { hit: 0.9, mult: 1 }, std: { hit: 0.7, mult: 2 }, risky: { hit: 0.3, mult: 5 } },
    CRIT: { lagoon: 0, forest: 0.2, plain: 0.25 }, CRIT_MULT: 2, // coup critique : 2e probabilité, dès la Forêt
    BOOST_ACC: 0.2, BOOST_PER_FIGHT: 2, // Concentration (flash-quiz facultatif) : +20 points de précision
    ENEMY_SCALE: { easy: 0.7, medium: 1, hard: 1.25 },
    ENEMY_STARS: { easy: { 1: 85, 2: 15 }, medium: { 1: 65, 2: 32, 3: 3 }, hard: { 1: 25, 2: 55, 3: 20 } }, // étoiles des ennemis (même effet que les tiennes : puissance ×1,2 / ×1,45)
    // Vitesse (qui joue en premier) et Défense (dégâts reçus × 100 / (100 + défense)) : calculées, jamais sauvegardées
    SPEED: { RARITY: { common: 10, rare: 12, epic: 14, legendary: 16 }, TYPE: { Faune: 4, Marin: 2, Flore: 0 }, STAR: 1 },
    DEFENSE: { RARITY: { common: 5, rare: 10, epic: 15, legendary: 20 }, TYPE: { Flore: 20, Marin: 12, Faune: 6 }, STAR: 3 },
    // Techniques (statuts) : probabilité de réussite `hit`, durée en tours. Brûlure : % des PV max par tour ; poison : % qui grimpe
    // de `step` à chaque tour ; givre : vitesse × speed ; bouclier : + def de défense ; rage : + dmg de dégâts ; soin : 100 %, % des PV max, 1 fois par créature.
    TECH: {
      burn: { hit: 0.6, pct: 0.15, turns: 3 },
      poison: { hit: 0.6, pct: 0.07, step: 0.07, turns: 3 },
      frost: { hit: 0.6, speed: 0.6, turns: 3 },
      stun: { hit: 0.5, turns: 1, immune: 3 }, // immune: 3 = 2 tours d'immunité pleins après le tour perdu (le tour en cours compte)
      shield: { hit: 0.75, def: 80, turns: 3 },
      rage: { hit: 0.75, dmg: 0.5, turns: 4 },
      heal: { hit: 1, pct: 0.25, perFight: 1 },
      // Techniques signature (niveau 10) : saignement (coup immédiat + dégâts par tour), épines (renvoie une part des coups reçus), marée (soigne + givre)
      bleed: { hit: 0.65, mult: 1, pct: 0.07, turns: 3 },
      thorns: { hit: 0.8, reflect: 0.3, turns: 3 },
      tide: { hit: 0.7, pct: 0.2 }
    },
    ENEMY_TECH: { easy: 0.15, medium: 0.3, hard: 0.45 }, // chance qu'un ennemi utilise une technique (de son niveau) au lieu d'attaquer
    TECH_SIGNATURE: { Faune: 'bleed', Flore: 'thorns', Marin: 'tide' },
    TECH_LEVEL: { base: [1, 3], extra: 7, signature: 10 }, // niveau de déblocage : 1re et 2e technique du type, étourdissement/soin, signature
    TECH_BY_TYPE: { Faune: ['burn', 'rage'], Flore: ['poison', 'shield'], Marin: ['frost', 'shield'] },
    // Attaque spéciale (1 fois par créature et par combat) : la jauge se remplit (+1 par action ou coup reçu, CHARGE pour être pleine),
    // puis une question de maths décide : juste = effet complet, fausse = effet × FAIL[type] (jamais zéro ; Faune ×0,4 car c'est la plus forte). Faune : gros coup qui ignore la défense ;
    // Marin : coup + givre ; Flore : soigne l'équipe + poison. Dégâts = puissance × DMG (touche toujours).
    SPECIAL: { LEVEL: 5, CHARGE: 3, FAIL: { Faune: 0.4, Marin: 0.6, Flore: 0.6 }, DMG: { Faune: 3.5, Marin: 3 }, HEAL_PCT: 0.35,
      // Version par rareté (chaque palier ajoute un effet) : dmg = multiplicateur de dégâts, heal = soin d'équipe (Flore), selfHeal = soin du lanceur,
      // burn/frost/poison/stun/shield = statuts (seulement si la réponse est juste), purge = efface les statuts de l'équipe.
      BY_RARITY: {
        Faune: { common: { dmg: 3.5 }, rare: { dmg: 3.5, burn: 1 }, epic: { dmg: 4, burn: 1 }, legendary: { dmg: 4.5, burn: 1, stun: 1 } },
        Marin: { common: { dmg: 3, frost: 1 }, rare: { dmg: 3, frost: 1, selfHeal: 0.1 }, epic: { dmg: 3.3, frost: 1, selfHeal: 0.15 }, legendary: { dmg: 3.6, frost: 1, selfHeal: 0.2, stun: 1 } },
        Flore: { common: { heal: 0.35, poison: 1 }, rare: { heal: 0.35, poison: 1, shield: 1 }, epic: { heal: 0.4, poison: 1, shield: 1 }, legendary: { heal: 0.45, poison: 1, shield: 1, purge: 1 } }
      } },
    ENEMY_LEVEL: { easy: [1, 2], medium: [2, 4], hard: [3, 6] }, // niveau des ennemis (mêmes bonus que les tiens)
    // Spéciale ennemie (niveau ≥ SPECIAL.LEVEL, jauge pleine, 1 fois) : annoncée, tu choisis Parer (dégâts × PARRY, sûr) ou Esquiver (une chance de tout éviter).
    // Dégâts = puissance × DMG[type] × DMG_MULT (0,8 : l'ennemi n'a pas de question de maths). Marin gèle, Flore empoisonne (si tu encaisses plein tarif) et se soigne.
    ENEMY_SPECIAL: { DMG_MULT: 0.8, DMG: { Faune: 3.5, Marin: 3, Flore: 2.5 }, /* remplacé par SPECIAL.BY_RARITY[type][rareté].dmg */ PARRY: 0.5, DODGE: [0.4, 0.5, 0.6], SELF_HEAL: 0.2 },
    ENEMY_COUNT: { easy: 2, medium: 2, hard: 3 },
    ENEMY_RARITY: { easy: { common: 80, rare: 20 }, medium: { common: 35, rare: 55, epic: 10 }, hard: { rare: 35, epic: 55, legendary: 10 } },
    ENEMY_AI: { easy: { sure: 50, std: 35, risky: 15 }, medium: { sure: 30, std: 40, risky: 30 }, hard: { sure: 20, std: 40, risky: 40 } },
    BIOME_MULT: { lagoon: 1, forest: 5, plain: 15 }, // coûts et gains (même échelle que BIOME_EGG_COST)
    ENTRY_COST: { easy: 20, medium: 40, hard: 80 },
    REWARD_SHARDS: { easy: 20, medium: 40, hard: 80 },   // = ENTRY_COST : une victoire rembourse la mise (gain net nul), le vrai gain est le Mana
    REWARD_MANA: { easy: 'raw', medium: 'pure', hard: 'prismatic' },
    // Préparation du boss : une victoire vaut quelques bonnes réponses, plafonnées par biome
    PREP_WINS: { easy: 1, medium: 2, hard: 3 },
    PREP_CAP: { lagoon: 20, forest: 20, plain: 20 }
  },

  // Combat de boss de biome (build 57) : un seul adversaire énorme, deux repères (point faible, attaque spéciale annoncée).
  // power/hpMult : fixes par boss (une équipe faible ne peut pas gagner) ; WEAK_EVERY : une question « point faible » devient
  // disponible tous les N tours (bonne réponse = prochain coup critique) ; SPECIAL_EVERY : le boss prépare une attaque spéciale.
  BOSSFIGHT: {
    WEAK_EVERY: 3, SPECIAL_EVERY: 3, PLAN_BONUS: 0.1, // bonus de dégâts si le calcul du Plan de bataille est juste
    PHASE_AT: [2 / 3, 1 / 3],      // Gardien Alpha : les PV (en fraction) où il passe au tentacule suivant
    AI: { sure: 20, std: 50, risky: 30 },
    // Techniques et spéciale du joueur contre un boss : il résiste à l'étourdissement et au gel, les dégâts sur la durée sont réduits (DOT_MULT, % de ses PV énormes), la spéciale frappe un peu moins fort (SPECIAL_DMG)
    DOT_MULT: 0.35, SPECIAL_DMG: 0.5,
    // Phase 2 : sous AT de ses PV le boss entre en rage (dégâts +DMG, change de type, plus agressif). Une question de
    // lecture de données (analyse) donne, si elle est juste : un changement de créature gratuit et +ANALYSIS_BONUS de dégâts.
    RAGE: { AT: 0.5, DMG: 0.25, AI: { sure: 10, std: 40, risky: 50 }, ANALYSIS_BONUS: 0.15 },
    SPECIAL: { MULTS: [3, 4, 5], DODGE: [0.3, 0.4, 0.6, 0.7], PARRY: 0.5 }, // dégâts = puissance × mult ; parer = moitié sûre ; esquiver = 0 avec la chance donnée
    BOSSES: {
      lagoon: { type: 'Marin', power: 34, hpMult: 7, special: 'Raz-de-marée' },
      forest: { type: 'Flore', power: 38, hpMult: 6.5, special: 'Pluie de lianes' },
      plain:  { type: 'Faune', power: 42, hpMult: 6.5, special: 'Piqué du migrateur' },
      // Gardien Alpha (pieuvre) : 3 phases = 3 tentacules (un par biome). Le type, la puissance, la cadence des questions et des attaques changent à chaque phase.
      final:  { type: 'Marin', power: 40, hpMult: 10.5, crit: 0.25, special: 'Étreinte des marées', phases: [
        { biome: 'lagoon', icon: '🌊', name: 'Tentacule des marées', type: 'Marin', pm: 1, weakEvery: 3, specialEvery: 3, special: 'Étreinte des marées', regen: 0 },
        { biome: 'forest', icon: '🌿', name: 'Tentacule des lianes', type: 'Flore', pm: 1.12, weakEvery: 2, specialEvery: 3, special: 'Lianes étrangleuses', regen: 0.04 },
        { biome: 'plain', icon: '✨', name: 'Tentacule des étoiles', type: 'Faune', pm: 1.25, weakEvery: 3, specialEvery: 2, special: 'Rafale d’étoiles', regen: 0 }
      ] }
    }
  },

  // Marché de Tiki : prix en Éclats (multiples de 20 : les soldes tombent juste), réservoir par niveaux
  // Banque (Coffre de Tiki) : RATE = % par journée de jeu ; CAPS = plafond du DÉPÔT par palier (simples, puis composés), l'intérêt SIMPLE quotidien est limité à CAPS × RATE % et le solde COMPOSÉ à BAL_MULT × plafond ; CATCHUP_DAYS = jours rattrapés au plus après une absence
  BANK: { RATE: 10, CAPS: [1000, 2500], BAL_MULT: 3, CATCHUP_DAYS: 7, HISTORY: 7, DEPOSITS: [100, 200, 500, 1000],
    UPGRADES: [{ cost: 15000, add: 1500, stage: 1 }, { cost: 60000, add: 4000, stage: 2 }] },   // agrandir le Coffre : coût, plafond de dépôt en plus, palier de Banque requis
  SAVE: { REMIND_DAYS: 7, MIN_EGGS: 8, RESTORE: { shards: 1500, raw: 4, pure: 1 } },   // rappel de sauvegarde : après N jours sans export (ou un nouveau boss), dès 8 œufs éclos
  // Puits d'Éclats (Marché) : la production passive gonfle vite, ces achats donnent un but à la réserve
  ECONOMY: {
    ORDER: { rare: 10000, epic: 40000, legendary: 150000 },   // Commande de spécimen : prix d'une espèce choisie, selon sa rareté
    CONVERT: { raw: 1500, pure: 6000, STEP: 50, MAX_PER_DAY: 4 }   // Éclats → Mana : prix de base, hausse (% du prix de base) à chaque achat du jour, achats max par jour et par sorte
  },
  MARKET: {
    PRICES: { reservoir: [500, 1500, 4000], egg: 160, potion: 60, potion3: 200 },
    LOT_SIZE: 4,                   // potions dans le lot
    RESERVOIR_BONUS: 0.25,         // +25 % de capacité par niveau
    POTION_HEAL: 0.4, POTION_MAX: 9, // soin = 40 % des PV max ; stock maximal
    SALE_PCTS: [10, 20, 25, 30, 40, 50], // remises possibles des soldes du jour
    // Comparateur d'offres du jour (potions) : une offre « −x % », une « n pour le prix de p », un lot ; prix et unités toujours entiers
    // Coffres du jour : même prix pour 3 coffres « p % de gagner G ✦, sinon c ✦ » ; on choisit le meilleur GAIN MOYEN. Montants × échelle de zone (1 / 5 / 15)
    CHESTS: { PRICE: [100, 150, 200], PCT: [10, 20, 25, 40, 50, 60], PRIZE: [400, 500, 600, 800, 1000], CONSOL: [0, 20, 40, 60], BONUS_MANA: 1 },
    OFFERS: { PCTS: [10, 20, 25, 30, 40], PCT_N: [2, 4], FREE: [[3, 2], [4, 3], [5, 4]], LOT_N: [2, 3, 4, 5], LOT_UNIT: [35, 40, 45, 50, 55] }
  },

  // Objets équipables (Marché, onglet Objets) : 1 objet par créature, 3 niveaux. Prix de base × échelle de zone (1 / 5 / 15, comme le reste du Marché).
  // prod = +% d'Éclats/s de la créature ; hp = +% de PV en Arène ; dmg = +% de puissance (dégâts) en Arène. Un objet qui n'est plus porté (créature fusionnée, relâchée…) revient à l'inventaire.
  ITEMS: {
    KINDS: {
      amulet: { stat: 'prod', pct: [5, 10, 15, 20], price: [400, 1200, 3000] },
      shell:  { stat: 'hp',   pct: [10, 20, 30, 40], price: [300, 900, 2400] },
      claw:   { stat: 'dmg',  pct: [5, 10, 15, 20],  price: [300, 900, 2400] }
    },
    ORDER: ['amulet', 'shell', 'claw'],
    UNLOCK_BOSS: ['lagoon', 'forest', 'plain'],   // niveau I / II / III d'objet : débloqués par la victoire sur le 1er / 2e / 3e boss
    MASTER: 0.2                                   // bonus de maître (Gardien Alpha apaisé) : les bonus des objets sont 20 % plus efficaces
  },

  // Forge (Village) : ouverte après le boss de la Forêt. Améliorer : 2 objets identiques de niveau L + matériaux → niveau L+1 (le niveau IV n'existe que par la Forge).
  // Chance = base + BOOST % par matériau en plus (plafonnée à 100). Échec : les matériaux sont perdus, les objets sont gardés. Fabriquer : objet de niveau I en proportionnalité.
  FORGE: {
    UP: { 2: { mat: 'coral', qty: 3, base: 70 }, 3: { mat: 'sap', qty: 4, base: 50 }, 4: { mat: 'plume', qty: 5, base: 30 } },
    BOOST: 10, MAX_EXTRA: 7,
    CRAFT: { BASE: 4, MATS: { coral: 4, sap: 6 }, GROUPS: [2, 4, 6, 8] }   // recette de base pour BASE objets, à mettre à l'échelle
  },

  // Cosmétiques (Marché › Déco) : aucun effet sur la puissance. Achetés une fois, utilisables sur toutes les créatures / tous les enclos.
  // tier = niveau d'objet requis (1 : 1er boss, 2 : 2e boss, 3 : 3e boss) ; prix × marketScale().
  COSMETICS: {
    PETS:  { bow: { tier: 1, price: 200 }, flowers: { tier: 1, price: 200 }, shades: { tier: 2, price: 600 }, crown: { tier: 3, price: 1500 } },
    DECOR: { plants: { tier: 1, price: 200 }, lanterns: { tier: 2, price: 600 }, night: { tier: 2, price: 600 }, fountain: { tier: 3, price: 1500 } }
  },

  // Expéditions (Village › Camp d'expédition) : équipe de 3 envoyée en temps réel ; plus elle est forte (somme des puissances d'Arène), meilleur est le rapport
  // (Bronze / Argent / Or). Jamais d'échec. Fatigue et XP appliqués au retour (XP plafonné par jour). Récompenses de base garanties ; bonus par un petit calcul.
  EXPEDITION: {
    DURS: {
      short: { min: 5,   energy: 30, need: 40, xp: 15, shards: 200,  mana: 'raw',  manaQty: 1, mats: 0, item: [0, 0, 0] },
      mid:   { min: 30,  energy: 45, need: 60, xp: 40, shards: 500,  mana: 'pure', manaQty: 1, mats: 2, item: [0, 0, 0] },
      long:  { min: 120, energy: 60, need: 75, xp: 90, shards: 1200, mana: 'pure', manaQty: 1, mats: 5, item: [0.10, 0.20, 0.30] }
    },
    ORDER: ['short', 'mid', 'long'],
    TIER_MULT: [1, 1.5, 2],                                // multiplie Éclats, Mana et matériaux
    REQ: { lagoon: [0, 60, 110], forest: [0, 100, 170], plain: [0, 140, 220] },   // puissance totale de l'équipe pour Bronze / Argent / Or
    SCALE: { lagoon: 1, forest: 5, plain: 15 },            // même échelle que le reste de l'économie
    TYPE_BONUS: 0.25,                                      // 3 types différents : +25 % d'Éclats
    // `need` (par durée) : énergie minimale de chaque créature au départ ; en dessous, elle ne peut pas partir (Cuisine de Tiki)
    XP_DAY_CAP: 300,                                       // XP maximale gagnée en expéditions par jour (par créature)
    BONUS: { shardsPct: 50, mats: 1 }                      // bonus du petit calcul au retour
  },

  // Énergie des créatures (Arène) : un combat fatigue, le repos et la Cuisine de Tiki la rendent.
  // Une créature fatiguée frappe moins fort (jamais en dessous de POWER_FLOOR) ; aucune pénalité d'absence.
  ENERGY: { FIGHT_COST: 30, REGEN_PER_MIN: { enclosure: 8, reserve: 3 }, POWER_FLOOR: 0.55 },
  // Cuisine de Tiki : recettes en proportionnalité (quantités pour 2 créatures), à mettre à l'échelle
  KITCHEN: {
    // Plusieurs recettes par type : { base: nb de créatures, a, b: quantités pour ce groupe } ; à mettre à l'échelle pour n créatures (× ou ÷)
    RECIPES: {
      Faune: [{ base: 2, a: 6, b: 4 }, { base: 3, a: 6, b: 9 }, { base: 4, a: 8, b: 12 }, { base: 6, a: 12, b: 18 }],
      Flore: [{ base: 2, a: 4, b: 6 }, { base: 3, a: 9, b: 6 }, { base: 4, a: 12, b: 8 }, { base: 6, a: 18, b: 6 }],
      Marin: [{ base: 2, a: 10, b: 4 }, { base: 3, a: 15, b: 6 }, { base: 4, a: 20, b: 8 }, { base: 6, a: 30, b: 12 }]
    },
    GROUPS: [1, 2, 3, 4, 6, 8], INGREDIENT_COST: 5, MIN_RESTORE: 25, MAX_QTY: 40,
    COST_BY_BIOME: { lagoon: 1, forest: 5, plain: 15 }, // multiplie le prix des ingrédients selon la zone la plus avancée (même échelle que BIOME_EGG_COST)
    HUNGRY_BELOW: 75,   // une créature sous ce % d'énergie « a besoin de manger » (pastille, guide de Tiki)
    GIVEN_FROM: 4       // dès ce groupe, Tiki verse déjà un ingrédient : l'élève calcule l'autre
  },

  // Pseudo du joueur (facultatif, choisi dans l'intro, modifiable dans le Journal) : lettres, chiffres, espaces, ' et - seulement
  PLAYER_NAME: { MAX: 14, SUGGESTIONS: ['Rata', 'Hina', 'Tane', 'Tiare', 'Moana', 'Teva'] },

  // Compagnon de départ : un seul spécimen, non fusionnable, avec un petit bonus de « lien » (jamais de la puissance brute)
  COMPANION: {
    CHANGE_COST: 200,   // changer de compagnon (une seule fois), en Éclats
    NICK_MAX: 14,       // longueur maximale du surnom
    EGGS: ['veri_braise', 'mao_lagon', 'haari_mutant'], // les 3 œufs de départ proposés (espèces `companionOnly`, js/2-data-companion.js)
    CHOICES: {
      veri_braise:   { bonus: 'dmg',  value: 0.05 }, // Faune : +5 % de dégâts en Arène quand il est dans l'équipe
      haari_mutant:  { bonus: 'luck', value: 0.01 }, // Flore : +1 point de chance de Chromatique (porte-bonheur)
      mao_lagon:     { bonus: 'rest', value: 0.5 },  // Marin : se fatigue 50 % moins en combat
      // Stades d'évolution 2 et 3 : bonus qui monte, toujours plafonné
      veri_brasier:  { bonus: 'dmg',  value: 0.075 }, veri_magma:  { bonus: 'dmg',  value: 0.10 },
      haari_pousse:  { bonus: 'luck', value: 0.015 }, haari_ora:   { bonus: 'luck', value: 0.02 },
      mao_recif:     { bonus: 'rest', value: 0.65 },  mao_ariki:   { bonus: 'rest', value: 0.8 },
      // Anciens compagnons (builds 48) : leur bonus est conservé
      tupa_corail:   { bonus: 'dmg',  value: 0.05 },
      tiare_luciole: { bonus: 'luck', value: 0.01 },
      moo_sables:    { bonus: 'rest', value: 0.5 }
    },
    LINES: { veri: ['veri_braise', 'veri_brasier', 'veri_magma'], mao: ['mao_lagon', 'mao_recif', 'mao_ariki'], haari: ['haari_mutant', 'haari_pousse', 'haari_ora'] },
    // Évolution : stade 2 = maîtriser S2_LESSONS leçons de la méthode de sa lignée (Véri = proportionnalité, Ma'o = statistiques, Ha'ari = probabilités ;
    // une leçon est maîtrisée avec LESSON_OK bonnes réponses ET au moins LESSON_PCT % de réussite, en jeu ou à l'atelier ; plafonné au nombre de leçons de la méthode) ;
    // stade 3 = boss S3_BOSS (Forêt) vaincu + un Plan de bataille réussi contre lui avec le compagnon dans l'équipe
    EVO: { S2_LESSONS: 3, LESSON_OK: 3, LESSON_PCT: 70, S3_BOSS: 'forest', QUIZ_PROBAS: [40, 50, 60, 70, 80, 90] },   // QUIZ_PROBAS : ancienne question du stade 2 (générateur conservé)
    // Quête de fin de partie : les 2 autres œufs. Condition : fin A ou B + un compagnon au stade 3. Une épreuve par œuf, selon sa compétence.
    EXTRA: { CAT: { veri: 'propor', mao: 'stats', haari: 'proba' }, QUESTIONS: 3, PASS: 2 },
    // Quête de l'œuf de départ : 3 étapes (chauffer, nourrir, réveiller)
    QUEST: { WARM: 5, RARE_MIN: 40, TRIAL_QUESTIONS: 3, TRIAL_PASS: 2 }
  },

  // Fin cachée : message de réponse codé en probabilités (sans chrono)
  SECRET_QUESTIONS: 5,
  SECRET_PASS: 4,

  // Maîtrise par compétence (jauges) : rangs selon le nombre de bonnes réponses dans la catégorie
  MASTERY_RANKS: [{ at: 0, label: 'Novice' }, { at: 10, label: 'Apprenti' }, { at: 25, label: 'Confirmé' }, { at: 45, label: 'Maître' }],

  // Fusion Risquée
  // Recyclage d'une « forme finale » (sans fusion possible) : remboursement = % du prix d'un œuf du biome de l'espèce (jamais le dernier exemplaire, jamais un chromatique) ; calcul juste = bonus
  RECYCLE: { REFUND_PCT: { common: 10, rare: 25, epic: 60, legendary: 150 }, KEEP: 1, BONUS_PCT: 50 },   // BONUS_PCT : bonus d'Éclats si le calcul du % est juste
  FUSION_SAFE_COUNT: 3,
  FUSION_RISKY_COUNT: 2,
  // Étoiles ★ des créatures (1 à 3) : tirées à l'éclosion (jamais 3★ d'emblée), +1★ par fusion de 2 ou 3 identiques (même espèce, même nombre d'étoiles)
  // Une créature ★★★ identique à 2-3 autres fait monter la RARETÉ (ancienne fusion). Multiplicateurs indexés par étoile − 1.
  // Niveaux des créatures (build 226) : XP par combat ; le niveau = XP déduite, plafonnée par les étoiles (★ 5, ★★ 8, ★★★ 10).
  // Niveau n → n+1 coûte XP_STEP × n. Chaque niveau : +STAT_PER_LEVEL de puissance/PV/vitesse/défense en Arène.
  LEVELS: { TRAIN: { XP: { easy: 10, medium: 20, hard: 40 }, PER_DAY: 10 }, MAX: 10, CAP: [5, 8, 10], XP_STEP: 20, STAT_PER_LEVEL: 0.04, XP_FIGHT: { win: { easy: 15, medium: 30, hard: 60 }, lose: 5 }, XP_BOSS: { first: 150, win: 60, lose: 10 } },
  STARS: { MAX: 3, HATCH: { 1: 85, 2: 15 }, PROD_MULT: [1, 1.25, 1.6], POWER_MULT: [1, 1.2, 1.45] },
  FUSION_RISKY_CHANCE: 0.65,
  FUSION_CROSS_SAFE_COUNT: 3,   // fusion croisée sûre : 3 exemplaires dont au moins 1 de chaque parent
  FUSION_CROSS_RISKY_COUNT: 2,  // fusion croisée risquée : 1 exemplaire de chaque parent

  // Réservoir d'Éclats : la production remplit un réservoir plafonné, à vider avec un flash-quiz
  VIVARIUM_MAX: 12,              // créatures animées affichées dans l'enclos
  MASCOT_STREAKS: [3, 5, 10, 20], // séries de bonnes réponses saluées par Tiki
  RESERVOIR_CAP_SEC: 480,        // capacité = 8 minutes de production
  RESERVOIR_ALERT_RATIO: 0.8,    // alerte « réservoir presque plein » à 80 %
  COLLECT_STREAK_BONUS: 0.05,    // +5 % de gain par bonne réponse d'affilée...
  COLLECT_STREAK_MAX: 10,        // ... jusqu'à +50 %

  // Mode enseignant : code de déblocage de toutes les fonctionnalités
  TEACHER_CODE: 'secret',

  // Progression par paliers : onglets et mécaniques débloqués au fil du jeu
  // Guide de Tiki : après AHEAD_FOR_SOFT étapes devancées (le joueur agit avant qu'on le lui demande), le guide passe en mode discret (contour sans assombrir)
  GUIDE: { AHEAD_FOR_SOFT: 2 },
  // Plan du camp de la Forêt : échelles (m par carreau), 3 questions par journée de jeu, Éclats par bonne réponse + bonus si 3/3
  CAMP: { SCALES: [2, 3, 4, 5], Q: 3, REWARD: 100, BONUS: 100 },
  // Champ du jour de la ferme (Plaine) : aires et rendement, 3 questions par journée de jeu
  FARM: { Q: 3, REWARD: 100, BONUS: 100 },
  // Pêche du jour du port (Lagon) : filet de poissons, 4 questions par journée de jeu
  FISH: { Q: 4, REWARD: 100, BONUS: 100 },
  TIP_LOCK_PER_WORD_MS: 120, TIP_LOCK_MAX_MS: 6000,   // aides à la 1re lecture : le bouton se débloque après ~120 ms par mot (6 s max)
  TIP_GAP_MS: 40000, TIP_DELAY_MS: 900,   // aides contextuelles : au moins 40 s entre deux, ouvertes 0,9 s après l'événement
  MODAL_LOCK_MS: 2000,   // boutons [data-lock] des fenêtres explicatives : inactifs ce temps-là (anti-clic réflexe)

  PROGRESSION: {
    enclosures: { eggsHatched: 1, label: 'Enclos',   hint: 'Fais éclore ton 1er œuf' },
    producer:   { eggsHatched: 5, label: 'Production, Série et Surcharge', hint: 'Fais éclore 5 œufs' },
    manadex:    { species: 4,     label: 'ManaDex',  hint: 'Découvre 4 espèces' },
    fusion:     {                 label: 'Fusion',   hint: 'Obtiens 2 exemplaires de la même espèce' },
    guardian:   {                 label: 'Boss du Lagon', hint: 'Découvre 7 espèces du Lagon' },
    arena:      { eggsHatched: 8, lagoonSpecies: 4, label: 'Arène', hint: 'Fais éclore 8 œufs et découvre 4 espèces du Lagon', short: '🔒 8 œufs + 4 espèces' },
    market:     { eggsHatched: 4, label: 'Marché',   hint: 'Fais éclore 4 œufs' }
  },

  // Carnet d'éclosions (incubateur) : accessible après quelques éclosions pour ne pas surcharger le débutant
  HATCH_LOG: { UNLOCK_AT: 10, SIM_COUNT: 100, SIZES: [10, 100, 1000, 10000], EXP_SMALL_MAX: 100, EXP_BIG_MIN: 1000, COMMENT_STEPS: [10, 30, 100] },

  // Chasse au trésor (grille de la carte) : erreurs d'affilée avant que le trésor ne change de place, chance de mer (pirogue), écart maximal d'un indice relatif
  TREASURE: { MAX_WRONG: 3, SEA_CHANCE: 0.2, MAX_OFFSET: 5, EGG: { x: 3, y: 14 } },   // EGG : case secrète « 3,14 » (clin d'œil à π, jamais une erreur)

  // Paliers d'exercices : bonnes réponses nécessaires pour ouvrir Moyen / Difficile
  EXERCISE_TIER_REQ: { easy: 0, medium: 8, hard: 40 },

  RARITY_ORDER: ['common', 'rare', 'epic', 'legendary'],
  RARITY_LABELS: {
    common: 'Commun',
    rare: 'Rare',
    epic: 'Épique',
    legendary: 'Légendaire'
  }
};
