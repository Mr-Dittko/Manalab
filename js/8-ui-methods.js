/* ==========================================================================
   [8. UI - MÉTHODES]
   Carnet de méthodes (onglet `methods`), leçon en 3 touches (schéma en barres à manipuler),
   offre de Tiki après une erreur, atelier de 4 questions. Aucune règle de jeu ici :
   tout passe par GameEngine.method* (js/5-engine-methods.js).
   ========================================================================== */
Object.assign(UI, {
  // --- Une barre (méthode de Singapour) : n parts ; `tap` = les parts se touchent ---
  // Alternative textuelle d'un schéma (lecteur d'écran) : « ? » devient « case à trouver »
  methodBarAlt(bar) {
    const L = (bar.labels || []).map(l => (l === '?' ? 'inconnu' : (l === '' || l == null ? 'vide' : l)));
    const t = bar.table;
    if (t) { const c = t.c; if (t.vertical) return `Tableau de proportionnalité. ${t.labels[0]} : ${L.slice(0, c).join(', ')}. ${t.labels[1]} : ${L.slice(c).join(', ')}. Opération de la ligne du haut vers la ligne du bas : ${(t.vops || []).filter(Boolean).join(', ')}.`; return `Tableau de proportionnalité. ${t.labels[0]} : ${L.slice(0, c).join(', ')}. ${t.labels[1]} : ${L.slice(c).join(', ')}.${t.ops && t.ops.length ? ` Opérations : ${t.ops.join(', ')}.` : ''}`; }
    if (bar.chart) return `Diagramme en barres, ${bar.n} barres : ${L.join(', ')}.${bar.chart.line ? ` Repère : ${bar.chart.line.label}.` : ''}`;
    return `Schéma en barre de ${bar.n} parties${bar.top ? ` (${String(bar.top).replace(/<[^>]*>/g, '')})` : ''} : ${L.join(', ')}. ${bar.lit.length} partie${bar.lit.length > 1 ? 's' : ''} colorée${bar.lit.length > 1 ? 's' : ''}.`;
  },

  methodBarHtml(bar, opts = {}) {
    const html = this._methodBarInner(bar, opts), alt = this.methodBarAlt(bar).replace(/"/g, '&quot;');
    return `<div role="group" aria-label="${alt}">${html}</div>`;
  },

  _methodBarInner(bar, opts = {}) {
    const sel = opts.selected || [];
    if (bar.table) return this.methodTableHtml(bar, opts);
    if (bar.chart) return this.methodChartHtml(bar, opts);
    const cells = Array.from({ length: bar.n }, (_, i) => {
      const seg = bar.segs ? bar.segs[i] : null;
      const cls = `mcell${bar.segs ? ' seg' : ''}${bar.lit.includes(i) ? ' lit' : ''}${sel.includes(i) ? ' sel' : ''}`;
      const lab = bar.labels[i] == null ? '' : bar.labels[i];
      const style = `--d:${i * 35}ms${seg ? `;flex-grow:${seg.w}` : ''}`;
      return opts.tap ? `<button type="button" class="${cls}" data-i="${i}" style="${style}">${lab}</button>` : `<div class="${cls}" style="${style}">${lab}</div>`;
    }).join('');
    return `<div class="mbar${bar.cols ? ' grid' : ''}" style="--n:${bar.n};--cols:${bar.cols || bar.n}">${bar.top ? `<div class="mbar-top">${bar.top}</div>` : ''}<div class="mbar-cells">${cells}</div></div>`;
  },

  // Diagramme en barres verticales (statistiques) : hauteurs proportionnelles, repère (moyenne), barres inconnues en pointillés
  methodChartHtml(bar, opts) {
    const ch = bar.chart, sel = opts.selected || [];
    const cols = Array.from({ length: bar.n }, (_, i) => {
      const cls = `mcol${bar.lit.includes(i) ? ' lit' : ''}${sel.includes(i) ? ' sel' : ''}${ch.unk.includes(i) ? ' unk' : ''}`;
      const inner = `<span class="mcol-v">${bar.labels[i] == null ? '' : bar.labels[i]}</span><span class="mcol-fill" style="height:${Math.max(6, Math.round(ch.hs[i] / ch.max * 100))}%"></span>`;
      return opts.tap ? `<button type="button" class="${cls}" data-i="${i}">${inner}</button>` : `<div class="${cls}">${inner}</div>`;
    }).join('');
    const line = ch.line ? `<div class="mchart-line" style="bottom:${Math.round(ch.line.v / ch.max * 100)}%"><span>${ch.line.label}</span></div>` : '';
    return `<div class="mbar">${bar.top ? `<div class="mbar-top">${bar.top}</div>` : ''}<div class="mchart${ch.hide ? ' hide' : ''}">${line}${cols}</div></div>`;
  },

  // Tableau à 2 lignes (proportionnalité, tableau de gains) : labels = ligne du haut puis ligne du bas
  methodTableHtml(bar, opts) {
    const t = bar.table, c = t.c, sel = opts.selected || [];
    const cols = `58px ${Array.from({ length: c }, (_, i) => (i ? '30px ' : '') + '1fr').join(' ')}`;
    const cell = i => {
      const cls = `mcell${bar.lit.includes(i) ? ' lit' : ''}${sel.includes(i) ? ' sel' : ''}${bar.labels[i] === '?' ? ' unk' : ''}`;
      const lab = bar.labels[i] == null ? '' : bar.labels[i];
      return opts.tap ? `<button type="button" class="${cls}" data-i="${i}">${lab}</button>` : `<div class="${cls}">${lab}</div>`;
    };
    const row = (r, label) => `<b class="mt-lab">${label}</b>${Array.from({ length: c }, (_, i) => (i ? `<span class="mt-gap">${(t.gaps || [])[i - 1] || ''}</span>` : '') + cell(r * c + i)).join('')}`;
    const ops = t.ops && t.ops.length ? `<span></span>${Array.from({ length: c }, (_, i) => (i ? `<span class="mt-op">${t.ops[i - 1] || ''}</span>` : '') + '<span></span>').join('')}` : '';
    const heads = t.heads ? `<span></span>${t.heads.map((h, i) => (i ? '<span></span>' : '') + `<span class="mt-head">${h}</span>`).join('')}` : '';
    if (t.vertical) { // flèches ↓ entre les deux lignes : l'opération relie la ligne du haut à celle du bas, colonne par colonne
      const vc = `58px repeat(${c}, 1fr)`, vrow = r => `<b class="mt-lab">${t.labels[r]}</b>${Array.from({ length: c }, (_, i) => cell(r * c + i)).join('')}`;
      const vops = `<span></span>${Array.from({ length: c }, (_, i) => `<span class="mt-vop">${t.vops && t.vops[i] ? `↓ ${t.vops[i]}` : ''}</span>`).join('')}`;
      return `<div class="mbar mtable" style="grid-template-columns:${vc}">${vrow(0)}${vops}${vrow(1)}</div>`;
    }
    if (t.ops && t.ops.length) { // l'opération se lit ENTRE les deux lignes : elle s'applique aux deux (cellule de liaison sur 2 lignes)
      const off = t.heads ? 1 : 0, at = (r, col, span) => `grid-row:${r}${span ? ' / span 2' : ''};grid-column:${col}`;
      const cellAt = (r, i) => cell(r * c + i).replace(/^<(\w+)/, `<$1 style="${at(r + 1 + off, 2 + 2 * i)}"`);
      const parts = [t.heads ? `<span style="grid-row:1;grid-column:1"></span>${t.heads.map((h, i) => `<span class="mt-head" style="grid-row:1;grid-column:${2 + 2 * i}">${h}</span>`).join('')}` : ''];
      for (let r = 0; r < 2; r++) parts.push(`<b class="mt-lab" style="${at(r + 1 + off, 1)}">${t.labels[r]}</b>`, ...Array.from({ length: c }, (_, i) => cellAt(r, i)));
      for (let i = 1; i < c; i++) parts.push(`<span class="mt-link" style="${at(1 + off, 1 + 2 * i, true)}"><span class="mt-op">${t.ops[i - 1] || ''}</span><span class="mt-ar">→</span></span>`);
      return `<div class="mbar mtable" style="grid-template-columns:${cols}">${parts.join('')}</div>`;
    }
    return `<div class="mbar mtable" style="grid-template-columns:${cols}">${heads}${ops}${row(0, t.labels[0])}${row(1, t.labels[1])}</div>`;
  },

  // --- Manipulation « Couper la barre » : l'élève choisit en combien de parts, la barre se redécoupe ---
  cutHtml(act, firstBar) {
    return `<div id="cut-bar">${this.methodBarHtml(firstBar || MethodKit.cutBar(1))}</div>
      <div class="cut-chips" role="group" aria-label="Nombre de parts">${act.choices.map(k => `<button type="button" class="cut-chip" data-k="${k}">✂️ ${k} parts</button>`).join('')}</div>
      <div id="cut-msg" class="cut-msg" aria-live="polite">Choisis en combien de parts couper la barre.</div>`;
  },
  bindCut(root, act, onOk) {
    let solved = false;
    root.querySelectorAll('.cut-chip').forEach(chip => chip.addEventListener('click', () => {
      if (solved) return;
      const k = Number(chip.dataset.k), msg = root.querySelector('#cut-msg');
      AudioFX.play('click');
      root.querySelector('#cut-bar').innerHTML = this.methodBarHtml(MethodKit.cutBar(k));
      root.querySelectorAll('.cut-chip').forEach(c => c.classList.toggle('sel', c === chip));
      if (k === act.ok) { solved = true; chip.classList.add('ok'); msg.className = 'cut-msg ok'; msg.textContent = `✅ ${act.why}`; AudioFX.play('correct'); onOk(); }
      else { msg.className = 'cut-msg ko'; msg.textContent = `Avec ${k} parts, chaque part vaut ${MethodKit.fmtPct(100 / k)} %. ${act.hint || `On cherche des parts de ${act.u} %`} : essaie encore !`; }
    }));
  },

  // --- Leçon : 3 touches. `onDone(completed)` est appelé à la fin ou à la fermeture ---
  openMethodLesson(schema, onDone, opts = {}) {
    const id = opts.id || 'pct', steps = MethodKit.steps(schema);
    let i = 0, picked = [];
    const leave = (completed) => {
      if (completed) GameEngine.completeMethodLesson(id);
      if (onDone) onDone(completed); else { this.closeModal(); this.markDirty(['methods', 'nav']); this.renderDirty(); }
    };
    const draw = () => {
      const st = steps[i], a = st.act, tap = a.type === 'tap', cut = a.type === 'cut';
      picked = [];
      this.openModal(`
        <div class="ml">
          <div class="ml-head">
            <div class="ml-tiki">${Art.tiki(i === steps.length - 1 ? 'celebrate' : 'think')}</div>
            <div class="ml-dots" aria-label="Étape ${i + 1} sur ${steps.length}">${steps.map((_, k) => `<span class="${k <= i ? 'on' : ''}"></span>`).join('')}</div>
            <button type="button" class="ml-x" id="ml-close" aria-label="Fermer">✕</button>
          </div>
          <div class="ml-say">${st.say}</div>
          ${cut ? this.cutHtml(a, st.bars[0]) : this.methodBarHtml(st.bars[0], { tap })}
          ${a.calc ? `<div class="ml-calc" id="ml-calc" aria-live="polite"><small>Calcul</small> <span>${MethodKit.calcLine(a.calc, [], a.need || 0)}</span></div>` : ''}
          <div class="ml-act">
            ${tap ? `<div class="ml-count" id="ml-count">0 / ${a.need} ${a.unit || 'part'}${a.need > 1 ? 's' : ''}</div>` : ''}
            <button type="button" class="btn btn-lg ${a.type === 'end' ? 'btn-gold' : 'btn-primary'}" id="ml-go" ${tap || cut ? 'disabled' : ''}>
              ${a.type === 'btn' ? a.label : a.type === 'end' ? '✅ J’ai compris !' : 'Suivant ➜'}
            </button>
          </div>
        </div>`);
      document.getElementById('ml-close').addEventListener('click', () => leave(false));
      document.getElementById('ml-go').addEventListener('click', () => { AudioFX.play('click'); if (a.type === 'end') { AudioFX.play('correct'); leave(true); } else { i++; draw(); } });
      if (cut) this.bindCut(document.getElementById('modal-box'), a, () => { document.getElementById('ml-go').disabled = false; });
      if (tap) {
        const go = document.getElementById('ml-go'), cnt = document.getElementById('ml-count');
        document.querySelectorAll('#modal-box .mcell[data-i], #modal-box .mcol[data-i]').forEach(cell => cell.addEventListener('click', () => {
          const k = Number(cell.dataset.i), at = picked.indexOf(k);
          if (at >= 0) picked.splice(at, 1);
          else if (a.ok && !a.ok.includes(k)) { cell.classList.add('shake'); setTimeout(() => cell.classList.remove('shake'), 400); return; }
          else if (picked.length < a.need) picked.push(k);
          else { cell.classList.add('shake'); setTimeout(() => cell.classList.remove('shake'), 400); return; }
          AudioFX.play('click');
          cell.classList.toggle('sel', picked.includes(k));
          cnt.textContent = `${picked.length} / ${a.need} ${a.unit || 'part'}${a.need > 1 ? 's' : ''}`;
          go.disabled = picked.length !== a.need;
          cnt.classList.toggle('ok', picked.length === a.need);
          const cl = document.querySelector('#ml-calc span');
          if (cl) { cl.textContent = MethodKit.calcLine(a.calc, picked, a.need); cl.parentNode.classList.toggle('ok', picked.length === a.need); }
        }));
      }
    };
    draw();
  },

  // --- Bilan de fin de combat : Tiki a gardé les erreurs à méthode (jamais d'interruption pendant l'action) ---
  methodDeferCardHtml() {
    const list = GameEngine.methodDeferred();
    if (!list.length) return '';
    return `<div class="moffer-bubble defer-card">
      <div class="mb-tiki">${Art.tiki('think')}</div>
      <div class="mb-body"><div class="mb-hook">Tiki a repéré ${list.length} erreur${list.length > 1 ? 's' : ''} pendant le combat. On les revoit en 30 secondes ?</div>
        <div class="mb-btns defer-btns">${list.map((d, i) => `<button type="button" class="btn btn-sm btn-primary" data-action="meth-defer" data-i="${i}">${METHODS[d.method].icon} ${METHODS[d.method].lessons[d.schema.k] || METHODS[d.method].name}</button>`).join('')}</div></div>
    </div>`;
  },

  // --- Après une erreur sur une question à méthode : le jeu attend (pas de fermeture automatique) ---
  methodAfterError(question, proceed) {
    const id = question.method, hooks = METHODS[id].hooks, hook = () => `« ${ExerciseGenerators._pick(hooks)} »`;
    const lesson = () => this.openMethodLesson(question.schema, () => proceed(), { id });
    const kind = GameEngine.methodOffer(question);   // 'full' | 'bubble' | null (dosé par le moteur)

    if (kind === 'full') {   // 1re erreur de la partie : Tiki en plein écran (une seule fois)
      this.openModal(`
        <div class="moffer">
          <div class="moffer-tiki">${Art.tiki('point')}</div>
          <div class="moffer-hook">${hook()}</div>
          <div class="moffer-ans">❌ Bonne réponse : <strong>${question.choices[question.answerIndex]}</strong><small>${question.explain}</small></div>
          <button type="button" class="btn btn-lg btn-primary" id="moffer-yes" data-lock>🔍 Montre-moi !</button>
          <button type="button" class="btn btn-sm btn-ghost" id="moffer-q" aria-expanded="false">👁️ Revoir la question</button>
          <div class="moffer-q" id="moffer-qbox" hidden><div class="moffer-qtxt">${question.prompt}</div>
            <ul>${question.choices.map((c, i) => `<li class="${i === question.answerIndex ? 'good' : ''}">${i === question.answerIndex ? '✅ ' : ''}${c}</li>`).join('')}</ul></div>
          <button type="button" class="btn btn-sm btn-ghost" id="moffer-no" data-lock>Passer</button>
        </div>`);
      document.getElementById('moffer-q').addEventListener('click', e => {   // revoir l'énoncé pour comprendre la correction
        const box = document.getElementById('moffer-qbox'); box.hidden = !box.hidden;
        e.currentTarget.setAttribute('aria-expanded', String(!box.hidden)); e.currentTarget.textContent = box.hidden ? '👁️ Revoir la question' : '🙈 Masquer la question';
      });
      document.getElementById('moffer-yes').addEventListener('click', () => { GameEngine.methodOfferAnswer(id, true); lesson(); });
      document.getElementById('moffer-no').addEventListener('click', () => { GameEngine.methodOfferAnswer(id, false); proceed(); });
      return;
    }

    const box = document.getElementById('modal-box');
    box.insertAdjacentHTML('beforeend', `
      <div id="mq-extra" class="mq-extra">
        ${kind === 'bubble' ? `<div class="moffer-bubble" id="mq-bubble">
          <div class="mb-tiki">${Art.tiki('think')}</div>
          <div class="mb-body"><div class="mb-hook">${hook()}</div>
            <div class="mb-btns"><button type="button" class="btn btn-sm btn-primary" id="mq-yes" data-lock>🔍 Montre-moi</button><button type="button" class="btn btn-sm btn-ghost" id="mq-no" data-lock>Passer</button></div></div>
        </div>` : ''}
        <button type="button" class="btn btn-lg btn-primary mq-go" id="mq-go" data-lock>Continuer ➜</button>
        <button type="button" class="mq-link" id="mq-help" ${kind === 'bubble' ? 'hidden' : ''}>🦎 Tiki m’explique</button>
      </div>`);
    this.lockButtons(document.getElementById('mq-extra'));
    document.getElementById('mq-go').addEventListener('click', () => proceed());
    document.getElementById('mq-help').addEventListener('click', lesson);
    if (kind === 'bubble') {
      document.getElementById('mq-yes').addEventListener('click', () => { GameEngine.methodOfferAnswer(id, true); lesson(); });
      document.getElementById('mq-no').addEventListener('click', () => {
        GameEngine.methodOfferAnswer(id, false);
        document.getElementById('mq-bubble').remove();
        document.getElementById('mq-help').hidden = false;
      });
    }
  },

  // --- Atelier : 4 questions, l'aide s'estompe (schéma complet → à moitié → rien → autre contexte) ---
  openMethodWorkshop(id, focus) {
    const qs = GameEngine.methodWorkshop(id, focus), W = CONFIG.METHODS.WORKSHOP_PASS;
    const LABEL = { full: 'Avec le schéma complet', half: 'Schéma à moitié', none: 'À toi de jouer', transfer: 'Autre situation' };
    let i = 0, ok = 0;
    const next = () => {
      if (i >= qs.length) return result();
      const q = qs[i], hasBar = q.scaffold === 'full' || q.scaffold === 'half', done = { v: false };
      const cutMode = q.scaffold === 'half' && (!q.schema.m || q.schema.m === 'pct') && ['part', 'whole', 'rep'].includes(q.schema.k), cc = cutMode ? MethodKit.calc(q.schema) : null;
      const cutAct = cutMode ? { ok: cc.n, u: cc.u, choices: MethodKit.cutChoices(cc.n), why: q.why } : null;
      const why = q.why ? `<div class="mw-why">💡 ${q.why}</div>` : '';
      this.openModal(`
        <div class="mw">
          <div class="mw-head"><span class="biome-pill">🎓 Atelier · ${i + 1} / ${qs.length}</span><span class="mw-lvl">${LABEL[q.scaffold]}</span>
            <button type="button" class="ml-x" id="mw-close" aria-label="Fermer">✕</button></div>
          <div id="mw-bar">${cutMode ? this.cutHtml(cutAct) : hasBar ? this.methodBarHtml(MethodKit.scaffoldBar(q.schema, q.scaffold)) + (q.scaffold === 'full' ? why : '') : ''}</div>
          <div class="quiz-question-box">${q.prompt}</div>
          <div class="quiz-choices">${q.choices.map((c, k) => `<button type="button" class="quiz-choice-btn" data-choice="${k}"${cutMode ? ' disabled' : ''}>${c}</button>`).join('')}</div>
          ${!hasBar ? '<button type="button" class="mq-link" id="mw-hint">💡 Indice : montre-moi le schéma</button>' : ''}
          <div id="mw-fb" class="quiz-feedback"></div>
          <button type="button" class="btn btn-lg btn-primary mq-go" id="mw-next" hidden>${i + 1 >= qs.length ? 'Voir mon résultat' : 'Suite ➜'}</button>
        </div>`);
      document.getElementById('mw-close').addEventListener('click', () => { this.closeModal(); this.markDirty(['methods']); this.renderDirty(); });
      const hint = document.getElementById('mw-hint');
      if (hint) hint.addEventListener('click', () => { document.getElementById('mw-bar').innerHTML = this.methodBarHtml(MethodKit.scaffoldBar(q.schema, 'half')) + why; hint.remove(); });
      if (cutMode) this.bindCut(document.getElementById('modal-box'), cutAct, () => document.querySelectorAll('#modal-box .quiz-choice-btn').forEach(b => { b.disabled = false; }));
      document.querySelectorAll('#modal-box .quiz-choice-btn').forEach(btn => btn.addEventListener('click', () => {
        if (done.v) return;
        done.v = true;
        const right = Number(btn.dataset.choice) === q.answerIndex;
        GameEngine.recordLessonResult(q, right);   // compte pour la maîtrise de la leçon (compagnon)
        if (right) ok++; else btn.classList.add('wrong');
        document.querySelectorAll('#modal-box .quiz-choice-btn').forEach((b, k) => { b.disabled = true; if (k === q.answerIndex) b.classList.add('correct'); });
        const fb = document.getElementById('mw-fb');
        fb.className = `quiz-feedback show ${right ? 'ok' : 'ko'}`;
        fb.innerHTML = `${right ? '✅ <strong>Bravo !</strong>' : '❌ <strong>Pas tout à fait.</strong>'} ${q.explain}`;
        AudioFX.play(right ? 'correct' : 'wrong');
        const nx = document.getElementById('mw-next');
        nx.hidden = false;
        nx.addEventListener('click', () => { i++; next(); });
      }));
    };
    const result = () => {
      const r = GameEngine.finishMethodWorkshop(id, ok);
      this.openModal(`
        <div class="mw-result">
          <div class="moffer-tiki">${Art.tiki(r.passed ? 'celebrate' : 'happy')}</div>
          <h2>${r.passed ? (r.fresh ? '★ Argent débloqué !' : 'Atelier réussi !') : 'Presque !'}</h2>
          <div class="mw-score">${ok} / ${qs.length}</div>
          <p>${r.passed ? `Tu maîtrises « ${METHODS[id].name} ». Continue à t’en servir en jeu pour viser l’or !` : `Il faut ${W} bonnes réponses sur ${qs.length}. Revois la leçon, puis réessaie : les questions changent à chaque fois.`}</p>
          <button type="button" class="btn btn-lg btn-primary" id="mw-again">${r.passed ? '↻ Refaire un atelier' : '↻ Réessayer'}</button>
          <button type="button" class="btn btn-sm btn-ghost" id="mw-end">Changer de compétence</button>
        </div>`);
      document.getElementById('mw-again').addEventListener('click', () => this.openMethodWorkshop(id, focus));
      document.getElementById('mw-end').addEventListener('click', () => { this.closeModal(); this.markDirty(['methods', 'nav']); this.renderDirty(); });
    };
    next();
  }
});
