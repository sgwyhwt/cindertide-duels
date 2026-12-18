// deck.js — seeded randomness, shuffling, and drawing.
// A seeded RNG keeps screenshot scenes and smoke tests reproducible while
// ordinary games seed from the clock.

export function makeRng(seed) {
  let state = (seed >>> 0) || 1;
  return function nextRandom() {
    // mulberry32: small, fast, good enough for shuffling a 24-card deck.
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function shuffleInPlace(cards, rng) {
  for (let i = cards.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [cards[i], cards[j]] = [cards[j], cards[i]];
  }
  return cards;
}

let instanceCounter = 0;

// A card instance is one physical card in a hand or on the board. Instances
// carry their own identity so the renderer can animate arrivals once.
export function makeInstance(cardId) {
  instanceCounter += 1;
  return { uid: `card-${instanceCounter}`, cardId };
}

export function buildDeck(recipe, rng) {
  return shuffleInPlace(recipe.map(makeInstance), rng);
}

export const HAND_LIMIT = 7;
export const BOARD_LIMIT = 5;

// Draw up to `count` cards. Returns what happened so battle.js can log
// fatigue damage and burned cards instead of silently dropping them.
export function drawCards(duelist, count) {
  const result = { drawn: [], burned: [], fatigue: 0 };
  for (let i = 0; i < count; i += 1) {
    const top = duelist.deck.pop();
    if (!top) {
      duelist.fatigue += 1;
      result.fatigue += duelist.fatigue;
      continue;
    }
    if (duelist.hand.length >= HAND_LIMIT) result.burned.push(top);
    else {
      duelist.hand.push(top);
      result.drawn.push(top);
    }
  }
  return result;
}
