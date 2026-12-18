// shots.js — deterministic scenes for screenshots (?shot=duel&seed=1).
// Each scene is a real battle state rendered by the normal renderer;
// nothing is composited or faked, the position is simply set up mid-duel
// so one frame shows hand, board, life, energy, intent, and a decision.

import { cardDef } from './cards.js';
import { makeInstance } from './deck.js';
import { newDuel } from './battle.js';

function standing(cardId, attack, health, { ready = true, frozen = false } = {}) {
  const def = cardDef(cardId);
  return {
    uid: makeInstance(cardId).uid,
    cardId,
    attack,
    health,
    maxHealth: def.health,
    keywords: [...def.keywords],
    ready,
    frozen,
    justArrived: false,
  };
}

function handOf(cardIds) {
  return cardIds.map((id) => makeInstance(id));
}

// Turn 6, both lines committed, Ember Bolt selected with its targets lit:
// the exact moment the game is about — spend the bolt on the Guard, the
// Brute, or Vex's face, knowing Starfall is coming next turn.
function duelScene(seed) {
  const state = newDuel({ difficulty: 'adept', seed });
  state.turn = 6;
  state.phase = 'player';
  state.player.heroHp = 14;
  state.player.energy = 4;
  state.player.energyMax = 6;
  state.player.turnsTaken = 6;
  state.rival.heroHp = 11;
  state.rival.energy = 0;
  state.rival.energyMax = 6;
  state.rival.turnsTaken = 6;
  state.player.board = [
    standing('bramble-guardian', 2, 4),
    standing('mist-archer', 3, 3),
    standing('nightbloom-witch', 4, 4),
  ];
  state.rival.board = [
    standing('cinder-sprite', 2, 1),
    standing('magma-brute', 5, 2),
    standing('spark-golem', 4, 6),
  ];
  state.player.hand = handOf(['ember-bolt', 'comet-knight', 'thorn-blessing', 'star-seer', 'ash-phoenix']);
  state.rival.hand = handOf(['starfall', 'ember-hound', 'tide-insight', 'comet-knight']);
  state.player.deck = state.player.deck.slice(0, 11);
  state.rival.deck = state.rival.deck.slice(0, 10);
  state.player.discardCount = 8;
  state.rival.discardCount = 10;
  state.intent = {
    icon: 'star', title: 'Starfall is brewing',
    text: 'Vex is gathering starlight over your line.',
    hint: 'Counter: hold creatures back, or buff them past 2 health.',
  };
  state.log = [
    'Vex summons Spark Golem (4/6).',
    'Mist Archer attacks Magma Brute.',
    'Pierce: 1 damage carries through to Vex.',
    'Nightbloom Witch strikes Vex for 4.',
    'Drain: You recovers 4 life.',
    'Your turn — energy refilled to 6.',
  ];
  state.stats = { cardsPlayed: 7, damageDealt: 9, creaturesSlain: 3, spellsCast: 1 };
  const brute = state.rival.board[1];
  return {
    screen: 'duel',
    state,
    ui: {
      selectedHand: 0,
      selectedAttacker: null,
      summoning: false,
      message: 'Ember Bolt selected — choose a target. Guard does not block spells.',
      targetHints: new Set([
        'hero:rival',
        ...state.rival.board.map((c) => `creature:${c.uid}`),
      ]),
      shotFloater: { kind: 'damage', target: { type: 'creature', uid: brute.uid }, amount: 3 },
    },
  };
}

function endScene(seed, winner) {
  const state = newDuel({ difficulty: 'adept', seed });
  state.turn = winner === 'player' ? 9 : 8;
  state.phase = 'over';
  state.winner = winner;
  state.player.heroHp = winner === 'player' ? 7 : 0;
  state.rival.heroHp = winner === 'player' ? 0 : 5;
  state.stats = winner === 'player'
    ? { cardsPlayed: 14, damageDealt: 23, creaturesSlain: 8, spellsCast: 4 }
    : { cardsPlayed: 11, damageDealt: 15, creaturesSlain: 5, spellsCast: 3 };
  return { screen: 'end', state, ui: {} };
}

export function shotScene(name, seed = 1) {
  switch (name) {
    case 'duel': return duelScene(seed);
    case 'victory': return endScene(seed, 'player');
    case 'defeat': return endScene(seed, 'rival');
    case 'title':
    default: return { screen: 'title', state: null, ui: {} };
  }
}
