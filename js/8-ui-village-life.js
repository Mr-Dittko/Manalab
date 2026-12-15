/* ==========================================================================
   [8. UI - VILLAGE : VIE DE LA PLACE]
   Premier plan de la place du village : Tiki avec une bulle de conseil (selon la situation du joueur),
   deux petits monstres communs qui se promènent sur le sable (touche-les) et une ambiance animée
   (pétales le jour, lucioles au crépuscule et la nuit). Aucune règle ici : lecture seule du moteur.
   ========================================================================== */
Object.assign(UI, {
  _vilTap: 0,

  // Promeneurs : espèces communes qui vont bien avec le sable ; y/size/from/to en % de la place, dur en secondes
  VIL_WANDER: [
    { id: 'tupa_corail', y: 89, size: 15, from: 3, to: 80, dur: 17, lines: ['Le tupa creuse son terrier dans le sable et file de côté à toute vitesse !', 'Un crabe marche de côté : ses pattes plient mieux dans ce sens.'] },
    { id: 'moo_sables', y: 83, size: 13, from: 84, to: 6, dur: 23, lines: ["Le mo'o garde les lieux : il se faufile entre les pierres chaudes.", 'Chut… il se réchauffe au soleil, comme tous les lézards.'] }
  ],

  VIL_IDLE: {
    day: ['Le soleil brille sur Fenua : belle journée pour apprendre !', "Chaque exercice réussi te rapproche de la météorite. Courage !", 'Touche mes amis sur le sable, ils adorent ça.'],
    dusk: ['Le soleil se couche : les lanternes s’allument.', 'Le soir, les lucioles sortent. Regarde-les voler !', 'Une bonne journée de travail, bravo !'],
    night: ['Chut… les monstres dorment. La lune éclaire la place.', 'La nuit, le Mana brille plus fort.', 'Les lucioles veillent sur le village.']
  },

  // Message de Tiki : le plus utile d'abord. Retourne { mood, text, urgent }
  villageTikiMsg(period) {
    const eggs = state.incubators.filter(i => i.unlocked && i.egg && i.egg.remainingSec <= 0).length;
    if (!GameEngine.marketOpen()) return { mood: 'think', text: 'Fais éclore quelques œufs : le Marché et la Cuisine ouvriront bientôt !', urgent: true };
    if (eggs > 0) return { mood: 'celebrate', text: eggs > 1 ? `${eggs} œufs sont prêts à éclore !` : 'Un œuf est prêt à éclore !', urgent: true };
    if (GameEngine.isReservoirAlert()) return { mood: 'point', text: 'Ton réservoir d’Éclats est presque plein : récolte-le !', urgent: true };
    const hungry = GameEngine.kitchenHungry().length;
    if (hungry > 0) return { mood: 'point', text: `${hungry} monstre${hungry > 1 ? 's ont' : ' a'} faim : file à la Cuisine !`, urgent: true };
    if (GameEngine.marketSaleIsNew()) return { mood: 'celebrate', text: 'Soldes au Marché aujourd’hui : profites-en !', urgent: true };
    if (GameEngine.methodClaimable() > 0) return { mood: 'celebrate', text: 'Une récompense t’attend dans le Carnet (Exercices ▸ Méthodes) !', urgent: true };
    const L = this.VIL_IDLE[period], i = (Math.floor(Date.now() / 600000) + this._vilTap) % L.length;
    return { mood: 'happy', text: L[i], urgent: false };
  },

  // Particules d'ambiance : déterministes (pas d'aléatoire, rendu stable)
  villageAmbientHtml(period) {
    const kind = period === 'day' ? 'petal' : 'fly';
    return Array.from({ length: 9 }, (_, i) => `<i class="vil-fx ${kind}" style="--l:${(i * 37 + 8) % 92}%;--t:${(i * 53) % 55 + 8}%;--d:${(i % 5) * 1.1}s;--s:${7 + (i % 4) * 2}s"></i>`).join('');
  },

  villageLifeHtml(period) {
    const m = this.villageTikiMsg(period);
    const walkers = this.VIL_WANDER.map(w => `<button type="button" class="vil-walker" data-action="market" data-do="chat" data-w="${w.id}" aria-label="${SPECIES[w.id].name}"
        style="top:${w.y}%;width:${w.size}%;--from:${w.from}%;--to:${w.to}%;--dur:${w.dur}s"><span class="vil-face ${w.to < w.from ? 'rev' : ''}" style="--dur:${w.dur}s">${Art.species(w.id)}</span></button>`).join('');
    return `<div class="vil-fx-layer" aria-hidden="true">${this.villageAmbientHtml(period)}</div>${walkers}
      <button type="button" class="vil-tiki ${m.urgent ? 'urgent' : ''}" data-action="market" data-do="chat" data-w="tiki" aria-label="Tiki">
        <span class="vil-bubble" id="vil-bubble">${m.text}</span><span class="vil-tiki-art" data-mood="${m.mood}">${Art.tiki(m.mood)}</span>
      </button>`;
  },

  // Toucher Tiki ou un promeneur : une réplique dans la bulle, un petit saut
  villageChat(d) {
    const bubble = document.getElementById('vil-bubble');
    if (!bubble) return;
    const hour = new Date().getHours(), period = VillageArt.period(hour);
    let text, el = document.querySelector(`#tab-market [data-w="${d.w}"]`);
    if (d.w === 'tiki') {
      const m = this.villageTikiMsg(period);
      if (m.urgent) text = m.text; else { this._vilTap++; text = this.villageTikiMsg(period).text; }
    } else {
      const w = this.VIL_WANDER.find(x => x.id === d.w);
      if (!w) return;
      const k = (this._vilTap++ % w.lines.length);
      text = `${SPECIES[w.id].name} : ${w.lines[k]}`;
    }
    bubble.textContent = text;
    if (el) { el.classList.remove('hop'); void el.offsetWidth; el.classList.add('hop'); }
  }
});
