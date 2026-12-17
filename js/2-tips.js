/* ==========================================================================
   [2. DATA - AIDES]
   Textes d'aide courts (bouton ❓), affichés à la demande ou à la 1re visite
   ========================================================================== */
const TIPS = {
  map: {
    title: '🗺️ La carte',
    text: 'Touche un lieu pour y aller : le Village pour le marché, le Lagon, la Forêt et la Plaine pour leurs boss et leurs œufs, l’Arène pour combattre, la Caldeira (l’ancien volcan effondré) pour affronter le Gardien. Tes œufs, enclos, exercices et fusions sont dans la barre du bas.'
  },
  arena: {
    title: '🏟️ L’Arène',
    text: 'Ce sont des duels d’entraînement amicaux : personne n’est blessé, seulement fatigué. Tes créatures affrontent des spécimens sauvages. Chaque attaque a une chance de toucher (en %) et des dégâts : multiplie-les pour trouver la meilleure ! Victoire = Éclats, Mana et préparation du boss. Types : touche 🧠 Types pour apprendre le triangle (Flore bat Marin, Marin bat Faune, Faune bat Flore : +25 % de dégâts). Chaque combat fatigue tes créatures : une créature fatiguée frappe moins fort ; elle récupère au repos en enclos (lentement) ou grâce à la Cuisine de Tiki, au Village : mets la recette à l’échelle, un seul essai !'
  },
  arenaStats: {
    title: '🧮 Plan de bataille',
    text: 'Avant le combat, résous un calcul sur la puissance des ennemis : si tu as juste, tes créatures font plus de dégâts pendant tout le combat (+5 % Facile, +10 % Moyen, +20 % Difficile). Moyenne = on additionne tout puis on divise par le nombre de valeurs. Médiane = la valeur du milieu quand on range par ordre. Étendue = plus grand − plus petit. Si un ennemi est très fort ou très faible, il tire la moyenne : la médiane est alors plus fiable. Le graphique apparaît après ta réponse pour vérifier. Conseil de type : Flore bat Marin, Marin bat Faune, Faune bat Flore (+25 % de dégâts).'
  },
  bossPlan: {
    title: '🧮 Plan de bataille du boss',
    text: 'Avant d’affronter le boss, touche le bouton violet 🧮 Plan : un calcul sur la puissance de ton équipe (moyenne). Bonne réponse = un bonus de dégâts pendant tout le combat. Une seule tentative par combat : prends ton temps !'
  },
  market: {
    title: '🛖 Le Marché de Tiki',
    text: 'Dépense tes Éclats : réservoir plus grand, œuf ciblé, potions pour l’Arène. Chaque jour, un article est en soldes : calcule la remise à la caisse pour payer le bon prix !'
  },
  journal: {
    title: '📖 Le Journal',
    text: 'Il raconte l’histoire de la Pierre qui chante. De nouvelles pages se débloquent quand tu progresses.'
  },
  exercises: {
    title: '⚡ Les exercices',
    text: 'Chaque bonne réponse te donne du Mana et des Éclats. Plus l’exercice est difficile, plus le Mana est précieux pour avoir des créatures rares.'
  },
  incubator: {
    title: '🥚 L’incubateur',
    text: 'Chaque œuf peut donner une créature Commune, Rare, Épique ou Légendaire. Les pourcentages montrent tes chances. Le total fait toujours 100 %.'
  },
  mana: {
    title: '✨ Doser le Mana',
    text: 'Chaque dose de Mana diminue la chance d’avoir un Commun et augmente celle des créatures rares. Regarde les pourcentages bouger avant de lancer l’œuf !'
  },
  pity: {
    title: '🍀 Chance garantie',
    text: 'Chaque Commun obtenu remplit la jauge de 10 %. À 100 %, ton prochain œuf est sûr d’être Épique ou Légendaire.'
  },
  streak: {
    title: '🔥 Série de bonnes réponses',
    text: 'Chaque bonne réponse d’affilée ajoute 1 % de chance d’avoir une créature Chromatique (25 % au maximum) (production ×3). Tous les 3 succès, tu gagnes une dose de Mana bonus. Une erreur remet la série à 0.'
  },
  overcharge: {
    title: '⚡ Surcharge : Stop ou Encore',
    text: 'Quand l’œuf est prêt, tu peux l’ouvrir tout de suite ou relever un défi chronométré. Si tu réussis, tes chances de rareté augmentent. Si tu rates, elles reviennent au niveau de base.'
  },
  enclosures: {
    title: '🏝️ Les enclos',
    text: 'Place tes créatures dans un enclos : elles remplissent ton réservoir d’Éclats. Deux types différents dans le même enclos donnent un bonus de synergie.'
  },
  reservoir: {
    title: '💎 Le réservoir d’Éclats',
    text: 'Tes créatures remplissent le réservoir, même quand tu es absent, mais il est limité à 10 minutes de production. Pour récupérer les Éclats, réponds à un flash-quiz : plus ta série de bonnes réponses est longue, plus tu gagnes (jusqu’à +50 %). Si tu te trompes, rien n’est perdu : tu peux réessayer.'
  },
  instability: {
    title: '🧬 ADN instable',
    text: 'De temps en temps, un enclos devient instable et produit moitié moins. Réponds à un flash-quiz pour le stabiliser.'
  },
  fusion: {
    title: '🧬 La fusion',
    text: 'Fusionne des créatures identiques (même espèce, même nombre d’étoiles ★) pour gagner une étoile : jusqu’à 3 ★, plus de production et de puissance. Avec 3 identiques, la fusion réussit à coup sûr (100 %). Avec 2, tu as 65 % de chances de réussir, mais 35 % de perdre une créature. À toi de décider ! Une fois à 3 ★, des créatures identiques font monter la rareté. Tu peux aussi croiser deux espèces du même type : le résultat est un hybride précis.'
  },
  manadex: {
    title: '📘 Le ManaDex',
    text: 'C’est ta collection : découvre toutes les espèces, et leurs variantes Chromatiques très rares.'
  },
  guardian: {
    title: '👑 Les boss de biome',
    text: '1) Prépare-toi : découvre des espèces du biome, réponds juste (les victoires d’Arène comptent) et garde un bon taux de réussite. 2) Combat : ton équipe de 3 affronte un boss énorme. Le Plan 🧮 donne un bonus de dégâts, le point faible 🎯 un coup critique, et son attaque spéciale est annoncée : Pare ou Esquive. À mi-vie, il entre en rage ! 3) Victoire : un germe, puis trace la route sur la carte (échelle, vitesse, temps). Avec les 3 germes, la Caldeira s’ouvre.'
  },
  fightStats: {
    title: '⚡ Vitesse, défense et niveau',
    text: 'Chaque créature a un niveau (Niv.) et des étoiles (★) : plus ils sont hauts, plus ses stats sont fortes. ⚡ Vitesse : la plus rapide frappe en premier. 🛡️ Défense : elle réduit les dégâts reçus.'
  },
  techs: {
    title: '✨ Techniques et statuts',
    text: 'Une technique remplace ton attaque : elle a un % de réussite. Elle peut poser un statut pendant quelques tours : 🔥 brûlure, ☠️ poison, 🩸 saignement (perte de PV), ❄️ givre (plus lent), 😴 étourdi (tour perdu), 🛡️ bouclier et 💪 rage (renforcent). Les icônes montrent les statuts. Boss : ni étourdi ni gelé.'
  },
  kitchen: {
    title: '🍳 La Cuisine de Tiki',
    text: 'Une créature fatiguée frappe moins fort : la Cuisine la remet en forme. 1) Lis la recette : elle est donnée pour un petit groupe. 2) Choisis combien de créatures tu nourris. 3) Calcule la quantité de chaque ingrédient : même coefficient pour tous (on multiplie ou on divise). 4) Verse, puis cuisine : un seul essai ! Plus le dosage est juste, plus l’énergie remonte. 💡 Le tableau de Tiki t’aide. En tête : coupe en dizaines et unités.'
  },
  expedition: {
    title: '🧭 Les expéditions',
    text: 'Envoie 3 créatures explorer : choisis la destination, la durée (courte, moyenne ou longue) et l’équipe. Plus l’équipe est puissante, meilleur est le rang : 🥉 Bronze, 🥈 Argent, 🥇 Or. Le rang multiplie les récompenses : ×1, ×1,5 ou ×2. Elles reviennent fatiguées mais plus expérimentées. Compare les durées dans le tableau 📊 : laquelle rapporte le plus par heure ?'
  },
  forge: {
    title: '⚒️ La Forge',
    text: '🔨 Fabriquer : transforme tes matériaux en objets niveau I, sans Éclats. Calcule les quantités avec le même coefficient pour chaque ingrédient. ⚒️ Améliorer : 2 objets identiques + matériaux = 1 objet du niveau au-dessus, jusqu’au IV (seulement ici). Il y a un % de réussite ; si ça rate, tu perds les matériaux, pas les objets.'
  },
  special: {
    title: '🌟 Attaque spéciale',
    text: 'Dès le niveau 5, chaque créature a une attaque spéciale, une seule fois par combat. La jauge ●●● se remplit quand tu attaques ou que tu encaisses un coup. Réponds alors à une question de maths : juste = effet complet avec ses statuts, faux = effet réduit. Elle dépend du type et de la rareté.'
  },
  foeSpecial: {
    title: '⚠️ Spéciale ennemie',
    text: 'L’ennemi annonce un gros coup. Parer : tu prends la moitié des dégâts, c’est sûr. Esquiver : tu évites tout avec la chance indiquée, sinon tu prends tout (et un statut). Compare les chiffres : quel choix te coûte le moins en moyenne ?'
  },
  xp: {
    title: '🏋️ XP et niveaux',
    text: 'Chaque combat donne de l’XP à tes créatures. À chaque niveau : stats plus fortes, et de nouvelles techniques (la spéciale au niveau 5). Le niveau maximum dépend des étoiles : ★ niv. 5, ★★ niv. 8, ★★★ niv. 10. Fusionne pour gagner des étoiles ! Tu peux aussi t’entraîner avec des questions.'
  },
  incubation: {
    title: '⏳ Durée de l’œuf',
    text: 'Un œuf met quelques secondes à éclore : les œufs rares mettent plus longtemps. Pour raccourcir l’attente, touche ⚡ Accélérer et réponds à une question : plus elle est difficile, plus tu gagnes de temps. Une erreur ne coûte rien.'
  },
  biome: {
    title: '🧭 La Zone',
    text: 'Chaque biome a son écran, ouvert depuis la carte une fois la route tracée : les œufs donnent les créatures de cette zone, et les exercices travaillent sa compétence. Les œufs des nouvelles zones coûtent plus cher, mais rapportent bien plus d’Éclats.'
  }
};

// Bibliothèque d'aides (💡 Aide → 📖 Aides de Tiki) : rangées par écran. [clé, condition d'ouverture] ; une aide déjà vue est toujours lisible.
// Toute nouvelle aide de TIPS doit être rangée ici (un test le vérifie).
const TIP_LIBRARY = [
  { icon: '🗺️', label: 'Carte et Village', tips: [['map'], ['market', s => s.unlocked.market], ['journal']] },
  { icon: '⚡', label: 'Exercices', tips: [['exercises'], ['streak', s => s.unlocked.producer]] },
  { icon: '🥚', label: 'Œufs', tips: [['incubator'], ['mana'], ['incubation'], ['pity', s => s.unlocked.producer], ['overcharge', s => s.unlocked.producer]] },
  { icon: '🏝️', label: 'Enclos', tips: [['enclosures', s => s.unlocked.enclosures], ['reservoir', s => s.unlocked.enclosures], ['instability', s => s.unlocked.enclosures]] },
  { icon: '🧬', label: 'Fusion et ManaDex', tips: [['fusion', s => s.unlocked.fusion], ['manadex', s => s.unlocked.manadex]] },
  { icon: '🏟️', label: 'Arène et combats', tips: [['arena', s => s.unlocked.arena], ['arenaStats', s => s.unlocked.arena], ['fightStats', s => s.unlocked.arena], ['techs', s => s.unlocked.arena], ['special', s => s.unlocked.arena], ['foeSpecial', s => s.unlocked.arena], ['xp', s => s.unlocked.arena]] },
  { icon: '🍳', label: 'Cuisine', tips: [['kitchen', s => s.unlocked.market]] },
  { icon: '🧭', label: 'Expéditions', tips: [['expedition', s => s.unlocked.market && s.bosses.lagoon]] },
  { icon: '⚒️', label: 'Forge', tips: [['forge', s => s.unlocked.market && s.bosses.forest]] },
  { icon: '👑', label: 'Boss et zones', tips: [['guardian', s => s.unlocked.guardian], ['bossPlan', s => s.unlocked.guardian], ['biome']] }
];

// Onglets dont l'aide s'ouvre automatiquement à la 1re visite
const FIRST_VISIT_TIPS = ['enclosures', 'fusion', 'manadex', 'arena', 'market'];

// Succès : { id, icon, label, test(state) }
const ACHIEVEMENTS = [
  { id: 'first_hatch', icon: '🥚', label: 'Premier œuf', test: s => s.stats.eggsHatched >= 1 },
  { id: 'streak5', icon: '🔥', label: 'Série de 5', test: s => s.bestStreak >= 5 },
  { id: 'streak10', icon: '⚡', label: 'Série de 10', test: s => s.bestStreak >= 10 },
  { id: 'wins25', icon: '🧠', label: '25 bonnes réponses', test: s => s.stats.exercisesWon >= 25 },
  { id: 'dex5', icon: '📘', label: '5 espèces découvertes', test: s => Object.keys(s.manadex).filter(k => s.manadex[k].discovered).length >= 5 },
  { id: 'dex_all', icon: '🌴', label: 'ManaDex complet', test: s => Object.keys(s.manadex).filter(k => s.manadex[k].discovered).length >= SPECIES_LIST.length },
  { id: 'chroma', icon: '🌈', label: 'Premier Chromatique', test: s => Object.values(s.manadex).some(e => e.chromatic) },
  { id: 'fusion1', icon: '🧬', label: 'Première fusion réussie', test: s => s.stats.fusionsWon >= 1 },
  { id: 'shards1000', icon: '✦', label: '1 000 Éclats gagnés', test: s => s.totalShardsEarned >= 1000 },
  { id: 'boss_lagoon', icon: '🐋', label: 'Léviathan apaisé', test: s => !!(s.bosses && s.bosses.lagoon) },
  { id: 'boss_forest', icon: '🌳', label: 'Ancien Banian apaisé', test: s => !!(s.bosses && s.bosses.forest) },
  { id: 'boss_plain', icon: '🪶', label: 'Grand Migrateur apaisé', test: s => !!(s.bosses && s.bosses.plain) },
  { id: 'guardian', icon: '👑', label: 'Gardien Alpha vaincu', test: s => s.guardianDefeated },
  { id: 'ending', icon: '🌺', label: 'Avenir de Fenua choisi', test: s => !!(s.ending && s.ending.choice) },
  { id: 'secret', icon: '📡', label: 'Message aux expéditeurs', test: s => !!(s.ending && s.ending.secret) }
];
