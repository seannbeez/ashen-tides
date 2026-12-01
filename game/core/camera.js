// camera + worldToScreen
export class Camera {
  constructor(viewWidth, viewHeight, worldWidth, worldHeight) {
    this.viewWidth = viewWidth;
    this.viewHeight = viewHeight;
    this.worldWidth = worldWidth;
    this.worldHeight = worldHeight;
    this.x = 0;
    this.y = 0;
    this.zoom = 1; // screenshot zoom-out (0.85); 1 = normal play
    this.smoothing = 6; // higher = snappier follow
    this.shakeTime = 0;
    this.shakeDuration = 0;
    this.shakePower = 0;
    this._shakeSeed = 0;
    this._shakeX = 0;
    this._shakeY = 0;
  }
  viewW() { return this.viewWidth / this.zoom; }
  viewH() { return this.viewHeight / this.zoom; }
  resize(viewWidth, viewHeight) {
    this.viewWidth = viewWidth;
    this.viewHeight = viewHeight;
    this.clamp();
  }
  snapTo(wx, wy) {
    this.x = wx - this.viewW() / 2;
    this.y = wy - this.viewH() / 2;
    this.clamp();
  }
  follow(wx, wy, vx, vy, dt) {
    const lead = 0.25;
    const tx = wx + (vx || 0) * lead - this.viewW() / 2;
    const ty = wy + (vy || 0) * lead - this.viewH() / 2;
    const k = 1 - Math.exp(-this.smoothing * dt);
    this.x += (tx - this.x) * k;
    this.y += (ty - this.y) * k;
    this.clamp();
  }
  clamp() {
    const maxX = Math.max(0, this.worldWidth - this.viewW());
    const maxY = Math.max(0, this.worldHeight - this.viewH());
    this.x = Math.min(Math.max(this.x, 0), maxX);
    this.y = Math.min(Math.max(this.y, 0), maxY);
  }
  zoomIn(ctx) {
    if (this.zoom === 1) return;
    const w = this.viewWidth, h = this.viewHeight;
    ctx.save();
    ctx.translate(w / 2, h / 2);
    ctx.scale(this.zoom, this.zoom);
    ctx.translate(-w / 2, -h / 2);
  }
  zoomOut(ctx) {
    if (this.zoom !== 1) ctx.restore();
  }
  shake(power, duration) {
    this.shakePower = Math.max(this.shakePower, power);
    this.shakeDuration = Math.max(this.shakeDuration, duration);
    this.shakeTime = Math.max(this.shakeTime, duration);
  }
  shakeOffset() {
    return { x: this._shakeX, y: this._shakeY };
  }
  update(dt) {
    if (this.shakeTime > 0) {
      this.shakeTime -= dt;
      const t = Math.max(0, this.shakeTime / this.shakeDuration);
      const p = this.shakePower * t * t;
      this._shakeSeed += 1;
      const a = this._shakeSeed * 2.39996; // golden angle steps
      this._shakeX = Math.cos(a) * p;
      this._shakeY = Math.sin(a * 1.7) * p;
    } else {
      this.shakePower = 0;
      this.shakeDuration = 0;
      this._shakeX = 0;
      this._shakeY = 0;
    }
  }
  worldToScreen(wx, wy) {
    const s = this.shakeOffset();
    return { x: wx - this.x + s.x, y: wy - this.y + s.y };
  }
  screenToWorld(sx, sy) {
    const s = this.shakeOffset();
    const cx = this.viewWidth / 2, cy = this.viewHeight / 2;
    return { x: this.x + cx + (sx - cx) / this.zoom - s.x, y: this.y + cy + (sy - cy) / this.zoom - s.y };
  }
  visible(wx, wy, w, h) {
    return wx + w >= this.x && wx <= this.x + this.viewW() &&
      wy + h >= this.y && wy <= this.y + this.viewH();
  }
}
