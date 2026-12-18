// ai.js — Vex, the rival. Two jobs: telegraph an honest intent at the
// start of the player's turn (so every hand is a decision about countering
// it), and choose one action at a time on the rival's turn so the UI can
// animate each play. The same chooser drives the Node smoke test.

import { cardDef } from './cards.js';
import {
  other, legalAttackTargets, guardCreatures, readyAttackers, playableHandIndexes,
} from './battle.js';

function handDefs(state, who) {
  return state[who].hand.map((card, index) => ({ def: cardDef(card.cardId), index }));
}

function boardAttack(state, who) {
  return state[who].board.reduce((sum, c) => sum + c.attack, 0);
}

// The intent is derived from the rival's real hand and board, and the
// rival's play below is biased to honour it — reading it pays off.
export function computeIntent(state) {
  const rival = state.rival;
  const player = state.player;
  const nextEnergy = Math.min(10, rival.energyMax + 1);
  const affordable = handDefs(state, 'rival').filter(({ def }) => def.cost <= nextEnergy);
  const has = (effect) => affordable.some(({ def }) => def.effect === effect);

  if (has('starfall') && player.board.length >= 2) {
    return {
      icon: 'star', title: 'Starfall is brewing',
      text: 'Vex is gathering starlight over your line.',
      hint: 'Counter: hold creatures back, or buff them past 2 health.',
    };
  }
  if (boardAttack(state, 'rival') >= 6 && guardCreatures(state, 'player').length === 0) {
    return {
      icon: 'flame', title: 'All-out assault',
      text: 'Vex means to send everything at your hero.',
      hint: 'Counter: raise a Guard, or freeze the biggest attacker.',
    };
  }
  if (has('bolt') && player.heroHp <= 9) {
    return {
      icon: 'flame', title: 'An Ember Bolt smoulders',
      text: 'Vex is saving a bolt — for your hero, or your best creature.',
      hint: 'Counter: heal with Drain, or bait the bolt with a threat.',
    };
  }
  if (affordable.some(({ def }) => def.kind === 'creature' && def.keywords.includes('guard'))) {
    return {
      icon: 'leaf', title: 'Raising a wall',
      text: 'Vex plans to hide behind a Guard next turn.',
      hint: 'Counter: keep Pierce or a bolt ready to punch through.',
    };
  }
  if (has('freeze') && readyAttackers(state, 'player').some((c) => c.attack >= 4)) {
    return {
      icon: 'droplet', title: 'Rime on the wind',
      text: 'Vex will freeze your strongest attacker.',
      hint: 'Counter: spread your attack across two creatures.',
    };
  }
  return {
    icon: 'star', title: 'Gathering reinforcements',
    text: 'Vex will summon and build the board.',
    hint: 'Counter: trade up now while the board is light.',
  };
}

// --- one-action chooser -----------------------------------------------------

function bestBoltTarget(state, who) {
  const foe = other(who);
  if (state[foe].heroHp <= 3) return { type: 'hero', who: foe };
  const killable = state[foe].board
    .filter((c) => c.health <= 3 && c.attack >= 3)
    .sort((a, b) => b.attack - a.attack)[0];
  if (killable) return { type: 'creature', uid: killable.uid };
  if (state[foe].heroHp <= 7) return { type: 'hero', who: foe };
  return null;
}

function chooseSpell(state, who, skill) {
  const foe = other(who);
  for (const { def, index } of handDefs(state, who)) {
    if (def.kind !== 'spell' || def.cost > state[who].energy) continue;
    if (def.effect === 'starfall') {
      const kills = state[foe].board.filter((c) => c.health <= 2).length;
      if (kills >= 2 || state[foe].board.length >= 3) return { type: 'spell', handIndex: index, target: null };
    }
    if (def.effect === 'bolt') {
      const target = bestBoltTarget(state, who);
      if (target) return { type: 'spell', handIndex: index, target };
    }
    if (def.effect === 'freeze') {
      const threat = state[foe].board
        .filter((c) => c.attack >= 4 && !c.frozen)
        .sort((a, b) => b.attack - a.attack)[0];
      if (threat) return { type: 'spell', handIndex: index, target: { type: 'creature', uid: threat.uid } };
    }
    if (def.effect === 'blessing') {
      const candidate = state[who].board
        .filter((c) => c.ready)
        .sort((a, b) => b.attack - a.attack)[0];
      if (candidate && skill !== 'apprentice') {
        return { type: 'spell', handIndex: index, target: { type: 'creature', uid: candidate.uid } };
      }
    }
    if (def.effect === 'insight' && state[who].hand.length <= 4) {
      return { type: 'spell', handIndex: index, target: null };
    }
  }
  return null;
}

function chooseSummon(state, who) {
  const playable = playableHandIndexes(state, who)
    .map((index) => ({ def: cardDef(state[who].hand[index].cardId), index }))
    .filter(({ def }) => def.kind === 'creature')
    .sort((a, b) => b.def.cost - a.def.cost);
  if (!playable.length) return null;
  // Under pressure, a Guard jumps the queue ahead of a bigger body.
  const foeAttack = boardAttack(state, other(who));
  const guard = playable.find(({ def }) => def.keywords.includes('guard'));
  if (guard && foeAttack >= 5 && guardCreatures(state, who).length === 0) {
    return { type: 'play', handIndex: guard.index };
  }
  return { type: 'play', handIndex: playable[0].index };
}

function chooseAttack(state, who, skill, rng) {
  const foe = other(who);
  const attackers = readyAttackers(state, who).sort((a, b) => b.attack - a.attack);
  if (!attackers.length) return null;
  const legal = legalAttackTargets(state, who);
  const heroLegal = legal.some((t) => t.type === 'hero');
  const totalReady = attackers.reduce((sum, c) => sum + c.attack, 0);

  // Lethal: everything goes face.
  if (heroLegal && totalReady >= state[foe].heroHp) {
    return { type: 'attack', uid: attackers[0].uid, target: { type: 'hero', who: foe } };
  }
  // Apprentice Vex sometimes just swings at whatever is closest.
  if (skill === 'apprentice' && rng() < 0.35) {
    const target = legal[Math.floor(rng() * legal.length)];
    return { type: 'attack', uid: attackers[0].uid, target };
  }
  // Favourable trade: kill a creature and live, preferring the biggest kill.
  for (const attacker of attackers) {
    const trades = legal
      .filter((t) => t.type === 'creature')
      .map((t) => state[foe].board.find((c) => c.uid === t.uid))
      .filter((defender) => defender.health <= attacker.attack && defender.attack < attacker.health)
      .sort((a, b) => b.attack - a.attack);
    if (trades.length) return { type: 'attack', uid: attacker.uid, target: { type: 'creature', uid: trades[0].uid } };
  }
  // Even trade to remove a real threat, archmage only.
  if (skill === 'archmage') {
    for (const attacker of attackers) {
      const threat = legal
        .filter((t) => t.type === 'creature')
        .map((t) => state[foe].board.find((c) => c.uid === t.uid))
        .find((defender) => defender.health <= attacker.attack && defender.attack >= 5);
      if (threat) return { type: 'attack', uid: attacker.uid, target: { type: 'creature', uid: threat.uid } };
    }
  }
  if (heroLegal) return { type: 'attack', uid: attackers[0].uid, target: { type: 'hero', who: foe } };
  // A Guard blocks the way: send the attacker that wastes least overkill.
  const guard = state[foe].board.find((c) => c.uid === legal[0].uid);
  const attacker = attackers
    .slice()
    .sort((a, b) => Math.abs(a.attack - guard.health) - Math.abs(b.attack - guard.health))[0];
  return { type: 'attack', uid: attacker.uid, target: { type: 'creature', uid: guard.uid } };
}

// Returns the next action for `who`, or null when the turn is spent.
// Spells first (they change the board), then summons, then attacks —
// except that a Swift summon should still get to swing, which the loop
// in the caller handles by asking again after each action.
export function chooseAction(state, who, skill = 'adept') {
  if (state.winner) return null;
  return chooseSpell(state, who, skill)
    || chooseSummon(state, who)
    || chooseAttack(state, who, skill, state.rng);
}
