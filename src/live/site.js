// The port's site plan for the live map. World units are metres: x runs east from the foreign side, y runs south.
// The main road runs east-west at y = ROAD; driving is on the left, so eastbound trucks use the northern lane.
// It is drawn for the demo, not surveyed. Two stretches are drawn short and timed long (`far`): the road to the
// unloading yard across the border and the road to the stone yard.
//
// `zones` are the boxes set up for the port, `pools` the spaces a truck can stand in (each with the way out to the
// road), `clusters` where to look for a place. Names are messages, [key, vars], translated when shown.
export const ROAD = 420;
export const EASTBOUND = 412;
export const WESTBOUND = 428;
// No land port has more than a handful of sheds: six at the largest.
const SHEDS = { BEN: 6, BHO: 3, BUR: 2 };
const ENTRY_WEIGHBRIDGES = { BEN: 4, BHO: 2, BUR: 2 };
const EXIT_WEIGHBRIDGES = { BEN: 3, BHO: 1, BUR: 1 };
const UP = Math.PI / 2;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

const range = (one, many, a, b) => (a === b ? [one, { n: a }] : [many, { a, b }]);

// `live` is the dashboard's own state of the port, so capacities and stock agree with the other tabs.
export function buildSite({ code, live, hasPax, hasBus, hasRail }) {
  const shedCount = SHEDS[code];
  const entryCount = ENTRY_WEIGHBRIDGES[code];
  const exitCount = EXIT_WEIGHBRIDGES[code];
  const borderX = 80;
  const gateX = 260;
  const site = {
    borderX, gateX, shedCount, entryCount,
    zones: {}, pools: {}, roads: [], sheds: [], pads: [], gates: [], clusters: {}, cameras: [], buildings: [], far: [], breaks: [],
    weighbridgeDown: live.weighbridgeDown, weighbridgeDownSince: live.weighbridgeDownSince,
  };
  const exportWaiting = live.exportQueues[1] + live.exportQueues[3];

  const zone = (key, name, x, y, w, h, kind, extra) => {
    site.zones[key] = { key, name, x, y, w, h, kind, cx: x + w / 2, cy: y + h / 2, ...extra };
  };
  const space = (key, x, y, heading, way, extra) => {
    (site.pools[key] ??= []).push({ place: key, x, y, h: heading, way, used: null, ...extra });
  };
  const road = (x, y, w, h) => site.roads.push({ x, y, w, h });
  const cluster = (key, name, x, y, look) => { site.clusters[key] = { key, name, x, y, look }; };

  // A parking yard north of the main road, entered by its own connector. Returns its eastern edge.
  const yard = (key, name, capacity, rows, dx, dy, kind, x) => {
    const cols = Math.max(1, Math.ceil(capacity / rows));
    const w = cols * dx + 28;
    const h = rows * dy + 34;
    const bottom = ROAD - 48;
    const y = bottom - h;
    const entry = x + w / 2;
    zone(key, name, x, y, w, h, kind);
    road(entry - 8, bottom - 2, 16, ROAD - 16 - bottom + 2);
    road(x + 6, bottom - 18, w - 12, 14);
    for (let i = 0; i < Math.min(capacity, rows * cols); i++) {
      const px = x + 20 + (i % cols) * dx;
      const py = y + 22 + Math.floor(i / cols) * dy;
      space(key, px, py, UP, [{ x: px, y: py }, { x: px, y: bottom - 11 }, { x: entry, y: bottom - 11 }, { x: entry, y: ROAD }]);
    }
    cluster(key, name, x + w / 2, y + h / 2, { x: x - 30, y: y - 30, w: w + 60, h: h + 80 });
    return x + w;
  };
  // A space on the road itself, straight onto the lane.
  const lane = (key, x, y, heading, place) => space(key, x, y, heading, [{ x, y }, { x, y: ROAD }], { place });

  // Across the border: the yard where export trucks unload, about 2 km from the zero line.
  const acrossEnd = yard('fy', ['Unloading yard across the border'], Math.max(8, live.exportAcross + 6), 2, 22, 40, 'fy', -400);
  site.far.push({ x0: acrossEnd + 30, x1: borderX - 20, metres: 2000 });
  road(-460, ROAD - 16, 6400, 32);
  // The queue outside the border gate: counted, not tracked.
  road(borderX, ROAD - 32, gateX - borderX, 16);
  site.queueB = { x: (borderX + gateX) / 2, y: ROAD - 24 };

  // Inside the border gate: the GPS desk inbound, two lanes outbound.
  for (let i = 0; i < 5; i++) lane('gateDesk', gateX + 18 + i * 16, EASTBOUND, 0, 'bgate');
  road(gateX + 6, ROAD + 16, 132, 16);
  for (let i = 0; i < 9; i++) lane('gateOut', gateX + 16 + i * 14, WESTBOUND, Math.PI, 'bgate');
  for (let i = 0; i < 9; i++) {
    const x = gateX + 16 + i * 14;
    space('gateOut', x, ROAD + 24, Math.PI, [{ x, y: ROAD + 24 }, { x: x - 10, y: ROAD }], { place: 'bgate' });
  }
  site.gates.push({ x: gateX, key: 'bgate', name: ['Border gate'] });
  cluster('bgate', ['Border gate'], gateX + 46, ROAD + 62, { x: borderX - 20, y: ROAD - 90, w: 300, h: 180 });
  site.buildings.push({ desk: true, x: gateX + 20, y: ROAD - 64, w: 70, h: 24, name: ['GPS desk'] });

  // Weighbridges for loaded foreign trucks.
  const weighX = gateX + 150;
  const entryName = range('Weighbridge {n}', 'Weighbridges {a}–{b}', 1, entryCount);
  zone('wbI', entryName, weighX - 14, ROAD - 80, 100, 62, 'weighbridge', { overflow: { x: weighX - 26, y: EASTBOUND, dx: -16 } });
  for (let i = 0; i < entryCount; i++) {
    const x = weighX + 12 + (i % 2) * 44;
    const y = ROAD - 30 - Math.floor(i / 2) * 18;
    site.pads.push({ x: x - 11, y: y - 4, w: 22, h: 8, n: i + 1, entry: true });
    space('wbI', x, y, 0, [{ x, y }, { x: x + 24, y }, { x: x + 34, y: ROAD }], { weighbridge: i + 1 });
  }
  road(weighX - 10, ROAD - 72, 96, 60);
  cluster('wbI', entryName, weighX + 34, ROAD - 46, { x: weighX - 60, y: ROAD - 120, w: 200, h: 160 });

  // North of the road: posting yard, transshipment yard, export yard.
  let x = gateX + 290;
  x = yard('hold', ['Posting yard'], live.holdCap, live.holdCap > 60 ? 5 : 4, 22, 40, 'hold', x) + 34;
  x = yard('ts', ['Transshipment yard'], live.yardCap, live.yardCap > 12 ? 3 : 2, 30, 44, 'ts', x) + 34;
  x = yard('xhold', ['Export yard'], Math.max(8, exportWaiting + 8), exportWaiting > 52 ? 5 : 4, 22, 40, 'xhold', x) + 34;
  const northEnd = x;

  // South of the road: the warehouse sheds in one or two rows, as long as the yards across the road allow. A shed has
  // truck doors along both long sides; a lane runs past each side and a connector at each end joins the lanes to the road.
  const [, , , unloading, loading] = live.queues;
  const doorsPerSide = clamp(Math.ceil(((unloading + loading) * 1.4) / shedCount / 2), 3, 13);
  const shedH = 56;
  const rows = shedCount >= 4 ? 2 : 1;
  const perRow = Math.ceil(shedCount / rows);
  const shedX = gateX + 290;
  const shedW = clamp((northEnd - 58 - shedX - (perRow - 1) * 30) / perRow, doorsPerSide * 14 + 16, doorsPerSide * 14 + 110);
  const pitch = shedW + 30;
  const rowW = perRow * pitch - 30;
  const west = shedX - 24;
  const east = shedX + rowW + 24;
  const rowTop = (r) => ROAD + 84 + r * 116;
  const laneY = (j) => rowTop(j) - 30;
  for (let j = 0; j <= rows; j++) road(west - 8, laneY(j) - 8, east - west + 16, 16);
  [west, east].forEach((cx) => road(cx - 8, ROAD, 16, laneY(rows) - ROAD + 8));
  for (let n = 1; n <= shedCount; n++) {
    const r = Math.floor((n - 1) / perRow);
    const sx = shedX + ((n - 1) % perRow) * pitch;
    const sy = rowTop(r);
    site.sheds.push({ n, x: sx, y: sy, w: shedW, h: shedH });
    for (let b = 0; b < doorsPerSide * 2; b++) {
      const south = b >= doorsPerSide;
      const door = { x: sx + (shedW - (doorsPerSide - 1) * 14) / 2 + (b % doorsPerSide) * 14, y: south ? sy + shedH + 10 : sy - 10 };
      const ly = laneY(south ? r + 1 : r);
      const ways = [west, east].map((cx) => [door, { x: door.x, y: ly }, { x: cx, y: ly }, { x: cx, y: ROAD }]);
      space('bay', door.x, door.y, south ? -UP : UP, null, { shed: n, place: 'sheds', ways });
    }
  }
  cluster('sheds', range('Shed {n}', 'Sheds {a}–{b}', 1, shedCount), shedX + rowW / 2, (rowTop(0) + rowTop(rows - 1) + shedH) / 2,
    { x: west - 30, y: rowTop(0) - 70, w: east - west + 60, h: rowTop(rows - 1) + shedH + 140 - rowTop(0) });
  const southEnd = east + 34;
  const portEnd = Math.max(northEnd, southEnd) + 20;

  // Inland side: weighbridges for loaded local trucks and export trucks, then the inland gate.
  const exitName = range('Inland weighbridge {n}', 'Inland weighbridges {a}–{b}', entryCount + 1, entryCount + exitCount);
  zone('wbX', exitName, portEnd - 4, ROAD - 44 - exitCount * 18, 76, exitCount * 18 + 30, 'weighbridge');
  road(portEnd, ROAD - 40 - (exitCount - 1) * 18, 70, (exitCount - 1) * 18 + 24);
  for (let i = 0; i < exitCount; i++) {
    const px = portEnd + 34;
    const py = ROAD - 30 - i * 18;
    site.pads.push({ x: px - 11, y: py - 4, w: 22, h: 8, n: entryCount + i + 1 });
    space('wbX', px, py, 0, [{ x: px, y: py }, { x: px - 26, y: py }, { x: px - 36, y: ROAD }], { weighbridge: entryCount + i + 1 });
  }
  cluster('wbX', exitName, portEnd + 34, ROAD - 40, { x: portEnd - 60, y: ROAD - 130, w: 200, h: 170 });
  const inlandX = portEnd + 130;
  site.inlandX = inlandX;
  site.gates.push({ x: inlandX, key: 'igate', name: ['Inland gate'] });
  for (let i = 0; i < 4; i++) {
    lane('inlandOut', inlandX - 14 - i * 15, EASTBOUND, 0, 'igate');
    lane('inlandDesk', inlandX - 14 - i * 15, WESTBOUND, Math.PI, 'igate');
  }
  site.buildings.push({ desk: true, x: inlandX - 84, y: ROAD + 26, w: 70, h: 24, name: ['GPS desk'] });
  road(inlandX + 6, ROAD + 16, 150, 16);
  site.queueI = { x: inlandX + 96, y: ROAD - 24 };
  cluster('igate', ['Inland gate'], inlandX - 34, ROAD + 62, { x: inlandX - 150, y: ROAD - 90, w: 320, h: 180 });

  // Outside the port, inland: the stone yard, about 4 km out.
  const stoneX = inlandX + 300;
  site.far.push({ x0: inlandX + 170, x1: stoneX - 20, metres: 4000 });
  const stoneEnd = yard('stone', ['Stone yard'], 14, 2, 22, 40, 'stone', stoneX);
  site.far.forEach((f) => {
    f.scale = f.metres / (f.x1 - f.x0);
    site.breaks.push({ x: (f.x0 + f.x1) / 2, metres: f.metres });
  });

  // The application's own cameras, in four places: the border gate's inbound lanes, the weighbridges after it, the inland
  // weighbridges and the inland gate's outbound lanes (product owner, 2026-12-21). Each place has two to four views: a
  // plate camera per lane, a side camera per weighbridge, and a deck camera as well where a place has one weighbridge.
  // The first camera of a place carries that place's mark on the map.
  const camera = (id, name, view, kind, at, x, y, look) => {
    const slot = site.cameras.filter((c) => c.at === at).length;
    site.cameras.push({ id, name, view, kind, at, x, y, look, slot, pin: slot === 0 });
  };
  const laneCount = code === 'BEN' ? 3 : 2;
  for (let n = 1; n <= laneCount; n++) camera(`bgate${n}`, ['Border gate in, lane {n}', { n }], ['Lane {n}', { n }], 'gate', 'bgate', gateX + 4, ROAD - 30, { x: borderX - 10, y: ROAD - 80, w: 280, h: 160 });
  ['wbI', 'wbX'].forEach((at) => {
    const pads = site.pads.filter((p) => (at === 'wbI' ? p.entry : !p.entry));
    const inland = at === 'wbX';
    pads.forEach((p) => {
      const views = pads.length > 1 ? [['weighbridge', '', ['Weighbridge {n}', { n: p.n }]]] : [['weighbridge', ', side', ['Side']], ['deck', ', deck', ['Deck']]];
      views.forEach(([kind, suffix, view]) => camera(`wb${p.n}${kind}`, [`${inland ? 'Inland weighbridge' : 'Weighbridge'} {n}${suffix}`, { n: p.n }], view, kind, at, p.x + 11, p.y - 12, site.clusters[at].look));
    });
  });
  for (let n = 1; n <= laneCount; n++) camera(`igate${n}`, ['Inland gate out, lane {n}', { n }], ['Lane {n}', { n }], 'gate', 'igate', inlandX - 4, ROAD - 30, site.clusters.igate.look);

  if (hasPax) zone('pax', ['Passenger terminal'], 100, 130, 150, 120, 'pax');
  if (hasBus) zone('bus', ['Bus parking'], 100, 268, 150, 64, 'bus', { buses: live.busesInTerminal });
  if (hasRail) site.rail = { y: laneY(rows) + 56, x0: 110, x1: Math.max(southEnd, shedX + 600), wagons: live.wagonsInSiding ?? 0 };
  const height = (site.rail ? site.rail.y + 30 : laneY(rows) + 44) + 40;

  fillSheds(site, live);
  site.port = { x: borderX + 4, y: 90, w: inlandX - borderX - 4, h: height - 130 };
  let right = stoneEnd + 60;
  // Benapole is being extended. The new zone is an empty box past the stone yard: the map already has its place, and
  // no truck goes there until it opens.
  if (code === 'BEN') {
    const newZone = { x: right + 90, y: 130, w: 560, h: height - 210 };
    site.newZone = newZone;
    right = newZone.x + newZone.w + 60;
    cluster('newZone', ['New zone'], newZone.x + newZone.w / 2, newZone.y + newZone.h / 2, { x: newZone.x - 60, y: newZone.y - 70, w: newZone.w + 120, h: newZone.h + 140 });
  }
  site.bounds = { x: -440, y: 70, w: right + 440, h: height - 50 };
  return site;
}

// How full each shed is: spread around the port's own figure and scaled, so the sheds add up to it.
function fillSheds(site, live) {
  const average = live.shedCap ? live.shedT / live.shedCap : 0.6;
  const spread = (n) => { const v = Math.sin(n * 12.9898 + site.shedCount) * 43758.5453; return v - Math.floor(v); };
  let parts = site.sheds.map((s) => clamp(average + (spread(s.n) - 0.5) * 0.42, 0.05, 1));
  for (let i = 0; i < 6; i++) {
    const k = average / (parts.reduce((a, b) => a + b, 0) / parts.length);
    parts = parts.map((f) => clamp(f * k, 0.05, 1));
  }
  site.sheds.forEach((s, i) => { s.full = parts[i]; s.capacity = live.shedCap / site.shedCount; });
}

export const isOutsideX = (site, x) => x < site.borderX || x > site.inlandX;

// ---------- roads ----------
// Splits a path where it enters a stretch that is drawn short, so each piece has one scale.
function splitFar(site, points) {
  const out = [points[0]];
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1];
    const b = points[i];
    if (a.y === b.y) {
      site.far.flatMap((f) => [f.x0, f.x1]).filter((x) => (x - a.x) * (x - b.x) < 0)
        .sort((p, q) => (b.x > a.x ? p - q : q - p)).forEach((x) => out.push({ x, y: a.y }));
    }
    out.push(b);
  }
  return out;
}

export function roadLength(site, a, b) {
  const drawn = Math.hypot(b.x - a.x, b.y - a.y);
  if (a.y !== b.y) return drawn;
  const mid = (a.x + b.x) / 2;
  const far = site.far.find((f) => mid > f.x0 && mid < f.x1);
  return far ? drawn * far.scale : drawn;
}

const endOf = (way) => way[way.length - 1];
// A shed has a way out at each end of its row; take the one nearer to where the truck is going.
function wayOut(space, towardX) {
  if (!space.ways) return space.way;
  return [...space.ways].sort((a, b) => Math.abs(endOf(a).x - towardX) - Math.abs(endOf(b).x - towardX))[0];
}

export function route(site, from, to) {
  const out = wayOut(from, to.x);
  const into = wayOut(to, from.x);
  const ax = endOf(out).x;
  const bx = endOf(into).x;
  const y = bx >= ax ? EASTBOUND : WESTBOUND;
  return splitFar(site, [...out.slice(0, -1), { x: ax, y }, { x: bx, y }, ...into.slice(0, -1).reverse()]);
}
