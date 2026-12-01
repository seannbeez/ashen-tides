// camera + worldToScreen
export class Camera {
  constructor(viewWidth, viewHeight, worldWidth, worldHeight) {
    this.viewWidth = viewWidth;
    this.viewHeight = viewHeight;
    this.worldWidth = worldWidth;
    this.worldHeight = worldHeight;
    this.x = 0;
    this.y = 0;
    this.smoothing = 6; // higher = snappier follow
    this.shakeTime = 0;
    this.shakeDuration = 0;
    this.shakePower = 0;
    this._shakeSeed = 0;
    this._shakeX = 0;
    this._shakeY = 0;
  }
  resize(viewWidth, viewHeight) {
    this.viewWidth = viewWidth;
    this.viewHeight = viewHeight;
    this.clamp();
  }
  snapTo(wx, wy) {
    this.x = wx - this.viewWidth / 2;
    this.y = wy - this.viewHeight / 2;
    this.clamp();
  }
  follow(wx, wy, vx, vy, dt) {
    const lead = 0.25;
    const tx = wx + (vx || 0) * lead - this.viewWidth / 2;
    const ty = wy + (vy || 0) * lead - this.viewHeight / 2;
    const k = 1 - Math.exp(-this.smoothing * dt);
    this.x += (tx - this.x) * k;
    this.y += (ty - this.y) * k;
    this.clamp();
  }
  clamp() {
    const maxX = Math.max(0, this.worldWidth - this.viewWidth);
    const maxY = Math.max(0, this.worldHeight - this.viewHeight);
    this.x = Math.min(Math.max(this.x, 0), maxX);
    this.y = Math.min(Math.max(this.y, 0), maxY);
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
    return { x: sx + this.x - s.x, y: sy + this.y - s.y };
  }
  visible(wx, wy, w, h) {
    return wx + w >= this.x && wx <= this.x + this.viewWidth &&
      wy + h >= this.y && wy <= this.y + this.viewHeight;
  }
}
