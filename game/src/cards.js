// cards.js — the four factions and every card definition in Cindertide Duels.
// A card is data only: cost, faction, stats or spell effect, keywords.
// Battle rules live in battle.js; this file never mutates game state.

export const FACTIONS = {
  ember: { name: 'Ember', shape: 'flame', color: '#ff7a2f', deep: '#8a2c07', glow: '#ffb347' },
  tide: { name: 'Tide', shape: 'droplet', color: '#2fb7ff', deep: '#0a4a7a', glow: '#9be7ff' },
  thorn: { name: 'Thorn', shape: 'leaf', color: '#4ade6a', deep: '#14532d', glow: '#b7f7c4' },
  star: { name: 'Star', shape: 'star', color: '#b78bff', deep: '#3b1d7a', glow: '#e3d0ff' },
};

export const KEYWORDS = {
  guard: { label: 'Guard', hint: 'Enemies must attack this first' },
  swift: { label: 'Swift', hint: 'Can attack the turn it arrives' },
  drain: { label: 'Drain', hint: 'Damage dealt heals your hero' },
  pierce: { label: 'Pierce', hint: 'Excess damage hits the enemy hero' },
  rally: { label: 'Rally', hint: 'Arrival gives other allies +1/+1' },
};

// Creature shorthand: id, name, faction, cost, attack, health, keywords, text.
function creature(id, name, faction, cost, attack, health, keywords, text, extra = {}) {
  return { id, name, faction, cost, kind: 'creature', attack, health, keywords, text, ...extra };
}

// Spell shorthand: effect names a handler in battle.js castSpell().
function spell(id, name, faction, cost, effect, text, target) {
  return { id, name, faction, cost, kind: 'spell', effect, text, target };
}

export const CARD_POOL = [
  creature('cinder-sprite', 'Cinder Sprite', 'ember', 1, 2, 1, ['swift'], 'Swift. A spark with somewhere to be.'),
  creature('tidepool-scout', 'Tidepool Scout', 'tide', 1, 1, 3, [], 'Knows every rock by name.'),
  creature('thorn-acolyte', 'Thorn Acolyte', 'thorn', 2, 2, 3, ['rally'], 'Rally: your other creatures gain +1/+1.'),
  creature('ember-hound', 'Ember Hound', 'ember', 2, 3, 2, [], 'Fetches. Mostly fire.'),
  creature('mist-archer', 'Mist Archer', 'tide', 3, 3, 3, ['pierce'], 'Pierce: excess damage strikes the hero.'),
  creature('bramble-guardian', 'Bramble Guardian', 'thorn', 3, 2, 6, ['guard'], 'Guard. The hedge that says no.'),
  creature('star-seer', 'Star Seer', 'star', 3, 2, 4, [], 'Arrival: draw a card.', { arrival: 'draw' }),
  creature('magma-brute', 'Magma Brute', 'ember', 4, 5, 4, [], 'Subtlety was never on the menu.'),
  creature('spark-golem', 'Spark Golem', 'star', 4, 4, 6, ['guard'], 'Guard. Hums at 60 hertz.'),
  creature('nightbloom-witch', 'Nightbloom Witch', 'thorn', 4, 4, 4, ['drain'], 'Drain: her damage heals your hero.'),
  creature('comet-knight', 'Comet Knight', 'star', 5, 5, 5, ['swift'], 'Swift. Arrives already swinging.'),
  creature('riptide-serpent', 'Riptide Serpent', 'tide', 5, 6, 4, ['swift'], 'Swift. The undertow has teeth.'),
  creature('ash-phoenix', 'Ash Phoenix', 'ember', 6, 6, 5, [], 'Falling: deal 2 damage to the enemy hero.', { falling: 'hero-burn' }),
  creature('reef-leviathan', 'Reef Leviathan', 'tide', 6, 6, 7, ['guard'], 'Guard. A reef that decided to move.'),
  creature('grove-titan', 'Grove Titan', 'thorn', 7, 7, 9, ['guard', 'rally'], 'Guard. Rally: your other creatures gain +1/+1.'),
  creature('void-herald', 'Void Herald', 'star', 7, 8, 6, ['drain', 'pierce'], 'Drain and Pierce. The sky sends regards.'),
  spell('rime-shackle', 'Rime Shackle', 'tide', 1, 'freeze', 'Freeze an enemy creature: it cannot attack next turn.', 'enemy-creature'),
  spell('ember-bolt', 'Ember Bolt', 'ember', 2, 'bolt', 'Deal 3 damage to any target.', 'any'),
  spell('thorn-blessing', 'Thorn Blessing', 'thorn', 2, 'blessing', 'Give a friendly creature +2/+2.', 'friendly-creature'),
  spell('tide-insight', 'Tide Insight', 'tide', 3, 'insight', 'Draw 2 cards.', 'none'),
  spell('starfall', 'Starfall', 'star', 5, 'starfall', 'Deal 2 damage to all enemy creatures.', 'none'),
];

export const CARDS_BY_ID = Object.fromEntries(CARD_POOL.map((card) => [card.id, card]));

// Each duelist brings 24 cards. The player's deck leans on combos across all
// four factions; the rival's deck is heavier on Guard walls and big finishers.
export const PLAYER_DECK_RECIPE = [
  'cinder-sprite', 'cinder-sprite', 'tidepool-scout', 'tidepool-scout',
  'thorn-acolyte', 'thorn-acolyte', 'ember-hound', 'ember-hound',
  'mist-archer', 'mist-archer', 'bramble-guardian', 'bramble-guardian',
  'star-seer', 'magma-brute', 'magma-brute', 'nightbloom-witch',
  'comet-knight', 'riptide-serpent', 'ash-phoenix',
  'rime-shackle', 'ember-bolt', 'ember-bolt', 'thorn-blessing', 'tide-insight',
];

export const RIVAL_DECK_RECIPE = [
  'tidepool-scout', 'tidepool-scout', 'cinder-sprite', 'ember-hound', 'ember-hound',
  'thorn-acolyte', 'bramble-guardian', 'bramble-guardian', 'mist-archer',
  'star-seer', 'magma-brute', 'spark-golem', 'spark-golem', 'nightbloom-witch',
  'comet-knight', 'reef-leviathan', 'grove-titan', 'void-herald',
  'rime-shackle', 'ember-bolt', 'ember-bolt', 'thorn-blessing', 'starfall', 'tide-insight',
];

export function cardDef(cardId) {
  const def = CARDS_BY_ID[cardId];
  if (!def) throw new Error(`unknown card id: ${cardId}`);
  return def;
}
