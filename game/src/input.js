// Emberline — mouse and keyboard, translated into game intents.
// The canvas is fixed at 1280x720 and scaled by CSS, so pointer positions
// are mapped back into game coordinates here.

import { W, H, tileAtPixel } from "./canvas-helpers.js";

export function attachInput(canvas, handlers) {
  function toGame(ev) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((ev.clientX - rect.left) / rect.width) * W,
      y: ((ev.clientY - rect.top) / rect.height) * H,
    };
  }
  canvas.addEventListener("mousemove", (ev) => {
    const p = toGame(ev);
    handlers.onMove(p.x, p.y, tileAtPixel(p.x, p.y));
  });
  canvas.addEventListener("click", (ev) => {
    const p = toGame(ev);
    handlers.onClick(p.x, p.y, tileAtPixel(p.x, p.y));
  });
  canvas.addEventListener("contextmenu", (ev) => {
    ev.preventDefault();
    handlers.onCancel();
  });
  window.addEventListener("keydown", (ev) => {
    const key = ev.key.toLowerCase();
    if (["arrowup", "arrowdown", "arrowleft", "arrowright", " "].includes(key)) ev.preventDefault();
    handlers.onKey(key, ev);
  });
}

export function fitCanvas(canvas) {
  function fit() {
    const scale = Math.min(window.innerWidth / W, window.innerHeight / H);
    canvas.style.width = Math.floor(W * scale) + "px";
    canvas.style.height = Math.floor(H * scale) + "px";
  }
  window.addEventListener("resize", fit);
  fit();
}
