// Boot, screens (title / duel / help / win / loss), turn flow with the Warden
// acting one visible step at a time, and fx (floaters, bursts, lunges).
// ?seed=N deals a fixed game. ?shot=title|table|win|loss stages a screenshot.
import { createRandom } from './random.js';
import { createGame, playCard, attack, startTurn, aiStep, canPlay, describeIntent } from './rules.js';
import { drawGame, drawTitle, layout, W, H } from './render.js';
import { createInput, hit } from './input.js';
import { stageShot } from './shots.js';
import { sfx } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');
const params = new URLSearchParams(window.location.search);
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);

let game;
let generation = 0;
const view = {
  screen: 'title', help: false, selectedHand: -1, selectedAttacker: null,
  pendingSpell: -1, hoverHand: -1, previewCard: null, message: '',
  floaters: [], particles: [], lunge: null,
};

function fitCanvas() {
  const scale = Math.min(window.innerWidth / W, window.innerHeight / H);
  canvas.style.width = `${Math.floor(W * scale)}px`;
  canvas.style.height = `${Math.floor(H * scale)}px`;
  canvas.style.margin = 'auto';
}
window.addEventListener('resize', fitCanvas);
fitCanvas();

function announce(message) { status.textContent = message; }

function newGame(seed) {
  generation += 1;
  game = createGame(createRandom(seed));
  view.screen = 'play';
  view.help = false;
  view.selectedHand = -1;
  view.selectedAttacker = null;
  view.pendingSpell = -1;
  view.message = '';
  view.floaters = [];
  view.particles = [];
  view.lunge = null;
  syncPreview();
  announce(`Duel started. You have ${game.player.life} life. The Ash Warden has ${game.foe.life}.`);
}

function syncPreview() {
  if (view.selectedHand >= 0 && game.player.hand[view.selectedHand]) {
    view.previewCard = game.player.hand[view.selectedHand];
  } else if (view.selectedAttacker) {
    view.previewCard = game.player.board.find((c) => c.uid === view.selectedAttacker) || null;
  } else if (view.hoverHand >= 0 && game.player.hand[view.hoverHand]) {
    view.previewCard = game.player.hand[view.hoverHand];
  } else view.previewCard = null;
}

function fxPosition(fx) {
  const lay = layout(game);
  if (fx.uid === 'hero') {
    const box = fx.side === 'foe' ? lay.foeHero : lay.playerHero;
    return { x: box.x + 120, y: box.y + 30 };
  }
  const board = fx.side === 'foe' ? game.foe.board : game.player.board;
  const boxes = fx.side === 'foe' ? lay.foeBoard : lay.playerBoard;
  const index = board.findIndex((c) => c.uid === fx.uid);
  if (index >= 0) return { x: boxes[index].x + boxes[index].w / 2, y: boxes[index].y + 46 };
  return { x: 640, y: fx.side === 'foe' ? 170 : 390 };
}

function applyFx(fxList, now) {
  for (const fx of fxList) {
    if (fx.kind === 'lunge') {
      view.lunge = { uid: fx.uid, born: now };
      sfx.hit();
    } else if (fx.kind === 'text') {
      const pos = fxPosition(fx);
      view.floaters.push({ ...pos, text: fx.text, color: fx.color, born: now });
    } else if (fx.kind === 'burst') {
      const pos = fxPosition(fx);
      for (let i = 0; i < 22; i += 1) {
        const angle = (i / 22) * Math.PI * 2;
        view.particles.push({
          x: pos.x, y: pos.y + 30, vx: Math.cos(angle), vy: Math.sin(angle) - 0.4,
          color: fx.color, born: now,
        });
      }
    }
  }
}

function afterAction(now) {
  view.selectedHand = -1;
  view.selectedAttacker = null;
  view.pendingSpell = -1;
  view.message = '';
  game.intent = describeIntent(game);
  syncPreview();
  if (game.winner) {
    announce(game.winner === 'player' ? 'Victory!' : 'Defeat.');
    if (game.winner === 'player') sfx.win(); else sfx.lose();
  }
}

function tryPlayHand(index, now) {
  const card = game.player.hand[index];
  if (!card) return;
  view.selectedHand = index;
  view.selectedAttacker = null;
  syncPreview();
  if (!canPlay(game, 'player', card)) {
    view.message = card.cost > game.player.energy
      ? `${card.name} costs ${card.cost} ember — you have ${game.player.energy}.`
      : card.kind === 'creature' ? 'Your table is full (4 creatures).' : `${card.name} needs a creature on the table.`;
    announce(view.message);
    return;
  }
  if (card.target) {
    view.pendingSpell = index;
    view.message = `${card.name}: click a target${card.target === 'any' ? ' (creature or hero)' : ' creature'}. Esc cancels.`;
    sfx.select();
    return;
  }
  const result = playCard(game, 'player', index, null, now);
  if (result.ok) {
    sfx.play();
    applyFx(result.fx, now);
    afterAction(now);
  }
}

function tryTarget(target, now) {
  if (view.pendingSpell >= 0) {
    const card = game.player.hand[view.pendingSpell];
    if (card.target === 'creature' && target.uid === 'hero') {
      view.message = `${card.name} must target a creature.`;
      return;
    }
    const result = playCard(game, 'player', view.pendingSpell, target, now);
    if (result.ok) {
      sfx.spell();
      applyFx(result.fx, now);
      afterAction(now);
    }
    return;
  }
  if (view.selectedAttacker) {
    const result = attack(game, 'player', view.selectedAttacker, target);
    if (result.ok) {
      applyFx(result.fx, now);
      afterAction(now);
    } else if (result.blockedByGuard) {
      view.message = 'A GUARD creature must be attacked first!';
      announce(view.message);
    }
  }
}

function endPlayerTurn(now) {
  if (game.active !== 'player' || game.winner) return;
  const gen = generation;
  view.selectedHand = -1;
  view.selectedAttacker = null;
  view.pendingSpell = -1;
  view.message = '';
  syncPreview();
  startTurn(game, 'foe');
  sfx.turn();
  announce('The Ash Warden acts.');
  const step = () => {
    if (gen !== generation) return;
    const result = aiStep(game, performance.now());
    applyFx(result.fx, performance.now());
    game.intent = describeIntent(game);
    if (game.winner) { afterAction(performance.now()); return; }
    if (!result.done) { setTimeout(step, 780); return; }
    startTurn(game, 'player');
    game.intent = describeIntent(game);
    sfx.turn();
    announce(`Your turn ${game.turn}. ${game.player.energy} ember.`);
  };
  setTimeout(step, 650);
}

function onClick(point) {
  const now = performance.now();
  const lay = layout(game);
  if (view.help) { view.help = false; return; }
  if (view.screen === 'title') {
    if (hit(lay.playButton, point)) { sfx.play(); newGame(Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 1e9)); }
    return;
  }
  if (game.winner) {
    if (hit(lay.againButton, point)) newGame(Math.floor(Math.random() * 1e9));
    return;
  }
  if (hit(lay.helpButton, point)) { view.help = true; return; }
  if (game.active !== 'player') return;
  if (hit(lay.endTurn, point)) { endPlayerTurn(now); return; }
  // targets first when aiming a spell or an attack
  if (view.pendingSpell >= 0 || view.selectedAttacker) {
    for (let i = 0; i < lay.foeBoard.length; i += 1) {
      if (hit(lay.foeBoard[i], point)) { tryTarget({ side: 'foe', uid: game.foe.board[i].uid }, now); return; }
    }
    for (let i = 0; i < lay.playerBoard.length; i += 1) {
      if (hit(lay.playerBoard[i], point)) {
        if (view.pendingSpell >= 0) tryTarget({ side: 'player', uid: game.player.board[i].uid }, now);
        else if (game.player.board[i].ready) {
          view.selectedAttacker = game.player.board[i].uid;
          view.selectedHand = -1; syncPreview(); sfx.select();
        }
        return;
      }
    }
    if (hit(lay.foeHero, point)) { tryTarget({ side: 'foe', uid: 'hero' }, now); return; }
    if (hit(lay.playerHero, point) && view.pendingSpell >= 0) {
      tryTarget({ side: 'player', uid: 'hero' }, now); return;
    }
  }
  for (let i = lay.hand.length - 1; i >= 0; i -= 1) {
    if (hit(lay.hand[i], point)) { tryPlayHand(i, now); return; }
  }
  for (let i = 0; i < lay.playerBoard.length; i += 1) {
    if (hit(lay.playerBoard[i], point)) {
      const creature = game.player.board[i];
      if (creature.ready) {
        view.selectedAttacker = creature.uid;
        view.selectedHand = -1;
        view.message = `${creature.name} attacks — click an enemy creature or the Warden.`;
        sfx.select();
      } else {
        view.message = `${creature.name} is exhausted — it attacks next turn.`;
      }
      syncPreview();
      return;
    }
  }
}

function onHover(point) {
  if (view.screen !== 'play' || !game) return;
  const lay = layout(game);
  view.hoverHand = -1;
  for (let i = lay.hand.length - 1; i >= 0; i -= 1) {
    if (hit(lay.hand[i], point)) { view.hoverHand = i; break; }
  }
  syncPreview();
}

function onKey(key) {
  const now = performance.now();
  if (key === 'h' || key === 'H') { view.help = !view.help; return; }
  if (view.help) { if (key === 'Escape') view.help = false; return; }
  if (view.screen === 'title') {
    if (key === 'Enter' || key === ' ') { sfx.play(); newGame(Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 1e9)); }
    return;
  }
  if (key === 'r' || key === 'R') { newGame(Math.floor(Math.random() * 1e9)); return; }
  if (game.winner) {
    if (key === 'Enter' || key === ' ') newGame(Math.floor(Math.random() * 1e9));
    return;
  }
  if (game.active !== 'player') return;
  if (key >= '1' && key <= '7') {
    const index = Number(key) - 1;
    if (game.player.hand[index]) {
      view.selectedHand = index;
      view.selectedAttacker = null;
      view.pendingSpell = -1;
      view.message = '';
      syncPreview();
      sfx.select();
    }
  } else if (key === 'Enter' || key === ' ') {
    if (view.pendingSpell >= 0) tryTarget({ side: 'foe', uid: 'hero' }, now);
    else if (view.selectedAttacker) tryTarget({ side: 'foe', uid: 'hero' }, now);
    else if (view.selectedHand >= 0) tryPlayHand(view.selectedHand, now);
  } else if (key === 'e' || key === 'E') {
    endPlayerTurn(now);
  } else if (key === 'Escape') {
    view.pendingSpell = -1;
    view.selectedAttacker = null;
    view.selectedHand = -1;
    view.message = '';
    syncPreview();
  } else if (key === 'Tab' || key.startsWith('Arrow')) {
    const ready = game.player.board.filter((c) => c.ready);
    if (!ready.length) return;
    const at = ready.findIndex((c) => c.uid === view.selectedAttacker);
    const next = ready[(at + 1) % ready.length];
    view.selectedAttacker = next.uid;
    view.selectedHand = -1;
    view.pendingSpell = -1;
    view.message = `${next.name} attacks — Enter hits the Warden, or click a target.`;
    syncPreview();
    sfx.select();
  }
}

function frame(now) {
  requestAnimationFrame(frame);
  view.floaters = view.floaters.filter((f) => now - f.born < 1150);
  view.particles = view.particles.filter((p) => now - p.born < 750);
  if (view.screen === 'title') drawTitle(ctx, now);
  else drawGame(ctx, game, view, now);
}

const shot = params.get('shot');
if (shot) {
  game = createGame(createRandom(Number.isInteger(seedParam) ? seedParam : 7));
  const staged = stageShot(shot, game);
  view.screen = staged.screen;
  view.selectedHand = staged.selectedHand ?? -1;
  view.selectedAttacker = staged.selectedAttacker ?? null;
  if (shot === 'table') view.message = 'Your turn 6 — Flame Knight is READY. Click a target!';
  syncPreview();
  let painted = 0;
  const paint = () => {
    if (view.screen === 'title') drawTitle(ctx, 4000);
    else drawGame(ctx, game, view, 4000);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  };
  requestAnimationFrame(paint);
} else {
  game = createGame(createRandom(Number.isInteger(seedParam) ? seedParam : 1));
  createInput(canvas, { onClick, onHover, onKey });
  announce('Emberfall Duels. Press Enter or click Start Duel.');
  requestAnimationFrame(frame);
}
