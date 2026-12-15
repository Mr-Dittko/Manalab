/* ==========================================================================
   [2. DATA - MARCHÉ]
   Textes des articles du Marché de Tiki. Les prix et réglages vivent dans
   CONFIG.MARKET ; ici, uniquement noms, icônes et descriptions.
   ========================================================================== */
const MARKET_DATA = {
  ORDER: ['reservoir', 'egg', 'potion', 'potion3'],
  ITEMS: {
    reservoir: { icon: '🛢️', name: 'Réservoir XL', desc: 'Agrandit ton réservoir d’Éclats : tu stockes plus avant de récolter.' },
    egg:       { icon: '🎯', name: 'Œuf ciblé', desc: 'Le prochain œuf qui éclot donnera une créature du type de ton choix (la rareté reste un tirage ; sans ce type dans la rareté tirée, tu reçois la plus proche).' },
    potion:    { icon: '🧪', name: 'Potion de soin', desc: 'En combat d’Arène, rend des PV à ta créature (ça prend ton tour).' },
    potion3:   { icon: '🧪', name: 'Lot de 4 potions', desc: 'Quatre potions de soin à prix de gros.' }
  },
  TYPES: ['Faune', 'Flore', 'Marin']
};

// Objets équipables : noms, icônes, descriptions (bonus et prix : CONFIG.ITEMS)
MARKET_DATA.OBJECTS = {
  amulet: { icon: '🍀', name: 'Amulette de chance', stat: 'production', short: 'Éclats/s', desc: 'Porté par une créature, il augmente ses Éclats par seconde.' },
  shell:  { icon: '🛡️', name: 'Carapace', stat: 'PV', short: 'PV en Arène', desc: 'Porté par une créature, il augmente ses PV en Arène et contre les boss.' },
  claw:   { icon: '⚔️', name: 'Griffe', stat: 'dégâts', short: 'dégâts en Arène', desc: 'Porté par une créature, il augmente ses dégâts en Arène et contre les boss.' }
};
MARKET_DATA.TIERS = ['', 'I', 'II', 'III', 'IV'];
MARKET_DATA.COSM = {
  PETS:  { bow: { icon: '🎀', name: 'Nœud' }, flowers: { icon: '🌺', name: 'Collier de fleurs' }, shades: { icon: '🕶️', name: 'Lunettes' }, crown: { icon: '👑', name: 'Couronne' } },
  DECOR: { plants: { icon: '🪴', name: 'Plantes' }, lanterns: { icon: '🏮', name: 'Lanternes' }, night: { icon: '🌙', name: 'Nuit étoilée' }, fountain: { icon: '⛲', name: 'Fontaine' } }
};

// Expéditions : destinations, matériaux (pour la Forge), noms des durées et des rangs
const EXPEDITION_DATA = {
  ZONES: { lagoon: { icon: '🏝️', name: 'Lagon', mat: 'coral' }, forest: { icon: '🌿', name: 'Forêt', mat: 'sap' }, plain: { icon: '⛰️', name: 'Plaine', mat: 'plume' } },
  MATS: { coral: { icon: '🪸', name: 'Corail' }, sap: { icon: '🪵', name: 'Sève' }, plume: { icon: '🪶', name: 'Plume' } },
  DURS: { short: { icon: '⏱️', name: 'Courte' }, mid: { icon: '⌛', name: 'Moyenne' }, long: { icon: '🌙', name: 'Longue' } },
  TIERS: [{ icon: '🥉', name: 'Bronze' }, { icon: '🥈', name: 'Argent' }, { icon: '🥇', name: 'Or' }]
};

// Cuisine de Tiki : deux ingrédients par type de créature
const KITCHEN_DATA = {
  INGREDIENTS: {
    Faune: { a: { icon: '🐟', name: 'poissons séchés' }, b: { icon: '🫐', name: 'baies' } },
    Flore: { a: { icon: '🍎', name: 'fruits' },          b: { icon: '🌿', name: 'herbes' } },
    Marin: { a: { icon: '🦐', name: 'crevettes' },       b: { icon: '🌊', name: 'algues' } }
  }
};
