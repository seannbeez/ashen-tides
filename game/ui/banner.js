// giant banners
export class Banner {
  constructor() {
    this.el = document.getElementById('giant-banner');
    this._timer = null;
  }
  show(text, sub = '') {
    if (!this.el) return;
    this.el.innerHTML = '<div class="giant-banner-text">' + text + '</div>' +
      (sub ? '<div class="giant-banner-sub">' + sub + '</div>' : '');
    this.el.classList.remove('hidden');
    this.el.classList.add('show');
    if (this._timer) clearTimeout(this._timer);
    this._timer = setTimeout(() => {
      this.el.classList.remove('show');
      this.el.classList.add('hidden');
    }, 3000);
  }
}
