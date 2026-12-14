/* ==========================================================================
   [8. UI - JOURNAL EN LIVRE]
   Le Journal est un livre : une couverture qui s'ouvre, puis une page à la fois (balayage ou ◀ ▶),
   des marque-pages par chapitre et un sommaire. Une seule page « à débloquer » (indice) clôt le livre.
   Lecture de `state` uniquement. Pages et chapitres : js/2-story.js ; images : js/2-story-art*.js.
   ========================================================================== */
Object.assign(Story, {
  chapter(id) { return STORY.chapters.find(c => c.id === id); },

  // Pages du livre : les pages débloquées dans l'ordre des chapitres, puis la prochaine page cachée (indice seulement)
  bookPages() {
    const known = [], locked = [];
    for (const ch of STORY.chapters) for (const f of STORY.fragments) if (f.chapter === ch.id) (state.story.known[f.id] ? known : locked).push(f);
    const pages = known.map(f => ({ f, locked: false }));
    if (locked.length) pages.push({ f: locked[0], locked: true });
    return pages;
  }
});

Object.assign(UI, {
  _jb: { opened: false, id: null, toc: false, dir: null },   // état d'écran du livre (non sauvegardé)

  // Les animations (couverture, tour de page) sont coupées par « Moins d'animations » et par le mouvement réduit
  _jbMotion() { return !(state.settings && state.settings.calm) && !(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches); },

  _jbCoverHtml(n, total, unread, name) {
    return `<div class="panel jb-panel">
      <div class="panel-header"><div><div class="panel-title">📖 Journal</div></div><span class="biome-pill">${n} / ${total} pages</span></div>
      <button id="jb-open" class="jb-cover" aria-label="Ouvrir le Journal">
        <svg viewBox="0 0 100 100" aria-hidden="true" focusable="false"><circle cx="50" cy="50" r="38" fill="none" stroke="#fbbf24" stroke-width="2.5"/>
          <path d="M50 22 C64 40 68 50 50 70 C32 50 36 40 50 22Z" fill="#38bdf8" stroke="#fde68a" stroke-width="2"/>
          <path d="M50 70 q-18 2 -26 -12 M50 70 q18 2 26 -12" fill="none" stroke="#4ade80" stroke-width="3" stroke-linecap="round"/></svg>
        <strong>Carnet de ${name || 'chercheur'}</strong><small>Fenua · Mou’a Ora</small>
        <span class="jb-cover-cta">Touche pour ouvrir</span>
        ${unread > 0 ? `<span class="map-badge jb-cover-badge">${unread}</span>` : ''}
      </button></div>`;
  },

  // Page (ou page « à débloquer ») avec son illustration
  _jbPageHtml(pg, idx, count, anim) {
    const f = pg.f, ch = Story.chapter(f.chapter), fresh = !pg.locked && !state.story.read[f.id];
    const art = pg.locked ? `<div class="jb-art-ph locked">🔒</div>` : ((typeof StoryArt.page === 'function' && StoryArt.page(f.id)) || `<div class="jb-art-ph">${ch.icon}</div>`);
    return `<article class="jb-page ${pg.locked ? 'locked' : ''} ${anim ? 'turn-' + anim : ''}" style="--c:${ch.color}" data-page="${f.id}">
      <div class="jb-art">${art}</div>
      <div class="jb-body"><small class="jb-chap">${ch.icon} ${ch.title}${pg.locked ? '' : ` · page ${idx + 1} / ${count}`}</small>
        <h3>${pg.locked ? 'Page à débloquer' : f.title} ${fresh ? '<span class="pill-new">Nouveau</span>' : ''}</h3>
        <p class="jb-text">${pg.locked ? `🔒 ${f.hint}` : Story.pageText(f)}</p></div></article>`;
  },

  // Sommaire : toutes les pages, par chapitre (les pages cachées montrent seulement leur indice)
  _jbTocHtml(pages) {
    const rows = STORY.chapters.map(ch => {
      const list = STORY.fragments.filter(f => f.chapter === ch.id);
      const items = list.map(f => state.story.known[f.id]
        ? `<button class="jb-toc-row" data-jb-page="${f.id}"><span>${f.title}</span>${state.story.read[f.id] ? '' : '<span class="pill-new">Nouveau</span>'}</button>`
        : `<div class="jb-toc-row locked"><span>🔒 ???</span><small>${f.hint}</small></div>`).join('');
      return `<div class="jb-toc-ch" style="--c:${ch.color}"><strong>${ch.icon} ${ch.title}</strong>${items}</div>`;
    }).join('');
    return `<div class="jb-toc">${rows}</div>`;
  },

  renderJournal() {
    const c = document.getElementById('tab-journal');
    if (!c) return;
    const jb = this._jb, pages = Story.bookPages(), total = STORY.fragments.length;
    const n = pages.filter(p => !p.locked).length, unread = Story.unreadCount(), name = Story.heroName();

    // --- Livre fermé ---
    if (!jb.opened) {
      c.innerHTML = this._jbCoverHtml(n, total, unread, name);
      document.getElementById('jb-open').addEventListener('click', (e) => {
        AudioFX.play('click');
        const open = () => {
          const firstUnread = pages.find(p => !p.locked && !state.story.read[p.f.id]);
          const last = [...pages].reverse().find(p => !p.locked);
          jb.opened = true; jb.toc = false; jb.dir = null;
          jb.id = firstUnread ? firstUnread.f.id : (pages.some(p => p.f.id === jb.id) ? jb.id : (last ? last.f.id : null));
          this.renderJournal();
        };
        if (this._jbMotion()) { e.currentTarget.classList.add('opening'); setTimeout(open, 620); } else open();
      });
      return;
    }

    // --- Livre ouvert : page courante, marque-pages, navigation ---
    let idx = pages.findIndex(p => p.f.id === jb.id);
    if (idx < 0) { idx = Math.max(0, pages.findIndex(p => !p.locked)); jb.id = pages[idx] ? pages[idx].f.id : null; }
    const cur = pages[idx];
    const chapters = STORY.chapters.filter(ch => pages.some(p => !p.locked && p.f.chapter === ch.id));
    const tabs = chapters.map(ch => {
      const hasNew = STORY.fragments.some(f => f.chapter === ch.id && state.story.known[f.id] && !state.story.read[f.id]);
      return `<button class="jb-tab ${!jb.toc && cur && cur.f.chapter === ch.id ? 'active' : ''}" data-jb-chap="${ch.id}" style="--c:${ch.color}" aria-label="${ch.title}">${ch.icon}${hasNew ? '<i class="jb-dot"></i>' : ''}</button>`;
    }).join('');
    const body = jb.toc ? this._jbTocHtml(pages) : (cur ? `<div class="jb-swipe">${this._jbPageHtml(cur, idx, n, this._jbMotion() ? jb.dir : null)}</div>` : '');
    c.innerHTML = `<div class="panel jb-panel">
      <div class="panel-header"><div><div class="panel-title">📖 Carnet de ${name || 'chercheur'}</div>${state.treasure.found.length >= TREASURE.LIST.length ? '<small>🏆 Chasseur de trésors</small>' : ''}</div><span class="biome-pill">${n} / ${total} pages</span></div>
      <div class="jb-tools"><button id="journal-name" class="btn btn-sm btn-ghost">✏️ ${name ? 'Changer de pseudo' : 'Choisir mon pseudo'}</button>
        <button id="jb-close" class="btn btn-sm btn-ghost" aria-label="Fermer le livre">📕 Fermer</button></div>
      <div class="jb-tabs">${tabs}</div>
      <div class="jb-book">${body}</div>
      <div class="jb-nav">
        <button id="jb-prev" class="btn btn-ghost" aria-label="Page précédente" ${jb.toc || idx <= 0 ? 'disabled' : ''}>◀</button>
        <button id="jb-toc" class="btn btn-ghost">${jb.toc ? '📖 Revenir à la page' : '📑 Sommaire'}</button>
        <button id="jb-next" class="btn btn-ghost" aria-label="Page suivante" ${jb.toc || idx >= pages.length - 1 ? 'disabled' : ''}>▶</button>
      </div>
      <button id="journal-replay" class="btn btn-sm btn-ghost" style="width:100%;margin:10px 0 0;">↻ Revoir l’introduction</button>
      ${state.guardianDefeated || state.ending.planted || state.teacherMode ? '<button id="journal-endings" class="btn btn-sm btn-ghost" style="width:100%;margin:6px 0 0;">🎬 Revoir les fins</button>' : ''}
    </div>`;
    jb.dir = null;

    const go = (to, dir) => { if (!pages[to]) return; AudioFX.play('click'); jb.toc = false; jb.id = pages[to].f.id; jb.dir = dir; this.renderJournal(); };
    document.getElementById('jb-prev').addEventListener('click', () => go(idx - 1, 'prev'));
    document.getElementById('jb-next').addEventListener('click', () => go(idx + 1, 'next'));
    document.getElementById('jb-toc').addEventListener('click', () => { AudioFX.play('click'); jb.toc = !jb.toc; this.renderJournal(); });
    document.getElementById('jb-close').addEventListener('click', () => { AudioFX.play('click'); jb.opened = false; this.renderJournal(); });
    document.getElementById('journal-replay').addEventListener('click', () => this.showIntro(0, true));
    const eb = document.getElementById('journal-endings'); if (eb) eb.addEventListener('click', () => this.openEndingsReplay());
    c.querySelectorAll('[data-jb-chap]').forEach(b => b.addEventListener('click', () => { const to = pages.findIndex(p => !p.locked && p.f.chapter === b.dataset.jbChap); go(to, to > idx ? 'next' : 'prev'); }));
    c.querySelectorAll('[data-jb-page]').forEach(b => b.addEventListener('click', () => { const to = pages.findIndex(p => p.f.id === b.dataset.jbPage); go(to, to >= idx ? 'next' : 'prev'); }));
    const sw = c.querySelector('.jb-swipe');   // balayage horizontal pour tourner la page
    if (sw) {
      let x0 = null, y0 = 0;
      sw.addEventListener('touchstart', (e) => { x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; }, { passive: true });
      sw.addEventListener('touchend', (e) => {
        if (x0 === null) return;
        const dx = e.changedTouches[0].clientX - x0, dy = e.changedTouches[0].clientY - y0; x0 = null;
        if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) go(dx < 0 ? idx + 1 : idx - 1, dx < 0 ? 'next' : 'prev');
      }, { passive: true });
    }
    document.getElementById('journal-name').addEventListener('click', () => {
      AudioFX.play('click');
      const v = window.prompt(`Ton pseudo (${CONFIG.PLAYER_NAME.MAX} lettres max, pas de nom de famille) :`, state.story.name || '');
      if (v === null) return;
      GameEngine.setPlayerName(v);
      Storage.save();
      this.markDirty(['journal']);
      this.renderDirty();
    });

    // La page affichée est lue
    if (cur && !cur.locked && !jb.toc && !state.story.read[cur.f.id]) { state.story.read[cur.f.id] = true; this.markDirty(['nav']); Storage.save(); }
  }
});
