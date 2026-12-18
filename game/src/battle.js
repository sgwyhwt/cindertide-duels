// battle.js — the rules engine: turns, energy, summoning, spells, combat,
// keywords, fatigue, and win/loss detection. Pure state in, events out;
// rendering and input live elsewhere, so this file also runs under Node
// for the AI-vs-AI smoke test.

import { cardDef, PLAYER_DECK_RECIPE, RIVAL_DECK_RECIPE } from './cards.js';
import { makeRng, buildDeck, drawCards, BOARD_LIMIT } from './deck.js';

export const DIFFICULTIES = {
  apprentice: { label: 'Apprentice', rivalHp: 16, blurb: 'A gentler rival, 16 life' },
  adept: { label: 'Adept', rivalHp: 20, blurb: 'An even duel, 20 life each' },
  archmage: { label: 'Archmage', rivalHp: 24, blurb: 'A ruthless rival, 24 life' },
};

function makeDuelist(name, recipe, rng, heroHp) {
  return {
    name,
    heroHp,
    heroMax: heroHp,
    energy: 0,
    energyMax: 0,
    turnsTaken: 0,
    deck: buildDeck(recipe, rng),
    hand: [],
    board: [],
    discardCount: 0,
    fatigue: 0,
  };
}

export function newDuel({ difficulty = 'adept', seed = Date.now() } = {}) {
  const rng = makeRng(seed);
  const state = {
    difficulty,
    rng,
    turn: 1,
    phase: 'player',
    winner: null,
    player: makeDuelist('You', PLAYER_DECK_RECIPE, rng, 20),
    rival: makeDuelist('Vex, the Cindertide Rival', RIVAL_DECK_RECIPE, rng, DIFFICULTIES[difficulty].rivalHp),
    log: [],
    events: [],
    intent: null,
    stats: { cardsPlayed: 0, damageDealt: 0, creaturesSlain: 0, spellsCast: 0 },
  };
  drawCards(state.player, 3);
  drawCards(state.rival, 4);
  logLine(state, 'The duel begins. Four factions, one table.');
  startTurn(state, 'player');
  return state;
}

export function other(who) {
  return who === 'player' ? 'rival' : 'player';
}

export function logLine(state, text) {
  state.log.push(text);
  if (state.log.length > 40) state.log.splice(0, state.log.length - 40);
}

function emit(state, event) {
  state.events.push(event);
}

export function drainEvents(state) {
  const events = state.events;
  state.events = [];
  return events;
}

// --- turn structure -------------------------------------------------------

export function startTurn(state, who) {
  const me = state[who];
  me.turnsTaken += 1;
  me.energyMax = Math.min(10, me.turnsTaken);
  me.energy = me.energyMax;
  for (const creature of me.board) {
    if (creature.frozen) {
      creature.frozen = false;
      creature.ready = false;
      logLine(state, `${cardDef(creature.cardId).name} thaws out, too stiff to attack.`);
    } else {
      creature.ready = true;
    }
    creature.justArrived = false;
  }
  state.phase = who;
  if (who === 'player') state.turn = me.turnsTaken;
  drawFor(state, who, 1);
  checkWinner(state);
}

export function endTurn(state, who) {
  if (state.winner) return;
  logLine(state, who === 'player' ? 'You end your turn.' : 'Vex ends the turn.');
  startTurn(state, other(who));
}

export function drawFor(state, who, count) {
  const me = state[who];
  const result = drawCards(me, count);
  if (result.drawn.length) emit(state, { kind: 'draw', who, count: result.drawn.length });
  for (const burned of result.burned) {
    me.discardCount += 1;
    logLine(state, `${me.name} burned ${cardDef(burned.cardId).name} — hand full.`);
  }
  if (result.fatigue > 0) {
    logLine(state, `${me.name} draws from an empty deck and takes ${result.fatigue} fatigue.`);
    damageHero(state, who, result.fatigue, other(who));
  }
  return result;
}

// --- lookups the UI and AI share ------------------------------------------

export function findCreature(state, uid) {
  for (const who of ['player', 'rival']) {
    const index = state[who].board.findIndex((c) => c.uid === uid);
    if (index >= 0) return { owner: who, creature: state[who].board[index], index };
  }
  return null;
}

export function guardCreatures(state, who) {
  return state[who].board.filter((c) => c.keywords.includes('guard'));
}

export function readyAttackers(state, who) {
  return state[who].board.filter((c) => c.ready && c.attack > 0);
}

export function canAfford(state, who, handIndex) {
  const card = state[who].hand[handIndex];
  return Boolean(card) && cardDef(card.cardId).cost <= state[who].energy;
}

export function playableHandIndexes(state, who) {
  return state[who].hand
    .map((card, index) => ({ card, index }))
    .filter(({ card, index }) => canAfford(state, who, index)
      && (cardDef(card.cardId).kind === 'spell' || state[who].board.length < BOARD_LIMIT))
    .map(({ index }) => index);
}

// Legal targets for an attacker, honouring Guard: while a Guard stands,
// the hero and non-Guard creatures cannot be attacked.
export function legalAttackTargets(state, who) {
  const foe = other(who);
  const guards = guardCreatures(state, foe);
  if (guards.length) return guards.map((c) => ({ type: 'creature', uid: c.uid }));
  return [
    ...state[foe].board.map((c) => ({ type: 'creature', uid: c.uid })),
    { type: 'hero', who: foe },
  ];
}

export function legalSpellTargets(state, who, def) {
  const foe = other(who);
  switch (def.target) {
    case 'any':
      return [
        { type: 'hero', who: foe },
        { type: 'hero', who },
        ...state[foe].board.map((c) => ({ type: 'creature', uid: c.uid })),
        ...state[who].board.map((c) => ({ type: 'creature', uid: c.uid })),
      ];
    case 'enemy-creature':
      return state[foe].board.map((c) => ({ type: 'creature', uid: c.uid }));
    case 'friendly-creature':
      return state[who].board.map((c) => ({ type: 'creature', uid: c.uid }));
    default:
      return [];
  }
}

// --- damage, healing, death ------------------------------------------------

export function damageHero(state, who, amount, sourceWho) {
  if (amount <= 0) return;
  state[who].heroHp -= amount;
  emit(state, { kind: 'damage', target: { type: 'hero', who }, amount });
  if (who === 'rival' && sourceWho === 'player') state.stats.damageDealt += amount;
  checkWinner(state);
}

export function healHero(state, who, amount) {
  const me = state[who];
  const healed = Math.min(amount, me.heroMax - me.heroHp);
  if (healed <= 0) return;
  me.heroHp += healed;
  emit(state, { kind: 'heal', target: { type: 'hero', who }, amount: healed });
}

function damageCreature(state, creature, amount) {
  if (amount <= 0) return;
  creature.health -= amount;
  emit(state, { kind: 'damage', target: { type: 'creature', uid: creature.uid }, amount });
}

// Remove dead creatures, firing Falling effects. Loops because a Falling
// effect can kill another creature (the phoenix burns the enemy hero, and
// a hero at zero ends the duel before anything else resolves).
export function sweepDead(state) {
  let removed = true;
  while (removed && !state.winner) {
    removed = false;
    for (const who of ['player', 'rival']) {
      const board = state[who].board;
      const deadIndex = board.findIndex((c) => c.health <= 0);
      if (deadIndex < 0) continue;
      const [dead] = board.splice(deadIndex, 1);
      state[who].discardCount += 1;
      removed = true;
      emit(state, { kind: 'death', uid: dead.uid, who });
      logLine(state, `${cardDef(dead.cardId).name} falls.`);
      if (who === 'rival') state.stats.creaturesSlain += 1;
      if (cardDef(dead.cardId).falling === 'hero-burn') {
        logLine(state, 'The Ash Phoenix bursts — 2 damage to the enemy hero.');
        damageHero(state, other(who), 2, who);
      }
    }
  }
}

export function checkWinner(state) {
  if (state.winner) return state.winner;
  const playerDead = state.player.heroHp <= 0;
  const rivalDead = state.rival.heroHp <= 0;
  if (playerDead && rivalDead) state.winner = 'draw';
  else if (rivalDead) state.winner = 'player';
  else if (playerDead) state.winner = 'rival';
  if (state.winner) {
    state.phase = 'over';
    logLine(state, state.winner === 'player' ? 'Victory! The table is yours.' : 'The duel is lost.');
  }
  return state.winner;
}

// --- playing cards ----------------------------------------------------------

function payAndRemoveFromHand(state, who, handIndex) {
  const me = state[who];
  const [instance] = me.hand.splice(handIndex, 1);
  me.energy -= cardDef(instance.cardId).cost;
  if (who === 'player') state.stats.cardsPlayed += 1;
  return instance;
}

export function playCreature(state, who, handIndex) {
  const me = state[who];
  const def = cardDef(me.hand[handIndex].cardId);
  if (def.kind !== 'creature' || me.board.length >= BOARD_LIMIT) return false;
  const instance = payAndRemoveFromHand(state, who, handIndex);
  const creature = {
    uid: instance.uid,
    cardId: def.id,
    attack: def.attack,
    health: def.health,
    maxHealth: def.health,
    keywords: [...def.keywords],
    ready: def.keywords.includes('swift'),
    frozen: false,
    justArrived: true,
  };
  me.board.push(creature);
  emit(state, { kind: 'summon', uid: creature.uid, who });
  logLine(state, `${me.name} summons ${def.name} (${def.attack}/${def.health}).`);
  if (def.keywords.includes('rally')) {
    for (const ally of me.board) {
      if (ally === creature) continue;
      ally.attack += 1;
      ally.health += 1;
      ally.maxHealth += 1;
      emit(state, { kind: 'buff', uid: ally.uid, amount: 1 });
    }
    logLine(state, `${def.name} rallies the line: other allies gain +1/+1.`);
  }
  if (def.arrival === 'draw') {
    logLine(state, `${def.name} reads the stars and draws a card.`);
    drawFor(state, who, 1);
  }
  checkWinner(state);
  return true;
}

export function castSpell(state, who, handIndex, target) {
  const me = state[who];
  const foe = other(who);
  const def = cardDef(me.hand[handIndex].cardId);
  if (def.kind !== 'spell') return false;
  payAndRemoveFromHand(state, who, handIndex);
  me.discardCount += 1;
  if (who === 'player') state.stats.spellsCast += 1;
  emit(state, { kind: 'spell', who, cardId: def.id, target });
  logLine(state, `${me.name} casts ${def.name}.`);
  const targetCreature = target?.type === 'creature' ? findCreature(state, target.uid)?.creature : null;
  switch (def.effect) {
    case 'bolt':
      if (target.type === 'hero') damageHero(state, target.who, 3, who);
      else damageCreature(state, targetCreature, 3);
      break;
    case 'freeze':
      if (targetCreature) {
        targetCreature.frozen = true;
        emit(state, { kind: 'freeze', uid: targetCreature.uid });
        logLine(state, `${cardDef(targetCreature.cardId).name} is locked in rime.`);
      }
      break;
    case 'blessing':
      if (targetCreature) {
        targetCreature.attack += 2;
        targetCreature.health += 2;
        targetCreature.maxHealth += 2;
        emit(state, { kind: 'buff', uid: targetCreature.uid, amount: 2 });
      }
      break;
    case 'insight':
      drawFor(state, who, 2);
      break;
    case 'starfall':
      for (const creature of [...state[foe].board]) damageCreature(state, creature, 2);
      break;
    default:
      break;
  }
  sweepDead(state);
  checkWinner(state);
  return true;
}

// --- combat -----------------------------------------------------------------

export function attack(state, who, attackerUid, target) {
  const found = findCreature(state, attackerUid);
  if (!found || found.owner !== who) return false;
  const attacker = found.creature;
  if (!attacker.ready || attacker.attack <= 0) return false;
  const foe = other(who);
  const legal = legalAttackTargets(state, who);
  const isLegal = legal.some((t) => t.type === target.type
    && (t.type === 'hero' ? t.who === target.who : t.uid === target.uid));
  if (!isLegal) return false;

  attacker.ready = false;
  emit(state, { kind: 'attack', uid: attackerUid, target });
  const attackerName = cardDef(attacker.cardId).name;
  let damageDealt = 0;

  if (target.type === 'hero') {
    damageDealt = attacker.attack;
    logLine(state, `${attackerName} strikes ${state[foe].name} for ${attacker.attack}.`);
    damageHero(state, foe, attacker.attack, who);
  } else {
    const defender = findCreature(state, target.uid).creature;
    const defenderName = cardDef(defender.cardId).name;
    logLine(state, `${attackerName} attacks ${defenderName}.`);
    const excess = attacker.attack - defender.health;
    damageDealt = Math.min(attacker.attack, defender.health);
    damageCreature(state, defender, attacker.attack);
    damageCreature(state, attacker, defender.attack);
    if (attacker.keywords.includes('pierce') && excess > 0) {
      logLine(state, `Pierce: ${excess} damage carries through to ${state[foe].name}.`);
      damageDealt += excess;
      damageHero(state, foe, excess, who);
    }
  }
  if (attacker.keywords.includes('drain') && damageDealt > 0) {
    healHero(state, who, damageDealt);
    logLine(state, `Drain: ${state[who].name} recovers ${damageDealt} life.`);
  }
  sweepDead(state);
  checkWinner(state);
  return true;
}
