/* ==========================================================================
   [2. DATA - ARÈNE]
   Noms des attaques et triangle des types. Les chiffres (chances, dégâts)
   vivent dans CONFIG.ARENA ; ici, uniquement du texte et des relations.
   ========================================================================== */
const ARENA_DATA = {
  // Palier d'attaque -> libellé, icône et nom d'attaque selon le type de la créature
  ATTACKS: {
    sure:  { label: 'Sûre',     icon: '🛡️', names: { Faune: 'Griffe', Flore: 'Épine', Marin: 'Éclaboussure' } },
    std:   { label: 'Standard', icon: '⚔️', names: { Faune: 'Charge', Flore: 'Fouet de lianes', Marin: 'Vague' } },
    risky: { label: 'Risquée',  icon: '🎲', names: { Faune: 'Rugissement', Flore: 'Spore explosive', Marin: 'Tsunami' } }
  },
  // Techniques : icône, nom, cible (foe = l'ennemi, self = toi) et effet en une phrase (les chiffres viennent de CONFIG.ARENA.TECH)
  TECH: {
    burn:   { icon: '🔥', name: 'Brûlure',        target: 'foe',  desc: p => `−${Math.round(p.pct * 100)} % de ses PV par tour, ${p.turns} tours` },
    poison: { icon: '☠️', name: 'Poison',         target: 'foe',  desc: p => `−${Math.round(p.pct * 100)} %, puis −${Math.round((p.pct + p.step) * 100)} %, puis −${Math.round((p.pct + 2 * p.step) * 100)} % de ses PV` },
    frost:  { icon: '❄️', name: 'Givre',          target: 'foe',  desc: p => `il devient ${Math.round((1 - p.speed) * 100)} % plus lent, ${p.turns} tours` },
    stun:   { icon: '😴', name: 'Étourdissement', target: 'foe',  desc: () => 'il passe son prochain tour' },
    shield: { icon: '🛡️', name: 'Bouclier',       target: 'self', desc: p => `+${p.def} de défense, ${p.turns} tours` },
    rage:   { icon: '💪', name: 'Rage',           target: 'self', desc: p => `+${Math.round(p.dmg * 100)} % de dégâts, ${p.turns - 1} coups` },
    heal:   { icon: '💚', name: 'Soin',           target: 'self', desc: p => `récupère ${Math.round(p.pct * 100)} % de tes PV (1 fois)` }
  },
  SPECIAL: {
    Faune: { icon: '🐾', name: 'Assaut final',  desc: p => `un énorme coup qui touche toujours et ignore la défense (×${String(p.DMG.Faune).replace('.', ',')})` },
    Flore: { icon: '🌸', name: 'Floraison',     desc: p => `soigne toute l'équipe de ${Math.round(p.HEAL_PCT * 100)} % et empoisonne l'ennemi` },
    Marin: { icon: '🌊', name: 'Déferlante',    desc: p => `un gros coup (×${p.DMG.Marin}) qui touche toujours et gèle l'ennemi` }
  },
  ATTACK_ORDER: ['sure', 'std', 'risky'],
  // Triangle : la clé bat la valeur (Flore > Marin > Faune > Flore)
  BEATS: { Flore: 'Marin', Marin: 'Faune', Faune: 'Flore' },
  TYPE_ICON: { Faune: '🐾', Flore: '🌿', Marin: '🌊' },
  DIFF_LABEL: { easy: 'Facile', medium: 'Moyen', hard: 'Difficile' }
};
