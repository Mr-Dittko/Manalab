/* ==========================================================================
   [8. UI - FUSIONS : chances affichées & fusion croisée (hybrides)]
   Étend UI (Object.assign). Aucune logique de jeu : tout passe par GameEngine.
   ========================================================================== */
Object.assign(UI, {
  // Étiquette « 🦀 Crabe · Faune » d'une espèce
  familyTag(def) { const f = FAMILIES[def.family]; return f ? `${f.icon} ${f.name} · ${def.type}` : def.type; },

  // ★★☆ : étoiles d'une créature (1 à 3), lisible aussi par les lecteurs d'écran
  starsHtml(n) {
    const max = CONFIG.STARS.MAX, k = Math.min(max, Math.max(1, n | 0 || 1));
    return `<span class="stars s${k}" aria-label="${k} étoile${k > 1 ? 's' : ''} sur ${max}">${'★'.repeat(k)}${'☆'.repeat(max - k)}</span>`;
  },

  // Étoiles d'un combattant d'Arène : seulement pour tes créatures (les ennemis n'en ont pas)
  unitStars(u) { return u && (u.uid || u.foe) ? ` ${this.starsHtml(u.stars)}` : ''; },

  // Ligne « chances » d'une fusion simple pour des créatures à `stars` étoiles :
  // moins de 3★ → même créature, 1 étoile de plus ; 3★ → rareté supérieure (forme finale : explication + recyclage, % d'un œuf à calculer)
  fusionOddsHtml(def, stars = CONFIG.STARS.MAX) {
    const fp = GameEngine.fusionPool(def), M = CONFIG.STARS;
    if (stars < M.MAX) {
      const up = n => Math.round((GameEngine.starsMult('prod', n) - 1) * 100), upP = n => Math.round((GameEngine.starsMult('power', n) - 1) * 100);
      const recycle = fp.final ? this._recycleHtml(def) : '';
      return `<div class="fusion-odds">🌟 Résultat : le <strong>même ${def.name}</strong> avec une étoile de plus : ${this.starsHtml(stars)} → ${this.starsHtml(stars + 1)}<br>
        <small>+${up(stars + 1)} % de production et +${upP(stars + 1)} % de puissance d’Arène par rapport à 1★.</small></div>${recycle}`;
    }
    if (fp.final) {
      return `<div class="fusion-odds blocked">⭐ <strong>Forme finale</strong> de sa famille (${this.familyTag(def)}) : pas de fusion de rareté.</div>${this._recycleHtml(def)}`;
    }
    if (!fp.pool.length) return `<div class="fusion-odds blocked">🔒 Le résultat se trouve dans une zone encore fermée.</div>`;
    const odds = GameEngine.fusionOdds(fp.pool);
    const dex = id => state.manadex[id] && state.manadex[id].discovered;
    return `<div class="fusion-odds">🎲 Résultat (${this.familyTag(def)}) : ${odds.map(o => `<strong>${dex(o.def.id) ? o.def.name : '???'}</strong> ${o.pct} %`).join(' • ')}</div>`;
  },

  // Recyclage d'une forme finale : explication + bouton (le moins étoilé part en premier)
  _recycleHtml(def) {
    const R = GameEngine.recycleInfo(def), n = GameEngine.recyclableCount(def.id);
    return `<div class="fusion-odds">🌿 Relâcher dans la nature : <strong>${R.pct} %</strong> du prix d’un œuf de la zone (${R.eggCost} ✦) versés en subvention de recherche. Calcule juste : <strong>+${CONFIG.RECYCLE.BONUS_PCT} %</strong> d’Éclats !</div>
        <button class="btn btn-ghost" data-action="recycle" data-species="${def.id}" ${n ? '' : 'disabled'}>🌿 Relâcher 1 doublon (calcul du %)</button>
        ${n ? '' : '<small style="color:var(--text-muted);">Il faut un doublon non chromatique (le dernier exemplaire est gardé).</small>'}`;
  },

  // Fusion simple impossible pour un groupe (créatures identiques à `stars` étoiles) : jamais bloqué sous 3★ ; à 3★ forme finale ou zone fermée
  fusionBlocked(def, stars = CONFIG.STARS.MAX) {
    if (stars < CONFIG.STARS.MAX) return false;
    const fp = GameEngine.fusionPool(def);
    return fp.final || fp.pool.length === 0;
  },

  openCrossFusionModal(recipeId, mode) {
    const r = FUSION_RECIPES.find(x => x.id === recipeId);
    if (!r) return;
    const chanceText = mode === 'safe' ? '100 % (Sécurisée)' : '65 % de réussite / 35 % de perte';
    const res = GameEngine.executeCrossFusion(recipeId, mode);
    if (!res.ok) { this.showToast(res.msg, 'danger'); this.renderDirty(); return; }
    this.fusionLabScene({ a: r.a, b: r.b, title: '🧪 Croisement en cours…', sub: `${SPECIES[r.a].name} + ${SPECIES[r.b].name} • Probabilité : <strong>${chanceText}</strong>`, success: res.success }, () => {
      if (res.success) {
        this.showSpecimenRevealModal(
          { speciesDef: res.newDef, rarity: res.targetRarity, chromatic: res.chromatic, isNewDiscovery: res.isNewDiscovery, autoPlacedEnc: null },
          '🧪 HYBRIDE CRÉÉ !');
      } else {
        this.openModal(`
          <div style="text-align:center;">
            <h2 style="color:var(--accent-danger);margin-bottom:8px;">💥 Croisement Instable (35 %)</h2>
            <p style="font-size:0.88rem;color:var(--text-muted);margin-bottom:14px;">
              Le mélange a échoué : un <strong>${res.lostDef.name}</strong> s’est dissous dans le Mana, l'autre est revenu en réserve.</p>
            <button id="btn-fuse-fail-ok" class="btn btn-primary" style="width:100%;">Compris</button>
          </div>`);
        document.getElementById('btn-fuse-fail-ok').addEventListener('click', () => { this.closeModal(); this.renderDirty(); });
      }
    });
  },

  // Mini-scène de fusion : les deux créatures apparaissent dans les cuves du labo (2 seulement, même pour une fusion à 3), scintillent,
  // l'énergie converge vers le cristal, un éclair blanc, puis le résultat. `res` est connu d'avance (le moteur a déjà tranché) : un échec fait craquer une cuve.
  // a, b : ids d'espèces ; onDone() ouvre l'écran de résultat. Toucher la scène passe l'animation.
  fusionLabScene({ a, b, title, sub, success }, onDone) {
    const vat = (id, side) => `<div class="fh-vat ${side}"><span class="fx-hide">${Art.species(id, false)}</span></div>`;
    this.openModal(`<div style="text-align:center;">
      <h2 style="margin-bottom:2px;">${title}</h2><p style="font-size:0.8rem;color:var(--text-muted);margin:0 0 6px;">${sub}</p>
      <div class="fx-lab" id="fx-lab"><img class="ah-bg" src="img/fusion/fusion_labo.webp" alt="" draggable="false" onerror="this.remove()">
        <div class="fh-stage">${vat(a, 'a')}<span class="fh-plus">＋</span>${vat(b, 'b')}<div class="fx-core"></div></div>
        <div class="fx-flash"></div><div class="fx-say" id="fx-say">Préparation…</div></div>
      <div style="font-size:0.7rem;color:var(--text-muted);margin-top:4px;">Touche la scène pour passer ⏩</div></div>`);
    const lab = document.getElementById('fx-lab'); this._fhFit(lab);
    AudioFX.play('fuse_charge');
    const reduced = this._asReduced && this._asReduced(), say = t => { const e = document.getElementById('fx-say'); if (e) e.textContent = t; };
    const vats = [...lab.querySelectorAll('.fh-vat')];
    const sparks = (v, n) => { for (let i = 0; i < n; i++) { const e = document.createElement('i'); e.className = 'fx-sp'; e.textContent = ['✨', '✦', '💠'][i % 3];
      e.style.cssText = `left:${10 + Math.random() * 80}%;--dx:${(Math.random() - 0.5) * 40}px;animation-delay:${i * 90}ms`; v.appendChild(e); setTimeout(() => e.remove(), 1600 + i * 90); } };
    let ended = false; const timers = [];
    const at = (ms, fn) => timers.push(setTimeout(() => { if (!ended) fn(); }, reduced ? Math.min(ms, 700) : ms));
    const end = () => { if (ended) return; ended = true; timers.forEach(clearTimeout); onDone(); };
    at(250, () => { vats[0].classList.add('fx-in'); sparks(vats[0], 5); say('Première créature…'); });
    at(850, () => { vats[1].classList.add('fx-in'); sparks(vats[1], 5); say('Seconde créature…'); });
    at(1500, () => { lab.classList.add('fx-charge'); sparks(vats[0], 6); sparks(vats[1], 6); say('Les gènes de Mana se mélangent…'); });
    at(2300, () => { lab.classList.add(success ? 'fx-merge' : 'fx-unstable'); say(success ? '⚡ Fusion !' : '⚠️ Instable !'); });
    at(2950, () => { lab.classList.add('fx-white'); });
    at(3300, end);
    lab.addEventListener('click', end);
  }
});
