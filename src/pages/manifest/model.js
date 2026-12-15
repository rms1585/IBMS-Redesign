import { agencyName, billTotals, importerName } from '../../demo/PortStore';
import { formatBoe } from '../../demo/format';
import { JOURNEYS, TRUCK_VISITS } from '../../demo/manifestJourneys';

// One manifest as the page draws it: the "journey" of the 2026-12-08 reference. The reference's own two manifests
// come as they are; every other manifest is worked out here from the port record into the same shape, so each
// section only lays out what it is given. A manifest part-way through the port has fewer trucks, Bills of Entry
// and bills, and says what is still missing.
//
// Shape (what the sections read): number, direction, mode, port, status, version, importers, agencies,
// agencyAins, changes, lines, trucks, wagons, rakes, boes, charges, holds, blockers, events, figures.

const latest = (times) => times.filter(Boolean).sort().pop() ?? null;
const sum = (list, of) => list.reduce((s, x) => s + (of(x) ?? 0), 0);
const hoursBetween = (a, b) => (a && b ? (new Date(b) - new Date(a)) / 3600000 : null);
const lineLabel = (l) => `L${l.no}`;

// The stage of an event from elsewhere in the demo, read from its wording; it picks the icon and the filter.
function stageOf(e) {
  const t = e.text ?? '';
  if (/manifest .*(received|arrived)|version \d/i.test(t)) return 'igm';
  if (/agency|tagged|appointed/i.test(t)) return 'agency';
  if (/hold|stop/i.test(t)) return 'attention';
  if (/\bpaid\b|payment/i.test(t)) return 'payment';
  if (/\bbill\b(?! of entry)/i.test(t)) return 'bill';
  if (/bill of entry|customs|released|release order/i.test(t)) return 'customs';
  if (/weigh/i.test(t)) return 'weighbridge';
  if (/exit pass|pass /i.test(t)) return 'pass';
  if (/left the port|exited|exit/i.test(t)) return 'exit';
  if (/transfer/i.test(t)) return 'transfer';
  if (/unload|receipt|received .* into/i.test(t)) return 'unloading';
  if (/post(ed|ing)|routed/i.test(t)) return 'posting';
  if (/delivery request|loaded/i.test(t)) return 'delivery';
  if (/admitted|gate|arrived/i.test(t)) return 'entry';
  if (/closed/i.test(t)) return 'closure';
  return 'document';
}

// Charges are grouped by what they were measured on; demo bills from elsewhere carry no `group`, so their wording decides.
function groupOf(c) {
  if (c.group) return c.group;
  if (/local truck|receiving truck|delivery truck/i.test(c.what)) return 'local';
  if (/truck charges|foreign truck|weighing|overnight|entrance/i.test(c.what)) return 'foreign';
  if (/storage|rent/i.test(c.what)) return 'storage';
  return 'handling';
}

const step = (id, label, at) => ({ id, label, at: at ?? null, state: at ? 'done' : 'todo' });
// The first step not yet done is the one in progress.
function withCurrent(steps) {
  const i = steps.findIndex((s) => s.state === 'todo');
  if (i > 0) steps[i] = { ...steps[i], state: 'current' };
  return steps;
}

function foreignTruck(v, m, lines) {
  const handled = lines.filter((l) => v.receipt?.lines?.[l.id] || (v.transfers ?? []).some((x) => x.line === l.id));
  const cargo = (handled.length ? handled : lines).map((l) => {
    const r = v.receipt?.lines?.[l.id];
    const t = (v.transfers ?? []).filter((x) => x.line === l.id);
    return { lineId: lineLabel(l), product: l.goods, kg: r?.receiptKg ?? (t.length ? sum(t, (x) => x.kg) : l.declaredKg), how: 'carried' };
  });
  const transferAt = latest((v.transfers ?? []).map((x) => x.at));
  const receiptAt = v.receipt?.at ?? latest(Object.values(v.receipt?.lines ?? {}).map((r) => r.at));
  return {
    journeyId: `visit:${v.id}`, plate: v.plate, group: 'foreign', role: 'Foreign truck', why: 'Brought the goods across the border',
    driver: v.driver?.name, licence: v.driver?.licence, carPass: v.carPass, vehicleClass: v.vehicleClass,
    steps: withCurrent([
      step('entered', 'Entered by C&F', v.enteredAt),
      step('in', 'Crossed in', v.gateIn?.at),
      step('weighed', 'Weighed', v.weigh?.at),
      step('unloaded', transferAt && !receiptAt ? 'Unloaded truck to truck' : 'Unloaded', latest([receiptAt, transferAt])),
      step('out', 'Left the port', v.exitAt),
    ]),
    cargo,
    others: v.manifests.filter((x) => x !== m.id).map((number) => ({ number })),
    chargedOn: [],
    held: false,
    admittedAt: v.gateIn?.at ?? null,
    leftAt: v.exitAt ?? null,
    visit: v,
  };
}

function localTruck(d, slot, b, pass, line) {
  return {
    journeyId: `slot:${d.id}:${slot.plate}`, plate: slot.plate, group: 'local',
    role: slot.fromTruck ? 'Local receiving truck' : 'Local delivery truck', why: 'Took the goods out of the port',
    driver: slot.driver, drNumber: d.id,
    steps: withCurrent([
      step('named', slot.fromTruck ? 'Named on transfer request' : 'Named on Delivery Request', d.raisedAt),
      step('arrived', 'Arrived', slot.enteredAt),
      step('loaded', slot.fromTruck ? 'Loaded from foreign truck' : 'Loaded at the shed', slot.load?.lockedAt),
      step('pass', 'Exit Pass', pass?.approvals?.signer?.at ?? pass?.approvals?.aro?.at),
      step('out', 'Left the port', pass?.used?.at),
    ]),
    cargo: slot.load && line ? [{ lineId: lineLabel(line), product: line.goods, kg: slot.load.kg, how: slot.fromTruck ? 'transferred in' : 'loaded at shed' }] : [],
    others: [],
    fromForeign: slot.fromTruck ?? null,
    boeNumber: formatBoe(b),
    admittedAt: slot.enteredAt ?? null,
    leftAt: pass?.used?.at ?? null,
  };
}

function chargesOf(bills, billRows, foreign, lines) {
  const items = bills.flatMap((bl) => bl.lines.map((c) => ({
    desc: c.what, label: c.what, qty: c.qty, unit: c.unit, rate: c.rate, amount: c.qty * c.rate,
    group: groupOf(c), on: c.on, bill: bl.paymentId,
  })));
  const of = (g) => items.filter((c) => c.group === g);
  // A foreign-truck charge that names no truck is shown under the manifest's first foreign truck.
  const truckOf = (c) => foreign.find((t) => t.plate === c.on) ?? foreign[0];
  const foreignTrucks = foreign.map((t) => {
    const its = of('foreign').filter((c) => truckOf(c) === t);
    return { journeyId: t.journeyId, plate: t.plate, items: its, subtotal: sum(its, (c) => c.amount), otherManifests: t.others.map((o) => o.number) };
  }).filter((t) => t.items.length);
  const cargoItems = [...of('storage'), ...of('handling')];
  const lineOf = (c) => lines.find((l) => l.id === c.on) ?? lines[0];
  const cargoLines = lines.map((l) => {
    const its = cargoItems.filter((c) => lineOf(c) === l);
    const storage = sum(its.filter((c) => c.group === 'storage'), (c) => c.amount);
    const handling = sum(its.filter((c) => c.group === 'handling'), (c) => c.amount);
    return { lineId: lineLabel(l), product: l.goods, items: its, storage, handling, subtotal: storage + handling };
  }).filter((c) => c.items.length);
  const other = foreign.length ? [] : of('foreign');
  const total = sum(billRows, (b) => b.total);
  const paid = sum(billRows, (b) => b.paid);
  return {
    groups: {
      foreign: { label: 'Foreign trucks', note: "Entrance, weighbridge and nights in the port, measured on each truck's visit; each importer on a truck pays them once", trucks: foreignTrucks, subtotal: sum(foreignTrucks, (t) => t.subtotal) },
      local: { label: 'Bangladeshi trucks', note: 'Entrance of the local trucks that took the goods out', items: of('local'), subtotal: sum(of('local'), (c) => c.amount) },
      cargo: { label: 'Cargo', note: 'Storage and handling, measured on each line from its receipt', lines: cargoLines, storage: sum(cargoLines, (c) => c.storage), handling: sum(cargoLines, (c) => c.handling), subtotal: sum(cargoLines, (c) => c.subtotal) },
      other: { label: 'Other', items: other, subtotal: sum(other, (c) => c.amount) },
    },
    charged: sum(items, (c) => c.amount), rounding: 0, vat: sum(billRows, (b) => b.vat), total, paid, due: total - paid,
    bills: billRows,
    payments: billRows.flatMap((b) => b.payments),
  };
}

function fromPortRecord(p, m) {
  const s = p.state;
  const lines = m.lines;
  const visits = s.visits.filter((v) => v.manifests.includes(m.id));
  const boes = s.boes.filter((b) => b.manifest === m.id);
  const drs = s.deliveryRequests.filter((d) => boes.some((b) => b.id === d.boe));
  const passes = s.passes.filter((x) => drs.some((d) => d.id === x.dr));
  const passOf = (plate, drId) => passes.find((x) => x.plate === plate && x.dr === drId);
  const bills = s.bills.filter((bl) => bl.for.kind === 'dr' && drs.some((d) => d.id === bl.for.id));
  const blockers = p.openReasons(m.id);
  const closed = blockers.length === 0;

  const billRows = bills.map((bl) => {
    const tot = billTotals(bl);
    const d = drs.find((x) => x.id === bl.for.id);
    const paid = tot.paid > 0;
    return {
      number: bl.paymentId, kind: 'dr', boe: formatBoe(boes.find((b) => b.id === d?.boe)), dr: d?.id, payer: agencyName(bl.party),
      raisedAt: bl.raisedAt, subTotal: tot.net, vat: tot.vat, total: tot.total, paid: tot.paid, paidAt: bl.paidAt,
      payments: paid ? [{ at: bl.paidAt, channel: 'online', method: bl.provider ?? '', ref: '' }] : [],
      status: paid ? 'paid' : 'unpaid',
    };
  });

  const lineOfBoe = (b) => lines.find((l) => b?.lines.includes(l.id));
  const foreign = visits.map((v) => foreignTruck(v, m, lines));
  const local = drs.flatMap((d) => {
    const b = boes.find((x) => x.id === d.boe);
    return (d.slots ?? []).filter((sl) => sl.plate && (sl.enteredAt || sl.load)).map((sl) => localTruck(d, sl, b, passOf(sl.plate, d.id), lineOfBoe(b)));
  });
  const charges = chargesOf(bills, billRows, foreign, lines);
  // Each foreign truck card says which bills carried its charges.
  charges.groups.foreign.trucks.forEach((ft) => {
    const t = foreign.find((x) => x.journeyId === ft.journeyId);
    t.chargedOn = [...new Set(ft.items.map((c) => c.bill))].map((bill) => ({
      bill, payer: billRows.find((b) => b.number === bill)?.payer, amount: sum(ft.items.filter((c) => c.bill === bill), (c) => c.amount),
    }));
  });

  const journeyLines = lines.map((l) => {
    const b = boes.find((x) => x.lines.includes(l.id));
    const carriers = visits.filter((v) => v.receipt?.lines?.[l.id] || (v.transfers ?? []).some((t) => t.line === l.id));
    const came = (carriers.length ? carriers : visits.slice(0, 1)).map((v) => {
      const r = v.receipt?.lines?.[l.id];
      const t = (v.transfers ?? []).filter((x) => x.line === l.id);
      return { plate: v.plate, journeyId: `visit:${v.id}`, group: 'foreign', kg: r?.receiptKg ?? (t.length ? sum(t, (x) => x.kg) : l.declaredKg), status: r || t.length ? 'received' : 'on_truck' };
    });
    const bays = carriers.map((v) => v.receipt?.lines?.[l.id]).filter(Boolean).map((r) => ({
      bay: r.bay ?? 'Shed', kg: r.receiptKg, at: r.at, moves: r.moved ? [{ to: r.moved.to, at: r.moved.at, by: r.moved.by, reason: r.moved.why }] : [],
    }));
    const legsOf = (fromTruck) => drs.filter((d) => d.boe === b?.id).flatMap((d) => (d.slots ?? [])
      .filter((sl) => sl.load && Boolean(sl.fromTruck) === fromTruck)
      .map((sl) => ({ plate: sl.plate, journeyId: `slot:${d.id}:${sl.plate}`, kg: sl.load.kg, at: sl.load.lockedAt, left: passOf(sl.plate, d.id)?.used?.at ?? null })));
    const transfers = legsOf(true);
    const loads = legsOf(false);
    const outKg = sum([...transfers, ...loads].filter((x) => x.left), (x) => x.kg);
    return {
      lineId: lineLabel(l), product: l.goods, packages: l.packages, packageType: 'packages', declaredKg: l.declaredKg,
      importer: importerName(l.importer), agency: m.tags[l.importer] ? agencyName(m.tags[l.importer]) : null,
      branch: l.category === 'stone' ? 'stone' : 'warehouse',
      carriers: came, bays, transfers, loads,
      boe: b ? { number: formatBoe(b), released: Boolean(b.release), releasedAt: b.release?.at ?? null } : null,
      balanceKg: Math.max(0, l.declaredKg - outKg), exportOut: [], outKg,
    };
  });

  const journeyBoes = boes.map((b) => ({
    number: formatBoe(b), importer: importerName(b.importer), importerBin: b.importer, agency: agencyName(b.agency), agencyAin: b.agency,
    declarant: null,
    claims: b.lines.map((lid) => lines.find((l) => l.id === lid)).filter(Boolean).map((l) => ({ lineId: lineLabel(l), product: l.goods, kg: l.declaredKg })),
    otherManifests: [...new Set(b.lines.filter((lid) => !lines.some((l) => l.id === lid)).map((lid) => lid.replace(/-\d+$/, '')))],
    recordedAt: b.recordedAt, recordedBy: b.lodgedBy ?? b.source ?? '—',
    release: b.release ? { state: 'released', at: b.release.at, ref: b.release.ro ?? b.release.ref ?? null, keyed: b.release.source === 'Keyed' } : { state: 'none' },
    drs: drs.filter((d) => d.boe === b.id).map((d) => {
      const bill = billRows.find((x) => x.number === bills.find((bl) => bl.for.id === d.id)?.paymentId);
      return {
        number: d.id, qtyKg: d.kg,
        bill: bill ? { number: bill.number, total: bill.total, status: bill.status, paidAt: bill.paidAt } : null,
        trucks: (d.slots ?? []).filter((sl) => sl.plate && sl.load).map((sl) => ({ plate: sl.plate, journeyId: `slot:${d.id}:${sl.plate}`, left: passOf(sl.plate, d.id)?.used?.at ?? null })),
      };
    }),
    closedAt: b.closedAt ?? null,
  }));

  const bins = [...new Set(lines.map((l) => l.importer))];
  const importers = bins.map((bin) => ({
    id: bin, name: importerName(bin), bin, lines: lines.filter((l) => l.importer === bin).map(lineLabel),
    agencies: m.tags[bin] ? [agencyName(m.tags[bin])] : [],
  }));
  const ains = [...new Set([...Object.values(m.tags), m.agencyOnManifest].filter(Boolean))];
  const changes = [
    { at: m.receivedAt, kind: 'igm', icon: 'doc', title: `Manifest received from the Single Window, version ${m.version ?? 1}`, detail: m.agencyOnManifest ? `Agency on the manifest: ${agencyName(m.agencyOnManifest)}` : null },
    ...(m.versions ?? []).filter((x) => x.no > 1).map((x) => ({ at: x.arrivedAt, kind: 'amend', icon: 'edit', title: `Version ${x.no} received: ${x.change}`, detail: x.applied ? null : `Not applied: ${x.note}` })),
    ...(m.agencyHistory ?? []).map((h) => ({
      at: h.at, kind: h.from ? 'retag' : 'tag', icon: h.from ? 'swap' : 'tag',
      title: h.from ? `${importerName(h.importer)} changed agency in IBMS: ${agencyName(h.from)} → ${agencyName(h.to)}` : `${importerName(h.importer)} appointed ${agencyName(h.to)} in IBMS`,
      detail: `by ${h.by}`,
    })),
  ].sort((a, b) => a.at.localeCompare(b.at));

  const events = s.events
    .filter((e) => e.record === m.id || drs.some((d) => d.id === e.record) || passes.some((x) => x.id === e.record) || boes.some((b) => b.id === e.record))
    .map((e) => ({ at: e.at, stage: stageOf(e), title: e.text, detail: e.detail ?? null, by: e.by, ref: e.ref ?? null, plate: null, journeyId: null, amount: null }))
    .sort((a, b) => a.at.localeCompare(b.at));

  const declaredKg = sum(lines, (l) => l.declaredKg);
  const outKg = sum(journeyLines, (l) => l.outKg);
  const lastOut = latest(journeyLines.flatMap((l) => [...l.transfers, ...l.loads].map((x) => x.left)));
  const lastEventAt = latest(events.map((e) => e.at)) ?? m.receivedAt;
  const closedAt = closed ? (m.closedAt ?? lastOut ?? lastEventAt) : null;
  const trucks = [...foreign, ...local];

  return {
    number: m.id, direction: 'import', mode: 'road', port: 'Benapole', status: closed ? 'closed' : 'open', version: m.version ?? 1,
    importers, agencies: [...new Set(importers.flatMap((i) => i.agencies))], agencyAins: Object.fromEntries(ains.map((a) => [agencyName(a), a])), changes,
    lines: journeyLines, trucks, wagons: [], rakes: [], boes: journeyBoes, charges,
    holds: p.holdsOnManifest(m.id).map((h) => ({ body: h.body, ref: h.target?.id ?? '', plate: null, reason: `${h.reason}${h.person ? ` (${h.person})` : ''}` })),
    blockers, events,
    figures: {
      declaredKg, outKg, openKg: Math.max(0, declaredKg - outKg),
      foreign: foreign.length, local: local.length, trucksInPort: trucks.filter((t) => t.admittedAt && !t.leftAt).length,
      billed: charges.total, paid: charges.paid, due: charges.due,
      receivedAt: m.receivedAt, closedAt, lastEventAt,
      hours: hoursBetween(m.receivedAt, closedAt ?? new Date().toISOString()),
    },
  };
}

export function buildJourney(p, id) {
  if (JOURNEYS[id]) return JOURNEYS[id];
  const m = p.manifest(id);
  return m ? fromPortRecord(p, m) : null;
}

// The truck view of one truck on the page. The reference's trucks have their own record; others are put together
// from the truck on the page.
export function truckVisit(p, J, journeyId) {
  if (TRUCK_VISITS[journeyId]) return TRUCK_VISITS[journeyId];
  const t = J.trucks.find((x) => x.journeyId === journeyId);
  if (!t) return null;
  const numbers = t.visit?.manifests ?? [J.number];
  return {
    ...t,
    location: t.leftAt ? 'Left the port' : t.admittedAt ? 'In the port' : 'Not arrived yet',
    port: J.port,
    weights: t.visit?.weigh ? { loadedKg: t.visit.weigh.kg } : null,
    manifests: numbers.map((number) => {
      const other = number === J.number ? J : buildJourney(p, number);
      return {
        number, visible: Boolean(other), importer: other?.importers.map((i) => i.name).join(', '), agency: other?.agencies.join(', '),
        cargo: number === J.number ? t.cargo : [],
      };
    }),
    timeline: t.steps.filter((x) => x.at).map((x) => ({ at: x.at, text: x.label })),
    otherVisits: [],
  };
}
