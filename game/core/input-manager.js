// keyboard + mouse input
export const DEFAULT_BINDINGS = Object.freeze({
  up: ['KeyW', 'ArrowUp'],
  down: ['KeyS', 'ArrowDown'],
  left: ['KeyA', 'ArrowLeft'],
  right: ['KeyD', 'ArrowRight'],
  run: ['ShiftLeft', 'ShiftRight'],
  dodge: ['Space'],
  interact: ['KeyE'],
  craft: ['KeyC'],
  build: ['KeyB'],
  inventory: ['KeyI'],
  map: ['KeyM'],
  journal: ['KeyJ'],
  use: ['KeyF'],
  drop: ['KeyQ'],
  pause: ['Escape'],
  hotbar1: ['Digit1'],
  hotbar2: ['Digit2'],
  hotbar3: ['Digit3'],
  hotbar4: ['Digit4'],
  hotbar5: ['Digit5'],
  hotbar6: ['Digit6'],
  hotbar7: ['Digit7'],
  hotbar8: ['Digit8'],
});
export function rebind(bindings, action, code) {
  if (!bindings[action]) return false;
  for (const key of Object.keys(bindings)) {
    if (key !== action && bindings[key].includes(code)) return false;
  }
  bindings[action] = [code];
  return true;
}
export class InputManager {
  constructor(canvas) {
    this.canvas = canvas;
    this.bindings = {};
    for (const k of Object.keys(DEFAULT_BINDINGS)) this.bindings[k] = [...DEFAULT_BINDINGS[k]];
    this.held = new Set(); // action names currently held
    this.pressed = new Set(); // actions pressed since last consume (edge)
    this.mouse = { x: 0, y: 0, worldX: 0, worldY: 0, down: false, clicked: false };
    this._onKeyDown = (e) => this._key(e, true);
    this._onKeyUp = (e) => this._key(e, false);
    this._onMouseMove = (e) => {
      const r = this.canvas.getBoundingClientRect();
      this.mouse.x = e.clientX - r.left;
      this.mouse.y = e.clientY - r.top;
    };
    this._onMouseDown = (e) => {
      if (e.button === 0) { this.mouse.down = true; this.mouse.clicked = true; }
    };
    this._onMouseUp = (e) => {
      if (e.button === 0) this.mouse.down = false;
    };
    this._onBlur = () => { this.held.clear(); this.mouse.down = false; };
  }
  init() {
    window.addEventListener('keydown', this._onKeyDown);
    window.addEventListener('keyup', this._onKeyUp);
    window.addEventListener('mousemove', this._onMouseMove);
    window.addEventListener('mousedown', this._onMouseDown);
    window.addEventListener('mouseup', this._onMouseUp);
    window.addEventListener('blur', this._onBlur);
    window.addEventListener('keydown', (e) => {
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
    });
  }
  _actionFor(code) {
    for (const [action, codes] of Object.entries(this.bindings)) {
      if (codes.includes(code)) return action;
    }
    return null;
  }
  _key(e, down) {
    const action = this._actionFor(e.code);
    if (!action) return;
    if (down) {
      if (!this.held.has(action)) this.pressed.add(action);
      this.held.add(action);
    } else {
      this.held.delete(action);
    }
  }
  isHeld(action) { return this.held.has(action); }
  wasPressed(action) {
    if (this.pressed.has(action)) { this.pressed.delete(action); return true; }
    return false;
  }
  moveVector() {
    let x = 0;
    let y = 0;
    if (this.isHeld('left')) x -= 1;
    if (this.isHeld('right')) x += 1;
    if (this.isHeld('up')) y -= 1;
    if (this.isHeld('down')) y += 1;
    if (x !== 0 && y !== 0) { x *= Math.SQRT1_2; y *= Math.SQRT1_2; }
    return { x, y };
  }
  endFrame() {
    this.pressed.clear();
    this.mouse.clicked = false;
  }
}
