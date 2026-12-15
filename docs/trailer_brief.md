# ManaLab — Brief du trailer (à donner à l'IA vidéo)

**Jeu :** ManaLab, jeu mobile gratuit (PWA, hors-ligne) pour **tout le monde** (ados, adultes, familles, enseignants — conçu avec des élèves de 13-15 ans en tête, mais sans limite d'âge) : on répond à des défis de maths (probabilités, %, proportionnalité, statistiques) pour gagner du Mana, faire éclore des créatures, les élever, les fusionner, combattre des gardiens et sauver l'île de Fenua (Polynésie + science-fiction douce).
**Objectif du trailer :** donner envie d'essayer en 30 secondes. Promesse : *« Tes maths deviennent de la magie. »* Ton : lumineux, épique mais bienveillant, jamais violent, accessible à tous (pas d'argot adolescent, pas de ton scolaire).
**Formats :** version A verticale 9:16 (1080×1920, Reels / TikTok / Stories, **à faire en priorité**) ; version B horizontale 16:9 (1920×1080, YouTube / projection en classe) recadrée du même montage.
**Durée :** 35 s (cible), 45 s maximum. Texte lisible sur téléphone (gros, 2-4 mots, contour sombre), sous-titres obligatoires (beaucoup regardent sans le son).

## Contenu du pack (tout est prêt à l'emploi)
- `images/` : les illustrations du jeu (WebP) — `intro/` (étoile filante, Pierre, poussière), `carte/` (île + lieux), `lieux/`, `boss/` (Léviathan, Banian, Torea), `gardien/` (Gardien Alpha normal / apaisé / scène), `arena/`, `enclos/`, `fusion/`, `oeufs/`, `village/` (maisons dont Expéditions, Forge, Forge allumée), `fins/` (6 scènes de fin), `tiki/` (mascotte), `creatures/` (97 créatures, fond transparent).
- `captures/` : 22 **captures d'écran réelles** du jeu en 1080×1920 (téléphone) : carte, village, marché (boutique, objets, déco), cuisine, forge, expédition (camp, équipe, choix), couvoir, exercices, question de maths + bonne réponse, enclos, fusion, aide de Tiki, ManaDex, Arène (accueil + combat).
- `videos/` : 10 **enregistrements réels** des animations du jeu (MP4 vertical 1080×1920, silencieux) : éclosion d'un œuf, départ et retour d'expédition, Gardien apaisé, plantation des germes, île qui revit, labo au crépuscule, ciel des Expéditeurs, rituel de la Pierre, amélioration à la Forge.
- Les vidéos sont en 30 fps environ, fond d'écran réel ; les recadrer / accélérer librement. Tout le contenu est à nous : usage libre pour le trailer.

## Structure (storyboard)
| Temps | Scène | Image / animation | Texte à l'écran | Son |
|---|---|---|---|---|
| 0-3 s | **Accroche** : l'étoile filante tombe sur l'île, la Pierre qui chante s'allume | `img/intro/intro_meteor.webp` → `intro_stone.webp` ; zoom lent, traînée lumineuse, poussière de Mana | « Une étoile est tombée… » | Silence, souffle, un seul coup de gong grave, puis note cristalline |
| 3-8 s | **Le monde** : survol de l'île, les lieux s'allument un à un | `img/carte/carte_ile.webp` (travelling du Lagon vers la Forêt, la Plaine, la Caldeira) ; fonds `img/lieux/*` en fondus rapides | « Un monde à explorer » | Montée musicale douce, tambours polynésiens légers |
| 8-14 s | **Le défi** : une question de maths, la bonne réponse déclenche du Mana | **captures** `18_question_maths.jpg` → `19_question_bonne_reponse.jpg` (question → « Bravo ! ») ; animer un clic et une jauge de Mana ; effet particules cyan | « Réponds. Gagne du Mana. » | Clic satisfaisant, carillon de réussite |
| 14-20 s | **L'éclosion** : l'œuf craque, une créature apparaît, puis une chromatique 🌈 | `videos/v01_eclosion_oeuf.mp4` + `captures/12_oeufs.jpg` + `images/creatures/*` (mettre en avant 4-5 créatures variées : Tupa solaire, Fai éclipse, Aito du vent…) ; flash, éclats | « Fais éclore des créatures » | Craquement, « pop » magique, voix de créature (sons doux, non agressifs) |
| 20-26 s | **L'aventure** : enclos, fusion, expédition qui part, Forge qui s'allume | `captures/14_enclos.jpg`, `15_fusion.jpg`, `videos/v02_depart_expedition.mp4`, `v03_retour_expedition.mp4`, `v10_forge_amelioration.mp4`, `captures/02_village.jpg` | « Élève. Fusionne. Explore. Forge. » | Rythme qui s'accélère, petits « whoosh » de transition |
| 26-31 s | **Les gardiens** : combat d'Arène / boss (Léviathan, Banian, Torea) puis le Gardien Alpha | `img/boss/*_scene.webp`, `img/gardien/gardien_alpha*.webp`, `captures/21_arene_combat.jpg` ; plans courts, secousse caméra légère | « Affronte les gardiens » | Percussions épiques, impact, puis **silence d'une demi-seconde** |
| 31-35 s | **L'émotion** : le Gardien s'apaise, l'île reprend ses couleurs | `videos/v04_gardien_apaise.mp4`, `v05_plantation_germes.mp4`, `v06_ile_revit.mp4` (la carte passe du gris à la couleur, comme en jeu) | « Sauve Fenua » | Thème musical qui s'ouvre, chœur doux, accord lumineux |
| 35-38 s | **Appel à jouer** | Logo ManaLab (texte stylisé, lueur cyan) sur la Pierre qui chante ; Tiki le petit caméléon fait un signe | « ManaLab — Joue gratuitement » + URL / QR code | Dernière note tenue, « ting » final |

## Images du jeu à fournir à l'IA (déjà dans le dépôt)
`img/intro/*`, `img/carte/carte_ile.webp` et `lieu_*.webp`, `img/lieux/*`, `img/boss/*`, `img/gardien/*`, `img/arena/*`, `img/enclos/*`, `img/fusion/fusion_labo.webp`, `img/village/*` (maisons Expéditions, Forge, Forge allumée…), `img/fins/*` (6 scènes de fin), `img/creatures/*` (97 créatures, fond transparent), `img/tiki/*` (mascotte). Style de référence : rendu 3D stylisé « toy », liseré bleu-cyan du Mana, couleurs saturées.
**Important :** utiliser aussi les **vraies captures et vidéos** du jeu (dossiers `captures/` et `videos/`) : elles prouvent que c'est un vrai jeu. Les placer dans un cadre de téléphone ou en plein écran 9:16.

## Animations à demander
1. **Parallaxe** (3 plans) sur les grandes images de lieux : avant-plan feuillage, plan moyen, fond lointain.
2. **Particules de Mana** cyan qui flottent en continu (lucioles, poussière brillante) sur toutes les scènes.
3. **Transitions** : fondu au blanc lumineux et « whoosh » de feuilles / vagues, pas de coupes sèches (sauf dans la scène des gardiens).
4. **Créatures** : légère respiration / flottement (3-4 px), clignement, halo coloré selon le type (🌊 bleu, 🌿 vert, 🐾 orange).
5. **Carte qui revit** : l'île passe de grisé à couleur en 2 s, avec un arc-en-ciel et des fleurs qui s'illuminent.
6. **Texte** : apparition par « pop » doux, police ronde et épaisse, couleur blanche avec contour bleu nuit et lueur cyan.

## Son et musique
- **Musique** : orchestrale-ethnique, ukulélé + tambours (toere) + chœur féminin doux, synthés cristallins. Montée en 3 paliers (mystère → aventure → émotion). Libre de droits ou générée, **sans paroles anglaises** ; BPM ~100-110.
- **Bruitages** : gong, carillon de Mana, clic de réponse, craquement d'œuf, « pop » de créature, whoosh, impact de combat (doux), accord final. Pas de voix off obligatoire ; si voix : chaleureuse, jeune, en français, 2 phrases max (« Tes maths deviennent de la magie. ManaLab, joue gratuitement. »).
- Mixage : musique à -14 LUFS environ, bruitages bien nets, **jamais de bruit agressif** (tous publics, enfants compris).

## À éviter
Lave, feu menaçant, violence, sang, rouge agressif ; humains réalistes ; texte trop petit ; promesses fausses (le jeu est gratuit, sans publicité ni achat) ; plus de 3 mots par bandeau ; musique sous droits.

## Livrables
Version 9:16 (MP4 H.264, 30 fps, < 50 Mo) + version 16:9 + une **miniature** (la chromatique 🌈 devant la Pierre qui chante) + sous-titres `.srt` en français + 3 images fixes pour les réseaux.
