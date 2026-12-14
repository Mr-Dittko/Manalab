/* ==========================================================================
   [2. DATA - EXERCICES DIFFICILES : RAISONNEMENT EN PLUSIEURS ÉTAPES]
   Modèles de niveau « Difficile » : au moins deux étapes de calcul et un raisonnement (comparer, remonter à l'origine,
   éviter un piège classique). Les modèles à un seul pas sont au niveau Moyen. Même format que 2-exercises.js ;
   les pièges (mauvaises réponses) sont les vraies erreurs d'élèves : `D(val, pièges, unité, pas)` en fait des deltas.
   Résultats toujours entiers positifs ; explications en « Étape 1 / Étape 2 ».
   ========================================================================== */
(function () {
  const K = ExerciseGenerators.KINDS;
  const add = kind => K.hard.push(kind);
  // Deltas à partir des pièges réels (valeurs fausses plausibles) ; complète avec des écarts si besoin ; jamais > 100 pour un %
  const D = (val, wrongs, unit, steps = [5, 10]) => {
    const lim = unit === '%' ? 100 : Infinity, out = [];
    wrongs.forEach(w => { if (Number.isInteger(w) && w > 0 && w !== val && w <= lim && !out.includes(w - val)) out.push(w - val); });
    if (out.length < 3) steps.forEach(s => [1, -1].forEach(sg => { const c = val + sg * s; if (c > 0 && c <= lim && c !== val && !out.includes(sg * s)) out.push(sg * s); }));
    return out;
  };
  const f = x => String(x).replace('.', ',');

  // ---------------- POURCENTAGES ----------------
  add({ grade: 3, cat: 'pourcentage', make(g) {   // deux baisses successives (≠ somme des pourcentages)
    let price, a, b, mid, val;
    do { price = g._pick([80, 100, 200, 400, 500]); a = g._pick([20, 25, 50]); b = g._pick([10, 20]); mid = price * (100 - a) / 100; val = mid * (100 - b) / 100; } while (!Number.isInteger(mid) || !Number.isInteger(val));
    const naive = price * (100 - a - b) / 100;
    return { prompt: `Un objet coûte ${price} ✦. Il baisse de ${a}%, puis le nouveau prix baisse encore de ${b}%. Prix final ?`, val, explain: `Étape 1 : −${a}% de ${price} → ${price} − ${price * a / 100} = ${mid}. Étape 2 : −${b}% de ${mid} → ${mid} − ${mid * b / 100} = ${val}. (Attention : ce n'est pas −${a + b}% en une fois, soit ${naive}.)`, deltas: D(val, [naive, price - a - b, mid], undefined, [5, 10, 20]) };
  } });
  add({ grade: 4, cat: 'pourcentage', make(g) {   // retrouver le prix avant remise
    let base, r, paid;
    do { base = g._pick([60, 80, 100, 120, 150, 200, 250]); r = g._pick([20, 25, 40, 50]); paid = base * (100 - r) / 100; } while (!Number.isInteger(paid));
    const wrong = Math.round(paid * (100 + r) / 100);
    return { prompt: `Après une remise de ${r}%, une amélioration coûte ${paid} ✦. Quel était son prix avant la remise ?`, val: base, explain: `Étape 1 : après −${r}%, on paie ${100 - r}% du prix de départ. Étape 2 : ${100 - r}% ↔ ${paid} ✦, donc 1% ↔ ${f(paid / (100 - r))} et 100% ↔ ${base} ✦. (Piège : ajouter ${r}% à ${paid} donne ${wrong}, faux, car ${r}% ne porte pas sur ${paid}.)`, deltas: D(base, [wrong, paid + r, paid * 2], undefined, [10, 20]) };
  } });
  add({ grade: 3, cat: 'pourcentage', make(g) {   // évolution en pourcentage
    const [A, B, val] = g._pick([[80, 100, 25], [120, 150, 25], [50, 60, 20], [200, 250, 25], [40, 50, 25], [60, 90, 50], [150, 180, 20], [250, 300, 20]]);
    return { prompt: `Une production passe de ${A} à ${B} Éclats par minute. De quel pourcentage a-t-elle augmenté ?`, val, unit: '%', explain: `Étape 1 : hausse = ${B} − ${A} = ${B - A}. Étape 2 : on compare à la valeur de DÉPART : ${B - A} ÷ ${A} = ${val / 100}, soit ${val}%.${Utils.mentalToPct(B - A, A)}`, deltas: D(val, [B - A, Math.round(((B - A) / B) * 100), 100 - val], '%', [5, 10]) };
  } });
  add({ grade: 4, cat: 'pourcentage', make(g) {   // deux façons de rabaisser : laquelle coûte le moins, de combien ?
    let price, a, b, val;
    do { price = g._pick([100, 200, 300, 400, 500]); a = g._pick([20, 30, 40]); b = g._pick([10, 20]); val = price * a * b / 10000; } while (!Number.isInteger(val) || val <= 0);
    const A = price * (100 - a - b) / 100, B = price * (100 - a) * (100 - b) / 10000;
    return { prompt: `Un objet coûte ${price} ✦. Offre 1 : −${a + b}% en une fois. Offre 2 : −${a}%, puis −${b}% sur le prix déjà réduit. Quelle est la différence de prix entre les deux offres ?`, val, explain: `Étape 1 : offre 1 → ${price} × ${100 - a - b}% = ${A}. Offre 2 → ${price} × ${100 - a}% = ${price * (100 - a) / 100}, puis × ${100 - b}% = ${B}. Étape 2 : ${B} − ${A} = ${val}. La 2e offre est un peu moins avantageuse.`, deltas: D(val, [price * b / 100, price * a / 100, Math.round(val * 2)], undefined, [2, 4, 6]) };
  } });

  // ---------------- PROBABILITÉS ----------------
  add({ grade: 4, cat: 'proba', make(g) {   // deux tirages SANS remise
    const [n, r, val] = g._pick([[5, 2, 10], [5, 3, 30], [6, 3, 20], [5, 4, 60], [6, 4, 40]]);
    const wr = Math.round((r / n) * (r / n) * 100), first = Math.round((r / n) * 100);
    return { prompt: `Un sac contient ${r} billes rouges et ${n - r} billes bleues. On tire deux billes l'une après l'autre, SANS remettre la première. Probabilité que les deux soient rouges ?`, val, unit: '%', explain: `Étape 1 : 1re bille rouge : ${r}/${n}. Étape 2 : il reste ${n - 1} billes dont ${r - 1} rouges : ${r - 1}/${n - 1}. On multiplie : ${r}/${n} × ${r - 1}/${n - 1} = ${val}%. (Avec remise ce serait ${wr}%.)`, deltas: D(val, [wr, first, 100 - val], '%', [5, 10]) };
  } });
  add({ grade: 3, cat: 'proba', make(g) {   // au moins un succès en 2 essais
    const [p, val] = g._pick([[20, 36], [40, 64], [50, 75], [60, 84], [80, 96], [30, 51], [10, 19]]);
    return { prompt: `Chaque essai de mutation réussit avec ${p}% de chances (essais indépendants). Probabilité de réussir AU MOINS UNE fois en 2 essais ?`, val, unit: '%', explain: `Étape 1 : « jamais » = rater deux fois : ${100 - p}% × ${100 - p}% = ${(100 - p) * (100 - p) / 100}%. Étape 2 : « au moins une fois » est le contraire : 100% − ${(100 - p) * (100 - p) / 100}% = ${val}%. (Piège : ${p}% + ${p}% = ${2 * p}% est faux.)`, deltas: D(val, [2 * p, Math.round(p * p / 100), (100 - p) * (100 - p) / 100], '%', [5, 10]) };
  } });
  add({ grade: 4, cat: 'proba', make(g) {   // bénéfice moyen avec une mise
    let G, p, m, val;
    do { G = g._pick([200, 300, 500, 1000]); p = g._pick([20, 25, 40, 50]); m = g._pick([20, 40, 50, 60, 80, 100]); val = G * p / 100 - m; } while (!Number.isInteger(val) || val <= 0);
    return { prompt: `Pour jouer, on mise ${m} ✦. Le jeu rapporte ${G} ✦ avec ${p}% de chances, sinon rien. Quel est le bénéfice moyen par partie (gain moyen − mise) ?`, val, explain: `Étape 1 : gain moyen = ${G} × ${p}% = ${G * p / 100} ✦. Étape 2 : on retire la mise : ${G * p / 100} − ${m} = ${val} ✦ par partie.`, deltas: D(val, [G * p / 100, G - m, G * p / 100 + m], undefined, [10, 20]) };
  } });
  add({ grade: 4, cat: 'proba', make(g) {   // « A OU B » avec cas communs (dé à 10 faces)
    const C = [['un nombre pair', n => n % 2 === 0], ['un nombre impair', n => n % 2 === 1], ['un multiple de 3', n => n % 3 === 0], ['un multiple de 5', n => n % 5 === 0], ['un multiple de 4', n => n % 4 === 0], ['un nombre supérieur à 6', n => n > 6]];
    const nums = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
    let a, b, both, union, sum;
    do { [a, b] = [g._pick(C), g._pick(C)]; both = nums.filter(n => a[1](n) && b[1](n)); union = nums.filter(n => a[1](n) || b[1](n)); sum = nums.filter(a[1]).length + nums.filter(b[1]).length; } while (a === b || both.length === 0 || union.length === 10 || sum === union.length);
    const val = union.length * 10;
    return { prompt: `On lance un dé à 10 faces (de 1 à 10). Probabilité d'obtenir ${a[0]} OU ${b[0]} ?`, val, unit: '%', explain: `Étape 1 : cas favorables : ${union.join(', ')} → ${union.length} issues (${both.join(', ')} sont comptées une seule fois). Étape 2 : ${union.length} ÷ 10 = ${val}%. (Piège : additionner les deux listes compterait deux fois ${both.join(', ')}.)`, deltas: D(val, [sum * 10, val - both.length * 10, val + both.length * 10], '%', [10, 20]) };
  } });

  // ---------------- STATISTIQUES ----------------
  add({ grade: 3, cat: 'stats', make(g) {   // moyenne pondérée
    let k1, k2, a, b, val;
    do { k1 = g._randInt(2, 4); k2 = g._randInt(1, 3); a = g._randInt(8, 14); b = g._randInt(a + 2, 19); val = (k1 * a + k2 * b) / (k1 + k2); } while (!Number.isInteger(val) || k1 === k2);
    return { prompt: `Un élève a eu ${k1} notes de ${a} et ${k2} note${k2 > 1 ? 's' : ''} de ${b}. Quelle est sa moyenne ?`, val, explain: `Étape 1 : total des points = ${k1} × ${a} + ${k2} × ${b} = ${k1 * a + k2 * b}. Étape 2 : nombre de notes = ${k1 + k2}, donc ${k1 * a + k2 * b} ÷ ${k1 + k2} = ${val}. (Piège : (${a} + ${b}) ÷ 2 = ${f((a + b) / 2)} oublie qu'il y a plus de notes de ${a}.)`, deltas: D(val, [(a + b) / 2, a, b], undefined, [1, 2]) };
  } });
  add({ grade: 4, cat: 'stats', make(g) {   // retirer une valeur
    let m, x, val;
    do { m = g._randInt(10, 30); x = g._randInt(m + 2, m + 20); val = (5 * m - x) / 4; } while (!Number.isInteger(val) || val <= 0);
    return { prompt: `La moyenne de 5 mesures est ${m}. On retire une mesure qui vaut ${x}. Quelle est la moyenne des 4 mesures restantes ?`, val, explain: `Étape 1 : somme des 5 mesures = 5 × ${m} = ${5 * m}. Étape 2 : sans ${x} : ${5 * m} − ${x} = ${5 * m - x}, puis ÷ 4 = ${val}. (La moyenne ne reste pas ${m}.)`, deltas: D(val, [m, m - x, (5 * m - x) / 5], undefined, [1, 2, 4]) };
  } });
  add({ grade: 4, cat: 'stats', make(g) {   // moyenne connue → valeur manquante → étendue
    let m, v, e, range;
    do { m = g._randInt(14, 26); v = [g._randInt(m - 9, m + 9), g._randInt(m - 9, m + 9), g._randInt(m - 9, m + 9), g._randInt(m - 9, m + 9)]; e = 5 * m - v.reduce((x, y) => x + y, 0); const all = [...v, e]; range = Math.max(...all) - Math.min(...all); } while (e < 3 || e > 45 || range <= 0 || new Set([...v, e]).size < 5);
    return { prompt: `La moyenne de 5 températures est ${m} °C. Quatre valent ${v.join(', ')} °C. Quelle est l'étendue des 5 températures ?`, val: range, explain: `Étape 1 : somme des 5 = 5 × ${m} = ${5 * m}, donc la 5e vaut ${5 * m} − ${v.reduce((x, y) => x + y, 0)} = ${e}. Étape 2 : étendue = plus grande − plus petite = ${Math.max(...v, e)} − ${Math.min(...v, e)} = ${range}.`, deltas: D(range, [Math.max(...v) - Math.min(...v), e, m], undefined, [2, 4]) };
  } });

  // ---------------- PROPORTIONNALITÉ ----------------
  add({ grade: 3, cat: 'propor', make(g) {   // double proportionnalité (nombre ET durée)
    const P = g._pick([2, 3, 4, 5]), a = g._pick([2, 3, 4]), t = g._pick([2, 3, 4]), b = a + g._randInt(1, 3) * (a === 2 ? 2 : 1), t2 = t + g._randInt(1, 3);
    const val = b * t2 * P;
    return { prompt: `${a} cuves produisent ${a * t * P} Éclats en ${t} h. Combien d'Éclats produiront ${b} cuves en ${t2} h (même rythme) ?`, val, explain: `Étape 1 : 1 cuve en 1 h : ${a * t * P} ÷ ${a} ÷ ${t} = ${P} Éclats. Étape 2 : ${b} cuves × ${t2} h × ${P} = ${val} Éclats.`, deltas: D(val, [b * t * P, a * t2 * P, b * P], undefined, [P * 2, P * 4]) };
  } });
  add({ grade: 4, cat: 'propor', make(g) {   // carte → distance → durée
    let sc, d, v, km, val;
    do { sc = g._pick([25000, 50000, 100000]); d = g._randInt(4, 14); v = g._pick([3, 4, 5, 6, 8, 10, 12]); km = d * sc / 100000; val = km * 60 / v; } while (!Number.isInteger(km * 2) || !Number.isInteger(val) || val > 120 || val < 5);
    return { prompt: `Sur une carte à l'échelle 1/${sc.toLocaleString('fr-FR')} (1 cm sur la carte = ${sc.toLocaleString('fr-FR')} cm en réalité), deux îlots sont distants de ${d} cm sur la carte. Une pirogue file à ${v} km/h. Combien de minutes dure la traversée ?`, val, explain: `Étape 1 : ${d} cm × ${sc.toLocaleString('fr-FR')} = ${(d * sc).toLocaleString('fr-FR')} cm = ${f(km)} km. Étape 2 : durée = ${f(km)} ÷ ${v} = ${f(km / v)} h = ${val} min.`, deltas: D(val, [Math.round(km / v * 100), km, d * 60 / v], undefined, [5, 10, 15]) };
  } });
  add({ grade: 3, cat: 'propor', make(g) {   // quantité proportionnelle puis remise
    let n, u, k, r, total, val;
    do { n = g._pick([2, 4, 5]); u = g._pick([4, 6, 8, 10]); k = g._pick([2, 3, 4]); r = g._pick([10, 20, 25, 50]); total = n * k * u; val = total * (100 - r) / 100; } while (!Number.isInteger(val));
    return { prompt: `Un lot de ${n} fruits de Mana coûte ${n * u} ✦. On en achète ${n * k}, et on a une remise de ${r}% sur le total. Combien paie-t-on ?`, val, explain: `Étape 1 : 1 fruit coûte ${n * u} ÷ ${n} = ${u} ✦, donc ${n * k} fruits : ${n * k} × ${u} = ${total} ✦. Étape 2 : remise de ${r}% : ${total} × ${100 - r}% = ${val} ✦.`, deltas: D(val, [total, total - r, n * u * (100 - r) / 100], undefined, [5, 10, 20]) };
  } });
  add({ grade: 4, cat: 'propor', make(g) {   // partage en « parts » d'un total
    const [a, b] = g._pick([[2, 3], [3, 2], [1, 4], [3, 5], [2, 5], [4, 3]]), k = g._randInt(3, 6), T = (a + b) * k, val = a * k;
    return { prompt: `Un mélange se fait avec ${a} mesure${a > 1 ? 's' : ''} de Mana pur pour ${b} d'eau. On veut préparer ${T} mesures de mélange au total (Mana pur ET eau comptés ensemble). Combien de mesures de Mana pur faut-il ?`, val, explain: `Étape 1 : le mélange total compte ${a} + ${b} = ${a + b} parts (Mana pur + eau), donc 1 part = ${T} ÷ ${a + b} = ${k} mesures. Étape 2 : Mana pur = ${a} parts × ${k} = ${val} mesures.`, deltas: D(val, [T - val, b * k, T / a], undefined, [2, 4]) };
  } });
})();
