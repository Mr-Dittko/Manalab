/* ==========================================================================
   [8. UI - SAUVEGARDE]
   Changer d'appareil : fichier de sauvegarde (menu de partage du téléphone), code compressé à copier, import avec aperçu et confirmation.
   La partie actuelle est gardée de côté avant tout import. Rappel de sauvegarde : toast au plus une fois par jour (SaveCode.due).
   Le format est dans js/4-savecode.js. Extension de UI.
   ========================================================================== */
Object.assign(UI, {
  _sv: { code: '' },

  _svAgo() {
    const at = state.backup && state.backup.at;
    if (!at) return '⚠️ Cette partie n’a encore jamais été sauvegardée hors de cet appareil.';
    const d = Math.floor((Date.now() - at) / 86400000);
    return `Dernière sauvegarde : ${d <= 0 ? 'aujourd’hui' : d === 1 ? 'hier' : `il y a ${d} jours`}.`;
  },

  async openSaveModal() {
    let code = '';
    try { code = await SaveCode.encode(state); } catch (e) { code = ''; }
    this._sv.code = code;
    this.openModal(`
      <div>
        <h2 style="margin-bottom:6px;text-align:center;">💾 Sauvegarde</h2>
        <p style="font-size:0.84rem;color:var(--text-muted);margin-bottom:10px;text-align:center;">${this._svAgo()}</p>
        <div class="rc-box"><strong>🔢 Code de reprise</strong><div id="rc-code" class="rc-code">${Recovery.encode(state).replace(/^((?:[^-]+-){3}[^-]+)-/, '$1-<br>')}</div>
          <small>À <strong>noter sur papier</strong> : il retrouve ta progression (boss, biomes, espèces, déblocages), mais pas tes doublons, tes œufs en cours ni tes Éclats exacts.</small>
          <div style="display:flex;gap:8px;margin-top:6px;"><button id="rc-copy" class="btn btn-sm btn-ghost" style="flex:1;">📋 Copier</button><button id="rc-noted" class="btn btn-sm btn-ghost" style="flex:1;">✅ Je l’ai noté</button></div></div>
        <button id="save-file" class="btn btn-primary" style="width:100%;">📤 Enregistrer / partager un fichier</button>
        <small style="display:block;color:var(--text-muted);margin:4px 0 12px;">La partie <strong>complète</strong> : envoie le fichier par mail, AirDrop, messagerie ou range-le dans Fichiers / Drive.</small>
        <button id="save-copy" class="btn btn-ghost" style="width:100%;">📋 Copier le code (${this._hlN(code.length)} caractères)</button>
        <small style="display:block;color:var(--text-muted);margin:4px 0 12px;">Trop long pour être écrit à la main : colle-le dans un message ou une note.</small>
        <hr style="border:0;border-top:1px solid rgba(255,255,255,0.12);margin:6px 0 12px;">
        <p style="font-size:0.84rem;margin-bottom:6px;"><strong>📥 Retrouver une partie</strong></p>
        <input type="file" id="save-pick" accept=".txt,.json,.manalab,text/plain,application/json" style="display:none;">
        <button id="save-open" class="btn btn-gold" style="width:100%;margin-bottom:8px;">📂 Choisir un fichier de sauvegarde</button>
        <textarea id="save-import" rows="2" class="code-area" placeholder="Code de reprise (32 à 40 caractères) ou long code"></textarea>
        <div style="display:flex;gap:10px;margin-top:8px;">
          <button id="save-back" class="btn btn-ghost" style="flex:1;">Retour</button>
          <button id="save-load" class="btn btn-gold" style="flex:1;">Importer le code</button>
        </div>
      </div>`);
    const $ = id => document.getElementById(id);
    $('save-file').addEventListener('click', () => this._svFile());
    $('save-copy').addEventListener('click', async () => {
      try { await navigator.clipboard.writeText(this._sv.code); SaveCode.mark(state); Storage.save(); this.showToast('Code copié !', 'cyan'); }
      catch (e) { this.showToast('Copie impossible ici : utilise plutôt le fichier.', 'cyan'); }
    });
    $('rc-copy').addEventListener('click', async () => {
      try { await navigator.clipboard.writeText(Recovery.encode(state)); this.showToast('Code de reprise copié !', 'cyan'); } catch (e) { this.showToast('Copie impossible : note-le à la main.', 'cyan'); }
    });
    $('rc-noted').addEventListener('click', () => { SaveCode.mark(state); Storage.save(); this.showToast('✅ Bien noté. Garde-le précieusement !', 'gold'); this.openSaveModal(); });
    $('save-back').addEventListener('click', () => this.openSettingsModal());
    $('save-open').addEventListener('click', () => $('save-pick').click());
    $('save-pick').addEventListener('change', async ev => {
      const f = ev.target.files && ev.target.files[0];
      if (!f) return;
      try { this._svPreview(await f.text()); } catch (e) { this.showToast('Fichier illisible : la partie actuelle est conservée.', 'danger'); }
    });
    $('save-load').addEventListener('click', () => this._svPreview($('save-import').value));
  },

  // Fichier texte : menu de partage du téléphone si possible, sinon téléchargement
  async _svFile() {
    try {
      const d = new Date(), pad = n => String(n).padStart(2, '0'), name = `manalab-sauvegarde-${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}.txt`;
      const code = this._sv.code || await SaveCode.encode(state);
      const file = new File([code], name, { type: 'text/plain' });
      if (navigator.canShare && navigator.canShare({ files: [file] }) && navigator.share) await navigator.share({ files: [file], title: 'Sauvegarde ManaLab' });
      else {
        const url = URL.createObjectURL(file), a = document.createElement('a');
        a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 4000);
      }
      SaveCode.mark(state); Storage.save();
      this.showToast('📤 Sauvegarde enregistrée : garde bien ce fichier !', 'gold');
    } catch (e) {
      if (!e || e.name !== 'AbortError') this.showToast('Impossible de créer le fichier : copie plutôt le code.', 'danger');
    }
  },

  // Aperçu de la partie trouvée, puis confirmation (remplacer la partie actuelle est définitif)
  async _svPreview(text) {
    if (Recovery.normalize(text)) return this._svRecovery(text);
    let p;
    try { p = await SaveCode.decode(text); } catch (e) { return this.showToast('Code invalide : la partie actuelle est conservée.', 'danger'); }
    const n = (p.stats && p.stats.eggsHatched) || 0, dex = Object.values(p.manadex || {}).filter(e => e && e.discovered).length, boss = Object.keys(p.bosses || {}).filter(k => p.bosses[k]).length;
    this._sv.pending = p;
    this.openModal(`<div><h2 style="text-align:center;margin-bottom:8px;">📥 Partie trouvée</h2>
      <p style="text-align:center;margin-bottom:10px;">🥚 ${n} œuf${n > 1 ? 's' : ''} éclos · 📖 ${dex} espèce${dex > 1 ? 's' : ''} découverte${dex > 1 ? 's' : ''} · 👑 ${boss} boss vaincu${boss > 1 ? 's' : ''}</p>
      <p style="text-align:center;font-size:0.84rem;color:var(--text-muted);margin-bottom:12px;">Elle <strong>remplace</strong> la partie de cet appareil.</p>
      <div style="display:flex;gap:10px;"><button id="svp-no" class="btn btn-ghost" style="flex:1;">Annuler</button><button id="svp-yes" class="btn btn-gold" style="flex:1;">Remplacer</button></div></div>`);
    document.getElementById('svp-no').addEventListener('click', () => this.openSaveModal());
    document.getElementById('svp-yes').addEventListener('click', () => {
      try {
        try { localStorage.setItem(Storage.key() + '_avant_import', JSON.stringify(state)); } catch (e) { /* espace plein : on continue */ }
        state = Storage.migrate(this._sv.pending); Storage.save(); location.reload();
      } catch (e) { this.showToast('Import impossible : la partie actuelle est conservée.', 'danger'); }
    });
  },

  // Code de reprise : aperçu de la progression retrouvée (la partie est reconstruite, pas copiée)
  _svRecovery(text) {
    const r = Recovery.decode(text);
    if (!r.ok) return this.showToast(r.msg, 'danger');
    const m = Recovery.summary(r.d);
    this._sv.pending = null; this._sv.rec = r.d;
    this.openModal(`<div><h2 style="text-align:center;margin-bottom:8px;">🔢 Progression retrouvée</h2>
      <p style="text-align:center;margin-bottom:10px;">🥚 ${m.eggs} œuf${m.eggs > 1 ? 's' : ''} éclos · 📖 ${m.species} espèce${m.species > 1 ? 's' : ''} · 👑 ${m.bosses} boss vaincu${m.bosses > 1 ? 's' : ''}</p>
      <p style="text-align:center;font-size:0.84rem;color:var(--text-muted);margin-bottom:12px;">Ta partie sera <strong>reconstruite</strong> : un exemplaire de chaque espèce découverte, ${this._ecN(CONFIG.SAVE.RESTORE.shards)} ✦ pour repartir. Les doublons et les œufs en cours sont perdus. Elle <strong>remplace</strong> la partie de cet appareil.</p>
      <div style="display:flex;gap:10px;"><button id="svp-no" class="btn btn-ghost" style="flex:1;">Annuler</button><button id="svp-yes" class="btn btn-gold" style="flex:1;">Reconstruire</button></div></div>`);
    document.getElementById('svp-no').addEventListener('click', () => this.openSaveModal());
    document.getElementById('svp-yes').addEventListener('click', () => {
      try {
        try { localStorage.setItem(Storage.key() + '_avant_import', JSON.stringify(state)); } catch (e) { /* espace plein : on continue */ }
        state = Storage.migrate(Recovery.build(this._sv.rec)); Storage.save(); location.reload();
      } catch (e) { this.showToast('Reconstruction impossible : la partie actuelle est conservée.', 'danger'); }
    });
  },

  // Au démarrage : stockage « persistant » demandé au navigateur (évite l'effacement des données) + rappel de sauvegarde
  initBackup() {
    try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist(); } catch (e) { /* facultatif */ }
    if (Storage.slot() !== 'main' || state.teacherMode || !SaveCode.due(state)) return;
    setTimeout(() => {
      if (!SaveCode.due(state)) return;
      SaveCode.mark(state, Date.now(), true); Storage.save();
      this.showToast('💾 Pense à sauvegarder ta partie : Réglages → Sauvegarde.', 'cyan');
    }, 6000);
  }
});
