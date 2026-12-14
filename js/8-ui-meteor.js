/* ==========================================================================
   [8. UI - ANALYSE DE LA MÉTEORITE]
   Sommet du volcan (ouvert par les trois germes) : un écran-hub avec un seul bouton d'étape
   (Gardien Alpha → message de la Pierre → fin), puis le Rituel et le message final.
   Pages du Journal `meteor_*` (js/2-story.js) révélées par la victoire sur le Gardien.
   Logique de jeu : GameEngine.decodeMeteor / revealMeteorPages.
   ========================================================================== */
Object.assign(UI, {
  _fragment(id) { return STORY.fragments.find(f => f.id === id); },

  // Hub du Volcan : bannière, germes, UN bouton d'étape (la prochaine à faire) + accès aux étapes déjà ouvertes
  openMeteorModal() {
    const p = GameEngine.getMeteorProgress(), tm = state.teacherMode;
    const germs = BIOME_ORDER.map(id => `<span class="germ ${state.bosses[id] || tm ? 'on' : ''}" title="${BIOMES[id].germ.name}">${BIOMES[id].germ.icon}</span>`).join('');
    const steps = [
      { id: 'guardian', done: state.guardianDefeated, ok: GameEngine.canChallengeGuardian(), label: state.guardianDefeated ? '↻ Réaffronter le Gardien' : '👑 Affronter le Gardien Alpha' },
      { id: 'final', done: p.decoded, ok: state.guardianDefeated || tm, label: p.decoded ? '📡 Relire le message' : '📡 Décoder le message' },
      { id: 'ending', done: !!state.ending.choice, ok: p.decoded || tm, label: state.ending.choice ? '🌺 Revoir la fin' : '🌱 Planter les trois germes' }
    ].filter(x => x.ok);
    const main = steps.find(x => !x.done) || steps[steps.length - 1];
    const others = steps.filter(x => x !== main);
    const ritual = GameEngine.ritualOpen()
      ? `<button id="meteor-ritual" class="btn ${state.ritualDone ? 'btn-ghost' : 'btn-purple'}" style="width:100%;">🐙 ${state.ritualDone ? 'Rituel accompli' : `Rituel du Gardien (3 épiques + ${CONFIG.RITUAL.COST} ✦)`}</button>` : '';
    const scene = Art.scene('gardien_alpha');
    this.openModal(`
      <div class="help-box meteor-hub">
        ${scene || '<div class="meteor-stone">🪨</div>'}
        <h2>La Pierre qui chante</h2>
        <div class="germ-row">${germs}</div>
        <p class="help-sub">${p.decoded ? 'Le message est décodé. Une décision t’attend.' : state.guardianDefeated ? 'Le Gardien est apaisé : la Pierre peut parler.' : 'Les trois germes brillent. Le Gardien Alpha garde la Pierre.'}</p>
        <button id="meteor-main" class="btn btn-lg ${main.done ? 'btn-ghost' : 'btn-gold'}" data-step="${main.id}" style="width:100%;">${main.label}</button>
        ${ritual}
        ${others.length ? `<div class="meteor-others">${others.map(x => `<button class="btn btn-sm btn-ghost" data-step="${x.id}">${x.label}</button>`).join('')}</div>` : ''}
        <button id="meteor-close" class="btn btn-sm btn-ghost" style="margin-top:6px;">Fermer</button>
      </div>`);
    document.getElementById('meteor-close').addEventListener('click', () => this.closeModal());
    const ritBtn = document.getElementById('meteor-ritual');
    if (ritBtn) ritBtn.addEventListener('click', () => this.openRitualModal());
    document.querySelectorAll('#modal-box [data-step]').forEach(b => b.addEventListener('click', () => {
      const id = b.dataset.step;
      if (id === 'guardian') { this.closeModal(); this.bossFightEnter('final'); }
      else if (id === 'final') this.showMeteorFinal();
      else this.openEndingModal();
    }));
  },

  // Rituel du Gardien : un spécimen épique par type, pour lier la pieuvre à toi
  openRitualModal(sel = {}) {
    const R = CONFIG.RITUAL, d = SPECIES[R.RESULT];
    if (state.ritualDone) {
      this.openModal(`<div style="text-align:center;"><h2>🐙 ${d.name}</h2><div style="width:140px;height:140px;margin:8px auto;">${Art.species(R.RESULT, false)}</div>
        <p style="font-size:0.85rem;">Le rituel est accompli : la pieuvre du Gardien est avec toi.</p><button id="rit-back" class="btn btn-ghost">Retour à la Pierre</button></div>`);
      document.getElementById('rit-back').addEventListener('click', () => this.openMeteorModal());
      return;
    }
    const opts = GameEngine.ritualOptions(), types = [['Marin', '🌊'], ['Flore', '🌿'], ['Faune', '🐾']];
    const cols = types.map(([t, ic]) => `<div class="arena-step"><h3 class="arena-h">${ic} ${t}</h3>${opts[t].length ? `<div class="arena-roster" style="flex-wrap:wrap;">${opts[t].map(sp => `<button class="arena-pick ${sel[t] === sp.uid ? 'sel' : ''}" data-rit="${t}" data-uid="${sp.uid}"><div class="afm-fig">${Art.species(sp.speciesId, sp.chromatic)}</div><strong>${SPECIES[sp.speciesId].name}</strong></button>`).join('')}</div>` : '<small>Aucun spécimen épique de ce type en réserve.</small>'}</div>`).join('');
    const ready = types.every(([t]) => sel[t]) && state.shards >= R.COST;
    this.openModal(`<div class="help-box"><div class="meteor-stone">🐙</div><h2>Rituel du Gardien</h2>
      <p class="help-sub">Devant la Pierre, tends trois fils : <strong>un spécimen épique de chaque type</strong>. Ils se confondent et la pieuvre du Gardien te rejoint. Les trois spécimens sont consommés, plus ${R.COST} ✦.</p>
      ${cols}
      <div class="story-actions"><button id="rit-go" class="btn btn-gold" ${ready ? '' : 'disabled'}>🐙 Accomplir le rituel (−${R.COST} ✦)</button><button id="rit-back" class="btn btn-ghost">Retour</button></div></div>`);
    document.getElementById('rit-back').addEventListener('click', () => this.openMeteorModal());
    document.querySelectorAll('#modal-box [data-rit]').forEach(b => b.addEventListener('click', () => { sel[b.dataset.rit] = b.dataset.uid; this.openRitualModal(sel); }));
    document.getElementById('rit-go').addEventListener('click', () => {
      const seen = types.map(([t]) => { const sp = state.specimens[sel[t]]; return sp ? { speciesId: sp.speciesId, chromatic: sp.chromatic } : null; }).filter(Boolean);
      const r = GameEngine.performRitual(types.map(([t]) => sel[t]));
      if (!r.ok) { this.showToast(r.msg, 'danger'); return; }
      Storage.save();
      this.closeModal();
      this.cineRitual(seen, r.chromatic, () => this._ritualDone(r));
    });
  },

  // Écran de résultat du rituel (après la scène)
  _ritualDone(r) {
    const R = CONFIG.RITUAL;
    {
      this.openModal(`<div style="text-align:center;"><span class="chromatic-badge">✨ RITUEL ACCOMPLI</span><h2 style="margin:10px 0;">${r.speciesDef.name}</h2>
        <div style="width:160px;height:160px;margin:6px auto;">${Art.species(R.RESULT, r.chromatic)}</div>
        <p style="font-size:0.85rem;">${r.speciesDef.desc}</p><button id="rit-ok" class="btn btn-lg btn-gold" style="width:100%;">Retour à la Pierre</button></div>`);
      document.getElementById('rit-ok').addEventListener('click', () => { this.openMeteorModal(); this.markDirty(['hud', 'enclosures', 'arena']); this.renderDirty(); });
    }
  },

  // Message final : fin de l'enquête, début de la suite
  showMeteorFinal() {
    const first = GameEngine.decodeMeteor();
    if (first) Storage.save();
    const f = this._fragment(METEOR.finalFrag);
    this.openModal(`
      <div class="help-box">
        <div class="meteor-stone big">📡</div>
        ${first ? '<span class="chromatic-badge">🌟 MESSAGE DÉCODÉ</span>' : ''}
        <h2 style="margin-top:10px;">${f.title}</h2>
        <p class="meteor-text">${f.text}</p>
        <div class="story-actions">
          <button id="meteor-journal" class="btn btn-ghost">📖 Voir le Journal</button>
          <button id="meteor-close" class="btn btn-primary">${state.ending.planted ? 'Continuer' : 'Planter les germes'}</button>
        </div>
      </div>`);
    document.getElementById('meteor-close').addEventListener('click', () => { this.renderDirty(); this.openEndingModal(); });
    document.getElementById('meteor-journal').addEventListener('click', () => { this.closeModal(); this.goToTab('journal'); });
  }
});
