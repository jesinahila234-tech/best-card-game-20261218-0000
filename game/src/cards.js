// cards.js — the Sporecrown card pool: four suits told apart by colour AND shape,
// a suit-advantage cycle, and nineteen original mushroom-kingdom cards.

// Each suit has a colour, a shape glyph and the suit it beats for +2 damage.
// Ember burns Thorn, Thorn strangles Void, Void swallows Frost, Frost quenches Ember.
export const SUITS = {
  ember: { name: 'Ember', glyph: '●', color: '#ff7a3c', dark: '#8a2c07', beats: 'thorn' },
  thorn: { name: 'Thorn', glyph: '▲', color: '#7ed957', dark: '#1e5c14', beats: 'void' },
  void:  { name: 'Void',  glyph: '★', color: '#c77dff', dark: '#4a1470', beats: 'frost' },
  frost: { name: 'Frost', glyph: '◆', color: '#4cc9f0', dark: '#0b4a66', beats: 'ember' },
};
export const SUIT_ORDER = ['ember', 'thorn', 'void', 'frost'];

// Keyword glossary shown on the help panel and as badges on cards.
export const KEYWORDS = {
  swift:  'Swift — can attack the turn it is played',
  guard:  'Guard — enemies must attack this first',
  spiky:  'Spiky — reflects 1 damage when hit',
  drain:  'Drain — heals its hero for damage dealt',
  bloom:  'Bloom — heals its hero when played',
  freeze: 'Frozen — cannot attack next turn',
};

// type: 'unit' fights on the board; 'spell' resolves at once.
// target: 'any' | 'enemyUnit' | 'allyUnit' | 'none' for spells.
// art: which drawn mushroom silhouette render.js paints (0..5).
export const CARD_POOL = [
  { id: 'cinder-imp',      name: 'Cinder Imp',      suit: 'ember', cost: 1, type: 'unit',  atk: 2, hp: 1, kw: ['swift'],        art: 0, text: 'Swift' },
  { id: 'embercap-brute',  name: 'Embercap Brute',  suit: 'ember', cost: 3, type: 'unit',  atk: 4, hp: 3, kw: [],               art: 1, text: 'A cap full of coals.' },
  { id: 'ashwing',         name: 'Ashwing',         suit: 'ember', cost: 4, type: 'unit',  atk: 4, hp: 3, kw: ['swift'],        art: 2, text: 'Swift' },
  { id: 'magma-elder',     name: 'Magma Elder',     suit: 'ember', cost: 6, type: 'unit',  atk: 7, hp: 6, kw: ['spiky'],        art: 3, text: 'Spiky' },
  { id: 'spark-volley',    name: 'Spark Volley',    suit: 'ember', cost: 2, type: 'spell', target: 'any',       art: 4, text: 'Deal 3 damage to any target.' },
  { id: 'rime-sprite',     name: 'Rime Sprite',     suit: 'frost', cost: 1, type: 'unit',  atk: 1, hp: 3, kw: ['guard'],        art: 5, text: 'Guard' },
  { id: 'glacier-tortoise',name: 'Glacier Tortoise',suit: 'frost', cost: 4, type: 'unit',  atk: 2, hp: 7, kw: ['guard'],        art: 1, text: 'Guard' },
  { id: 'shard-golem',     name: 'Shard Golem',     suit: 'frost', cost: 5, type: 'unit',  atk: 6, hp: 5, kw: ['guard'],        art: 3, text: 'Guard' },
  { id: 'winter-matriarch',name: 'Winter Matriarch',suit: 'frost', cost: 6, type: 'unit',  atk: 5, hp: 8, kw: ['bloom'], bloom: 4, art: 0, text: 'Bloom: heal your hero 4.' },
  { id: 'deep-freeze',     name: 'Deep Freeze',     suit: 'frost', cost: 2, type: 'spell', target: 'enemyUnit', art: 4, text: 'Freeze an enemy unit. Draw a card.' },
  { id: 'pollen-pixie',    name: 'Pollen Pixie',    suit: 'thorn', cost: 1, type: 'unit',  atk: 1, hp: 1, kw: ['bloom'], bloom: 2, art: 5, text: 'Bloom: heal your hero 2.' },
  { id: 'thornpup',        name: 'Thornpup',        suit: 'thorn', cost: 2, type: 'unit',  atk: 3, hp: 2, kw: [],               art: 2, text: 'Bites first, wags later.' },
  { id: 'bramble-knight',  name: 'Bramble Knight',  suit: 'thorn', cost: 3, type: 'unit',  atk: 3, hp: 4, kw: ['guard', 'spiky'], art: 1, text: 'Guard. Spiky.' },
  { id: 'ancient-mycelium',name: 'Ancient Mycelium',suit: 'thorn', cost: 5, type: 'unit',  atk: 4, hp: 6, kw: [], draw: 2,      art: 3, text: 'When played, draw 2 cards.' },
  { id: 'spore-bloom',     name: 'Spore Bloom',     suit: 'thorn', cost: 1, type: 'spell', target: 'allyUnit',  art: 4, text: 'Give a friendly unit +2/+2.' },
  { id: 'gloom-bat',       name: 'Gloom Bat',       suit: 'void',  cost: 2, type: 'unit',  atk: 2, hp: 2, kw: ['swift', 'drain'], art: 2, text: 'Swift. Drain.' },
  { id: 'starved-oracle',  name: 'Starved Oracle',  suit: 'void',  cost: 3, type: 'unit',  atk: 2, hp: 3, kw: [], draw: 1,      art: 5, text: 'When played, draw a card.' },
  { id: 'eclipse-sovereign',name: 'Eclipse Sovereign',suit: 'void',cost: 7, type: 'unit',  atk: 8, hp: 7, kw: ['drain'],        art: 0, text: 'Drain' },
  { id: 'void-rift',       name: 'Void Rift',       suit: 'void',  cost: 4, type: 'spell', target: 'none',      art: 4, text: 'Deal 3 damage to ALL enemy units.' },
];

export const cardById = (id) => CARD_POOL.find((c) => c.id === id);

// A 24-card deck recipe shared by both duelists: cheap cards in pairs, legends single.
export const DECK_RECIPE = [
  ['cinder-imp', 2], ['embercap-brute', 2], ['ashwing', 1], ['magma-elder', 1], ['spark-volley', 2],
  ['rime-sprite', 2], ['glacier-tortoise', 1], ['shard-golem', 1], ['winter-matriarch', 1], ['deep-freeze', 1],
  ['pollen-pixie', 1], ['thornpup', 2], ['bramble-knight', 1], ['ancient-mycelium', 1], ['spore-bloom', 1],
  ['gloom-bat', 2], ['starved-oracle', 1], ['eclipse-sovereign', 1], ['void-rift', 1],
]; // 25 entries counting copies: trimmed to 24 in buildDeck by dropping one cinder-imp copy slot

export function buildDeck(rng) {
  const deck = [];
  for (const [id, copies] of DECK_RECIPE) {
    for (let i = 0; i < copies; i++) deck.push(id);
  }
  deck.splice(deck.indexOf('cinder-imp'), 1); // exactly 24 cards
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}

// +2 damage when the attacker's suit beats the defender's suit, else 0.
export function suitBonus(attackerSuit, defenderSuit) {
  return SUITS[attackerSuit].beats === defenderSuit ? 2 : 0;
}
