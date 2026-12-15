/* ==========================================================================
   [8. UI - FORGE]
   Village › Forge : améliorer des objets (% de réussite) et fabriquer (proportionnalité). Aucune règle ici : GameEngine.forge*.
   ========================================================================== */
Object.assign(UI, {
  _fg: { kind: 'amulet', from: 1, extra: 0, n: 2, coral: 0, sap: 0 },

  _fgMats() { const D = EXPEDITION_DATA.MATS; return Object.keys(D).map(id => `${D[id].icon} ${GameEngine.forgeMat(id)}`).join(' · '); },
  _fgKinds() { const F = this._fg, O = MARKET_DATA.OBJECTS; return `<div class="fg-chips">${CONFIG.ITEMS.ORDER.map(k => `<button type="button" class="tr-chip${F.kind === k ? ' on' : ''}" data-action="market" data-do="fg-kind" data-v="${k}" aria-pressed="${F.kind === k}">${O[k].icon} ${O[k].name.split(' ')[0]}</button>`).join('')}</div>`; },
  _fgBind() {
    document.querySelectorAll('#modal-box [data-action="market"]').forEach(b => b.addEventListener('click', () => this.forgeAction({ do: b.dataset.do, v: b.dataset.v })));
    const c = document.getElementById('btn-fg-close'); if (c) c.addEventListener('click', () => { this.closeModal(); this.renderDirty(); });
  },

  openForge() {
    if (!GameEngine.forgeOpen()) { this.showToast('🔒 La Forge ouvre après le boss de la Forêt.', 'cyan'); return; }
    if (!state.seenTips.forge) return this._forgeTuto(0);
    this.openModal(`<h2 style="text-align:center;margin-bottom:4px;">⚒️ La Forge <button class="tip-btn" data-action="market" data-do="fg-tuto-0" aria-label="Aide">❓</button></h2>
      <p class="mk-note" style="text-align:center;">Tes matériaux d’expédition (🪸🪵🪶) servent ici.</p>
      <p class="fg-box">${this._fgMats()}</p>
      <div class="fg-menu">
        <button class="btn btn-primary" data-action="market" data-do="fg-craft"><strong>① 🔨 Fabriquer</strong><small>Crée des objets niveau I avec tes matériaux, sans dépenser d’Éclats</small></button>
        <button class="btn btn-gold" data-action="market" data-do="fg-up"><strong>② ⚒️ Améliorer</strong><small>2 objets identiques → 1 objet du niveau au-dessus (jusqu’au IV)</small></button>
      </div>
      <p class="mk-note" style="text-align:center;">Fabrique, puis améliore : c’est comme ça qu’on obtient le niveau IV.</p>
      <button class="btn btn-ghost" style="width:100%;" id="btn-fg-close">Fermer</button>`);
    this._fgBind();
  },

  // Tutoriel de Tiki (1re ouverture, puis bouton ❓) : 3 écrans courts
  _FG_TUTO: [
    { t: '⚒️ Bienvenue à la Forge !', l: ['Tes expéditions rapportent des matériaux : 🪸 corail (Lagon), 🪵 sève (Forêt), 🪶 plume (Plaine).', 'Ici, tu les transformes en objets pour tes créatures.', 'Deux outils : Fabriquer, puis Améliorer.'] },
    { t: '① 🔨 Fabriquer', l: ['Tu crées des objets de niveau I avec tes matériaux : aucun Éclat à payer.', 'Tiki te donne une recette pour 4 objets.', 'À toi de calculer les quantités pour 2, 6 ou 8 objets : même coefficient pour tous les ingrédients !', 'Une erreur ne coûte rien : tu réessaies.'] },
    { t: '② ⚒️ Améliorer', l: ['Avec 2 objets identiques et des matériaux, tu obtiens 1 objet du niveau au-dessus.', 'Il y a un % de réussite. Chaque matériau en plus l’augmente de 10 %.', 'Si ça rate, tu perds les matériaux mais tu gardes tes objets.', 'Le niveau IV n’existe qu’ici (après le boss de la Plaine) !'] }
  ],
  _forgeTuto(i = 0) {
    const S = this._FG_TUTO, s = S[i], last = i === S.length - 1;
    state.seenTips.forge = true;
    this.openModal(`<div style="text-align:center;"><div class="tiki tiki-lg tip-mini" data-mood="happy">${Art.tiki()}</div>
      <h2>${s.t}</h2><ul class="tip-bullets">${s.l.map(t => `<li>${t}</li>`).join('')}</ul>
      <p class="mk-note" style="margin:10px 0 4px;">${S.map((_, n) => n === i ? '●' : '○').join(' ')}</p>
      <button class="btn btn-gold" style="width:100%;min-height:48px;" data-action="market" data-do="${last ? 'fg-home' : 'fg-tuto-' + (i + 1)}">${last ? 'Compris, à la Forge !' : 'Suivant →'}</button>
      ${i > 0 ? `<button class="btn btn-ghost" style="width:100%;margin-top:6px;" data-action="market" data-do="fg-tuto-${i - 1}">← Précédent</button>` : ''}</div>`);
    this._fgBind();
  },

  _forgeUp() {
    const G = GameEngine, F = this._fg, O = MARKET_DATA.OBJECTS[F.kind], T = MARKET_DATA.TIERS, to = F.from + 1, U = CONFIG.FORGE.UP[to];
    F.extra = Math.min(F.extra, G.forgeMaxExtra(to));
    const src = G.itemKey(F.kind, F.from), have = G.itemFree(src), cost = G.forgeCost(to, F.extra), mat = EXPEDITION_DATA.MATS[U.mat], haveM = G.forgeMat(U.mat), ch = G.forgeChance(to, F.extra);
    const it = G.itemParse(G.itemKey(F.kind, to)), open = G.itemLevelOpen(to), ok = open && have >= 2 && haveM >= cost;
    const lv = [1, 2, 3].map(l => `<button type="button" class="tr-chip${F.from === l ? ' on' : ''}" data-action="market" data-do="fg-from" data-v="${l}" aria-pressed="${F.from === l}">${T[l]} → ${T[l + 1]}</button>`).join('');
    this.openModal(`<h2 style="text-align:center;margin-bottom:4px;">⚒️ Améliorer</h2>
      ${this._fgKinds()}<div class="fg-chips">${lv}</div>
      <div class="fg-box fg-eq">2 × ${O.icon} ${T[F.from]} <small>(libres : ${have})</small><br>+ <b>${cost}</b> ${mat.icon} ${mat.name} <small>(tu as ${haveM})</small><br>→ ${O.icon} <b>${O.name} ${T[to]}</b> : ${this._itemBonus(it)} ${O.short}</div>
      <div class="fg-box"><b>Chance de réussite : ${ch} %</b><div class="fg-chance"><i style="width:${ch}%"></i></div>
        <small>Chaque ${mat.icon} en plus ajoute +${CONFIG.FORGE.BOOST} %. Si ça rate, les matériaux sont perdus mais tu gardes tes objets.</small>
        <div class="fg-step"><button aria-label="Moins" data-action="market" data-do="fg-minus">−</button><output>${F.extra} en plus</output><button aria-label="Plus" data-action="market" data-do="fg-plus">＋</button></div></div>
      <button class="btn btn-gold" style="width:100%;min-height:48px;" data-action="market" data-do="fg-go" ${ok ? '' : 'disabled'}>⚒️ Forger (${ch} %)</button>
      ${open ? '' : '<p class="mk-note" style="text-align:center;margin-top:6px;">🔒 Niveau IV : apaise d’abord le Grand Migrateur de la Plaine.</p>'}
      ${have < 2 ? '<p class="mk-note" style="text-align:center;margin-top:6px;">Il te faut 2 objets identiques non portés : achète-les au Marché ou retire-les de tes créatures.</p>' : ''}
      <button class="btn btn-ghost" style="width:100%;margin-top:6px;" data-action="market" data-do="fg-home">← Retour</button>`);
    this._fgBind();
  },

  _forgeCraft() {
    const G = GameEngine, F = this._fg, C = CONFIG.FORGE.CRAFT, D = EXPEDITION_DATA.MATS, O = MARKET_DATA.OBJECTS[F.kind];
    const ns = C.GROUPS.map(n => `<button type="button" class="tr-chip${F.n === n ? ' on' : ''}" data-action="market" data-do="fg-n" data-v="${n}" aria-pressed="${F.n === n}">${n} objets</button>`).join('');
    const base = Object.keys(C.MATS).map(m => `${C.MATS[m]} ${D[m].icon}`).join(' + ');
    const step = m => `<div class="fg-step"><span>${D[m].icon}</span><button aria-label="Moins" data-action="market" data-do="fg-m-${m}">−</button><output>${F[m]}</output><button aria-label="Plus" data-action="market" data-do="fg-p-${m}">＋</button><small>(tu as ${G.forgeMat(m)})</small></div>`;
    this.openModal(`<h2 style="text-align:center;margin-bottom:4px;">🔨 Fabriquer</h2>
      <p class="mk-note" style="text-align:center;">Transforme tes matériaux en objets niveau I, <b>gratuitement</b> (sans Éclats). Tu devras calculer les bonnes quantités.</p>
      ${this._fgKinds()}
      <div class="fg-box">Recette pour <b>${C.BASE} objets</b> : ${base}<br><small>Calcule les quantités pour <b>${F.n} objets</b> (même coefficient pour tous les ingrédients).</small></div>
      <div class="fg-chips">${ns}</div>${Object.keys(C.MATS).map(step).join('')}
      <button class="btn btn-gold" style="width:100%;min-height:48px;" data-action="market" data-do="fg-make">🔨 Fabriquer ${F.n} × ${O.icon} ${MARKET_DATA.TIERS[1]}</button>
      <button class="btn btn-ghost" style="width:100%;margin-top:6px;" data-action="market" data-do="fg-home">← Retour</button>`);
    this._fgBind();
  },

  _forgeResult(r, to) {
    const O = MARKET_DATA.OBJECTS[this._fg.kind], T = MARKET_DATA.TIERS;
    this.openModal(`<div style="text-align:center;"><div style="font-size:3rem;">${r.win ? '✨' : '💨'}</div>
      <h2>${r.win ? 'Réussi !' : 'Raté…'}</h2>
      <p>${r.win ? `Tu obtiens ${O.icon} <b>${O.name} ${T[to]}</b> !` : `Avec ${r.chance} % de chance, ça arrive. Tu gardes tes 2 objets ; ${r.cost} matériaux sont perdus.`}</p>
      <button class="btn btn-gold" style="width:100%;min-height:48px;margin-top:10px;" data-action="market" data-do="fg-up">Continuer</button>
      <button class="btn btn-ghost" style="width:100%;margin-top:6px;" id="btn-fg-close">Fermer</button></div>`);
    this._fgBind();
  },

  forgeAction(d) {
    const G = GameEngine, F = this._fg, C = CONFIG.FORGE.CRAFT;
    const k = d.do;
    if (k === 'fg-home') return this.openForge();
    { const t = /^fg-tuto-(\d)$/.exec(k); if (t) return this._forgeTuto(Number(t[1])); }
    if (k === 'fg-up') return this._forgeUp();
    if (k === 'fg-craft') return this._forgeCraft();
    if (k === 'fg-kind') { F.kind = d.v; return document.querySelector('#modal-box [data-do="fg-make"]') ? this._forgeCraft() : this._forgeUp(); }
    if (k === 'fg-from') { F.from = Number(d.v); F.extra = 0; return this._forgeUp(); }
    if (k === 'fg-plus') { F.extra = Math.min(G.forgeMaxExtra(F.from + 1), F.extra + 1); return this._forgeUp(); }
    if (k === 'fg-minus') { F.extra = Math.max(0, F.extra - 1); return this._forgeUp(); }
    if (k === 'fg-go') {
      const r = G.forgeUpgrade(F.kind, F.from, F.extra);
      if (!r.ok) { this.showToast(r.msg, 'danger'); return this._forgeUp(); }
      AudioFX.play(r.win ? 'correct' : 'click'); this.renderDirty(); return this._forgeResult(r, F.from + 1);
    }
    if (k === 'fg-n') { F.n = Number(d.v); return this._forgeCraft(); }
    const m = /^fg-([mp])-(\w+)$/.exec(k);
    if (m) { F[m[2]] = Math.max(0, Math.min(99, F[m[2]] + (m[1] === 'p' ? 1 : -1))); return this._forgeCraft(); }
    if (k === 'fg-make') {
      const r = G.forgeCraft(F.kind, F.n, { coral: F.coral, sap: F.sap });
      if (!r.ok) { this.showToast(r.msg, r.wrong ? 'cyan' : 'danger'); return; }
      AudioFX.play('correct'); F.coral = 0; F.sap = 0; this.showToast(`🔨 ${r.n} × ${MARKET_DATA.OBJECTS[F.kind].icon} fabriqués !`, 'gold'); this.renderDirty(); return this._forgeCraft();
    }
  }
});
