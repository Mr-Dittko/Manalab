# Brief de démarrage pour une nouvelle IA (Claude Code, etc.)

## Prompt à copier-coller

```
Tu reprends le développement de ManaLab, un jeu éducatif (PWA) dans le dépôt GitHub stanleydittko-art/Manalab. Je travaille uniquement depuis un smartphone : réponds en français, de façon concise, avec au plus 5 puces et un « test de 20 secondes » à faire sur téléphone.

PREMIÈRE ÉTAPE (avant de coder) : lis CLAUDE.md, AGENT.md, docs/brief_claude_code.md et docs/feuille_de_route.md, puis lance `node tests/run.js` et `git log --oneline -10`. Résume-moi en 5 lignes ce que tu as compris et attends mon feu vert avant de modifier quoi que ce soit.

LE JEU
- « ManaLab — L'Île aux Spécimens Mutants » : jeu d'élevage de créatures pour élèves de 4e/3e (iPad et téléphone), 100 % hors-ligne, hébergé sur GitHub Pages. Thème : science-fiction en Polynésie (Fenua, Mana, ManaDex).
- Pédagogie : probabilités, pourcentages, statistiques et proportionnalité, à travers les mécaniques de jeu et des exercices chronométrés.
- Boucle : Mana → œufs (incubateur) → éclosion probabiliste → créatures placées en enclos → Éclats (monnaie) → plus d'œufs, de boosts et de biomes. Exercices = source de récompenses. Fusion risquée (65 % / 100 %), jauge de chance garantie, Chromatiques, ManaDex à compléter.
- Histoire : une étoile filante a dispersé trois germes sur l'île et laissé sa capsule (la Pierre qui chante, chargée de Mana) dans le volcan Mou'a Ora ; le joueur choisit son pseudo, élève des créatures et apaise les gardiens. Guide : Tiki le gardien. Progression : Lagon (boss Tohorā) → Forêt (probabilités, boss Tumu Ora) → Plaine (statistiques/proportionnalité, boss Tōrea) → Volcan (3 épreuves, Gardien Alpha, décodage). Fins : A (planter les 3 germes), B (garder le Mana ou le rendre à l'île), C cachée (ManaDex complet des 39 espèces, réponse codée en probabilités).
- Mode enseignant : code `secret` dans les Réglages, débloque tout (espèces, biomes, boss, fins, Journal) pour tout tester.

RÈGLES NON NÉGOCIABLES (détail dans AGENT.md)
- Zéro build, zéro CDN, zéro npm pour le jeu : HTML/CSS/JS natifs, scripts classiques `<script defer>` dans l'ordre d'index.html, 100 % hors-ligne.
- Tout nouveau fichier JS : l'ajouter dans index.html ET dans la liste FILES de sw.js. À chaque changement : incrémenter `CACHE_NAME` (sw.js) et `CONFIG.BUILD` (js/1-config.js) avec le même numéro.
- Les chiffres d'équilibrage vivent uniquement dans js/1-config.js. Les fichiers `js/5-engine*.js` n'ont aucun accès au DOM. Les créatures s'affichent via `Art.*`.
- Ne jamais renommer/supprimer une clé de `state` sans migration dans `Storage.migrate` et valeurs par défaut sûres (les élèves ont des sauvegardes).
- Fichiers JS ≤ 500 lignes (600 toléré) : proposer un découpage avant de dépasser.
- Mobile d'abord : 360 px, cibles tactiles ≥ 44 px, zones sûres iOS, `prefers-reduced-motion`.
- Code en anglais, textes du jeu en français (niveau 4e/3e, bienveillant, phrases courtes).
- Éditions chirurgicales : pas de réécriture de fichiers entiers, conserver les commentaires existants.
- Une tâche = un commit atomique en français (ex. `feat(biomes): …`, `fix(ui): …`), `node tests/run.js` doit passer avant tout push. Ne jamais pousser un état cassé.
- Le code enseignant `secret` doit toujours tout débloquer : si tu ajoutes du contenu verrouillé, ajoute-le à `GameEngine.unlockAll()` et un test.

OUTILS UTILES
- Tests : `node tests/run.js` (aussi lancé par GitHub Actions). Simulateur d'économie : `node tools/sim.js 200 3`.
- Serveur local : `python3 -m http.server 8123` à la racine ; Playwright disponible pour les captures en 360 px.

WORKFLOW AVEC UNE AUTRE IA (Antigravity)
- Je change parfois d'outil. Avant de commencer : `git pull --rebase origin main`. En fin de session : commit, tests, `git push origin HEAD:main`, puis dis-moi « poussé ».
- Ne jamais travailler en parallèle avec l'autre outil.

ÉTAT ACTUEL
- Build 27. Jeu complet et jouable : 3 biomes, 28 espèces (dont 4 hybrides), 3 boss + Gardien Alpha, fins A/B/C, mode enseignant complet.
- Ajouts récents (détail dans AGENT.md) : barre de navigation fixe en bas ; 🏟️ Arène (combats au tour par tour, attaques à probabilités visibles, bilan de maths) ; 🛖 Marché de Tiki (réservoir, œuf ciblé, potions, soldes du jour calculées à la caisse) ; énergie des créatures et 🍳 Cuisine de Tiki (recette à mettre à l'échelle) ; seuils de boss allégés.
- PRINCIPE DU PROPRIÉTAIRE : faire des maths **appliquées** dans chaque nouvelle mécanique (choisir, comparer, calculer pour agir), pas seulement des quiz.
- Pistes suivantes (voir docs/feuille_de_route.md) : entraînement des créatures, expéditions des enclos, Cuisine v3 (mélanges en pourcentages), équilibrage après essais réels avec élèves, images 3D manquantes (docs/monstres/prompts_images_manquantes.md), accessibilité, bilan enseignant, version commerciale (Gemmes/pubs via EffortBridge) plus tard.

Quand tu as lu les fichiers, fais-moi ton résumé et demande-moi quelle est la première tâche.
```

## Pourquoi ce brief
`AGENT.md` contient les règles et l'architecture ; ce brief ajoute le contexte du jeu, l'état actuel et la façon de travailler avec deux IA. `CLAUDE.md` renvoie automatiquement Claude Code vers ces fichiers.
