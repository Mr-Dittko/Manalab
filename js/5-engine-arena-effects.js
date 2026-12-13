/* ==========================================================================
   [5. ENGINE - ARÈNE : TECHNIQUES ET STATUTS]
   Une « technique » remplace l'attaque du tour : elle réussit avec une probabilité (affichée) et pose un statut
   sur l'ennemi (🔥 brûlure, ☠️ poison, ❄️ givre, 😴 étourdissement) ou sur toi (🛡️ bouclier, 💪 rage),
   ou soigne (💚 soin : 100 %, réservé aux créatures du biome Forêt). Les chiffres vivent dans CONFIG.ARENA.TECH.
   Garde-fous : pas de cumul d'un même statut (déjà actif = refusé), étourdissement suivi de 2 tours d'immunité,
   soin limité par créature et par combat. Extension de GameEngine — ZÉRO accès au DOM.
   Un statut est stocké dans `fighter.fx = [{ id, turns, n }]` (jamais sauvegardé : le combat ne l'est pas).
   ========================================================================== */
Object.assign(GameEngine, {
  // Techniques d'une espèce : 2 selon le type, étourdissement dès l'Épique, soin pour la Forêt
  arenaTechsOf(def) {
    const T = CONFIG.ARENA.TECH_BY_TYPE, list = (T[def.type] || []).slice();
    if (def.rarity === 'epic' || def.rarity === 'legendary') list.push('stun');
    if (def.biome === 'forest') list.push('heal');
    return list;
  },

  fxGet(f, id) { return (f.fx || []).find(x => x.id === id) || null; },
  fxBonus(f, key) { return (f.fx || []).reduce((s, x) => s + ((CONFIG.ARENA.TECH[x.id] || {})[key] || 0), 0); },
  // Vitesse réelle : le givre ralentit
  effSpeed(f) { return (f.speed || 0) * (this.fxGet(f, 'frost') ? CONFIG.ARENA.TECH.frost.speed : 1); },

  // Peut-on utiliser cette technique maintenant ? { id, hit, ok, why }
  arenaTechInfo(fight, f, id) {
    const T = CONFIG.ARENA.TECH[id], foe = fight.foes[fight.foeFront], A = CONFIG.ARENA;
    const target = ARENA_DATA.TECH[id].target === 'self' ? f : foe;
    if (fight.boss) return { id, hit: T.hit, ok: false, why: 'pas contre un boss' };
    let hit = Math.min(1, T.hit + (fight.boostActive && T.hit < 1 ? A.BOOST_ACC : 0)), ok = true, why = '';
    if (id === 'heal') {
      if ((f.healUsed || 0) >= T.perFight) { ok = false; why = 'déjà utilisé'; }
      else if (f.hp >= f.hpMax) { ok = false; why = 'PV pleins'; }
    } else if (this.fxGet(target, id)) { ok = false; why = 'déjà actif'; }
    else if (id === 'stun' && this.fxGet(target, 'immune')) { ok = false; why = 'il résiste'; }
    return { id, hit, ok, why };
  },

  // Applique une technique (côté joueur). Renvoie false si elle est impossible (le tour n'est pas consommé)
  _arenaTech(fight, id, ev) {
    const f = fight.team[fight.front], foe = fight.foes[fight.foeFront];
    if (!f || !(f.techs || []).includes(id) || !CONFIG.ARENA.TECH[id]) return false;
    const info = this.arenaTechInfo(fight, f, id), T = CONFIG.ARENA.TECH[id];
    if (!info.ok) return false;
    const self = ARENA_DATA.TECH[id].target === 'self', target = self ? f : foe, tIdx = self ? fight.front : fight.foeFront;
    if (id === 'heal') {
      const amount = Math.min(f.hpMax - f.hp, Math.round(f.hpMax * T.pct)), before = f.hp;
      f.hp += amount; f.healUsed = (f.healUsed || 0) + 1;
      ev.push({ t: 'heal', side: 'me', src: 'tech', name: f.name, amount, idx: fight.front, hpBefore: before, hpAfter: f.hp, hpMax: f.hpMax });
      return true;
    }
    const hit = this._arenaRng() < info.hit;
    fight.tries++; if (hit) fight.hits++; fight.expHits += info.hit; fight.boostActive = false;
    if (hit) target.fx.push({ id, turns: T.turns, n: 0 });
    ev.push({ t: 'tech', side: 'me', id, att: f.name, def: target.name, hit, chance: info.hit, defSide: self ? 'me' : 'foe', defIdx: tIdx });
    return true;
  },

  // L'ennemi du devant joue : étourdi, il passe son tour (puis 2 tours d'immunité)
  _arenaFoeAct(fight, ev) {
    const foe = fight.foes[fight.foeFront];
    if (!foe || foe.hp <= 0) return;
    const st = this.fxGet(foe, 'stun');
    if (st) {
      foe.fx = foe.fx.filter(x => x !== st);
      foe.fx.push({ id: 'immune', turns: CONFIG.ARENA.TECH.stun.immune, n: 0 });
      ev.push({ t: 'stunned', side: 'foe', name: foe.name });
      return;
    }
    this._arenaStrike(fight, 'foe', this._arenaFoeChoice(fight), ev);
  },

  // Fin de tour : dégâts progressifs (brûlure, poison) sur les créatures du devant, puis on use les durées
  _arenaTick(fight, ev) {
    for (const side of ['foe', 'me']) {
      if (fight.over) return;
      const arr = side === 'me' ? fight.team : fight.foes, idx = side === 'me' ? fight.front : fight.foeFront, u = arr[idx];
      if (!u || u.hp <= 0 || !u.fx || !u.fx.length) continue;
      let dmg = 0;
      for (const x of u.fx) {
        const T = CONFIG.ARENA.TECH[x.id] || {};
        if (x.id === 'burn') dmg += T.pct;
        if (x.id === 'poison') dmg += T.pct + T.step * x.n;
        x.n++; x.turns--;
      }
      const kinds = u.fx.filter(x => x.id === 'burn' || x.id === 'poison').map(x => x.id);
      u.fx = u.fx.filter(x => x.turns > 0);
      if (dmg <= 0) continue;
      const amount = Math.max(1, Math.round(u.hpMax * dmg)), before = u.hp;
      u.hp = Math.max(0, u.hp - amount);
      ev.push({ t: 'dot', side, name: u.name, kinds, amount, idx, hpBefore: before, hpAfter: u.hp, hpMax: u.hpMax });
      if (u.hp <= 0) this._arenaKoAdvance(fight, side, idx, ev);
    }
  },

  // Une créature tombe hors d'une attaque (brûlure…) : K.O., puis la suivante entre ou le combat est fini
  _arenaKoAdvance(fight, side, idx, ev) {
    ev.push({ t: 'ko', side, name: (side === 'me' ? fight.team : fight.foes)[idx].name, idx });
    const arr = side === 'me' ? fight.team : fight.foes, next = arr.findIndex(f => f.hp > 0);
    if (next < 0) { fight.over = true; fight.won = side === 'foe'; return; }
    if (side === 'foe') fight.foeFront = next; else { fight.front = next; this._arenaMark(fight); }
    ev.push({ t: 'enter', side, name: arr[next].name, idx: next, hp: arr[next].hp, hpMax: arr[next].hpMax });
  }
});
