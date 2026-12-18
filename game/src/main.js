// main.js — the controller. Owns screen state, selection, the rival's
// animated turn, and sound/floater feedback for battle events. Rules are
// in battle.js, the rival's brain in ai.js, pixels in render.js.

import { cardDef } from './cards.js';
import {
  newDuel, endTurn, playCreature, castSpell, attack, drainEvents,
  legalAttackTargets, legalSpellTargets, findCreature,
} from './battle.js';
import { computeIntent, chooseAction } from './ai.js';
import { renderTitle, renderDuel, renderEnd, spawnFloaters, resetSeen } from './render.js';
import { bindInput } from './input.js';
import { sounds, setMuted, isMuted } from './audio.js';
import { shotScene } from './shots.js';

const stage = document.getElementById('stage');
const sleep = (ms) => new Promise((resolve) => { setTimeout(resolve, ms); });

let screen = 'title';
let state = null;
const ui = {
  difficulty: 'adept',
  selectedHand: null,
  selectedAttacker: null,
  summoning: false,
  targetHints: new Set(),
  aimKey: null,
  message: '',
  paused: false,
  busy: false,
  muted: false,
  banner: '',
  shotMode: false,
};

function render() {
  if (screen === 'title') renderTitle(stage, ui);
  else if (screen === 'end') renderEnd(stage, state, ui);
  else renderDuel(stage, state, ui);
  if (ui.aimKey) {
    stage.querySelector(`[data-target="${ui.aimKey}"]`)?.classList.add('aimed');
  }
}

function clearSelection() {
  ui.selectedHand = null;
  ui.selectedAttacker = null;
  ui.summoning = false;
  ui.targetHints = new Set();
  ui.aimKey = null;
}

// Play the sounds and floating numbers a batch of battle events earned.
function presentEvents(events) {
  for (const event of events) {
    if (event.kind === 'summon') sounds.summon();
    else if (event.kind === 'spell') sounds.spell();
    else if (event.kind === 'attack') sounds.attack();
    else if (event.kind === 'death') sounds.death();
    else if (event.kind === 'heal') sounds.heal();
    else if (event.kind === 'freeze') sounds.freeze();
    else if (event.kind === 'draw' && event.who === 'player') sounds.deal();
    else if (event.kind === 'damage' && event.target.type === 'hero') sounds.hurt();
  }
  spawnFloaters(stage, events);
}

async function finishDuelIfOver() {
  if (!state.winner) return false;
  clearSelection();
  ui.busy = true;
  render();
  await sleep(1100);
  screen = 'end';
  ui.busy = false;
  render();
  if (state.winner === 'player') sounds.victory();
  else sounds.defeat();
  return true;
}

function startDuel() {
  resetSeen();
  state = newDuel({ difficulty: ui.difficulty });
  state.intent = computeIntent(state);
  screen = 'duel';
  ui.paused = false;
  ui.busy = false;
  clearSelection();
  ui.message = 'Your move — read the intent, then spend your energy.';
  render();
  sounds.turn();
}

// --- player intentions -------------------------------------------------------

function selectHandCard(index) {
  if (screen !== 'duel' || ui.busy || ui.paused || state.phase !== 'player' || state.winner) return;
  const instance = state.player.hand[index];
  if (!instance) return;
  const def = cardDef(instance.cardId);
  if (ui.selectedHand === index) {
    // Second click confirms: summon onto the table, or cast untargeted.
    if (def.kind === 'creature') confirmSummon();
    else if (def.target === 'none') confirmCast(null);
    else clearSelection(), render();
    return;
  }
  if (def.cost > state.player.energy) {
    ui.message = `${def.name} costs ${def.cost} — you have ${state.player.energy} energy.`;
    render();
    return;
  }
  if (def.kind === 'creature' && state.player.board.length >= 5) {
    ui.message = 'Your board is full (5 creatures).';
    render();
    return;
  }
  clearSelection();
  ui.selectedHand = index;
  sounds.select();
  if (def.kind === 'creature') {
    ui.summoning = true;
    ui.message = `${def.name} ready — click your table (or press Enter) to summon.`;
  } else if (def.target === 'none') {
    ui.message = `${def.name} — click it again (or press Enter) to cast.`;
  } else {
    const targets = legalSpellTargets(state, 'player', def);
    if (!targets.length) {
      ui.message = `${def.name} has no legal target right now.`;
      clearSelection();
      render();
      return;
    }
    ui.targetHints = new Set(targets.map(targetKey));
    ui.aimKey = targetKey(targets[0]);
    ui.message = `${def.name} — choose a target.`;
  }
  render();
}

function targetKey(target) {
  return target.type === 'hero' ? `hero:${target.who}` : `creature:${target.uid}`;
}

function parseTarget(key) {
  const [type, rest] = key.split(/:(.*)/).filter(Boolean);
  return type === 'hero' ? { type: 'hero', who: rest } : { type: 'creature', uid: rest };
}

async function confirmSummon() {
  const index = ui.selectedHand;
  clearSelection();
  playCreature(state, 'player', index);
  ui.message = '';
  render();
  presentEvents(drainEvents(state));
  await finishDuelIfOver();
}

async function confirmCast(target) {
  const index = ui.selectedHand;
  clearSelection();
  castSpell(state, 'player', index, target);
  ui.message = '';
  render();
  presentEvents(drainEvents(state));
  await finishDuelIfOver();
}

async function confirmAttack(target) {
  const attackerUid = ui.selectedAttacker;
  clearSelection();
  ui.busy = true;
  render();
  const element = stage.querySelector(`[data-uid="${attackerUid}"]`);
  element?.classList.add('lunging-up');
  sounds.attack();
  await sleep(320);
  attack(state, 'player', attackerUid, target);
  ui.busy = false;
  ui.message = '';
  render();
  presentEvents(drainEvents(state));
  await finishDuelIfOver();
}

function clickTarget(key) {
  if (screen !== 'duel' || ui.busy || ui.paused || state.phase !== 'player' || state.winner) return;
  if (ui.selectedHand !== null && ui.targetHints.has(key)) {
    confirmCast(parseTarget(key));
    return;
  }
  if (ui.selectedAttacker && ui.targetHints.has(key)) {
    confirmAttack(parseTarget(key));
    return;
  }
  // Otherwise, clicking your own ready creature selects it as attacker.
  const target = parseTarget(key);
  if (target.type === 'creature') {
    const found = findCreature(state, target.uid);
    if (found?.owner === 'player' && found.creature.ready && found.creature.attack > 0) {
      clearSelection();
      ui.selectedAttacker = target.uid;
      const targets = legalAttackTargets(state, 'player');
      ui.targetHints = new Set(targets.map(targetKey));
      ui.aimKey = targetKey(targets[0]);
      const name = cardDef(found.creature.cardId).name;
      ui.message = `${name} — choose who to attack.`;
      sounds.select();
      render();
    } else if (found?.owner === 'player') {
      ui.message = `${cardDef(found.creature.cardId).name} cannot attack yet — Swift creatures strike at once, others rest a turn.`;
      render();
    }
  }
}

function clickBoard(who) {
  if (screen !== 'duel' || ui.busy || ui.paused) return;
  if (who === 'player' && ui.summoning && ui.selectedHand !== null) confirmSummon();
}

function aim(step) {
  if (!ui.targetHints.size) return;
  const keys = [...ui.targetHints];
  const at = Math.max(0, keys.indexOf(ui.aimKey));
  ui.aimKey = keys[(at + step + keys.length) % keys.length];
  sounds.select();
  render();
}

function confirm() {
  if (screen === 'title') { startDuel(); return; }
  if (screen !== 'duel' || ui.busy || ui.paused) return;
  if (ui.selectedHand !== null) {
    const def = cardDef(state.player.hand[ui.selectedHand].cardId);
    if (def.kind === 'creature') confirmSummon();
    else if (def.target === 'none') confirmCast(null);
    else if (ui.aimKey) confirmCast(parseTarget(ui.aimKey));
  } else if (ui.selectedAttacker && ui.aimKey) {
    confirmAttack(parseTarget(ui.aimKey));
  }
}

// --- the rival's animated turn ------------------------------------------------

async function runRivalTurn() {
  ui.busy = true;
  ui.banner = "Vex's turn";
  render();
  await sleep(750);
  ui.banner = '';
  render();
  for (let guard = 0; guard < 24 && !state.winner; guard += 1) {
    const action = chooseAction(state, 'rival', state.difficulty);
    if (!action) break;
    if (action.type === 'attack') {
      const element = stage.querySelector(`[data-uid="${action.uid}"]`);
      element?.classList.add('selected', 'lunging-down');
      sounds.attack();
      await sleep(420);
      attack(state, 'rival', action.uid, action.target);
    } else if (action.type === 'play') {
      playCreature(state, 'rival', action.handIndex);
    } else if (action.type === 'spell') {
      castSpell(state, 'rival', action.handIndex, action.target);
    }
    render();
    presentEvents(drainEvents(state));
    if (await finishDuelIfOver()) return;
    await sleep(720);
  }
  if (state.winner) return;
  endTurn(state, 'rival');
  state.intent = computeIntent(state);
  ui.busy = false;
  clearSelection();
  ui.message = 'Your turn — new intent on the left. Counter it.';
  ui.banner = 'Your turn';
  render();
  presentEvents(drainEvents(state));
  sounds.turn();
  await sleep(650);
  ui.banner = '';
  render();
  await finishDuelIfOver();
}

async function playerEndsTurn() {
  if (screen !== 'duel' || ui.busy || ui.paused || state.phase !== 'player' || state.winner) return;
  clearSelection();
  endTurn(state, 'player');
  ui.message = '';
  render();
  presentEvents(drainEvents(state));
  if (await finishDuelIfOver()) return;
  await runRivalTurn();
}

// --- actions from buttons and keys ---------------------------------------------

function onAction(action, dataset) {
  if (action === 'difficulty') {
    ui.difficulty = dataset.difficulty;
    sounds.select();
    render();
  } else if (action === 'start') startDuel();
  else if (action === 'end-turn') playerEndsTurn();
  else if (action === 'pause' && screen === 'duel') {
    ui.paused = !ui.paused;
    render();
  } else if (action === 'mute') {
    ui.muted = !isMuted();
    setMuted(ui.muted);
    render();
  } else if (action === 'restart' && screen !== 'title') startDuel();
  else if (action === 'to-title') {
    screen = 'title';
    ui.paused = false;
    render();
  }
}

bindInput(stage, {
  onAction,
  onHandCard: selectHandCard,
  onTarget: clickTarget,
  onBoard: clickBoard,
  onAim: aim,
  onConfirm: confirm,
  onCancel: () => { clearSelection(); ui.message = ''; render(); },
});

// Screenshot scenes (?shot=duel|title|victory|defeat&seed=1) render one
// deterministic frame through the same code path as ordinary play.
const params = new URLSearchParams(window.location.search);
if (params.has('shot')) {
  ui.shotMode = true;
  const scene = shotScene(params.get('shot'), Number(params.get('seed') || 1));
  screen = scene.screen;
  state = scene.state;
  Object.assign(ui, scene.ui);
  if (!ui.targetHints) ui.targetHints = new Set();
  render();
  if (scene.ui.shotFloater) spawnFloaters(stage, [scene.ui.shotFloater]);
} else {
  render();
}

// A small handle for automated smoke tests; not used by the game itself.
window.__cindertide = { getState: () => state, getScreen: () => screen, startDuel };
