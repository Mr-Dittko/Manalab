/* ==========================================================================
   [2. DATA - EXERCICES DES BIOMES]
   Nouvelles compétences : statistiques (stats), proportionnalité (propor)
   et probabilités supplémentaires (proba) pour la Forêt et la Plaine.
   Ajoute des modèles à ExerciseGenerators.KINDS (même format que 2-exercises.js).
   Résultats toujours entiers positifs, 4 choix distincts, explication en français.
   ========================================================================== */
(function () {
  const K = ExerciseGenerators.KINDS;
  const uniq = (g, n, lo, hi) => { const s = new Set(); while (s.size < n) s.add(g._randInt(lo, hi)); return [...s]; };
  const shuffle = (a) => [...a].sort(() => Math.random() - 0.5);
  const add = (diff, kind) => K[diff].push(kind);

  // ---------------- PROBABILITÉS (Forêt) ----------------
  add('easy', { grade: 2, cat: 'proba', make(g) {
    const n = g._pick([4, 5, 10, 20]), k = g._randInt(1, n - 1), val = (k * 100) / n;
    return { prompt: `Une roue est partagée en ${n} secteurs égaux dont ${k} sont gagnants. Probabilité de gagner ?`, val, unit: '%', explain: `${k} ÷ ${n} = ${val / 100}, soit ${val}%.${Utils.mentalToPct(k, n)}`, deltas: [-20, -10, -5, 5, 10, 20], schema: MethodKit.frac(k, n) };
  } });
  add('medium', { grade: 3, cat: 'proba', make(g) {
    const [n, k] = g._pick([[20, 7], [20, 3], [25, 6], [25, 11], [50, 17], [40, 14], [40, 6], [50, 9]]);
    const val = (k * 100) / n;
    return { prompt: `On a lancé ${n} fois une graine : elle a germé ${k} fois. Fréquence observée de germination ?`, val, unit: '%', explain: `Fréquence = ${k} ÷ ${n} = ${val}%.${Utils.mentalToPct(k, n)} Plus on répète, plus elle se rapproche de la probabilité.`, deltas: [-10, -5, -2, 2, 5, 10] };
  } });
  add('hard', { grade: 4, cat: 'proba', make(g) {
    const n = g._randInt(2, 4);
    return { prompt: `On lance une pièce ${n} fois de suite. Combien de séries de résultats différentes existe-t-il ?`, val: 2 ** n, explain: `Chaque lancer a 2 issues : ${Array(n).fill(2).join(' × ')} = ${2 ** n}.`, deltas: [-4, -2, -1, 1, 2, 4], schema: MethodKit.tree(n) };
  } });
  add('medium', { grade: 4, cat: 'proba', make(g) {
    const gain = g._pick([100, 200, 300, 500]), p = g._pick([10, 20, 25, 40, 50]), val = (gain * p) / 100;
    return { prompt: `Un jeu rapporte ${gain} Éclats avec ${p}% de chance, sinon 0. Gain moyen par partie ?`, val, explain: `Gain moyen (espérance) = ${gain} × ${p}% = ${val} Éclats.`, deltas: [-20, -10, -5, 5, 10, 25], schema: MethodKit.esp(gain, p) };
  } });

  // Probabilités supplémentaires (Forêt) : événement contraire, dé à 10 faces, sac de billes, événements indépendants
  add('easy', { grade: 2, cat: 'proba', make(g) {
    const [r, b, v] = g._pick([[2, 3, 5], [4, 1, 5], [3, 3, 4], [1, 6, 3], [5, 2, 3], [6, 2, 2]]), n = r + b + v, nr = n - r;
    return { prompt: `Un sac contient ${r} billes rouges, ${b} bleues et ${v} vertes (${n} au total). On tire une bille au hasard. Probabilité qu’elle <strong>ne soit pas rouge</strong> ?`, val: (nr * 100) / n, unit: '%', explain: `Billes non rouges : ${b} + ${v} = ${nr}. Probabilité = ${nr} ÷ ${n} = ${(nr * 100) / n}%.`, deltas: [-20, -10, -5, 5, 10, 20], schema: MethodKit.frac(nr, n) };
  } });
  add('medium', { grade: 2, cat: 'proba', make(g) {
    const p = g._pick([15, 20, 25, 30, 35, 40, 60, 65, 70, 75, 80]);
    return { prompt: `Dans la Forêt, il pleut un jour donné avec ${p}% de chances. Quelle est la probabilité qu’il <strong>ne pleuve pas</strong> ?`, val: 100 - p, unit: '%', explain: `L’événement contraire : 100% − ${p}% = ${100 - p}%.`, deltas: [-10, -5, 5, 10, 20], schema: MethodKit.compl(p) };
  } });
  add('medium', { grade: 3, cat: 'proba', make(g) {
    const [txt, k, list] = g._pick([['un multiple de 3', 3, '3, 6 et 9'], ['un nombre premier', 4, '2, 3, 5 et 7'], ['un nombre supérieur à 7', 3, '8, 9 et 10'], ['un nombre pair', 5, '2, 4, 6, 8 et 10']]);
    return { prompt: `On lance un dé à 10 faces numérotées de 1 à 10. Probabilité d’obtenir ${txt} ?`, val: k * 10, unit: '%', explain: `Cas favorables : ${list}, soit ${k} sur 10. ${k} ÷ 10 = ${k * 10}%.`, deltas: [-20, -10, 10, 20], schema: MethodKit.frac(k, 10) };
  } });
  


  // ---------------- STATISTIQUES (Plaine) ----------------
  add('easy', { grade: 1, cat: 'stats', make(g) {
    const m = g._randInt(8, 30), a = g._randInt(m - 6, m + 6), b = g._randInt(m - 6, m + 6), c = 3 * m - a - b;
    return { prompt: `Nids comptés sur 3 îlots : ${a}, ${b} et ${c}. Quelle est la moyenne ?`, val: m, explain: `Somme = ${a + b + c}, puis ${a + b + c} ÷ 3 = ${m}.${Utils.mentalDiv(a + b + c, 3)}`, deltas: [-3, -2, -1, 1, 2, 3], schema: MethodKit.mean([a, b, c]) };
  } });
  add('easy', { grade: 1, cat: 'stats', make(g) {
    const v = uniq(g, 5, 12, 60), mx = Math.max(...v), mn = Math.min(...v);
    return { prompt: `Hauteurs de 5 plantes (cm) : ${v.join(', ')}. Quelle est l’étendue ?`, val: mx - mn, explain: `Étendue = plus grande − plus petite valeur = ${mx} − ${mn} = ${mx - mn}.`, deltas: [-10, -5, -2, 2, 5, 10], schema: MethodKit.range(v) };
  } });
  add('medium', { grade: 2, cat: 'stats', make(g) {
    const n = g._pick([5, 7]), v = uniq(g, n, 3, 40), s = [...v].sort((a, b) => a - b), val = s[(n - 1) / 2];
    return { prompt: `Poids (kg) de ${n} animaux : ${shuffle(v).join(', ')}. Quelle est la médiane ?`, val, explain: `On range : ${s.join(', ')}. La valeur du milieu est ${val}.`, deltas: [-6, -3, -1, 1, 3, 6], schema: MethodKit.median(v) };
  } });
  add('medium', { grade: 2, cat: 'stats', make(g) {
    const m = g._randInt(10, 40), vals = [g._randInt(m - 8, m + 8), g._randInt(m - 8, m + 8), g._randInt(m - 8, m + 8)];
    vals.push(4 * m - vals.reduce((x, y) => x + y, 0));
    return { prompt: `Températures relevées (°C) : ${vals.join(', ')}. Quelle est la moyenne ?`, val: m, explain: `Somme = ${4 * m}, puis ${4 * m} ÷ 4 = ${m}.${Utils.mentalDiv(4 * m, 4)}`, deltas: [-4, -2, -1, 1, 2, 4], schema: MethodKit.mean(vals) };
  } });
  add('medium', { grade: 2, cat: 'stats', make(g) {
    const [n, k] = g._pick([[20, 9], [20, 13], [25, 7], [25, 18], [50, 21], [40, 22], [50, 33]]), val = (k * 100) / n;
    return { prompt: `Sur ${n} oiseaux observés, ${k} sont des tavake. Quelle est leur fréquence en pourcentage ?`, val, unit: '%', explain: `Fréquence = ${k} ÷ ${n} = ${val}%.${Utils.mentalToPct(k, n)}`, deltas: [-10, -5, -2, 2, 5, 10], schema: MethodKit.frac(k, n) };
  } });
  add('hard', { grade: 4, cat: 'stats', make(g) {
    let m, x;
    do { m = g._randInt(10, 30); x = g._randInt(5, 45); } while ((4 * m + x) % 5 !== 0);
    const val = (4 * m + x) / 5;
    return { prompt: `La moyenne de 4 mesures est ${m}. On ajoute une 5e mesure égale à ${x}. Nouvelle moyenne ?`, val, explain: `Somme des 4 mesures = 4 × ${m} = ${4 * m}. Avec ${x} : ${4 * m + x}. Puis ÷ 5 = ${val}.`, deltas: [-4, -2, -1, 1, 2, 4], schema: MethodKit.add(m, 4, x) };
  } });
  add('medium', { grade: 3, cat: 'stats', make(g) {
    const m = g._randInt(8, 18), a = g._randInt(m - 4, m + 4), b = g._randInt(m - 4, m + 4), val = 3 * m - a - b;
    return { prompt: `La moyenne de 3 notes est ${m}. Deux notes valent ${a} et ${b}. Que vaut la 3e note ?`, val, explain: `Total attendu = 3 × ${m} = ${3 * m}. Reste : ${3 * m} − ${a} − ${b} = ${val}.`, deltas: [-4, -2, -1, 1, 2, 4], schema: MethodKit.missing(m, [a, b]) };
  } });
  add('hard', { grade: 4, cat: 'stats', make(g) {
    const lo = [g._randInt(4, 12), g._randInt(13, 20)], mid1 = g._randInt(22, 30);
    const mid2 = mid1 + 2 * g._randInt(1, 4), hi = [g._randInt(mid2 + 2, mid2 + 10), g._randInt(mid2 + 11, mid2 + 20)];
    const s = [...lo, mid1, mid2, ...hi], val = (mid1 + mid2) / 2;
    return { prompt: `Valeurs : ${shuffle(s).join(', ')}. Quelle est la médiane de ces 6 valeurs ?`, val, explain: `On range : ${s.join(', ')}. Les deux valeurs du milieu sont ${mid1} et ${mid2} : leur moyenne est ${val}.`, deltas: [-4, -2, -1, 1, 2, 4], schema: MethodKit.median(s) };
  } });

  // ---------------- PROPORTIONNALITÉ (Plaine) ----------------
  add('easy', { grade: 1, cat: 'propor', make(g) {
    const a = g._randInt(2, 5), u = g._randInt(3, 9), b = g._randInt(6, 12);
    const thing = g._pick(['crabes', 'fleurs', 'oiseaux']);
    return { prompt: `${a} ${thing} produisent ${a * u} Éclats. Combien en produisent ${b} ?`, val: b * u, explain: `Chaque ${thing.slice(0, -1)} produit ${a * u} ÷ ${a} = ${u} Éclats, donc ${b} × ${u} = ${b * u}.${Utils.mentalMul(b, u)}`, deltas: [-u, u, -5, 5, -10, 10], schema: MethodKit.rate(a, a * u, b, thing, 'Éclats') };
  } });
  add('medium', { grade: 2, cat: 'propor', make(g) {
    const v = g._pick([20, 30, 40, 50, 60, 80]), t = g._randInt(2, 5);
    return { prompt: `Un tavake vole à ${v} km/h pendant ${t} h. Quelle distance parcourt-il ?`, val: v * t, explain: `Distance = vitesse × temps = ${v} × ${t} = ${v * t} km.${Utils.mentalMul(v, t)}`, deltas: [-v, v, -10, 10, -20, 20], schema: MethodKit.rate(1, v, t, 'heures', 'km') };
  } });
  add('medium', { grade: 2, cat: 'propor', make(g) {
    const [p, q, n] = g._pick([[4, 6, 10], [4, 6, 8], [6, 9, 10], [5, 10, 15], [8, 12, 20], [2, 5, 6], [10, 15, 30]]);
    return { prompt: `Une recette de poisson cru pour ${p} personnes utilise ${q} citrons. Combien de citrons pour ${n} personnes ?`, val: (q * n) / p, explain: `Pour 1 personne : ${q} ÷ ${p} = ${q / p} citron. Pour ${n} : ${q / p} × ${n} = ${(q * n) / p}.`, deltas: [-4, -2, -1, 1, 2, 4], schema: MethodKit.rate(p, q, n, 'pers.', 'citrons') };
  } });
  add('medium', { grade: 3, cat: 'propor', make(g) {
    const [n, d, val] = g._pick([[50000, 4, 2], [25000, 8, 2], [100000, 3, 3], [20000, 10, 2], [50000, 6, 3], [100000, 5, 5]]);
    return { prompt: `Sur une carte à l’échelle 1/${n.toLocaleString('fr-FR')} (1 cm sur la carte = ${n.toLocaleString('fr-FR')} cm en réalité), ${d} cm sur la carte représentent combien de km en réalité ?`, val, explain: `${d} cm × ${n.toLocaleString('fr-FR')} = ${(d * n).toLocaleString('fr-FR')} cm = ${val} km (100 000 cm = 1 km).`, deltas: [-2, -1, 1, 2, 3, 5], schema: MethodKit.rate(100000 / n, 1, d, 'cm carte', 'km') };
  } });
  add('medium', { grade: 3, cat: 'propor', make(g) {
    const v = g._randInt(20, 90), t = g._randInt(2, 5);
    return { prompt: `Une pirogue parcourt ${v * t} km en ${t} h. Quelle est sa vitesse moyenne (km/h) ?`, val: v, explain: `Vitesse = distance ÷ temps = ${v * t} ÷ ${t} = ${v} km/h.${Utils.mentalDiv(v * t, t)}`, deltas: [-10, -5, -2, 2, 5, 10], schema: MethodKit.rate(t, v * t, 1, 'heures', 'km') };
  } });
  add('medium', { grade: 4, cat: 'propor', make(g) {
    const [a, b, c] = g._pick([[2, 3, 15], [3, 5, 20], [2, 5, 25], [4, 3, 12], [3, 2, 14], [5, 4, 16]]);
    return { prompt: `Un mélange contient ${a} mesures de Mana pur pour ${b} mesures d’eau. Combien de Mana pur pour ${c} mesures d’eau ?`, val: (a * c) / b, explain: `Coefficient : ${a} ÷ ${b}. Donc ${c} × ${a} ÷ ${b} = ${(a * c) / b}.`, deltas: [-4, -2, -1, 1, 2, 4], schema: MethodKit.rate(b, a, c, 'eau', 'Mana') };
  } });
  add('hard', { grade: 4, cat: 'propor', make(g) {
    const m = g._pick([15, 20, 30]), d = g._randInt(3, 9), T = g._randInt(2, 4), val = (d * 60 * T) / m;
    return { prompt: `Un glisseur parcourt ${d} km en ${m} minutes. Quelle distance en ${T} h, à la même vitesse ?`, val, explain: `${T} h = ${T * 60} min = ${(T * 60) / m} fois ${m} min. Donc ${(T * 60) / m} × ${d} = ${val} km.`, deltas: [-d, d, -6, 6, -12, 12], schema: MethodKit.rate(m, d, T * 60, 'minutes', 'km') };
  } });
})();
