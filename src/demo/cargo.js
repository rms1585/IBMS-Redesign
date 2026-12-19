import { PORT } from './seed';
import { daysSince } from './format';

// Every lot in the sheds and yards, one lot per slot (product owner, 2026-12-19). Warehouse view, Aging and auction, the
// unloading slots and the sheds' free space all read this list, so a move or a tag shows everywhere at once.
// A lot's place is never stored twice: it is the place it was unloaded to plus the moves recorded since.

// Blocks inside every shed or yard (product owner, 2026-12-01).
export const PLACE_BLOCKS = [{ code: 'A', rows: 3, cols: 8 }, { code: 'B', rows: 3, cols: 8 }];
export const slotCode = (block, r, c) => `${block.code}-${r + 1}${String.fromCharCode(65 + c)}`;
const ALL_SLOTS = PLACE_BLOCKS.flatMap((b) => Array.from({ length: b.rows * b.cols }, (_, i) => slotCode(b, Math.floor(i / b.cols), i % b.cols)));

// Slots out of use: they take no cargo until they are repaired.
export const BLOCKED_SLOTS = {
  'Shed 7': { 'B-3H': 'Roof repair' },
  'Shed 9': { 'B-1H': 'Roof repair' },
  'Shed 12': { 'A-3H': 'Roof repair', 'B-3H': 'Roof repair' },
  'Open yard B': { 'A-1H': 'Ground being levelled' },
};

const OCCUPIED = { 'Shed 7': 43, 'Shed 9': 16, 'Shed 12': 33, 'Shed 31': 19, 'Open yard B': 35 };
const OWNER = { rahman: '000123456-0101', delta: '000234567-0202', meghna: '000345678-0303', surma: '000456789-0404' };

// Lots with a story: past an aging limit, or already tagged.
const KNOWN_LOTS = [
  { id: 'LOT-3381', goods: 'Cotton fabric', manifest: '2026/601/07412', importer: OWNER.surma, place: 'Shed 12', slot: 'A-2C', kg: 8400, packages: 210, days: 74 },
  { id: 'LOT-3355', goods: 'Ceramic tiles', manifest: '2026/601/07590', importer: OWNER.rahman, place: 'Shed 7', slot: 'B-1D', kg: 9600, packages: 480, days: 68 },
  { id: 'LOT-3374', goods: 'Truck tyres', manifest: '2026/601/07655', importer: OWNER.rahman, place: 'Open yard B', slot: 'A-2B', kg: 5200, packages: 104, days: 63, tags: { notice: true } },
  { id: 'LOT-3318', goods: 'Used machine parts', manifest: '2026/601/07133', importer: OWNER.meghna, place: 'Open yard B', slot: 'B-2F', kg: 12800, packages: 36, days: 88, tags: { notice: true, auction: true } },
  { id: 'LOT-3290', goods: 'Onion (spoiled)', manifest: '2026/601/06988', importer: OWNER.delta, place: 'Shed 9', slot: 'B-3D', kg: 2700, packages: 108, days: 96, tags: { notice: true, listed: true } },
  { id: 'LOT-3396', goods: 'Plastic granules', manifest: '2026/601/07820', importer: OWNER.rahman, place: 'Shed 12', slot: 'B-1E', kg: 11500, packages: 460, days: 52 },
  { id: 'LOT-3399', goods: 'Pigment paste', manifest: '2026/601/07904', importer: OWNER.surma, place: 'Shed 31', slot: 'A-1F', kg: 4300, packages: 172, days: 47 },
  { id: 'LOT-3402', goods: 'Detergent', manifest: '2026/601/07980', importer: OWNER.rahman, place: 'Shed 31', slot: 'B-2B', kg: 3100, packages: 310, days: 41 },
  { id: 'LOT-3405', goods: 'Steel coils', manifest: '2026/601/08011', importer: OWNER.meghna, place: 'Open yard B', slot: 'A-3E', kg: 21400, packages: 4, days: 38 },
  { id: 'LOT-3407', goods: 'Denim fabric', manifest: '2026/601/08040', importer: OWNER.surma, place: 'Shed 7', slot: 'A-2G', kg: 7200, packages: 160, days: 36 },
  { id: 'LOT-3410', goods: 'Infant cereal', manifest: '2026/601/08102', importer: OWNER.delta, place: 'Shed 9', slot: 'A-1B', kg: 1900, packages: 190, days: 33 },
];

const COMMON_GOODS = {
  general: [['Cotton yarn', OWNER.surma], ['Rice, parboiled', OWNER.delta], ['Polyester fibre', OWNER.rahman], ['Lentils, red, split', OWNER.delta], ['Jute bags, woven', OWNER.surma], ['Printed fabric', OWNER.surma], ['Wheat flour', OWNER.delta], ['Glassware', OWNER.rahman]],
  chemicals: [['Soda ash, light', OWNER.rahman], ['Reactive dyes', OWNER.surma], ['Emulsion paint', OWNER.rahman], ['Caustic soda flakes', OWNER.rahman]],
  heavy: [['Steel billets', OWNER.meghna], ['Steel angle bars', OWNER.meghna], ['Electric motors', OWNER.meghna], ['Water pumps, crated', OWNER.rahman]],
};

// The rest of the cargo, spread in a fixed pattern so the demo opens the same way each time. The weights in a place add
// up to the goods the port record says it holds.
function seedLots() {
  const arrived = (days) => new Date(Date.now() - (days * 24 + 2) * 3600000).toISOString();
  let n = 3440;
  return PORT.sheds.flatMap((shed, s) => {
    const known = KNOWN_LOTS.filter((l) => l.place === shed.id);
    const closed = new Set([...known.map((l) => l.slot), ...Object.keys(BLOCKED_SLOTS[shed.id] ?? {})]);
    // 17 shares no factor with the 48 slots, so stepping by it visits each slot once.
    const slots = ALL_SLOTS.map((_, i) => ALL_SLOTS[(i * 17 + s * 5) % ALL_SLOTS.length]).filter((c) => !closed.has(c)).slice(0, OCCUPIED[shed.id] - known.length);
    const shares = slots.map((_, i) => 8 + ((i * 7 + s * 3) % 9));
    const restKg = shed.usedT * 1000 - known.reduce((sum, l) => sum + l.kg, 0);
    const unit = restKg / shares.reduce((a, b) => a + b, 0);
    let left = restKg;
    const common = slots.map((slot, i) => {
      const kg = i === slots.length - 1 ? left : Math.round((unit * shares[i]) / 100) * 100;
      left -= kg;
      const [goods, importer] = COMMON_GOODS[shed.takes][(i * 3 + s) % COMMON_GOODS[shed.takes].length];
      const days = 1 + ((i * 11 + s * 4) % 27);
      n += 1;
      return { id: `LOT-${n}`, goods, importer, manifest: `2026/601/0${8800 - days * 20 - i % 19}`, place: shed.id, slot, kg, packages: Math.max(2, Math.round(kg / (shed.takes === 'heavy' ? 900 : 25))), days };
    });
    return [...known, ...common].map(({ days, place, slot, ...l }) => ({ ...l, category: shed.takes, home: { place, slot }, arrivedAt: arrived(days) }));
  });
}
const SEED_LOTS = seedLots();

const isDone = (m) => m.status === 'done';

// Goods from trucks unloaded in this demo: each line locked into its own slot, until its Bill of Entry is delivered.
function unloadedLots(s) {
  return s.visits.filter((v) => v.receipt?.locked && v.receipt.lineSlots).flatMap((v) => Object.entries(v.receipt.lineSlots).flatMap(([lineId, home]) => {
    const l = s.manifests.flatMap((m) => m.lines).find((x) => x.id === lineId);
    if (!l || s.boes.find((b) => b.lines.includes(lineId))?.closed) return [];
    return [{ id: lineId, goods: l.goods, importer: l.importer, manifest: l.manifest, category: l.category, kg: v.receipt.lines?.[lineId]?.receiptKg ?? l.declaredKg, packages: l.packages, home, arrivedAt: v.receipt.at }];
  }));
}

// All lots still in custody, each with where it is now, its tags and any move waiting for approval.
export function cargoLots(s) {
  const moves = s.cargoMoves ?? [];
  const place = (l) => {
    const last = moves.filter((m) => m.lot === l.id && isDone(m)).at(-1);
    return { ...l, at: last?.to ?? l.home, tags: { ...l.tags, ...s.cargoTags?.[l.id] }, waiting: moves.find((m) => m.lot === l.id && m.status === 'waiting') };
  };
  const unloaded = unloadedLots(s).map(place);
  const taken = new Set(unloaded.map((l) => `${l.at.place}|${l.at.slot}`));
  return [...unloaded, ...SEED_LOTS.map(place).filter((l) => !taken.has(`${l.at.place}|${l.at.slot}`))];
}
export const inStock = (l) => !l.tags.destroyed;

// Why each slot of a place cannot be used: a lot in it, a lot on its way to it, or a repair.
export function usedSlots(lots, place) {
  const out = { ...BLOCKED_SLOTS[place] };
  for (const l of lots.filter(inStock)) {
    if (l.at.place === place) out[l.at.slot] = `${l.id} · ${l.goods}`;
    if (l.waiting?.to.place === place) out[l.waiting.to.slot] = `Reserved for ${l.id}`;
  }
  return out;
}

// Tonnes stored in each place: the port record's figure, plus goods unloaded since, after moves and disposals.
export function shedsNow(s) {
  const change = {};
  const add = (place, t) => { change[place] = (change[place] ?? 0) + t; };
  const unloaded = unloadedLots(s);
  const inCustody = new Set([...unloaded, ...SEED_LOTS].map((l) => l.id));
  for (const l of unloaded) add(l.home.place, l.kg / 1000);
  for (const m of (s.cargoMoves ?? []).filter((x) => isDone(x) && inCustody.has(x.lot))) { add(m.from.place, -m.kg / 1000); add(m.to.place, m.kg / 1000); }
  for (const t of Object.values(s.cargoTags ?? {})) if (t.destroyed) add(t.destroyed.place, -t.destroyed.kg / 1000);
  return PORT.sheds.map((x) => ({ ...x, usedT: Math.max(0, Math.round((x.usedT + (change[x.id] ?? 0)) * 10) / 10) }));
}

// The one tag a lot shows, the furthest step first. The day limits come from Port setup > Rules and limits.
export function ageTag(l, rules) {
  const days = daysSince(l.arrivedAt);
  if (l.tags.destroyed) return { word: 'Destroyed', color: 'default' };
  if (l.tags.listed) return { word: 'For destruction', color: 'error' };
  if (l.tags.auction) return { word: 'For auction', color: 'error' };
  if (days >= Number(rules.agingRefer)) return { word: 'Auction due', color: 'error' };
  if (days >= Number(rules.agingFlag)) return { word: 'Aging', color: 'warning' };
  return null;
}

// Earlier moves for Cargo moves in Warehouse history; their lots already stand where they were moved to.
const agoH = (h) => new Date(Date.now() - h * 3600000).toISOString();
export const PAST_MOVES = [
  { id: 'MV-1', lot: 'LOT-3410', goods: 'Infant cereal', kg: 1900, from: { place: 'Shed 12', slot: 'B-2A' }, to: { place: 'Shed 9', slot: 'A-1B' }, reason: 'Keep baby food away from textiles', by: 'Selina Parvin', at: agoH(52), status: 'done' },
  { id: 'MV-2', lot: 'LOT-3407', goods: 'Denim fabric', kg: 7200, from: { place: 'Shed 7', slot: 'B-3H' }, to: { place: 'Shed 7', slot: 'A-2G' }, reason: 'Slot closed for roof repair', by: 'Selina Parvin', at: agoH(76), status: 'done' },
];
