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
      ? `<div class="kt-row given"><span>${ing.icon} ${ing.name}</span><span><strong>🔒 ${kt[key]}</strong> <small>déjà versé par Tiki</small></span></div>`
      : `<div class="kt-row"><span>${ing.icon} ${ing.name}</span>
      <button class="stepper-btn" data-action="market" data-do="kt-step" data-id="${key}" data-d="-1">−</button><strong>${kt[key]}</strong>
      <button class="stepper-btn" data-action="market" data-do="kt-step" data-id="${key}" data-d="1">+</button></div>`;
    const r = kt.result;
    let res = '';
    if (r && !r.ok) res = `<div class="why-box">${r.msg}</div>`;
    else if (r) {
      const rr = r.recipe, tables = ['a', 'b'].map(k => this._ktTable(rr, r.n, k, I[k].icon, 'full')).join('');
      res = `<div class="why-box">${r.quality >= 1 ? '🌟 Ration parfaite !' : `🍲 Qualité du dosage : ${Math.round(r.quality * 100)} %.`} Énergie +${r.restore} % pour ${r.fed.join(', ')}.<br>
        Il fallait <strong>${r.need.a} ${I.a.icon}</strong> et <strong>${r.need.b} ${I.b.icon}</strong> : la recette est pour ${rr.base} créatures (${rr.a} et ${rr.b}), donc ${r.n > rr.base ? `× ${this._ktFmt(r.n / rr.base)}` : `÷ ${this._ktFmt(rr.base / r.n)}`} pour ${r.n} créatures.</div>${this._ktExplainHtml(r, I)}${tables}`;
    }
    const aid = kt.aid ? ['a', 'b'].filter(k => k !== kt.given).map(k => this._ktTable(R, kt.n, k, I[k].icon, 'aid')).join('') : '';
    return `<div class="panel kitchen-panel" style="margin-top:12px;">
      <div class="panel-header"><div><div class="panel-title">🍳 Cuisine</div></div></div>
      <div class="mk-note">${hungry.length ? `⚡ ${hungry.length} créature${hungry.length > 1 ? 's ont' : ' a'} faim (moins de ${K.HUNGRY_BELOW} % d’énergie) : une créature fatiguée frappe moins fort.` : '✅ Toutes tes créatures sont en forme.'}</div>
      <div class="place-switch" style="display:flex;">${chips(KITCHEN_DATA_TYPES(), kt.type, 'kt-type')}</div>
      <div class="arena-stats kt-recipe"><div>📜 <strong>Recette de Tiki</strong> pour <strong>${R.base} créatures</strong> : ${R.a} ${I.a.icon} ${I.a.name} + ${R.b} ${I.b.icon} ${I.b.name}.
        <button class="btn btn-sm btn-ghost" data-action="market" data-do="kt-other">🎲 Autre recette</button></div></div>
      <div class="arena-h">Combien de créatures nourrir ? <small>(un groupe n’est proposé que s’il est complet)</small></div>
      <div class="place-switch kt-groups" style="display:flex;">${chips(K.GROUPS.map(g => [g, String(g)]), kt.n, 'kt-n', g => !GameEngine.kitchenGroupOpen(kt.type, g))}</div>
      <div class="arena-h">Ingrédients (${String(GameEngine.kitchenUnitCost()).replace('.', ',')} ✦ pièce) <small>— un seul essai : ce qui est versé est perdu</small></div>
      ${stepper('a', I.a)}${stepper('b', I.b)}
      ${aid}
      <details class="mk-note"><summary>📖 Comment calculer ?</summary>1) Compare le nombre de créatures de la recette et le nombre que tu nourris : calcule le <strong>coefficient</strong> (plus de créatures : on multiplie ; moins : on divise). 2) Applique ce même coefficient à chaque ingrédient. 🧠 En tête : coupe en dizaines et unités (ex. 7 × 34 = 7 × 30 + 7 × 4).</details>
      <div class="arena-actions">${kt.aid ? '' : '<button class="btn btn-sm btn-ghost" data-action="market" data-do="kt-aid">💡 Aide de Tiki : le tableau</button>'}</div>
      <div class="mk-note">Créatures ${kt.type} qui ont besoin de manger : ${targets.length ? targets.map(sp => `${SPECIES[sp.speciesId].name} ⚡${Math.round(GameEngine.specimenEnergy(sp))} %`).join(', ') : 'aucune pour le moment'}.</div>
      <div class="arena-actions"><button class="btn ${canCook && state.shards >= cost ? 'btn-gold' : 'btn-ghost'}" ${canCook ? '' : 'disabled'} data-action="market" data-do="kt-cook">🍳 Cuisiner (−${Utils.formatNum(cost)} ✦)</button></div>
      ${res}</div>`;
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
      if (kt.result.ok) { kt.result.n = n; AudioFX.play('correct'); this._ktReset(); }
    }
    this.renderMarket();
  }
});
const KITCHEN_DATA_TYPES = () => MARKET_DATA.TYPES.map(t => [t, `${ARENA_DATA.TYPE_ICON[t]} ${t}`]);
