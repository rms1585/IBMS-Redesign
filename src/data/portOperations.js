// Port operations dashboard: demonstration figures for the three pilot ports (M-11; wireframe
// "Dashboard · port operations", 2026-12-08). Every view is built from one set of daily totals per port, so the
// overview, the bands and the charts agree. "Today" is worked out from the time of day in Bangladesh, so the
// screen makes sense at any hour and starts again from zero at 00:00.

// How traffic spreads over a day, by hour (00 to 23).
const W_IN = [2, 2, 1, 1, 1, 2, 5, 8, 11, 13, 14, 14, 13, 12, 12, 11, 10, 9, 8, 6, 5, 4, 3, 2];
const W_OUT = [3, 2, 2, 1, 1, 1, 3, 6, 9, 12, 13, 14, 14, 13, 12, 12, 11, 10, 9, 7, 6, 5, 4, 3];
const W_BANK = [0, 0, 0, 0, 0, 0, 0, 0, 0, 10, 14, 14, 12, 10, 12, 14, 12, 0, 0, 0, 0, 0, 0, 0];
// The passenger terminal is open 06:00 to 20:00 (sample).
const W_PAX = [0, 0, 0, 0, 0, 0, 4, 8, 11, 12, 12, 11, 10, 10, 10, 9, 9, 8, 6, 3, 0, 0, 0, 0];
const W_BUS = [0, 0, 0, 0, 0, 0, 2, 4, 5, 4, 3, 2, 2, 2, 3, 3, 2, 2, 1, 0, 0, 0, 0, 0];

// Import truck stages, and export truck stages (the agreed process flows).
export const IMPORT_STAGES = ['Border gate', 'Weighbridge', 'Holding area', 'Unloading', 'Loading', 'Transshipment', 'Gates out'];
export const EXPORT_STAGES = ['Inland gate', 'Holding area', 'Weighbridge', 'Release and payment', 'Border gate out', 'Back empty'];
const [GATE, WB, HOLD, UNL, , TS, EXIT] = [0, 1, 2, 3, 4, 5, 6];
const X_REL = 3;
const X_ACROSS = 5;

// Fees per passenger, bus and wagon are sample values, not BLPA's tariff.
const FEE = { pax: 50, conv: 10, bus: 500, wagon: 3000 };
const LAKH = 100000;
const VAT = 0.15;

export const PILOT_PORTS = [
  { code: 'BEN', name: 'Benapole' },
  { code: 'BHO', name: 'Bhomra' },
  { code: 'BUR', name: 'Burimari' },
];

// Daily totals for the last 7 days (oldest first). in/out: trucks through both gates; coll: cargo charges
// collected incl. VAT, BDT lakh. `now` is the live state of the port; `signals` feed "Needs attention".
const SPEC = {
  BEN: {
    days: { in: [318, 334, 322, 196, 305, 341, 326], out: [312, 329, 318, 205, 298, 333, 320], coll: [25.3, 26.4, 25.1, 13.9, 24.2, 28.6, 27.5] },
    prevWeek: { in: 2051, out: 2030, coll: 162.0 },
    now: { q: [18, 4, 40, 34, 27, 6, 9], eq: [6, 14, 2, 21, 5, 18, 4], holdCap: 40, shedT: 1694, shedCap: 1970, yard: [6, 10], shedDays: 9.6, shedDaysUsual: 8.8, lots30to60: 8, lotsOver60: 4, reExport: { lots: 12, dueSoon: 3 } },
    stages: { usual: [10, 8, 40, 60, 44, 35, 27], yesterday: [11, 8, 44, 61, 43, 36, 25], today: [12, 9, 56, 62, 41, 38, 21], week: [11, 8, 45, 61, 42, 35, 26] },
    xst: { usual: [8, 35, 8, 95, 12, 20], yesterday: [8, 38, 8, 99, 12, 21], today: [9, 48, 8, 118, 14, 22], week: [8, 39, 8, 101, 12, 21] },
    pax: { days: [6120, 6380, 6250, 5480, 6900, 7210, 6640], prevWeek: 43100, online: 0.62, bus: [44, 47, 45, 40, 49, 52, 46], busPrev: 310, busNow: 7, busUnpaid: 2 },
    rail: { wagons: [26, 0, 31, 0, 24, 29, 0], prevWeek: 104, todayWagons: 22, siding: 9, vehiclesWaiting: 5, unloading: 3, toRoad: 2 },
    signals: { holds: [{ body: 'Customs', word: 'Customs hold', trucks: 3 }], weighbridgeDown: false, weightFlags: 4 },
  },
  BHO: {
    days: { in: [116, 121, 113, 68, 109, 128, 120], out: [112, 118, 112, 74, 104, 122, 118], coll: [10.1, 10.6, 9.8, 5.2, 9.4, 11.3, 10.8] },
    prevWeek: { in: 742, out: 731, coll: 61.2 },
    now: { q: [3, 1, 6, 11, 8, 2, 12], eq: [2, 4, 1, 6, 1, 7, 2], holdCap: 25, shedT: 432, shedCap: 900, yard: [2, 6], shedDays: 6.1, shedDaysUsual: 6.0, lots30to60: 2, lotsOver60: 0, reExport: { lots: 2, dueSoon: 0 } },
    stages: { usual: [9, 7, 22, 56, 40, 30, 26], yesterday: [9, 7, 20, 56, 39, 31, 26], today: [8, 6, 18, 58, 38, 29, 25], week: [9, 7, 21, 57, 40, 30, 26] },
    xst: { usual: [7, 25, 7, 80, 10, 18], yesterday: [7, 24, 7, 78, 10, 18], today: [7, 22, 7, 76, 10, 17], week: [7, 25, 7, 80, 10, 18] },
    pax: { days: [520, 540, 505, 430, 560, 600, 545], prevWeek: 3600, online: 0.4, bus: null },
    rail: null,
    signals: { holds: [], weighbridgeDown: false, weightFlags: 0 },
  },
  BUR: {
    days: { in: [52, 55, 49, 30, 47, 58, 54], out: [50, 53, 48, 33, 45, 55, 52], coll: [3.4, 3.6, 3.1, 1.8, 3.0, 3.8, 3.6] },
    prevWeek: { in: 331, out: 325, coll: 21.0 },
    now: { q: [3, 6, 5, 4, 3, 1, 2], eq: [1, 3, 2, 2, 0, 4, 1], holdCap: 20, shedT: 245, shedCap: 700, yard: [3, 6], shedDays: 7.4, shedDaysUsual: 7.0, lots30to60: 3, lotsOver60: 1, reExport: { lots: 1, dueSoon: 0 } },
    stages: { usual: [12, 10, 40, 62, 43, 32, 26], yesterday: [12, 10, 42, 63, 44, 33, 27], today: [15, 38, 52, 70, 45, 36, 30], week: [12, 11, 41, 63, 44, 33, 26] },
    xst: { usual: [9, 30, 10, 85, 11, 20], yesterday: [9, 31, 10, 86, 11, 20], today: [10, 33, 36, 90, 12, 21], week: [9, 31, 11, 86, 11, 20] },
    pax: { days: [360, 380, 350, 300, 390, 420, 385], prevWeek: 2500, online: 0, bus: null },
    rail: null,
    signals: { holds: [{ body: 'BGB', word: 'BGB stop', trucks: 1 }], weighbridgeDown: true, weightFlags: 0 },
  },
};

const sum = (a) => a.reduce((s, v) => s + v, 0);
const pad = (n) => String(n).padStart(2, '0');

// Split a total over the hours in proportion to the weights, so the hours always add up to the total.
function spread(total, weights) {
  const w = sum(weights);
  if (!total || !w) return weights.map(() => 0);
  const out = weights.map((v) => Math.floor((total * v) / w));
  const order = weights.map((_, i) => i).sort((a, b) => weights[b] - weights[a]);
  for (let i = 0, left = total - sum(out); left > 0; i = (i + 1) % order.length) {
    if (weights[order[i]] > 0) { out[order[i]] += 1; left -= 1; }
  }
  return out;
}

// Share of a day's traffic that has passed by `hour` + `minutes`.
function shareBy(weights, hour, minutes) {
  return (sum(weights.slice(0, hour)) + weights[hour] * (minutes / 60)) / sum(weights);
}
const soFar = (weights, hour, minutes) => [...weights.slice(0, hour), weights[hour] * (minutes / 60)];

// Foreign truck unloading at a shed, entry to exit; export truck, inland gate to across the border.
export const importMinutes = (st) => st[GATE] + st[WB] + st[HOLD] + st[UNL] + st[EXIT];
export const exportMinutes = (st) => st[0] + st[1] + st[2] + st[3] + st[4];

// One period's figures, from trucks in (E), trucks out (L), cargo charges incl. VAT (lakh), passengers (X),
// buses (B) and wagons (G). Money is in taka.
export const IMPORT_HEADS = ['Storage (rent)', 'Handling', 'Truck entry fees', 'Weighbridge', 'Other charges'];
export const EXPORT_HEADS = ['Truck entry fees', 'Weighbridge', 'Halting', 'Return fee'];
const IMPORT_HEAD_SHARES = [0.38, 0.25, 0.18, 0.12, 0.07];
const EXPORT_HEAD_SHARES = [0.45, 0.3, 0.15, 0.1];

// Splits a whole amount by shares; the last share takes the rounding, so the parts add up exactly.
function splitBy(total, shares) {
  const parts = shares.slice(0, -1).map((sh) => Math.round(total * sh));
  return [...parts, total - parts.reduce((a, b) => a + b, 0)];
}

function figures(E, L, collLakh, X, B, G, online) {
  const f = { E, L };
  f.fIn = Math.round(E * 0.58); f.xIn = Math.round(E * 0.12); f.xBack = Math.round(E * 0.1); f.lIn = E - f.fIn - f.xIn - f.xBack;
  f.fOut = Math.round(L * 0.56); f.xOut = Math.round(L * 0.12); f.xDone = Math.round(L * 0.1); f.lOut = L - f.fOut - f.xOut - f.xDone;
  const cargo = (collLakh * LAKH) / (1 + VAT);
  f.impRev = Math.round(cargo * 0.88); f.expRev = Math.round(cargo) - f.impRev;
  f.paxIn = Math.round(X * 0.49); f.paxOut = X - f.paxIn;
  f.paxRev = f.paxOut * FEE.pax + Math.round(f.paxOut * online) * FEE.conv;
  f.bus = B; f.busRev = B * FEE.bus;
  f.wagons = G; f.railRev = G * FEE.wagon;
  f.rev = f.impRev + f.expRev + f.paxRev + f.busRev + f.railRev;
  f.vat = Math.round(f.rev * VAT);
  // Import: foreign trucks weighed and unloaded into sheds or transshipped; local trucks loaded out of sheds.
  f.weighed = f.fIn; f.overWeight = Math.round(f.fIn * 0.02);
  f.unloaded = Math.round(f.fIn * 0.85); f.transshipped = f.fIn - f.unloaded;
  f.unloadedT = f.unloaded * 16; f.transshippedT = f.transshipped * 17; f.importT = f.unloadedT + f.transshippedT;
  f.loaded = Math.round(f.lOut * 0.9); f.loadedT = f.loaded * 15;
  // Export: tonnes weighed, and the exceptions (refused across the border, cancelled by Customs).
  f.exportT = f.xIn * 18; f.refused = Math.floor(f.xIn / 40); f.cancelled = Math.floor(f.xIn / 60);
  // Passengers: a ticket is bought online or at the counter and marked used at the BLPA check on departure.
  f.online = Math.round(f.paxOut * online); f.counter = f.paxOut - f.online;
  f.unused = Math.round(f.paxOut * 0.03); f.sold = f.paxOut + f.unused;
  f.facilityRev = f.paxOut * FEE.pax; f.convenienceRev = f.online * FEE.conv;
  // Rail: trains of about 25 wagons, and how the wagons were handled.
  f.trains = G > 0 ? Math.max(1, Math.round(G / 25)) : 0;
  f.wagonsUnloaded = Math.round(G * 0.18); f.wagonsToRoad = Math.round(G * 0.14); f.wagonsPassThrough = Math.round(G * 0.04);
  f.wagonsSelfDriven = G - f.wagonsUnloaded - f.wagonsToRoad - f.wagonsPassThrough;
  // Charge heads: how each journey's revenue splits, excl. VAT.
  f.importHeads = splitBy(f.impRev, IMPORT_HEAD_SHARES);
  f.exportHeads = splitBy(f.expRev, EXPORT_HEAD_SHARES);
  return f;
}

// The time of day in Bangladesh (UTC+6, no daylight saving).
export function bangladeshClock(date = new Date()) {
  const d = new Date(date.getTime() + 6 * 3600 * 1000);
  return { hour: d.getUTCHours(), minutes: d.getUTCMinutes(), date: d };
}

const WEEKDAY = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
// "2026-12-08 (Tue)" (Annex 24.6).
export const dayLabel = (d) => `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())} (${WEEKDAY[d.getUTCDay()]})`;
// Day chart labels: "12-01 Tue".
const shortDay = (d) => `${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())} ${WEEKDAY[d.getUTCDay()]}`;
export const clockLabel = (date = new Date()) => {
  const { hour, minutes } = bangladeshClock(date);
  return `${pad(hour)}:${pad(minutes)}`;
};

export const HOURS = Array.from({ length: 24 }, (_, h) => pad(h));

function buildPort(code, now) {
  const s = SPEC[code];
  const { hour, minutes, date } = bangladeshClock(now);
  const day = (back) => new Date(date.getTime() - back * 86400000);
  const pd = s.pax?.days ?? Array(7).fill(0);
  const bd = s.pax?.bus ?? Array(7).fill(0);
  const rw = s.rail?.wagons ?? Array(7).fill(0);
  const online = s.pax?.online ?? 0;
  const days = pd.map((_, j) => figures(s.days.in[j], s.days.out[j], s.days.coll[j], pd[j], bd[j], rw[j], online));
  const last = 6;
  const share = (w) => shareBy(w, hour, minutes);

  // Today so far runs a little ahead of yesterday at the same hours; the comparison is with those same hours.
  const today = figures(
    Math.round(s.days.in[last] * share(W_IN) * 1.04), Math.round(s.days.out[last] * share(W_OUT) * 1.03),
    s.days.coll[last] * share(W_BANK) * 1.05, Math.round(pd[last] * share(W_PAX) * 1.04), Math.round(bd[last] * share(W_BUS)),
    s.rail ? Math.round(s.rail.todayWagons * Math.min(1, share(W_IN) * 1.6)) : 0, online,
  );
  today.prev = figures(
    Math.round(s.days.in[last] * share(W_IN)), Math.round(s.days.out[last] * share(W_OUT)), s.days.coll[last] * share(W_BANK),
    Math.round(pd[last] * share(W_PAX)), Math.round(bd[last] * share(W_BUS)), rw[last], online,
  );
  today.series = {
    labels: HOURS,
    upTo: hour,
    in: spread(today.E, soFar(W_IN, hour, minutes)).concat(Array(23 - hour).fill(null)),
    out: spread(today.L, soFar(W_OUT, hour, minutes)).concat(Array(23 - hour).fill(null)),
    paxIn: spread(today.paxIn, soFar(W_PAX, hour, minutes)).concat(Array(23 - hour).fill(null)),
    paxOut: spread(today.paxOut, soFar(W_PAX, hour, minutes)).concat(Array(23 - hour).fill(null)),
    impIn: spread(today.fIn + today.lIn, soFar(W_IN, hour, minutes)).concat(Array(23 - hour).fill(null)),
    impOut: spread(today.fOut + today.lOut, soFar(W_OUT, hour, minutes)).concat(Array(23 - hour).fill(null)),
    expIn: spread(today.xIn, soFar(W_IN, hour, minutes)).concat(Array(23 - hour).fill(null)),
    expOut: spread(today.xOut, soFar(W_OUT, hour, minutes)).concat(Array(23 - hour).fill(null)),
  };

  const yesterday = { ...days[last], prev: days[last - 1] };
  yesterday.series = {
    labels: HOURS, upTo: 23,
    in: spread(yesterday.E, W_IN), out: spread(yesterday.L, W_OUT), paxIn: spread(yesterday.paxIn, W_PAX), paxOut: spread(yesterday.paxOut, W_PAX),
    impIn: spread(yesterday.fIn + yesterday.lIn, W_IN), impOut: spread(yesterday.fOut + yesterday.lOut, W_OUT),
    expIn: spread(yesterday.xIn, W_IN), expOut: spread(yesterday.xOut, W_OUT),
  };

  const week = days.reduce((acc, f) => {
    Object.keys(f).forEach((k) => {
      acc[k] = Array.isArray(f[k]) ? f[k].map((v, i) => (acc[k]?.[i] ?? 0) + v) : (acc[k] ?? 0) + f[k];
    });
    return acc;
  }, {});
  week.prev = figures(s.prevWeek.in, s.prevWeek.out, s.prevWeek.coll, s.pax?.prevWeek ?? 0, s.pax?.busPrev ?? 0, s.rail?.prevWeek ?? 0, online);
  week.series = {
    labels: days.map((_, j) => shortDay(day(7 - j))), upTo: 6,
    in: days.map((f) => f.E), out: days.map((f) => f.L), paxIn: days.map((f) => f.paxIn), paxOut: days.map((f) => f.paxOut),
    impIn: days.map((f) => f.fIn + f.lIn), impOut: days.map((f) => f.fOut + f.lOut),
    expIn: days.map((f) => f.xIn), expOut: days.map((f) => f.xOut),
  };

  const periods = { today, yesterday, week };
  Object.entries(periods).forEach(([key, p]) => {
    p.importMinutes = importMinutes(s.stages[key]);
    p.exportMinutes = exportMinutes(s.xst[key]);
    p.importStages = s.stages[key];
    p.exportStages = s.xst[key];
    // One truck in ten takes longer than this (demonstration: about 1.55 times the typical time, to 5 minutes).
    p.importP90 = Math.round((p.importMinutes * 1.55) / 5) * 5;
    p.exportP90 = Math.round((p.exportMinutes * 1.65) / 5) * 5;
  });

  const { q, eq } = s.now;
  const inPortImport = sum(q);
  const inPortExport = eq[0] + eq[1] + eq[2] + eq[3] + eq[4] + eq[6];
  const live = {
    inPort: inPortImport + inPortExport, inPortImport, inPortExport,
    atBorderGate: q[GATE], holding: q[HOLD], holdCap: s.now.holdCap,
    exportForRelease: eq[X_REL], exportAcross: eq[X_ACROSS],
    shedT: s.now.shedT, shedCap: s.now.shedCap,
    wagonsInSiding: s.rail?.siding ?? null,
    queuedTransship: q[TS],
    queuedGateAndHolding: q[GATE] + q[HOLD],
    yardUsed: s.now.yard[0], yardCap: s.now.yard[1],
    shedDays: s.now.shedDays, lots30to60: s.now.lots30to60, lotsOver60: s.now.lotsOver60,
    busesInTerminal: s.pax?.busNow ?? 0, busesUnpaid: s.pax?.busUnpaid ?? 0,
    railVehiclesWaiting: s.rail?.vehiclesWaiting ?? 0,
    railUnloading: s.rail?.unloading ?? 0, railToRoad: s.rail?.toRoad ?? 0,
    queues: q, exportQueues: eq,
    shedDaysUsual: s.now.shedDaysUsual, reExport: s.now.reExport,
    weighbridgeDown: s.signals.weighbridgeDown,
    weighbridgeDownSince: s.signals.weighbridgeDown ? clockLabel(new Date(now.getTime() - 40 * 60000)) : null,
  };

  return {
    code, name: PILOT_PORTS.find((p) => p.code === code).name,
    hasPax: Boolean(s.pax), hasBus: Boolean(s.pax?.bus), hasRail: Boolean(s.rail), paxOnline: online,
    usual: { importMinutes: importMinutes(s.stages.usual), exportMinutes: exportMinutes(s.xst.usual), importStages: s.stages.usual, exportStages: s.xst.usual },
    live, periods,
    // The last 7 days, oldest first, with their short labels: the HQ view's day-by-day trends.
    daily: days.map((f, j) => ({ ...f, label: shortDay(day(7 - j)) })),
    railByDay: s.rail ? s.rail.wagons.map((w, j) => ({ label: shortDay(day(7 - j)), wagons: w })) : null,
    attention: attentionItems(s, live, s.stages, s.xst, now),
  };
}

// What needs attention now, most serious first: holds and stops (red), then the manual procedure, a full
// holding area, weight flags and stages running over usual (amber). Each opens the journey it belongs to.
function attentionItems(s, live, stages, xst, now) {
  const items = [];
  s.signals.holds.forEach((h) => items.push({
    id: `hold-${h.body}`, word: h.word, rank: 100 + h.trucks, journey: 'imp',
    text: { key: h.trucks === 1 ? '{body} is holding 1 truck.' : '{body} is holding {n} trucks.', vars: { body: h.body, n: h.trucks } },
    figure: { value: h.trucks, unit: h.trucks === 1 ? 'truck' : 'trucks' },
  }));
  if (s.signals.weighbridgeDown) {
    const since = clockLabel(new Date(now.getTime() - 40 * 60000));
    items.push({
      id: 'weighbridge-down', word: 'Down', rank: 95, journey: 'imp',
      text: { key: 'The weighbridge is down since {since}; weights are being typed by hand.', vars: { since } },
      figure: { value: 40, unit: 'min' },
    });
  }
  if (live.holding >= live.holdCap) {
    items.push({
      id: 'holding-full', word: 'Full', rank: 60, journey: 'imp',
      text: { key: 'The import holding area is full: {n} of {cap} spaces.', vars: { n: live.holding, cap: live.holdCap } },
      figure: { value: `${live.holding} / ${live.holdCap}`, unit: 'spaces' },
    });
  }
  const slow = (names, cur, usual, journey) => names.forEach((name, i) => {
    const over = cur[i] - usual[i];
    if (over >= 10) {
      items.push({
        id: `slow-${journey}-${i}`, word: 'Slower than usual', rank: 30 + over, journey,
        text: { key: '{stage} is taking {mins} min a truck; usually {usual} min.', vars: { stage: name, mins: cur[i], usual: usual[i] } },
        figure: { value: `+${over}`, unit: 'min' },
      });
    }
  });
  slow(IMPORT_STAGES, stages.today, stages.usual, 'imp');
  slow(EXPORT_STAGES, xst.today, xst.usual, 'exp');
  if (s.signals.weightFlags) {
    items.push({
      id: 'weight-flags', word: 'Weight over tolerance', rank: 20 + s.signals.weightFlags, journey: 'imp',
      text: { key: s.signals.weightFlags === 1 ? '1 truck weighed over tolerance today.' : '{n} trucks weighed over tolerance today.', vars: { n: s.signals.weightFlags } },
      figure: { value: s.signals.weightFlags, unit: 'trucks' },
    });
  }
  return items.sort((a, b) => b.rank - a.rank);
}

export function portOperations(code, now = new Date()) {
  return buildPort(SPEC[code] ? code : 'BEN', now);
}
