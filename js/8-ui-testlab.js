/* ==========================================================================
   [8. UI - ATELIER DE TEST]
   Réglages → « Atelier de test » (code enseignant) : choisir un point de reprise, jouer dans un emplacement de sauvegarde séparé
   (la vraie partie n'est jamais touchée), puis « Revenir à ma partie ». Bannière visible tant qu'on est dans l'emplacement de test.
   Les points de reprise sont décrits dans js/5-engine-testlab.js (TestLab.PRESETS).
   ========================================================================== */
Object.assign(UI, {
  _labAuth: false,   // code saisi pendant cette session

  openTestLab() {
    if (this._labAuth || Storage.slot() === 'test') return this._labPanel();
    this.openModal(`
      <div style="text-align:center;">
        <h2 style="margin-bottom:8px;">🧪 Atelier de test</h2>
        <p style="font-size:.86rem;color:var(--text-muted);margin-bottom:12px;">Saisis le code enseignant.</p>
        <input id="lab-code" type="password" autocomplete="off" autocapitalize="off" class="lab-input">
        <div style="display:flex;gap:10px;"><button id="lab-cancel" class="btn btn-ghost" style="flex:1;">Annuler</button><button id="lab-ok" class="btn btn-primary" style="flex:1;">Valider</button></div>
      </div>`);
    const submit = () => { if (document.getElementById('lab-code').value.trim() === CONFIG.TEACHER_CODE) { this._labAuth = true; this._labPanel(); } else this.showToast('Code incorrect.', 'danger'); };
    document.getElementById('lab-cancel').addEventListener('click', () => this.closeModal());
    document.getElementById('lab-ok').addEventListener('click', submit);
    document.getElementById('lab-code').addEventListener('keydown', e => { if (e.key === 'Enter') submit(); });
  },

  _labPanel() {
    const inLab = Storage.slot() === 'test', cur = this._labPreset();
    const groups = []; for (const p of TestLab.PRESETS) { let g = groups.find(x => x.name === p.group); if (!g) groups.push(g = { name: p.group, items: [] }); g.items.push(p); }   // thèmes repliables (écran court sur téléphone)
    const openGroup = cur ? cur.group : (groups[1] || groups[0]).name;
    this.openModal(`
      <div class="lab">
        <h2 style="text-align:center;margin-bottom:6px;">🧪 Atelier de test</h2>
        <p class="lab-lead">${inLab ? `Tu joues dans l’<strong>emplacement de test</strong>${cur ? ` (point de reprise : ${cur.icon} ${cur.label})` : ''}.` : 'Joue un point de reprise comme un nouveau compte, <strong>sans toucher à ta vraie partie</strong>, qui reste intacte dans son propre emplacement.'}</p>
        <div class="lab-list">${groups.map(g => `<details class="lab-group"${g.name === openGroup ? ' open' : ''}><summary>${g.name}<small>${g.items.length}</small></summary><div class="lab-list">${g.items.map(p => `<button type="button" class="lab-card${cur && cur.id === p.id ? ' on' : ''}" data-lab="${p.id}"><b>${p.icon} ${p.label}</b><small>${p.desc}</small></button>`).join('')}</div></details>`).join('')}</div>
        ${inLab ? '<button type="button" class="btn btn-lg btn-gold" id="lab-leave" style="width:100%;margin-top:10px;">↩ Revenir à ma partie</button>' : ''}
        <button type="button" class="btn btn-ghost" id="lab-close" style="width:100%;margin-top:8px;">Fermer</button>
      </div>`);
    document.querySelectorAll('.lab-card').forEach(b => b.addEventListener('click', () => this.startTestLab(b.dataset.lab)));
    const leave = document.getElementById('lab-leave');
    if (leave) leave.addEventListener('click', () => this.leaveTestLab());
    document.getElementById('lab-close').addEventListener('click', () => this.closeModal());
  },

  _labPreset() { try { return TestLab.preset(localStorage.getItem(CONFIG.SAVE_KEY + '_preset')); } catch (e) { return null; } },

  // Bascule dans l'emplacement de test avec l'état du point de reprise, puis recharge la page
  startTestLab(id) {
    const s = TestLab.build(id);
    if (!s) return;
    if (Storage.slot() === 'main') Storage.save();   // la vraie partie est enregistrée une dernière fois, dans son emplacement
    Storage.setSlot('test');
    state = s; Storage.save();
    Storage.locked = true;   // plus aucune sauvegarde avant le rechargement
    try { localStorage.setItem(CONFIG.SAVE_KEY + '_preset', id); } catch (e) { /* stockage indisponible */ }
    location.reload();
  },

  leaveTestLab() {
    Storage.save();   // enregistre l'état du test (emplacement de test)
    Storage.locked = true;   // la sauvegarde automatique à la fermeture ne doit pas écrire l'état de test dans la vraie partie
    Storage.setSlot('main');
    location.reload();
  },

  // Bannière fixe pendant le test
  mountTestBanner() {
    if (Storage.slot() !== 'test' || document.getElementById('lab-banner')) return;
    const p = this._labPreset(), b = document.createElement('div');
    b.id = 'lab-banner'; b.className = 'lab-banner';
    b.innerHTML = `<span>🧪 Test</span><button type="button" data-lab-open title="${p ? p.label : 'Atelier de test'}">Atelier</button><button type="button" data-lab-leave>↩ Ma partie</button>`;
    document.body.appendChild(b);
    b.querySelector('[data-lab-open]').addEventListener('click', () => this._labPanel());
    b.querySelector('[data-lab-leave]').addEventListener('click', () => this.leaveTestLab());
  }
});
