# ManaLab — Pack « Fins du jeu » : 6 images pour finir en apothéose

> Les scènes de fin (Gardien apaisé, plantation des germes, 3 fins, générique) sont **déjà animées** dans le jeu avec les
> images actuelles. Ces 6 images remplacent les décors de secours par des **tableaux dédiés, beaux et cohérents**.
> Le jeu les prend **tout seul** dès qu'elles sont dans `img/fins/` (sinon il garde le décor actuel : rien ne casse).

## Mode d'emploi (5 minutes)
1. Ouvre l'IA graphique qui a fait les images du jeu (même conversation si possible : cela garde le style).
2. Colle le **Bloc commun** (`0_BLOC_COMMUN.md`) et joins **toutes** les images de `1_references_style/`.
3. Donne **un seul prompt à la fois** (dossier `prompts/`). Pour chacun, joins :
   - l'image de `2_a_remplacer/` (ce que le jeu affiche aujourd'hui, pour garder la même mise en scène) ;
   - le **gabarit** de `3_gabarits_composition/` (zones à respecter : où le jeu posera texte et animations).
4. Demande 2 à 4 variantes, garde la plus belle, vérifie la **liste de contrôle** de chaque fiche.
5. Renvoie les fichiers avec **exactement** les noms ci-dessous (WebP, ou PNG/JPG : je convertis).

## Les 6 images

| # | Fichier à livrer | Taille (px) | Rôle | Anime par le jeu |
|---|---|---|---|---|
| 1 | `gardien_apaise_scene.webp` | 1080 × 1680 | Caldeira où le Gardien Alpha s'apaise | rage → calme, anneaux sonores, lucioles |
| 2 | `caldeira_germes.webp` | 1080 × 1680 | Pierre qui chante + monticule de terre vide | 3 germes qui volent, pousse qui grandit, créatures qui arrivent |
| 3 | `labo_crepuscule.webp` | 1080 × 1680 | Le ManaLab au crépuscule (fin « Garder ») | fenêtres qui s'allument, carnet, créatures sur l'établi |
| 4 | `ile_revit.webp` | 1080 × 1560 | L'île de Fenua en pleine floraison (fin « Rendre ») | l'île passe du gris à la couleur, Mana qui s'envole |
| 5 | `ciel_expediteurs.webp` | 1080 × 1680 | Ciel nocturne au-dessus de la caldeira (fin cachée) | message codé, antenne qui répond |
| 6 | `credits_fond.webp` | 1080 × 1680 | Fond du générique « Ton parcours » | texte blanc qui défile dessus |

## Règles de format
- **Portrait** (téléphone). Les tailles ci-dessus sont des **minimums** : on peut livrer en 2× (le jeu réduit).
- WebP qualité ~85, **moins de 400 Ko** chacune si possible. PNG/JPG acceptés.
- **Aucun texte, logo, cadre, filigrane, interface.** Aucun personnage humain.
- **Pas de créatures dessinées sur les décors** (le jeu y ajoute les créatures **du joueur**, uniques pour chaque élève).
- Le **bas de l'image (20 %)** reste calme : c'est là que s'affichent les phrases de la scène.
- Style : exactement celui des références (rendu 3D stylisé « toy », lumière douce, liseré bleu-cyan du Mana).
- Ton : **apaisant, lumineux, émouvant**. Jamais de lave, de feu, de lueur rouge menaçante, de sang, de violence.

## Où mettre les fichiers
`img/fins/<nom>.webp` dans le dépôt du jeu (rien d'autre à modifier). Ajoute-les ensuite à `sw.js` (liste des fichiers du cache hors-ligne) :
je m'en charge dès que je les reçois.

## Liste de contrôle finale (pour chaque image)
- [ ] Bonne taille et bon nom de fichier
- [ ] Même style que les références (pas de photo-réalisme, pas de 2D plat)
- [ ] Zones libres du gabarit respectées (rien d'important dans la zone texte du bas)
- [ ] Aucune créature, aucun texte, aucun humain, aucune lueur rouge
- [ ] Lisible sur un petit écran de téléphone (formes simples, contrastes doux)
