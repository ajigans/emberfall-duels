// Canvas renderer: the felt table, readable cards, heroes, title / win / loss
// screens, particles and floating damage. Layout lives here so input hit-tests
// exactly what is drawn.
import { ELEMENTS, cardById } from './cards.js';
import { canPlay } from './rules.js';

export const W = 1280;
export const H = 720;
const BOARD_W = 112, BOARD_H = 152, BOARD_GAP = 10;
const HAND_W = 118, HAND_H = 168;

export function layout(game) {
  const boardRow = (count, y) => {
    // Creatures sit in the four fixed slots, centred as a group.
    const total = 4 * BOARD_W + 3 * BOARD_GAP;
    const firstSlot = Math.floor((4 - count) / 2);
    return Array.from({ length: count }, (_, i) => ({
      x: 640 - total / 2 + (firstSlot + i) * (BOARD_W + BOARD_GAP),
      y, w: BOARD_W, h: BOARD_H, index: i,
    }));
  };
  const handCount = game.player.hand.length;
  const spacing = handCount > 1 ? Math.min(126, 720 / (handCount - 1)) : 126;
  const handStart = 640 - (spacing * (handCount - 1) + HAND_W) / 2;
  return {
    foeHero: { x: 24, y: 16, w: 272, h: 82 },
    playerHero: { x: 24, y: 548, w: 272, h: 82 },
    foeBoard: boardRow(game.foe.board.length, 112),
    playerBoard: boardRow(game.player.board.length, 330),
    hand: game.player.hand.map((_, i) => ({
      x: handStart + i * spacing, y: 540, w: HAND_W, h: HAND_H, index: i,
    })),
    endTurn: { x: 1086, y: 556, w: 170, h: 62 },
    playButton: { x: 490, y: 560, w: 300, h: 72 },
    againButton: { x: 490, y: 520, w: 300, h: 72 },
    helpButton: { x: 1086, y: 634, w: 170, h: 44 },
  };
}

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

function text(ctx, str, x, y, size, color, align = 'center', weight = 'bold') {
  ctx.shadowBlur = 0; ctx.shadowOffsetX = 0; ctx.shadowOffsetY = 0;
  ctx.font = `${weight} ${size}px Georgia, 'Times New Roman', serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
}

export function drawElementShape(ctx, shape, cx, cy, s, color) {
  ctx.save();
  ctx.fillStyle = color;
  ctx.beginPath();
  if (shape === 'flame') {
    // Wavy, notched flame — deliberately unlike the smooth Wave drop.
    ctx.moveTo(cx + s * 0.15, cy - s);
    ctx.quadraticCurveTo(cx + s * 0.35, cy - s * 0.45, cx + s * 0.75, cy - s * 0.35);
    ctx.quadraticCurveTo(cx + s * 0.55, cy - s * 0.05, cx + s * 0.8, cy + s * 0.25);
    ctx.quadraticCurveTo(cx + s * 0.85, cy + s * 0.85, cx + s * 0.2, cy + s);
    ctx.quadraticCurveTo(cx - s * 0.55, cy + s * 0.95, cx - s * 0.7, cy + s * 0.45);
    ctx.quadraticCurveTo(cx - s * 0.95, cy - s * 0.1, cx - s * 0.45, cy - s * 0.55);
    ctx.quadraticCurveTo(cx - s * 0.4, cy - s * 0.2, cx - s * 0.1, cy - s * 0.35);
    ctx.quadraticCurveTo(cx - s * 0.05, cy - s * 0.7, cx + s * 0.15, cy - s);
  } else if (shape === 'drop') {
    ctx.moveTo(cx, cy - s);
    ctx.quadraticCurveTo(cx + s * 0.85, cy + s * 0.25, cx + s * 0.6, cy + s * 0.65);
    ctx.quadraticCurveTo(cx, cy + s * 1.05, cx - s * 0.6, cy + s * 0.65);
    ctx.quadraticCurveTo(cx - s * 0.85, cy + s * 0.25, cx, cy - s);
  } else if (shape === 'leaf') {
    ctx.moveTo(cx - s * 0.7, cy + s * 0.8);
    ctx.quadraticCurveTo(cx - s * 0.8, cy - s * 0.7, cx + s * 0.8, cy - s * 0.85);
    ctx.quadraticCurveTo(cx + s * 0.75, cy + s * 0.6, cx - s * 0.7, cy + s * 0.8);
  } else { // gem
    ctx.moveTo(cx, cy - s);
    ctx.lineTo(cx + s * 0.75, cy - s * 0.15);
    ctx.lineTo(cx, cy + s);
    ctx.lineTo(cx - s * 0.75, cy - s * 0.15);
    ctx.closePath();
  }
  ctx.fill();
  ctx.restore();
}

function drawCardFace(ctx, x, y, w, h, card, opts = {}) {
  const el = ELEMENTS[card.element];
  const scale = w / HAND_W;
  ctx.save();
  if (opts.lift) y -= opts.lift;
  if (opts.tilt) { ctx.translate(x + w / 2, y + h / 2); ctx.rotate(opts.tilt); ctx.translate(-x - w / 2, -y - h / 2); }
  // shadow + body
  ctx.shadowColor = 'rgba(0,0,0,0.55)';
  ctx.shadowBlur = 14; ctx.shadowOffsetY = 6;
  const grad = ctx.createLinearGradient(x, y, x, y + h);
  grad.addColorStop(0, el.light);
  grad.addColorStop(0.42, '#fff8ec');
  grad.addColorStop(1, '#f3e2c2');
  rr(ctx, x, y, w, h, 12 * scale);
  ctx.fillStyle = grad; ctx.fill();
  ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
  ctx.lineWidth = opts.selected ? 5 : 3;
  ctx.strokeStyle = opts.selected ? '#ffe27a' : el.dark;
  ctx.stroke();
  if (opts.playable) {
    ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(90,255,140,0.95)';
    rr(ctx, x - 4, y - 4, w + 8, h + 8, 14 * scale); ctx.stroke();
  }
  // element banner with big shape art
  const bannerH = h * 0.40;
  ctx.save();
  rr(ctx, x + 5 * scale, y + 5 * scale, w - 10 * scale, bannerH, 9 * scale);
  ctx.clip();
  const bg = ctx.createLinearGradient(x, y, x + w, y + bannerH);
  bg.addColorStop(0, el.dark); bg.addColorStop(1, el.main);
  ctx.fillStyle = bg; ctx.fillRect(x, y, w, bannerH + 8);
  ctx.globalAlpha = 0.25; ctx.fillStyle = '#ffffff';
  for (let i = 0; i < 5; i += 1) {
    ctx.beginPath();
    ctx.arc(x + (i * 37 + 18) * scale, y + bannerH - 6 * scale, 16 * scale, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  drawElementShape(ctx, el.shape, x + w / 2, y + bannerH / 2 + 4 * scale, 30 * scale, '#ffffff');
  drawElementShape(ctx, el.shape, x + w / 2, y + bannerH / 2 + 4 * scale, 19 * scale, el.main);
  ctx.restore();
  // name
  text(ctx, card.name, x + w / 2, y + bannerH + 17 * scale, Math.max(13, 16.5 * scale), '#2a1a12');
  text(ctx, `${el.name} ${card.kind === 'spell' ? 'Spell' : 'Creature'}`, x + w / 2, y + bannerH + 34 * scale, 11.5 * scale, el.dark, 'center', 'normal');
  // rules text
  const lines = (card.text || '').split('\n');
  lines.forEach((line, i) => {
    text(ctx, line, x + w / 2, y + h - (lines.length - i) * 13.5 * scale - 10 * scale,
      12.5 * scale, '#4a3423', 'center', i === 0 && /^[A-Z+ ]+$/.test(line) ? 'bold' : 'normal');
  });
  // cost gem (top-left, big)
  ctx.beginPath(); ctx.arc(x + 17 * scale, y + 17 * scale, 16 * scale, 0, Math.PI * 2);
  ctx.fillStyle = '#ffb52e'; ctx.fill();
  ctx.lineWidth = 3; ctx.strokeStyle = '#7a4a00'; ctx.stroke();
  text(ctx, String(card.cost), x + 17 * scale, y + 18 * scale, 21 * scale, '#3a2400');
  if (card.kind === 'creature') {
    const hp = opts.hp ?? card.hp;
    // attack sword badge bottom-left
    ctx.beginPath(); ctx.arc(x + 17 * scale, y + h - 17 * scale, 16 * scale, 0, Math.PI * 2);
    ctx.fillStyle = '#3b2b63'; ctx.fill(); ctx.strokeStyle = '#d9c8ff'; ctx.lineWidth = 2.5; ctx.stroke();
    text(ctx, String(card.atk), x + 17 * scale, y + h - 16 * scale, 20 * scale, '#ffffff');
    // health heart badge bottom-right
    ctx.beginPath(); ctx.arc(x + w - 17 * scale, y + h - 17 * scale, 16 * scale, 0, Math.PI * 2);
    ctx.fillStyle = hp < card.hp ? '#c0392b' : '#e23b4e'; ctx.fill();
    ctx.strokeStyle = '#ffd2d8'; ctx.stroke();
    text(ctx, String(hp), x + w - 17 * scale, y + h - 16 * scale, 20 * scale, '#ffffff');
  } else if (card.damage || card.damageAll) {
    ctx.beginPath(); ctx.arc(x + w - 17 * scale, y + h - 17 * scale, 16 * scale, 0, Math.PI * 2);
    ctx.fillStyle = '#c0392b'; ctx.fill(); ctx.strokeStyle = '#ffd2d8'; ctx.lineWidth = 2.5; ctx.stroke();
    text(ctx, String(card.damage || card.damageAll), x + w - 17 * scale, y + h - 16 * scale, 20 * scale, '#ffffff');
  }
  if (opts.dim) { rr(ctx, x, y, w, h, 12 * scale); ctx.fillStyle = 'rgba(20,14,30,0.45)'; ctx.fill(); }
  ctx.restore();
}

function drawCardBack(ctx, x, y, w, h) {
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.5)'; ctx.shadowBlur = 10; ctx.shadowOffsetY = 4;
  const grad = ctx.createLinearGradient(x, y, x + w, y + h);
  grad.addColorStop(0, '#4a2a6b'); grad.addColorStop(1, '#241238');
  rr(ctx, x, y, w, h, 10); ctx.fillStyle = grad; ctx.fill();
  ctx.shadowBlur = 0;
  ctx.lineWidth = 3; ctx.strokeStyle = '#c9a44a'; ctx.stroke();
  rr(ctx, x + 7, y + 7, w - 14, h - 14, 8);
  ctx.lineWidth = 1.5; ctx.strokeStyle = 'rgba(255,210,110,0.7)'; ctx.stroke();
  drawElementShape(ctx, 'flame', x + w / 2, y + h / 2, Math.min(w, h) * 0.26, '#ffb52e');
  ctx.restore();
}

function drawHero(ctx, box, side, isFoe, targetable, now) {
  ctx.save();
  rr(ctx, box.x, box.y, box.w, box.h, 16);
  ctx.fillStyle = isFoe ? 'rgba(52,18,28,0.92)' : 'rgba(16,44,40,0.92)';
  ctx.fill();
  ctx.lineWidth = targetable ? 4 + Math.sin(now / 160) * 1.5 : 2.5;
  ctx.strokeStyle = targetable ? '#ff5a5a' : '#c9a44a';
  ctx.stroke();
  // portrait medallion
  const cx = box.x + 42, cy = box.y + box.h / 2;
  ctx.beginPath(); ctx.arc(cx, cy, 32, 0, Math.PI * 2);
  const pg = ctx.createRadialGradient(cx - 8, cy - 10, 6, cx, cy, 34);
  pg.addColorStop(0, isFoe ? '#8a4a5a' : '#3f9a8a');
  pg.addColorStop(1, isFoe ? '#2a0e18' : '#0e2e2a');
  ctx.fillStyle = pg; ctx.fill();
  ctx.lineWidth = 3; ctx.strokeStyle = '#e8c97a'; ctx.stroke();
  if (isFoe) { // hooded warden: hood + glowing eyes
    ctx.fillStyle = '#1c1026';
    ctx.beginPath(); ctx.arc(cx, cy + 2, 21, Math.PI * 0.95, Math.PI * 2.05); ctx.fill();
    ctx.fillRect(cx - 21, cy, 42, 20);
    ctx.fillStyle = '#ffb52e';
    ctx.beginPath(); ctx.arc(cx - 8, cy + 2, 3.2, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(cx + 8, cy + 2, 3.2, 0, Math.PI * 2); ctx.fill();
  } else { // embercaller: flame crest
    drawElementShape(ctx, 'flame', cx, cy - 2, 20, '#ffb52e');
    drawElementShape(ctx, 'flame', cx, cy + 2, 11, '#ff7a2f');
  }
  text(ctx, isFoe ? 'The Ash Warden' : 'You · Embercaller', box.x + 86, box.y + 20, 18, '#fff3d6', 'left');
  // life heart + number
  ctx.fillStyle = '#e23b4e';
  ctx.beginPath();
  const hx = box.x + 98, hy = box.y + 52;
  ctx.moveTo(hx, hy + 10);
  ctx.bezierCurveTo(hx - 16, hy - 4, hx - 7, hy - 16, hx, hy - 6);
  ctx.bezierCurveTo(hx + 7, hy - 16, hx + 16, hy - 4, hx, hy + 10);
  ctx.fill();
  text(ctx, `${Math.max(0, side.life)} life`, hx + 24, hy - 2, 25, '#ffffff', 'left');
  // energy gems along the bottom edge, clear of the name
  text(ctx, `ember ${side.energy}/${side.maxEnergy}`, box.x + box.w - 14, box.y + 44, 14.5, '#ffd98a', 'right', 'normal');
  for (let i = 0; i < side.maxEnergy; i += 1) {
    const gx = box.x + box.w - 20 - i * 19, gy = box.y + 66;
    ctx.beginPath(); ctx.arc(gx, gy, 7.5, 0, Math.PI * 2);
    ctx.fillStyle = i < side.energy ? '#ffb52e' : 'rgba(255,255,255,0.18)';
    ctx.fill(); ctx.lineWidth = 1.5; ctx.strokeStyle = '#7a4a00'; ctx.stroke();
  }
  ctx.restore();
}

function drawTable(ctx, now, slots = true) {
  const bg = ctx.createRadialGradient(640, 350, 120, 640, 360, 820);
  bg.addColorStop(0, '#2e6b57');
  bg.addColorStop(0.55, '#1d4a3e');
  bg.addColorStop(1, '#0d2a24');
  ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
  // wooden rim
  ctx.strokeStyle = '#5a3a1e'; ctx.lineWidth = 22;
  rr(ctx, 12, 12, W - 24, H - 24, 42); ctx.stroke();
  ctx.strokeStyle = '#c9a44a'; ctx.lineWidth = 2.5;
  rr(ctx, 26, 26, W - 52, H - 52, 34); ctx.stroke();
  // glowing rune circle in the middle
  ctx.save();
  ctx.translate(640, 306);
  ctx.rotate(now / 24000);
  ctx.strokeStyle = 'rgba(255,190,90,0.35)'; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.arc(0, 0, 92, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.arc(0, 0, 76, 0, Math.PI * 2); ctx.stroke();
  for (let i = 0; i < 12; i += 1) {
    const a = (i / 12) * Math.PI * 2;
    drawElementShape(ctx, ['flame', 'drop', 'leaf', 'gem'][i % 4],
      Math.cos(a) * 84, Math.sin(a) * 84, 7, 'rgba(255,210,120,0.75)');
  }
  ctx.restore();
  // board slot guides
  for (const y of slots ? [112, 330] : []) {
    const total = 4 * BOARD_W + 3 * BOARD_GAP;
    for (let i = 0; i < 4; i += 1) {
      rr(ctx, 640 - total / 2 + i * (BOARD_W + BOARD_GAP), y, BOARD_W, BOARD_H, 12);
      ctx.fillStyle = 'rgba(255,255,255,0.05)'; ctx.fill();
      ctx.lineWidth = 1.5; ctx.strokeStyle = 'rgba(255,230,180,0.22)'; ctx.stroke();
    }
  }
}

function drawButton(ctx, box, label, sub, hot) {
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.5)'; ctx.shadowBlur = 12; ctx.shadowOffsetY = 5;
  const grad = ctx.createLinearGradient(box.x, box.y, box.x, box.y + box.h);
  grad.addColorStop(0, hot ? '#ffb52e' : '#6b5a8a');
  grad.addColorStop(1, hot ? '#e06a12' : '#44365e');
  rr(ctx, box.x, box.y, box.w, box.h, 16);
  ctx.fillStyle = grad; ctx.fill();
  ctx.shadowBlur = 0;
  ctx.lineWidth = 3; ctx.strokeStyle = '#ffe2a0'; ctx.stroke();
  let labelSize = 27;
  ctx.font = `bold ${labelSize}px Georgia, serif`;
  while (ctx.measureText(label).width > box.w - 24 && labelSize > 13) {
    labelSize -= 1;
    ctx.font = `bold ${labelSize}px Georgia, serif`;
  }
  text(ctx, label, box.x + box.w / 2, box.y + box.h / 2 - (sub ? 11 : 0), labelSize, '#fff8e8');
  if (sub) text(ctx, sub, box.x + box.w / 2, box.y + box.h / 2 + 19, 14.5, '#ffe9c4', 'center', 'normal');
  ctx.restore();
}

/** One clear status pill per creature: GUARD on top, READY/SHIELD below. */
function statusPill(ctx, b, creature, myTurn) {
  const pill = (label, y, bg, fg) => {
    ctx.font = 'bold 13px Georgia, serif';
    const w = ctx.measureText(label).width + 18;
    rr(ctx, b.x + b.w / 2 - w / 2, y - 10, w, 20, 10);
    ctx.fillStyle = bg; ctx.fill();
    ctx.lineWidth = 1.5; ctx.strokeStyle = 'rgba(255,240,200,0.9)'; ctx.stroke();
    text(ctx, label, b.x + b.w / 2, y + 1, 13, fg);
  };
  if (creature.guard) pill('GUARD', b.y + 12, '#7a4a00', '#ffe27a');
  if (myTurn && creature.ready) pill('READY!', b.y + b.h - 12, '#145c26', '#b6ffc4');
  else if (creature.shieldUp) pill('SHIELD', b.y + b.h - 12, '#4a3a00', '#ffe27a');
}

export function drawGame(ctx, game, view, now) {
  const lay = layout(game);
  drawTable(ctx, now);
  const myTurn = game.active === 'player' && !game.winner && view.screen === 'play';
  const targeting = view.pendingSpell || view.selectedAttacker;
  // heroes
  drawHero(ctx, lay.foeHero, game.foe, true, !!targeting, now);
  drawHero(ctx, lay.playerHero, game.player, false, false, now);
  // foe hand backs + count
  const foeHand = game.foe.hand.length;
  for (let i = 0; i < foeHand; i += 1) {
    drawCardBack(ctx, 640 - foeHand * 27 + i * 54, 18, 48, 68);
  }
  if (foeHand) text(ctx, `Warden hand: ${foeHand}`, 640, 100, 15, '#ffe9c4');
  // boards
  game.foe.board.forEach((creature, i) => {
    const b = lay.foeBoard[i];
    const born = Math.min(1, (now - (creature.born || 0)) / 320);
    const lunge = view.lunge && view.lunge.uid === creature.uid
      ? Math.sin(Math.min(1, (now - view.lunge.born) / 380) * Math.PI) * 34 : 0;
    drawCardFace(ctx, b.x, b.y + lunge, b.w, b.h, creature, {
      hp: creature.hp, dim: !creature.ready && game.active === 'foe',
      lift: (1 - born) * -18, selected: !!targeting,
    });
    statusPill(ctx, b, creature, false);
  });
  game.player.board.forEach((creature, i) => {
    const b = lay.playerBoard[i];
    const born = Math.min(1, (now - (creature.born || 0)) / 320);
    const lunge = view.lunge && view.lunge.uid === creature.uid
      ? Math.sin(Math.min(1, (now - view.lunge.born) / 380) * Math.PI) * -34 : 0;
    drawCardFace(ctx, b.x, b.y + lunge, b.w, b.h, creature, {
      hp: creature.hp,
      selected: view.selectedAttacker === creature.uid,
      playable: myTurn && creature.ready && !targeting,
      dim: myTurn && !creature.ready,
      lift: (1 - born) * 18,
    });
    statusPill(ctx, b, creature, myTurn);
  });
  // centre banner: turn + intent + message
  if (!game.winner) { rr(ctx, 330, 272, 620, 46, 23);
  ctx.fillStyle = 'rgba(18,12,28,0.82)'; ctx.fill();
  ctx.lineWidth = 2; ctx.strokeStyle = '#c9a44a'; ctx.stroke();
  const banner = view.message
    || (game.winner ? '' : myTurn ? `Your turn ${game.turn} — play cards, attack, then End Turn (E)`
      : `Turn ${game.turn} — the Ash Warden acts…`);
  text(ctx, banner, 640, 289, 18.5, '#fff3d6');
  if (game.intent && !game.winner) text(ctx, game.intent, 640, 309, 13.5, '#ffd98a', 'center', 'normal');
  }
  // log panel (right)
  rr(ctx, 952, 112, 304, 370, 16);
  ctx.fillStyle = 'rgba(18,12,28,0.72)'; ctx.fill();
  ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(201,164,74,0.8)'; ctx.stroke();
  text(ctx, 'DUEL LOG', 1104, 136, 17, '#ffd98a');
  game.log.slice(-5).forEach((line, i) => {
    wrapText(ctx, line, 970, 164 + i * 48, 270, 15.5, '#f3e8d2');
  });
  text(ctx, `Decks — you ${game.player.deck.length} · Warden ${game.foe.deck.length}`, 1104, 420, 14.5, '#ffd98a', 'center', 'normal');
  ['ember', 'wave', 'thorn', 'stone'].forEach((key, i) => {
    const el = ELEMENTS[key];
    const lx = 992 + i * 76;
    drawElementShape(ctx, el.shape, lx, 448, 11, el.main);
    text(ctx, el.name, lx, 468, 13, '#f3e8d2', 'center', 'normal');
  });
  // selected card preview (left)
  const preview = view.previewCard;
  if (preview) {
    text(ctx, 'SELECTED', 128, 128, 15, '#ffd98a');
    drawCardFace(ctx, 38, 142, 180, 256, preview, { hp: preview.hp, selected: true });
  } else {
    rr(ctx, 38, 142, 180, 256, 14);
    ctx.fillStyle = 'rgba(18,12,28,0.55)'; ctx.fill();
    ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(201,164,74,0.6)'; ctx.stroke();
    text(ctx, 'EMBERFALL', 128, 196, 21, '#ffd98a');
    text(ctx, 'DUELS', 128, 224, 21, '#ffd98a');
    drawElementShape(ctx, 'flame', 128, 282, 30, '#ffb52e');
    text(ctx, 'Click a glowing card', 128, 338, 15, '#f3e8d2', 'center', 'normal');
    text(ctx, 'to play it.', 128, 360, 15, '#f3e8d2', 'center', 'normal');
  }
  // player hand
  game.player.hand.forEach((card, i) => {
    const b = lay.hand[i];
    const selected = view.selectedHand === i;
    drawCardFace(ctx, b.x, b.y, b.w, b.h, card, {
      selected,
      playable: myTurn && canPlay(game, 'player', card),
      dim: myTurn && !canPlay(game, 'player', card),
      lift: selected ? 34 : view.hoverHand === i ? 16 : 0,
      tilt: (i - (game.player.hand.length - 1) / 2) * 0.022,
    });
    text(ctx, `key ${i + 1}`, b.x + b.w / 2, b.y - 14 - (selected ? 34 : 0), 12.5, 'rgba(255,240,210,0.9)');
  });
  if (myTurn) drawButton(ctx, lay.endTurn, 'END TURN', 'press E', true);
  else if (view.screen === 'play' && !game.winner) drawButton(ctx, lay.endTurn, 'WARDEN…', 'watch its moves', false);
  drawButton(ctx, lay.helpButton, 'HOW TO PLAY', 'press H', false);
  drawFx(ctx, view, now);
  if (view.help) drawHelp(ctx);
  if (game.winner && view.screen === 'play') drawEnd(ctx, game, lay, now);
}

function wrapText(ctx, str, x, y, maxW, size, color) {
  ctx.font = `${size}px Georgia, serif`;
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.fillStyle = color;
  const words = str.split(' ');
  let line = ''; let yy = y;
  for (const word of words) {
    if (ctx.measureText(`${line} ${word}`).width > maxW && line) {
      ctx.fillText(line, x, yy); yy += size + 4; line = word;
    } else line = line ? `${line} ${word}` : word;
  }
  if (line) ctx.fillText(line, x, yy);
}

function drawFx(ctx, view, now) {
  for (const p of view.particles || []) {
    const t = (now - p.born) / 700;
    if (t > 1) continue;
    ctx.save();
    ctx.globalAlpha = 1 - t;
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x + p.vx * t * 90, p.y + p.vy * t * 90 - t * t * 40, 4.5 * (1 - t) + 1, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  for (const f of view.floaters || []) {
    const t = (now - f.born) / 1100;
    if (t > 1) continue;
    ctx.save();
    ctx.globalAlpha = 1 - t * t;
    ctx.font = 'bold 34px Georgia, serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.lineWidth = 6; ctx.strokeStyle = 'rgba(20,10,10,0.85)';
    const y = f.y - t * 56;
    ctx.strokeText(f.text, f.x, y);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, f.x, y);
    ctx.restore();
  }
}

function drawHelp(ctx) {
  ctx.fillStyle = 'rgba(10,6,18,0.88)'; ctx.fillRect(0, 0, W, H);
  rr(ctx, 290, 70, 700, 580, 22);
  ctx.fillStyle = '#241838'; ctx.fill();
  ctx.lineWidth = 3; ctx.strokeStyle = '#c9a44a'; ctx.stroke();
  text(ctx, 'HOW TO PLAY', 640, 118, 40, '#ffd98a');
  const lines = [
    'Reduce the Ash Warden from 30 life to 0 before it does the same to you.',
    '',
    '• Each turn your ember grows (up to 8) and refills. Cards cost ember (gold gem).',
    '• Click a glowing hand card to play it. Creatures stay on the table (max 4).',
    '• A creature attacks once per turn: click it, then click a target.',
    '• GUARD creatures must be attacked before the hero behind them.',
    '• RUSH attacks the turn it is played. SHIELD ignores one hit.',
    '• DRAIN heals your hero for the damage it deals.',
    '• Spells resolve at once; targeted spells ask you to click a target.',
    '• The Warden shows its intent in the centre banner — plan around it.',
    '',
    'Mouse: click cards, creatures, heroes and buttons.',
    'Keyboard: 1–7 select a hand card · Enter play / confirm · E end turn',
    'Tab / arrows choose an attacker · H help · R restart · Esc cancel',
  ];
  lines.forEach((line, i) => text(ctx, line, 640, 168 + i * 30, 19, '#f3e8d2', 'center', 'normal'));
  text(ctx, 'Click anywhere or press H to close', 640, 612, 17, '#ffd98a');
}

function drawEnd(ctx, game, lay, now) {
  const won = game.winner === 'player';
  ctx.fillStyle = won ? 'rgba(30,24,4,0.62)' : 'rgba(24,4,10,0.68)';
  ctx.fillRect(0, 0, W, H);
  // confetti / embers
  for (let i = 0; i < 70; i += 1) {
    const x = (i * 173 + ((now / 9) * (1 + (i % 5) * 0.2))) % W;
    const y = (i * 97 + now / (6 + (i % 4))) % H;
    ctx.fillStyle = won ? ['#ffb52e', '#ffe27a', '#7dff8a', '#2fa8ff'][i % 4] : 'rgba(255,110,70,0.7)';
    ctx.save(); ctx.translate(x, y); ctx.rotate(now / 400 + i);
    ctx.fillRect(-5, -3, 10, 6); ctx.restore();
  }
  text(ctx, won ? 'VICTORY!' : 'DEFEAT', 640, 210, 104, won ? '#ffe27a' : '#ff7a6b');
  text(ctx, won ? 'The Ash Warden crumbles. Emberfall is yours.'
    : 'The Warden keeps the embers… this time.',
  640, 292, 27, '#fff3d6', 'center', 'normal');
  rr(ctx, 440, 336, 400, 128, 18);
  ctx.fillStyle = 'rgba(18,12,28,0.88)'; ctx.fill();
  ctx.lineWidth = 2.5; ctx.strokeStyle = '#c9a44a'; ctx.stroke();
  text(ctx, `Your life: ${Math.max(0, game.player.life)}    Warden life: ${Math.max(0, game.foe.life)}`, 640, 374, 23, '#ffffff');
  text(ctx, `Duel lasted ${game.turn} turns`, 640, 412, 21, '#ffd98a', 'center', 'normal');
  text(ctx, won ? 'Score: a legend retold at every hearth.' : 'Tip: kill Guards with spells, race with Rush.', 640, 442, 17, '#cbbd9d', 'center', 'normal');
  drawButton(ctx, lay.againButton, 'PLAY AGAIN', 'press Enter or R', true);
}

export function drawTitle(ctx, now) {
  drawTable(ctx, now, false);
  ctx.fillStyle = 'rgba(14,8,24,0.55)'; ctx.fillRect(0, 0, W, H);
  text(ctx, 'EMBERFALL', 640, 104, 96, '#ffe27a');
  text(ctx, 'D U E L S', 640, 172, 54, '#ffb52e');
  text(ctx, 'A card duel against the Ash Warden — ember, wave, thorn and stone.', 640, 218, 23, '#fff3d6', 'center', 'normal');
  const showcase = ['magma-titan', 'flame-knight', 'frost-warden'].map(cardById);
  showcase.forEach((card, i) => {
    const bob = Math.sin(now / 520 + i * 1.7) * 7;
    drawCardFace(ctx, 640 - 210 + i * 150 - 59, 252 + bob, 150, 214, card, {
      tilt: (i - 1) * 0.09, selected: i === 1,
    });
  });
  text(ctx, 'Play creatures · cast spells · break the Guard · race 30 life to 0', 640, 506, 21, '#f3e8d2');
  text(ctx, 'Mouse or keys 1–7 + Enter · E ends your turn · H for help', 640, 536, 17, '#cbbd9d', 'center', 'normal');
  const lay = layout({ player: { hand: [], board: [] }, foe: { board: [] } });
  drawButton(ctx, lay.playButton, '▶  START DUEL', 'click or press Enter', true);
}
