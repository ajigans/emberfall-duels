// Screenshot scenes (?shot=title|table|win|loss&seed=N): real game states built
// with the real rules, staged at the duel's most readable moments.
import { cardById } from './cards.js';
import { describeIntent } from './rules.js';

function creature(id, hp, ready, shieldUp) {
  const card = cardById(id);
  return {
    ...card, uid: `shot-${id}`, hp: hp ?? card.hp, maxHp: card.hp,
    ready: !!ready, shieldUp: !!shieldUp, born: -10000,
  };
}

function stageTable(game) {
  game.turn = 6;
  game.active = 'player';
  game.player.life = 18;
  game.foe.life = 14;
  game.player.maxEnergy = 6; game.player.energy = 4;
  game.foe.maxEnergy = 6; game.foe.energy = 2;
  game.player.board = [
    creature('flame-knight', 3, true, true),
    creature('bramble-bear', 2, true),
    creature('thorn-sprite', 2, false),
  ];
  game.foe.board = [
    creature('stone-golem', 3, false),
    creature('storm-roc', 3, true),
    creature('wave-serpent', 1, true),
  ];
  game.player.hand = ['spark-bolt', 'magma-titan', 'healing-rain', 'ember-imp', 'tide-oracle']
    .map((id, i) => ({ ...cardById(id), uid: `shot-hand-${i}` }));
  game.foe.hand = game.foe.hand.slice(0, 4);
  game.log = [
    'Storm Roc hits You, the Embercaller for 4.',
    'You play Bramble Bear (4/4).',
    'Flame Knight attacks Stone Golem (1/5).',
    'The Ash Warden casts Spark Bolt.',
    'Your Flame Knight is READY — its Shield is up.',
  ];
  game.intent = describeIntent(game);
}

export function stageShot(name, game) {
  if (name === 'title') return { screen: 'title' };
  stageTable(game);
  if (name === 'win') {
    game.foe.life = 0;
    game.winner = 'player';
    game.log.push('Magma Titan hits The Ash Warden for 6.');
    return { screen: 'play', selectedHand: 1 };
  }
  if (name === 'loss') {
    game.player.life = 0;
    game.foe.life = 9;
    game.winner = 'foe';
    game.log.push('Storm Roc hits You, the Embercaller for 4.');
    return { screen: 'play', selectedHand: 0 };
  }
  return { screen: 'play', selectedHand: 0, selectedAttacker: 'shot-flame-knight' };
}
