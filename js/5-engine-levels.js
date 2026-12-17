/* ==========================================================================
   [5. ENGINE - NIVEAUX DES CRÉATURES]
   Chaque créature gagne de l'XP (`sp.xp`, absent = 0) en combattant ; son niveau (1 à LEVELS.MAX) se déduit de l'XP, plafonné par ses
   étoiles (★ = niv. 5, ★★ = 8, ★★★ = 10). L'XP qui dépasse le plafond reste « en réserve » et se libère quand la créature gagne une étoile.
   Chaque niveau donne +STAT_PER_LEVEL de puissance, PV (via la puissance), vitesse et défense en Arène — pas de production d'Éclats.
   Extension de GameEngine — ZÉRO accès au DOM. Aucune migration : `xp` absent = 0 = niveau 1.
   ========================================================================== */
Object.assign(GameEngine, {
  // XP cumulée pour atteindre le niveau n (n ≥ 1) : XP_STEP × (1 + 2 + … + (n−1))
  levelXpTotal(n) { return CONFIG.LEVELS.XP_STEP * (n * (n - 1) / 2); },
  levelFromXp(xp) { let L = 1; while (L < CONFIG.LEVELS.MAX && xp >= this.levelXpTotal(L + 1)) L++; return L; },
  levelCap(stars) { return CONFIG.LEVELS.CAP[Math.min(CONFIG.STARS.MAX, Math.max(1, stars | 0 || 1)) - 1]; },
  // Étoiles qui fixent le plafond de niveau : celles de la créature ; un compagnon (unique, donc sans fusion) est plafonné par son stade d'évolution (1 → ★1, 2 → ★★, 3 → ★★★)
  capStars(sp) { const d = sp && SPECIES[sp.speciesId]; return Math.max(this.starsOf(sp), d && d.companionOnly ? Math.min(CONFIG.STARS.MAX, d.stage || 1) : 1); },
  levelOf(sp) { return sp ? Math.min(this.levelCap(this.capStars(sp)), this.levelFromXp((sp && sp.xp) || 0)) : 1; },
  levelMult(level) { return 1 + CONFIG.LEVELS.STAT_PER_LEVEL * (Math.max(1, level | 0) - 1); },

  // Infos pour l'affichage : niveau, plafond, XP dans le niveau, XP nécessaire pour le suivant, XP en réserve (au plafond)
  levelInfo(sp) {
    const xp = (sp && sp.xp) || 0, level = this.levelOf(sp), cap = this.levelCap(this.capStars(sp));
    const lvlXp = this.levelFromXp(xp), atCap = level >= cap;
    return { level, cap, xp, atCap, maxed: level >= CONFIG.LEVELS.MAX, into: xp - this.levelXpTotal(level), need: level < CONFIG.LEVELS.MAX ? CONFIG.LEVELS.XP_STEP * level : 0, banked: atCap && lvlXp > level };
  },

  // Donne de l'XP (au plus jusqu'au niveau MAX). Renvoie { from, to, gained } (niveaux avant/après, plafond des étoiles compris)
  addXp(sp, amount) {
    if (!sp || !(amount > 0)) return { from: this.levelOf(sp), to: this.levelOf(sp), gained: 0 };
    const from = this.levelOf(sp), before = sp.xp || 0, max = this.levelXpTotal(CONFIG.LEVELS.MAX);
    sp.xp = Math.min(max, before + Math.round(amount));
    return { from, to: this.levelOf(sp), gained: sp.xp - before };
  },

  // --- Entraînement : une bonne réponse donne de l'XP à la créature choisie (limité par jour) ---
  // L'entraînement s'ouvre avec l'Arène (c'est là que l'XP et les niveaux sont expliqués) ; mode enseignant : toujours
  trainingOpen() { return !!state.teacherMode || !!state.unlocked.arena; },
  trainingLeft() { const t = state.training, P = CONFIG.LEVELS.TRAIN.PER_DAY; return t.day === this.bankDayNum() ? Math.max(0, P - t.used) : P; },
  // Appelé après une BONNE réponse. Renvoie { ok, gained, from, to } ou { ok: false }
  trainSpecimen(uid, diff) {
    const sp = state.specimens[uid], X = CONFIG.LEVELS.TRAIN.XP[diff];
    if (!sp || !X || !this.trainingOpen() || this.trainingLeft() <= 0) return { ok: false };
    const t = state.training, today = this.bankDayNum();
    if (t.day !== today) { t.day = today; t.used = 0; }
    t.used++;
    const r = this.addXp(sp, X);
    this.emit('stateChanged', { areas: ['arena'] });
    return { ok: true, ...r };
  },

  // XP gagnée à la fin d'un combat normal
  arenaXp(won, diff) { const X = CONFIG.LEVELS.XP_FIGHT; return won ? X.win[diff] : X.lose; }
});
