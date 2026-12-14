/* ==========================================================================
   [2. DATA - AUTOMATISMES]
   Questions éclair pour les épreuves CHRONOMÉTRÉES (flash-quiz : récolte, stabilisation, accélération, concentration).
   Règles : un seul pas de calcul, résultat entier, énoncé court (≤ 60 caractères), réponse « de tête » en 3 à 6 secondes.
   Les questions de réflexion (plusieurs étapes, schémas, moyennes de 4 valeurs…) restent dans l'onglet Exercices, sans chrono.
   Chaque modèle garde sa catégorie (calcul | pourcentage | proba | stats | propor) : le bilan par compétence ne change pas.
   ========================================================================== */
Object.assign(ExerciseGenerators, {
  AUTO: [
    // --- calcul ---
    { grade: 1, cat: 'calcul', make(g) { const a = g._randInt(12, 49); return { prompt: `Double de ${a} ?`, val: 2 * a, explain: `2 × ${a} = ${2 * a}.${Utils.mentalDouble(a)}`, deltas: [-10, -2, -1, 1, 2, 10] }; } },
    { grade: 1, cat: 'calcul', make(g) { const h = g._randInt(8, 49); return { prompt: `Moitié de ${2 * h} ?`, val: h, explain: `${2 * h} ÷ 2 = ${h}.`, deltas: [-10, -5, -2, -1, 1, 2, 5, 10] }; } },
    { grade: 1, cat: 'calcul', make(g) { const a = g._randInt(3, 99); return { prompt: `${a} × 10 ?`, val: a * 10, explain: `× 10 : on décale d'un rang. ${a} × 10 = ${a * 10}.`, deltas: [-100, -10, 10, 100, a] }; } },
    { grade: 1, cat: 'calcul', make(g) { const a = g._randInt(3, 99); return { prompt: `${a * 10} ÷ 10 ?`, val: a, explain: `÷ 10 : on décale d'un rang. ${a * 10} ÷ 10 = ${a}.`, deltas: [-10, -1, 1, 10, a * 9] }; } },
    { grade: 1, cat: 'calcul', make(g) { const a = 5 * g._randInt(1, 19); return { prompt: `${a} + ? = 100`, val: 100 - a, explain: `100 − ${a} = ${100 - a}.${Utils.mentalComp(a)}`, deltas: [-10, -5, 5, 10, -20] }; } },
    { grade: 1, cat: 'calcul', make(g) { const a = g._randInt(3, 9), b = g._randInt(3, 9); return { prompt: `${a} × ${b} ?`, val: a * b, explain: `${a} × ${b} = ${a * b}.`, deltas: [-a, -b, a, b, 2, -2] }; } },
    { grade: 1, cat: 'calcul', make(g) { const x = g._randInt(1, 6), y = g._randInt(1, 3), u = g._randInt(1, 5), v = g._randInt(1, 4), a = 10 * x + u, b = 10 * y + v; return { prompt: `${a} + ${b} ?`, val: a + b, explain: `${a} + ${b} = ${a + b}.${Utils.mentalAdd(a, b)}`, deltas: [-10, -1, 1, 10, 2] }; } },
    // --- pourcentage (repères : 50 %, 10 %, 25 %, fractions simples) ---
    { grade: 2, cat: 'pourcentage', make(g) { const b = g._pick([20, 40, 60, 80, 120, 160, 200]); return { prompt: `50 % de ${b} ?`, val: b / 2, explain: `50 % = la moitié : ${b} ÷ 2 = ${b / 2}.`, deltas: [-10, -5, 5, 10, b / 4] }; } },
    { grade: 2, cat: 'pourcentage', make(g) { const b = g._pick([30, 50, 80, 120, 150, 200, 250, 300, 450]); return { prompt: `10 % de ${b} ?`, val: b / 10, explain: `10 % = on divise par 10 : ${b} ÷ 10 = ${b / 10}.`, deltas: [-10, -5, 5, 10, b / 5] }; } },
    { grade: 2, cat: 'pourcentage', make(g) { const b = g._pick([40, 80, 100, 120, 200, 400]); return { prompt: `25 % de ${b} ?`, val: b / 4, explain: `25 % = le quart : ${b} ÷ 4 = ${b / 4}.`, deltas: [-10, -5, 5, 10, b / 2] }; } },
    { grade: 2, cat: 'pourcentage', make(g) { const [n, d, v] = g._pick([[1, 2, 50], [1, 4, 25], [3, 4, 75], [1, 5, 20], [1, 10, 10], [2, 5, 40]]); return { prompt: `${n}/${d} en pourcentage ?`, val: v, unit: '%', explain: `${n}/${d} = ${v} %.`, deltas: [-25, -10, -5, 5, 10, 25] }; } },
    { grade: 2, cat: 'pourcentage', make(g) { const b = g._pick([20, 40, 60, 80, 100, 200]); return { prompt: `${b} − 50 % ?`, val: b / 2, explain: `−50 % : il reste la moitié. ${b} ÷ 2 = ${b / 2}.`, deltas: [-10, -5, 5, 10, b / 4] }; } },
    // --- probabilités (lecture directe) ---
    { grade: 2, cat: 'proba', make(g) { const n = g._pick([2, 4, 5, 10, 20]); return { prompt: `Roue de ${n} secteurs égaux, 1 gagnant. Chance de gagner ?`, val: 100 / n, unit: '%', explain: `1 chance sur ${n} : 100 ÷ ${n} = ${100 / n} %.`, deltas: [-25, -10, -5, 5, 10, 25] }; } },
    { grade: 2, cat: 'proba', make(g) { const p = 5 * g._randInt(2, 18); return { prompt: `Gagner : ${p} %. Perdre : ? %`, val: 100 - p, unit: '%', explain: `Le contraire : 100 − ${p} = ${100 - p} %.`, deltas: [-10, -5, 5, 10, 20] }; } },
    { grade: 2, cat: 'proba', make(g) { const t = g._pick([2, 4, 5, 10]), f = g._randInt(1, t - 1); return { prompt: `${f} chance${f > 1 ? 's' : ''} sur ${t}, en pourcentage ?`, val: (f * 100) / t, unit: '%', explain: `${f} ÷ ${t} = ${(f * 100) / t} %.`, deltas: [-25, -10, -5, 5, 10, 25] }; } },
    // --- statistiques (petites séries) ---
    { grade: 1, cat: 'stats', make(g) { const a = 2 * g._randInt(2, 15), b = a + 2 * g._randInt(1, 6); return { prompt: `Moyenne de ${a} et ${b} ?`, val: (a + b) / 2, explain: `(${a} + ${b}) ÷ 2 = ${(a + b) / 2}.${Utils.mentalMean2(a, b)}`, deltas: [-4, -2, -1, 1, 2, 4] }; } },
    { grade: 1, cat: 'stats', make(g) { const v = [g._randInt(2, 9), g._randInt(10, 19), g._randInt(20, 30)].sort(() => Math.random() - 0.5); return { prompt: `Étendue de ${v.join(', ')} ?`, val: Math.max(...v) - Math.min(...v), explain: `Plus grand − plus petit : ${Math.max(...v)} − ${Math.min(...v)} = ${Math.max(...v) - Math.min(...v)}.`, deltas: [-5, -2, -1, 1, 2, 5, 10] }; } },
    { grade: 1, cat: 'stats', make(g) { const s = [g._randInt(2, 9), g._randInt(10, 19), g._randInt(20, 30)]; return { prompt: `Médiane de ${[s[2], s[0], s[1]].join(', ')} ?`, val: s[1], explain: `On range : ${s.join(' ≤ ')}. La médiane est celle du milieu : ${s[1]}.`, deltas: [-5, -2, 2, 5, s[0] - s[1] + 6, s[2] - s[1]] }; } },
    { grade: 1, cat: 'stats', make(g) { const m = g._randInt(5, 20), d = g._randInt(1, 4); return { prompt: `Moyenne de ${m - d}, ${m} et ${m + d} ?`, val: m, explain: `Les écarts s'annulent : la moyenne est ${m}.`, deltas: [-d, d, -2, 2, -1, 1] }; } },
    // --- proportionnalité (un seul facteur) ---
    { grade: 1, cat: 'propor', make(g) { const a = g._randInt(2, 5), u = g._randInt(3, 9), k = g._pick([2, 3, 4, 5]); return { prompt: `${a} crabes : ${a * u} Éclats. ${a * k} crabes ?`, val: a * u * k, explain: `${a * k} = ${a} × ${k}, donc ${a * u} × ${k} = ${a * u * k} Éclats.${Utils.mentalMul(a * u, k)}`, deltas: [-a * u, a * u, -10, 10, -5] }; } },
    { grade: 1, cat: 'propor', make(g) { const p = g._randInt(2, 9), k = g._randInt(3, 6); return { prompt: `1 kg coûte ${p} €. ${k} kg ?`, val: p * k, explain: `${k} × ${p} = ${p * k} €.`, deltas: [-p, p, -k, k, 2, -2] }; } },
    { grade: 1, cat: 'propor', make(g) { const v = g._pick([30, 40, 50, 60, 80]), t = g._randInt(2, 4); return { prompt: `${v} km en 1 h. Distance en ${t} h ?`, val: v * t, explain: `${v} × ${t} = ${v * t} km.${Utils.mentalMul(v, t)}`, deltas: [-v, v, -10, 10, -20, 20] }; } },
    { grade: 1, cat: 'propor', make(g) { const a = g._pick([2, 3, 4, 5]), u = g._randInt(2, 9); return { prompt: `${a} billets coûtent ${a * u} €. Prix d'un billet ?`, val: u, explain: `${a * u} ÷ ${a} = ${u} €.`, deltas: [-2, -1, 1, 2, 3, u] }; } }
  ],

  // Une question « automatisme » : on tire une compétence (celles du biome courant plus souvent), puis un modèle de cette compétence
  auto() {
    const list = this.AUTO.filter(k => k.grade <= this.grade), cats = [...new Set(list.map(k => k.cat))];
    const focus = typeof GameEngine !== 'undefined' && GameEngine.getFocusCats ? GameEngine.getFocusCats() : null;
    let out = null;
    for (let i = 0; i < 6; i++) {
      const pool = focus && Math.random() < CONFIG.BIOME_FOCUS_CHANCE && cats.some(c => focus.includes(c)) ? cats.filter(c => focus.includes(c)) : cats;
      const kind = this._pick(list.filter(k => k.cat === this._pick(pool.length ? pool : cats)));
      if (!kind) continue;
      const q = kind.make(this), { choices, answerIndex } = this._buildChoices(q.val, q.unit, q.deltas);
      out = { key: `A:${q.prompt}`, difficulty: 'easy', cat: kind.cat, prompt: q.prompt, choices, answerIndex, explain: q.explain, isReview: false, auto: true };
      if (!this._isRecent(out.key)) break;
    }
    return this._remember(out || this.easy());
  }
});
