// render.js — every pixel of Cindertide Duels is DOM + CSS + inline SVG.
// Card faces, the table, hero panels, intent card, title and end screens
// are built here from battle state; input.js only listens for clicks.

import { FACTIONS, KEYWORDS, cardDef } from './cards.js';
import { DIFFICULTIES } from './battle.js';

// Instances already on screen: arrivals animate once, re-renders stay calm.
const seenUids = new Set();
export function resetSeen() {
  seenUids.clear();
}
function arrivalClass(uid, shotMode) {
  if (shotMode || seenUids.has(uid)) return '';
  seenUids.add(uid);
  return ' arrive';
}

// Faction shapes are told apart by silhouette as well as colour, so a
// thumbnail still reads: flame, droplet, leaf, star.
export function factionIcon(shape, className = 'faction-icon') {
  const paths = {
    flame: 'M50 4 C58 26 82 38 82 62 A32 32 0 1 1 18 62 C18 44 34 34 40 20 C44 30 50 34 54 36 C50 24 48 14 50 4 Z',
    droplet: 'M50 4 C62 30 84 48 84 68 A34 34 0 1 1 16 68 C16 48 38 30 50 4 Z',
    leaf: 'M84 14 C50 16 20 34 16 74 C15 82 18 86 26 85 C64 80 84 52 84 14 Z M24 80 C36 58 56 38 78 24',
    star: 'M50 2 L61 38 L99 38 L68 60 L80 97 L50 74 L20 97 L32 60 L1 38 L39 38 Z',
  };
  return `<svg class="${className}" viewBox="0 0 100 100" aria-hidden="true"><path d="${paths[shape]}"/></svg>`;
}

function keywordChips(keywords) {
  if (!keywords.length) return '';
  return `<div class="keyword-row">${keywords
    .map((k) => `<span class="keyword-chip" title="${KEYWORDS[k].hint}">${KEYWORDS[k].label}</span>`)
    .join('')}</div>`;
}

// A full card face, as held in hand or fanned on the title screen.
export function cardFaceHtml(def, { extraClass = '', attrs = '' } = {}) {
  const faction = FACTIONS[def.faction];
  const stats = def.kind === 'creature'
    ? `<div class="stat-badge stat-attack" title="Attack">${def.attack}</div>
       <div class="stat-badge stat-health" title="Health">${def.health}</div>`
    : '<div class="spell-rune">✦</div>';
  return `
  <article class="card faction-${def.faction} ${extraClass}" ${attrs}
      style="--faction:${faction.color};--faction-deep:${faction.deep};--faction-glow:${faction.glow}">
    <div class="cost-gem" title="Energy cost">${def.cost}</div>
    <header class="card-name">${def.name}</header>
    <div class="card-art">${factionIcon(faction.shape, 'card-art-icon')}<span class="art-ring"></span></div>
    <div class="card-type">${factionIcon(faction.shape, 'type-icon')} ${faction.name} ${def.kind === 'creature' ? 'Creature' : 'Spell'}</div>
    <p class="card-text">${def.text}</p>
    ${keywordChips(def.keywords || [])}
    ${stats}
  </article>`;
}

// A creature standing on the board: same identity, stats live and large.
export function boardCreatureHtml(creature, { extraClass = '', shotMode = false } = {}) {
  const def = cardDef(creature.cardId);
  const faction = FACTIONS[def.faction];
  const hurt = creature.health < creature.maxHealth;
  const stateBadge = creature.frozen
    ? '<div class="creature-state frozen-badge">Frozen</div>'
    : creature.ready
      ? '<div class="creature-state ready-badge">Ready</div>'
      : '<div class="creature-state sleeping-badge">Resting</div>';
  return `
  <article class="board-creature faction-${def.faction} ${extraClass}${arrivalClass(creature.uid, shotMode)}"
      data-uid="${creature.uid}" data-target="creature:${creature.uid}"
      style="--faction:${faction.color};--faction-deep:${faction.deep};--faction-glow:${faction.glow}">
    <div class="cost-gem small">${def.cost}</div>
    <div class="creature-art">${factionIcon(faction.shape, 'creature-art-icon')}</div>
    <header class="creature-name">${def.name}</header>
    ${keywordChips(creature.keywords)}
    ${stateBadge}
    <div class="stat-badge stat-attack">${creature.attack}</div>
    <div class="stat-badge stat-health ${hurt ? 'hurt' : ''}">${creature.health}</div>
    ${creature.frozen ? '<div class="ice-sheen"></div>' : ''}
  </article>`;
}

function energyCrystals(duelist) {
  let crystals = '';
  for (let i = 0; i < duelist.energyMax; i += 1) {
    crystals += `<span class="crystal ${i < duelist.energy ? 'full' : 'spent'}"></span>`;
  }
  return `<div class="energy" title="Energy"><span class="energy-label">Energy ${duelist.energy}/${duelist.energyMax}</span><span class="crystals">${crystals}</span></div>`;
}

export function heroPanelHtml(who, duelist, { targetable = false, activeTurn = false } = {}) {
  const portrait = who === 'player'
    ? `<div class="portrait player-portrait">${factionIcon('flame', 'portrait-icon p-flame')}${factionIcon('droplet', 'portrait-icon p-drop')}${factionIcon('leaf', 'portrait-icon p-leaf')}${factionIcon('star', 'portrait-icon p-star')}</div>`
    : `<div class="portrait rival-portrait"><svg viewBox="0 0 100 100" class="mask-icon" aria-hidden="true"><path d="M50 6 L86 22 L80 62 C74 84 62 94 50 98 C38 94 26 84 20 62 L14 22 Z"/><circle cx="36" cy="44" r="6"/><circle cx="64" cy="44" r="6"/><path d="M34 72 C44 64 56 64 66 72" fill="none" stroke-width="5"/></svg></div>`;
  return `
  <section class="hero-panel ${who}-hero ${targetable ? 'targetable' : ''} ${activeTurn ? 'active-turn' : ''}"
      data-hero="${who}" data-target="hero:${who}">
    ${portrait}
    <div class="hero-meta">
      <div class="hero-name">${duelist.name}</div>
      ${energyCrystals(duelist)}
      <div class="pile-counts">Deck ${duelist.deck.length} · Discard ${duelist.discardCount}</div>
    </div>
    <div class="life-badge" title="Life total"><span class="life-heart">♥</span>${duelist.heroHp}</div>
  </section>`;
}

function rivalHandBacks(count) {
  let backs = '';
  for (let i = 0; i < count; i += 1) {
    backs += `<div class="card-back" style="--tilt:${(i - (count - 1) / 2) * 4}deg">${factionIcon('star', 'back-icon')}</div>`;
  }
  return `<div class="rival-hand" aria-label="Rival hand, ${count} cards">${backs}</div>`;
}

function intentCardHtml(intent) {
  if (!intent) return '';
  return `
  <section class="intent-card">
    <div class="intent-head">${factionIcon(intent.icon, 'intent-icon')}<span>Rival intent</span></div>
    <h3>${intent.title}</h3>
    <p>${intent.text}</p>
    <p class="intent-hint">${intent.hint}</p>
  </section>`;
}

function boardRowHtml(state, who, ui) {
  const creatures = state[who].board.map((creature) => {
    const classes = [];
    if (ui.targetHints.has(`creature:${creature.uid}`)) classes.push('targetable');
    if (ui.selectedAttacker === creature.uid) classes.push('selected');
    if (who === 'player' && creature.ready && state.phase === 'player') classes.push('can-attack');
    if (creature.keywords.includes('guard')) classes.push('has-guard');
    return boardCreatureHtml(creature, { extraClass: classes.join(' '), shotMode: ui.shotMode });
  }).join('');
  const empty = state[who].board.length === 0
    ? `<div class="board-empty">${who === 'player' ? 'Your creatures stand here — select a card, then click the table to summon' : 'Vex has no creatures standing'}</div>`
    : '';
  const summonHint = who === 'player' && ui.summoning ? ' summon-zone' : '';
  return `<section class="board-row ${who}-board${summonHint}" data-board="${who}">${creatures}${empty}</section>`;
}

function playerHandHtml(state, ui) {
  const cards = state.player.hand.map((instance, index) => {
    const def = cardDef(instance.cardId);
    const affordable = def.cost <= state.player.energy && state.phase === 'player';
    const classes = [
      affordable ? 'playable' : 'unaffordable',
      ui.selectedHand === index ? 'selected' : '',
      arrivalClass(instance.uid, ui.shotMode).trim(),
    ].join(' ');
    const tilt = (index - (state.player.hand.length - 1) / 2) * 3;
    return `<div class="hand-slot" style="--tilt:${tilt}deg;--lift:${Math.abs(index - (state.player.hand.length - 1) / 2) * 4}px">
      ${cardFaceHtml(def, { extraClass: classes, attrs: `data-hand-index="${index}" title="Press ${index + 1} or click to select"` })}
      <span class="hand-key">${index + 1}</span>
    </div>`;
  }).join('');
  return `<div class="player-hand count-${state.player.hand.length}">${cards || '<div class="hand-empty">No cards in hand</div>'}</div>`;
}

export function renderDuel(stage, state, ui) {
  const playerTurn = state.phase === 'player' && !state.winner;
  const logItems = state.log.slice(-9).map((line) => `<li>${line}</li>`).join('');
  stage.innerHTML = `
  <div class="duel ${ui.shotMode ? 'shot-mode' : ''}">
    <aside class="sidebar">
      <div class="brand"><span class="brand-mark">${factionIcon('flame', 'brand-icon')}</span>
        <div><strong>Cindertide Duels</strong><span>Turn ${state.turn} · ${DIFFICULTIES[state.difficulty].label}</span></div>
      </div>
      ${intentCardHtml(state.intent)}
      <section class="log-card"><h3>Battle log</h3><ul class="battle-log">${logItems}</ul></section>
      <section class="side-legend">
        <span><strong>Guard</strong> blocks attacks</span><span><strong>Swift</strong> strikes at once</span>
        <span><strong>Drain</strong> heals your hero</span><span><strong>Pierce</strong> carries through</span>
        <span><strong>Rally</strong> buffs the line</span>
      </section>
      <div class="sidebar-buttons">
        <button data-action="pause" title="Pause (P)">❚❚ Pause</button>
        <button data-action="mute" title="Mute (M)">${ui.muted ? 'Unmute' : 'Mute'}</button>
        <button data-action="restart" title="Restart (R)">Restart</button>
      </div>
      <p class="controls-hint">Click a card, then its target.<br>Keys 1–7 select · arrow keys aim · Enter confirm<br>Space end turn · P pause · M mute</p>
    </aside>
    <main class="table">
      <div class="rival-strip">
        ${heroPanelHtml('rival', state.rival, { targetable: ui.targetHints.has('hero:rival'), activeTurn: state.phase === 'rival' })}
        ${rivalHandBacks(state.rival.hand.length)}
      </div>
      ${boardRowHtml(state, 'rival', ui)}
      <div class="midline">
        <span class="turn-banner ${playerTurn ? 'yours' : 'theirs'}">${state.winner ? 'Duel over' : playerTurn ? 'Your turn' : "Vex's turn"}</span>
        <span class="message">${ui.message || ''}</span>
        <button class="end-turn" data-action="end-turn" ${playerTurn && !ui.busy ? '' : 'disabled'}>
          ${playerTurn ? 'End Turn' : "Vex is playing…"}
        </button>
      </div>
      ${boardRowHtml(state, 'player', ui)}
      <div class="player-strip">
        ${heroPanelHtml('player', state.player, { targetable: ui.targetHints.has('hero:player'), activeTurn: playerTurn })}
        ${playerHandHtml(state, ui)}
      </div>
      ${ui.paused ? pauseOverlayHtml() : ''}
      ${ui.banner ? `<div class="turn-flash">${ui.banner}</div>` : ''}
    </main>
  </div>`;
}

function pauseOverlayHtml() {
  return `
  <div class="overlay">
    <div class="overlay-panel">
      <h2>Paused</h2>
      <p>Four factions, one table. Guard blocks, Swift strikes early,
      Drain heals, Pierce carries through, Rally lifts the line.</p>
      <button data-action="pause" class="primary">Resume duel</button>
      <button data-action="restart">Restart duel</button>
      <button data-action="to-title">Back to title</button>
    </div>
  </div>`;
}

// --- title and end screens --------------------------------------------------

const SHOWCASE_IDS = ['ash-phoenix', 'reef-leviathan', 'grove-titan', 'void-herald'];

export function renderTitle(stage, ui) {
  const difficultyButtons = Object.entries(DIFFICULTIES).map(([key, diff]) => `
    <button class="difficulty ${ui.difficulty === key ? 'chosen' : ''}" data-action="difficulty" data-difficulty="${key}">
      <strong>${diff.label}</strong><span>${diff.blurb}</span>
    </button>`).join('');
  const showcase = SHOWCASE_IDS.map((id, i) => `
    <div class="showcase-slot" style="--tilt:${(i - 1.5) * 3.5}deg">${cardFaceHtml(cardDef(id))}</div>`).join('');
  const legend = Object.values(KEYWORDS)
    .map((k) => `<span class="legend-chip"><strong>${k.label}</strong> ${k.hint}</span>`).join('');
  stage.innerHTML = `
  <div class="title-screen ${ui.shotMode ? 'shot-mode' : ''}">
    <div class="title-backdrop">
      ${factionIcon('flame', 'backdrop-shape shape-flame')}${factionIcon('droplet', 'backdrop-shape shape-drop')}
      ${factionIcon('leaf', 'backdrop-shape shape-leaf')}${factionIcon('star', 'backdrop-shape shape-star')}
    </div>
    <section class="title-copy">
      <p class="title-kicker">A four-faction card duel</p>
      <h1>Cindertide<br>Duels</h1>
      <p class="title-tagline">Summon Ember, Tide, Thorn and Star creatures, read Vex's
      telegraphed intent each turn, and counter it before it lands.
      Reduce the rival hero from 20 life to zero.</p>
      <div class="difficulty-row">${difficultyButtons}</div>
      <button class="start-duel" data-action="start">Start Duel</button>
      <p class="controls-hint">Mouse: click a card, then its target · Keyboard: 1–7 select,
      arrow keys aim, Enter confirm, Space end turn, P pause, M mute, R restart</p>
      <div class="keyword-legend">${legend}</div>
    </section>
    <section class="title-showcase">${showcase}</section>
  </div>`;
}

function confettiHtml(count, className) {
  let pieces = '';
  for (let i = 0; i < count; i += 1) {
    const left = (i * 37) % 100;
    const delay = ((i * 13) % 20) / 10;
    const hue = ['#ff7a2f', '#2fb7ff', '#4ade6a', '#b78bff', '#ffd166'][i % 5];
    pieces += `<span class="${className}" style="left:${left}%;background:${hue};animation-delay:${delay}s;--spin:${(i * 47) % 360}deg;--rest:${(i * 29) % 76}%;--tilt:${((i * 53) % 70) - 35}deg"></span>`;
  }
  return pieces;
}

export function renderEnd(stage, state, ui) {
  const won = state.winner === 'player';
  const draw = state.winner === 'draw';
  const stats = [
    ['Turns fought', state.turn],
    ['Damage to Vex', state.stats.damageDealt],
    ['Creatures slain', state.stats.creaturesSlain],
    ['Cards played', state.stats.cardsPlayed],
    ['Spells cast', state.stats.spellsCast],
    ['Your life left', Math.max(0, state.player.heroHp)],
  ].map(([label, value]) => `<div class="stat-cell"><strong>${value}</strong><span>${label}</span></div>`).join('');
  const emblem = won
    ? `<svg class="end-emblem trophy" viewBox="0 0 100 100" aria-hidden="true">
         <path d="M28 12 H72 L68 44 C66 58 58 66 50 66 C42 66 34 58 32 44 Z"/>
         <path d="M28 18 C12 18 12 40 30 42 M72 18 C88 18 88 40 70 42" fill="none" stroke-width="6"/>
         <path d="M44 66 H56 L58 80 H42 Z M34 80 H66 V90 H34 Z"/></svg>`
    : `<svg class="end-emblem cracked-shield" viewBox="0 0 100 100" aria-hidden="true">
         <path d="M50 6 L86 18 L80 56 C74 80 62 92 50 98 C38 92 26 80 20 56 L14 18 Z"/>
         <path d="M50 10 L44 34 L56 48 L42 66 L50 92" fill="none" stroke-width="4" class="crack"/></svg>`;
  stage.innerHTML = `
  <div class="end-screen ${won ? 'victory' : 'defeat'} ${ui.shotMode ? 'shot-mode' : ''}">
    ${won ? `<div class="confetti">${confettiHtml(46, 'confetti-piece')}</div>` : '<div class="ember-rain">' + confettiHtml(26, 'ember-piece') + '</div>'}
    <section class="end-panel">
      ${emblem}
      <h1>${draw ? 'A Drawn Duel' : won ? 'Victory!' : 'Defeat'}</h1>
      <p class="end-subtitle">${won
        ? 'Vex bows over the table. The four factions sing your name — mostly in tune.'
        : draw
          ? 'Both heroes fall together. The table demands a rematch.'
          : 'Vex gathers the cards with a thin smile. Read the intent, counter earlier, strike again.'}</p>
      <div class="end-stats">${stats}</div>
      <div class="end-buttons">
        <button class="start-duel" data-action="restart">${won ? 'Play Again' : 'Try Again'}</button>
        <button data-action="to-title" class="ghost-button">Change difficulty</button>
      </div>
    </section>
  </div>`;
}

// --- floating combat numbers -------------------------------------------------

// Damage, healing and buffs float up from the element they hit. Positions
// come from the live layout, so they land on the right card every time.
export function spawnFloaters(stage, events) {
  const layer = stage.querySelector('.duel') || stage;
  for (const event of events) {
    let anchor = null;
    let text = '';
    let className = '';
    if (event.kind === 'damage' || event.kind === 'heal') {
      anchor = event.target.type === 'hero'
        ? stage.querySelector(`[data-hero="${event.target.who}"] .life-badge`)
        : stage.querySelector(`[data-uid="${event.target.uid}"]`);
      text = event.kind === 'damage' ? `−${event.amount}` : `+${event.amount}`;
      className = event.kind;
    } else if (event.kind === 'buff') {
      anchor = stage.querySelector(`[data-uid="${event.uid}"]`);
      text = `+${event.amount}/+${event.amount}`;
      className = 'buff';
    }
    if (!anchor) continue;
    const rect = anchor.getBoundingClientRect();
    const layerRect = layer.getBoundingClientRect();
    const floater = document.createElement('span');
    floater.className = `floater ${className}`;
    floater.textContent = text;
    floater.style.left = `${rect.left - layerRect.left + rect.width * 0.72}px`;
    floater.style.top = `${rect.top - layerRect.top + 6}px`;
    layer.appendChild(floater);
    setTimeout(() => floater.remove(), 1300);
  }
}
