// Геометрия экрана и отрисовка. Данные кривых и пересечения приходят из Python.
const clamp = (v, min, max) => Math.max(min, Math.min(max, v));

export function format(v, digits = 4) {
  if (v === null) return 'не определён';
  if (Math.abs(v) < 1e-13) return '0';
  const text = Math.abs(v) >= 1e8 || Math.abs(v) < 10 ** -digits
    ? v.toExponential(3) : String(Number(v.toFixed(digits)));
  return text.replaceAll('-', '−');
}

function tickStep(scale, width) {
  const size = (width < 520 ? 34 : 50) / scale;
  const base = 10 ** Math.floor(Math.log10(size));
  return [1, 2, 5, 10].find(n => n * base >= size) * base;
}

export class Plot {
  constructor(canvas, onChange) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.label = document.querySelector('#coordinates');
    this.change = onChange;
    this.options = {grid: true, axes: true, points: true};
    this.view = {x: 0, y: 0, scale: 60, width: 0, height: 0};
    this.rows = [];
    this.points = [];
    this.pointers = new Map();
    this.bind();
    new ResizeObserver(() => this.resize()).observe(canvas);
  }

  resize() {
    const {width, height} = this.canvas.getBoundingClientRect();
    if (!width || !height) return;
    const dpr = window.devicePixelRatio || 1;
    this.canvas.width = Math.round(width * dpr);
    this.canvas.height = Math.round(height * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.view.width = width;
    this.view.height = height;
    if (!this.moved) this.view.scale = this.initialScale();
    this.refresh();
  }

  initialScale() {
    const {width, height} = this.view;
    return Math.max(18, Math.min(width / 15.5, height / 10.5));
  }

  home() {
    this.moved = false;
    Object.assign(this.view, {x: 0, y: 0, scale: this.initialScale()});
    this.refresh();
  }

  refresh() {
    this.hover = null;
    this.view.x = clamp(this.view.x, -1e9, 1e9);
    this.view.y = clamp(this.view.y, -1e9, 1e9);
    this.paint();
    this.change();
  }

  zoom(factor, x = this.view.width / 2, y = this.view.height / 2) {
    const view = this.view;
    const next = clamp(view.scale * factor, .001, 1e6);
    view.x += (x - view.width / 2) * (1 / view.scale - 1 / next);
    view.y -= (y - view.height / 2) * (1 / view.scale - 1 / next);
    view.scale = next;
    this.moved = true;
    this.refresh();
  }

  pan(dx, dy) {
    this.view.x -= dx / this.view.scale;
    this.view.y += dy / this.view.scale;
    this.moved = true;
    this.refresh();
  }

  bind() {
    const canvas = this.canvas;
    canvas.addEventListener('wheel', e => {
      e.preventDefault();
      const delta = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY;
      this.zoom(Math.exp(clamp(-delta * .0015, -.55, .55)), e.offsetX, e.offsetY);
    }, {passive: false});
    canvas.onpointerdown = e => {
      if (e.button !== 0) return;
      canvas.setPointerCapture(e.pointerId);
      this.pointers.set(e.pointerId, [e.offsetX, e.offsetY]);
      canvas.style.cursor = 'grabbing';
    };
    canvas.onpointermove = e => {
      const {pointerId: id, offsetX: x, offsetY: y} = e;
      if (!this.pointers.has(id)) return this.pick(x, y);
      const [px, py] = this.pointers.get(id);
      this.pointers.set(id, [x, y]);
      if (this.pointers.size === 2) {
        const [, [bx, by]] = [...this.pointers].find(([key]) => key !== id);
        const distance = Math.hypot(px - bx, py - by);
        if (distance > 1) this.zoom(Math.hypot(x - bx, y - by) / distance, bx, by);
      } else this.pan(x - px, y - py);
    };
    canvas.onpointerup = canvas.onpointercancel = e => {
      this.pointers.delete(e.pointerId);
      canvas.style.cursor = 'crosshair';
      if (!this.pointers.size) this.pick(e.offsetX, e.offsetY);
    };
    canvas.onpointerleave = () => { this.hover = null; this.paint(); };
    canvas.onkeydown = e => {
      const shift = {ArrowLeft: [45, 0], ArrowRight: [-45, 0], ArrowUp: [0, 45], ArrowDown: [0, -45]};
      if (Object.hasOwn(shift, e.key)) this.pan(...shift[e.key]);
      else if (e.key === '+' || e.key === '=') this.zoom(1.35);
      else if (e.key === '-') this.zoom(1 / 1.35);
      else if (e.key === 'Home') this.home();
      else return;
      e.preventDefault();
    };
  }

  sx(x) { return (x - this.view.x) * this.view.scale + this.view.width / 2; }
  sy(y) { return (this.view.y - y) * this.view.scale + this.view.height / 2; }

  pick(px, py) {
    // Выбираем ближайшее место на отрезке, с приоритетом точек пересечения.
    let best = 100, target = null;
    const check = (x, y, color) => {
      const distance = (this.sx(x) - px) ** 2 + (this.sy(y) - py) ** 2;
      if (distance < best) {
        best = distance;
        target = {x, y, color};
      }
    };
    if (this.options.points) for (const [x, y] of this.points) check(x, y, '#364155');
    if (!target) for (const row of this.rows) {
      for (const [x, y] of row.dots || []) check(x, y, row.color);
      for (const path of row.paths || []) {
        if (path.length === 1) check(...path[0], row.color);
        for (let i = 1; i < path.length; i++) {
          const [x, y] = path[i - 1], [x2, y2] = path[i];
          const dx = this.sx(x2) - this.sx(x), dy = this.sy(y2) - this.sy(y);
          const t = clamp(((px - this.sx(x)) * dx + (py - this.sy(y)) * dy) /
                          (dx * dx + dy * dy || 1), 0, 1);
          check(x + t * (x2 - x), y + t * (y2 - y), row.color);
        }
      }
    }
    if (this.hover || target) {
      this.hover = target;
      this.paint();
    }
  }

  grid() {
    const {ctx: c, options, view} = this;
    const {width: w, height: h, scale} = view;
    const ox = this.sx(0), oy = this.sy(0), step = tickStep(scale, w);
    const decimals = Math.max(0, -Math.floor(Math.log10(step)));
    const unit = step * scale / 5;
    const ticks = (origin, size, visit) => {
      const first = Math.floor(-origin / unit);
      for (let j = 0; j < size / unit + 2; j++) {
        const n = first + j;
        visit(Math.round(origin + n * unit) + .5, n);
      }
    };
    if (options.grid) for (const major of [false, true]) {
      c.beginPath();
      c.lineWidth = 1;
      c.strokeStyle = major ? '#c4cbd5' : '#e9edf2';
      ticks(ox, w, (x, n) => {
        if ((n % 5 === 0) === major) { c.moveTo(x, 0); c.lineTo(x, h); }
      });
      ticks(oy, h, (y, n) => {
        if ((n % 5 === 0) === major) { c.moveTo(0, y); c.lineTo(w, y); }
      });
      c.stroke();
    }
    if (!options.axes) return;
    c.strokeStyle = c.fillStyle = '#3b4350';
    c.lineWidth = 1.65;
    c.beginPath();
    c.moveTo(0, oy); c.lineTo(w - 2, oy);
    c.moveTo(w - 10, oy - 4); c.lineTo(w - 2, oy); c.lineTo(w - 10, oy + 4);
    c.moveTo(ox, h); c.lineTo(ox, 2);
    c.moveTo(ox - 4, 10); c.lineTo(ox, 2); c.lineTo(ox + 4, 10);
    c.stroke();

    return () => this.labels(ticks, step, decimals, ox, oy, w, h);
  }

  labels(ticks, step, decimals, ox, oy, w, h) {
    const {ctx: c, view} = this;
    c.fillStyle = '#3b4350';
    c.font = w < 520 ? '12px Arial, sans-serif' : '14px Arial, sans-serif';
    c.textBaseline = 'middle';
    c.lineWidth = 3.5;
    c.strokeStyle = '#ffffffec';
    c.lineJoin = 'round';
    const label = (text, x, y) => { c.strokeText(text, x, y); c.fillText(text, x, y); };
    const xLabel = clamp(ox - 10, 33 + decimals * 7, w - 9);
    const yLabel = clamp(oy + 18, 12, h - 12);
    c.textAlign = 'center';
    const skipX = c.measureText(format(view.x, decimals)).width + 16 > step * view.scale ? 10 : 5;
    ticks(ox, w, (x, n) => {
      if (n && n % skipX === 0 && x > 9 && x < w - 29)
        label(format(n * step / 5, decimals), x, yLabel);
    });
    c.textAlign = 'right';
    ticks(oy, h, (y, n) => {
      if (n && n % 5 === 0 && y > 15 && y < h - 9)
        label(format(-n * step / 5, decimals), xLabel, y);
    });
    if (ox > 8 && ox < w && oy >= 0 && oy < h - 8) label('0', ox - 9, yLabel);
    c.font = 'italic 20px "Times New Roman", serif';
    if (oy >= 0 && oy < h) label('x', w - 12, oy + 18);
    if (ox >= 0 && ox < w) label('y', ox + 21, 17);
  }

  dot(x, y, color, radius, border = 1.5) {
    const c = this.ctx;
    c.beginPath();
    c.arc(this.sx(x), this.sy(y), radius, 0, Math.PI * 2);
    c.fillStyle = color;
    c.fill();
    c.lineWidth = border;
    c.strokeStyle = 'white';
    c.stroke();
  }

  trace(path) {
    const c = this.ctx;
    c.beginPath();
    for (const [x, y] of path)
      c.lineTo(clamp(this.sx(x), -1e6, 1e6), clamp(this.sy(y), -1e6, 1e6));
  }

  paint() {
    const {ctx: c, view, hover, label} = this;
    c.fillStyle = 'white';
    c.fillRect(0, 0, view.width, view.height);
    const drawLabels = this.grid();
    for (const row of this.rows) {
      c.fillStyle = c.strokeStyle = row.color;
      c.lineWidth = 2;
      for (const [a, b, n] of row.bars || []) {
        const rect = [this.sx(a), this.sy(n), (b - a) * view.scale, n * view.scale];
        c.globalAlpha = .28;
        c.fillRect(...rect);
        c.globalAlpha = 1;
        c.strokeRect(...rect);
      }
      const inequality = row.op && row.op !== '=';
      if (!inequality && !row.area) continue;
      const base = row.area ? this.sy(0) : row.op[0] === '>' ? 0 : view.height;
      c.globalAlpha = row.area ? .23 : .15;
      for (const path of row.area || row.paths || []) {
        this.trace(path);
        c.lineTo(this.sx(path.at(-1)[0]), base);
        c.lineTo(this.sx(path[0][0]), base);
        c.closePath();
        c.fill();
      }
      c.globalAlpha = 1;
    }
    c.lineJoin = c.lineCap = 'round';
    for (const row of this.rows) {
      c.strokeStyle = row.color;
      c.lineWidth = 3;
      if (row.op === '>' || row.op === '<') c.setLineDash([8, 7]);
      for (const path of row.paths || row.area || []) {
        if (path.length === 1) this.dot(...path[0], row.color, 4);
        else { this.trace(path); c.stroke(); }
      }
      c.setLineDash([]);
      for (const [x, y] of row.dots || []) this.dot(x, y, row.color, 5.7);
    }
    drawLabels?.();
    if (this.options.points) for (const [x, y] of this.points)
      this.dot(x, y, '#495264', 4.2, 1.4);
    label.hidden = !hover;
    if (hover) {
      this.dot(hover.x, hover.y, hover.color, 6.3, 2.2);
      const digits = Math.max(3, Math.ceil(Math.log10(view.scale)) + 1);
      label.textContent = '(' + format(hover.x, digits) + ', ' + format(hover.y, digits) + ')';
      label.style.left = clamp(this.sx(hover.x) + 12, 5, view.width - label.offsetWidth - 6) + 'px';
      label.style.top = clamp(this.sy(hover.y) - 48, 5, view.height - 44) + 'px';
    }
  }
}
