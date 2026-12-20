import { Alert, Typography } from '@mui/material';
import { useRole } from '../../RoleContext';
import { agencyOf, assignedAtFor, billTotals, importerName, lineAgency, usePort, useStoredState } from '../../demo/PortStore';
import { formatBoe } from '../../demo/format';
import { tr } from '../../i18n/LanguageContext';

// What a C&F agency sees, shared by the desktop portal and the phone app, so both always show the same records.

// Which agency the portal shows: the signed-in agent's, or Padma C&F Agency for the demo presenter. The demo agency
// picker was removed (product owner, 2026-12-09).
export function useAgency() {
  const { role } = useRole();
  return { ain: role.agency ?? '301045' };
}

export function LicenceBanner({ ain }) {
  const p = usePort();
  const problem = p.licenceProblem(ain);
  if (!problem) return null;
  return (
    <Alert severity="error" variant="outlined" sx={{ mb: 3 }}>
      <Typography variant="subtitle2">{tr('Operations blocked')}</Typography>
      <Typography variant="body2">{problem} {tr('You cannot add trucks until BLPA verifies a valid licence.')}</Typography>
    </Alert>
  );
}

// ----- Exports and re-export (M-01) -----

const INITIAL_EXPORTS = [
  { id: 'E 601 E-20417 2026-11-25', exporter: 'Northern Textiles PLC', goods: 'Jute yarn', kg: 36800, mode: 'Road', status: 'Valid', trucks: ['WB 19 F 0719'], wagons: [] },
  { id: 'E 601 E-20431 2026-11-26', exporter: 'Delta Agro Foods Ltd.', goods: 'Rice bran', kg: 120000, mode: 'Rail', status: 'Valid', trucks: [], wagons: [] },
  { id: 'E 601 E-20388 2026-11-23', exporter: 'Coastal Chemicals Ltd.', goods: 'Garments', kg: 6100, mode: 'Road', status: 'Cancelled by Customs', trucks: ['WB 07 E 3310'], wagons: [] },
];
// Manifests newly tagged to the demo agency that it still has to approve (product owner, 2026-12-09). A manifest an
// importer tags in this session also waits here until approved.
// Five waiting in the demo (product owner, 2026-12-09), so the mobile Need approval cards can be tried.
const PENDING_SEED = ['2026/601/08874', '2026/601/08901', '2026/601/08903', '2026/601/08905', '2026/601/08923', '2026/601/08943'];
const NO_APPROVALS = {};

// The agency's manifests, shared by the web portal and the C&F mobile app (product owner, 2026-12-09).
export function useCfManifests() {
  const p = usePort();
  const { ain } = useAgency();
  const agency = agencyOf(ain);
  // The agency sees only consignments with a line an importer has tagged it to (Annex 7.1).
  const mine = p.state.manifests.filter((m) => m.lines.some((l) => lineAgency(m, l) === ain));
  const rows = mine.map((m) => {
    const lines = m.lines.filter((l) => lineAgency(m, l) === ain);
    const v = p.visitOfManifest(m.id);
    const owed = manifestBills(p, m, ain).filter((b) => b.status === 'Payment due').reduce((s, b) => s + billTotals(b).total, 0);
    const waiting = p.openReasons(m.id)[0];
    return { m, lines, v, owed, waiting, holds: p.holdsOnManifest(m.id) };
  });
  const [approvals, setApprovals] = useStoredState('cfApprovals', NO_APPROVALS);
  const [exportsList] = useStoredState('exportDeclarations', INITIAL_EXPORTS);
  // One list of the agency's imports and exports (product owner, 2026-12-09). An import is assigned when its importer
  // tags this agency (the BNSW receipt for seeded tags); a Bill of Export carries its date in its number.
  const imports = rows.map((r) => ({
    key: r.m.id, kind: 'Import', id: r.m.id,
    party: [...new Set(r.lines.map((l) => importerName(l.importer)))].join(', '),
    // A Bill of Entry belongs to one importer: the approval card names the client of the Bill of Entry it shows (product owner, 2026-12-10).
    client: importerName((r.lines.find((l) => p.boeOfLine(l.id)) ?? r.lines[0])?.importer),
    assigned: assignedAtFor(r.m, ain),
    owed: r.owed, open: Boolean(r.waiting),
    boes: [...new Set(r.lines.map((l) => p.boeOfLine(l.id)).filter(Boolean).map((b) => formatBoe(b)))],
    pending: !approvals[r.m.id] && (PENDING_SEED.includes(r.m.id) || r.lines.some((l) => r.m.lineTaggedAt?.[l.id] || r.m.taggedAt?.[l.importer])),
    // Each line goes to transshipment or to a shed: the posting decides, and until then the rule Posting applies
    // (perishable goods are transshipped). A consignment has one route, never both: any line to a shed makes it
    // Warehousing (product owner, 2026-12-10).
    routes: [[...new Set(r.lines.map((l) => {
      const place = r.v?.posting ? (r.v.posting.lineSheds?.[l.id] ?? r.v.posting.shed) : null;
      return (place ? place === 'Transshipment' : l.category === 'perishable') ? 'Transshipment' : 'Warehousing';
    }))].sort().reverse()[0]].filter(Boolean),
  }));
  const exportRows = exportsList.map((x) => ({
    key: x.id, kind: 'Export', id: x.id, party: x.exporter, client: x.exporter,
    assigned: `${x.id.slice(-10)}T06:00:00+06:00`, owed: 0, open: x.status === 'Valid', routes: [], boes: [], pending: false,
  }));
  const sorted = [...imports, ...exportRows].sort((a, b) => (a.assigned < b.assigned ? 1 : -1));
  // A rejected consignment leaves both lists: the agency has declined it (product owner, 2026-12-10).
  const live = sorted.filter((r) => !approvals[r.id]?.rejected);
  const needApproval = live.filter((r) => r.pending);
  const listed = live.filter((r) => !r.pending);
  const approve = (r) => setApprovals((a) => ({ ...a, [r.id]: new Date().toISOString() }));
  const reject = (r) => setApprovals((a) => ({ ...a, [r.id]: { rejected: new Date().toISOString() } }));
  return { ain, agency, needApproval, listed, approve, reject };
}

// The manifest's bills for this agency: delivery-request bills on its Bills of Entry and the charges of its foreign
// trucks (product owner, 2026-12-09).
export function manifestBills(p, m, ain) {
  return p.state.bills
    .filter((b) => b.party === ain)
    .filter((b) => (b.for.kind === 'manifest' ? b.for.id === m.id : b.for.kind === 'dr' ? p.boe(p.dr(b.for.id)?.boe)?.manifest === m.id : p.state.visits.find((v) => v.id === b.for.id)?.manifests.includes(m.id)))
    .sort((a, b) => (a.raisedAt < b.raisedAt ? 1 : -1));
}
export const billForOf = (p, b) => (b.for.kind === 'manifest' ? (b.lines[0].note ?? tr('This manifest')) : b.for.kind === 'dr' ? `${tr('Delivery request')} ${b.for.id}` : `${tr('Truck')} ${p.state.visits.find((v) => v.id === b.for.id)?.plate ?? b.for.id}`);
