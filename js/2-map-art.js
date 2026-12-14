/* ==========================================================================
   [2. CARTE - ILLUSTRATION]
   Carte de l'île de Fenua (SVG) : village, lagon, biomes à venir, volcan.
   Données visuelles pures. Coordonnées dans un repère 360 x 520.
   ========================================================================== */
const MapArt = {
  W: 360,
  H: 520,

  // Position de chaque lieu (centre du bouton), en unités du repère
  spots: {
    village: { x: 82,  y: 450 },
    lagoon:  { x: 252, y: 388 },
    forest:  { x: 62,  y: 268 },
    plain:   { x: 288, y: 182 },
    arena:   { x: 168, y: 284 },
    volcano: { x: 180, y: 120 }
  },

  // Sur l'illustration 3D (img/carte/carte_ile.webp, même repère 360 x 520) : positions, sentiers, brume et fichiers d'icônes
  spotsImg: {
    village: { x: 110, y: 388 },
    lagoon:  { x: 233, y: 363 },
    forest:  { x: 92,  y: 236 },
    plain:   { x: 282, y: 192 },
    arena:   { x: 182, y: 270 },
    volcano: { x: 182, y: 127 }
  },
  ICON_FILE: { village: 'lieu_village', lagoon: 'lieu_lagon', forest: 'lieu_foret', plain: 'lieu_plaine', arena: 'lieu_arene', volcano: 'lieu_volcan' },
  FOG: { forest: { x: 92, y: 236, w: 168 }, plain: { x: 282, y: 192, w: 160 }, volcano: { x: 182, y: 127, w: 190 } }, // brume de Mana sur les zones fermées (centre, largeur)

  // Tracés des 6 sentiers (même ordre que LIT : le sentier est doré quand ce lieu est ouvert)
  PATHS: ['M82 450 C140 456 205 436 252 388', 'M252 388 C346 340 112 334 138 258', 'M138 258 C152 208 218 196 192 140', 'M192 140 C186 136 182 128 180 120', 'M138 258 C112 252 86 258 62 268', 'M192 140 C226 146 262 158 288 182'],
  PATHS_IMG: ['M110 388 C150 396 200 388 233 363', 'M233 363 C225 330 205 300 182 270', 'M182 270 C165 230 190 190 175 157', 'M175 157 C176 145 179 135 182 127', 'M182 270 C150 262 120 250 92 236', 'M175 157 C220 158 262 170 282 192'],
  LIT: ['lagoon', 'forest', 'plain', 'volcano', 'forest', 'plain'],

  // Sentiers : « lit » = sentier ouvert (doré), sinon pointillé discret. img : tracés adaptés à l'illustration 3D
  trails(open, img) {
    const t = (img ? this.PATHS_IMG : this.PATHS).map((d, i) => ({ d, lit: open[this.LIT[i]] }));
    return t.map(p => p.lit
      ? `<path d="${p.d}" fill="none" stroke="#fde68a" stroke-width="5" stroke-linecap="round" stroke-dasharray="1 9" opacity=".95"/>
         <path d="${p.d}" fill="none" stroke="#fbbf24" stroke-width="2" stroke-linecap="round" opacity=".5"/>`
      : `<path d="${p.d}" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-dasharray="2 9" opacity=".28"/>`).join('');
  },

  palm(x, y, s = 1) {
    return `<g transform="translate(${x} ${y}) scale(${s})"><path d="M0 0 Q3 -14 0 -26" stroke="#7c5a2e" stroke-width="3" fill="none"/>
      <path d="M0 -26 q-12 -8 -20 0 M0 -26 q12 -8 20 0 M0 -26 q-6 -14 -16 -14 M0 -26 q6 -14 16 -14" stroke="#22c55e" stroke-width="3.2" fill="none" stroke-linecap="round"/></g>`;
  },

  tree(x, y, r = 11) {
    return `<circle cx="${x}" cy="${y}" r="${r}" fill="#166534"/><circle cx="${x - 3}" cy="${y - 3}" r="${r * 0.55}" fill="#22c55e" opacity=".6"/>`;
  },

  // Carte : l'illustration 3D (si elle charge) recouvre le dessin SVG de repli, avec les sentiers dynamiques par-dessus.
  // Si l'image manque (onerror), la classe `no-img` du .map-wrap remet le dessin SVG, ses sentiers et ses positions.
  svg(open, color = '') {
    return `${this.baseSvg(open)}<img class="map-photo" src="img/carte/carte_ile.webp" alt="" draggable="false" decoding="async" onerror="this.closest('.map-wrap').classList.add('no-img')">${color}
      <svg class="map-svg map-trails" viewBox="0 0 ${this.W} ${this.H}" aria-hidden="true" focusable="false" xmlns="http://www.w3.org/2000/svg">${this.trails(open, true)}</svg>`;
  },

  baseSvg(open) {
    return `<svg class="map-svg map-svg-fb" viewBox="0 0 ${this.W} ${this.H}" role="img" aria-label="Carte de l'île de Fenua : le labo, le lagon et la caldeira" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="ma-sea" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#06222e"/><stop offset="1" stop-color="#0a4a5a"/></linearGradient>
        <linearGradient id="ma-land" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2b4a3a"/><stop offset="1" stop-color="#1f6b4a"/></linearGradient>
        <radialGradient id="ma-glow"><stop offset="0" stop-color="#e0f7ff"/><stop offset=".4" stop-color="#38bdf8" stop-opacity=".55"/><stop offset="1" stop-color="#38bdf8" stop-opacity="0"/></radialGradient>
        <radialGradient id="ma-lava"><stop offset="0" stop-color="#fb923c"/><stop offset="1" stop-color="#fb923c" stop-opacity="0"/></radialGradient>
      </defs>
      <rect width="${this.W}" height="${this.H}" fill="url(#ma-sea)"/>
      <g fill="none" stroke="#7dd3fc" stroke-width="1.5" opacity=".18" stroke-linecap="round">
        <path d="M14 60 q14 -8 28 0 t28 0"/><path d="M290 40 q14 -8 28 0 t28 0"/><path d="M12 200 q14 -8 28 0 t28 0"/>
        <path d="M300 120 q14 -8 28 0 t28 0"/><path d="M10 360 q14 -8 28 0 t28 0"/><path d="M296 470 q14 -8 28 0 t28 0"/>
      </g>
      <path d="M42 470 C18 400 52 340 42 282 C30 222 70 164 100 134 C118 66 148 28 180 22 C214 28 244 66 262 134 C300 172 336 232 326 300 C320 360 342 420 302 470 C240 506 102 510 42 470Z"
            fill="url(#ma-land)" stroke="#e7d9a8" stroke-width="5" stroke-linejoin="round"/>

      <path d="M112 156 L158 62 Q180 50 202 62 L248 156 Z" fill="#3a2f2f"/>
      <path d="M158 62 Q180 50 202 62 L196 80 Q180 72 164 80Z" fill="#524141"/>
      <ellipse cx="180" cy="60" rx="19" ry="6" fill="#ea580c"/>
      <circle cx="180" cy="58" r="26" fill="url(#ma-lava)" opacity=".7"/>
      <circle cx="180" cy="56" r="22" fill="url(#ma-glow)"/><circle cx="180" cy="57" r="3.5" fill="#fff"/>
      <g fill="#cbd5e1" opacity=".22"><circle cx="186" cy="40" r="8"/><circle cx="196" cy="28" r="10"/><circle cx="208" cy="18" r="12"/></g>

      <ellipse cx="252" cy="392" rx="64" ry="42" fill="#0e7490" stroke="#e7d9a8" stroke-width="4"/>
      <ellipse cx="252" cy="392" rx="46" ry="28" fill="#14b8a6" opacity=".55"/>
      <g fill="#a5f3fc" opacity=".8"><circle cx="222" cy="384" r="2"/><circle cx="270" cy="402" r="2.2"/><circle cx="284" cy="380" r="1.8"/><circle cx="240" cy="408" r="1.6"/></g>

      ${this.tree(40, 232, 10)}${this.tree(32, 262, 12)}${this.tree(44, 296, 10)}${this.tree(88, 296, 11)}${this.tree(96, 238, 9)}${this.tree(78, 322, 9)}
      <g><path d="M262 214 q18 -10 34 -2 q16 8 22 24 q-20 6 -40 -2 q-18 -6 -16 -20Z" fill="#4b5563"/>
         <path d="M270 222 l8 6 l-4 8 M300 232 l-6 6" stroke="#f97316" stroke-width="2" fill="none" stroke-linecap="round"/></g>
      ${this.palm(40, 440, 1)}${this.palm(318, 438, 0.9)}${this.palm(318, 322, 0.85)}${this.palm(30, 392, 0.8)}

      <circle cx="${this.spots.village.x}" cy="${this.spots.village.y}" r="34" fill="#e7d9a8" opacity=".35"/>
      <circle cx="${this.spots.forest.x}" cy="${this.spots.forest.y}" r="32" fill="#0b3d24" opacity=".35"/>
      <circle cx="${this.spots.plain.x}" cy="${this.spots.plain.y}" r="32" fill="#374151" opacity=".35"/>
      ${this.trails(open)}
    </svg>`;
  }
};
