/* ==========================================================================
   [2. DATA - BIOMES, BOSS ET FINS]
   Trois biomes (Lagon → Forêt → Plaine) puis le Volcan : un boss et un « germe »
   par biome. Les trois germes ouvrent le Volcan (examen final).
   Données pures (aucune logique). Équilibrage chiffré : js/1-config.js.
   ========================================================================== */
const BIOMES = {
  lagoon: {
    id: 'lagoon', icon: '🏝️', name: 'Le Lagon Bioluminescent', short: 'Lagon', order: 1,
    skill: 'Calcul, pourcentages et probabilités', cats: ['calcul', 'pourcentage', 'proba'],
    intro: 'Le lagon où tout a commencé. Les œufs mutants y sont les moins chers : idéal pour apprendre les bases.',
    boss: { id: 'leviathan', name: 'Tohorā, le Léviathan du Lagon', short: 'le Léviathan',
      desc: 'Chaque année, les baleines à bosse viennent mettre bas dans les eaux calmes de Polynésie. Tohorā veille sur le lagon : prouve-lui ta maîtrise.' },
    germ: { name: 'Germe de corail', icon: '🪸' }
  },
  forest: {
    id: 'forest', icon: '🌿', name: 'La Forêt des Murmures', short: 'Forêt', order: 2,
    skill: 'Probabilités', cats: ['proba'],
    intro: 'Sous la canopée, tout est question de hasard : quel oiseau va semer quelle graine ? Ici, tu apprends à mesurer les chances.',
    boss: { id: 'banian', name: 'Tumu Ora, l’Ancien Banian', short: 'l’Ancien Banian',
      desc: 'Le banian (ora) est l’arbre des marae, les lieux sacrés polynésiens. Celui-ci a vu naître toute la forêt et connaît ses secrets.' },
    germ: { name: 'Graine d’Ora', icon: '🌰' }
  },
  plain: {
    id: 'plain', icon: '⛰️', name: 'La Plaine des Vents', short: 'Plaine', order: 3,
    skill: 'Statistiques et proportionnalité', cats: ['stats', 'propor'],
    intro: 'Dans la plaine, les scientifiques comptent, mesurent et comparent. Moyennes, médianes, échelles et vitesses t’attendent.',
    boss: { id: 'torea', name: 'Tōrea, le Grand Migrateur', short: 'le Grand Migrateur',
      desc: 'Le pluvier fauve (tōrea) vole chaque année de l’Alaska jusqu’en Polynésie, sans escale : plus de 4 000 km ! Il connaît le ciel mieux que personne.' },
    germ: { name: 'Graine des vents', icon: '🌾' }
  }
};
const BIOME_ORDER = ['lagoon', 'forest', 'plain'];

// Compétences : icône et libellé (jauges de maîtrise, bilan enseignant)
const SKILLS = {
  calcul: { icon: '🧮', skill: 'Calcul mental' },
  pourcentage: { icon: '％', skill: 'Pourcentages' },
  proba: { icon: '🎲', skill: 'Probabilités' },
  stats: { icon: '📊', skill: 'Statistiques' },
  propor: { icon: '⚖️', skill: 'Proportionnalité' }
};

// Boss final (Volcan) et fins du jeu
const ENDINGS = {
  finalBoss: { id: 'guardian', name: 'Gardien Alpha', short: 'le Gardien Alpha' },
  choices: {
    keep: { icon: '🔬', label: 'Garder le Mana au ManaLab',
      desc: 'Prudence : le labo garde le Mana pour continuer à l’étudier, au cas où l’équilibre vacillerait. Tu deviens chercheur permanent de Fenua.' },
    return: { icon: '🌺', label: 'Rendre le Mana à l’île',
      desc: 'Confiance : tu crois les enseignants de l’espace, l’épreuve est réussie et l’île se gérera seule. Le labo ne garde que ses carnets.' }
  },
  secret: { icon: '📡', title: 'Un message pour les expéditeurs' }
};
