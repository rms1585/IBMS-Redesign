import { formatCount } from '../demo/format';
import { tr } from '../i18n/LanguageContext';
import bangladesh from '../assets/live-map/bangladesh-sat.jpg';
import benapole from '../assets/live-map/benapole-sat-day.jpg';
import benapoleWide from '../assets/live-map/benapole-wide-day.jpg';
import region from '../assets/live-map/region-sat.jpg';
import { OUTLINE, PORT_POSITION } from './bangladesh';
import { hhmm, now } from './clock';
import { ROAD } from './site';
import { countTrucks, isQueued, needsAttention, PORT_CODES, positionOf, roadBetween, statusOf, travelled, world } from './trucks';
import { duration, say, stopName } from './wording';

const FONT = '"Public Sans Variable", "Public Sans", system-ui, sans-serif';
const TURN = Math.PI * 2;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const overlaps = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
const grow = (b, by) => ({ x: b.x - by, y: b.y - by, w: b.w + by * 2, h: b.h + by * 2 });

// Satellite pictures, kept with the app. Benapole is turned so the real road through the port runs along the drawn
// main road; `origin` is the zero line on that road, in the picture's pixels at `scale`. The wide picture is a coarser
// one of the country around it, drawn underneath so the ground never runs out.
const PICTURE = {
  BEN: { src: benapole, w: 1536, h: 1280, origin: [480, 795], degrees: 20.5, metres: 2.198, wide: { src: benapoleWide, x: -1280, y: -1280, size: 4096 } },
};
export const hasPicture = (code) => Boolean(PICTURE[code]);
const COUNTRY = { x: -15, y: -15, w: 520, h: 690 };
const REGION = { x: -800, y: -300, w: 2100, h: 1300 };
const project = ([lon, lat]) => ({ x: (lon - 88) * 101.9, y: (26.7 - lat) * 110.6 });

const pictures = {};
function picture(src) {
  if (!pictures[src]) { pictures[src] = new Image(); pictures[src].src = src; }
  const image = pictures[src];
  return image.complete && image.naturalWidth ? image : null;
}

// Short names for the pills on the map.
const SHORT = {
  hold: 'Holding area', ts: 'Transshipment', ett: 'Empty trucks', xhold: 'Export holding', customs: 'Customs', fy: 'Across the border', stone: 'Stone yard',
  bgate: 'Border gate', igate: 'Inland gate', wbI: 'Weighbridges', wbX: 'Weighbridges', sheds: 'At the sheds', road: 'On the road',
};
const YARDS = ['hold', 'ts', 'ett', 'xhold', 'customs', 'fy', 'stone'];
const POINTS = ['bgate', 'wbI', 'sheds', 'wbX', 'igate', 'road'];
const PARKING = ['hold', 'ts', 'ett', 'xhold', 'fy', 'stone'];

export const FILTERS = [
  { value: 'all', label: 'All trucks', test: () => true },
  { value: 'imp', label: 'Import', test: (k) => k.kind === 'imp' },
  { value: 'exp', label: 'Export', test: (k) => k.kind === 'exp' },
  { value: 'stone', label: 'Stone', test: (k) => k.kind === 'stone' },
  { value: 'foreign', label: 'Foreign', test: (k) => k.foreign },
  { value: 'local', label: 'Local', test: (k) => !k.foreign },
  { value: 'late', label: 'Waiting too long', test: (k) => needsAttention(statusOf(k)) },
];
const tests = Object.fromEntries(FILTERS.map((f) => [f.value, f.test]));
const worst = (entries) => (entries.some((e) => e.status === 'blocked') ? 'blocked' : entries.some((e) => e.status === 'over') ? 'over' : null);
const reduceMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

// The live map itself, drawn on a canvas: one port's site plan with its trucks, or all ports on the country.
// `settings` is replaced by the screen on every change: { port (a code, or null for all ports), colours, picture,
// gps, filter, truck (the selected one), follow, highlight, unit (text and symbol size), still (nothing pulses) }.
// `on` tells the screen what happened: pick(thing), hover(thing, x, y), let go of following, replay ended.
export default class MapView {
  constructor(canvas, settings, on) {
    Object.assign(this, { canvas, settings, on, c: canvas.getContext('2d'), w: 0, h: 0, scale: 1, ox: 0, oy: 0, fit: 1, things: [], taken: [], pointers: new Map() });
    this.handlers = {
      wheel: (e) => { e.preventDefault(); const p = this.at(e); this.zoomAt(p.x, p.y, 1.0016 ** -e.deltaY); },
      pointerdown: (e) => this.press(e),
      pointermove: (e) => this.move(e),
      pointerup: (e) => this.release(e),
      pointercancel: (e) => this.pointers.delete(e.pointerId),
      pointerleave: () => on.hover(null),
      dblclick: (e) => { const p = this.at(e); this.zoomAt(p.x, p.y, 2); },
    };
    Object.entries(this.handlers).forEach(([type, run]) => canvas.addEventListener(type, run, { passive: type !== 'wheel' }));
    const frame = () => { this.raf = requestAnimationFrame(frame); this.draw(); };
    frame();
  }

  destroy() {
    cancelAnimationFrame(this.raf);
    Object.entries(this.handlers).forEach(([type, run]) => this.canvas.removeEventListener(type, run));
  }

  get port() { return this.settings.port ? world.ports[this.settings.port] : null; }

  // ---------- the view ----------
  // The TV screen draws the page scaled, so the size on the page and on the glass differ: `glass` is the ratio.
  resize() {
    const { clientWidth: w, clientHeight: h } = this.canvas;
    this.glass = this.canvas.getBoundingClientRect().width / (w || 1) || 1;
    const dots = (window.devicePixelRatio || 1) * this.glass;
    if (w === this.w && h === this.h && Math.abs(dots - this.dots) < 0.01) return;
    Object.assign(this, { w, h, dots, overlaysAt: 0 });
    this.canvas.width = Math.round(w * dots);
    this.canvas.height = Math.round(h * dots);
    this.home(true);
  }

  bounds() { return this.port ? this.port.site.bounds : COUNTRY; }

  // The opening view: the port from the zero line to the inland gate. Yards further out keep a marker at the edge.
  home(instant) {
    const pad = 20;
    const all = this.bounds();
    this.fit = Math.min((this.w - pad * 2) / all.w, (this.h - pad * 2) / all.h);
    if (!this.port) { this.show(COUNTRY, pad, instant); return; }
    const { site } = this.port;
    this.show({ x: site.borderX - 150, y: site.port.y - 24, w: site.inlandX - site.borderX + 340, h: site.port.h + 48 }, 14, instant);
  }

  show(box, pad = 30, instant = false) {
    const scale = Math.min((this.w - pad * 2) / box.w, (this.h - pad * 2) / box.h);
    this.flyTo(box.x + box.w / 2, box.y + box.h / 2, scale, instant);
  }

  flyTo(x, y, scale, instant = false) {
    const to = { scale, ox: this.w / 2 - x * scale, oy: this.h / 2 - y * scale };
    if (instant || reduceMotion()) { Object.assign(this, to); this.flight = null; return; }
    this.flight = { to, from: { scale: this.scale, ox: this.ox, oy: this.oy }, started: performance.now() };
  }

  fly() {
    if (!this.flight) return;
    const { from, to, started } = this.flight;
    const k = clamp((performance.now() - started) / 700, 0, 1);
    const eased = k < 0.5 ? 2 * k * k : 1 - (2 - 2 * k) ** 2 / 2;
    ['scale', 'ox', 'oy'].forEach((key) => { this[key] = from[key] + (to[key] - from[key]) * eased; });
    if (k === 1) this.flight = null;
  }

  zoomAt(x, y, by) {
    const scale = clamp(this.scale * by, this.fit * 0.8, this.fit * (this.port ? 10 : 8));
    this.ox = x - ((x - this.ox) * scale) / this.scale;
    this.oy = y - ((y - this.oy) * scale) / this.scale;
    this.scale = scale;
    this.flight = null;
  }

  zoom(by) { this.zoomAt(this.w / 2, this.h / 2, by); }

  pan(dx, dy) { this.flight = null; this.ox += dx; this.oy += dy; this.on.letGo(); }

  // Keeps the ground on screen.
  hold() {
    const b = grow(this.bounds(), this.port ? 500 : 150);
    const centre = (offset, size, from, length) => {
      const seen = size / this.scale;
      return seen >= length ? from + length / 2 : clamp(-offset / this.scale + seen / 2, from + seen / 2, from + length - seen / 2);
    };
    this.ox = this.w / 2 - centre(this.ox, this.w, b.x, b.w) * this.scale;
    this.oy = this.h / 2 - centre(this.oy, this.h, b.y, b.h) * this.scale;
  }

  showTruck(truck) { const p = positionOf(truck); this.flyTo(p.x, p.y, Math.max(this.scale, this.fit * 3.4)); }

  showPlace(key) {
    const look = this.port?.site.clusters[key]?.look;
    if (look) this.show(look); else this.home();
  }

  showJourney(truck) {
    const points = travelled(truck, truck.done ?? now());
    if (truck.moving) points.push(...roadBetween(truck, 0, truck.length));
    const xs = points.map((p) => p.x);
    const ys = points.map((p) => p.y);
    const [x, y] = [Math.min(...xs) - 40, Math.min(...ys) - 60];
    this.show({ x, y, w: Math.max(160, Math.max(...xs) + 40 - x), h: Math.max(140, Math.max(...ys) + 60 - y) }, 60);
  }

  // ---------- pointer ----------
  at(e) {
    const r = this.canvas.getBoundingClientRect();
    return { x: (e.clientX - r.left) / this.glass, y: (e.clientY - r.top) / this.glass };
  }

  press(e) {
    this.canvas.setPointerCapture(e.pointerId);
    this.pointers.set(e.pointerId, this.at(e));
    this.dragged = this.pointers.size > 1;
  }

  move(e) {
    const p = this.at(e);
    const before = this.pointers.get(e.pointerId);
    if (!before) {
      const thing = this.thingAt(p);
      this.canvas.style.cursor = thing ? 'pointer' : 'grab';
      this.on.hover(thing, p.x, p.y);
      return;
    }
    if (this.pointers.size === 2) {
      const other = [...this.pointers.entries()].find(([id]) => id !== e.pointerId)[1];
      this.zoomAt((p.x + other.x) / 2, (p.y + other.y) / 2, Math.hypot(p.x - other.x, p.y - other.y) / (Math.hypot(before.x - other.x, before.y - other.y) || 1));
    } else {
      // A small wobble while clicking is not a drag.
      if (!this.dragged && Math.hypot(p.x - before.x, p.y - before.y) < 4) return;
      if (!this.dragged) this.on.hover(null);
      this.dragged = true;
      this.pan(p.x - before.x, p.y - before.y);
    }
    this.pointers.set(e.pointerId, p);
  }

  release(e) {
    const wasPressed = this.pointers.delete(e.pointerId);
    if (!wasPressed || this.dragged) return;
    const thing = this.thingAt(this.at(e));
    if (thing) { this.on.hover(null); this.on.pick(thing); }
  }

  thingAt({ x, y }) {
    return this.things.findLast((k) => (k.r ? Math.hypot(k.x - x, k.y - y) <= k.r : Math.abs(k.x - x) <= k.w / 2 && Math.abs(k.y - y) <= k.h / 2)) ?? null;
  }

  boxThing(thing, b) { this.things.push({ ...thing, x: b.x + b.w / 2, y: b.y + b.h / 2, w: b.w, h: b.h }); }

  // ---------- drawing helpers ----------
  sx(x) { return this.ox + x * this.scale; }

  sy(y) { return this.oy + y * this.scale; }

  onGround() { const s = this.scale * this.dots; this.c.setTransform(s, 0, 0, s, this.ox * this.dots, this.oy * this.dots); }

  onScreen() { this.c.setTransform(this.dots, 0, 0, this.dots, 0, 0); }

  // A world box as a screen box.
  toScreen(b) { return { x: this.sx(b.x), y: this.sy(b.y), w: b.w * this.scale, h: b.h * this.scale }; }

  box(b, radius) { this.c.beginPath(); this.c.roundRect(b.x, b.y, b.w, b.h, radius); }

  circle(x, y, r) { this.c.beginPath(); this.c.arc(x, y, r, 0, TURN); }

  line(points, place = (p) => [p.x, p.y]) {
    this.c.beginPath();
    points.forEach((p, i) => this.c[i ? 'lineTo' : 'moveTo'](...place(p)));
  }

  onMap = (p) => [this.sx(p.x), this.sy(p.y)];

  measure(text, size, weight) { this.c.font = `${weight} ${size}px ${FONT}`; return this.c.measureText(text).width; }

  text(text, x, y, size, colour, { weight = 700, align = 'center', halo } = {}) {
    const { c } = this;
    Object.assign(c, { font: `${weight} ${size}px ${FONT}`, textAlign: align, textBaseline: 'middle' });
    if (halo) { Object.assign(c, { lineWidth: 3.5, strokeStyle: halo, lineJoin: 'round' }); c.strokeText(text, x, y); }
    c.fillStyle = colour;
    c.fillText(text, x, y);
  }

  // A loose label gives way: it is left out rather than drawn over something else.
  looseText(text, x, y, size, colour, options = {}) {
    const w = this.measure(text, size, options.weight ?? 700) + 4;
    const b = { x: options.align === 'left' ? x - 2 : x - w / 2, y: y - size * 0.625, w, h: size * 1.25 };
    if (this.taken.some((o) => overlaps(b, o))) return;
    this.taken.push(b);
    this.text(text, x, y, size, colour, { halo: this.settings.colours.halo, ...options });
  }

  // A name on the map, with a count where there is one: a pill.
  pillBox(x, y, { name, count = '', tail = '', align }) {
    const { unit: u } = this.settings;
    const nameW = this.measure(name, 12 * u, 500);
    const tailW = tail ? this.measure(tail, 12 * u, 500) + 6 * u : 0;
    const countW = count === '' ? 0 : this.measure(String(count), 14 * u, 700) + 7 * u;
    const w = nameW + countW + tailW + 22 * u;
    const h = 28 * u;
    return { x: align === 'left' ? x : align === 'right' ? x - w : x - w / 2, y: y - h / 2, w, h, name, count, tail, nameW, countW };
  }

  pill(b, tone, dashed) {
    const { c, settings: { colours, unit: u } } = this;
    this.box(b, b.h / 2);
    c.fillStyle = dashed ? colours.pillFaint : colours.pill;
    c.fill();
    c.strokeStyle = tone ? colours[tone] : dashed ? colours.pillDash : colours.pillEdge;
    c.lineWidth = (tone ? 1.6 : 1) * u;
    if (dashed) c.setLineDash([4 * u, 3 * u]);
    c.stroke();
    c.setLineDash([]);
    const y = b.y + b.h / 2 + 0.5 * u;
    this.text(b.name, b.x + 11 * u, y, 12 * u, colours.inkSoft, { weight: 500, align: 'left' });
    if (b.count !== '') this.text(String(b.count), b.x + 18 * u + b.nameW, y, 14 * u, colours.ink, { align: 'left' });
    if (b.tail) this.text(b.tail, b.x + 17 * u + b.nameW + b.countW, y, 12 * u, colours.inkSoft, { weight: 500, align: 'left' });
  }

  // A yard seen without GPS: a panel with one cell for each space.
  yardBox(zone, cells) {
    const { unit: u } = this.settings;
    const on = this.toScreen(zone);
    const name = tr(SHORT[zone.key]);
    const needed = this.measure(name, 12 * u, 500) + 20 * u;
    const w = Math.min(Math.max(on.w, needed, 88 * u), Math.max(320 * u, needed));
    const step = 9 * u;
    const cols = Math.max(4, Math.floor((w - 16 * u) / step));
    const h = 52 * u + Math.ceil(cells / cols) * step;
    return { x: on.x + (on.w - w) / 2, y: on.y + on.h - h, w, h, name, cells, cols, step };
  }

  yardPanel(b) {
    const { c, settings: { colours, unit: u } } = this;
    const tone = worst(b.entries);
    this.box(b, 8 * u);
    c.fillStyle = colours.pill;
    c.fill();
    c.strokeStyle = tone ? colours[tone] : colours.pillEdge;
    c.lineWidth = (tone ? 1.6 : 1) * u;
    c.stroke();
    const left = b.x + 9 * u;
    const count = String(b.entries.length);
    this.text(b.name, left, b.y + 14 * u, 12 * u, colours.inkSoft, { weight: 500, align: 'left' });
    this.text(count, left, b.y + 31 * u, 15 * u, colours.ink, { align: 'left' });
    this.text(say(tr, ['of {n}', { n: b.capacity }]), left + 5 * u + this.measure(count, 15 * u, 700), b.y + 31.5 * u, 12 * u, colours.inkSoft, { weight: 500, align: 'left' });
    const rank = { blocked: 0, over: 1 };
    const entries = [...b.entries].sort((p, q) => (rank[p.status] ?? 2) - (rank[q.status] ?? 2));
    const size = 7 * u;
    for (let i = 0; i < b.cells; i++) {
      const x = left + (i % b.cols) * b.step;
      const y = b.y + 44 * u + Math.floor(i / b.cols) * b.step;
      const entry = entries[i];
      if (!entry) { c.strokeStyle = colours.pillEdge; c.lineWidth = 1; c.strokeRect(x + 0.5, y + 0.5, size - 1, size - 1); continue; }
      c.fillStyle = this.colourOf(entry.truck);
      c.fillRect(x, y, size, size);
      if (!needsAttention(entry.status)) continue;
      c.strokeStyle = colours[entry.status];
      c.lineWidth = 2 * u;
      c.strokeRect(x + u, y + u, size - 2 * u, size - 2 * u);
    }
  }

  colourOf(truck) { return this.settings.colours[truck.foreign ? 'foreign' : 'local']; }

  // ---------- a frame ----------
  draw() {
    if (!this.canvas.isConnected || !this.canvas.clientWidth) return;
    this.resize();
    this.fly();
    if (!this.flight) this.hold();
    const { truck, follow } = this.settings;
    if (follow && truck && !truck.done && this.port && !this.flight && !this.replaying) {
      const p = positionOf(truck);
      this.ox += (this.w / 2 - p.x * this.scale - this.ox) * 0.08;
      this.oy += (this.h / 2 - p.y * this.scale - this.oy) * 0.08;
    }
    this.things = [];
    if (this.port) this.drawPort(); else this.drawCountry();
  }

  ground(colour) { this.onScreen(); this.c.fillStyle = colour; this.c.fillRect(0, 0, this.w, this.h); this.onGround(); }

  drawPicture(site) {
    const p = PICTURE[this.settings.port];
    const image = this.settings.picture && p && picture(p.src);
    if (!image) return false;
    const { c, settings: { colours } } = this;
    const angle = (p.degrees * Math.PI) / 180;
    const [cos, sin] = [Math.cos(angle) * p.metres, Math.sin(angle) * p.metres];
    c.save();
    c.transform(cos, sin, -sin, cos, site.borderX, ROAD);
    const [x, y] = p.origin;
    const wide = picture(p.wide.src);
    if (wide) c.drawImage(wide, p.wide.x - x, p.wide.y - y, p.wide.size, p.wide.size);
    c.drawImage(image, -x, -y, p.w, p.h);
    c.restore();
    if (colours.veil) { this.onScreen(); c.fillStyle = colours.veil; c.fillRect(0, 0, this.w, this.h); this.onGround(); }
    return true;
  }

  drawSite(site, onPicture) {
    const { c, settings: { colours: k, gps } } = this;
    const px = 1 / this.scale;
    if (!onPicture) {
      c.fillStyle = k.foreignSide;
      c.fillRect(-4000, -3000, site.borderX + 4000, 7000);
      c.fillStyle = k.port;
      c.fillRect(site.port.x, site.port.y, site.port.w, site.port.h);
    }
    const dash = (colour, width, pattern, run) => { c.setLineDash(pattern.map((v) => v * px)); c.strokeStyle = colour; c.lineWidth = width * px; run(); c.setLineDash([]); };
    dash(onPicture ? k.zoneEdge : k.line, 1.5, [6, 4], () => c.strokeRect(site.port.x, site.port.y, site.port.w, site.port.h));

    Object.values(site.zones).filter((z) => z.kind !== 'weighbridge' || !onPicture).forEach((z) => {
      this.box(z, 6);
      c.fillStyle = onPicture ? k.zoneOnPicture : k.zone;
      c.fill();
      c.strokeStyle = onPicture ? k.zoneEdge : k.line;
      c.lineWidth = px;
      c.stroke();
    });
    c.fillStyle = onPicture ? k.roadOnPicture : k.road;
    site.roads.forEach((r) => c.fillRect(r.x, r.y, r.w, r.h));
    if (!onPicture) dash(k.roadMark, 1.2, [8, 8], () => { this.line([{ x: -800, y: ROAD }, { x: site.bounds.w + 800, y: ROAD }]); c.stroke(); });
    // A break mark where a long road is drawn short.
    c.strokeStyle = k.ink;
    c.lineWidth = 1.6 * px;
    site.breaks.forEach((b) => [-6, 4].forEach((d) => { this.line([{ x: b.x + d - 4, y: ROAD - 24 }, { x: b.x + d + 4, y: ROAD + 24 }]); c.stroke(); }));
    if (gps) {
      c.fillStyle = k.space;
      const [w, l] = [Math.max(5.2, 2.2 * px), Math.max(18, 7 * px)];
      PARKING.flatMap((key) => site.pools[key]).forEach((s) => c.fillRect(s.x - w / 2, s.y - l / 2, w, l));
    }
    // A shed is its roof, with a bar across the top filled to its level; a full one is outlined.
    site.sheds.forEach((s) => {
      const isFull = s.full >= 0.95;
      if (onPicture) { c.fillStyle = k.shadow; c.fillRect(s.x + 3, s.y + 4, s.w, s.h); }
      k.roof.forEach((colour, i) => { c.fillStyle = colour; c.fillRect(s.x + (i * s.w) / 2, s.y, s.w / 2, s.h); });
      c.strokeStyle = isFull ? k.over : k.roofEdge;
      c.lineWidth = (isFull ? 2.4 : 0.9) * px;
      c.strokeRect(s.x, s.y, s.w, s.h);
      c.fillStyle = k.roofTrack;
      c.fillRect(s.x + 4, s.y + 4, s.w - 8, 4);
      c.fillStyle = isFull ? k.over : k.roofFill;
      c.fillRect(s.x + 4, s.y + 4, (s.w - 8) * s.full, 4);
    });
    c.strokeStyle = k.roofEdge;
    c.lineWidth = 0.9 * px;
    site.buildings.forEach((b) => { this.box(b, 3); [c.fillStyle] = k.roof; c.fill(); c.stroke(); });
    site.pads.forEach((p) => { c.fillStyle = site.weighbridgeDown && p.entry ? k.blocked : k.pad; c.fillRect(p.x, p.y, p.w, p.h); c.strokeRect(p.x, p.y, p.w, p.h); });
    c.fillStyle = k.gate;
    site.gates.forEach((g) => c.fillRect(g.x - 2, ROAD - 36, 4, 72));
    if (site.rail) {
      const { x0, x1, y, wagons } = site.rail;
      c.strokeStyle = k.line;
      c.lineWidth = 1.6 * px;
      [y - 4, y + 4].forEach((ry) => { this.line([{ x: x0, y: ry }, { x: x1, y: ry }]); c.stroke(); });
      c.fillStyle = k.roofEdge;
      for (let i = 0; i < wagons; i++) { this.box({ x: x0 + 300 + i * 17, y: y - 3.5, w: 15, h: 7 }, 1.5); c.fill(); }
    }
    const { bus } = site.zones;
    if (bus) {
      c.fillStyle = k.roofEdge;
      for (let i = 0; i < bus.buses; i++) { this.box({ x: bus.x + 12 + (i % 8) * 17, y: bus.y + 14 + Math.floor(i / 8) * 26, w: 5, h: 14 }, 1.2); c.fill(); }
    }
    dash(k.ink, 2, [10, 6], () => { this.line([{ x: site.borderX, y: -3000 }, { x: site.borderX, y: 4000 }]); c.stroke(); });
  }

  // The buttons and the legend floating over the map claim their place, so no label hides under them. Read once a
  // second, not every frame: reading layout is slow.
  claimOverlays() {
    if (performance.now() - (this.overlaysAt || -1e4) > 1000) {
      this.overlaysAt = performance.now();
      const at = this.canvas.getBoundingClientRect();
      this.overlays = [...this.canvas.parentElement.querySelectorAll('[data-map-overlay]')].map((el) => {
        const r = el.getBoundingClientRect();
        return grow({ x: (r.left - at.left) / this.glass, y: (r.top - at.top) / this.glass, w: r.width / this.glass, h: r.height / this.glass }, 4);
      });
    }
    this.taken = [...this.overlays];
  }

  // Trucks in the places they stand, and the ones on the road, split by the filter.
  sortTrucks(port, selected) {
    const out = { moving: [], standing: [], faint: [], places: {}, tone: {}, queued: { queueB: 0, queueI: 0 }, far: { fy: 0, stone: 0 } };
    const at = now();
    const { filter, gps } = this.settings;
    port.trucks.forEach((truck) => {
      if (isQueued(truck)) { out.queued[truck.stage] += 1; return; }
      const status = statusOf(truck, at);
      const x = positionOf(truck, at).x;
      const place = truck.moving ? (x < port.site.borderX ? 'fy' : x > port.site.inlandX ? 'stone' : 'road') : truck.space.place;
      if (place in out.far) out.far[place] += 1;
      if (truck === selected) return;
      const entry = { truck, status };
      if (!tests[filter](truck)) { out.faint.push(entry); return; }
      (out.places[place] ??= []).push(entry);
      if (!truck.moving && needsAttention(status) && out.tone[place] !== 'blocked') out.tone[place] = status;
      (truck.moving ? out.moving : out.standing).push(entry);
    });
    return out;
  }

  drawPort() {
    const { c, port, settings: { colours: k, unit: u, gps, highlight } } = this;
    const { site } = port;
    this.ground(k.ground);
    const onPicture = this.drawPicture(site);
    this.drawSite(site, onPicture);
    this.onScreen();
    this.claimOverlays();

    const truck = gps && this.settings.truck?.port === port ? this.settings.truck : null;
    const sorted = this.sortTrucks(port, truck);
    const boxes = gps ? [] : this.countBoxes(site, sorted);
    // While one truck is open its own stops are named, and the names of places would only cover them.
    if (!truck) boxes.push(...this.edgeBoxes(site, sorted));
    boxes.forEach((b) => this.taken.push(grow(b, 2)));
    const tags = gps && !truck ? this.placeTags(site, sorted) : [];
    if (gps) this.placeThings(site);
    // Sheds are drawn the same with or without GPS, so their hover card (number, how full) shows in Scans only too.
    else this.shedThings(site);
    this.looseLabels(site);

    if (gps) {
      // While one truck is open only its own plate shows.
      const closeUp = !truck && this.scale / this.fit >= 6.4;
      this.plates = [];
      sorted.faint.forEach((e) => this.drawTruck(e, { faint: 0.16 }));
      sorted.standing.forEach((e) => this.drawTruck(e, { faint: truck ? 0.32 : 1, plate: closeUp }));
      if (truck) this.drawJourney(truck);
      sorted.moving.forEach((e) => { if (!truck) this.drawTrail(e.truck); this.drawTruck(e, { faint: truck ? 0.32 : 1, plate: closeUp }); });
    }
    tags.forEach(([b, tone]) => this.pill(b, tone));
    boxes.forEach((b) => { if (b.entries && b.cells) this.yardPanel(b); else this.pill(b, b.tone, b.dashed); this.boxThing(b.thing, b); });
    // The place asked for from the side panel, ringed.
    if (highlight) {
      const target = boxes.find((b) => b.thing.place === highlight) ?? (gps && this.toScreen(site.zones[highlight] ?? site.clusters[highlight].look));
      if (target) { this.box(grow(target, 4 * u), 10 * u); c.strokeStyle = k.ink; c.lineWidth = 2.5 * u; c.stroke(); }
    }
    if (truck && !truck.done) this.drawSelected(truck);
    if (this.replaying) this.drawReplay();
  }

  // Without GPS the map can only count, so each place is a panel or a pill with its number.
  countBoxes(site, { places, tone }) {
    const { unit: u } = this.settings;
    const panels = YARDS.map((key) => {
      const entries = places[key] ?? [];
      const capacity = site.pools[key].length;
      return { ...this.yardBox(site.zones[key], Math.max(capacity, entries.length)), entries, capacity, thing: { type: 'place', place: key } };
    }).filter((b) => b.x + b.w > 60 * u && b.x < this.w - 60 * u);
    panels.sort((a, b) => a.x - b.x).forEach((b, i) => panels.slice(0, i).forEach((a) => { if (overlaps(grow(a, 2 * u), grow(b, 2 * u))) b.x = a.x + a.w + 4 * u; }));
    const pills = POINTS.filter((key) => key !== 'road' || places.road).map((key) => {
      const cluster = site.clusters[key] ?? { x: site.gateX + (site.inlandX - site.gateX) * 0.72, y: ROAD };
      const y = key.startsWith('wb') ? this.sy(site.zones[key].y) - 18 * u : this.sy(cluster.y);
      const b = { ...this.pillBox(this.sx(cluster.x), y, { name: tr(SHORT[key]), count: places[key]?.length ?? 0 }), tone: tone[key], thing: { type: 'place', place: key } };
      const under = panels.find((a) => overlaps(a, b));
      if (under) b.y = under.y - b.h - 4 * u;
      return b;
    });
    return [...panels, ...pills];
  }

  // Queues outside the gates (counted, not tracked), and a marker at the edge for a yard that is off the picture.
  edgeBoxes(site, { queued, far, tone }) {
    const { unit: u } = this.settings;
    const out = [['queueB', site.queueB], ['queueI', site.queueI]].filter(([stage]) => queued[stage]).map(([stage, at]) => ({
      ...this.pillBox(this.sx(at.x), this.sy(at.y) - 30 * u, { name: tr('Queued'), count: queued[stage] }), dashed: true, thing: { type: 'queue', stage },
    }));
    ['fy', 'stone'].forEach((key) => {
      const zone = this.toScreen(site.zones[key]);
      const left = zone.x <= 0;
      if (!far[key] || (!left && zone.x + zone.w < this.w)) return;
      const y = clamp(this.sy(ROAD + 62) + 38 * u, 70 * u, this.h - 90 * u);
      const b = this.pillBox(left ? 12 * u : this.w - 12 * u, y, { name: `${left ? '‹  ' : ''}${tr(SHORT[key])}`, count: far[key], tail: left ? '' : '›', align: left ? 'left' : 'right' });
      out.push({ ...b, tone: tone[key], thing: { type: 'edge', place: key } });
    });
    return out;
  }

  // Names of the places with how full each is. A name steps up rather than cover another, and is left out if that
  // would carry it far from its place.
  placeTags(site, { places, tone, far }) {
    const { unit: u } = this.settings;
    const tags = [];
    const tag = (x, y, what, colour) => {
      const b = this.pillBox(x, y, what);
      const start = b.y;
      for (let i = 0; i < 4; i++) {
        const blocker = this.taken.find((o) => overlaps(grow(b, 2), o));
        if (!blocker) break;
        b.y = blocker.y - b.h - 3 * u;
      }
      if (b.y < 4 || start - b.y > 3 * b.h || this.taken.some((o) => overlaps(grow(b, 2), o))) return;
      this.taken.push(grow(b, 2));
      tags.push([b, colour]);
    };
    const above = (z) => this.sy(z.y) - 18 * u;
    tag(this.sx(site.borderX) + 8 * u, 78 * u, { name: tr('Zero line'), align: 'left' });
    ['fy', 'stone'].forEach((key) => {
      const z = site.zones[key];
      const on = this.toScreen(z);
      if (on.x > 0 && on.x + on.w < this.w) tag(on.x, above(z), { name: say(tr, z.name), count: far[key] || '', align: 'left' }, tone[key]);
    });
    site.gates.forEach((g) => tag(this.sx(g.x), this.sy(ROAD + 40) + 16 * u, { name: say(tr, g.name) }, tone[g.key]));
    const standing = (key) => site.pools[key].filter((s) => s.used).length;
    ['hold', 'ts', 'ett', 'xhold', 'customs', 'wbI', 'wbX', 'yard', 'pax', 'bus'].map((key) => site.zones[key]).filter(Boolean).sort((a, b) => a.x - b.x).forEach((z) => {
      const parking = YARDS.includes(z.key);
      const down = z.key === 'wbI' && site.weighbridgeDown && say(tr, ['Down since {at}', { at: site.weighbridgeDownSince }]);
      tag(this.sx(z.x), above(z), {
        name: parking ? tr(SHORT[z.key]) : say(tr, z.name), align: 'left',
        count: parking ? Math.max(standing(z.key), places[z.key]?.length ?? 0) : '', tail: parking ? say(tr, ['of {n}', { n: site.pools[z.key].length }]) : down || '',
      }, down ? 'blocked' : tone[z.key]);
    });
    const full = site.sheds.filter((s) => s.full >= 0.95).length;
    const last = site.sheds[site.sheds.length - 1];
    tag(this.sx(site.sheds[0].x), this.sy(last.y + last.h) + 22 * u, { name: say(tr, site.clusters.sheds.name), count: full || '', tail: full ? tr('full') : '', align: 'left' }, full ? 'over' : tone.sheds);
    return tags;
  }

  looseLabels(site) {
    const { colours: k, unit: u, gps } = this.settings;
    const near = this.scale / this.fit;
    site.breaks.forEach((b) => this.looseText(`≈ ${b.metres / 1000} km`, this.sx(b.x), this.sy(ROAD) + 32 * u, 11 * u, k.ink));
    if (site.weighbridgeDown && !gps) {
      const z = site.zones.wbI;
      this.looseText(say(tr, ['Down since {at}', { at: site.weighbridgeDownSince }]), this.sx(z.cx), this.sy(z.y + z.h) + 10 * u, 12 * u, k.blocked);
    }
    if (!gps) return;
    site.buildings.forEach((b) => this.looseText(say(tr, b.name), this.sx(b.x + b.w / 2), this.sy(b.y + b.h) + 9 * u, 11 * u, k.ink, { weight: 600 }));
    const size = clamp(15 * this.scale, 10 * u, 16 * u);
    const showLevel = near > 3.2;
    if (site.sheds[0].w * this.scale > size * 1.7) {
      site.sheds.forEach((s) => {
        const x = this.sx(s.x + s.w / 2);
        this.text(String(s.n), x, this.sy(s.y + s.h * (showLevel ? 0.46 : 0.58)), size, k.roofText);
        if (showLevel) this.text(`${Math.round(s.full * 100)}%`, x, this.sy(s.y + s.h * 0.72), size * 0.74, k.roofText, { weight: 600 });
      });
    }
    if (near > 2.2) site.pads.forEach((p) => this.looseText(String(p.n), this.sx(p.x + p.w / 2), this.sy(p.y) - 7 * u, 11 * u, k.ink));
    if (site.rail) this.looseText(say(tr, ['Rail siding, {n} wagons', { n: site.rail.wagons }]), this.sx(site.rail.x0 + 300), this.sy(site.rail.y) + 16 * u, 11 * u, k.ink, { weight: 600, align: 'left' });
  }

  shedThings(site) {
    site.sheds.forEach((s) => this.boxThing({ type: 'shed', shed: s.n }, this.toScreen(s)));
  }

  // Places, sheds and cameras can be picked; a truck drawn on top still wins the click.
  placeThings(site) {
    const { c, settings: { colours: k, unit: u } } = this;
    [...YARDS, 'wbI', 'wbX'].forEach((key) => this.boxThing({ type: 'place', place: key }, this.toScreen(site.zones[key])));
    site.gates.forEach((g) => this.boxThing({ type: 'place', place: g.key }, this.toScreen({ x: g.x - 35, y: ROAD - 50, w: 70, h: 100 })));
    this.shedThings(site);
    site.cameras.forEach((camera) => {
      const [x, y] = this.onMap(camera);
      this.circle(x, y, 9 * u);
      Object.assign(c, { fillStyle: k.pill, strokeStyle: k.pillDash, lineWidth: u });
      c.fill();
      c.stroke();
      c.fillStyle = k.ink;
      this.box({ x: x - 5 * u, y: y - 3 * u, w: 7 * u, h: 6 * u }, 1.2 * u);
      c.fill();
      this.line([{ x: x + 2 * u, y }, { x: x + 5.5 * u, y: y - 3 * u }, { x: x + 5.5 * u, y: y + 3 * u }]);
      c.fill();
      this.things.push({ type: 'camera', camera: camera.id, x, y, r: 12 * u });
    });
  }

  // A truck is a bar the size of the vehicle, turned the way it stands, never too small to see. Its colour says whose
  // it is; its edge says whether it needs attention.
  drawTruck({ truck, status }, { faint = 1, plate = false } = {}) {
    const { c, scale, settings: { colours: k, unit: u } } = this;
    const p = positionOf(truck);
    const [x, y] = this.onMap(p);
    if (x < -60 || y < -60 || x > this.w + 60 || y > this.h + 60) return;
    const late = needsAttention(status);
    const bigger = truck.moving ? 1.15 : 1;
    const length = Math.max(18 * scale, 7 * u) * bigger;
    const width = Math.max(5.2 * scale, 2.6 * u) * bigger;
    const edge = late ? clamp(1.7 * scale, 1.5 * u, 3.4) : clamp(1.1 * scale, 0.8, 2);
    const radius = Math.min(width / 3, 1.3 * scale);
    c.save();
    c.globalAlpha = (1 - truck.fade) * faint;
    c.translate(x, y);
    c.rotate(p.h);
    this.box({ x: -length / 2 - edge, y: -width / 2 - edge, w: length + 2 * edge, h: width + 2 * edge }, radius + edge);
    c.fillStyle = late ? k[status] : k.truckEdge;
    c.fill();
    this.box({ x: -length / 2, y: -width / 2, w: length, h: width }, radius);
    c.fillStyle = this.colourOf(truck);
    c.fill();
    if (length > 10) { c.fillStyle = k.cab; c.fillRect(length * 0.24, -width / 2, length * 0.2, width); }
    c.rotate(-p.h);
    if (status === 'blocked') { this.circle(0, 0, length * 0.72); c.strokeStyle = k.blocked; c.lineWidth = Math.max(1.6 * u, 1.8 * scale); c.stroke(); }
    if (truck.device.lostAt && length > 20) this.text('?', 0, -width / 2 - 9 * u, 12 * u, k.ink, { weight: 900, halo: k.halo });
    if (plate) {
      const size = 11 * u;
      const b = { w: this.measure(truck.plate, size, 700) + 8 * u, h: 16 * u, y: (Math.abs(Math.sin(p.h)) > 0.5 ? length : width) / 2 + 3 * u };
      // Trucks stand closer than a plate is wide, so a plate is drawn only where there is room for all of it.
      const onMap = { ...b, x: x - b.w / 2, y: y + b.y };
      if (!this.plates.some((o) => overlaps(onMap, o))) {
        this.plates.push(onMap);
        this.box({ ...b, x: -b.w / 2 }, 3 * u);
        c.fillStyle = k.pill;
        c.fill();
        c.strokeStyle = this.colourOf(truck);
        c.lineWidth = 1.3 * u;
        c.stroke();
        this.text(truck.plate, 0, b.y + 8.2 * u, size, k.ink);
      }
    }
    c.restore();
    if (faint > 0.2) this.things.push({ type: 'truck', truck, x, y, r: Math.max(length * 0.55, 7 * u) });
  }

  drawTrail(truck) {
    const { c, settings: { unit: u } } = this;
    const p = positionOf(truck);
    const points = roadBetween(truck, Math.max(0, p.d - 70), p.d);
    if (points.length < 2) return;
    c.save();
    c.globalAlpha = 0.35;
    Object.assign(c, { strokeStyle: this.colourOf(truck), lineWidth: Math.max(3 * u, 4 * this.scale), lineCap: 'round', lineJoin: 'round' });
    this.line(points, this.onMap);
    c.stroke();
    c.restore();
  }

  // The selected truck: every road it has driven today, each stop in order, and where it is heading.
  drawJourney(truck) {
    const { c, settings: { colours: k, unit: u } } = this;
    const at = now();
    const points = travelled(truck, at);
    Object.assign(c, { lineCap: 'round', lineJoin: 'round' });
    if (points.length > 1) {
      this.line(points, this.onMap);
      Object.assign(c, { strokeStyle: k.halo, lineWidth: 6.5 * u });
      c.stroke();
      Object.assign(c, { strokeStyle: k.ink, lineWidth: 3.4 * u });
      c.stroke();
    }
    if (truck.moving) {
      this.line(roadBetween(truck, positionOf(truck, at).d, truck.length), this.onMap);
      Object.assign(c, { strokeStyle: k.ink, lineWidth: 2.4 * u });
      c.setLineDash([6 * u, 5 * u]);
      c.stroke();
      c.setLineDash([]);
      this.circle(...this.onMap(truck.path[truck.path.length - 1]), 5 * u);
      Object.assign(c, { fillStyle: k.pill, lineWidth: 2 * u });
      c.fill();
      c.stroke();
    }
    const stops = truck.history.filter((h) => h.stop && h.at <= at);
    stops.forEach((stop, i) => {
      const [x, y] = this.onMap(stop);
      const current = i === stops.length - 1 && !truck.done;
      // The truck itself marks the stop it is standing at.
      if (current && !truck.moving && !this.replaying) return;
      this.circle(x, y, 9 * u);
      Object.assign(c, { fillStyle: current ? k.ink : k.pill, strokeStyle: k.ink, lineWidth: 2 * u });
      c.fill();
      c.stroke();
      this.text(String(i + 1), x, y + 0.5 * u, 11 * u, current ? k.onInk : k.ink);
      this.looseText(`${say(tr, stopName(stop))} · ${duration((stop.until ?? at) - stop.at)}`, x + 13 * u, y - 13 * u, 11 * u, k.ink, { align: 'left' });
    });
  }

  drawSelected(truck) {
    const { c, settings: { colours: k, unit: u, still } } = this;
    this.drawTruck({ truck, status: statusOf(truck) }, { plate: true });
    const [x, y] = this.onMap(positionOf(truck));
    const r = Math.max(10 * u, 13 * this.scale);
    Object.assign(c, { strokeStyle: k.ink, lineWidth: 2.5 * u });
    this.circle(x, y, r);
    c.stroke();
    if (still || reduceMotion()) return;
    const k2 = (performance.now() / 1400) % 1;
    c.globalAlpha = 1 - k2;
    this.circle(x, y, r + k2 * 18 * u);
    c.stroke();
    c.globalAlpha = 1;
  }

  // ---------- replay: the whole journey in about twelve seconds ----------
  // Returns false when the truck has only just come in and there is nothing to play.
  replay(truck) {
    const points = travelled(truck, truck.done ?? now());
    const legs = points.slice(1).map((b, i) => ({ a: points[i], b, d: Math.hypot(b.x - points[i].x, b.y - points[i].y) }));
    const driven = legs.reduce((s, l) => s + l.d, 0);
    if (driven < 1) return false;
    const PAUSE = 450;
    const isPause = (l) => l.d < 0.5 && l.b.t - l.a.t > 30;
    const driving = Math.max(4000, 10000 - legs.filter(isPause).length * PAUSE);
    let total = 0;
    legs.forEach((l) => { l.from = total; l.lasts = l.d < 0.5 ? (isPause(l) ? PAUSE : 0) : (l.d / driven) * driving; total += l.lasts; });
    this.replaying = { legs, total, started: performance.now(), truck };
    this.showJourney(truck);
    return true;
  }

  stopReplay() { this.replaying = null; }

  drawReplay() {
    const { legs, total, started, truck } = this.replaying;
    const { c, settings: { colours: k, unit: u } } = this;
    const elapsed = performance.now() - started;
    if (elapsed > total + 1800 || this.settings.truck !== truck) { this.replaying = null; return; }
    const at = Math.min(elapsed, total);
    const leg = legs.find((l) => at <= l.from + l.lasts) ?? legs[legs.length - 1];
    const f = leg.lasts ? clamp((at - leg.from) / leg.lasts, 0, 1) : 1;
    const along = (key) => leg.a[key] + (leg.b[key] - leg.a[key]) * f;
    const [x, y] = this.onMap({ x: along('x'), y: along('y') });
    this.circle(x, y, 9 * u);
    Object.assign(c, { fillStyle: k.over, strokeStyle: k.onInk, lineWidth: 2.5 * u });
    c.fill();
    c.stroke();
    this.pill(this.pillBox(x, y - 28 * u, { name: tr('Replay'), count: hhmm(along('t')) }));
  }

  // ---------- all ports ----------
  drawCountry() {
    const { c, settings: { colours: k, unit: u } } = this;
    this.ground(k.ground);
    const image = this.settings.picture && picture(bangladesh);
    const outline = () => { c.beginPath(); OUTLINE.forEach((ring) => ring.forEach((q, i) => { const p = project(q); c[i ? 'lineTo' : 'moveTo'](p.x, p.y); })); };
    if (image) {
      // The picture is shown inside Bangladesh only, with the region around it faded, so the country reads first.
      const around = picture(region);
      if (around) {
        c.drawImage(around, REGION.x, REGION.y, REGION.w, REGION.h);
        c.fillStyle = k.surround;
        c.fillRect(REGION.x, REGION.y, REGION.w, REGION.h);
      }
      c.save();
      outline();
      c.clip();
      c.drawImage(image, COUNTRY.x, COUNTRY.y, COUNTRY.w, COUNTRY.h);
      if (k.veil) { c.fillStyle = k.veil; c.fillRect(COUNTRY.x, COUNTRY.y, COUNTRY.w, COUNTRY.h); }
      c.restore();
    }
    outline();
    if (!image) { c.fillStyle = k.land; c.fill(); }
    Object.assign(c, { strokeStyle: k.ink, lineWidth: 1.4 / this.scale });
    c.stroke();
    this.onScreen();

    const ports = PORT_CODES.map((code) => {
      const port = world.ports[code];
      const entries = port.trucks.filter((truck) => !isQueued(truck)).map((truck) => ({ truck, status: statusOf(truck) }));
      const home = project(PORT_POSITION[code]);
      const [hx, hy] = this.onMap(home);
      return { port, entries, hx, hy, x: hx, y: hy, r: (14 + 2.1 * Math.sqrt(entries.length)) * u };
    });
    // Ports close together would hide each other: push the bubbles apart, with a thin line back to the real place.
    for (let round = 0; round < 40; round++) {
      ports.forEach((a, i) => ports.slice(i + 1).forEach((b) => {
        const d = Math.hypot(b.x - a.x, b.y - a.y) || 0.01;
        const short = a.r + b.r + 10 * u - d;
        if (short <= 0) return;
        const [ux, uy] = [((b.x - a.x) / d) * short * 0.5, ((b.y - a.y) / d) * short * 0.5];
        a.x -= ux; a.y -= uy; b.x += ux; b.y += uy;
      }));
    }
    ports.forEach((p) => {
      if (Math.hypot(p.x - p.hx, p.y - p.hy) > 2) {
        Object.assign(c, { strokeStyle: k.ink, fillStyle: k.ink, lineWidth: 1.2 * u });
        this.line([{ x: p.hx, y: p.hy }, p]);
        c.stroke();
        this.circle(p.hx, p.hy, 2.4 * u);
        c.fill();
      }
      this.bubble(p);
    });
  }

  // One port: its trucks in a ring by status, and how many need attention.
  bubble({ port, entries, x, y, r }) {
    const { c, settings: { colours: k, unit: u } } = this;
    const count = countTrucks(port.trucks);
    this.circle(x, y, r);
    c.fillStyle = k.pill;
    c.fill();
    let from = -TURN / 4;
    const width = 5 * u;
    ['handling', 'waiting', 'over', 'blocked', 'moving'].forEach((status) => {
      const share = (entries.filter((e) => e.status === status).length / (entries.length || 1)) * TURN;
      if (!share) return;
      c.beginPath();
      c.arc(x, y, r - width / 2, from + 0.02, from + share - 0.02);
      Object.assign(c, { strokeStyle: k.status[status], lineWidth: width });
      c.stroke();
      from += share;
    });
    this.text(formatCount(count.inPort), x, y + 0.5 * u, Math.max(12 * u, r * 0.5), k.ink, { weight: 800 });
    const late = count.over + count.blocked;
    if (late) {
      const [bx, by] = [x + r * 0.74, y - r * 0.74];
      const tone = count.blocked ? 'blocked' : 'over';
      this.circle(bx, by, 10 * u);
      c.fillStyle = k[tone];
      c.fill();
      this.text(String(late), bx, by + 0.5 * u, 11 * u, count.blocked ? k.onBlocked : k.onOver);
    }
    this.text(port.name, x + r + 8 * u, y + 0.5 * u, 13 * u, k.ink, { align: 'left', halo: k.halo });
    this.things.push({ type: 'port', port: port.code, x, y, r: r + 4 * u });
  }
}
