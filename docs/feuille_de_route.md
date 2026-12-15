# ManaLab — Feuille de route narrative (MISE EN ŒUVRE — build 17)

Décisions validées par le propriétaire (28-29 nov.) et **implémentées** depuis le build 17.

## Scénario (build 120)
Une étoile filante se sépare au-dessus de Fenua : trois **germes** tombent près des gardiens de zone (Tohorā, Tumu Ora, Tōrea), qui mutent plus fort et les protègent. La **Pierre qui chante est la capsule vide**, encore chargée de Mana (son carburant ; sa fuite = la poussière bleue) ; le Gardien Alpha, touché le premier, reste auprès d'elle. Son signal (3 courts + 1 long) compte 3 germes + 1 capsule. La leçon des expéditeurs (enseignants bienveillants) : un écosystème a besoin de ses trois parties, comme Faune / Flore / Marin dans les enclos. Révélation de la capsule au Volcan (`meteor_final`). Détails dans `AGENT.md` § Histoire & Journal.

## Structure du jeu
1. **Le Volcan est le dernier lieu** : Lagon → Forêt → Plaine → Volcan.
2. **Un boss par biome, un germe par boss** : Tohorā (Lagon, germe de corail), Tumu Ora (Forêt, graine d'Ora), Tōrea (Plaine, graine des vents). Le Volcan s'ouvre avec les **3 germes**.
3. **Le Volcan = examen final** : 3 épreuves de la Pierre (calcul, pourcentages, probabilités), puis le **Gardien Alpha** (boss final), puis décodage du message.
4. Compétences : Forêt = probabilités ; Plaine = statistiques + proportionnalité.
5. Durée visée (build 23, seuils allégés, hors Arène) : boss Lagon ≈ 36 min, Plaine ≈ 80, puis Volcan ≈ 15 — mesurable avec `node tools/sim.js`. Les victoires d'Arène comptent comme bonnes réponses pour les boss (plafonnées).

## Fins
- **A** : planter les 3 germes dans le cratère, auprès de la capsule (la Pierre) → écosystème stable.
- **B** : choisir de garder le Mana de la capsule au ManaLab ou de le rendre à l'île (deux fins valables).
- **C (cachée)** : répondre aux expéditeurs par un message codé en probabilités. Condition : ManaDex complet (39 espèces) après la fin principale (ou mode enseignant).

## Reste à faire (hors code)
- Images 3D WebP pour les 12 nouvelles espèces et les 3 boss (SVG de repli en attendant) — voir `docs/monstres/prompts_images_manquantes.md`.
- Ajustement de l'équilibrage après essais réels avec des élèves.

## Mécaniques ajoutées après le build 21 (faites)
- Navigation fixe en bas (build 22 ; Marché à la place de ManaDex au build 40) · seuils de boss allégés (23) · Arène des Spécimens (24) · Marché de Tiki et soldes (25) · énergie et Cuisine de Tiki (27) · Arène en scène animée : décor, animations de tours, effets et sons par type, intro VS, finale (28 à 33) · Arène autonome sans onglet Expédition ni barre du bas (34) · préparation en 3 gestes avec bouton Combattre fixe (35) · Plan de bataille : calcul de moyenne/médiane/étendue = bonus de dégâts selon la difficulté (36-37).

## Point de reprise (fin du build 72 — ANCIEN, remplacé par « Point de reprise (build 157) » en fin d'`AGENT.md`)
- **État** : tout est poussé sur `main` et `ccr-cb8d2796-a5vbgo`, `node tests/run.js` passe, `CONFIG.BUILD = 72`, `CACHE_NAME = manalab-cache-v72`. Détails : sections de `AGENT.md` « Décors illustrés (build 68) », « Onglet Zone (build 69) », « Barre et carte (build 71/72) », Gardien + Rituel.
- **Fait builds 61–72** : boss refaits (sprites + arènes illustrées) · Gardien Alpha = pieuvre à 3 phases (Marin/Flore/Faune) débloquée par `canChallengeGuardian()`, victoire → `grantGuardianVictory` · Rituel (3 épiques + 500 Éclats → `fee_ora`, légendaire Marin) · évolution des compagnons (stade 2 = 8 victoires en équipe) · onglet **Zone** (un écran par biome, via la carte) · barre du bas : Carte · Œufs · Exercices (centre) · Enclos · Fusion · Marché dans le lieu Village · Lagon ouvert dès le début, démarrage sur Œufs.
- **Images encore attendues** : `img/gardien/gardien_alpha_calm.webp`, `gardien_alpha_scene.webp`, bannières `*_scene.webp` des 3 boss (anciennes formes), `fee_ora.webp` (à ajouter dans `Art.IMAGES.species` + `sw.js` FILES). Prompts : `docs/monstres/prompt_gardien_pieuvre.md`, `prompt_decors_arene_boss.md`.
- **À tester sur téléphone** (fraîche sauvegarde, vider le cache du service worker si images mélangées) : chapitre 1 complet avec la nouvelle barre, combats de boss (équilibrage dans `CONFIG.BOSSFIGHT.BOSSES`), Gardien (≈ 40 % de victoires en épique en simulation), rituel.
- **Outils** : simulations d'équilibrage (`sim_boss`/`sim_final`) et captures Playwright étaient en scratchpad (non versionnés) ; `node tools/sim.js` pour la durée. Dans `tests/run.js`, l'état de la section boss est partagé : réinitialiser les drapeaux (`ritualDone`, `guardianDefeated`, `teacherMode`) et utiliser `T.CONFIG` pour hors-boss.
- Les mentions plus anciennes (« Marché en barre », « Enclos au Lagon », Gardien en duel de 3 manches) sont **obsolètes**.

## Anciennes « prochaines étapes » (1 à 4 TERMINÉES aux builds 158–181 ; l'état actuel est dans « Point de reprise (build 213) » en fin d'`AGENT.md`)
1. **Carnet d'éclosions** : fréquence observée vs probabilité théorique par rareté, remarques sur le nombre d'essais, simulation de 100 éclosions.
2. **Chasse au trésor en coordonnées** : quête annexe sur la carte à carreaux, indices dans le Journal, un coffre par biome, récompenses à définir.
3. **Banque (Coffre de Tiki)** : 4ᵉ maison du Village, intérêts à la journée de jeu, plafonds, sans prêt.
4. **Lieux de biomes façon Village** : Volcan (observatoire) d'abord, puis Forêt, Plaine, Lagon.
5. Plus tard : entraînement des créatures et expéditions (probabilité de succès affichée), Cuisine v3 (mélanges en %), duels par code d'équipe, rééquilibrage après essais réels (`CONFIG.ARENA`, `MARKET`, `ENERGY`, `KITCHEN`, `TRAVEL`).
- Rappel : chaque nouveauté doit faire utiliser les maths (choisir, comparer, calculer), pas seulement répondre à un quiz.

## Pack visuel Phase 2 (build 49)
- `docs/monstres/manalab_pack_ia_phase2.zip` : brief, prompts, références et liste de contrôle pour l'IA graphique (23 images : 9 sprites des 3 compagnons à 3 stades, 3 œufs de départ, 4 hybrides, 7 fiches ManaDex). Prompts aussi dans `docs/monstres/prompts_phase2_compagnons_hybrides.md`.
- Noms de fichiers attendus : `veri_braise/brasier/magma`, `mao_lagon/recif/ariki`, `haari_mutant/pousse/ora`, `oeuf_veri/mao/haari`, hybrides `tavake_magma, upe_comete, mape_volt, mape_rubis`, bannières `<id>_scene`. Noms des stades 2 et 3 provisoires. Intégration : déposer dans `img/…`, `Art.IMAGES`, `sw.js` FILES, bump `CACHE_NAME`/`CONFIG.BUILD`.

## Reprise récente (builds 88–157)
Le point de reprise à jour est en fin d'`AGENT.md` (« Point de reprise (build 157) ») : état du dépôt, façon de travailler, livraisons et idées restantes (Carnet, Arène tardive, ManaDex, automatismes).

## État actuel (build 213) et suite
- **Fait depuis le build 157** : Carnet d'éclosions, chasse au trésor, Banque (Coffre de Tiki, intérêts simples puis composés), lieux de biomes en scène, économie des Éclats, sauvegarde par codes, guide de Tiki qui s'estompe, images 3D (lieux, vigies, intro, carte à caldeira, fonds d'Arène, couvoir, bassins, labo de fusion), **tous les onglets principaux en « scène » sans défilement** (Arène, Œufs, Enclos, Fusion, Exercices, Méthodes), questions Difficiles à plusieurs étapes, bouton « Mettre à jour le jeu » (vide le cache hors-ligne), **39 espèces** (11 nouvelles aux builds 212-213 : Remu Limace, 'Ōura Fluorescent, Gingembre Guérisseur, 'Opuhi Sucré, Papayer Nacré, 'Uru Colossal, Puhi Millénaire, Vi Lunaire, Momoa Cube, Puhi Rocailleux, Fara Astral).
- **En attente d'images (propriétaire ↔ IA graphique)** : sprites HD fond vert + bannières 800×450 de Nato Miroir, Tiare Nacré, Moto'i Incandescent, Gobie Brume, Gobie Souverain (rareté/biome du dernier à choisir). Procédure : `AGENT.md`, « Ajouter une espèce — checklist » et « Pipeline d'images ».
- **Plus tard** : équilibrage avec de vrais élèves (`CONFIG.ARENA`, `MARKET`, `ENERGY`, `KITCHEN`, `TRAVEL`, `BANK`, `INSTABILITY_INTERVAL_SEC`), Cuisine v3 (mélanges en %), entraînement des créatures et expéditions, duels par code d'équipe, easter eggs supplémentaires. Rappel : chaque nouveauté doit faire utiliser les maths (choisir, comparer, calculer), pas seulement répondre à un quiz.
- **Briefs d'images** : `docs/visuels/prompts_banque_vigies_intro.md`, `docs/visuels/prompts_fonds_arene_couvoir_bassins.md`, `docs/monstres/*`, `docs/lieux/`, `docs/carte/`, `docs/village/`.

## Étoiles ★ (build 219) et suite
- **Fait** : étoiles 1 à 3 par créature (éclosion 1★ ou 2★, fusion d'identiques = +1★, 3★ puis fusion de rareté) avec bonus de production et de puissance d'Arène. Détails : `AGENT.md`, ligne « Build 219 ».
- **Prochaine étape** : les **niveaux** des créatures (à définir avec le propriétaire : expérience au combat ? lien avec les étoiles ?), puis équilibrage des multiplicateurs avec de vrais élèves.

## Idées validées pour la suite (à planifier)
- **Objets équipables** (build à venir) : 1 objet par créature ; 3 objets au Marché : 🍀 Amulette (+% production), 🛡️ Carapace (+PV Arène), ⚔️ Griffe (+dégâts Arène) ; équilibrage dans `1-config.js`, bonus modérés.
- **Plus tard** : Expéditions (récompenses : objets ou matériaux), Forge au Village (fabriquer/fusionner des objets avec les matériaux), objets de décoration des enclos à acheter au Marché (cosmétique).
- Autres idées en réserve : défi du jour avec série, badges/titres de maths, météo de l'île, duel de classe par code.
