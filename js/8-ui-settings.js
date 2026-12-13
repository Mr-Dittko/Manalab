/* ==========================================================================
   [8. UI - RÉGLAGES]
   Réglages (accessibilité, sauvegarde), panneau enseignant, bilan, succès
   Extension de UI (défini dans 8-ui.js)
   ========================================================================== */
Object.assign(UI, {
  applySettings() {
    const root = document.documentElement;
    root.classList.toggle('big-font', !!state.settings.bigFont);
    root.classList.toggle('high-contrast', !!state.settings.contrast);
    root.classList.toggle('calm', !!state.settings.calm);
  },

  openSettingsModal() {
    const st = state.settings;
    this.openModal(`
      <div>
        <h2 style="margin-bottom:12px;text-align:center;">⚙️ Réglages</h2>
        <div style="display:flex;flex-direction:column;gap:8px;">
          <button id="set-sound" class="btn btn-ghost">${state.soundEnabled ? '🔊' : '🔇'} Son : ${state.soundEnabled ? 'OUI' : 'NON'}</button>
          <button id="set-font" class="btn btn-ghost">🔠 Grande police : ${st.bigFont ? 'OUI' : 'NON'}</button>
          <button id="set-contrast" class="btn btn-ghost">🌓 Contraste élevé : ${st.contrast ? 'OUI' : 'NON'}</button>
          <button id="set-calm" class="btn btn-ghost">🕊️ Moins d’animations : ${st.calm ? 'OUI' : 'NON'}</button>
          <button id="set-save" class="btn btn-ghost">💾 Sauvegarde (changer d’appareil)${SaveCode.due(state, Date.now(), true) ? ' ⚠️' : ''}</button>
          <button id="set-update" class="btn btn-ghost">🔄 Mettre à jour le jeu (vider le cache)</button>
          <button id="set-teacher" class="btn btn-ghost">🎓 Mode enseignant</button>
          <button id="set-lab" class="btn btn-ghost">🧪 Atelier de test</button>
          <button id="set-reset" class="btn btn-danger">↺ Nouvelle partie</button>
          <button id="set-close" class="btn btn-primary">Fermer</button>
        </div>
        <div style="text-align:center;margin-top:10px;font-size:0.74rem;color:var(--text-muted);">Version ${CONFIG.BUILD}${state.teacherMode ? ' • mode enseignant actif' : ''}</div>
      </div>
    `);
    const on = (id, fn) => document.getElementById(id).addEventListener('click', fn);
    on('set-sound', () => { state.soundEnabled = !state.soundEnabled; if (state.soundEnabled) AudioFX.play('click'); Storage.save(); this.openSettingsModal(); });
    on('set-font', () => { st.bigFont = !st.bigFont; this.applySettings(); Storage.save(); this.openSettingsModal(); });
    on('set-calm', () => { st.calm = !st.calm; this.applySettings(); Storage.save(); this.openSettingsModal(); });
    on('set-contrast', () => { st.contrast = !st.contrast; this.applySettings(); Storage.save(); this.openSettingsModal(); });
    on('set-save', () => this.openSaveModal());
    on('set-update', () => this.refreshGameCache());
    on('set-teacher', () => this.openTeacherModal());
    on('set-lab', () => this.openTestLab());
    on('set-reset', () => this.openResetConfirmModal());
    on('set-close', () => this.closeModal());
  },

  // Vide le cache hors-ligne (Service Worker + caches) puis recharge : récupère la dernière version. La partie (localStorage) n'est PAS touchée.
  // Sans connexion on ne touche à rien (sinon le jeu ne s'ouvrirait plus hors-ligne). Le cache HTTP du navigateur est aussi forcé à se
  // rafraîchir (index, scripts, styles), sinon le rechargement pouvait servir pendant ~10 min les anciens fichiers (version « bloquée »).
  async refreshGameCache() {
    this.showToast('🔄 Mise à jour en cours…', 'gold');
    let html;
    try { html = await (await fetch('index.html', { cache: 'reload' })).text(); }
    catch (e) { this.showToast('📶 Pas de connexion : la mise à jour est impossible pour l’instant.', 'danger'); return; }
    try { Storage.save(); } catch (e) {}
    try {
      if ('serviceWorker' in navigator) await Promise.all((await navigator.serviceWorker.getRegistrations()).map(r => r.unregister()));
      if (window.caches) await Promise.all((await caches.keys()).map(k => caches.delete(k)));
      const urls = [...html.matchAll(/(?:src|href)="((?:js\/|[\w-]+\.(?:css|json))[^"]*)"/g)].map(m => m[1]).concat(['sw.js']);
      await Promise.all(urls.map(u => fetch(u, { cache: 'reload' }).catch(() => {})));
    } catch (e) {}
    setTimeout(() => location.reload(), 300);
  },

  // --- Panneau enseignant (après saisie du code) ---
  openTeacherPanel() {
    const grades = [[1, '6e'], [2, '5e'], [3, '4e'], [4, '3e / Tous']];
    this.openModal(`
      <div>
        <h2 style="margin-bottom:10px;text-align:center;">🎓 Espace enseignant</h2>
        <div style="font-size:0.84rem;color:var(--text-muted);margin-bottom:6px;">Niveau des exercices :</div>
        <div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:12px;">
          ${grades.map(([g, l]) => `<button class="btn btn-sm ${state.grade === g ? 'btn-primary' : 'btn-ghost'}" data-grade="${g}" style="flex:1 1 40%;">${l}</button>`).join('')}
        </div>
        <div style="display:flex;flex-direction:column;gap:8px;">
          <button id="tp-report" class="btn btn-primary">📊 Bilan de l'élève</button>
          <button id="tp-unlock" class="btn btn-gold">🔓 Tout débloquer</button>
          <button id="tp-close" class="btn btn-ghost">Fermer</button>
        </div>
      </div>
    `);
    document.querySelectorAll('#modal-box [data-grade]').forEach(b => b.addEventListener('click', () => {
      state.grade = Number(b.dataset.grade);
      ExerciseGenerators.grade = state.grade;
      Storage.save();
      this.openTeacherPanel();
    }));
    document.getElementById('tp-report').addEventListener('click', () => this.openReportModal());
    document.getElementById('tp-unlock').addEventListener('click', () => {
      GameEngine.unlockAll();
      Storage.save();
      this.closeModal();
      this.showToast('🎓 Tout est débloqué.', 'gold');
      this.renderDirty();
    });
    document.getElementById('tp-close').addEventListener('click', () => this.closeModal());
  },

  openReportModal() {
    const r = GameEngine.getReport();
    const fmt = v => (v === null ? '—' : `${v} %`);
    const rowsHtml = r.rows.map(x => `
      <div style="margin-bottom:8px;">
        <div style="display:flex;justify-content:space-between;font-size:0.86rem;"><span>${x.label}</span><strong>${fmt(x.pct)} (${x.ok}/${x.total})</strong></div>
        <div class="progress-track"><div class="progress-fill" style="width:${x.pct || 0}%;background:linear-gradient(90deg,#14b8a6,#38bdf8);"></div></div>
      </div>`).join('');
    const missedHtml = r.missed.length === 0
      ? '<div style="font-size:0.84rem;color:var(--text-muted);">Aucune erreur enregistrée.</div>'
      : r.missed.map(m => `<div style="font-size:0.82rem;margin-bottom:6px;">❌ ${m.prompt} <em>(ratée ${m.wrong}×)</em></div>`).join('');
    // Carnet de méthodes : étoiles, atelier, point faible (au moins 3 essais et moins de 70 %)
    const mr = GameEngine.getMethodsReport();
    const mHtml = mr.map(m => `
      <div class="rp-meth">
        <div style="display:flex;justify-content:space-between;gap:8px;font-size:0.86rem;"><span>${m.icon} <strong>${m.name}</strong></span><span style="color:#facc15;">${'★'.repeat(m.stars)}${'☆'.repeat(3 - m.stars)}</span></div>
        <div class="rp-line">Leçon ${m.lesson ? 'vue' : 'non vue'} · Atelier ${m.best ? `${m.best}/4` : 'non tenté'} · Aide de Tiki : ${m.accepted} acceptée${m.accepted > 1 ? 's' : ''}, ${m.declined} passée${m.declined > 1 ? 's' : ''}</div>
        ${m.kinds.length ? `<div class="rp-line">${m.kinds.map(k => `${k.label} : ${k.pct} % (${k.ok}/${k.total})`).join(' · ')}</div>` : '<div class="rp-line">Pas encore de question avec schéma.</div>'}
        ${m.worst ? `<div class="rp-weak">⚠️ Point faible : ${m.worst.label} (${m.worst.pct} %)</div>` : ''}
      </div>`).join('');
    const text = [
      'Bilan ManaLab',
      `Réussite globale : ${fmt(r.pct)} (${r.won}/${r.total})`,
      ...r.rows.map(x => `${x.label} : ${fmt(x.pct)} (${x.ok}/${x.total})`),
      `Meilleure série : ${r.bestStreak} — Œufs : ${r.eggs} — Espèces : ${r.species}`,
      ...r.missed.map(m => `À revoir : ${m.prompt}`),
      'Carnet de méthodes :',
      ...mr.map(m => `${m.name} : ${m.stars}/3 ★ · leçon ${m.lesson ? 'vue' : 'non vue'} · atelier ${m.best ? m.best + '/4' : '—'}${m.worst ? ' · point faible : ' + m.worst.label + ' (' + m.worst.pct + ' %)' : ''}`)
    ].join('\n');
    this.openModal(`
      <div>
        <h2 style="margin-bottom:10px;text-align:center;">📊 Bilan</h2>
        <div style="font-size:0.9rem;margin-bottom:10px;">Réussite globale : <strong>${fmt(r.pct)}</strong> (${r.won}/${r.total}) • Meilleure série : <strong>${r.bestStreak}</strong></div>
        ${rowsHtml}
        <div style="font-weight:800;margin:10px 0 6px;">À revoir</div>
        ${missedHtml}
        <div style="font-weight:800;margin:14px 0 6px;">📐 Carnet de méthodes</div>
        ${mHtml}
        <div style="display:flex;gap:10px;margin-top:14px;">
          <button id="rp-back" class="btn btn-ghost" style="flex:1;">Retour</button>
          <button id="rp-copy" class="btn btn-primary" style="flex:1;">📋 Copier</button>
        </div>
      </div>
    `);
    document.getElementById('rp-back').addEventListener('click', () => this.openTeacherPanel());
    document.getElementById('rp-copy').addEventListener('click', async () => {
      try { await navigator.clipboard.writeText(text); this.showToast('Bilan copié !', 'cyan'); }
      catch (e) { this.showToast('Copie impossible sur cet appareil.', 'danger'); }
    });
  },

  // Section « Succès » (affichée dans le ManaDex)
  achievementsHtml() {
    const items = ACHIEVEMENTS.map(a => {
      const got = !!state.achievements[a.id];
      return `<div class="achv ${got ? 'got' : ''}"><span class="achv-ico">${got ? a.icon : '🔒'}</span><span>${a.label}</span></div>`;
    }).join('');
    const n = ACHIEVEMENTS.filter(a => state.achievements[a.id]).length;
    return `<div class="panel-title" style="margin:16px 0 8px;">🏆 Succès (${n}/${ACHIEVEMENTS.length})</div><div class="achv-grid">${items}</div>`;
  }
});
