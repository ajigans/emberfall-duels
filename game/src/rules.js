// Duel rules and the Ash Warden's brain. Pure state in, events out:
// every action returns log lines + fx hints the renderer animates.
import { buildDeck } from './cards.js';

export const MAX_BOARD = 4;
export const MAX_HAND = 7;
export const START_LIFE = 30;

function makeSide(name, rng) {
  return {
    name, life: START_LIFE, maxLife: START_LIFE,
    energy: 0, maxEnergy: 0, deck: buildDeck(rng), hand: [], board: [], fatigue: 0,
  };
}

export function createGame(rng) {
  const game = {
    player: makeSide('You, the Embercaller', rng),
    foe: makeSide('The Ash Warden', rng),
    turn: 0, active: 'player', winner: null, log: [], intent: '',
  };
  for (let i = 0; i < 4; i += 1) { drawCard(game, 'player'); drawCard(game, 'foe'); }
  startTurn(game, 'player');
  game.intent = describeIntent(game);
  return game;
}

export function other(who) { return who === 'player' ? 'foe' : 'player'; }

export function drawCard(game, who) {
  const side = game[who];
  if (side.deck.length === 0) {
    side.fatigue += 1;
    side.life -= side.fatigue;
    pushLog(game, `${side.name} is out of cards — fatigue ${side.fatigue}!`);
    checkWinner(game);
    return null;
  }
  const card = side.deck.pop();
  if (side.hand.length < MAX_HAND) side.hand.push(card);
  return card;
}

export function startTurn(game, who) {
  const side = game[who];
  game.active = who;
  if (who === 'player') game.turn += 1;
  side.maxEnergy = Math.min(8, side.maxEnergy + 1);
  side.energy = side.maxEnergy;
  for (const c of side.board) c.ready = true;
  if (game.turn > 1) drawCard(game, who); // neither side draws on turn 1
}

function pushLog(game, line) {
  game.log.push(line);
  if (game.log.length > 6) game.log.shift();
}

function checkWinner(game) {
  if (game.winner) return;
  if (game.foe.life <= 0 && game.player.life > 0) game.winner = 'player';
  else if (game.player.life <= 0) game.winner = 'foe';
}

/** Damage a creature, honouring Shield. Returns true if it died. */
export function damageCreature(game, owner, creature, amount, fx) {
  if (amount <= 0) return false;
  if (creature.shieldUp) {
    creature.shieldUp = false;
    fx.push({ kind: 'text', side: owner, uid: creature.uid, text: 'SHIELD!', color: '#ffe27a' });
    return false;
  }
  creature.hp -= amount;
  fx.push({ kind: 'text', side: owner, uid: creature.uid, text: `-${amount}`, color: '#ff5a5a' });
  if (creature.hp <= 0) {
    const board = game[owner].board;
    board.splice(board.indexOf(creature), 1);
    fx.push({ kind: 'burst', side: owner, uid: creature.uid, color: '#ffb35a' });
    pushLog(game, `${creature.name} falls.`);
    return true;
  }
  return false;
}

function damageHero(game, who, amount, fx) {
  game[who].life -= amount;
  fx.push({ kind: 'text', side: who, uid: 'hero', text: `-${amount}`, color: '#ff5a5a' });
  checkWinner(game);
}

function healHero(game, who, amount, fx) {
  const side = game[who];
  const healed = Math.min(amount, side.maxLife - side.life);
  side.life += healed;
  if (healed > 0) fx.push({ kind: 'text', side: who, uid: 'hero', text: `+${healed}`, color: '#7dff8a' });
}

/** Can this hand card be played right now (ignoring spell target choice)? */
export function canPlay(game, who, card) {
  const side = game[who];
  if (game.winner || game.active !== who || card.cost > side.energy) return false;
  if (card.kind === 'creature' && side.board.length >= MAX_BOARD) return false;
  if (card.target === 'creature' && game.player.board.length + game.foe.board.length === 0) return false;
  return true;
}

/**
 * Play hand[index] for `who`. Spells that need a target take
 * target = { side, uid } where uid 'hero' means that side's hero.
 */
export function playCard(game, who, index, target, now) {
  const side = game[who];
  const foe = other(who);
  const card = side.hand[index];
  const fx = [];
  if (!card || !canPlay(game, who, card)) return { ok: false, fx };
  if (card.target && !target) return { ok: false, needsTarget: true, fx };
  side.hand.splice(index, 1);
  side.energy -= card.cost;
  if (card.kind === 'creature') {
    const creature = { ...card, maxHp: card.hp, ready: !!card.rush, shieldUp: !!card.shield, born: now };
    side.board.push(creature);
    fx.push({ kind: 'burst', side: who, uid: creature.uid, color: '#ffe27a' });
    pushLog(game, `${side.name} plays ${card.name} (${card.atk}/${card.hp}).`);
  } else {
    pushLog(game, `${side.name} casts ${card.name}.`);
    if (card.damageAll) {
      for (const c of [...game[foe].board]) damageCreature(game, foe, c, card.damageAll, fx);
    }
    if (card.damage && target) {
      if (target.uid === 'hero') damageHero(game, target.side, card.damage, fx);
      else {
        const c = game[target.side].board.find((x) => x.uid === target.uid);
        if (c) damageCreature(game, target.side, c, card.damage, fx);
      }
    }
    if (card.heal) healHero(game, who, card.heal, fx);
  }
  for (let i = 0; i < (card.draw || 0); i += 1) drawCard(game, who);
  checkWinner(game);
  return { ok: true, fx };
}

/** Legal attack targets for a ready creature: Guards first, else anything. */
export function attackTargets(game, who) {
  const foe = other(who);
  const guards = game[foe].board.filter((c) => c.guard);
  if (guards.length) return guards.map((c) => ({ side: foe, uid: c.uid }));
  return [...game[foe].board.map((c) => ({ side: foe, uid: c.uid })), { side: foe, uid: 'hero' }];
}

/** Attacker (board uid of `who`) strikes target {side, uid}. */
export function attack(game, who, attackerUid, target) {
  const fx = [];
  const foe = other(who);
  const attacker = game[who].board.find((c) => c.uid === attackerUid);
  if (!attacker || !attacker.ready || game.winner) return { ok: false, fx };
  const legal = attackTargets(game, who).some((t) => t.side === target.side && t.uid === target.uid);
  if (!legal) return { ok: false, fx, blockedByGuard: true };
  attacker.ready = false;
  fx.push({ kind: 'lunge', side: who, uid: attackerUid, target });
  if (target.uid === 'hero') {
    pushLog(game, `${attacker.name} hits ${game[foe].name} for ${attacker.atk}.`);
    damageHero(game, foe, attacker.atk, fx);
    if (attacker.drain) healHero(game, who, attacker.atk, fx);
  } else {
    const defender = game[foe].board.find((c) => c.uid === target.uid);
    pushLog(game, `${attacker.name} (${attacker.atk}/${attacker.hp}) attacks ${defender.name} (${defender.atk}/${defender.hp}).`);
    const dealt = attacker.atk;
    damageCreature(game, foe, defender, dealt, fx);
    if (attacker.drain) healHero(game, who, dealt, fx);
    damageCreature(game, who, attacker, defender.atk, fx);
  }
  checkWinner(game);
  return { ok: true, fx };
}

/** One readable line: what the Warden threatens next turn. */
export function describeIntent(game) {
  const power = game.foe.board.reduce((sum, c) => sum + c.atk, 0);
  const guards = game.player.board.filter((c) => c.guard).length;
  if (game.winner) return '';
  if (power === 0) return 'The Warden is gathering embers…';
  if (guards) return `Warden intent: ${power} attack on the table — your Guard must be answered first.`;
  return `Warden intent: ${power} attack on the table — it will race your life total.`;
}

// ---- The Ash Warden: one visible step at a time, so its turn can be watched ----

/** Returns {done, fx, label}; call repeatedly until done. */
export function aiStep(game, now) {
  const foe = game.foe;
  if (game.winner) return { done: true, fx: [] };
  // 1) Lethal / removal spells first.
  for (let i = 0; i < foe.hand.length; i += 1) {
    const card = foe.hand[i];
    if (card.kind !== 'spell' || !canPlay(game, 'foe', card)) continue;
    if (card.damage && card.target === 'any' && game.player.life <= card.damage) {
      const r = playCard(game, 'foe', i, { side: 'player', uid: 'hero' }, now);
      return { done: false, fx: r.fx, label: card.name };
    }
    if (card.damageAll && game.player.board.filter((c) => c.hp <= card.damageAll).length >= 2) {
      const r = playCard(game, 'foe', i, null, now);
      return { done: false, fx: r.fx, label: card.name };
    }
    if (card.damage && card.target !== 'any') {
      const victim = game.player.board.find((c) => c.hp <= card.damage && c.atk >= 3);
      if (victim) {
        const r = playCard(game, 'foe', i, { side: 'player', uid: victim.uid }, now);
        return { done: false, fx: r.fx, label: card.name };
      }
    }
  }
  // 2) Play the most expensive affordable creature, then cheap spells for value.
  let best = -1;
  for (let i = 0; i < foe.hand.length; i += 1) {
    const card = foe.hand[i];
    if (!canPlay(game, 'foe', card)) continue;
    const score = card.cost * 2 + (card.kind === 'creature' ? card.atk + card.hp : 0)
      + (card.heal && foe.life < 16 ? 6 : 0);
    if (best === -1 || score > bestScore(game, best)) best = i;
    function bestScore(g, idx) { const c = g.foe.hand[idx]; return c.cost * 2 + (c.kind === 'creature' ? c.atk + c.hp : 0); }
  }
  if (best !== -1) {
    const card = foe.hand[best];
    let target = null;
    if (card.target === 'any') target = { side: 'player', uid: 'hero' };
    if (card.target === 'creature') {
      const victim = [...game.player.board].sort((a, b) => b.atk - a.atk)[0];
      if (!victim) return { done: true, fx: [] };
      target = { side: 'player', uid: victim.uid };
    }
    const r = playCard(game, 'foe', best, target, now);
    if (r.ok) return { done: false, fx: r.fx, label: card.name };
  }
  // 3) Attack: favourable trades, kill Guards, otherwise race the hero.
  const attacker = foe.board.find((c) => c.ready);
  if (attacker) {
    const targets = attackTargets(game, 'foe');
    const creatures = targets.filter((t) => t.uid !== 'hero')
      .map((t) => game.player.board.find((c) => c.uid === t.uid));
    const goodTrade = creatures.find((c) => c.hp <= attacker.atk && (c.atk >= attacker.atk || c.guard));
    const guard = creatures.find((c) => c.guard);
    const choice = goodTrade || guard
      || (targets.some((t) => t.uid === 'hero') ? null : creatures[0]);
    const target = choice ? { side: 'player', uid: choice.uid } : { side: 'player', uid: 'hero' };
    const r = attack(game, 'foe', attacker.uid, target);
    return { done: false, fx: r.fx, label: attacker.name };
  }
  return { done: true, fx: [] };
}
