// Keyboard and mouse: held directions (last pressed wins), dash / soft-walk /
// dim modifiers, tool keys, screen shortcuts, click-to-path on the maze and
// button clicks on screens, plus swipe steering for touch. The engine reads a
// plain input snapshot each tick; discrete actions go through callbacks.

const KEY_DIRS = {
  ArrowUp: 0, KeyW: 0, ArrowRight: 1, KeyD: 1, ArrowDown: 2, KeyS: 2, ArrowLeft: 3, KeyA: 3,
};

export function createInput(canvas, handlers) {
  const held = [];
  const input = { dir: null, dirPressed: false, dash: false, soft: false };
  let touchStart = null;

  const refresh = () => {
    input.dir = held.length ? held[held.length - 1] : null;
  };

  window.addEventListener('keydown', (event) => {
    if (event.repeat && KEY_DIRS[event.code] !== undefined) { event.preventDefault(); return; }
    handlers.onAnyKey?.(event);
    if (handlers.isTypingSeed?.()) {
      if (/^Digit[0-9]$/.test(event.code)) handlers.onSeedDigit(event.code.slice(5));
      else if (event.code === 'Backspace') handlers.onSeedDigit(null);
      else if (event.code === 'Enter') handlers.onAction('grow');
      else if (event.code === 'Escape') handlers.onAction('back');
      event.preventDefault();
      return;
    }
    const dir = KEY_DIRS[event.code];
    if (dir !== undefined) {
      if (!held.includes(dir)) held.push(dir);
      input.dirPressed = true;
      refresh();
      event.preventDefault();
      return;
    }
    if (event.code === 'ShiftLeft' || event.code === 'ShiftRight') input.dash = true;
    if (event.code === 'KeyC') input.soft = true;
    const actions = {
      Space: 'tool', KeyQ: 'toolPrev', KeyE: 'toolNext', KeyF: 'dim',
      KeyP: 'pause', Escape: 'escape', KeyR: 'restart', KeyM: 'mute',
      Enter: 'confirm', KeyH: 'help',
    };
    if (actions[event.code]) {
      handlers.onAction(actions[event.code]);
      event.preventDefault();
    }
    if (/^Digit[1-9]$/.test(event.code)) handlers.onAction('levelKey', Number(event.code.slice(5)));
    if (event.code === 'Digit0') handlers.onAction('levelKey', 10);
    if (event.code === 'Minus') handlers.onAction('levelKey', 11);
    if (event.code === 'Equal') handlers.onAction('levelKey', 12);
  });

  window.addEventListener('keyup', (event) => {
    const dir = KEY_DIRS[event.code];
    if (dir !== undefined) {
      const i = held.indexOf(dir);
      if (i >= 0) held.splice(i, 1);
      refresh();
    }
    if (event.code === 'ShiftLeft' || event.code === 'ShiftRight') input.dash = false;
    if (event.code === 'KeyC') input.soft = false;
  });
  window.addEventListener('blur', () => { held.length = 0; input.dash = false; input.soft = false; refresh(); });

  const toView = (event) => {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * 1280,
      y: ((event.clientY - rect.top) / rect.height) * 720,
    };
  };
  canvas.addEventListener('pointerdown', (event) => {
    handlers.onAnyKey?.(event);
    touchStart = { ...toView(event), t: performance.now() };
  });
  canvas.addEventListener('pointerup', (event) => {
    if (!touchStart) return;
    const end = toView(event);
    const dx = end.x - touchStart.x, dy = end.y - touchStart.y;
    touchStart = null;
    if (Math.hypot(dx, dy) > 42) {
      const dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 1 : 3) : (dy > 0 ? 2 : 0);
      handlers.onSwipe?.(dir);
      return;
    }
    handlers.onClick(end.x, end.y);
  });

  return {
    snapshot() {
      const snap = { ...input };
      input.dirPressed = false;
      return snap;
    },
    clearPathKeys() { held.length = 0; refresh(); },
  };
}
