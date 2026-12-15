/* ==========================================================================
   [2. VILLAGE - ILLUSTRATION]
   Place du village de Fenua : décor et maisons en SVG (aucune image, 100 % hors-ligne).
   Données visuelles pures. Le décor est un repère 360 x 300 ; chaque maison a son propre
   SVG (repère 100 x 90) pour pouvoir être remplacée plus tard par une image WebP
   (même principe que `Art.*` : image si elle existe, sinon ce dessin de repli).
   ========================================================================== */
const VillageArt = {
  W: 360,
  H: 300,

  // Maisons : position en % de la place (left, top, largeur), icône, nom, action
  HOUSES: {
    market:  { left: 4,  top: 42, w: 34, icon: '🛖', label: 'Marché' },
    expedition: { left: 31, top: 20, w: 38, icon: '🧭', label: 'Expéditions' },
    kitchen: { left: 63, top: 42, w: 34, icon: '🍳', label: 'Cuisine' },
    bank:    { left: 3,  top: 65, w: 30, icon: '🏦', label: 'Banque' },
    forge:   { left: 67, top: 65, w: 30, icon: '⚒️', label: 'Forge' }
  },

  // Moment de la journée d'après l'heure réelle (l'élève voit le jour tomber)
  period(hour) { return hour >= 7 && hour < 18 ? 'day' : hour >= 18 && hour < 21 ? 'dusk' : 'night'; },

  // Place : image `img/village/village_<période>.webp` posée sur le dessin SVG ; si l'image manque (onerror), le SVG reste visible
  scene(period = 'day') {
    return `${this.sceneSvg(period)}<img class="vil-bg vil-photo" src="img/village/village_${period}_portrait.webp" alt="" draggable="false" decoding="async" onerror="this.remove()">`;
  },

  sceneSvg(period = 'day') {
    const sky = { day: ['#7dd3fc', '#e0f2fe'], dusk: ['#f97316', '#fde68a'], night: ['#0b1d3a', '#1e3a5f'] }[period];
    const sea = { day: '#38bdf8', dusk: '#0e7490', night: '#0c3a57' }[period];
    const sand = { day: '#fde7b0', dusk: '#e9c98a', night: '#7a6a55' }[period];
    const star = (x, y) => `<circle cx="${x}" cy="${y}" r="1.4" fill="#fff" opacity=".85"/>`;
    const sun = period === 'night' ? `<circle cx="298" cy="34" r="15" fill="#f1f5f9"/><circle cx="305" cy="30" r="13" fill="${sky[0]}"/>${star(40, 24)}${star(96, 50)}${star(160, 18)}${star(230, 46)}${star(330, 70)}`
      : `<circle cx="${period === 'dusk' ? 300 : 70}" cy="${period === 'dusk' ? 92 : 38}" r="${period === 'dusk' ? 20 : 16}" fill="#fde047" opacity=".95"/>`;
    return `<svg class="vil-bg" viewBox="0 0 ${this.W} ${this.H}" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">
      <defs><linearGradient id="vsky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${sky[0]}"/><stop offset="1" stop-color="${sky[1]}"/></linearGradient></defs>
      <rect width="${this.W}" height="130" fill="url(#vsky)"/>${sun}
      <rect y="96" width="${this.W}" height="44" fill="${sea}"/>
      <path d="M0 96 q30 -6 60 0 t60 0 t60 0 t60 0 t60 0 t60 0" fill="none" stroke="#fff" stroke-width="2" opacity=".5"/>
      <path d="M0 132 Q90 118 180 130 T360 124 V300 H0 Z" fill="${sand}"/>
      <path d="M150 300 C160 250 200 230 180 196 C170 176 130 170 120 150" fill="none" stroke="#fff" stroke-width="16" stroke-linecap="round" opacity=".28"/>
      ${MapArt.palm(18, 176, 1.3)}${MapArt.palm(340, 170, 1.4)}${MapArt.palm(332, 262, 1)}${MapArt.palm(26, 270, 1.1)}
      <ellipse cx="180" cy="286" rx="60" ry="8" fill="#000" opacity=".08"/>
    </svg>`;
  },

  // Maison : image 3D (variante « allumée » de la Cuisine, « soldes » du Marché) ; si elle manque, le dessin SVG ci-dessous prend le relais
  house(id, o = {}) {
    const file = id === 'kitchen' && o.lit ? 'maison_kitchen_lit' : id === 'market' && o.sale ? 'maison_market_sale' : id === 'forge' && o.lit ? 'maison_forge_lit' : `maison_${id}`;
    return `<span class="vil-art"><img class="vil-img" src="img/village/${file}.webp" alt="" draggable="false" decoding="async" onerror="this.parentNode.classList.add('no-img')">${this.houseSvg(id, o)}</span>`;
  },

  // Dessin d'une maison (repli). o : { lit (fumée / lumière), sale (fanion de soldes) }
  houseSvg(id, o = {}) {
    const wood = '#7c5a2e', thatch = '#c08a3e', thatchDark = '#8a5f24';
    const roof = (x, y, w, h) => `<path d="M${x - w / 2} ${y} L${x} ${y - h} L${x + w / 2} ${y} Z" fill="${thatch}" stroke="${thatchDark}" stroke-width="2" stroke-linejoin="round"/>
      <path d="M${x - w / 4} ${y - 2} L${x - 4} ${y - h + 8} M${x + w / 4} ${y - 2} L${x + 4} ${y - h + 8}" stroke="${thatchDark}" stroke-width="1.5" fill="none"/>`;
    let body = '';
    if (id === 'market') {
      const stripes = Array.from({ length: 6 }, (_, i) => `<path d="M${14 + i * 12} 26 h12 l-2 14 h-8 Z" fill="${i % 2 ? '#fff7ed' : '#ef4444'}"/>`).join('');
      body = `<rect x="16" y="38" width="4" height="40" fill="${wood}"/><rect x="80" y="38" width="4" height="40" fill="${wood}"/>
        <rect x="14" y="58" width="72" height="20" rx="3" fill="#a16207" stroke="${wood}" stroke-width="2"/>
        <circle cx="30" cy="54" r="6" fill="#f97316"/><circle cx="42" cy="55" r="5.5" fill="#facc15"/><circle cx="55" cy="54" r="6" fill="#22c55e"/><circle cx="68" cy="55" r="5.5" fill="#ef4444"/>
        ${stripes}<path d="M12 26 h76 l4 -4 h-84 Z" fill="#b91c1c"/>
        ${o.sale ? '<g><rect x="70" y="6" width="26" height="16" rx="3" fill="#fbbf24"/><text x="83" y="18" font-size="11" font-weight="800" text-anchor="middle" fill="#7c2d12">%</text></g>' : ''}`;
    } else if (id === 'kitchen') {
      const smoke = o.lit ? `<g class="vil-smoke"><circle cx="76" cy="14" r="5" fill="#e2e8f0" opacity=".85"/><circle cx="82" cy="6" r="6" fill="#e2e8f0" opacity=".6"/></g>` : '';
      body = `<rect x="70" y="18" width="9" height="22" fill="#6b7280" stroke="#374151" stroke-width="1.5"/>${smoke}
        <rect x="18" y="46" width="64" height="32" rx="3" fill="#d6a25e" stroke="${wood}" stroke-width="2"/>${roof(50, 48, 76, 36)}
        <rect x="42" y="58" width="16" height="20" rx="8" fill="${o.lit ? '#fbbf24' : '#3b2a14'}"/>
        <ellipse cx="28" cy="74" rx="9" ry="6" fill="#374151"/><path d="M19 70 h18" stroke="#9ca3af" stroke-width="2"/>
        ${o.lit ? '<circle cx="28" cy="66" r="2.4" fill="#fb923c"/>' : ''}`;
    } else if (id === 'bank') { // le Coffre de Tiki : petite case en pierre, porte ronde, pièce dorée sur le toit
      body = `<rect x="18" y="46" width="64" height="32" rx="3" fill="#cbd5e1" stroke="#475569" stroke-width="2"/><path d="M12 48 L50 22 L88 48 Z" fill="#94a3b8" stroke="#475569" stroke-width="2" stroke-linejoin="round"/>
        <circle cx="50" cy="38" r="8" fill="#fbbf24" stroke="#b45309" stroke-width="2"/><text x="50" y="42" font-size="11" font-weight="800" text-anchor="middle" fill="#7c2d12">✦</text>
        <rect x="40" y="58" width="20" height="20" rx="10" fill="${o.locked ? '#475569' : '#334155'}" stroke="#fbbf24" stroke-width="2"/><circle cx="50" cy="68" r="3" fill="#fbbf24"/>
        <rect x="24" y="56" width="10" height="12" rx="2" fill="#7dd3fc"/><rect x="66" y="56" width="10" height="12" rx="2" fill="#7dd3fc"/>`;
    } else if (id === 'forge') { // la Forge : atelier en pierre, cheminée qui fume, fournaise rougeoyante et enclume
      body = `<rect x="16" y="46" width="68" height="32" rx="3" fill="#9ca3af" stroke="#475569" stroke-width="2"/><path d="M10 48 L50 22 L90 48 Z" fill="${thatchDark}" stroke="${wood}" stroke-width="2" stroke-linejoin="round"/>
        <rect x="68" y="10" width="10" height="26" fill="#6b7280" stroke="#475569" stroke-width="2"/><circle cx="73" cy="6" r="4" fill="#cbd5e1" opacity=".7"/>
        <rect x="26" y="56" width="22" height="22" rx="4" fill="${o.locked ? '#475569' : '#f97316'}" stroke="#7c2d12" stroke-width="2"/><rect x="31" y="62" width="12" height="12" rx="3" fill="${o.locked ? '#334155' : '#fde047'}"/>
        <path d="M58 76 h22 l-3 -8 h-16 Z" fill="#374151" stroke="#111827" stroke-width="1.5"/><rect x="62" y="62" width="14" height="6" rx="1" fill="#4b5563"/>`;
    } else if (id === 'expedition') { // camp d'expédition : grande tente, fanion et sac d'explorateur
      body = `<path d="M14 78 L50 24 L86 78 Z" fill="#e7d3a1" stroke="${wood}" stroke-width="2" stroke-linejoin="round"/><path d="M50 24 L50 78 M50 24 L32 78 M50 24 L68 78" stroke="${thatchDark}" stroke-width="1.5" fill="none"/>
        <path d="M42 78 L50 52 L58 78 Z" fill="#3b2a14"/><rect x="49" y="6" width="2.4" height="20" fill="${wood}"/><path d="M51 7 h16 l-4 5 l4 5 h-16 Z" fill="${o.badge > 0 ? '#fbbf24' : '#ef4444'}"/>
        <circle cx="22" cy="74" r="6" fill="#92400e" stroke="${wood}" stroke-width="1.5"/><rect x="74" y="66" width="10" height="12" rx="2" fill="#a16207" stroke="${wood}" stroke-width="1.5"/>`;
    } else { // tiki : la case de Tiki, surmontée d'un masque sculpté
      body = `<rect x="20" y="48" width="60" height="30" rx="3" fill="#c98a4b" stroke="${wood}" stroke-width="2"/>${roof(50, 50, 72, 30)}
        <rect x="40" y="60" width="20" height="18" rx="9" fill="#3b2a14"/>
        <rect x="41" y="4" width="18" height="26" rx="4" fill="#92400e" stroke="${wood}" stroke-width="2"/>
        <circle cx="46" cy="13" r="2.6" fill="#fde68a"/><circle cx="54" cy="13" r="2.6" fill="#fde68a"/><path d="M45 21 h10" stroke="#fde68a" stroke-width="2.2" stroke-linecap="round"/>`;
    }
    return `<svg viewBox="0 0 100 90" aria-hidden="true" focusable="false"><ellipse cx="50" cy="82" rx="42" ry="6" fill="#000" opacity=".18"/>${body}</svg>`;
  }
};
