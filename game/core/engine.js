// rAF loop + module registry
export const FIXED_STEP = 1 / 60;
export class Engine {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.modules = [];
    this.running = false;
    this.paused = false;
    this.timeScale = 1;
    this.accumulator = 0;
    this.lastTime = 0;
    this.rafId = 0;
    this.fps = 0;
    this._frames = 0;
    this._fpsTime = 0;
    this.width = 0;
    this.height = 0;
    this.dpr = 1;
    this.onResize = null;
    this._boundResize = () => this.resize();
    this._boundLoop = (t) => this._loop(t);
  }
  register(module) {
    if (module && typeof module === 'object') this.modules.push(module);
    return this;
  }
  init(state) {
    this.resize();
    window.addEventListener('resize', this._boundResize);
    for (const m of this.modules) if (typeof m.init === 'function') m.init(state, this);
  }
  resize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.width = w;
    this.height = h;
    this.canvas.width = Math.round(w * this.dpr);
    this.canvas.height = Math.round(h * this.dpr);
    this.canvas.style.width = w + 'px';
    this.canvas.style.height = h + 'px';
    if (typeof this.onResize === 'function') this.onResize(w, h, this.dpr);
  }
  start() {
    if (this.running) return;
    this.running = true;
    this.lastTime = performance.now();
    this.rafId = requestAnimationFrame(this._boundLoop);
  }
  stop() {
    this.running = false;
    cancelAnimationFrame(this.rafId);
    window.removeEventListener('resize', this._boundResize);
  }
  setPaused(paused) {
    this.paused = !!paused;
    if (!this.paused) this.lastTime = performance.now();
  }
  setTimeScale(scale) {
    this.timeScale = Math.max(0, Math.min(4, scale || 0));
  }
  _loop(now) {
    if (!this.running) return;
    this.rafId = requestAnimationFrame(this._boundLoop);
    let frame = (now - this.lastTime) / 1000;
    this.lastTime = now;
    if (frame > 0.25) frame = 0.25; // tab was hidden: never spiral
    this._frames++;
    this._fpsTime += frame;
    if (this._fpsTime >= 1) {
      this.fps = Math.round(this._frames / this._fpsTime);
      this._frames = 0;
      this._fpsTime = 0;
    }
    if (this.paused) {
      for (const m of this.modules) {
        if (m.updateWhenPaused && typeof m.update === 'function') {
          try { m.update(frame); } catch (e) { console.error('[engine] update failed:', e); }
        }
      }
    } else {
      this.accumulator += frame * this.timeScale;
      let steps = 0;
      while (this.accumulator >= FIXED_STEP && steps < 5) {
        for (const m of this.modules) {
          if (typeof m.update === 'function') {
            try { m.update(FIXED_STEP); } catch (e) { console.error('[engine] update failed:', e); }
          }
        }
        this.accumulator -= FIXED_STEP;
        steps++;
      }
      if (steps === 5) this.accumulator = 0; // drop backlog, stay responsive
    }
    const alpha = this.paused ? 0 : this.accumulator / FIXED_STEP;
    const ctx = this.ctx;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    for (const m of this.modules) {
      if (typeof m.render === 'function') {
        try { m.render(ctx, alpha); } catch (e) { console.error('[engine] render failed:', e); }
      }
    }
  }
}
