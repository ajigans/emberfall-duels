// The card pool: four elements, told apart by colour AND shape, creatures with
// keywords (Rush, Guard, Shield, Drain) and spells that combo with them.
export const ELEMENTS = {
  ember: { name: 'Ember', shape: 'flame', main: '#ff7a2f', dark: '#8a2c0e', light: '#ffd9a8' },
  wave:  { name: 'Wave',  shape: 'drop',  main: '#2fa8ff', dark: '#0e4a8a', light: '#c4e9ff' },
  thorn: { name: 'Thorn', shape: 'leaf',  main: '#4fce62', dark: '#145c26', light: '#d2ffd9' },
  stone: { name: 'Stone', shape: 'gem',   main: '#b98cff', dark: '#4a2a8a', light: '#e9dcff' },
};

// kind: 'creature' (atk/hp on the table) or 'spell' (resolves at once).
// ability text is what the card shows; rules.js reads the flags.
export const CARD_POOL = [
  { id: 'ember-imp',    name: 'Ember Imp',    element: 'ember', kind: 'creature', cost: 1, atk: 2, hp: 1, rush: true,   text: 'RUSH\nAttacks\nat once.' },
  { id: 'thorn-sprite', name: 'Thorn Sprite', element: 'thorn', kind: 'creature', cost: 1, atk: 1, hp: 2, drain: true,  text: 'DRAIN\nHeals you\nwhen it hits.' },
  { id: 'wave-serpent', name: 'Wave Serpent', element: 'wave',  kind: 'creature', cost: 2, atk: 2, hp: 3,               text: 'Calm tide,\nsharp teeth.' },
  { id: 'stone-golem',  name: 'Stone Golem',  element: 'stone', kind: 'creature', cost: 2, atk: 1, hp: 5, guard: true,   text: 'GUARD\nAttack this\nfirst.' },
  { id: 'flame-knight', name: 'Flame Knight', element: 'ember', kind: 'creature', cost: 3, atk: 3, hp: 3, shield: true,  text: 'SHIELD\nIgnores one\nhit.' },
  { id: 'tide-oracle',  name: 'Tide Oracle',  element: 'wave',  kind: 'creature', cost: 3, atk: 2, hp: 3, draw: 1,       text: 'On play:\ndraw 1.' },
  { id: 'bramble-bear', name: 'Bramble Bear', element: 'thorn', kind: 'creature', cost: 4, atk: 4, hp: 4, guard: true,   text: 'GUARD\nA hedge that\nhugs back.' },
  { id: 'storm-roc',    name: 'Storm Roc',    element: 'wave',  kind: 'creature', cost: 4, atk: 4, hp: 3, rush: true,    text: 'RUSH\nAttacks\nat once.' },
  { id: 'magma-titan',  name: 'Magma Titan',  element: 'ember', kind: 'creature', cost: 5, atk: 6, hp: 6,               text: 'The mountain\nstood up.' },
  { id: 'frost-warden', name: 'Frost Warden', element: 'stone', kind: 'creature', cost: 5, atk: 4, hp: 7, guard: true, shield: true, text: 'GUARD+SHIELD\nWinter\ninside.' },
  { id: 'spark-bolt',   name: 'Spark Bolt',   element: 'ember', kind: 'spell', cost: 1, damage: 2, target: 'any',   text: 'Deal 2 to\nanything.' },
  { id: 'thorn-snare',  name: 'Thorn Snare',  element: 'thorn', kind: 'spell', cost: 2, damage: 1, target: 'creature', draw: 1, text: 'Deal 1 to a\ncreature. Draw 1.' },
  { id: 'healing-rain', name: 'Healing Rain', element: 'wave',  kind: 'spell', cost: 2, heal: 5, draw: 1,            text: 'Heal hero 5.\nDraw 1.' },
  { id: 'ember-nova',   name: 'Ember Nova',   element: 'ember', kind: 'spell', cost: 3, damageAll: 2,                 text: 'Deal 2 to ALL\nenemy creatures.' },
  { id: 'second-dawn',  name: 'Second Dawn',  element: 'stone', kind: 'spell', cost: 4, heal: 3, draw: 2,            text: 'Heal hero 3.\nDraw 2.' },
];

export function cardById(id) {
  return CARD_POOL.find((c) => c.id === id);
}

/** A 24-card deck: two copies of every creature, spells to taste, shuffled by rng. */
export function buildDeck(rng) {
  const ids = [
    'ember-imp', 'ember-imp', 'thorn-sprite', 'thorn-sprite',
    'wave-serpent', 'wave-serpent', 'stone-golem', 'stone-golem',
    'flame-knight', 'flame-knight', 'tide-oracle', 'tide-oracle',
    'bramble-bear', 'storm-roc', 'magma-titan', 'frost-warden',
    'spark-bolt', 'spark-bolt', 'thorn-snare', 'healing-rain',
    'healing-rain', 'ember-nova', 'second-dawn', 'storm-roc',
  ];
  const deck = ids.map((id, i) => ({ ...cardById(id), uid: `${id}-${i}` }));
  for (let i = deck.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}
