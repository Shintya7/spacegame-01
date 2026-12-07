// Emberlight — keyboard and mouse.
// One job: turn raw DOM events into a small state object the game loop
// reads (held keys, just-pressed keys, mouse position and clicks).

export function makeInput() {
  return {
    keys: new Set(), // currently held, by code
    pressed: new Set(), // pressed since the last consume, by code
    mouse: { x: 0, y: 0, inside: false },
    clicked: null, // {x, y} of the last click, consumed by the loop
  };
}

export function attachInput(input, canvas) {
  const down = (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
      e.preventDefault();
    }
    if (!e.repeat) input.pressed.add(e.code);
    input.keys.add(e.code);
  };
  const up = (e) => input.keys.delete(e.code);
  window.addEventListener('keydown', down);
  window.addEventListener('keyup', up);
  window.addEventListener('blur', () => input.keys.clear());

  canvas.addEventListener('mousemove', (e) => {
    const r = canvas.getBoundingClientRect();
    input.mouse.x = e.clientX - r.left;
    input.mouse.y = e.clientY - r.top;
    input.mouse.inside = true;
  });
  canvas.addEventListener('mouseleave', () => { input.mouse.inside = false; });
  canvas.addEventListener('click', (e) => {
    const r = canvas.getBoundingClientRect();
    input.clicked = { x: e.clientX - r.left, y: e.clientY - r.top };
  });
}

// Was this key pressed since the last frame? Consumes it.
export function wasPressed(input, code) {
  if (input.pressed.has(code)) {
    input.pressed.delete(code);
    return true;
  }
  return false;
}

export function endFrame(input) {
  input.pressed.clear();
  input.clicked = null;
}

// Thrust direction from held keys, or null when no thrust key is held.
export function thrustDirection(input) {
  let x = 0;
  let y = 0;
  if (input.keys.has('KeyA') || input.keys.has('ArrowLeft')) x -= 1;
  if (input.keys.has('KeyD') || input.keys.has('ArrowRight')) x += 1;
  if (input.keys.has('KeyW') || input.keys.has('ArrowUp')) y -= 1;
  if (input.keys.has('KeyS') || input.keys.has('ArrowDown')) y += 1;
  if (x === 0 && y === 0) return null;
  return Math.atan2(y, x);
}
