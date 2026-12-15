# ManaLab — Pack « Maisons du Village » : 2 images à produire

> Le Village affiche 4 maisons illustrées (Marché, Cuisine, Banque + 2 nouvelles). Deux images manquent : le **Camp d'expédition** et la **Forge**.
> Tant qu'elles n'existent pas, le jeu affiche un dessin de secours : rien ne casse. Dès que les fichiers sont dans `img/village/`, le jeu les prend tout seul.

## Mode d'emploi (5 minutes)
1. Ouvre l'IA graphique qui a fait les maisons existantes (même conversation si possible : cela garde le style).
2. Colle le **Bloc commun** ci-dessous et joins **les 4 images** de `references_style/` (3 maisons + une vue du village).
3. Donne **un prompt à la fois** (A puis B). Demande 3 à 4 variantes, garde la plus belle, vérifie la **liste de contrôle**.
4. Renvoie les fichiers avec **exactement** ces noms : `maison_expedition.webp` et `maison_forge.webp` (WebP, ou PNG/JPG : je convertis).

## Bloc commun (à coller en premier)
```
Je termine les visuels du village du jeu éducatif ManaLab (thème Polynésie + science-fiction douce, public 13-15 ans, jeu sur téléphone).
Les images jointes sont la RÉFÉRENCE DE STYLE ABSOLUE : maisons de jeu en rendu 3D stylisé "toy", volumes doux et arrondis, matières brillantes,
lumière chaude venant du haut-gauche, toits de chaume, bois sculpté de motifs polynésiens (spirales koru), cristaux de Mana turquoise lumineux (#2ef2e0 / #0ea5e9),
couleurs vives et saturées, ambiance bienveillante.
Je te demande une NOUVELLE MAISON À LA FOIS, du même style, vue de trois quarts légèrement plongeante (comme les maisons jointes), sur FOND TRANSPARENT (PNG/WebP avec canal alpha),
avec une ombre douce au sol. Image 600 x 540 px (ou 1200 x 1080 : le jeu réduit). La maison occupe ~85 % de la largeur, centrée, avec un peu de marge autour.
RÈGLES : aucun texte, logo, panneau écrit, filigrane ; aucun personnage humain ni créature ; pas de fond (pas de sol, de mer ni de ciel autour) ; la même échelle que les maisons jointes ;
le Mana = cristaux et lueurs turquoise, jamais de rouge menaçant.
```

## A. `maison_expedition.webp` — Camp d'expédition
```
Stylized 3D cartoon game asset, Polynesian explorer's base camp: a large canvas-and-thatch tent with carved wooden poles, a red pennant flag on top,
a small wooden map table with a rolled map and a brass compass, an explorer's backpack, a rope coil and a small lantern, a glowing turquoise mana crystal on the side.
Warm lively colors, three-quarter top-down view, soft ground shadow, transparent background, 600x540, same style as the attached houses.
```
Liste de contrôle : fanion rouge bien visible au sommet (le jeu superpose un badge en haut à droite : laisser cette zone dégagée) · tente reconnaissable de loin à 120 px de large · pas de texte sur la carte.

## B. `maison_forge.webp` — La Forge
```
Stylized 3D cartoon game asset, Polynesian tropical forge hut: a stone-and-wood workshop with a thatched roof, a glowing orange furnace with a chimney and a thin puff of light smoke,
a stone anvil with a small hammer, racks of tools, a few sparks, turquoise mana crystals embedded in the stone walls. Warm fire light from the furnace,
three-quarter top-down view, soft ground shadow, transparent background, 600x540, same style as the attached houses.
```
Liste de contrôle : fournaise orange chaude (c'est le seul point « feu » autorisé : petit, joyeux, jamais menaçant) · cheminée à droite ou au centre · enclume visible au premier plan · lisible à 120 px de large.

## Option (si tu as le temps) : variante « active » de la Forge
`maison_forge_lit.webp` : même image, fournaise plus brillante, étincelles plus nombreuses (pas encore branchée dans le jeu : à signaler quand elle existe).

## Où mettre les fichiers
`img/village/maison_expedition.webp` et `img/village/maison_forge.webp`. Ajoute-les ensuite à `sw.js` (liste des fichiers du cache hors-ligne) : je m'en charge dès que je les reçois.
