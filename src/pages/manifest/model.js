import { agencyName, billTotals, importerName } from '../../demo/PortStore';
import { formatBoe } from '../../demo/format';

// Everything Manifest tracking shows about one manifest, worked out from the port record in one place, so each
// section only lays out what it is given. Sections show what has happened so far; a manifest part-way through the
// port has fewer trucks, Bills of Entry and bills than a closed one.

const latest = (times) => times.filter(Boolean).sort().pop() ?? null;
const earliest = (times) => times.filter(Boolean).sort()[0] ?? null;
const sum = (list, of) => list.reduce((s, x) => s + (of(x) ?? 0), 0);

// Charges are grouped by what they were measured on. Demo bills from elsewhere carry no `group`, so their wording decides.
export const CHARGE_GROUPS = [
  { id: 'foreign', label: 'Foreign trucks', basis: 'Entrance, weighbridge and nights in the port, measured on each foreign truck' },
  { id: 'local', label: 'Bangladeshi trucks', basis: 'Entrance of the local trucks that took the goods out' },
  { id: 'storage', label: 'Storage', basis: 'Warehouse rent, measured on each line from its receipt' },
  { id: 'handling', label: 'Handling', basis: 'Unloading, loading and truck-to-truck transfer of each line' },
];
function groupOf(charge) {
  if (charge.group) return charge.group;
  if (/local truck|receiving truck|delivery truck/i.test(charge.what)) return 'local';
  if (/truck charges|foreign truck|weighing|overnight/i.test(charge.what)) return 'foreign';
  if (/storage|rent/i.test(charge.what)) return 'storage';
  return 'handling';
}

// Timeline filters. Events from elsewhere in the demo carry no `kind`, so their wording decides.
export const TIMELINE_FILTERS = [
  { id: 'key', label: 'Key events' },
  { id: 'all', label: 'Everything' },
  { id: 'truck', label: 'Trucks and goods' },
  { id: 'customs', label: 'Customs' },
  { id: 'money', label: 'Money' },
  { id: 'change', label: 'Changes' },
];
function kindOf(e) {
  if (e.kind) return e.kind;
  if (/\bbill\b|paid|payment/i.test(e.text)) return 'money';
  if (/bill of entry|customs|released|hold|delivery request/i.test(e.text)) return 'customs';
  if (/agency|correction|version|manifest .* received/i.test(e.text)) return 'change';
  return 'truck';
}

function foreignTruck(v, m, lines, billCharges) {
  // A truck carried the lines it unloaded or transferred; before unloading, every line of its manifests.
  const handled = lines.filter((l) => v.receipt?.lines?.[l.id] || (v.transfers ?? []).some((x) => x.line === l.id));
  const carried = (handled.length ? handled : lines).map((l) => {
    const r = v.receipt?.lines?.[l.id];
    const t = (v.transfers ?? []).filter((x) => x.line === l.id);
    const kg = r?.receiptKg ?? (t.length ? sum(t, (x) => x.kg) : null);
    return { line: l, kg: kg ?? l.declaredKg };
  });
  const transferAt = latest((v.transfers ?? []).map((x) => x.at));
  const receiptAt = v.receipt?.at ?? latest(Object.values(v.receipt?.lines ?? {}).map((r) => r.at));
  const charges = billCharges.filter((c) => c.on === v.plate);
  return {
    key: v.id, plate: v.plate, kind: 'foreign', type: 'Foreign truck',
    status: v.exitAt ? { word: 'Left', at: v.exitAt } : v.gateIn ? { word: 'In the port' } : { word: 'Expected' },
    facts: [['Driver', v.driver?.name], ['Licence', v.driver?.licence ?? '–'], ['Car Pass', v.carPass]],
    steps: [
      ['Entered by C&F', v.enteredAt],
      ['Crossed in', v.gateIn?.at],
      ['Weighed', v.weigh?.at],
      [transferAt && !receiptAt ? 'Unloaded truck to truck' : 'Unloaded', latest([receiptAt, transferAt])],
      ['Left the port', v.exitAt],
    ],
    carried: carried.map((c) => `Line ${c.line.no} ${c.line.goods} ${c.kg.toLocaleString('en-US')} kg`).join(' · '),
    chargeTotal: charges.length ? sum(charges, (c) => c.amount) : null,
    chargeBills: [...new Set(charges.map((c) => c.bill))],
    alsoCarries: v.manifests.filter((x) => x !== m.id),
  };
}

function localTruck(d, s, b, pass, line, billCharges) {
  const charges = billCharges.filter((c) => c.on === s.plate);
  return {
    key: `${d.id}-${s.plate}`, plate: s.plate, kind: 'local', type: s.fromTruck ? 'Local receiving truck' : 'Local delivery truck',
    status: pass?.used ? { word: 'Left', at: pass.used.at } : s.enteredAt ? { word: 'In the port' } : { word: 'Expected' },
    facts: [['Driver', s.driver ?? '–'], ['Delivery Request', d.id], ['Bill of Entry', formatBoe(b)]],
    steps: [
      ['Named on Delivery Request', d.raisedAt],
      ['Arrived', s.enteredAt],
      [s.fromTruck ? 'Loaded from foreign truck' : 'Loaded at the shed', s.load?.lockedAt],
      ['Exit Pass', pass?.approvals?.signer?.at ?? pass?.approvals?.aro?.at],
      ['Left the port', pass?.used?.at],
    ],
    carried: s.load ? `Line ${line?.no ?? '–'} ${line?.goods ?? ''} ${s.load.kg.toLocaleString('en-US')} kg (${s.fromTruck ? 'transferred in' : 'loaded at the shed'})` : 'Nothing loaded yet',
    note: s.fromTruck ? `Loaded straight from foreign truck ${s.fromTruck}` : null,
    chargeTotal: charges.length ? sum(charges, (c) => c.amount) : null,
    chargeBills: [...new Set(charges.map((c) => c.bill))],
    alsoCarries: [],
  };
}

export function buildManifestView(p, id) {
  const m = p.manifest(id);
  if (!m) return null;
  const s = p.state;
  const lines = m.lines;
  const visits = s.visits.filter((v) => v.manifests.includes(m.id));
  const boes = s.boes.filter((b) => b.manifest === m.id);
  const drs = s.deliveryRequests.filter((d) => boes.some((b) => b.id === d.boe));
  const passes = s.passes.filter((x) => drs.some((d) => d.id === x.dr));
  const passOf = (plate, drId) => passes.find((x) => x.plate === plate && x.dr === drId);
  const bills = s.bills.filter((bl) => bl.for.kind === 'dr' && drs.some((d) => d.id === bl.for.id));
  const reasons = p.openReasons(m.id);
  const closed = reasons.length === 0;

  // Charges, flattened, with the bill each came on.
  const billCharges = bills.flatMap((bl) => bl.lines.map((c, i) => ({
    key: `${bl.id}-${i}`, what: c.what, basis: `${c.qty} ${c.unit} × ${c.rate.toFixed(2)}`, note: c.note,
    amount: c.qty * c.rate, group: groupOf(c), on: c.on, bill: bl.paymentId,
  })));
  const billRows = bills.map((bl) => {
    const tot = billTotals(bl);
    const d = drs.find((x) => x.id === bl.for.id);
    return { id: bl.id, paymentId: bl.paymentId, raisedAt: bl.raisedAt, boe: formatBoe(boes.find((b) => b.id === d?.boe)), dr: d?.id, payer: agencyName(bl.party), status: bl.status, paidAt: bl.paidAt, provider: bl.provider, ...tot };
  });
  const billed = sum(billRows, (b) => b.total);
  const paid = sum(billRows, (b) => b.paid);
  const vat = sum(billRows, (b) => b.vat);

  // Trucks: foreign trucks that brought the goods, Bangladeshi trucks that took them out.
  const lineOfBoe = (b) => lines.find((l) => b?.lines.includes(l.id));
  const foreign = visits.map((v) => foreignTruck(v, m, lines, billCharges));
  const local = drs.flatMap((d) => {
    const b = boes.find((x) => x.id === d.boe);
    return (d.slots ?? []).filter((sl) => sl.plate && (sl.enteredAt || sl.load)).map((sl) => localTruck(d, sl, b, passOf(sl.plate, d.id), lineOfBoe(b), billCharges));
  });

  // Cargo flow: each line from the truck it came on, through the port, to the truck it left on.
  const cargo = lines.map((l) => {
    const b = boes.find((x) => x.lines.includes(l.id));
    const v = visits.find((x) => x.receipt?.lines?.[l.id] || (x.transfers ?? []).some((t) => t.line === l.id)) ?? visits[0];
    const r = v?.receipt?.lines?.[l.id];
    const transfers = (v?.transfers ?? []).filter((t) => t.line === l.id);
    let inPort;
    if (transfers.length) inPort = { kind: 'transfer', title: 'Truck to truck', text: `${l.category === 'perishable' ? 'Perishable: m' : 'M'}oved straight onto ${transfers.length} Bangladeshi truck${transfers.length === 1 ? '' : 's'}`, at: latest(transfers.map((t) => t.at)) };
    else if (r) inPort = { kind: 'shed', title: 'Shed', text: `${r.moved ? `${r.bay} → ${r.moved.to.replace(/^.*, /, '')}` : r.bay ?? v.posting?.lineSheds?.[l.id] ?? v.posting?.shed ?? 'Shed'} · ${r.receiptKg.toLocaleString('en-US')} kg`, at: r.at ?? v.receipt?.at, moved: r.moved };
    else if (v?.posting?.accepted) inPort = { kind: 'waiting', title: 'Posted', text: `To ${v.posting.lineSheds?.[l.id] ?? v.posting.shed}, not received yet` };
    else inPort = { kind: 'waiting', title: 'Not in the port yet', text: v?.gateIn ? 'Admitted, not unloaded' : 'The truck has not arrived' };
    const left = drs.filter((d) => d.boe === b?.id).flatMap((d) => (d.slots ?? []).filter((sl) => sl.load).map((sl) => ({ plate: sl.plate, kg: sl.load.kg, out: passOf(sl.plate, d.id)?.used?.at ?? null })));
    const outKg = sum(left.filter((x) => x.out), (x) => x.kg);
    return {
      line: l, importer: importerName(l.importer), agency: agencyName(m.tags[l.importer]),
      cameOn: v ? { plate: v.plate, kg: r?.receiptKg ?? (transfers.length ? sum(transfers, (t) => t.kg) : l.declaredKg) } : null,
      inPort,
      boe: b ? { label: formatBoe(b), released: b.release?.at ?? null } : null,
      left,
      outcome: left.length && outKg >= (b?.release?.kg ?? l.declaredKg) ? { done: true, lastOut: latest(left.map((x) => x.out)) } : { done: false, kg: (b?.release?.kg ?? l.declaredKg) - outKg },
    };
  });

  // Bills of Entry, each with what it claimed, its release, its Delivery Requests and the trucks that left on them.
  const boeCards = boes.map((b) => ({
    id: b.id, label: formatBoe(b), importer: `${importerName(b.importer)} (BIN ${b.importer})`, agency: `${agencyName(b.agency)} (AIN ${b.agency})`,
    status: b.closed ? 'Closed' : b.release ? 'Released' : 'Awaiting Customs',
    claims: b.lines.map((lid) => lines.find((l) => l.id === lid)).filter(Boolean).map((l) => `Line ${l.no} ${l.goods} · ${l.declaredKg.toLocaleString('en-US')} kg`).join('; '),
    lodged: { at: b.recordedAt, by: b.lodgedBy, source: b.source },
    release: b.release,
    drs: drs.filter((d) => d.boe === b.id).map((d) => {
      const bl = billRows.find((x) => x.id === d.bill);
      return {
        id: d.id, kg: d.kg, bill: bl,
        trucks: (d.slots ?? []).filter((sl) => sl.plate && sl.load).map((sl) => ({ plate: sl.plate, out: passOf(sl.plate, d.id)?.used?.at ?? null })),
      };
    }),
    closedAt: b.closedAt ?? null,
  }));

  // Parties and every agency change.
  const importers = [...new Set(lines.map((l) => l.importer))].map((bin) => ({
    bin, name: importerName(bin), lines: lines.filter((l) => l.importer === bin).map((l) => l.no),
    agency: m.tags[bin] ? `${agencyName(m.tags[bin])} (AIN ${m.tags[bin]})` : null,
  }));
  const changes = [
    { at: m.receivedAt, text: `Manifest received from BNSW${m.version ? `, version ${m.version}` : ''}`, detail: m.agencyOnManifest ? `Agency on the manifest: ${agencyName(m.agencyOnManifest)}` : null },
    ...(m.versions ?? []).filter((x) => x.no > 1).map((x) => ({ at: x.arrivedAt, text: `Version ${x.no} received: ${x.change}`, detail: x.applied ? null : `Not applied: ${x.note}` })),
    ...(m.agencyHistory ?? []).map((h) => ({ at: h.at, text: h.from ? `${importerName(h.importer)} changed agency: ${agencyName(h.from)} → ${agencyName(h.to)}` : `${importerName(h.importer)} appointed ${agencyName(h.to)}`, detail: `By ${h.by}` })),
  ].sort((a, b) => a.at.localeCompare(b.at));

  // The timeline: this manifest's events plus those on its Delivery Requests and Exit Passes.
  const events = s.events
    .filter((e) => e.record === m.id || drs.some((d) => d.id === e.record) || passes.some((x) => x.id === e.record))
    .map((e) => ({ ...e, kind: kindOf(e) }))
    .sort((a, b) => a.at.localeCompare(b.at));

  const declaredKg = sum(lines, (l) => l.declaredKg);
  const outKg = sum(cargo, (c) => sum(c.left.filter((x) => x.out), (x) => x.kg));
  const lastOut = latest(cargo.flatMap((c) => c.left.map((x) => x.out)));
  const agencies = [...new Set(Object.values(m.tags))];

  return {
    manifest: m, closed, reasons,
    closedAt: closed ? (m.closedAt ?? lastOut) : null,
    holds: p.holdsOnManifest(m.id),
    summary: {
      importer: importers.length === 1 ? { name: importers[0].name, sub: `BIN ${importers[0].bin}` } : { name: `${importers.length} importers`, sub: importers.map((i) => i.name).join(', ') },
      agency: agencies.length ? { name: agencies.map(agencyName).join(', '), sub: `${agencies.map((a) => `AIN ${a}`).join(', ')}${(m.agencyHistory ?? []).some((h) => h.from) ? ' · changed during clearance' : ''}` } : { name: 'Not appointed yet', sub: '' },
      received: m.receivedAt,
      timeInPort: { from: m.receivedAt, to: closed ? (m.closedAt ?? lastOut) : null },
    },
    tiles: {
      declaredKg, lineCount: lines.length, outKg, stillKg: Math.max(0, declaredKg - outKg),
      foreignCount: foreign.length, localCount: local.length, trucksInPort: [...foreign, ...local].filter((t) => t.status.word === 'In the port').length,
      boeCount: boes.length, releasedCount: boes.filter((b) => b.release).length,
      billed, paid, balance: billed - paid,
    },
    cargo, foreign, local, boes: boeCards,
    charges: {
      billed, paid, balance: billed - paid, vat,
      groups: CHARGE_GROUPS.map((g) => ({ ...g, items: billCharges.filter((c) => c.group === g.id) })).filter((g) => g.items.length),
      bills: billRows,
    },
    importers, changes, events,
    firstEventAt: earliest(events.map((e) => e.at)),
  };
}
