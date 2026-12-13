/* ==========================================================================
   [2. ART - IMAGES MATRICIELLES AVEC REPLI SVG]
   Point d'entrée unique pour afficher créatures, œufs, Gardien et Tiki.
   - Si l'image existe (liste IMAGES ci-dessous) : <img> WebP 3D.
   - Si elle manque ou ne charge pas (hors-ligne, fichier absent) : le SVG
     vectoriel historique (getSpeciesSVG, getEggSVG, getGuardianSVG, Mascot.svg).
   Pour ajouter une image : la déposer dans img/…, l'ajouter dans IMAGES et dans
   sw.js (FILES), puis incrémenter CACHE_NAME et CONFIG.BUILD.
   Zéro logique de jeu. Variante chromatique = filtre + anneau CSS (.art-wrap.chroma).
   ========================================================================== */
const Art = {
  // Fichiers disponibles. Ajouter ici les futures images (autres humeurs de Tiki, etc.).
  IMAGES: {
    species: ['tupa_corail', 'tiare_luciole', 'moo_sables', 'tupa_lave', 'tiare_volt', 'maito_neon',
      'honu_cristal', 'puhi_plasma', 'fai_eclipse', 'moo_celeste', 'tupa_solaire', 'tupa_diamant',
      'aito_vent', 'apetahi_aurore', 'auti_rubis', 'fei_braise', 'mape_racine', 'moa_ariki', 'omamao_ombre', 'otaha_tempete', 'puaa_herbe', 'tavake_comete', 'upe_mousse', 'vini_saphir',
      'tavake_magma', 'upe_frondaison', 'tiare_lanterne', 'maito_zephyr', 'veri_braise', 'veri_brasier', 'veri_magma', 'mao_lagon', 'mao_recif', 'mao_ariki', 'haari_mutant', 'haari_pousse', 'haari_ora', 'fee_ora', 'remu_limace', 'oura_fluorescent', 'gingembre_guerisseur', 'opuhi_sucre', 'papayer_nacre', 'uru_colossal', 'puhi_millenaire', 'vi_lunaire', 'momoa_cube', 'puhi_rocailleux', 'fara_astral'],   // hybrides (tavake_magma) et compagnons (9 stades)
    eggs: ['oeuf', 'oeuf_surcharge', 'oeuf_fissure1', 'oeuf_fissure2', 'oeuf_coquille', 'oeuf_veri', 'oeuf_mao', 'oeuf_haari'],   // + œufs de départ des compagnons
    scenes: ['tavake_magma', 'tupa_corail', 'tiare_luciole', 'moo_sables', 'tupa_lave', 'tiare_volt', 'maito_neon', 'honu_cristal', 'puhi_plasma', 'fai_eclipse', 'moo_celeste', 'tupa_solaire', 'tupa_diamant',
      'aito_vent', 'apetahi_aurore', 'auti_rubis', 'fei_braise', 'mape_racine', 'moa_ariki', 'omamao_ombre', 'otaha_tempete', 'puaa_herbe', 'tavake_comete', 'upe_mousse', 'vini_saphir', 'veri_braise', 'mao_lagon', 'haari_mutant', 'upe_frondaison', 'tiare_lanterne', 'maito_zephyr', 'remu_limace', 'oura_fluorescent', 'gingembre_guerisseur', 'opuhi_sucre', 'papayer_nacre', 'uru_colossal', 'puhi_millenaire', 'vi_lunaire', 'momoa_cube', 'puhi_rocailleux', 'fara_astral'],   // bannières 16:9 du ManaDex (<id>_scene.webp)
    mystery: ['veri_braise', 'mao_lagon', 'haari_mutant'],   // bannières « mystère » des compagnons : <id>_scene_s1.webp (stade 1) et _s2.webp (stade 2)
    boss: ['leviathan', 'banian', 'torea'],   // img/boss/<id>.webp (600×500) + <id>_scene.webp (bannière)
    guardian: ['gardien_alpha', 'gardien_alpha_calm', 'gardien_alpha_scene'],
    tiki: ['happy', 'celebrate', 'think', 'sad', 'point']   // tiki_<humeur>.webp ; l'humeur absente retombe sur « happy »
  },

  _wrap(kind, key, src, chromatic, fallbackId) {
    return `<span class="art-wrap${chromatic ? ' chroma' : ''}"><img class="art-img" src="${src}" alt="" draggable="false" decoding="async" data-art="${kind}" data-id="${fallbackId}" data-chroma="${chromatic ? 1 : 0}"></span>`;
  },

  // Version vectorielle (repli)
  vector(kind, id, chromatic) {
    if (kind === 'species') return getSpeciesSVG(id, chromatic);
    if (kind === 'egg') return CONFIG.COMPANION.EGGS.includes(id) ? getCompanionEggSVG(id) : getEggSVG(id === 'oeuf_surcharge');
    if (kind === 'guardian') return getGuardianSVG();
    if (kind === 'boss') return `<span class="art-wrap art-boss">${typeof getBossSVG === 'function' ? getBossSVG(id) : ''}</span>`;
    return Mascot.svg();
  },

  species(id, chromatic) {
    if (!this.IMAGES.species.includes(id)) return getSpeciesSVG(id, chromatic);
    return this._wrap('species', id, `img/creatures/${id}.webp`, !!chromatic, id);
  },

  // stage : '' | 'fissure1' | 'fissure2' | 'coquille' (œuf normal uniquement)
  egg(supercharged, stage) {
    const id = supercharged ? 'oeuf_surcharge' : (stage ? `oeuf_${stage}` : 'oeuf');
    return this._wrap('egg', id, `img/oeufs/${id}.webp`, false, id);
  },

  // Œuf de départ du compagnon : image 3D (img/oeufs/oeuf_<lignée>.webp) avec repli SVG
  companionEgg(id) {
    const file = 'oeuf_' + String(id).split('_')[0];
    if (!this.IMAGES.eggs.includes(file)) return `<span class="art-wrap">${getCompanionEggSVG(id)}</span>`;
    return this._wrap('egg', file, `img/oeufs/${file}.webp`, false, id);
  },

  guardian(calm) {
    const id = calm ? 'gardien_alpha_calm' : 'gardien_alpha';
    return this._wrap('guardian', 'gardien_alpha', `img/gardien/${id}.webp`, false, 'gardien_alpha');
  },

  // Étape d'incubation → image d'œuf (pct en %, ready = prêt à éclore)
  eggStage(pct, ready) {
    if (ready) return 'fissure2';
    return pct >= CONFIG.EGG_CRACK_PCT ? 'fissure1' : '';
  },

  // Bannière ManaDex (HTML vide si la créature n'en a pas)
  sceneUrl(id) {
    return this.IMAGES.scenes.includes(id) ? `img/creatures/${id}_scene.webp`
      : this.IMAGES.boss.includes(id) ? `img/boss/${id}_scene.webp`
      : id === 'gardien_alpha' ? 'img/gardien/gardien_alpha_scene.webp' : null;
  },
  scene(id) {
    const f = this.sceneUrl(id);
    return f ? `<img class="dex-scene" src="${f}" alt="" draggable="false" loading="lazy" decoding="async" onerror="this.remove()">` : '';
  },

  // Bannière d'un compagnon selon son stade (1, 2 ou 3) : aux stades 1 et 2 les évolutions suivantes restent cachées
  companionScene(firstId, stage) {
    if (stage >= 3 || !this.IMAGES.mystery.includes(firstId)) return this.scene(firstId);
    return `<img class="dex-scene" src="img/creatures/${firstId}_scene_s${stage}.webp" alt="" draggable="false" loading="lazy" decoding="async" onerror="this.remove()">`;
  },

  // Boss de biome (SVG) ; « final » / « guardian » = Gardien Alpha (image 3D + repli)
  boss(id) {
    if (id === 'final' || id === 'guardian') return this.guardian();
    if (this.IMAGES.boss.includes(id)) return this._wrap('boss', id, `img/boss/${id}.webp`, false, id);
    return this.vector('boss', id);
  },

  tikiSrc(mood) {
    const m = this.IMAGES.tiki.includes(mood) ? mood : 'happy';
    return `img/tiki/tiki_${m}.webp`;
  },

  tiki(mood = 'happy') {
    return this._wrap('tiki', 'tiki', this.tikiSrc(mood), false, 'tiki');
  },

  // Repli : remplace le conteneur de l'image par le SVG équivalent
  fallback(img) {
    const wrap = img.closest ? img.closest('.art-wrap') : null;
    if (!wrap) return;
    wrap.outerHTML = this.vector(img.dataset.art, img.dataset.id, img.dataset.chroma === '1');
  }
};

// Les erreurs de chargement ne « bullent » pas : écoute en phase de capture.
document.addEventListener('error', (e) => {
  const t = e.target;
  if (t && t.tagName === 'IMG' && t.dataset && t.dataset.art) Art.fallback(t);
}, true);
