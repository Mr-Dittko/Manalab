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
    bleed:  { icon: '🩸', name: 'Morsure sauvage', target: 'foe',  desc: p => `un coup immédiat, puis −${Math.round(p.pct * 100)} % de ses PV par tour, ${p.turns} tours` },
    thorns: { icon: '🌵', name: 'Épines',         target: 'self', desc: p => `renvoie ${Math.round(p.reflect * 100)} % des dégâts reçus, ${p.turns} tours` },
    tide:   { icon: '🌀', name: 'Marée',          target: 'self', desc: p => `te soigne de ${Math.round(p.pct * 100)} % et gèle l'ennemi` },
    heal:   { icon: '💚', name: 'Soin',           target: 'self', desc: p => `récupère ${Math.round(p.pct * 100)} % de tes PV (1 fois)` }
  },
  SPECIAL: {
    Faune: { icon: '🐾', name: 'Assaut final' },
    Flore: { icon: '🌸', name: 'Floraison' },
    Marin: { icon: '🌊', name: 'Déferlante' }
  },
  // Description de la version (type + rareté) de la spéciale, lue dans CONFIG.ARENA.SPECIAL.BY_RARITY
  specialText(type, rarity) {
    const B = CONFIG.ARENA.SPECIAL.BY_RARITY[type], V = B[rarity] || B.common, n = x => String(x).replace('.', ','), pc = x => Math.round(x * 100) + ' %', o = [];
    if (V.dmg) o.push(`un gros coup ×${n(V.dmg)} qui touche toujours${type === 'Faune' ? ' et ignore la défense' : ''}`);
    if (V.heal) o.push(`soigne l'équipe de ${pc(V.heal)}`);
    if (V.selfHeal) o.push(`te soigne de ${pc(V.selfHeal)}`);
    if (V.frost) o.push('❄️ gèle l\'ennemi'); if (V.burn) o.push('🔥 brûle l\'ennemi'); if (V.poison) o.push('☠️ empoisonne l\'ennemi');
    if (V.stun) o.push('😴 étourdit l\'ennemi'); if (V.shield) o.push('🛡️ bouclier à l\'équipe'); if (V.purge) o.push('✨ purifie les statuts de l\'équipe');
    return o.join(' + ');
  },
  ATTACK_ORDER: ['sure', 'std', 'risky'],
  // Triangle : la clé bat la valeur (Flore > Marin > Faune > Flore)
  BEATS: { Flore: 'Marin', Marin: 'Faune', Faune: 'Flore' },
  TYPE_ICON: { Faune: '🐾', Flore: '🌿', Marin: '🌊' },
  DIFF_LABEL: { easy: 'Facile', medium: 'Moyen', hard: 'Difficile' }
};
