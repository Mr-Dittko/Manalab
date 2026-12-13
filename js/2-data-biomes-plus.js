/* ==========================================================================
   [2. DATA - ART DE REPLI DES ESPÈCES « PLANCHES » (build 212)]
   Petits SVG de secours des 10 espèces ajoutées avec leurs images 3D (Forêt/Plaine) : affichés seulement si l'image manque.
   Données visuelles pures (aucune logique). Fusionnées dans EXTRA_SPECIES_ART (chargé avant : 2-data-biomes.js).
   ========================================================================== */
Object.assign(EXTRA_SPECIES_ART, {
  oura_fluorescent: `
      <ellipse cx="50" cy="80" rx="30" ry="5" fill="rgba(0,0,0,0.3)"/>
      <path d="M22 54 Q34 40 50 46 Q60 50 66 58 L80 52 L76 64 Q62 68 50 64 Q34 66 22 54Z" fill="#a5f3fc" stroke="#e0f2fe" stroke-width="2.4" stroke-linejoin="round"/>
      <path d="M30 56 Q44 50 58 58" stroke="#2ef2e0" stroke-width="2.4" fill="none" stroke-linecap="round"/>
      <path d="M26 50 Q14 38 8 40 M28 52 Q12 48 6 54" stroke="#67e8f9" stroke-width="2" fill="none" stroke-linecap="round"/>
      <circle cx="30" cy="52" r="3.6" fill="#fff"/><circle cx="30.8" cy="52.2" r="1.9" fill="#0c4a6e"/>
      <circle cx="68" cy="30" r="3" fill="#bae6fd"/><circle cx="76" cy="38" r="2" fill="#bae6fd"/><circle cx="58" cy="26" r="2.4" fill="#e0f2fe"/>`,
  gingembre_guerisseur: `
      <ellipse cx="50" cy="82" rx="24" ry="5" fill="rgba(0,0,0,0.3)"/>
      <path d="M28 70 Q24 54 36 52 Q40 44 52 46 Q64 44 68 54 Q78 58 72 70 Q60 80 40 78Z" fill="#e6c78a" stroke="#fef3c7" stroke-width="2.6" stroke-linejoin="round"/>
      <path d="M44 20 Q50 8 56 20 Q52 34 50 38 Q48 34 44 20Z" fill="#e11d48" stroke="#fda4af" stroke-width="2"/>
      <path d="M38 36 Q26 26 22 30 Q28 40 40 42Z M62 36 Q74 26 78 30 Q72 40 60 42Z" fill="#22c55e" stroke="#bbf7d0" stroke-width="2"/>
      <circle cx="42" cy="58" r="3" fill="#3f2a06"/><circle cx="60" cy="58" r="3" fill="#3f2a06"/>
      <path d="M46 64 Q51 68 56 64" stroke="#3f2a06" stroke-width="2" fill="none" stroke-linecap="round"/>
      <path d="M72 54 L84 46" stroke="#e6c78a" stroke-width="5" stroke-linecap="round"/><circle cx="86" cy="42" r="6" fill="#4ade80" stroke="#dcfce7" stroke-width="2"/>`,
  opuhi_sucre: `
      <ellipse cx="50" cy="82" rx="30" ry="5" fill="rgba(0,0,0,0.3)"/>
      <path d="M10 72 Q28 52 46 70 Q30 80 10 72Z M90 72 Q72 52 54 70 Q70 80 90 72Z" fill="#16a34a" stroke="#86efac" stroke-width="2.2"/>
      <path d="M50 22 L60 38 L72 40 L66 54 L70 66 Q50 78 30 66 L34 54 L28 40 L40 38Z" fill="#f472b6" stroke="#fbcfe8" stroke-width="2.4" stroke-linejoin="round"/>
      <circle cx="44" cy="52" r="3.4" fill="#fff"/><circle cx="56" cy="52" r="3.4" fill="#fff"/><circle cx="44.6" cy="52.4" r="1.8" fill="#4c1d95"/><circle cx="56.6" cy="52.4" r="1.8" fill="#4c1d95"/>
      <path d="M72 44 Q80 52 76 64" stroke="#fbbf24" stroke-width="4" fill="none" stroke-linecap="round"/><circle cx="76" cy="68" r="3.6" fill="#fbbf24"/>`,
  papayer_nacre: `
      <ellipse cx="50" cy="84" rx="22" ry="5" fill="rgba(0,0,0,0.3)"/>
      <path d="M44 82 Q42 60 46 40 L56 40 Q60 60 58 82Z" fill="#a16207" stroke="#fde68a" stroke-width="2.4"/>
      <path d="M50 38 Q24 40 14 28 Q30 14 50 26 Q70 14 86 28 Q76 40 50 38Z" fill="#22c55e" stroke="#bbf7d0" stroke-width="2.4" stroke-linejoin="round"/>
      <ellipse cx="42" cy="48" rx="7" ry="10" fill="#fbcfe8" stroke="#fff" stroke-width="2"/><ellipse cx="60" cy="50" rx="7" ry="10" fill="#fde68a" stroke="#fff" stroke-width="2"/>
      <circle cx="47" cy="62" r="2.6" fill="#3f2a06"/><circle cx="55" cy="62" r="2.6" fill="#3f2a06"/><path d="M48 68 Q51 71 54 68" stroke="#3f2a06" stroke-width="1.8" fill="none" stroke-linecap="round"/>`,
  uru_colossal: `
      <ellipse cx="50" cy="86" rx="30" ry="5" fill="rgba(0,0,0,0.3)"/>
      <path d="M34 50 Q50 40 66 50 L70 78 L58 82 L54 66 L46 66 L42 82 L30 78Z" fill="#78350f" stroke="#fcd34d" stroke-width="2.4" stroke-linejoin="round"/>
      <circle cx="22" cy="62" r="13" fill="#bef264" stroke="#ecfccb" stroke-width="2.4"/><circle cx="78" cy="62" r="13" fill="#bef264" stroke="#ecfccb" stroke-width="2.4"/>
      <path d="M34 36 Q40 14 50 18 Q60 14 66 36 Q50 44 34 36Z" fill="#22c55e" stroke="#bbf7d0" stroke-width="2.4" stroke-linejoin="round"/>
      <polygon points="50,48 55,56 50,64 45,56" fill="#2ef2e0" stroke="#fff" stroke-width="1.4"/><circle cx="43" cy="38" r="2.4" fill="#2ef2e0"/><circle cx="57" cy="38" r="2.4" fill="#2ef2e0"/>`,
  puhi_millenaire: `
      <ellipse cx="50" cy="86" rx="32" ry="5" fill="rgba(0,0,0,0.3)"/>
      <path d="M26 80 Q8 64 30 56 Q54 48 40 36 Q30 24 52 20 Q74 18 70 34" stroke="#16a34a" stroke-width="13" fill="none" stroke-linecap="round"/>
      <path d="M26 80 Q8 64 30 56 Q54 48 40 36 Q30 24 52 20 Q74 18 70 34" stroke="#fde68a" stroke-width="2.4" fill="none" stroke-linecap="round" stroke-dasharray="3 7"/>
      <ellipse cx="74" cy="32" rx="12" ry="8" fill="#15803d" stroke="#bbf7d0" stroke-width="2.4"/>
      <circle cx="78" cy="30" r="3" fill="#fff"/><circle cx="79" cy="30" r="1.6" fill="#0e7490"/>
      <polygon points="60,20 64,8 68,20" fill="#67e8f9" stroke="#fff" stroke-width="1.6"/><polygon points="68,22 74,10 76,22" fill="#2ef2e0" stroke="#fff" stroke-width="1.6"/>`,
  vi_lunaire: `
      <ellipse cx="50" cy="86" rx="24" ry="5" fill="rgba(0,0,0,0.3)"/>
      <path d="M44 84 Q42 62 46 48 L56 48 Q60 62 58 84Z" fill="#6b4f3a" stroke="#d6bfa6" stroke-width="2.4"/>
      <circle cx="30" cy="36" r="16" fill="#4338ca" stroke="#a5b4fc" stroke-width="2.4"/><circle cx="52" cy="28" r="18" fill="#3730a3" stroke="#a5b4fc" stroke-width="2.4"/><circle cx="72" cy="38" r="15" fill="#4338ca" stroke="#a5b4fc" stroke-width="2.4"/>
      <path d="M62 8 Q76 6 82 18 Q72 12 62 16Z" fill="#fde68a" stroke="#fff7ed" stroke-width="1.6"/>
      <circle cx="34" cy="44" r="4.6" fill="#f59e0b" stroke="#fef3c7" stroke-width="1.6"/><circle cx="56" cy="40" r="4.6" fill="#fb923c" stroke="#fef3c7" stroke-width="1.6"/><circle cx="70" cy="48" r="4.6" fill="#f59e0b" stroke="#fef3c7" stroke-width="1.6"/>`,
  momoa_cube: `
      <ellipse cx="50" cy="80" rx="28" ry="5" fill="rgba(0,0,0,0.3)"/>
      <path d="M72 52 L90 38 L88 66Z" fill="#7dd3fc" stroke="#e0f2fe" stroke-width="2.2" stroke-linejoin="round"/>
      <rect x="20" y="34" width="54" height="42" rx="12" fill="#e5e7eb" stroke="#fff" stroke-width="2.6"/>
      <path d="M20 54 H74 M44 34 V76" stroke="#eab308" stroke-width="2.2"/>
      <polygon points="40,32 46,20 52,32" fill="#2ef2e0" stroke="#fff" stroke-width="1.4"/>
      <circle cx="34" cy="52" r="5.6" fill="#fff"/><circle cx="35" cy="52.4" r="3" fill="#0c4a6e"/><path d="M26 64 Q32 68 38 64" stroke="#be185d" stroke-width="2" fill="none" stroke-linecap="round"/>`,
  puhi_rocailleux: `
      <ellipse cx="50" cy="86" rx="32" ry="5" fill="rgba(0,0,0,0.3)"/>
      <path d="M24 80 Q8 66 30 58 Q56 50 42 38 Q32 26 54 22 Q76 20 72 36" stroke="#475569" stroke-width="14" fill="none" stroke-linecap="round"/>
      <path d="M24 80 Q8 66 30 58 Q56 50 42 38 Q32 26 54 22 Q76 20 72 36" stroke="#2ef2e0" stroke-width="2.4" fill="none" stroke-linecap="round" stroke-dasharray="4 6"/>
      <ellipse cx="76" cy="34" rx="12" ry="8" fill="#334155" stroke="#94a3b8" stroke-width="2.4"/>
      <circle cx="80" cy="32" r="3" fill="#fff"/><circle cx="81" cy="32" r="1.6" fill="#0891b2"/>
      <path d="M40 60 L40 78 M44 62 L44 78" stroke="#bae6fd" stroke-width="3" stroke-linecap="round"/>`,
  fara_astral: `
      <ellipse cx="50" cy="86" rx="32" ry="5" fill="rgba(0,0,0,0.3)"/>
      <path d="M28 52 Q50 44 74 52 L72 74 L64 74 L62 64 L40 64 L38 74 L30 74Z" fill="#e5e7eb" stroke="#fff" stroke-width="2.4" stroke-linejoin="round"/>
      <path d="M28 52 Q14 40 20 28 Q32 34 34 46Z" fill="#e5e7eb" stroke="#fff" stroke-width="2.2"/>
      <path d="M30 48 Q38 20 54 24 Q70 22 78 46 Q54 36 30 48Z" fill="#65a30d" stroke="#d9f99d" stroke-width="2.4" stroke-linejoin="round"/>
      <path d="M40 34 Q50 26 64 34" stroke="#c4b5fd" stroke-width="3" fill="none" stroke-linecap="round"/>
      <circle cx="46" cy="52" r="5" fill="#fb923c" stroke="#fed7aa" stroke-width="1.8"/><circle cx="62" cy="50" r="5" fill="#fb923c" stroke="#fed7aa" stroke-width="1.8"/>
      <circle cx="22" cy="32" r="3" fill="#2ef2e0"/><circle cx="26" cy="38" r="1.6" fill="#fff"/><circle cx="84" cy="30" r="2.4" fill="#c4b5fd"/>`
});
