// The live map's trucks and their journeys (demonstration). The GPS rule it follows: every truck carries a GPS device
// from the gate it enters by to the gate it leaves by. Foreign trucks get it at the border gate, local trucks at the
// inland gate; stone trucks stay tracked out to the stone yard and export trucks stay tracked across the border.
// Trucks queuing outside a gate have no device yet: they are counted, never shown as a live position.
//
// How many trucks stand at each stage comes from the dashboard's own figures (data/portOperations.js), so the map
// opens agreeing with the other Dashboard tabs; from there the trucks move on their own.
import { PILOT_PORTS, portOperations } from '../data/portOperations';
import { dateNow, now, runAt, speed } from './clock';
import {
  AGENTS, between, driverName, EXPORT_CARGO, EXPORTERS, foreignPlate, IMPORT_CARGO, IMPORTERS, localPlate, pick, random, reseed, STONE_BUYERS, STONE_CARGO,
} from './samples';
import { buildSite, EASTBOUND, isOutsideX, ROAD, roadLength, route, WESTBOUND } from './site';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// ---------- stages ----------
// Truck types: F foreign import, FT foreign for transshipment, FS foreign with stone, L local collecting an import,
// LT local at transshipment, X local export.
const PLANS = {
  F: ['queueB', 'gate', 'weigh', 'hold', 'unload', 'exitB'],
  FT: ['queueB', 'gate', 'weigh', 'ts', 'exitB'],
  FS: ['queueB', 'gate', 'weigh', 'dump', 'exitB'],
  L: ['queueI', 'inland', 'call', 'load', 'weighOut', 'exitI'],
  LT: ['queueI', 'inland', 'ts', 'weighOut', 'exitI'],
  X: ['queueI', 'inland', 'xHold', 'xWeigh', 'xRelease', 'xCross', 'xUnload', 'exitI'],
};
// imp / exp: which of the dashboard's stage times applies (share: part of it); minutes: a fixed sample time.
export const STAGES = {
  queueB: { imp: 0, kind: 'waiting', queued: true },
  queueI: { exp: 0, kind: 'waiting', queued: true },
  gate: { minutes: 4, kind: 'handling', pool: 'gateDesk' },
  inland: { minutes: 3, kind: 'handling', pool: 'inlandDesk' },
  weigh: { imp: 1, kind: 'handling', pool: 'wbI' },
  hold: { imp: 2, kind: 'waiting', pool: 'hold' },
  unload: { imp: 3, kind: 'handling', pool: 'bay' },
  exitB: { imp: 6, kind: 'waiting', pool: 'gateOut' },
  ts: { imp: 5, kind: 'handling', pool: 'ts' },
  call: { imp: 4, share: 0.45, kind: 'waiting', pool: 'ett' },
  load: { imp: 4, share: 0.55, kind: 'handling', pool: 'bay' },
  weighOut: { imp: 1, kind: 'handling', pool: 'wbX' },
  exitI: { imp: 6, share: 0.5, kind: 'waiting', pool: 'inlandOut' },
  xHold: { exp: 1, kind: 'waiting', pool: 'xhold' },
  xWeigh: { exp: 2, kind: 'handling', pool: 'wbX' },
  xRelease: { exp: 3, kind: 'waiting', pool: 'xhold' },
  xCross: { exp: 4, kind: 'waiting', pool: 'gateOut' },
  xUnload: { minutes: 70, kind: 'handling', pool: 'fy' },
  dump: { minutes: 30, kind: 'handling', pool: 'stone' },
};
// Share of foreign arrivals that carry stone to the stone yard (sample).
const STONE_SHARE = { BEN: 0.06, BHO: 0.08, BUR: 0.45 };
const STONE_OUT = { BEN: 14, BHO: 2, BUR: 9 };
// In a followed demo journey every wait is this short, so the whole journey plays in a few minutes.
const DEMO_WAIT = 55;
// Over usual by more than this and a truck has waited too long.
const GRACE = 900;

function stageTime(port, stage, demo) {
  const s = STAGES[stage];
  if (s.minutes) return { usual: s.minutes * 60, typical: demo ? DEMO_WAIT : s.minutes * 66 };
  const [times, i] = s.imp !== undefined ? [port.importTimes, s.imp] : [port.exportTimes, s.exp];
  const share = (s.share ?? 1) * 60;
  return { usual: times.usual[i] * share, typical: demo ? DEMO_WAIT : times.today[i] * share };
}
// Most stays are near the typical time; one in eight runs well over.
const stayFor = (typical) => typical * (0.55 + random() * 0.9) * (random() < 0.12 ? 2.2 : 1);

export const taka = (n) => `BDT\u00a0${n.toFixed(2)}`;
export const DESTINATION = {
  gate: 'the border gate', inland: 'the inland gate', weigh: 'the weighbridge', hold: 'the holding area', unload: 'the shed', exitB: 'the border gate', ts: 'the transshipment yard',
  call: 'the empty truck terminal', load: 'the shed', weighOut: 'the weighbridge', exitI: 'the inland gate', xHold: 'the export holding area', xWeigh: 'the weighbridge',
  xRelease: 'the export holding area', xCross: 'the border gate', xUnload: 'the unloading yard across the border', dump: 'the stone yard',
};

// ---------- one truck ----------
function consignment(port, kind) {
  const base = { agent: pick(AGENTS) };
  if (kind === 'stone') return [{ ...base, no: `IGM-2026-${between(40100, 49800)}`, cargo: pick(STONE_CARGO), tonnes: between(180, 260) / 10, owner: pick(STONE_BUYERS), customs: pick(['Assessed, duty paid', 'Released by Customs']) }];
  if (kind === 'exp') return [{ ...base, no: `EXP-2026-${between(10100, 18800)}`, cargo: pick(EXPORT_CARGO), tonnes: between(80, 160) / 10, owner: pick(EXPORTERS), customs: pick(['Bill of Export lodged', 'Assessed']) }];
  const count = random() < 0.18 ? 2 : 1;
  return Array.from({ length: count }, () => ({
    agent: pick(AGENTS), no: `IGM-2026-${between(40100, 49800)}`, cargo: pick(IMPORT_CARGO).name, tonnes: between(60, 110) / (count * 5), owner: pick(IMPORTERS),
    customs: pick(['Bill of Entry not yet lodged', 'Bill of Entry lodged', 'Assessed, duty paid', 'Released by Customs']),
  }));
}

function makeTruck(port, type) {
  const foreign = type[0] === 'F';
  const kind = { FS: 'stone', X: 'exp' }[type] ?? 'imp';
  port.made += 1;
  const truck = {
    id: `${port.code}-${port.made}`, port, type, foreign, kind, device: null, plate: foreign ? foreignPlate() : localPlate(),
    driver: driverName(foreign), phone: `•••• ••• ${between(100, 999)}`, licence: `•••• ${between(1000, 9999)}`,
    plan: PLANS[type], step: 0, history: [], track: [], fade: 0, why: null, speed: 3.6 + random() * 1.4, manifests: consignment(port, kind),
  };
  if (kind === 'imp') {
    const range = IMPORT_CARGO.find((c) => c.name === truck.manifests[0].cargo).sheds;
    truck.sheds = range.map((n) => clamp(Math.ceil((n * port.site.shedCount) / 42), 1, port.site.shedCount));
  }
  if (kind === 'exp') {
    const of = between(3, 8);
    truck.consignment = { of, in: between(1, of) };
  }
  truck.load = truck.manifests.reduce((s, m) => s + m.tonnes, 0);
  if (foreign) { truck.charge = 475 + between(0, 9) * 50; truck.paid = random() < 0.8; }
  return truck;
}

function switchOn(truck, at) {
  truck.device = { id: `GT-${String(between(1, 9999)).padStart(4, '0')}`, battery: between(55, 100), lostAt: null, offset: random() * 15, gate: truck.foreign ? 'bgate' : 'igate', on: at };
  addEvent(truck, ['GPS device {device} switched on at the {gate}', { device: truck.device.id, gate: truck.foreign ? 'border gate' : 'inland gate' }], at);
}

// ---------- spaces ----------
const poolOf = (truck, stage) => (stage === 'xRelease' && truck.held ? 'customs' : STAGES[stage].pool);
const allowed = (truck, space) => {
  if (!space.shed) return true;
  if (truck.shed) return space.shed === truck.shed;
  return !truck.sheds || (space.shed >= truck.sheds[0] && space.shed <= truck.sheds[1]);
};

function freeSpace(truck, stage) {
  const { port } = truck;
  const key = poolOf(truck, stage);
  const pool = port.site.pools[key];
  const free = pool.filter((s) => !s.used);
  const fitting = free.filter((s) => allowed(truck, s));
  if (free.length) return pick(fitting.length ? fitting : free);
  // Full (a weighbridge that is down, say): the truck stands in line beside the place.
  port.overflow += 1;
  const base = pick(pool);
  const line = port.site.zones[key]?.overflow;
  const at = line ? { x: line.x + line.dx * (port.overflow % 12), y: line.y } : { x: base.x + (random() - 0.5) * 10, y: base.y + (random() - 0.5) * 10 };
  const from = (way) => way && [at, ...way.slice(1)];
  return { ...base, ...at, way: from(base.way), ways: base.ways?.map(from), used: null, overflow: true };
}
function takeSpace(truck, stage) {
  const space = freeSpace(truck, stage);
  space.used = truck.id;
  if (space.shed) truck.shed = space.shed;
  return space;
}
// A space the truck used earlier today, for the journey so far. Not reserved.
function earlierSpace(truck, stage) {
  const pool = truck.port.site.pools[poolOf(truck, stage)];
  const fitting = pool.filter((s) => allowed(truck, s));
  const space = pick(fitting.length ? fitting : pool);
  if (space.shed && !truck.shed) truck.shed = space.shed;
  return space;
}

// Why the truck is where it is, as the port in-charge would say it (worded in wording.js).
function setReason(truck, stage, late) {
  const r = random();
  const { demo } = truck;
  truck.blocked = false;
  switch (stage) {
    case 'hold':
      truck.why = late ? 'shedFull' : r < 0.5 ? 'toPost' : 'posted';
      if (truck.why === 'posted') truck.shed = between(...truck.sheds);
      break;
    case 'unload': truck.why = r < 0.16 && !demo ? 'noLabour' : 'unloading'; truck.labour = `L-${between(1, 24)}`; break;
    case 'call': truck.why = r < 0.35 && !demo ? 'release' : 'call'; truck.shed ??= between(1, truck.port.site.shedCount); break;
    case 'load': truck.why = 'loading'; truck.labour = `L-${between(1, 24)}`; break;
    case 'ts': truck.why = !truck.foreign ? 'tsLoad' : r < 0.4 && !demo ? 'tsWait' : 'tsMove'; break;
    case 'exitB':
      if (demo) truck.paid = true;
      truck.why = truck.paid ? (r < 0.5 ? 'bgb' : 'returning') : r < 0.4 ? 'unpaid' : 'bgb';
      truck.blocked = truck.why === 'unpaid';
      break;
    case 'exitI': truck.why = r < 0.3 && !demo ? 'passUnpaid' : 'cleared'; break;
    case 'xRelease': truck.why = truck.held ? 'held' : r < 0.6 || demo ? 'release' : 'exportUnpaid'; truck.blocked = Boolean(truck.held); break;
    default: truck.why = stage;
  }
}

function placeAt(truck, stage, elapsed) {
  const time = stageTime(truck.port, stage, truck.demo);
  let stay = stayFor(time.typical);
  if (elapsed > stay) stay = elapsed + 60 + random() * time.typical * 0.5;
  Object.assign(truck, { stage, moving: false, since: now() - elapsed, until: now() - elapsed + stay, usual: time.usual });
  if (STAGES[stage].queued) { truck.space = null; truck.why = stage; return; }
  stand(truck, takeSpace(truck, stage));
  setReason(truck, stage, elapsed > time.usual + GRACE);
  if (truck.blocked) truck.until += 600 + random() * 1800;
}
function stand(truck, space) { Object.assign(truck, { space, x: space.x, y: space.y, h: space.h }); }

// ---------- the journey so far: stops and events, with their times ----------
function addStop(truck, stage, space, at) {
  truck.history.push({ stop: stage, at, until: null, x: space.x, y: space.y, weighbridge: space.weighbridge, shed: space.shed, held: truck.held });
  truck.track.push({ x: space.x, y: space.y, t: at });
}
export const lastStop = (truck) => truck.history.findLast((h) => h.stop);
function endStop(truck, at) {
  const stop = lastStop(truck);
  if (!stop || stop.until !== null) return;
  stop.until = at;
  truck.track.push({ x: stop.x, y: stop.y, t: at });
}
function addEvent(truck, text, at, crossing) { truck.history.push({ event: text, at, crossing }); }
const arrivedOutside = (truck) => [truck.foreign ? 'Arrived outside the border gate (counted, not tracked yet)' : 'Arrived outside the inland gate (counted, not tracked yet)'];

// ---------- driving ----------
function setPath(truck, points) {
  const { site } = truck.port;
  const along = [0];
  for (let i = 1; i < points.length; i++) along.push(along[i - 1] + roadLength(site, points[i - 1], points[i]));
  Object.assign(truck, { path: points, along, length: along[along.length - 1], departed: now(), moving: true, legStart: truck.track.length });
  points.forEach((p, i) => truck.track.push({ x: p.x, y: p.y, t: truck.departed + along[i] / truck.speed }));
}
// Sets a truck some way along its road, as if it had left `seconds` earlier.
function leftEarlier(truck, seconds) {
  truck.departed -= seconds;
  for (let i = truck.legStart; i < truck.track.length; i++) truck.track[i].t -= seconds;
  const stop = lastStop(truck);
  if (stop?.until != null) stop.until -= seconds;
}
export function positionOf(truck, at = now()) {
  if (!truck.moving) return { x: truck.x, y: truck.y, h: truck.h ?? 0, d: 0 };
  const { along, path } = truck;
  const d = clamp((at - truck.departed) * truck.speed, 0, truck.length);
  let i = 1;
  while (i < along.length - 1 && along[i] < d) i++;
  const [a, b] = [path[i - 1], path[i]];
  const f = (d - along[i - 1]) / (along[i] - along[i - 1] || 1);
  return { x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f, h: Math.atan2(b.y - a.y, b.x - a.x), d };
}
// The piece of the truck's road between two distances along it.
export function roadBetween(truck, from, to) {
  const out = [];
  const { along, path } = truck;
  for (let i = 1; i < path.length; i++) {
    if (along[i] < from) continue;
    if (along[i - 1] > to) break;
    const at = (d) => {
      const f = (d - along[i - 1]) / (along[i] - along[i - 1] || 1);
      return { x: path[i - 1].x + (path[i].x - path[i - 1].x) * f, y: path[i - 1].y + (path[i].y - path[i - 1].y) * f };
    };
    if (!out.length) out.push(at(Math.max(from, along[i - 1])));
    out.push(at(Math.min(to, along[i])));
  }
  return out;
}
// Everywhere the truck has been today, with times.
export function travelled(truck, at = now()) {
  const points = truck.track.filter((p) => p.t <= at);
  if (truck.moving && !truck.done) points.push({ ...positionOf(truck, at), t: at });
  return points;
}

// A truck that stays tracked while it is outside the port says so each time it passes a gate.
function crossing(truck, gate, west) {
  if (gate === 'border') return [west ? 'Out through the border gate to cross, GPS stays on' : 'Back in through the border gate, empty'];
  return [west ? 'Back in through the inland gate, empty' : 'Out through the inland gate to the stone yard, GPS stays on'];
}
function crossings(truck, from, to) {
  const { gateX, inlandX } = truck.port.site;
  return [[gateX, 'border'], [inlandX, 'inland']].filter(([x]) => (from - x) * (to - x) < 0).map(([, gate]) => crossing(truck, gate, to < from));
}

// What happened before the map opened: the stages already done, laid out backwards from the current one along real roads.
function seedHistory(truck) {
  const { site } = truck.port;
  const legs = truck.plan.slice(0, truck.step).map((stage) => ({
    stage, stay: stayFor(stageTime(truck.port, stage).typical) + 30, space: STAGES[stage].queued ? null : earlierSpace(truck, stage),
  }));
  const stops = [...legs.filter((l) => l.space).map((l) => l.space), ...(truck.space ? [truck.space] : [])];
  const drives = stops.slice(1).map((space, i) => {
    const points = route(site, stops[i], space);
    const metres = points.slice(1).reduce((s, p, j) => s + roadLength(site, points[j], p), 0);
    return { points, seconds: metres / truck.speed };
  });
  let at = truck.since - legs.reduce((s, l) => s + l.stay, 0) - drives.reduce((s, d) => s + d.seconds, 0);
  legs.forEach((leg) => {
    if (!leg.space) { addEvent(truck, arrivedOutside(truck), at); at += leg.stay; return; }
    if (!truck.device) switchOn(truck, at);
    addStop(truck, leg.stage, leg.space, at);
    at += leg.stay;
    endStop(truck, at);
    const drive = drives.shift();
    if (!drive) return;
    const { points, seconds } = drive;
    const time = (i) => at + (seconds * i) / (points.length - 1 || 1);
    points.forEach((p, i) => {
      truck.track.push({ x: p.x, y: p.y, t: time(i) });
      if (i) crossings(truck, points[i - 1].x, p.x).forEach((text) => addEvent(truck, text, time(i), true));
    });
    at += seconds;
  });
  if (STAGES[truck.stage].queued) addEvent(truck, arrivedOutside(truck), truck.since);
  else {
    if (!truck.device) switchOn(truck, truck.since);
    addStop(truck, truck.stage, truck.space, truck.since);
  }
  truck.entered = truck.history[0].at;
}

// ---------- the live run ----------
// `id` changes when the trucks are built afresh, so a screen holding a truck from the old run can let it go.
export const world = { id: 0, ports: {}, feed: [], lastTick: 0, day: 0 };
export const PORT_CODES = PILOT_PORTS.map((p) => p.code);
const FEED_LENGTH = 200;

function report(truck, text, kind = 'move') {
  const { port } = truck;
  world.feed.unshift({ at: now(), port: port.code, portName: port.name, truck: truck.id, plate: truck.plate, text, kind });
  if (world.feed.length > FEED_LENGTH) world.feed.length = FEED_LENGTH;
}

function departureText(truck, from, next) {
  const tonnes = truck.load.toFixed(1);
  const [{ cargo }] = truck.manifests;
  switch (from) {
    case 'weigh': return next === 'dump' ? ['weighed {t} t of stone, driving out to the stone yard', { t: tonnes }] : ['weighed {t} t, on the way to {place}', { t: tonnes, place: DESTINATION[next] }];
    case 'hold': return ['posted to shed {n}, driving there', { n: truck.shed }];
    case 'unload': return ['unloaded at shed {n}, driving to the border gate empty', { n: truck.shed }];
    case 'dump': return ['stone dumped, driving back to the border gate empty'];
    case 'xCross': return ['crossing the border with {cargo}, GPS stays on', { cargo }];
    case 'xUnload': return ['unloaded across the border, driving back empty'];
    default: return ['driving to {place}', { place: DESTINATION[next] }];
  }
}
function arrivalText(truck, stage) {
  const { space } = truck;
  switch (stage) {
    case 'weigh': case 'xWeigh': return ['on weighbridge {n}', { n: space.weighbridge }];
    case 'weighOut': return ['weighed loaded at weighbridge {n}', { n: space.weighbridge }];
    case 'hold': return ['in the holding area, waiting for a shed'];
    case 'unload': return ['at shed {n}, unloading starts', { n: truck.shed }];
    case 'load': return ['called to shed {n} for loading', { n: truck.shed }];
    case 'exitB': return truck.blocked ? ['held at the border gate, truck charges of {amount} unpaid', { amount: taka(truck.charge) }] : ['at the border gate to leave, empty'];
    case 'exitI': return truck.why === 'passUnpaid' ? ['at the inland gate, Exit Pass waiting for payment'] : ['cleared to leave at the inland gate'];
    case 'ts': return ['at the transshipment yard'];
    case 'call': return ['in the empty truck terminal'];
    case 'xHold': return ['in the export holding area'];
    case 'xRelease': return truck.held ? ['moved to Customs examination'] : ['waiting for Customs release'];
    case 'xCross': return ['released, at the border gate to cross'];
    case 'xUnload': return ['at the unloading yard across the border'];
    case 'dump': return ['at the stone yard, dumping'];
    default: return null;
  }
}
// The stay is over: on to the next stage, or out of the port.
function moveOn(truck, quiet) {
  const { port, stage: from, space } = truck;
  if (space) space.used = null;
  if (!STAGES[from].queued) endStop(truck, now());
  truck.blocked = false;
  truck.step += 1;
  if (truck.step >= truck.plan.length) { driveOut(truck, from, space); return; }
  const next = truck.plan[truck.step];
  truck.heading = takeSpace(truck, next);
  if (STAGES[from].queued) {
    // Through the gate: the device goes on here, and only from here is the truck on the map.
    switchOn(truck, now());
    arrive(truck, next, true);
    truck.fade = 1;
    if (!quiet) report(truck, [truck.foreign ? 'in by the border gate, GPS device {device} on' : 'in by the inland gate, GPS device {device} on', { device: truck.device.id }], 'gate');
    return;
  }
  setPath(truck, route(port.site, space, truck.heading));
  Object.assign(truck, { next, stage: 'road', space: null });
  if (!quiet) report(truck, departureText(truck, from, next));
}
function arrive(truck, stage, quiet) {
  const time = stageTime(truck.port, stage, truck.demo);
  stand(truck, truck.heading);
  Object.assign(truck, { moving: false, stage, since: now(), until: now() + stayFor(time.typical), usual: time.usual });
  setReason(truck, stage, false);
  if (truck.blocked) truck.until += 600 + random() * 1500;
  addStop(truck, stage, truck.space, truck.since);
  const text = quiet ? null : arrivalText(truck, stage);
  if (text) report(truck, text, truck.blocked ? 'held' : 'move');
}
function driveOut(truck, from, space) {
  const { site } = truck.port;
  const border = from === 'exitB';
  const gate = { x: border ? site.gateX : site.inlandX, y: border ? WESTBOUND : EASTBOUND };
  setPath(truck, route(site, space, { ...gate, way: [gate, { x: gate.x, y: ROAD }] }));
  Object.assign(truck, { stage: 'road', next: 'gone', space: null, exit: border ? 'border gate' : 'inland gate' });
}
function leave(truck) {
  const at = now();
  const device = truck.device.id;
  addEvent(truck, ['Left by the {gate}, GPS device {device} returned', { gate: truck.exit, device }], at);
  report(truck, ['left by the {gate}, GPS device {device} returned', { gate: truck.exit, device }], 'gate');
  truck.port.trucks.splice(truck.port.trucks.indexOf(truck), 1);
  // A screen may still be following it, so it keeps its last position.
  const { x, y } = truck.track[truck.track.length - 1];
  Object.assign(truck, { done: at, moving: false, x, y });
}
function join(port, type, options) {
  const truck = Object.assign(makeTruck(port, type), options);
  placeAt(truck, truck.plan[0], options?.demo ? 90 : 0);
  addEvent(truck, arrivedOutside(truck), truck.since);
  truck.entered = truck.since;
  port.trucks.push(truck);
  return truck;
}

// Arrivals a second, from a whole day's traffic. The sample stage times add up to a shorter stay than the number of
// trucks in port implies, so arrivals are raised (at most fourfold) to keep "In port now" steady.
function arrivalRates(ops, stone) {
  const day = ops.periods.yesterday;
  const times = ops.periods.today.importStages;
  const stay = (times[0] + 4 + times[1] + times[2] + times[3] + times[6]) * 60;
  const perSecond = clamp(ops.live.inPort / stay / (day.E / 86400), 1, 4) / 86400;
  return {
    F: day.fIn * (0.9 - stone) * perSecond, FT: day.fIn * 0.1 * perSecond, FS: day.fIn * stone * perSecond,
    L: day.lIn * 0.85 * perSecond, LT: day.lIn * 0.15 * perSecond, X: day.xIn * perSecond,
  };
}

function buildPort(code) {
  const ops = portOperations(code, dateNow());
  const { live, periods, usual } = ops;
  const stone = STONE_SHARE[code];
  const port = {
    code, name: ops.name, trucks: [], made: 0, overflow: 0, due: {}, rates: arrivalRates(ops, stone),
    importTimes: { usual: usual.importStages, today: periods.today.importStages }, exportTimes: { usual: usual.exportStages, today: periods.today.exportStages },
  };
  port.site = buildSite({ code, size: Math.min(1, periods.yesterday.E / 320), live, hasPax: ops.hasPax, hasBus: ops.hasBus, hasRail: ops.hasRail });

  const foreignType = () => { const r = random(); return r < stone ? 'FS' : r < stone + 0.1 ? 'FT' : 'F'; };
  const add = (type, stage, count, onRoad) => {
    for (let i = 0; i < count; i++) {
      const truck = makeTruck(port, typeof type === 'function' ? type() : type);
      truck.step = truck.plan.indexOf(stage);
      const time = stageTime(port, stage);
      const elapsed = stage === 'hold' && random() < 0.3 ? time.usual + GRACE + random() * 5400 : random() * stayFor(time.typical);
      truck.held = stage === 'xRelease' && i < Math.min(2, Math.floor(count / 6));
      placeAt(truck, stage, elapsed);
      seedHistory(truck);
      port.trucks.push(truck);
      if (onRoad) putOnRoad(truck);
    }
  };
  const [gateB, weigh, hold, unload, load, ts, out] = live.queues;
  const [gateI, xHold, xWeigh, xRelease, xCross, across, back] = live.exportQueues;
  const part = (n, share) => Math.round(n * share);
  add(foreignType, 'queueB', gateB); add(foreignType, 'weigh', weigh);
  add('F', 'hold', hold); add('F', 'unload', unload);
  add('L', 'call', part(load, 0.45)); add('L', 'load', load - part(load, 0.45));
  add('FT', 'ts', Math.ceil(ts / 2)); add('LT', 'ts', Math.floor(ts / 2));
  add('F', 'exitB', part(out, 0.6)); add('L', 'exitI', out - part(out, 0.6));
  add('X', 'queueI', gateI); add('X', 'xHold', xHold); add('X', 'xWeigh', xWeigh); add('X', 'xRelease', xRelease); add('X', 'xCross', xCross); add('X', 'exitI', back);
  // Across the border most are unloading; some are on the road out and some on the way back.
  add('X', 'xUnload', across - 2 * part(across, 0.22)); add('X', 'xCross', part(across, 0.22), true); add('X', 'xUnload', part(across, 0.22), true);
  // Stone trucks out at the stone yard, which are not counted as in port.
  const stoneOut = STONE_OUT[code];
  add('FS', 'dump', stoneOut - part(stoneOut, 0.25) - part(stoneOut, 0.15)); add('FS', 'weigh', part(stoneOut, 0.25), true); add('FS', 'dump', part(stoneOut, 0.15), true);

  // As in any busy hour a few trucks are already on the move, two devices are low and one has no signal.
  const ready = port.trucks.filter((k) => !k.blocked && !k.moving && ['hold', 'unload'].includes(k.stage));
  for (let i = 0; i < Math.min(ready.length, Math.round(5 * port.site.shedCount / 42) + 1); i++) {
    const truck = pick(ready);
    if (truck.moving) continue;
    moveOn(truck, true);
    leftEarlier(truck, (truck.length / truck.speed) * random() * 0.7);
    truck.lastX = positionOf(truck).x;
  }
  const standing = port.trucks.filter((k) => k.device && !k.moving);
  pick(standing).device.battery = between(8, 16);
  pick(standing).device.battery = between(9, 18);
  pick(standing).device.lostAt = now() - between(320, 500);
  port.devices = Math.max(20, Math.ceil((port.trucks.filter((k) => k.device).length * 1.45) / 10) * 10);
  return port;
}
// Puts a truck somewhere on the stretch of its road that lies outside the port.
function putOnRoad(truck) {
  const { site } = truck.port;
  moveOn(truck, true);
  const start = truck.departed;
  const outside = [];
  for (let d = 0; d <= truck.length; d += 10) if (isOutsideX(site, positionOf(truck, start + d / truck.speed).x)) outside.push(d);
  const d = outside[Math.floor(outside.length * (0.1 + random() * 0.8))] ?? truck.length / 2;
  leftEarlier(truck, d / truck.speed);
  const points = roadBetween(truck, 0, d);
  points.slice(1).forEach((p, i) => crossings(truck, points[i].x, p.x).forEach((text) => addEvent(truck, text, truck.departed, true)));
  truck.lastX = positionOf(truck).x;
}

const dayOf = (at) => Math.floor(at / 86400);
function build() {
  reseed();
  world.id += 1;
  world.lastTick = now();
  world.day = dayOf(now());
  world.feed = [];
  PORT_CODES.forEach((code) => { world.ports[code] = buildPort(code); });
  // The last half hour, so the activity list is not empty when the map opens.
  world.feed = PORT_CODES.flatMap((code) => world.ports[code].trucks.flatMap((truck) => truck.history
    .filter((h) => h.at > now() - 1800 && h.at <= now() && (h.stop || h.crossing))
    .map((h) => ({
      at: h.at, port: code, portName: world.ports[code].name, truck: truck.id, plate: truck.plate, kind: 'move',
      text: h.event ?? ['arrived at {place}', { place: DESTINATION[h.stop] }],
    })))).sort((a, b) => b.at - a.at).slice(0, FEED_LENGTH);
}

const TICK = 250;
// A longer gap than this (the computer slept, the tab was away) is not played back: the trucks are built afresh.
const LONGEST_GAP = 120;
let timer = null;
let lastRun = 0;

function tick() {
  const wall = Date.now() / 1000;
  const gap = wall - lastRun;
  lastRun = wall;
  if (gap > LONGEST_GAP || dayOf(now()) !== world.day) { if (gap > LONGEST_GAP) runAt(1); build(); return; }
  const at = now();
  const seconds = at - world.lastTick;
  world.lastTick = at;
  PORT_CODES.forEach((code) => {
    const port = world.ports[code];
    Object.entries(port.rates).forEach(([type, rate]) => {
      port.due[type] = (port.due[type] ?? random()) + rate * seconds;
      for (; port.due[type] >= 1; port.due[type] -= 1) join(port, type);
    });
    for (let i = port.trucks.length - 1; i >= 0; i--) step(port.trucks[i], at);
  });
}
function step(truck, at) {
  if (truck.fade > 0) truck.fade = Math.max(0, truck.fade - 0.08);
  if (truck.moving) {
    const p = positionOf(truck, at);
    if (truck.lastX !== undefined) crossings(truck, truck.lastX, p.x).forEach((text) => { addEvent(truck, text, at, true); report(truck, text); });
    truck.lastX = p.x;
    if (p.d >= truck.length) { if (truck.next === 'gone') leave(truck); else arrive(truck, truck.next, false); }
  } else if (at >= truck.until) {
    if (truck.why === 'unpaid') { truck.paid = true; report(truck, ['paid truck charges of {amount}, exit cleared', { amount: taka(truck.charge) }]); }
    if (truck.why === 'shedFull' || truck.why === 'toPost') truck.shed = between(...truck.sheds);
    moveOn(truck, false);
  }
}

// Runs the port while a map is on screen. Returns the function that stops it.
export function start() {
  const fresh = Date.now() / 1000 - lastRun <= LONGEST_GAP && speed() === 1 && world.id > 0;
  if (!fresh) { runAt(1); build(); }
  lastRun = Date.now() / 1000;
  timer = setInterval(tick, TICK);
  return () => clearInterval(timer);
}

// A faster clock for a demo. Live means the real time again, so the trucks are set back to it.
export function setSpeed(next) {
  if (next === speed()) return;
  runAt(next);
  if (next === 1) build();
  else world.lastTick = now();
}

// Starts a truck at the beginning of its journey, with every wait shortened, for the map to follow.
export function startJourney(code, type, atSpeed) {
  setSpeed(atSpeed);
  const truck = join(world.ports[code], type, { demo: true });
  moveOn(truck, false);
  return truck;
}

// ---------- reading the state ----------
export const isQueued = (truck) => Boolean(STAGES[truck.stage]?.queued);
export const isOutside = (truck) => !isQueued(truck) && isOutsideX(truck.port.site, positionOf(truck).x);

// moving, handling (being weighed, loaded or unloaded), waiting, over (waiting too long), blocked (held up).
export function statusOf(truck, at = now()) {
  if (truck.moving || truck.done) return 'moving';
  if (truck.blocked) return 'blocked';
  const elapsed = at - truck.since;
  const handling = STAGES[truck.stage].kind === 'handling' && !['noLabour', 'tsWait'].includes(truck.why);
  if (handling) return elapsed > truck.usual * 1.6 + 600 ? 'over' : 'handling';
  return elapsed > truck.usual + GRACE ? 'over' : 'waiting';
}
export const needsAttention = (status) => status === 'over' || status === 'blocked';

export function countTrucks(trucks) {
  const n = { inPort: 0, queued: 0, inside: 0, outside: 0, across: 0, stone: 0, moving: 0, handling: 0, waiting: 0, over: 0, blocked: 0, noSignal: 0, lowBattery: 0, tracked: 0 };
  const at = now();
  trucks.forEach((truck) => {
    if (isQueued(truck)) { n.inPort += 1; n.queued += 1; return; }
    if (isOutside(truck)) { n.outside += 1; n[truck.kind === 'stone' ? 'stone' : 'across'] += 1; } else { n.inPort += 1; n.inside += 1; }
    n[statusOf(truck, at)] += 1;
    n.tracked += 1;
    if (truck.device.lostAt) n.noSignal += 1;
    if (truck.device.battery < 20) n.lowBattery += 1;
  });
  return n;
}

export const trucksAt = (port, place) => port.trucks.filter((k) => k.space?.place === place);
export const queueAt = (port, stage) => port.trucks.filter((k) => k.stage === stage);
export const findTruck = (id) => world.ports[id.split('-')[0]]?.trucks.find((k) => k.id === id);

// Places where trucks have waited longer than usual or are held up, worst first.
export function attentionPlaces(port) {
  const at = now();
  const places = {};
  port.trucks.forEach((truck) => {
    if (!truck.space) return;
    const status = statusOf(truck, at);
    if (needsAttention(status)) (places[truck.space.place] ??= []).push({ truck, status });
  });
  return Object.entries(places).map(([place, list]) => {
    const held = list.filter((e) => e.status === 'blocked');
    const reasons = {};
    (held.length ? held : list).forEach(({ truck }) => { reasons[truck.why] = (reasons[truck.why] ?? 0) + 1; });
    return {
      place, count: list.length, held: held.length, longest: Math.max(...list.map(({ truck }) => at - truck.since)),
      why: Object.keys(reasons).sort((a, b) => reasons[b] - reasons[a])[0],
    };
  }).sort((a, b) => (b.held > 0) - (a.held > 0) || b.count - a.count);
}

// Trucks in and out in each of the last twelve five-minute steps, from the dashboard's own running totals.
export function lastHour(codes) {
  const STEP = 5 * 60000;
  const totals = Array.from({ length: 13 }, (_, i) => {
    const at = new Date(dateNow().getTime() - (12 - i) * STEP);
    return codes.reduce((s, code) => { const { E, L } = portOperations(code, at).periods.today; return { in: s.in + E, out: s.out + L }; }, { in: 0, out: 0 });
  });
  // At midnight the totals start again from zero.
  const added = (a, b) => (b >= a ? b - a : b);
  return totals.slice(1).map((b, i) => ({ in: added(totals[i].in, b.in), out: added(totals[i].out, b.out) }));
}
