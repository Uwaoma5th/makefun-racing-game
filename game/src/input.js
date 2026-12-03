// Keyboard and mouse: arrows or WASD to drive, Enter or a click to start,
// R to race again. One object holds what the game reads each frame.
export function makeInput(canvas) {
  const keys = new Set();
  const input = {
    throttle: 0,
    steer: 0,
    pressed: new Set(),
    clicked: null,
    update() {
      const up = keys.has('ArrowUp') || keys.has('KeyW');
      const down = keys.has('ArrowDown') || keys.has('KeyS');
      const left = keys.has('ArrowLeft') || keys.has('KeyA');
      const right = keys.has('ArrowRight') || keys.has('KeyD');
      this.throttle = up ? 1 : down ? -1 : 0;
      this.steer = (left ? -1 : 0) + (right ? 1 : 0);
    },
  };
  window.addEventListener('keydown', (event) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) {
      event.preventDefault();
    }
    if (!event.repeat) input.pressed.add(event.code);
    keys.add(event.code);
    input.update();
  });
  window.addEventListener('keyup', (event) => {
    keys.delete(event.code);
    input.update();
  });
  canvas.addEventListener('pointerdown', (event) => {
    const rect = canvas.getBoundingClientRect();
    input.clicked = {
      x: (event.clientX - rect.left) * (canvas.width / rect.width),
      y: (event.clientY - rect.top) * (canvas.height / rect.height),
    };
  });
  return input;
}

/** A button the player can click or trigger with Enter. */
export function makeButton(x, y, w, h, label) {
  return {
    x, y, w, h, label,
    hit(px, py) {
      return px >= x && px <= x + w && py >= y && py <= y + h;
    },
  };
}
