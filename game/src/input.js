// Mouse + keyboard input. The canvas is scaled to fit the window while the
// game thinks in a fixed 1280x720 space; clicks are mapped back into it.
import { W, H } from './render.js';

export function createInput(canvas, handlers) {
  function toGame(event) {
    const rect = canvas.getBoundingClientRect();
    const scale = Math.min(rect.width / W, rect.height / H);
    const ox = (rect.width - W * scale) / 2;
    const oy = (rect.height - H * scale) / 2;
    return {
      x: (event.clientX - rect.left - ox) / scale,
      y: (event.clientY - rect.top - oy) / scale,
    };
  }
  canvas.addEventListener('pointermove', (event) => handlers.onHover(toGame(event)));
  canvas.addEventListener('pointerdown', (event) => handlers.onClick(toGame(event)));
  window.addEventListener('keydown', (event) => {
    const key = event.key;
    if ([' ', 'Tab', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(key)) event.preventDefault();
    handlers.onKey(key);
  });
}

export function hit(box, point) {
  return point.x >= box.x && point.x <= box.x + box.w
    && point.y >= box.y && point.y <= box.y + box.h;
}
