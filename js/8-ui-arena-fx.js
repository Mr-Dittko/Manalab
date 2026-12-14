/* ==========================================================================
   [8. UI - ARÈNE : ANIMATIONS DU COMBAT]
   Le moteur calcule tout le tour d'un coup (GameEngine.arenaTurn) et renvoie une
   liste d'événements ; ici on les JOUE un par un sur la scène déjà affichée
   (Web Animations API), puis arenaAction redessine l'écran avec l'état final.
   - Aucune règle de jeu : on ne fait que montrer ce que le moteur a décidé.
   - « Passer » (toucher la scène) : les animations sautent, l'état final s'applique.
   - prefers-reduced-motion : pas de déplacements ni de secousses, seulement les
     textes, les barres de PV et de courtes pauses.
   - Pendant l'animation, ar.busy bloque les actions et renderArena().
   ========================================================================== */
Object.assign(UI, {
  _asReduced() { return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches); },
  _asSleep(ms) { return this._ar.skip ? Promise.resolve() : new Promise(r => setTimeout(r, ms)); },
  _asEl(sel) { return document.querySelector('#tab-arena .arena-scene' + (sel ? ' ' + sel : '')); },
  _asUnit(side) { return this._asEl(`.as-unit.${side}`); },

  // Lance une animation ; sans effet si « Passer » ou mouvement réduit (sauf opts.always)
  _asAnim(el, kf, ms, opts = {}) {
    if (!el || !el.animate || this._ar.skip || (this._asReduced() && !opts.always)) return Promise.resolve();
    const { always, ...o } = opts;
    return el.animate(kf, { duration: ms, easing: 'ease-out', ...o }).finished.catch(() => {});
  },

  // Joue la liste d'événements d'un tour, puis rend la main (ar.busy repasse à false)
  async arenaPlay(events) {
    const ar = this._ar, f = ar.fight, root = document.getElementById('tab-arena');
    ar.busy = true; ar.skip = false;
    if (root) root.classList.add('arena-busy');
    // Unités déjà K.O. au début du tour = K.O. actuels moins ceux qui tombent dans ce tour
    const dead = { me: new Set(), foe: new Set() };
    f.team.forEach((t, i) => { if (t.hp <= 0) dead.me.add(i); });
    f.foes.forEach((t, i) => { if (t.hp <= 0) dead.foe.add(i); });
    events.forEach(e => { if (e.t === 'ko') dead[e.side].delete(e.idx); });
    try { for (const e of events) await this._asPlayEvent(e, dead); } catch (err) { console.warn('Arène : animation interrompue', err); } // une animation ne doit jamais bloquer le jeu
    ar.busy = false; ar.skip = false;
    if (root) root.classList.remove('arena-busy');
    const sc = this._asEl(''); if (sc) sc.classList.remove('calling');
  },

  async _asPlayEvent(e, dead) {
    const side = e.side, other = side === 'me' ? 'foe' : 'me';
    if (e.t === 'attack') return this._asAttack(e, side, other);
    if (e.t === 'rage') {
      this._asSnd('fx_ko');
      const sc = this._asEl('');
      if (sc) {
        if (!e.phase || e.phase === 3) sc.classList.add('enraged');
        const b = document.createElement('div'); b.className = 'as-rage'; b.textContent = e.label || '🔥 RAGE !'; if (e.label) b.style.fontSize = '1.5rem'; sc.appendChild(b);
        this._asAnim(sc, [{ transform: 'translate(0,0)' }, { transform: 'translate(-7px,4px)' }, { transform: 'translate(7px,-4px)' }, { transform: 'translate(-5px,-3px)' }, { transform: 'translate(0,0)' }], 520, { always: true });
        await this._asSleep(1300);
        b.remove();
      }
      return;
    }
    if (e.t === 'heal') {
      await this._asHealFx(side, e.src === 'tech' ? 'tech' : 'potion');
      this._asPop(side, `+${e.amount} PV`, 'heal');
      this._asSetHp(side, e.hpAfter, e.hpMax);
      return this._asSleep(700);
    }
    if (e.t === 'ko') {
      const u = this._asUnit(side);
      dead[side].add(e.idx); this._asSetPips(side, null, dead[side]);
      this._asSnd('fx_ko'); this._asPop(side, 'K.O. !', 'ko');
      if (u && side === 'foe' && this._ar.fight && this._ar.fight.boss) {   // le boss s'effondre : tremblements puis chute lente
        const fig = u.querySelector('.as-fig'), sc = this._asEl('');
        await this._asAnim(sc, [{ transform: 'translate(0,0)' }, { transform: 'translate(-8px,4px)' }, { transform: 'translate(8px,-4px)' }, { transform: 'translate(-6px,-3px)' }, { transform: 'translate(0,0)' }], 600, { always: true });
        if (this._ar.skip || this._asReduced() || !u.animate) u.style.opacity = '0';
        else await u.animate([{ opacity: 1, transform: 'translateY(0) scale(1)', filter: 'brightness(1)' }, { opacity: 1, transform: 'translateY(2%) scale(1)', filter: 'brightness(2.2) saturate(0.4)', offset: 0.25 }, { opacity: 0, transform: 'translateY(14%) scale(0.92)', filter: 'brightness(0.4)' }], { duration: 1500, easing: 'ease-in', fill: 'forwards' }).finished.catch(() => {});
        return this._asSleep(300);
      }
      if (u) {
        const sign = side === 'me' ? -1 : 1;
        if (this._ar.skip || this._asReduced() || !u.animate) u.style.opacity = '0';
        else u.animate([{ opacity: 1, transform: 'translateY(0) rotate(0)' }, { opacity: 0, transform: `translateY(28%) rotate(${sign * 18}deg)` }], { duration: 600, easing: 'ease-in', fill: 'forwards' });
      }
      return this._asSleep(750);
    }
    if (e.t === 'tech') {
      const d = ARENA_DATA.TECH[e.id], call = this._asEl('.as-call');
      if (call && !this._ar.skip) { call.textContent = `${e.att} · ${d.icon} ${d.name} (${Math.round(e.chance * 100)} %)`; this._asEl('').classList.add('calling'); }
      await this._asSleep(500);
      await this._asTechFx(e);
      this._asPop(e.defSide, e.hit ? (e.dmg ? `${d.icon} −${e.dmg}` : `${d.icon} ${d.name}`) : 'Raté !', e.hit ? (e.dmg ? 'dmg' : 'heal') : 'miss');
      if (e.hit && e.dmg) this._asSetHp('foe', e.hpAfter, e.hpMax);
      await this._asSleep(this._asReduced() ? 700 : 700);
      const cl = this._asEl(''); if (cl) cl.classList.remove('calling');
      return;
    }
    if (e.t === 'special') {
      const d = ARENA_DATA.SPECIAL[e.type], call = this._asEl('.as-call'), sc = this._asEl('');
      if (call && !this._ar.skip) { call.textContent = `✨ ${e.att} · ${d.icon} ${d.name}${e.ok ? '' : ' (réduit)'}`; if (sc) sc.classList.add('calling'); }
      this._asSnd('fx_enter'); await this._asSleep(700);
      await this._asSpecialFx(e, 'me', 'foe');
      e.healed.forEach(h => { if (h.idx === this._ar.fight.front) { this._asPop('me', `+${h.amount} PV`, 'heal'); this._asSetHp('me', h.hpAfter, h.hpMax); } });
      if (!e.dmg) {
        (e.statuses || []).forEach(id => this._asPop(id === 'shield' ? 'me' : 'foe', `${ARENA_DATA.TECH[id].icon} ${ARENA_DATA.TECH[id].name}`, 'heal'));
      } else {
        this._asAnim(sc, [{ transform: 'translate(0,0)' }, { transform: 'translate(-7px,4px)' }, { transform: 'translate(7px,-4px)' }, { transform: 'translate(-4px,0)' }, { transform: 'translate(0,0)' }], 420, { always: true });
        this._asPop('foe', `💥 −${e.dmg}`, 'crit'); this._asSetHp('foe', e.hpAfter, e.hpMax);
        if (e.selfHeal) { this._asPop('me', `+${e.selfHeal} PV`, 'heal'); this._asSetHp('me', e.selfHp, e.selfMax); }
        (e.statuses || []).forEach(id => this._asPop(id === 'shield' ? 'me' : 'foe', `${ARENA_DATA.TECH[id].icon} ${ARENA_DATA.TECH[id].name}`, 'heal'));
      }
      await this._asSleep(900);
      if (sc) sc.classList.remove('calling');
      return;
    }
    if (e.t === 'dot') {
      await this._asDotFx(side, e.kinds);
      this._asPop(side, `${ARENA_DATA.TECH[e.kinds[0]].icon} −${e.amount}`, 'dmg');
      this._asSetHp(side, e.hpAfter, e.hpMax);
      return this._asSleep(650);
    }
    if (e.t === 'charge') {
      const call = this._asEl('.as-call'), sc = this._asEl('');
      if (call && !this._ar.skip) { call.textContent = `⚠️ ${e.name} prépare ${e.special} !`; if (sc) sc.classList.add('calling'); }
      this._asSnd('fx_ko'); this._asPop('foe', '⚠️ Spéciale !', 'crit');
      await this._asSleep(1000); if (sc) sc.classList.remove('calling'); return;
    }
    if (e.t === 'foespecial') {
      const call = this._asEl('.as-call'), sc = this._asEl('');
      if (call && !this._ar.skip) { call.textContent = `⚡ ${e.att} · ${e.name}`; if (sc) sc.classList.add('calling'); }
      await this._asSleep(600);
      await this._asSpecialFx(e, 'foe', 'me');
      if (e.dmg > 0) { this._asAnim(sc, [{ transform: 'translate(0,0)' }, { transform: 'translate(-7px,4px)' }, { transform: 'translate(7px,-4px)' }, { transform: 'translate(-4px,0)' }, { transform: 'translate(0,0)' }], 420, { always: true }); this._asPop('me', `💥 −${e.dmg}`, 'crit'); }
      else this._asPop('me', e.choice === 'parry' ? '🛡️ Paré' : '💨 Esquivé !', 'heal');
      this._asSetHp('me', e.hpAfter, e.hpMax);
      (e.statuses || []).forEach(id => this._asPop(id === 'shield' ? 'foe' : 'me', `${ARENA_DATA.TECH[id].icon} ${ARENA_DATA.TECH[id].name}`, 'heal'));
      if (e.selfHeal) { this._asPop('foe', `+${e.selfHeal} PV`, 'heal'); this._asSetHp('foe', e.foeHpAfter, e.foeHpMax); }
      await this._asSleep(900); if (sc) sc.classList.remove('calling'); return;
    }
    if (e.t === 'reflect') { this._asPop('foe', `🌵 −${e.amount}`, 'dmg'); this._asSetHp('foe', e.hpAfter, e.hpMax); return this._asSleep(650); }
    if (e.t === 'stunned') { this._asPop(side, '😴 Étourdi !', 'miss'); return this._asSleep(800); }
    if (e.t === 'enter' || e.t === 'swap') return this._asEnter(e, side, dead);
  },

  // Élan de l'attaquant, impact (secousse, éclair, dégâts) ou esquive
  async _asAttack(e, side, other) {
    const att = this._asUnit(side), def = this._asUnit(other), sc = this._asEl('');
    const name = e.label || (ARENA_DATA.ATTACKS[e.attackId].names[e.attType]) || 'Attaque';
    const call = this._asEl('.as-call');
    if (call && !this._ar.skip) { call.textContent = `${e.att} · ${name} (${Math.round(e.info.hit * 100)} %)`; if (sc) sc.classList.add('calling'); }
    await this._asSleep(380);
    let lunge = Promise.resolve();
    const ranged = this._asFxInfo(e).ranged;
    if (att && def) {
      const a = att.getBoundingClientRect(), d = def.getBoundingClientRect();
      const k = ranged ? 0.15 : 0.55; // tir : petit élan pour lancer ; mêlée : on fonce sur l'adversaire
      const dx = (d.left + d.width / 2 - a.left - a.width / 2) * k, dy = (d.top + d.height / 2 - a.top - a.height / 2) * k;
      lunge = this._asAnim(att, [{ transform: 'translate(0,0) scale(1)' }, { transform: `translate(${dx}px,${dy}px) scale(${ranged ? 1.12 : 1.08})`, offset: ranged ? 0.3 : 0.45 }, { transform: 'translate(0,0) scale(1)' }], 400);
    }
    this._asFxLaunch(e, att, def);
    await this._asSleep(this._asFxFlight(e)); // moment de l'impact
    this._asFxImpact(e, def, e.crit);
    if (e.hit) {
      const fig = def && def.querySelector('.as-fig');
      const sh = { sure: 6, std: 9, risky: 14 }[e.attackId] || 8; // la secousse grandit avec le palier
      this._asAnim(def, [{ transform: 'translateX(0)' }, { transform: `translateX(${-sh}px)` }, { transform: `translateX(${sh - 1}px)` }, { transform: `translateX(${-sh / 2}px)` }, { transform: 'translateX(0)' }], 340);
      this._asAnim(fig, [{ filter: 'brightness(1)' }, { filter: 'brightness(3) saturate(0.3)' }, { filter: 'brightness(1)' }], 300, { always: true });
      this._asPop(other, e.crit ? `💥 CRITIQUE ! −${e.dmg}` : `−${e.dmg}`, e.crit ? 'crit' : 'dmg');
      if (e.crit) this._asAnim(sc, [{ transform: 'translate(0,0)' }, { transform: 'translate(-5px,3px)' }, { transform: 'translate(5px,-3px)' }, { transform: 'translate(-3px,0)' }, { transform: 'translate(0,0)' }], 320);
      this._asSetHp(other, e.hpAfter, e.hpMax);
    } else {
      const away = side === 'me' ? 18 : -18;
      this._asAnim(def, [{ transform: 'translateX(0)', opacity: 1 }, { transform: `translateX(${away}px)`, opacity: 0.55 }, { transform: 'translateX(0)', opacity: 1 }], 420);
      this._asPop(other, 'Raté !', 'miss');
    }
    await lunge;
    await this._asSleep(this._asReduced() ? 700 : 450);
    const cl = this._asEl(''); if (cl) cl.classList.remove('calling');
  },

  // Une nouvelle créature entre (après un K.O. ou un changement choisi)
  async _asEnter(e, side, dead) {
    const f = this._ar.fight, arr = side === 'me' ? f.team : f.foes, u = arr[e.idx];
    const unit = this._asUnit(side), hud = this._asEl(`.as-hud.${side}`);
    if (!u || !unit || !hud) return;
    if (unit.getAnimations) unit.getAnimations().forEach(a => a.cancel());
    unit.style.opacity = ''; this._asSnd('fx_enter');
    unit.querySelector('.as-fig').innerHTML = this._unitArt(u);
    hud.innerHTML = this._asHudInner(u, { hp: e.hp, hpMax: e.hpMax }, arr, e.idx, dead[side]);
    this._asAnim(unit, [{ opacity: 0, transform: 'scale(0.4)' }, { opacity: 1, transform: 'scale(1.1)', offset: 0.7 }, { opacity: 1, transform: 'scale(1)' }], 450, { always: true });
    return this._asSleep(550);
  },

  // Texte flottant au-dessus d'une créature (dégâts, Raté, K.O., soin)
  _asPop(side, text, cls) {
    const sc = this._asEl(''), unit = this._asUnit(side);
    if (!sc || !unit || this._ar.skip) return;
    const r = unit.getBoundingClientRect(), s = sc.getBoundingClientRect();
    const n = document.createElement('div');
    n.className = `as-pop ${cls}`; n.textContent = text;
    n.style.left = (r.left - s.left + r.width / 2) + 'px'; n.style.top = (r.top - s.top + r.height * 0.18) + 'px';
    sc.appendChild(n);
    const done = () => n.remove();
    if (!n.animate) { setTimeout(done, 900); return; }
    const mv = this._asReduced() ? ['translate(-50%,0)', 'translate(-50%,0)', 'translate(-50%,0)', 'translate(-50%,0)'] : ['translate(-50%,0) scale(0.6)', 'translate(-50%,-14px) scale(1.15)', 'translate(-50%,-30px) scale(1)', 'translate(-50%,-42px) scale(1)'];
    n.animate([{ opacity: 0, transform: mv[0] }, { opacity: 1, transform: mv[1], offset: 0.25 }, { opacity: 1, transform: mv[2], offset: 0.75 }, { opacity: 0, transform: mv[3] }], { duration: 1000, easing: 'ease-out' }).finished.then(done, done);
  },

  // Barre et texte de PV (la barre glisse grâce à la transition CSS)
  _asSetHp(side, hp, hpMax) {
    const hud = this._asEl(`.as-hud.${side}`);
    if (!hud) return;
    const pct = Math.max(0, Math.round((hp / hpMax) * 100)), fill = hud.querySelector('.progress-fill'), txt = hud.querySelector('small');
    if (fill) {
      fill.style.transition = 'width 0.5s ease';
      fill.style.width = pct + '%';
      fill.style.background = `linear-gradient(90deg,${pct > 50 ? '#22d39c,#14b8a6' : pct > 25 ? '#facc15,#f59e0b' : '#fb7185,#e11d48'})`;
    }
    if (txt) txt.textContent = `${Math.ceil(hp)} / ${hpMax} PV`;
  },

  // Pastilles d'équipe : `front` null = on ne change que les K.O.
  _asSetPips(side, front, dead) {
    const pips = this._asEl(`.as-hud.${side} .as-pips`);
    if (!pips) return;
    [...pips.children].forEach((p, i) => { p.classList.toggle('ko', dead.has(i)); if (front !== null) p.classList.toggle('on', i === front && !dead.has(i)); });
  }
});
