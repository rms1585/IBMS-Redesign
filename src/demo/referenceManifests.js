import { JOURNEYS } from './manifestJourneys';

// The two manifests of the 2026-12-08 Manifest tracking reference, as entries in the port record, so they are
// listed and searchable in Manifest tracking (product owner, 2026-12-15). Their page is drawn from the reference's
// own data (manifestJourneys.js); these records carry only what the rest of the app reads about a manifest.
// They replace the earlier closed demo manifest 2026/601/08460, which a saved record loses here.

const OLD_ID = '2026/601/08460';
const OLD_DRS = ['DR-2026-0288', 'DR-2026-0289', 'DR-2026-0290'];

function manifestOf(J) {
  const tags = Object.fromEntries(J.importers.map((i) => [i.bin, J.agencyAins[i.agencies[0]]]));
  return {
    id: J.number,
    alias: null,
    source: 'BNSW',
    receivedAt: J.figures.receivedAt,
    version: J.version,
    lines: J.lines.map((l, i) => ({
      id: `${J.number}-${i + 1}`, manifest: J.number, no: i + 1, importer: l.bin, goods: l.product,
      packages: l.packages, declaredKg: l.declaredKg, category: /onion/i.test(l.product) ? 'perishable' : 'general',
    })),
    tags,
    closedAt: J.figures.closedAt,
    // The reference's trucks, for the list's Truck column and search: these manifests have no visit in the record.
    trucks: J.trucks.map((t) => ({ plate: t.plate, group: t.group })),
  };
}

export function withReferenceManifests(saved) {
  if (!saved.manifests) return saved;
  const isOld = {
    manifest: (m) => m.id === OLD_ID,
    visit: (v) => v.manifests?.includes(OLD_ID),
    boe: (b) => b.manifest === OLD_ID,
    dr: (d) => OLD_DRS.includes(d.id),
    pass: (x) => OLD_DRS.includes(x.dr),
    bill: (b) => b.for?.kind === 'dr' && OLD_DRS.includes(b.for.id),
    event: (e) => e.record === OLD_ID || String(e.id).startsWith('E-460-'),
  };
  const missing = Object.values(JOURNEYS).filter((J) => !saved.manifests.some((m) => m.id === J.number));
  return {
    ...saved,
    manifests: [...saved.manifests.filter((m) => !isOld.manifest(m)), ...missing.map(manifestOf)],
    visits: (saved.visits ?? []).filter((v) => !isOld.visit(v)),
    boes: (saved.boes ?? []).filter((b) => !isOld.boe(b)),
    deliveryRequests: (saved.deliveryRequests ?? []).filter((d) => !isOld.dr(d)),
    passes: (saved.passes ?? []).filter((x) => !isOld.pass(x)),
    bills: (saved.bills ?? []).filter((b) => !isOld.bill(b)),
    events: (saved.events ?? []).filter((e) => !isOld.event(e)),
  };
}
