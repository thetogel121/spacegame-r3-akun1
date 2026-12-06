// Keyboard and mouse: WASD/arrows fly, E or Space grapples, Q or click scans,
// R releases a tow, Enter/click starts and restarts. One handler feeds both
// real input and the scripted playtest hook.
export function createInput(canvas, hooks) {
  const input = {
    left: false, right: false, thrust: false, brake: false,
    mouseX: 0, mouseY: 0, clicked: null,
  };
  const keymap = {
    KeyA: 'left', ArrowLeft: 'left',
    KeyD: 'right', ArrowRight: 'right',
    KeyW: 'thrust', ArrowUp: 'thrust',
    KeyS: 'brake', ArrowDown: 'brake',
  };
  function press(code, down) {
    if (keymap[code] !== undefined) input[keymap[code]] = down;
    if (down && (code === 'KeyE' || code === 'Space')) hooks.onGrapple();
    if (down && code === 'KeyQ') hooks.onScan();
    if (down && code === 'KeyR') hooks.onRelease();
    if (down && (code === 'Enter' || code === 'Space')) hooks.onConfirm();
  }
  window.addEventListener('keydown', (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
    hooks.onFirstInput();
    press(e.code, true);
  });
  window.addEventListener('keyup', (e) => press(e.code, false));
  canvas.addEventListener('mousemove', (e) => {
    const r = canvas.getBoundingClientRect();
    input.mouseX = (e.clientX - r.left) * (canvas.width / r.width);
    input.mouseY = (e.clientY - r.top) * (canvas.height / r.height);
  });
  canvas.addEventListener('click', (e) => {
    const r = canvas.getBoundingClientRect();
    const x = (e.clientX - r.left) * (canvas.width / r.width);
    const y = (e.clientY - r.top) * (canvas.height / r.height);
    hooks.onFirstInput();
    hooks.onClick(x, y);
  });
  return {
    input,
    // Scripted playtests drive the same handler real keys use.
    press,
    setMouse(x, y) { input.mouseX = x; input.mouseY = y; },
  };
}
