import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useRole } from '../RoleContext';
import { withReferenceManifests } from './referenceManifests';
import { assignedAtFor, billsDemo, createSeed, importerDemo, inlandDemo, lineAgency, PARTIES, PORT, postingDemo, taggedBoes, TARIFF, transshipDemo, truckBills, manifestBillsDemo, warehouseDemo } from './seed';
import { shedsNow } from './cargo';

export { assignedAtFor, lineAgency };
import { billableTonnes, dayKey, daysSince, formatBoe, searchKey } from './format';

// One operating record per manifest and per truck visit, built from entries each checkpoint adds (M2 4.9).
// Every screen reads and writes this store, so a hold placed anywhere shows everywhere at once.
// The record is kept in this browser only: it survives a reload, and nobody else sees it.

const STORAGE_KEY = 'ibms-port-record-v1';
const DAY_MS = 86400000;

// Stored tares (BLPA's single tare rule: valid for three months).
const TARES = { 'WB 23 D 1187': '2026-09-30', 'WB 11 C 4420': '2026-10-12', 'WB 25 A 3307': '2026-08-02' };

const loadLocal = () => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      // A record saved before the ten posting-queue trucks existed gets them added once (2026-12-01).
      // and the ten Warehousing trucks (2026-12-01).
      const saved = JSON.parse(raw);
      // The demo's times are set relative to when it was seeded, so a record from an earlier day shows yesterday's
      // trucks and empty "today" lists. Start each day from fresh demo data (product owner, 2026-12-22).
      if (!saved.seededAt || dayKey(saved.seededAt) !== dayKey()) return createSeed();
      for (const demo of [postingDemo(), warehouseDemo(), transshipDemo()]) {
        const has = new Set((saved.visits ?? []).map((v) => v.id));
        if (saved.visits && !demo.visits.every((v) => has.has(v.id))) {
          const hasM = new Set((saved.manifests ?? []).map((m) => m.id));
          saved.manifests = [...(saved.manifests ?? []), ...demo.manifests.filter((m) => !hasM.has(m.id))];
          saved.visits = [...saved.visits, ...demo.visits.filter((v) => !has.has(v.id))];
        }
      }
      // Manifest 2026/601/08934 grew from one line to three, one Bill of Entry each (2026-12-09).
      const fresh = warehouseDemo().manifests.find((m) => m.id === '2026/601/08934');
      saved.manifests = (saved.manifests ?? []).map((m) => (m.id === fresh?.id && m.lines.length < fresh.lines.length ? { ...m, lines: fresh.lines, tags: { ...fresh.tags, ...m.tags } } : m));
      const hasDr = new Set((saved.deliveryRequests ?? []).map((d) => d.id));
      if (saved.deliveryRequests) saved.deliveryRequests = [...saved.deliveryRequests, ...inlandDemo().filter((d) => !hasDr.has(d.id))];
      // and their unpaid bills (2026-12-02).
      const hasBill = new Set((saved.bills ?? []).map((b) => b.id));
      if (saved.bills) saved.bills = [...saved.bills, ...[...billsDemo(), ...manifestBillsDemo()].filter((b) => !hasBill.has(b.id))];
      // Delta Foods' manifests for the importer app, with the Bills of Entry of the finished ones (2026-12-14).
      const imp = importerDemo();
      const hasMan = new Set((saved.manifests ?? []).map((m) => m.id));
      if (saved.manifests && !imp.manifests.every((m) => hasMan.has(m.id))) {
        saved.manifests = [...saved.manifests, ...imp.manifests.filter((m) => !hasMan.has(m.id))];
        const hasBoe = new Set((saved.boes ?? []).map((b) => b.id));
        saved.boes = [...(saved.boes ?? []), ...imp.boes.filter((b) => !hasBoe.has(b.id))];
      }
      // 2026/601/08915 got its rice line's agent, two trucks and three bills (2026-12-17).
      const rice = '2026/601/08915-1';
      saved.manifests = (saved.manifests ?? []).map((m) => (m.id === '2026/601/08915' && !(m.lineTags && rice in m.lineTags)
        ? { ...m, lineTags: { ...m.lineTags, [rice]: '301045' }, lineTaggedAt: { ...m.lineTaggedAt, [rice]: imp.manifests.find((x) => x.id === m.id).lineTaggedAt[rice] } }
        : m));
      const hasVisit = new Set((saved.visits ?? []).map((v) => v.id));
      if (saved.visits) saved.visits = [...saved.visits, ...imp.visits.filter((v) => !hasVisit.has(v.id))];
      const hasImpBill = new Set((saved.bills ?? []).map((b) => b.id));
      if (saved.bills) saved.bills = [...saved.bills, ...imp.bills.filter((b) => !hasImpBill.has(b.id))];
      // and a Bill of Entry on every tagged line, since the officer tags it with the manifest (2026-12-09).
      if (saved.bills && saved.visits) saved.bills = [...saved.bills, ...truckBills(saved.visits, saved.bills)];
      if (saved.boes && saved.manifests) saved.boes = [...saved.boes, ...taggedBoes(saved.manifests, saved.boes)];
      // and the reference's two manifests in place of the earlier closed one (2026-12-15).
      return withReferenceManifests(saved);
    }
  } catch { /* storage unavailable: start from the seed */ }
  return createSeed();
};

// ----- Pure helpers (also used by screens) -----

export const importerName = (bin) => PARTIES.importers.find((p) => p.bin === bin)?.name ?? bin;
export const agencyOf = (ain) => PARTIES.agencies.find((a) => a.ain === ain);
export const agencyName = (ain) => agencyOf(ain)?.name ?? (ain ? `AIN ${ain}` : '–');

// M-18: a C&F action is allowed only with a verified licence valid today.
function licenceProblemOf(ain, licences) {
  const a = agencyOf(ain);
  if (!a) return 'The agency is not onboarded.';
  const l = licences?.[ain] ?? a.licence;
  if (!l) return `${a.name} has no licence on record.`;
  if (l.status === 'Suspended') return `${a.name}'s licence ${l.number} is suspended.`;
  if (l.status !== 'Verified') return `${a.name}'s licence ${l.number} is not verified yet.`;
  if (l.validTo < dayKey()) return `${a.name}'s licence ${l.number} expired on ${l.validTo}.`;
  return null;
}

export const tareValid = (plate) => {
  const d = TARES[plate];
  return Boolean(d) && Date.now() - new Date(d).getTime() < 92 * DAY_MS;
};

const lineTotal = (l) => l.qty * l.rate;
export const billTotals = (bill) => {
  const net = bill.lines.reduce((s, l) => s + lineTotal(l), 0);
  const vat = Math.round(net * TARIFF.vat * 100) / 100;
  return { net, vat, total: net + vat, paid: bill.status === 'Paid' || bill.status === 'Paid, awaiting settlement' ? net + vat : 0 };
};

// ----- Port settings -----

// The port as configured: Port setup's module switches and weight tolerance override the defaults, so one
// process runs differently per port and a change in Administration shows on the benches and bills at once
// (M2 Report 4.6.1). Settings are kept per port code in the record.
export function effectivePort(s) {
  const tolerance = Number(s?.portTolerance?.[PORT.code]);
  return {
    ...PORT,
    ...(s && { sheds: shedsNow(s) }),
    tolerancePct: Number.isFinite(tolerance) && tolerance > 0 ? tolerance : PORT.tolerancePct,
    modules: { ...PORT.modules, ...(s?.portModules?.[PORT.code] ?? {}) },
  };
}

// The tariff in force: the latest order a head-office approver approved whose effective date has come (HO-1,
// Annex 8.2), otherwise an order activated before approvals existed, otherwise the seed order. Bills raised after
// it comes into force use its rates; bills already raised keep theirs (M2 Report 4.6.1, M-12).
export const effectiveTariff = (s) => {
  const today = new Date().toISOString().slice(0, 10);
  const inForce = (s?.tariffOrders ?? []).filter((o) => o.status === 'Approved' && o.effective <= today)
    .sort((a, b) => a.effective.localeCompare(b.effective)).pop();
  if (inForce) return { ref: inForce.ref, version: `Tariff order ${inForce.ref}`, legalRef: inForce.legalRef, effective: inForce.effective, vat: TARIFF.vat, rates: inForce.rates };
  return s?.tariffActive ?? TARIFF;
};

// Screens that belong to an optional module disappear when it is switched off for the port.
export const MODULE_OF_PATH = { '/rail': 'rail', '/passenger': 'busTerminal', '/warehousing': 'warehousing' };
export const MODULE_NAMES = { rail: 'Rail cargo', busTerminal: 'Passenger and bus terminal', warehousing: 'Warehousing', outsideYard: 'Outside yards', exportStorage: 'Export storage', truckScanner: 'Truck scanner' };

// ----- Provider -----

const PortContext = createContext(null);

export function PortProvider({ children }) {
  const { role } = useRole();
  const [state, setState] = useState(loadLocal);

  useEffect(() => {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch { /* storage unavailable */ }
  }, [state]);

  const resetRecord = useCallback(() => setState(createSeed()), []);

  const actor = useMemo(() => ({ name: role.person, role: role.name }), [role]);

  // Every change goes through here: copy, change, log.
  const change = useCallback(
    (fn) =>
      setState((prev) => {
        const next = structuredClone(prev);
        const log = (text, record, source = 'IBMS', by = actor) => {
          next.seq += 1;
          next.events.unshift({ id: `E-${next.seq}`, at: new Date().toISOString(), text, record, by: by.name, role: by.role, source });
        };
        const id = (prefix) => {
          next.seq += 1;
          return `${prefix}-${next.seq}`;
        };
        fn(next, { log, id });
        return next;
      }),
    [actor],
  );

  const value = useMemo(() => {
    if (!state) return null;
    const s = state;
    const manifest = (id) => s.manifests.find((m) => m.id === id);
    const allLines = () => s.manifests.flatMap((m) => m.lines);
    const lineById = (id) => allLines().find((l) => l.id === id);
    const visit = (id) => s.visits.find((v) => v.id === id);
    const boe = (id) => s.boes.find((b) => b.id === id);
    const boeOfLine = (lineId) => s.boes.find((b) => b.lines.includes(lineId));
    const dr = (id) => s.deliveryRequests.find((d) => d.id === id);
    const pass = (id) => s.passes.find((p) => p.id === id);
    const bill = (id) => s.bills.find((b) => b.id === id);
    const activeHolds = s.holds.filter((h) => !h.lifted);
    const licenceOf = (ain) => s.licences?.[ain] ?? agencyOf(ain)?.licence;
    const licenceProblem = (ain) => licenceProblemOf(ain, s.licences);

    const linesOfVisit = (v) => v.manifests.flatMap((mid) => manifest(mid)?.lines ?? []);
    const declaredKgOfVisit = (v) => linesOfVisit(v).reduce((sum, l) => sum + l.declaredKg, 0);

    // Holds that touch a record, however they were placed (on the manifest, a line, the Bill of Entry, the request or the truck).
    const holdsOnManifest = (mid) => {
      const m = manifest(mid);
      const lineIds = m?.lines.map((l) => l.id) ?? [];
      const boeIds = s.boes.filter((b) => b.manifest === mid).map((b) => b.id);
      return activeHolds.filter((h) => (h.target.kind === 'manifest' && h.target.id === mid) || (h.target.kind === 'line' && lineIds.includes(h.target.id)) || (h.target.kind === 'boe' && boeIds.includes(h.target.id)));
    };
    const holdsOnVisit = (v) => {
      const own = activeHolds.filter((h) => h.target.kind === 'truck' && (h.target.id === v.id || h.target.id === v.plate));
      return [...own, ...v.manifests.flatMap(holdsOnManifest)];
    };
    const holdsOnBoe = (b) =>
      activeHolds.filter(
        (h) =>
          (h.target.kind === 'boe' && h.target.id === b.id) ||
          (h.target.kind === 'manifest' && h.target.id === b.manifest) ||
          (h.target.kind === 'line' && b.lines.includes(h.target.id)) ||
          (h.target.kind === 'dr' && s.deliveryRequests.some((d) => d.id === h.target.id && d.boe === b.id)),
      );
    const holdsOnPlate = (plate) => activeHolds.filter((h) => h.target.kind === 'truck' && h.target.id === plate);

    const boeKg = (b) => b.lines.reduce((sum, lid) => sum + receiptKgOfLine(lid), 0);
    function receiptKgOfLine(lineId) {
      const v = s.visits.find((x) => x.receipt?.lines?.[lineId]);
      return v ? v.receipt.lines[lineId].receiptKg : lineById(lineId)?.declaredKg ?? 0;
    }
    const inFlightKg = (b) =>
      s.deliveryRequests.filter((d) => d.boe === b.id && !d.closed).reduce((sum, d) => sum + d.slots.reduce((x, sl) => x + (sl.load && !pass(sl.pass)?.used ? sl.load.kg : 0), 0), 0);
    const releasedBalance = (b) => (b.release ? b.release.kg - b.deliveredKg : 0);

    const visitOfManifest = (mid) => s.visits.find((v) => v.manifests.includes(mid));

    const passStatus = (p) => {
      if (!p) return null;
      if (p.used) return 'Pass used';
      if (p.invalidatedBy) return 'Pass invalidated';
      if (dayKey(p.validDay) !== dayKey()) return 'Superseded';
      const signed = Object.values(p.approvals).filter(Boolean).length;
      return signed === 3 ? 'Pass valid' : 'Waiting approval';
    };

    // Border gate admission (Annex 7.3): the checklist the bench shows, each with its reason.
    const admissionChecks = (v) => {
      if (v.late) {
        return [
          { label: 'Manifest in IBMS', state: 'info', text: `Manifest ${v.carPassManifest} on the Car Pass is not in IBMS yet. Admit on plate and Car Pass; the truck waits in the holding area until it is matched.` },
          { label: 'Car Pass number', state: 'pass', text: v.carPass },
        ];
      }
      const lines = linesOfVisit(v);
      const untagged = lines.filter((l) => !lineAgency(manifest(l.manifest), l));
      const checks = [
        { label: 'Manifest from BNSW', state: 'pass', text: v.manifests.join(', ') },
        untagged.length
          ? { label: 'Importer has tagged a C&F agency', state: 'fail', text: `${importerName(untagged[0].importer)} has not tagged a C&F agency to line ${untagged[0].no}. The importer tags one in its portal.` }
          : { label: 'Importer has tagged a C&F agency', state: 'pass', text: lines.map((l) => agencyName(lineAgency(manifest(l.manifest), l))).filter((x, i, a) => a.indexOf(x) === i).join(', ') },
        v.enteredBy
          ? { label: 'Truck entered by the tagged agency', state: 'pass', text: `${agencyName(v.enteredBy)}` }
          : { label: 'Truck entered by the tagged agency', state: 'fail', text: 'No tagged agency has entered this truck. It waits outside until the agency enters it.' },
        { label: 'Car Pass number matches the entry', state: v.enteredBy ? 'pass' : 'info', text: v.carPass },
        { label: 'Vehicle class', state: 'info', text: `${v.vehicleClass}, ${v.axles} axles. Count the axles before admitting.` },
      ];
      const holds = holdsOnVisit(v);
      if (holds.length) checks.push({ label: 'Holds', state: 'info', text: `${holds.length} hold attached to this visit; it travels with the truck.` });
      return checks;
    };

    // Exit check for a foreign truck leaving empty at the border (Annex 7.10, table 56).
    const borderExitChecks = (v) => {
      const aboard = v.receipt?.locked ? [] : linesOfVisit(v);
      const holds = holdsOnVisit(v).filter((h) => h.target.kind === 'truck' || h.target.kind === 'manifest');
      const needEmpty = !tareValid(v.plate) && !v.emptyWeighed;
      return [
        { label: 'Nothing left aboard', state: aboard.length ? 'fail' : 'pass', text: aboard.length ? `${aboard.length} line still aboard.` : 'Every line received or transferred.' },
        { label: 'Empty weighing', state: needEmpty ? 'fail' : 'pass', text: needEmpty ? 'No valid tare on file. Weigh the truck empty first.' : tareValid(v.plate) ? 'Stored tare still valid.' : 'Weighed empty.' },
        { label: 'No hold, BGB stop or re-weigh', state: holds.length || v.reweigh ? 'fail' : 'pass', text: holds.length ? `${holds[0].body} hold: ${holds[0].reason}` : v.reweigh ? 'Re-weigh open.' : 'None open.' },
        { label: 'Exit check service', state: s.exitCheckDown ? 'fail' : 'pass', text: s.exitCheckDown ? 'The exit check is down. Every truck is held at the barrier.' : 'Running.' },
      ];
    };

    // Exit check for a loaded local truck at the inland gate.
    const inlandExitChecks = (plate) => {
      const p = s.passes.find((x) => x.plate === plate && !x.used && !x.invalidatedBy) ?? s.passes.find((x) => x.plate === plate);
      const d = p && dr(p.dr);
      const b = d && boe(d.boe);
      const slot = d?.slots.find((sl) => sl.pass === p.id);
      const holds = b ? [...holdsOnBoe(b), ...holdsOnPlate(plate)] : holdsOnPlate(plate);
      const status = passStatus(p);
      return {
        pass: p,
        checks: [
          { label: 'Exit Pass valid today', state: status === 'Pass valid' ? 'pass' : 'fail', text: !p ? 'No Exit Pass for this plate.' : status === 'Pass valid' ? p.id : status === 'Waiting approval' ? `${p.id}: waiting for ${3 - Object.values(p.approvals).filter(Boolean).length} of 3 approvals.` : `${p.id}: ${status}.` },
          { label: 'Plate matches the locked load', state: slot?.load?.lockedAt ? 'pass' : 'fail', text: slot?.load?.lockedAt ? `${slot.load.kg.toLocaleString('en-US')} kg locked` : 'No locked load for this plate.' },
          { label: "Customs' exit note", state: b?.release?.exitNotes?.[plate] ? 'pass' : 'fail', text: b?.release?.exitNotes?.[plate] ? 'Received from BNSW' : b?.release ? 'No exit note for this truck yet. A release alone is not enough.' : 'Not released.' },
          { label: 'No hold or BGB stop', state: holds.length ? 'fail' : 'pass', text: holds.length ? `${holds[0].body} hold: ${holds[0].reason}` : 'None open.' },
          { label: 'Exit check service', state: s.exitCheckDown ? 'fail' : 'pass', text: s.exitCheckDown ? 'The exit check is down. Every truck is held at the barrier.' : 'Running.' },
        ],
      };
    };

    // Why a record is still open (Annex 7.2).
    const openReasons = (mid) => {
      const m = manifest(mid);
      // A manifest the record already holds as closed (the reference's, 2026-12-15) has nothing left open.
      if (m?.closedAt) return [];
      const reasons = [];
      const v = visitOfManifest(mid);
      if (!v) reasons.push('No truck visit yet.');
      else if (v.stage !== 'Exited') reasons.push(`Foreign truck ${v.plate} has not exited.`);
      m.lines.filter((l) => !lineAgency(m, l)).forEach((l) => reasons.push(`${importerName(l.importer)} has not tagged a C&F agency to line ${l.no}.`));
      m.lines.forEach((l) => {
        const b = boeOfLine(l.id);
        if (!b) reasons.push(`Line ${l.no}: no Bill of Entry recorded.`);
        else if (!b.release) reasons.push(`Line ${l.no}: awaiting Customs' release of ${formatBoe(b)}.`);
        else if (releasedBalance(b) > 0) reasons.push(`Line ${l.no}: ${releasedBalance(b).toLocaleString('en-US')} kg released but not delivered.`);
      });
      holdsOnManifest(mid).forEach((h) => reasons.push(`${h.body} hold by ${h.person}: ${h.reason}.`));
      s.bills.filter((b) => b.status === 'Payment due').forEach((bl) => {
        const d = bl.for.kind === 'dr' && dr(bl.for.id);
        if (d && boe(d.boe)?.manifest === mid) reasons.push(`Bill ${bl.paymentId} is unpaid.`);
      });
      return reasons;
    };

    // Lookup: plate, manifest, Bill of Entry, pass number or alias.
    const lookup = (q) => {
      const k = searchKey(q);
      if (k.length < 3) return [];
      const out = [];
      s.manifests.forEach((m) => {
        if (searchKey(m.id).includes(k) || searchKey(m.alias).includes(k)) out.push({ kind: 'Manifest', label: m.id, sub: m.alias, to: `/manifests/${encodeURIComponent(m.id)}` });
      });
      s.visits.forEach((v) => {
        if (searchKey(v.plate).includes(k)) out.push({ kind: 'Truck', label: v.plate, sub: v.manifests[0] ?? 'Manifest not yet available', to: v.manifests[0] ? `/manifests/${encodeURIComponent(v.manifests[0])}` : '/manifests' });
      });
      s.boes.forEach((b) => {
        if (searchKey(formatBoe(b)).includes(k) || searchKey(b.reg).includes(k)) out.push({ kind: 'Bill of Entry', label: formatBoe(b), sub: b.manifest, to: `/manifests/${encodeURIComponent(b.manifest)}` });
      });
      s.passes.forEach((p) => {
        const b = boe(dr(p.dr)?.boe);
        if (searchKey(p.id).includes(k) || searchKey(p.plate).includes(k)) out.push({ kind: 'Exit Pass', label: p.id, sub: p.plate, to: b ? `/manifests/${encodeURIComponent(b.manifest)}` : '/manifests' });
      });
      return out.slice(0, 8);
    };

    // ----- Actions -----

    const invalidatePassesFor = (next, hold) => {
      next.passes.forEach((p) => {
        if (p.used || p.invalidatedBy) return;
        const d = next.deliveryRequests.find((x) => x.id === p.dr);
        const b = d && next.boes.find((x) => x.id === d.boe);
        const t = hold.target;
        const hit =
          (t.kind === 'truck' && t.id === p.plate) ||
          (t.kind === 'dr' && t.id === p.dr) ||
          (b && ((t.kind === 'boe' && t.id === b.id) || (t.kind === 'manifest' && t.id === b.manifest) || (t.kind === 'line' && b.lines.includes(t.id))));
        if (hit) p.invalidatedBy = hold.id;
      });
    };

    const actions = {
      reset: resetRecord,

      // A list a screen keeps for itself (rail wagons, users, …), saved in the record under its own name.
      setStored: (name, initial, update) =>
        change((n) => {
          const current = n[name] === undefined ? structuredClone(initial) : n[name];
          n[name] = typeof update === 'function' ? update(current) : update;
        }),

      // Writes one plain-sentence entry to the audit trail, e.g. an export or an override request (M-13).
      logEvent: (text, record, source = 'IBMS') => change((n, { log }) => log(text, record, source)),

      // Importer portal (M-15)
      tagAgency: (mid, bin, ain) =>
        change((n, { log }) => {
          const m = n.manifests.find((x) => x.id === mid);
          const prev = m.tags[bin];
          m.tags[bin] = ain;
          // Tagging from the web portal covers every line of the importer: any per-line choice gives way.
          if (m.lineTags) m.lineTags = Object.fromEntries(Object.entries(m.lineTags).filter(([lid]) => m.lines.find((l) => l.id === lid)?.importer !== bin));
          n.boes.filter((b) => b.manifest === mid && b.importer === bin && !b.release).forEach((b) => { b.agency = ain; });
          m.taggedAt = { ...m.taggedAt, [bin]: new Date().toISOString() };
          // The Bill of Entry is tagged together with the manifest; lines that had one keep it.
          n.boes.push(...taggedBoes([{ ...m, tags: { [bin]: ain } }], n.boes));
          log(prev ? `${importerName(bin)} re-tagged its lines on ${mid} from ${agencyName(prev)} to ${agencyName(ain)}; ${agencyName(prev)} lost access` : `${importerName(bin)} tagged ${agencyName(ain)} to its lines on ${mid}`, mid);
        }),

      // Importer mobile app (product owner, 2026-12-14): a C&F agency for each Bill of Entry. lineIds are the lines of
      // the Bills of Entry chosen; a line without one yet gets its own Bill of Entry for the agency.
      assignLines: (mid, lineIds, ain) =>
        change((n, { log }) => {
          const m = n.manifests.find((x) => x.id === mid);
          const at = new Date().toISOString();
          m.lineTags = { ...m.lineTags };
          m.lineTaggedAt = { ...m.lineTaggedAt };
          const moved = [];
          lineIds.forEach((lid) => {
            const l = m.lines.find((x) => x.id === lid);
            const prev = lineAgency(m, l);
            if (prev === ain) return;
            m.lineTags[lid] = ain;
            m.lineTaggedAt[lid] = at;
            moved.push({ l, prev });
            const b = n.boes.find((x) => x.lines.includes(lid));
            if (b) b.agency = ain;
            else {
              const k = n.boes.length + 1;
              n.boes.push({ id: `BOE-I${k}-${Date.now() % 100000}`, type: 'C', office: '601', reg: `C-${49100 + k * 7}`, date: at.slice(0, 10), manifest: mid, importer: l.importer, agency: ain, lines: [lid], recordedAt: at, source: 'BNSW', release: null, deliveredKg: 0, closed: false });
            }
          });
          moved.forEach(({ l, prev }) => log(prev
            ? `${importerName(l.importer)} changed the C&F agency of line ${l.no} on ${mid} from ${agencyName(prev)} to ${agencyName(ain)}; ${agencyName(prev)} lost access`
            : `${importerName(l.importer)} assigned ${agencyName(ain)} to line ${l.no} on ${mid}`, mid));
        }),
      unassignLines: (mid, lineIds) =>
        change((n, { log }) => {
          const m = n.manifests.find((x) => x.id === mid);
          m.lineTags = { ...m.lineTags };
          lineIds.forEach((lid) => {
            const l = m.lines.find((x) => x.id === lid);
            const prev = lineAgency(m, l);
            if (!prev) return;
            m.lineTags[lid] = null;
            // A Bill of Entry Customs has not released goes with the agency that filed it.
            n.boes = n.boes.filter((b) => !(b.lines.includes(lid) && !b.release));
            log(`${importerName(l.importer)} removed ${agencyName(prev)} from line ${l.no} on ${mid}`, mid);
          });
        }),

      // C&F portal (M-01)
      enterTruck: ({ plate, vehicleClass, axles, driverName, driverId, carPass, mid, ain }) =>
        change((n, { log, id }) => {
          const existing = n.visits.find((v) => v.plate === plate && v.stage === 'Expected');
          if (existing) {
            Object.assign(existing, { vehicleClass, axles, carPass, driver: { name: driverName, nid: driverId }, enteredBy: ain, enteredAt: new Date().toISOString() });
            if (!existing.manifests.includes(mid)) existing.manifests.push(mid);
          } else {
            n.visits.push({ id: id('V-26'), plate, kind: 'foreign', vehicleClass, axles, driver: { name: driverName, nid: driverId }, carPass, manifests: [mid], enteredBy: ain, enteredAt: new Date().toISOString(), stage: 'Expected', events: {} });
          }
          log(`Truck ${plate} entered for ${mid} with Car Pass ${carPass}`, mid, 'Keyed by the agency');
        }),

      // M-01: when a manifest arrives for a truck already admitted on its Car Pass, the C&F agency enters the plate
      // and IBMS ties the waiting visit to the manifest. Returns null, or the reason it was refused.
      tieVisit: (mid, plate, ain) => {
        const key = plate.replace(/\s/g, '').toUpperCase();
        const waiting = s.visits.find((x) => x.late && x.carPassManifest === mid);
        if (!waiting) return 'No truck admitted on this manifest is waiting.';
        if (waiting.plate.replace(/\s/g, '').toUpperCase() !== key) return `No waiting truck with plate ${plate} was admitted on this manifest's Car Pass.`;
        change((n, { log }) => {
          const v = n.visits.find((x) => x.id === waiting.id);
          const m = n.manifests.find((x) => x.id === mid);
          v.manifests = [mid];
          v.late = false;
          v.enteredBy = ain;
          if (v.stage === 'Manifest not yet available') v.stage = v.weigh ? 'Weighed' : 'Admitted';
          if (v.weigh && m) {
            const declaredKg = m.lines.reduce((sum, l) => sum + l.declaredKg, 0);
            v.weigh.declaredKg = declaredKg;
            v.weigh.overTolerance = Math.abs(v.weigh.kg - declaredKg) / declaredKg > effectivePort(n).tolerancePct / 100;
          }
          log(`Waiting truck ${v.plate} tied to manifest ${mid} by its C&F agency`, mid, 'Keyed by the agency');
        });
        return null;
      },

      recordBoe: ({ mid, bin, ain, lineIds, reg, date }) =>
        change((n, { log, id }) => {
          const down = n.bnswDown;
          n.boes.push({ id: id('BOE'), type: 'C', office: PORT.stationCode, reg, date, manifest: mid, importer: bin, agency: ain, lines: lineIds, recordedAt: new Date().toISOString(), source: down ? 'Keyed by the agency' : 'BNSW', release: null, deliveredKg: 0, closed: false });
          log(`Bill of Entry C ${PORT.stationCode} ${reg} ${date} recorded against ${lineIds.length} line of ${mid}${down ? ' (keyed, BNSW down)' : '; BNSW confirmed the importer BIN and agency AIN'}`, mid, down ? 'Keyed by the agency' : 'BNSW');
        }),

      raiseDeliveryRequest: ({ boeId, kg, ceiling }) =>
        change((n, { log, id }) => {
          const b = n.boes.find((x) => x.id === boeId);
          const drId = `DR-2026-${String(n.seq + 1).padStart(4, '0')}`;
          n.seq += 1;
          const firstBill = !n.deliveryRequests.some((d) => d.boe === boeId);
          const remainingT = billableTonnes(b.release.kg - b.deliveredKg);
          const v = n.visits.find((x) => x.manifests.includes(b.manifest));
          const days = Math.max(1, daysSince(v?.receipt?.at));
          const lines = [
            { what: 'Storage', qty: remainingT * days, unit: 'tonne-day', rate: effectiveTariff(n).rates.storage.rate, note: `${remainingT} t remaining, ${days} days` },
            { what: 'Handling', qty: billableTonnes(kg), unit: 'tonne', rate: effectiveTariff(n).rates.handling.rate },
            { what: 'Entrance fee, local truck', qty: ceiling, unit: 'truck', rate: effectiveTariff(n).rates.entrance.rate },
          ];
          if (firstBill && v) {
            const nights = Math.max(0, daysSince(v.gateIn?.at, v.exitAt) - 1);
            lines.push({ what: `Truck charges, ${v.plate} (entry gate, weighbridge, ${nights} night${nights === 1 ? '' : 's'})`, qty: 1, unit: 'visit', rate: effectiveTariff(n).rates.gateEntry.rate + effectiveTariff(n).rates.weighbridge.rate + nights * effectiveTariff(n).rates.overnight.rate });
          }
          const billId = id('BILL');
          n.bills.push({ id: billId, paymentId: `PAY-601-26-${String(n.seq).padStart(4, '0')}`, party: b.agency, for: { kind: 'dr', id: drId }, raisedAt: new Date().toISOString(), lines, status: 'Payment due' });
          n.deliveryRequests.unshift({ id: drId, boe: boeId, day: new Date().toISOString(), kg, ceiling, agency: b.agency, raisedAt: new Date().toISOString(), bill: billId, slots: Array.from({ length: ceiling }, () => ({ plate: null, entryPass: null, enteredAt: null, load: null, pass: null })), closed: false });
          log(`Delivery Request ${drId} raised on ${formatBoe(b)}: ${kg.toLocaleString('en-US')} kg today, up to ${ceiling} truck${ceiling === 1 ? '' : 's'}; bill raised`, b.manifest, 'Keyed by the agency');
        }),

      // EXC-16: an extra truck above the ceiling gets its own line and top-up bill; it enters only once that is paid.
      addExtraTruck: (drId, reason) =>
        change((n, { log, id }) => {
          const d = n.deliveryRequests.find((x) => x.id === drId);
          const b = n.boes.find((x) => x.id === d.boe);
          n.seq += 1;
          const billId = id('BILL');
          n.bills.push({ id: billId, paymentId: `PAY-601-26-${String(n.seq).padStart(4, '0')}`, party: d.agency, for: { kind: 'dr', id: drId, extra: true }, raisedAt: new Date().toISOString(), lines: [{ what: 'Entrance fee, extra local truck above the ceiling', qty: 1, unit: 'truck', rate: effectiveTariff(n).rates.entrance.rate, note: reason }], status: 'Payment due' });
          d.slots.push({ plate: null, entryPass: null, enteredAt: null, load: null, pass: null, extraBill: billId, reason });
          log(`Extra truck added to ${drId} above its ceiling of ${d.ceiling}: ${reason}. Top-up bill raised`, b.manifest, 'Keyed by the agency');
        }),
      // EXC-18: at day end the agency closes the request; each unused slot is closed with a remark.
      closeDeliveryRequest: (drId, remarks) =>
        change((n, { log }) => {
          const d = n.deliveryRequests.find((x) => x.id === drId);
          const b = n.boes.find((x) => x.id === d.boe);
          const unused = d.slots.map((sl, i) => ({ sl, i })).filter(({ sl }) => !sl.enteredAt);
          unused.forEach(({ sl, i }) => { sl.closedRemark = remarks[i]; });
          d.closed = true;
          d.closure = { at: new Date().toISOString(), by: actor.name, used: d.slots.length - unused.length, paid: d.slots.filter((sl) => !sl.extraBill || n.bills.find((x) => x.id === sl.extraBill)?.status === 'Paid').length, unused: unused.length };
          log(`Delivery Request ${drId} closed for the day: ${d.closure.used} of ${d.closure.paid} paid slots used; ${unused.length} unused, each with a remark`, b.manifest, 'Keyed by the agency');
        }),

      // Product-owner exception to M2 Report 7.11 (2026-12-02): a port user records a payment by hand. The audit
      // trail keeps who did it, marked "Typed by hand", so it can be checked against the bank's statement.
      // Cashless only (2026-12-19): the method is kept on the bill and in the audit trail.
      markBillPaid: (billId, method) =>
        change((n, { log }) => {
          const bl = n.bills.find((x) => x.id === billId);
          bl.status = 'Paid';
          bl.paidAt = new Date().toISOString();
          bl.provider = `${method}, accepted by ${actor.name}`;
          log(`Payment accepted for ${bl.paymentId}: ${method}`, bl.for.id, 'Typed by hand');
        }),
      // The bank counter is the only place that takes cash.
      payBillAtBank: (billId) =>
        change((n, { log }) => {
          const bl = n.bills.find((x) => x.id === billId);
          bl.status = 'Paid';
          bl.paidAt = new Date().toISOString();
          bl.provider = `Bank counter, ${actor.name}`;
          log(`Payment taken at the bank counter for ${bl.paymentId}`, bl.for.id, 'Payment provider');
        }),
      payBill: (billId, method, paidBy) =>
        change((n, { log }) => {
          const bl = n.bills.find((x) => x.id === billId);
          bl.status = 'Paid';
          bl.paidAt = new Date().toISOString();
          if (paidBy) bl.paidBy = paidBy;
          bl.provider = 'Online payment gateway, provider confirmation received';
          if (method) bl.method = method === 'card' ? 'Card' : 'Mobile banking';
          log(`Payment confirmed by the provider for ${bl.paymentId}${bl.method ? ` (${bl.method})` : ''}`, bl.for.id, 'Payment provider', { name: 'Payment provider', role: 'Payment service' });
        }),

      bindPlate: (drId, slotIdx, plate) =>
        change((n, { log }) => {
          const d = n.deliveryRequests.find((x) => x.id === drId);
          d.slots[slotIdx].plate = plate;
          log(`Plate ${plate} keyed against slot ${slotIdx + 1} of ${drId}`, drId, 'Keyed by the agency');
        }),

      signPass: (passId, slot) =>
        change((n, { log }) => {
          const p = n.passes.find((x) => x.id === passId);
          p.approvals[slot] = { name: actor.name, role: actor.role, at: new Date().toISOString(), device: slot === 'shed' ? 'Shed handheld' : 'Phone, second sign-in factor' };
          log(`${actor.role} signed Exit Pass ${passId} for ${p.plate}`, passId);
        }),

      proposeTruckChange: (passId, newPlate, reason) =>
        change((n, { log, id }) => {
          const p = n.passes.find((x) => x.id === passId);
          n.truckChanges.unshift({ id: id('TC'), pass: passId, from: p.plate, to: newPlate, reason, proposedBy: actor.name, at: new Date().toISOString(), shed: null, aro: null, done: false });
          log(`Truck change proposed on ${passId}: ${p.plate} to ${newPlate}. Reason: ${reason}`, passId);
        }),

      approveTruckChange: (tcId, slot) =>
        change((n, { log }) => {
          const tc = n.truckChanges.find((x) => x.id === tcId);
          tc[slot] = { name: actor.name, at: new Date().toISOString() };
          if (tc.shed && tc.aro && !tc.done) {
            tc.done = true;
            const p = n.passes.find((x) => x.id === tc.pass);
            const d = n.deliveryRequests.find((x) => x.id === p.dr);
            d.slots.forEach((sl) => { if (sl.plate === tc.from) sl.plate = tc.to; });
            p.plate = tc.to;
          }
          log(`${actor.role} approved the truck change ${tc.from} to ${tc.to}`, tc.pass);
        }),

      // Gates (M-03, M-10)
      admitAtBorder: (visitId, { typedReason, gate = 'Border gate 1', lane = 'Lane 2' } = {}) =>
        change((n, { log }) => {
          const v = n.visits.find((x) => x.id === visitId);
          v.gateIn = { at: new Date().toISOString(), gate, lane, by: actor.name, typedReason };
          v.stage = v.late ? 'Manifest not yet available' : 'Admitted';
          v.charges = [{ what: 'Entry gate, foreign truck', qty: 1, rate: effectiveTariff(n).rates.gateEntry.rate }];
          log(v.late ? `Truck ${v.plate} admitted on plate and Car Pass ${v.carPass}; manifest not yet available` : `Truck ${v.plate} admitted at ${gate}, ${lane}`, v.manifests[0] ?? v.carPassManifest, typedReason ? 'Typed by hand' : 'Device');
          // BG-3: the arrival goes to BNSW (request 2) and the tagged C&F agency is alerted.
          const record = v.manifests[0] ?? v.carPassManifest;
          const m = n.manifests.find((x) => x.id === record);
          const agencies = [...new Set((m?.lines ?? []).map((l) => lineAgency(m, l)).filter(Boolean))];
          log(n.bnswDown ? `Arrival of ${v.plate} queued for BNSW (request 2); sent when BNSW returns` : `Arrival of ${v.plate} sent to BNSW (request 2)`, record, 'IBMS', { name: 'IBMS', role: 'System' });
          if (agencies.length) log(`Alert to ${agencies.map((ain) => agencyName(ain)).join(', ')}: truck ${v.plate} admitted at ${gate}`, record, 'IBMS', { name: 'IBMS', role: 'System' });
        }),

      // Today's entries, ⋮ menu (product owner, 2026-12-22). Both only while the truck has not moved on from the gate.
      correctBorderPlate: (visitId, plate) =>
        change((n, { log }) => {
          const v = n.visits.find((x) => x.id === visitId);
          const was = v.plate;
          v.plate = plate;
          log(`Plate corrected at ${v.gateIn?.gate ?? 'the border gate'}: ${was} to ${plate}`, v.manifests[0] ?? v.carPassManifest, 'Typed by hand');
        }),

      reverseBorderAdmit: (visitId) =>
        change((n, { log }) => {
          const v = n.visits.find((x) => x.id === visitId);
          const gate = v.gateIn?.gate ?? 'the border gate';
          v.gateIn = null;
          v.stage = 'Expected';
          v.charges = [];
          log(`Admission of ${v.plate} at ${gate} reversed; the truck is expected again and its entry charge is removed`, v.manifests[0] ?? v.carPassManifest, 'Typed by hand');
        }),

      exitAtBorder: (visitId) =>
        change((n, { log }) => {
          const v = n.visits.find((x) => x.id === visitId);
          v.stage = 'Exited';
          v.exitAt = new Date().toISOString();
          log(`Foreign truck ${v.plate} left empty through the border gate; visit closed`, v.manifests[0], 'Device');
        }),

      admitLocal: (plate, { typedReason } = {}) =>
        change((n, { log }) => {
          const d = n.deliveryRequests.find((x) => x.slots.some((sl) => sl.plate === plate && !sl.enteredAt));
          const sl = d.slots.find((x) => x.plate === plate && !x.enteredAt);
          n.seq += 1;
          sl.entryPass = `EP-26-${55000 + n.seq}`;
          sl.enteredAt = new Date().toISOString();
          log(`Local truck ${plate} admitted on Entry Pass ${sl.entryPass} against ${d.id}${typedReason ? `; plate typed by hand: ${typedReason}` : ''}`, d.id, typedReason ? undefined : 'Device');
        }),

      exitInland: (passId) =>
        change((n, { log }) => {
          const p = n.passes.find((x) => x.id === passId);
          p.used = new Date().toISOString();
          const d = n.deliveryRequests.find((x) => x.id === p.dr);
          const b = n.boes.find((x) => x.id === d.boe);
          b.deliveredKg += p.kg;
          if (d.slots.every((sl) => !sl.plate || (sl.pass && n.passes.find((x) => x.id === sl.pass)?.used))) d.closed = true;
          if (b.release && b.deliveredKg >= b.release.kg) b.closed = true;
          log(`Truck ${p.plate} left through the inland gate on ${p.id}; pass consumed`, b.manifest, 'Device');
        }),

      // Weighbridge (M-04)
      captureWeight: (visitId, kg, { typedReason, empty } = {}) =>
        change((n, { log }) => {
          const v = n.visits.find((x) => x.id === visitId);
          if (empty) {
            v.emptyWeighed = true;
            v.tareKg = kg;
            log(`Empty weighing of ${v.plate}: ${kg.toLocaleString('en-US')} kg; new tare stored`, v.manifests[0], typedReason ? 'Typed by hand' : 'Device');
            return;
          }
          const declaredKg = v.manifests.flatMap((mid) => n.manifests.find((m) => m.id === mid)?.lines ?? []).reduce((sum, l) => sum + l.declaredKg, 0);
          const overTolerance = !v.late && declaredKg > 0 && Math.abs(kg - declaredKg) / declaredKg > effectivePort(n).tolerancePct / 100;
          v.weigh = { kg, at: new Date().toISOString(), scale: 'Scale 2', source: typedReason ? 'Typed by hand' : 'Device', typedReason, declaredKg, overTolerance, toleranceVersion: PORT.toleranceVersion };
          v.stage = v.late ? 'Manifest not yet available' : 'Weighed';
          v.charges = [...(v.charges ?? []), { what: 'Weighbridge', qty: 1, rate: effectiveTariff(n).rates.weighbridge.rate }];
          log(`Weight captured for ${v.plate}: ${kg.toLocaleString('en-US')} kg${overTolerance ? `, Weight over tolerance (declared ${declaredKg.toLocaleString('en-US')} kg)` : ''}`, v.manifests[0] ?? v.carPassManifest, typedReason ? 'Typed by hand' : 'Device');
        }),

      // Posting (M-05)
      // The officer's reason, an optional note and the situation at the time are kept, so the holding area shows why.
      sendToHolding: (visitId, reason, { note, situation } = {}) =>
        change((n, { log }) => {
          const v = n.visits.find((x) => x.id === visitId);
          v.holding = { since: new Date().toISOString(), reason, ...(note && { note }), ...(situation && { situation }), by: actor.name, byRole: actor.role };
          log(`${v.plate} placed in the holding area: ${reason}`, v.manifests[0] ?? v.carPassManifest);
        }),
      callForward: (visitId) =>
        change((n, { log }) => {
          const v = n.visits.find((x) => x.id === visitId);
          v.holding = null;
          log(`${v.plate} called forward from the holding area; ${agencyName(v.enteredBy)} alerted`, v.manifests[0]);
        }),
      // `lineSheds` (line id → place) and `stops` (places in unloading order) when lines go to different places;
      // `shed` stays the first stop for the screens that read one place.
      // Direct posting (product owner, 2026-12-17): the officer's choice stands, unless a chosen place was already at
      // the port's approval limit. Those places (`approvalFor`, with how full each was in `fillAt`) may deny it.
      proposePosting: (visitId, shed, { lineSheds, stops, approvalFor = [], fillAt, limitPct } = {}) =>
        change((n, { log }) => {
          const v = n.visits.find((x) => x.id === visitId);
          const at = new Date().toISOString();
          const where = stops?.length > 1 ? stops.join(' → ') : shed;
          const base = { shed, proposedBy: actor.name, at, ...(lineSheds && { lineSheds, stops }), ...(fillAt && { fillAt }), ...(limitPct && { limitPct }) };
          v.holding = null;
          if (approvalFor.length) {
            v.posting = { ...base, accepted: null, approvalFor };
            log(`Posting proposed for ${v.plate}: ${where}. ${approvalFor.join(' and ')} ${approvalFor.length === 1 ? 'was' : 'were'} ${limitPct}% full or more, so ${approvalFor.length === 1 ? 'it' : 'they'} may deny it`, v.manifests[0]);
          } else {
            v.posting = { ...base, accepted: true, direct: true, by: actor.name };
            v.stage = 'Posted';
            log(`Posting assigned for ${v.plate}: ${where}. No shed approval needed; drop point sent to the agency`, v.manifests[0]);
          }
        }),

      // PO-4: an accepted posting changes before unloading; the new shed decides it again, both stay on record.
      changePosting: (visitId, shed, reason) =>
        change((n, { log }) => {
          const v = n.visits.find((x) => x.id === visitId);
          const before = v.posting;
          v.postingHistory = [...(v.postingHistory ?? []), { ...before, replacedAt: new Date().toISOString(), replacedBy: actor.name, reason }];
          v.posting = { shed, accepted: null, proposedBy: actor.name, at: new Date().toISOString(), changedFrom: before.shed, reason };
          log(`Posting of ${v.plate} changed from ${before.shed} to ${shed} before unloading: ${reason}. ${shed} and the C&F agency are told`, v.manifests[0]);
        }),
      // YD-2: yard staff correct a line's route with a reason; the original stays visible on the truck.
      correctRoute: (visitId, lineId, from, to, reason) =>
        change((n, { log }) => {
          const v = n.visits.find((x) => x.id === visitId);
          v.routeCorrections = [...(v.routeCorrections ?? []), { line: lineId, from, to, reason, by: actor.name, at: new Date().toISOString() }];
          log(`Route of ${lineId} on ${v.plate} corrected from ${from} to ${to}: ${reason}`, v.manifests[0]);
        }),

      // TS-4: once the transfers are locked, lines still aboard go through the space check and posting, and the truck
      // visits each drop point; with nothing left aboard it goes to exit.
      afterTransfer: (visitId, transferredLineIds, remainingCount) =>
        change((n, { log }) => {
          const v = n.visits.find((x) => x.id === visitId);
          v.transferredLines = [...new Set([...(v.transferredLines ?? []), ...transferredLineIds])];
          if (remainingCount > 0) {
            v.stage = 'Weighed';
            v.posting = null;
            log(`Transfer locked for ${v.plate}; ${remainingCount} line${remainingCount === 1 ? '' : 's'} still aboard go to posting`, v.manifests[0]);
          } else {
            v.stage = 'Unloaded';
            log(`Transfer locked for ${v.plate}; nothing left aboard, so the truck goes to exit`, v.manifests[0]);
          }
        }),

      // A posting the shed rejected goes back to Assign posting; the rejected one stays on the truck's record.
      postAgain: (visitId) =>
        change((n, { log }) => {
          const v = n.visits.find((x) => x.id === visitId);
          v.postingHistory = [...(v.postingHistory ?? []), { ...v.posting, replacedAt: new Date().toISOString(), replacedBy: actor.name, reason: 'Denied by the shed' }];
          v.posting = null;
          log(`${v.plate} sent back to posting after ${v.postingHistory.at(-1).shed} denied it`, v.manifests[0]);
        }),

      // Warehousing (M-06)
      decidePosting: (visitId, accept, reason) =>
        change((n, { log }) => {
          const v = n.visits.find((x) => x.id === visitId);
          v.posting.accepted = accept;
          v.posting.by = actor.name;
          v.posting.reason = reason;
          if (accept) v.stage = 'Posted';
          log(accept ? `${v.posting.shed} accepted the posting of ${v.plate}; drop point sent to the agency` : `${v.posting.shed} denied the posting of ${v.plate}: ${reason}`, v.manifests[0]);
        }),
      tagAssociation: (visitId, association) =>
        change((n, { log }) => {
          const v = n.visits.find((x) => x.id === visitId);
          v.receipt = { ...(v.receipt ?? {}), association };
          log(`${association} tagged to the unloading of ${v.plate}; association notified`, v.manifests[0]);
        }),
      // The bay the truck unloads in (Warehousing, product owner 2026-12-01).
      // `lineSlots`: line id → { place, slot } when each line has its own slot in its place.
      setUnloadSlot: (visitId, slot, lineSlots) =>
        change((n, { log }) => {
          const v = n.visits.find((x) => x.id === visitId);
          v.receipt = { ...(v.receipt ?? {}), slot, ...(lineSlots && { lineSlots }) };
          log(`${v.plate} given unloading slot ${slot}`, v.manifests[0]);
        }),
      setJobTimes: (visitId, start, end) =>
        change((n, { log }) => {
          const v = n.visits.find((x) => x.id === visitId);
          v.receipt = { ...(v.receipt ?? {}), times: { start, end, by: actor.name } };
          log(`Warehouse manager entered unloading times for ${v.plate}`, v.manifests[0]);
        }),
      lockReceipt: (visitId, counts) =>
        change((n, { log }) => {
          const v = n.visits.find((x) => x.id === visitId);
          const lines = v.manifests.flatMap((mid) => n.manifests.find((m) => m.id === mid).lines);
          const single = lines.length === 1;
          const out = {};
          lines.forEach((l) => {
            // Single line: the higher of declared and weighbridge net. Several lines: each keeps its own declared weight.
            const receiptKg = single ? Math.max(l.declaredKg, v.weigh?.kg ?? 0) : l.declaredKg;
            out[l.id] = { packages: counts[l.id]?.packages ?? l.packages, counted: counts[l.id]?.counted ?? true, receiptKg };
          });
          const diffKg = single ? 0 : (v.weigh?.kg ?? 0) - lines.reduce((sum, l) => sum + l.declaredKg, 0);
          v.receipt = { ...(v.receipt ?? {}), lines: out, locked: true, by: actor.name, at: new Date().toISOString(), truckDiffKg: diffKg };
          v.stage = 'Unloaded';
          log(`Receipt of ${v.plate} recorded and locked${diffKg ? `; truck-level difference of ${diffKg.toLocaleString('en-US')} kg flagged, not spread over the lines` : ''}`, v.manifests[0]);
        }),
      // Cargo moves (product owner, 2026-12-19). Inside one place a move is final; into another place it follows the
      // posting rule: final under the port's fill limit, otherwise that place approves or denies it.
      moveCargo: (lot, to, reason, { needsApproval, fillAt, limitPct } = {}) =>
        change((n, { log, id }) => {
          const status = needsApproval ? 'waiting' : 'done';
          n.cargoMoves = [...(n.cargoMoves ?? []), { id: id('MV'), lot: lot.id, goods: lot.goods, kg: lot.kg, manifest: lot.manifest, from: lot.at, to, reason, by: actor.name, at: new Date().toISOString(), status, ...(needsApproval && { fillAt, limitPct }) }];
          const where = `${lot.at.place} · ${lot.at.slot} to ${to.place} · ${to.slot}`;
          log(needsApproval ? `Move of ${lot.id} proposed from ${where}: ${reason}. ${to.place} may deny it` : `${lot.id} moved from ${where}: ${reason}`, lot.manifest);
        }),
      // `outcome`: 'done' (approved), 'denied' (with a reason) or 'cancelled' by the one who asked.
      settleCargoMove: (moveId, outcome, denyReason) =>
        change((n, { log }) => {
          const m = n.cargoMoves.find((x) => x.id === moveId);
          if (m?.status !== 'waiting') return;
          Object.assign(m, { status: outcome, decidedBy: actor.name, decidedAt: new Date().toISOString(), ...(denyReason && { denyReason }) });
          const text = { done: `${m.to.place} approved the move; ${m.lot} is now at ${m.to.slot}`, denied: `${m.to.place} denied the move of ${m.lot}: ${denyReason}`, cancelled: `Move of ${m.lot} to ${m.to.place} cancelled` };
          log(text[outcome], m.manifest);
        }),
      // Aging and auction tags on a lot; `text` is the audit entry.
      tagCargo: (lot, tags, text) =>
        change((n, { log }) => {
          n.cargoTags = { ...n.cargoTags, [lot.id]: { ...n.cargoTags?.[lot.id], ...tags } };
          log(text, lot.manifest);
        }),
      // Warehouse approval of an inland truck on a delivery request: labour association and equipment (2026-12-01).
      approveLoadingTruck: (drId, slotIdx, association) =>
        change((n, { log }) => {
          const d = n.deliveryRequests.find((x) => x.id === drId);
          const sl = d.slots[slotIdx];
          sl.wh = { ...(sl.wh ?? {}), approved: true, association, by: actor.name, at: new Date().toISOString() };
          log(`Warehouse approved ${sl.plate} to load on ${drId}; ${association} tagged`, d.boe);
        }),
      // The bay and the typed times for an inland truck's loading.
      setLoadingJob: (drId, slotIdx, place, slot, start, end) =>
        change((n, { log }) => {
          const d = n.deliveryRequests.find((x) => x.id === drId);
          const sl = d.slots[slotIdx];
          sl.wh = { ...(sl.wh ?? {}), place, slot, times: { start, end, by: actor.name } };
          log(`${sl.plate} loaded at ${place} · ${slot}`, d.boe);
        }),
      lockLoad: (drId, slotIdx, kg) =>
        change((n, { log }) => {
          const d = n.deliveryRequests.find((x) => x.id === drId);
          const sl = d.slots[slotIdx];
          const b = n.boes.find((x) => x.id === d.boe);
          const l = n.manifests.find((m) => m.id === b.manifest).lines.find((x) => x.id === b.lines[0]);
          const passId = `BEN-PASS-${String(4400 + n.seq).padStart(6, '0')}`;
          n.seq += 1;
          sl.load = { kg, lockedAt: new Date().toISOString(), lockedBy: actor.name, aro: null };
          sl.pass = passId;
          n.passes.unshift({ id: passId, dr: drId, plate: sl.plate, goods: l.goods, kg, validDay: new Date().toISOString(), approvals: { shed: { name: actor.name, role: actor.role, at: new Date().toISOString(), device: 'Shed handheld' }, aro: null, signer: null }, used: null, invalidatedBy: null });
          log(`Load of ${kg.toLocaleString('en-US')} kg locked on ${sl.plate}; Exit Pass ${passId} prepared, approved by the shed in-charge`, b.manifest);
        }),
      aroCoApprove: (drId, slotIdx) =>
        change((n, { log }) => {
          const d = n.deliveryRequests.find((x) => x.id === drId);
          const sl = d.slots[slotIdx];
          sl.load.aro = { name: actor.name, at: new Date().toISOString() };
          const p = n.passes.find((x) => x.id === sl.pass);
          p.approvals.aro = { name: actor.name, role: actor.role, at: new Date().toISOString(), device: 'Phone, second sign-in factor' };
          log(`Customs ARO co-approved the load on ${sl.plate} and signed Exit Pass ${p.id}`, drId);
        }),

      // Holds (M-20 and every agency)
      placeHold: ({ target, body, reason, ref, source = 'IBMS', person }) =>
        change((n, { log, id }) => {
          const hold = { id: id('H'), target, body, person: person ?? actor.name, reason, ref, source, at: new Date().toISOString(), lifted: null };
          n.holds.unshift(hold);
          invalidatePassesFor(n, hold);
          log(`${body} hold placed on ${target.kind === 'line' ? 'line' : target.kind === 'boe' ? 'Bill of Entry' : target.kind} ${target.label ?? target.id}: ${reason}`, target.manifest ?? target.id, source === 'BNSW' ? 'BNSW' : 'IBMS');
        }),
      liftHold: (holdId, ref) =>
        change((n, { log }) => {
          const h = n.holds.find((x) => x.id === holdId);
          h.lifted = { by: actor.name, at: new Date().toISOString(), ref };
          log(`${h.body} hold lifted on ${h.target.label ?? h.target.id}. Passes it invalidated stay invalid.`, h.target.manifest ?? h.target.id);
        }),

      flagReweigh: (visitId, reason) =>
        change((n, { log }) => {
          const v = n.visits.find((x) => x.id === visitId);
          v.reweigh = { reason, by: actor.name, role: actor.role, at: new Date().toISOString() };
          v.emptyWeighed = false;
          log(`Re-weigh flagged on ${v.plate} by ${actor.role}: ${reason}. An empty weighing is now mandatory.`, v.manifests[0]);
        }),
      recordInspection: (visitId, outcome) =>
        change((n, { log }) => {
          const v = n.visits.find((x) => x.id === visitId);
          v.weigh.inspection = { outcome, by: actor.name, at: new Date().toISOString() };
          log(`Inspection outcome on the weight flag of ${v.plate}: ${outcome}`, v.manifests[0]);
        }),

      // Billing (M-09): BNSW-down mode, the revenue desk keys the release from Customs' reference.
      keyReleaseFromReference: (boeId, ref) =>
        change((n, { log }) => {
          const b = n.boes.find((x) => x.id === boeId);
          b.release = { at: new Date().toISOString(), source: "Keyed from Customs' reference", ref, kg: b.lines.reduce((sum, lid) => sum + (n.visits.find((v) => v.receipt?.lines?.[lid])?.receipt.lines[lid].receiptKg ?? 0), 0), exitNotes: {} };
          log(`Release keyed from Customs' reference ${ref} for ${formatBoe(b)}; to be reconciled when BNSW returns`, b.manifest, "Keyed from Customs' reference");
        }),

      // Licences (M-18): a new document is unverified until a named verifier checks it.
      recordLicence: (ain, { number, validTo }) =>
        change((n, { log }) => {
          n.licences = n.licences ?? {};
          const prev = n.licences[ain] ?? agencyOf(ain).licence;
          n.licences[ain] = { ...prev, number, validTo, status: 'Unverified', verifiedBy: null };
          log(`New licence evidence recorded for ${agencyName(ain)}: ${number}, valid to ${validTo}. Unverified until checked.`, ain);
        }),
      verifyLicence: (ain) =>
        change((n, { log }) => {
          n.licences = n.licences ?? {};
          const prev = n.licences[ain] ?? agencyOf(ain).licence;
          n.licences[ain] = { ...prev, status: 'Verified', verifiedBy: `${actor.name}, ${actor.role}` };
          log(`Licence ${prev.number} of ${agencyName(ain)} verified`, ain);
        }),

      // Corrections (M-13)
      requestCorrection: ({ record, field, from, to, reason }) =>
        change((n, { log, id }) => {
          n.corrections.unshift({ id: id('COR'), record, field, from, to, reason, by: actor.name, role: actor.role, at: new Date().toISOString(), decision: null });
          log(`Correction requested on ${record}: ${field} from ${from} to ${to}. Reason: ${reason}`, record);
        }),
      decideCorrection: (corId, approve, remarks) =>
        change((n, { log }) => {
          const c = n.corrections.find((x) => x.id === corId);
          c.decision = { approve, remarks, by: actor.name, at: new Date().toISOString() };
          log(`Correction on ${c.record} ${approve ? 'approved' : 'rejected'}${remarks ? `: ${remarks}` : ''}`, c.record);
        }),

      // BNSW simulator (M-14). Demo only; every message says it is simulated.
      bnsw: {
        setDown: (down) =>
          change((n, { log }) => {
            n.bnswDown = down;
            log(down ? 'BNSW down (simulated). The port works in BNSW-down mode.' : 'BNSW back (simulated). Keyed values are compared with BNSW.', 'BNSW', 'BNSW', { name: 'BNSW simulator', role: 'Demo tool' });
            if (!down) {
              n.boes.forEach((b) => {
                if (b.source === 'Keyed by the agency') b.source = 'Keyed, confirmed by BNSW';
              });
            }
          }),
        setExitCheckDown: (down) =>
          change((n, { log }) => {
            n.exitCheckDown = down;
            log(down ? 'Exit check down (simulated). Every truck at the exit lanes is held.' : 'Exit check running again (simulated).', 'Exit check', 'IBMS', { name: 'BNSW simulator', role: 'Demo tool' });
          }),
        // IS-3: two amendments of one manifest arrive out of order; the later version wins and both arrivals stay on
        // the record.
        sendAmendments: (mid) =>
          change((n, { log }) => {
            const m = n.manifests.find((x) => x.id === mid);
            const base = m.version ?? 1;
            const l = m.lines[0];
            const arrivals = [
              { no: base + 2, arrivedAt: new Date().toISOString(), change: `line 1 declared weight ${l.declaredKg.toLocaleString('en-US')} → ${(l.declaredKg + 200).toLocaleString('en-US')} kg` },
              { no: base + 1, arrivedAt: new Date(Date.now() + 1000).toISOString(), change: `line 1 declared weight ${l.declaredKg.toLocaleString('en-US')} → ${(l.declaredKg + 100).toLocaleString('en-US')} kg` },
            ];
            l.declaredKg += 200;
            m.version = base + 2;
            m.versions = [...(m.versions ?? [{ no: base, arrivedAt: m.receivedAt, change: 'original', applied: true }]), { ...arrivals[0], applied: true }, { ...arrivals[1], applied: false, note: `older than version ${base + 2}, already applied` }];
            log(`Manifest ${mid} version ${base + 2} received from BNSW and applied (simulated)`, mid, 'BNSW', { name: 'BNSW', role: 'Customs system' });
            log(`Manifest ${mid} version ${base + 1} arrived after version ${base + 2}; kept on record, not applied`, mid, 'BNSW', { name: 'BNSW', role: 'Customs system' });
          }),
        sendManifest: (mid) =>
          change((n, { log }) => {
            const idx = n.pendingManifests.findIndex((m) => m.id === mid);
            const m = { ...n.pendingManifests[idx], receivedAt: new Date().toISOString() };
            n.pendingManifests.splice(idx, 1);
            n.manifests.unshift(m);
            // The waiting visit is not tied automatically: the tagged C&F agency enters its plate (M-01, B7).
            const v = n.visits.find((x) => x.late && x.carPassManifest === mid);
            log(`Manifest ${mid} received from BNSW (simulated)${v ? `; truck ${v.plate} admitted on its Car Pass is waiting for the C&F agency to tie it` : ''}`, mid, 'BNSW', { name: 'BNSW', role: 'Customs system' });
          }),
        sendRelease: (boeId) =>
          change((n, { log }) => {
            const b = n.boes.find((x) => x.id === boeId);
            n.seq += 1;
            const kg = b.lines.reduce((sum, lid) => sum + (n.visits.find((v) => v.receipt?.lines?.[lid])?.receipt.lines[lid].receiptKg ?? 0), 0);
            b.release = { at: new Date().toISOString(), source: 'BNSW', ref: `RO 601/2026/${19000 + n.seq}`, kg, exitNotes: b.release?.exitNotes ?? {} };
            log(`Customs release received for ${formatBoe(b)}: ${kg.toLocaleString('en-US')} kg (simulated)`, b.manifest, 'BNSW', { name: 'BNSW', role: 'Customs system' });
          }),
        sendExitNote: (boeId, plate) =>
          change((n, { log }) => {
            const b = n.boes.find((x) => x.id === boeId);
            b.release.exitNotes[plate] = new Date().toISOString();
            log(`Customs exit note received for ${plate} on ${formatBoe(b)} (simulated)`, b.manifest, 'BNSW', { name: 'BNSW', role: 'Customs system' });
          }),
        sendHold: (target, reason) =>
          change((n, { log, id }) => {
            const hold = { id: id('H'), target, body: 'Customs', person: 'Customs (ASYCUDA)', reason, ref: `ASY/HOLD/${n.seq}`, source: 'BNSW', at: new Date().toISOString(), lifted: null };
            n.holds.unshift(hold);
            invalidatePassesFor(n, hold);
            log(`Customs hold received from BNSW on ${target.label ?? target.id}: ${reason} (simulated)`, target.manifest ?? target.id, 'BNSW', { name: 'BNSW', role: 'Customs system' });
          }),
      },
    };

    return {
      state: s,
      actor,
      port: effectivePort(s),
      // The module a screen belongs to when that module is switched off at this port, else null.
      moduleOff: (path) => {
        const key = Object.keys(MODULE_OF_PATH).find((p) => path === p || path.startsWith(`${p}/`));
        return key && !effectivePort(s).modules[MODULE_OF_PATH[key]] ? MODULE_OF_PATH[key] : null;
      },
      tariff: effectiveTariff(s),
      parties: PARTIES,
      manifest,
      lineById,
      visit,
      boe,
      boeOfLine,
      dr,
      pass,
      bill,
      activeHolds,
      licenceOf,
      licenceProblem,
      linesOfVisit,
      declaredKgOfVisit,
      holdsOnManifest,
      holdsOnVisit,
      holdsOnBoe,
      holdsOnPlate,
      boeKg,
      inFlightKg,
      releasedBalance,
      visitOfManifest,
      passStatus,
      admissionChecks,
      borderExitChecks,
      inlandExitChecks,
      openReasons,
      lookup,
      receiptKgOfLine,
      ...actions,
    };
  }, [state, change, actor, resetRecord]);

  return <PortContext.Provider value={value}>{children}</PortContext.Provider>;
}

export const usePort = () => useContext(PortContext);

// useState for data a screen owns, kept in the port record so it survives a reload.
// `initial` is what the screen shows until someone changes it, and again after Reset demo.
export function useStoredState(name, initial) {
  const { state, setStored } = usePort();
  const value = state[name] === undefined ? initial : state[name];
  const set = useCallback((update) => setStored(name, initial, update), [setStored, name, initial]);
  return [value, set];
}
