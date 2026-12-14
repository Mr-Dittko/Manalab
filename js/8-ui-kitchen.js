/* ==========================================================================
   [8. UI - CUISINE DE TIKI]
   Section du Marché : choisir un type et une taille de groupe, puis doser deux ingrédients
   en mettant à l'échelle la recette de Tiki (proportionnalité : × ou ÷).
   Aucune règle ici : tout passe par GameEngine.kitchen*.
   ========================================================================== */
Object.assign(UI, {
  _kt: { type: 'Faune', n: 2, rid: -1, a: 0, b: 0, given: null, aid: false, result: null },

  // Remet la marmite à zéro : nouvelle recette (jamais deux fois la même de suite) ; dès GIVEN_FROM créatures,
  // Tiki a déjà versé un ingrédient (exact) et l'élève calcule l'autre
  _ktReset() {
    const kt = this._kt, K = CONFIG.KITCHEN;
    if (!GameEngine.kitchenGroupOpen(kt.type, kt.n)) kt.n = GameEngine.kitchenBestGroup(kt.type);
    kt.rid = GameEngine.kitchenPick(kt.type, kt.n);
    kt.a = 0; kt.b = 0; kt.given = null; kt.aid = false;
    if (kt.n >= K.GIVEN_FROM && kt.rid >= 0) { kt.given = Math.random() < 0.5 ? 'a' : 'b'; kt[kt.given] = GameEngine.kitchenNeeds(K.RECIPES[kt.type][kt.rid], kt.n)[kt.given]; }
  },

  // Tableau de proportionnalité du Carnet pour un ingrédient : créatures ↔ quantité.
  // `mode` : 'aid' (avec l'opération, résultat caché) | 'full' (tout est révélé)
  _ktTable(recipe, n, key, icon, mode) {
    const s = GameEngine.kitchenSchema(recipe, n, key, icon);
    if (!s) return '';
    const steps = MethodKit.proporSteps(s);
    return this.methodTableHtml(mode === 'aid' ? steps[0].bars[0] : steps[steps.length - 1].bars[0], {});
  },

  kitchenHtml() {
    const kt = this._kt, K = CONFIG.KITCHEN;
    if (!GameEngine.kitchenGroupOpen(kt.type, kt.n) && kt.n !== GameEngine.kitchenBestGroup(kt.type)) this._ktReset(); // le groupe choisi n'a plus assez de créatures affamées
    if (kt.rid < 0 || !K.RECIPES[kt.type][kt.rid] || !GameEngine.kitchenFits(K.RECIPES[kt.type][kt.rid], kt.n)) this._ktReset();
    const R = K.RECIPES[kt.type][kt.rid], I = KITCHEN_DATA.INGREDIENTS[kt.type];
    const targets = GameEngine.kitchenTargets(kt.type, kt.n), cost = (kt.a + kt.b) * GameEngine.kitchenUnitCost();
    const chips = (items, cur, act, off) => items.map(([v, label]) => `<button class="place-tab ${v === cur ? 'active' : ''}" data-action="market" data-do="${act}" data-id="${v}" ${off && off(v) ? 'disabled' : ''}>${label}</button>`).join('');
    const hungry = GameEngine.kitchenHungry(), canCook = targets.length > 0 && GameEngine.kitchenGroupOpen(kt.type, kt.n) && cost > 0;
    const stepper = (key, ing) => kt.given === key
      ? `<div class="kt-row given"><span class="kt-ing-name">${ing.icon} ${ing.name}</span><span><strong>🔒 ${kt[key]}</strong> <small>versé par Tiki</small></span></div>`
      : `<div class="kt-row"><span class="kt-ing-name">${ing.icon} ${ing.name}</span>
      <button class="stepper-btn" aria-label="Moins de ${ing.name}" data-action="market" data-do="kt-step" data-id="${key}" data-d="-1">−</button><strong>${kt[key]}</strong>
      <button class="stepper-btn" aria-label="Plus de ${ing.name}" data-action="market" data-do="kt-step" data-id="${key}" data-d="1">+</button></div>`;
    const sick = GameEngine.kitchenTargets(kt.type, 99);
    const pets = sick.length ? `<div class="kt-pets">${sick.slice(0, 8).map((sp, i) => { const e = Math.round(GameEngine.specimenEnergy(sp));
      return `<div class="kt-pet ${i < kt.n ? 'fed' : ''}" title="${SPECIES[sp.speciesId].name}"><div class="kt-pet-fig">${Art.species(sp.speciesId, sp.chromatic)}</div><div class="kt-pet-bar"><i style="width:${e}%"></i></div><small>⚡${e} %</small></div>`; }).join('')}</div>`
      : `<div class="kt-ok">✅ Aucune créature ${kt.type} n’a faim.</div>`;
    const aid = kt.aid ? `<div class="kt-aid">${['a', 'b'].filter(k => k !== kt.given).map(k => this._ktTable(R, kt.n, k, I[k].icon, 'aid')).join('')}</div>` : '';
    return `<div class="panel kitchen-panel" style="margin-top:12px;">
      <div class="kt-head"><div class="kt-title">🍳 Cuisine de Tiki</div>
        <div class="kt-sub">${hungry.length ? `⚡ ${hungry.length} créature${hungry.length > 1 ? 's ont' : ' a'} faim` : '✅ Tout le monde est en forme'} <small>(sous ${K.HUNGRY_BELOW} % d’énergie, elles frappent moins fort)</small></div></div>
      <div class="place-switch" style="display:flex;">${chips(KITCHEN_DATA_TYPES(), kt.type, 'kt-type')}</div>
      ${pets}
      <div class="kt-recipe"><div class="kt-recipe-h"><span>📜 Recette de Tiki</span><span class="kt-for">pour ${R.base} créatures</span><button class="btn btn-sm btn-ghost kt-dice" data-action="market" data-do="kt-other" aria-label="Autre recette">🎲 Autre</button></div>
        <div class="kt-recipe-body"><span class="kt-chip">${I.a.icon} <b>${R.a}</b> <small>${I.a.name}</small></span><span class="kt-plus">+</span><span class="kt-chip">${I.b.icon} <b>${R.b}</b> <small>${I.b.name}</small></span></div></div>
      <div class="kt-step-h">👥 Combien de créatures nourris-tu ?</div>
      <div class="place-switch kt-groups" style="display:flex;">${chips(K.GROUPS.map(g => [g, String(g)]), kt.n, 'kt-n', g => !GameEngine.kitchenGroupOpen(kt.type, g))}</div>
      <div class="kt-step-h">🧮 Dose pour ${kt.n} créatures <small>(${String(GameEngine.kitchenUnitCost()).replace('.', ',')} ✦ la pièce · un seul essai)</small></div>
      ${stepper('a', I.a)}${stepper('b', I.b)}
      ${aid}
      <details class="kt-how"><summary>📖 Comment calculer ?</summary>Compare le nombre de créatures de la recette et le nombre que tu nourris : c’est le <strong>coefficient</strong> (plus de créatures : on multiplie ; moins : on divise). Applique-le à chaque ingrédient. 🧠 En tête : coupe en dizaines et unités (7 × 34 = 7 × 30 + 7 × 4).</details>
      <div class="kt-actions">${kt.aid ? '' : '<button class="btn btn-sm btn-ghost" data-action="market" data-do="kt-aid">💡 Aide : le tableau</button>'}
        <button class="btn btn-lg ${canCook && state.shards >= cost ? 'btn-gold' : 'btn-ghost'}" ${canCook ? '' : 'disabled'} data-action="market" data-do="kt-cook">🍳 Cuisiner <small>−${Utils.formatNum(cost)} ✦</small></button></div>
    </div>`;
  },

  // Résultat d'une cuisson : fenêtre animée (créatures revigorées, jauge d'énergie qui monte), calcul détaillé replié
  showKitchenResult(r) {
    const I = KITCHEN_DATA.INGREDIENTS[this._kt.type], perfect = r.quality >= 1;
    const pets = (r.fedList || []).map((p, i) => `<div class="kf-pet" style="--d:${i * 0.18}s"><div class="kf-fig">${Art.species(p.speciesId, p.chromatic)}<span class="kf-spark s1">✨</span><span class="kf-spark s2">💚</span><span class="kf-spark s3">✨</span></div>
      <div class="kf-bar"><i style="--from:${p.from}%;--to:${p.to}%;width:${p.to}%"></i></div><small>⚡ ${p.from} → <strong>${p.to} %</strong></small></div>`).join('');
    this.openModal(`<div class="kf-box${perfect ? ' perfect' : ''}">
      <h2>${perfect ? '🌟 Ration parfaite !' : '🍲 Bon appétit !'}</h2>
      <p class="kf-sub">${perfect ? 'Dosage exact : énergie au maximum !' : `Dosage juste à ${Math.round(r.quality * 100)} % : énergie +${r.restore} %.`}</p>
      <div class="kf-pets">${pets}</div>
      <p class="kf-need">Il fallait <strong>${r.need.a} ${I.a.icon}</strong> et <strong>${r.need.b} ${I.b.icon}</strong>.</p>
      <details class="kf-calc"><summary>📖 Voir le calcul</summary>${this._ktExplainHtml(r, I)}${['a', 'b'].map(k => this._ktTable(r.recipe, r.n, k, I[k].icon, 'full')).join('')}</details>
      <button id="kf-ok" class="btn btn-primary" style="width:100%;margin-top:10px;">Super !</button></div>`);
    const b = document.getElementById('kf-ok'); if (b) b.addEventListener('click', () => this.closeModal());
  },

  // Explication pas à pas du dosage (après la cuisson) : coefficient entre les deux groupes, puis chaque ingrédient, avec astuces de tête
  _ktExplainHtml(r, I) {
    const rr = r.recipe, n = r.n, up = n > rr.base, f = this._ktFmt, coef = up ? n / rr.base : rr.base / n, tip = (k) => {
      return up ? Utils.mentalMul(rr[k], coef) : Utils.mentalDiv(rr[k], coef);
    };
    const line = k => `${I[k].icon} ${I[k].name} : ${rr[k]} ${up ? '×' : '÷'} ${f(coef)} = <strong>${r.need[k]}</strong>.${tip(k)}`;
    return `<div class="why-box">📖 <strong>Explication de Tiki</strong><br>
      1️⃣ La recette est pour ${rr.base} créatures, tu en nourris ${n}. ${up ? `${n} ÷ ${rr.base} = ${f(coef)} : il y a ${f(coef)} fois plus de créatures, donc ${f(coef)} fois plus de chaque ingrédient (on multiplie).` : `${rr.base} ÷ ${n} = ${f(coef)} : il y a ${f(coef)} fois moins de créatures, donc ${f(coef)} fois moins de chaque ingrédient (on divise).`}<br>
      2️⃣ ${line('a')}<br>3️⃣ ${line('b')}<br>
      ✅ On applique <strong>le même coefficient</strong> à tout : c’est la proportionnalité.</div>`;
  },

  _ktFmt(v) { return String(Math.round(v * 100) / 100).replace('.', ','); },

  kitchenAction(d) {
    const kt = this._kt, K = CONFIG.KITCHEN;
    if (d.do === 'kt-type') { kt.type = d.id; kt.result = null; kt.n = GameEngine.kitchenBestGroup(kt.type); this._ktReset(); }
    else if (d.do === 'kt-n') { kt.n = Number(d.id); kt.result = null; this._ktReset(); }
    else if (d.do === 'kt-other') { kt.result = null; this._ktReset(); }
    else if (d.do === 'kt-aid') kt.aid = true;
    else if (d.do === 'kt-step') { if (kt.given !== d.id) kt[d.id] = Math.max(0, Math.min(K.MAX_QTY, kt[d.id] + Number(d.d))); }
    else if (d.do === 'kt-cook') {
      const n = kt.n;
      kt.result = GameEngine.kitchenCook(kt.type, n, kt.a, kt.b, kt.rid, { given: kt.given, aid: kt.aid });
      if (kt.result.ok) { kt.result.n = n; AudioFX.play('correct'); this._ktReset(); const res = kt.result; kt.result = null; this.renderMarket(); this.showKitchenResult(res); return; }
      if (kt.result && !kt.result.ok) { this.showToast(kt.result.msg, 'cyan'); kt.result = null; }
    }
    this.renderMarket();
  }
});
const KITCHEN_DATA_TYPES = () => MARKET_DATA.TYPES.map(t => [t, `${ARENA_DATA.TYPE_ICON[t]} ${t}`]);
