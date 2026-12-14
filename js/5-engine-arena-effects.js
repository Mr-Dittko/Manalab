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
  // Toutes les techniques d'une espèce avec leur niveau de déblocage : 2 de base selon le type, étourdissement dès l'Épique,
  // soin pour la Forêt (niv. 7), signature du type (niv. 10)
  arenaTechList(def) {
    const A = CONFIG.ARENA, L = A.TECH_LEVEL, base = (A.TECH_BY_TYPE[def.type] || []).map((id, i) => ({ id, lvl: L.base[i] || L.base[L.base.length - 1] }));
    const extra = [];
    if (def.rarity === 'epic' || def.rarity === 'legendary') extra.push({ id: 'stun', lvl: L.extra });
    if (def.biome === 'forest') extra.push({ id: 'heal', lvl: L.extra });
    const sig = A.TECH_SIGNATURE[def.type];
    return [...base, ...extra, ...(sig ? [{ id: sig, lvl: L.signature }] : [])];
  },
  arenaTechsOf(def) { return this.arenaTechList(def).map(t => t.id); },
  arenaTechsAt(def, level) { return this.arenaTechList(def).filter(t => t.lvl <= level).map(t => t.id); },
  // Ce que débloque ce niveau (pour l'annonce après un combat) : [{ kind: 'tech'|'special', id }]
  arenaUnlocksAt(def, level) {
    const out = this.arenaTechList(def).filter(t => t.lvl === level).map(t => ({ kind: 'tech', id: t.id }));
    if (CONFIG.ARENA.SPECIAL.LEVEL === level) out.push({ kind: 'special', id: def.type });
    return out;
  },

  fxGet(f, id) { return (f.fx || []).find(x => x.id === id) || null; },
  fxBonus(f, key) { return (f.fx || []).reduce((s, x) => s + ((CONFIG.ARENA.TECH[x.id] || {})[key] || 0), 0); },
  // Vitesse réelle : le givre ralentit
  effSpeed(f) { return (f.speed || 0) * (this.fxGet(f, 'frost') ? CONFIG.ARENA.TECH.frost.speed : 1); },

  // Peut-on utiliser cette technique maintenant ? { id, hit, ok, why } (f = ta créature ou un ennemi du devant)
  arenaTechInfo(fight, f, id) {
    const T = CONFIG.ARENA.TECH[id], A = CONFIG.ARENA, side = fight.foes.includes(f) ? 'foe' : 'me';
    const opp = side === 'me' ? fight.foes[fight.foeFront] : fight.team[fight.front];
    const target = ARENA_DATA.TECH[id].target === 'self' ? f : opp;
    if (fight.boss && side === 'foe') return { id, hit: T.hit, ok: false, why: 'le boss a son propre jeu' };
    let hit = Math.min(1, T.hit + (side === 'me' && fight.boostActive && T.hit < 1 ? A.BOOST_ACC : 0)), ok = true, why = '';
    if (id === 'heal') {
      if ((f.healUsed || 0) >= T.perFight) { ok = false; why = 'déjà utilisé'; }
      else if (f.hp >= f.hpMax) { ok = false; why = 'PV pleins'; }
    } else if (id === 'tide') {
      if (f.hp >= f.hpMax && this.fxGet(opp, 'frost')) { ok = false; why = 'inutile'; }
    } else if (this.fxGet(target, id)) { ok = false; why = 'déjà actif'; }
    else if (id === 'stun' && (this.fxGet(target, 'immune') || (fight.boss && target === opp && side === 'me'))) { ok = false; why = 'il résiste'; }
    else if (id === 'frost' && fight.boss && side === 'me') { ok = false; why = 'il résiste'; }
    return { id, hit, ok, why };
  },

  // Applique une technique de `side` ('me' = toi, 'foe' = l'ennemi du devant). Renvoie false si impossible (le tour n'est pas consommé)
  _arenaTech(fight, id, ev, side = 'me') {
    const me = side === 'me', oppSide = me ? 'foe' : 'me';
    const f = me ? fight.team[fight.front] : fight.foes[fight.foeFront], opp = me ? fight.foes[fight.foeFront] : fight.team[fight.front];
    const fIdx = me ? fight.front : fight.foeFront, oIdx = me ? fight.foeFront : fight.front;
    if (!f || !(f.techs || []).includes(id) || !CONFIG.ARENA.TECH[id]) return false;
    const info = this.arenaTechInfo(fight, f, id), T = CONFIG.ARENA.TECH[id];
    if (!info.ok) return false;
    const self = ARENA_DATA.TECH[id].target === 'self', target = self ? f : opp, tIdx = self ? fIdx : oIdx;
    if (id === 'heal') {
      const amount = Math.min(f.hpMax - f.hp, Math.round(f.hpMax * T.pct)), before = f.hp;
      f.hp += amount; f.healUsed = (f.healUsed || 0) + 1;
      ev.push({ t: 'heal', side, src: 'tech', name: f.name, amount, idx: fIdx, hpBefore: before, hpAfter: f.hp, hpMax: f.hpMax });
      return true;
    }
    const hit = this._arenaRng() < info.hit;
    if (me) { fight.tries++; if (hit) fight.hits++; fight.expHits += info.hit; fight.boostActive = false; }
    const e = { t: 'tech', side, id, att: f.name, def: target.name, hit, chance: info.hit, defSide: self ? side : oppSide, defIdx: tIdx };
    if (hit && id === 'bleed') { // coup immédiat (soumis à la défense) + saignement
      const dmg = Math.max(1, Math.round(f.power * (1 + (me ? fight.bonus : 0) + this.fxBonus(f, 'dmg')) * T.mult * this.arenaTypeMult(f.type, opp.type) * this.defenseFactor(opp)));
      e.hpBefore = opp.hp; opp.hp = Math.max(0, opp.hp - dmg); e.dmg = dmg; e.hpAfter = opp.hp; e.hpMax = opp.hpMax; if (me) fight.dmgDealt += dmg;
    }
    if (hit && id !== 'tide') target.fx.push({ id, turns: T.turns, n: 0 });
    ev.push(e);
    if (hit && id === 'tide') { // soigne et gèle
      const amount = Math.min(f.hpMax - f.hp, Math.round(f.hpMax * T.pct)), before = f.hp; f.hp += amount;
      if (amount > 0) ev.push({ t: 'heal', side, src: 'tech', name: f.name, amount, idx: fIdx, hpBefore: before, hpAfter: f.hp, hpMax: f.hpMax });
      if (!this.fxGet(opp, 'frost')) opp.fx.push({ id: 'frost', turns: CONFIG.ARENA.TECH.frost.turns, n: 0 });
    }
    if (e.dmg && opp.hp <= 0) this._arenaKoAdvance(fight, oppSide, oIdx, ev);
    return true;
  },

  // Les ennemis utilisent parfois une technique à la place de leur attaque (probabilité selon la difficulté, jamais contre/avec un boss)
  _arenaFoeTech(fight) {
    if (fight.boss) return null;   // le boss a son propre système
    const foe = fight.foes[fight.foeFront], p = CONFIG.ARENA.ENEMY_TECH[fight.diff] || 0;
    if (!foe || !(foe.techs || []).length || this._arenaRng() >= p) return null;
    const ok = foe.techs.filter(id => this.arenaTechInfo(fight, foe, id).ok);
    return ok.length ? ok[Math.floor(this._arenaRng() * ok.length)] : null;
  },

  // Ta créature étourdie passe son tour (puis 2 tours d'immunité). Renvoie true si elle est étourdie.
  _arenaMeStunned(fight, ev) {
    const me = fight.team[fight.front], st = me && this.fxGet(me, 'stun');
    if (!st) return false;
    me.fx = me.fx.filter(x => x !== st);
    me.fx.push({ id: 'immune', turns: CONFIG.ARENA.TECH.stun.immune, n: 0 });
    ev.push({ t: 'stunned', side: 'me', name: me.name });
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
    if (this.arenaFoeSpecialReady(fight)) { // il annonce sa spéciale : tu choisiras Parer ou Esquiver avant qu'elle ne frappe
      fight.foePending = this._arenaFoePrepareSpecial(fight); foe.specialUsed = true; foe.charge = 0;
      ev.push({ t: 'charge', side: 'foe', name: foe.name, special: fight.foePending.name, idx: fight.foeFront });
      return;
    }
    const tech = this._arenaFoeTech(fight);
    if (tech) this._arenaTech(fight, tech, ev, 'foe'); else this._arenaStrike(fight, 'foe', this._arenaFoeChoice(fight), ev);
    if (foe.hp > 0) foe.charge = Math.min(CONFIG.ARENA.SPECIAL.CHARGE, (foe.charge || 0) + 1); // agir remplit sa jauge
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
        if (x.id === 'burn' || x.id === 'bleed') dmg += T.pct;
        if (x.id === 'poison') dmg += T.pct + T.step * x.n;
        if (x.id === 'stun') continue; // l'étourdissement ne s'use qu'en faisant perdre un tour (jamais au tick)
        x.n++; x.turns--;
      }
      const kinds = u.fx.filter(x => x.id === 'burn' || x.id === 'poison' || x.id === 'bleed').map(x => x.id);
      u.fx = u.fx.filter(x => x.turns > 0);
      if (dmg <= 0) continue;
      if (fight.boss && side === 'foe') dmg *= CONFIG.BOSSFIGHT.DOT_MULT;   // un boss a beaucoup de PV : le % de ses PV serait énorme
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

/* --- Attaque spéciale : 1 fois par créature et par combat, jauge pleine + question de maths (réussie ou non) --- */
Object.assign(GameEngine, {
  // Version de la spéciale selon le type et la rareté de la créature
  arenaSpecialDef(f) { const B = CONFIG.ARENA.SPECIAL.BY_RARITY[f.type]; return B[f.rarity] || B.common; },
  // Applique un statut de la spéciale (sans jet : la réponse juste suffit) ; l'étourdissement respecte l'immunité
  _specialStatus(target, id) {
    if (this.fxGet(target, id)) return false;
    if (id === 'stun' && this.fxGet(target, 'immune')) return false;
    if ((id === 'stun' || id === 'frost') && target.boss) return false;   // un boss résiste
    target.fx.push({ id, turns: CONFIG.ARENA.TECH[id].turns, n: 0 }); return true;
  },
  arenaSpecialInfo(fight, f) {
    const S = CONFIG.ARENA.SPECIAL, charge = Math.min(S.CHARGE, f.charge || 0);
    const why = (f.level || 1) < S.LEVEL ? `niv. ${S.LEVEL}` : f.specialUsed ? 'déjà utilisée' : charge < S.CHARGE ? 'jauge pas pleine' : '';
    return { ok: !why, charge, need: S.CHARGE, why };
  },

  // ok = la question de maths a été réussie (effet complet) ; sinon effet réduit (jamais zéro)
  _arenaSpecial(fight, ok, ev) {
    const S = CONFIG.ARENA.SPECIAL, f = fight.team[fight.front], foe = fight.foes[fight.foeFront], k = ok ? 1 : (S.FAIL[f.type] || 0.5);
    f.specialUsed = true; f.charge = 0;
    const V = this.arenaSpecialDef(f), st = [];
    const e = { t: 'special', side: 'me', att: f.name, type: f.type, rarity: f.rarity, ok, def: foe.name, defIdx: fight.foeFront, dmg: 0, healed: [], status: null, statuses: st, selfHeal: 0, purged: 0, hpBefore: foe.hp, hpAfter: foe.hp, hpMax: foe.hpMax };
    if (V.heal) {
      fight.team.forEach((t, i) => {
        if (t.hp <= 0) return;
        const amount = Math.min(t.hpMax - t.hp, Math.round(t.hpMax * V.heal * k)); t.hp += amount;
        if (amount > 0) e.healed.push({ name: t.name, amount, idx: i, hpAfter: t.hp, hpMax: t.hpMax });
      });
    }
    if (V.dmg) {
      const dmg = Math.max(1, Math.round(f.power * (1 + fight.bonus + this.fxBonus(f, 'dmg')) * V.dmg * this.arenaTypeMult(f.type, foe.type) * k * (fight.boss ? CONFIG.BOSSFIGHT.SPECIAL_DMG : 1))); // ignore la défense ; un peu moins contre un boss
      foe.hp = Math.max(0, foe.hp - dmg); e.dmg = dmg; e.hpAfter = foe.hp;
      fight.dmgDealt += dmg;
    }
    if (V.selfHeal && f.hp > 0) { const a = Math.min(f.hpMax - f.hp, Math.round(f.hpMax * V.selfHeal * k)); f.hp += a; e.selfHeal = a; e.selfHp = f.hp; e.selfMax = f.hpMax; }
    if (ok) { // effets supplémentaires : seulement si la réponse est juste
      if (foe.hp > 0) for (const id of ['burn', 'frost', 'poison', 'stun']) if (V[id]) {
        // équipe déjà en pleine forme : le soin ne sert à rien, le poison dure 1 tour de plus
        if (id === 'poison' && V.heal && !e.healed.length && !this.fxGet(foe, 'poison')) { foe.fx.push({ id: 'poison', turns: CONFIG.ARENA.TECH.poison.turns + 1, n: 0 }); st.push('poison'); continue; }
        if (this._specialStatus(foe, id)) st.push(id);
      }
      if (V.shield) fight.team.forEach(t => { if (t.hp > 0 && !this.fxGet(t, 'shield')) t.fx.push({ id: 'shield', turns: CONFIG.ARENA.TECH.shield.turns, n: 0 }); }), st.push('shield');
      if (V.purge) fight.team.forEach(t => { const bad = t.fx.filter(x => ['burn', 'poison', 'bleed', 'frost', 'stun'].includes(x.id)); e.purged += bad.length; t.fx = t.fx.filter(x => !bad.includes(x)); });
    }
    e.status = st[0] || null;
    ev.push(e);
    if (foe.hp <= 0) this._arenaKoAdvance(fight, 'foe', fight.foeFront, ev);
    return true;
  }
});

/* --- Spéciale des ennemis : annoncée (Parer ou Esquiver, comme les boss), niveau ≥ 5, une fois par ennemi --- */
Object.assign(GameEngine, {
  arenaFoeSpecialReady(fight) {
    const foe = fight.foes[fight.foeFront], S = CONFIG.ARENA.SPECIAL;
    return !!(!fight.boss && foe && foe.hp > 0 && (foe.level || 1) >= S.LEVEL && !foe.specialUsed && (foe.charge || 0) >= S.CHARGE && !fight.foePending);
  },

  _arenaFoePrepareSpecial(fight) {
    const E = CONFIG.ARENA.ENEMY_SPECIAL, foe = fight.foes[fight.foeFront], def = fight.team[fight.front];
    const dodge = E.DODGE[Math.floor(this._arenaRng() * E.DODGE.length)];
    const V = this.arenaSpecialDef(foe);
    let dmg = foe.power * (V.dmg || E.DMG[foe.type]) * E.DMG_MULT * this.arenaTypeMult(foe.type, def.type);
    if (foe.type !== 'Faune') dmg *= this.defenseFactor(def); // seule la Faune ignore la défense
    dmg = Math.max(1, Math.round(dmg));
    const parry = Math.round(dmg * E.PARRY);
    return { name: ARENA_DATA.SPECIAL[foe.type].name, type: foe.type, rarity: foe.rarity, dmg, parry, dodge, expParry: parry, expDodge: Math.round(dmg * (1 - dodge) * 10) / 10, best: dodge > E.PARRY ? 'dodge' : 'parry', foeIdx: fight.foeFront };
  },

  // choice : 'parry' | 'dodge'. Renvoie les événements joués.
  arenaFoeSpecialChoice(fight, choice) {
    const sp = fight.foePending, ev = [];
    if (!sp || fight.over) return ev;
    fight.foePending = null;
    const E = CONFIG.ARENA.ENEMY_SPECIAL, foe = fight.foes[sp.foeIdx], def = fight.team[fight.front];
    const dodged = choice === 'dodge' && this._arenaRng() < sp.dodge;
    const dmg = choice === 'parry' ? sp.parry : dodged ? 0 : sp.dmg, hpBefore = def.hp;
    def.hp = Math.max(0, def.hp - dmg);
    const e = { t: 'foespecial', side: 'foe', att: foe.name, name: sp.name, type: sp.type, rarity: sp.rarity, choice, dodged, dmg, def: def.name, defIdx: fight.front, hpBefore, hpAfter: def.hp, hpMax: def.hpMax, status: null, selfHeal: 0 };
    const V = this.arenaSpecialDef(foe), st = [];
    if (choice === 'dodge' && !dodged && dmg > 0) { // plein tarif : les statuts s'appliquent
      if (def.hp > 0) for (const id of ['burn', 'frost', 'poison', 'stun']) if (V[id]) {
        if (id === 'stun' && def.fx.some(x => x.id === 'immune')) continue;
        if (!this.fxGet(def, id)) { def.fx.push({ id, turns: CONFIG.ARENA.TECH[id].turns, n: 0 }); st.push(id); }
      }
      if (V.shield) { fight.foes.forEach(t => { if (t.hp > 0 && !this.fxGet(t, 'shield')) t.fx.push({ id: 'shield', turns: CONFIG.ARENA.TECH.shield.turns, n: 0 }); }); st.push('shield'); }
    }
    e.status = st[0] || null; e.statuses = st;
    const heal = V.selfHeal || (V.heal ? E.SELF_HEAL * V.heal / 0.35 : 0);
    if (heal && foe.hp > 0) { const a = Math.min(foe.hpMax - foe.hp, Math.round(foe.hpMax * heal)); foe.hp += a; e.selfHeal = a; e.foeHpAfter = foe.hp; e.foeHpMax = foe.hpMax; }
    if (V.purge) foe.fx = foe.fx.filter(x => !['burn', 'poison', 'bleed', 'frost', 'stun'].includes(x.id));
    ev.push(e);
    if (def.hp <= 0) this._arenaKoAdvance(fight, 'me', fight.front, ev);
    if (fight.over) this._arenaFinish(fight);
    return ev;
  }
});
