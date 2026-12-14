import { useState } from 'react';
import { Alert, Box, Button, Card, MenuItem, Stack, Tab, Tabs, TextField, Typography } from '@mui/material';
import { useNavigate } from 'react-router-dom';
import { PageHeader } from '../components/common';
import { useRole } from '../RoleContext';
import { agencyOf, importerName, usePort, useStoredState, billTotals } from '../demo/PortStore';
import { formatBDT, formatBoe, formatDate } from '../demo/format';
import Label from '../components/Label';
import { Confirmation, Id, ResponsiveTable } from '../demo/ui';
import { useT } from '../i18n/LanguageContext';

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
      <Typography variant="subtitle2">Operations blocked</Typography>
      <Typography variant="body2">{problem} Truck entry, Bills of Entry, Delivery Requests and pass approvals are refused until BLPA verifies a valid licence.</Typography>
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
  const mine = p.state.manifests.filter((m) => Object.values(m.tags).includes(ain));
  const rows = mine.map((m) => {
    const lines = m.lines.filter((l) => m.tags[l.importer] === ain);
    const v = p.visitOfManifest(m.id);
    const owed = p.state.bills.filter((b) => b.party === ain && b.status === 'Payment due' && p.boe(p.dr(b.for.id)?.boe)?.manifest === m.id).reduce((s, b) => s + billTotals(b).total, 0);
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
    assigned: Object.entries(r.m.taggedAt ?? {}).filter(([bin]) => r.m.tags[bin] === ain).map(([, at]) => at).sort().pop() ?? r.m.receivedAt,
    owed: r.owed, open: Boolean(r.waiting),
    boes: [...new Set(r.lines.map((l) => p.boeOfLine(l.id)).filter(Boolean).map((b) => formatBoe(b)))],
    pending: !approvals[r.m.id] && (PENDING_SEED.includes(r.m.id) || Object.keys(r.m.taggedAt ?? {}).some((bin) => r.m.tags[bin] === ain)),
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

export default function CfPortal() {
  const navigate = useNavigate();
  const t = useT();
  const { ain, agency, needApproval, listed, approve: approveRow } = useCfManifests();
  const [tab, setTab] = useState('approval');
  const [msg, setMsg] = useState('');
  const [kind, setKind] = useState('all');
  const [route, setRoute] = useState('all');
  const shown = listed
    .filter((r) => kind === 'all' || r.kind.toLowerCase() === kind)
    .filter((r) => route === 'all' || r.routes.includes(route));
  const open = (r) => r.kind === 'Import' && navigate(`/cf-portal/${encodeURIComponent(r.id)}`);
  const routeTags = (r) => (r.routes.length ? <Stack direction="row" spacing={0.75} useFlexGap flexWrap="wrap">{r.routes.map((x) => <Label key={x} color={x === 'Transshipment' ? 'success' : 'default'}>{t(x)}</Label>)}</Stack> : '–');
  const approve = (r) => {
    approveRow(r);
    setMsg(`${r.id} approved. It is now in the manifest list`);
  };
  return (
    <>
      <PageHeader title={t('C&F portal')} subtitle={`${agency.name} · AIN ${agency.ain}`} />
      <LicenceBanner ain={ain} />
      <Tabs value={tab} onChange={(_, v) => setTab(v)} variant="scrollable" allowScrollButtonsMobile sx={{ mb: 3 }}>
        <Tab value="approval" label={t('Need approval')} />
        <Tab value="list" label={t('Manifest list')} />
      </Tabs>
      {tab === 'approval' && (
        <Card sx={{ p: { xs: 1.5, sm: 3 } }}>
          <Typography variant="h6" component="h2" sx={{ mb: 2 }}>{t('Need approval')}</Typography>
          <ResponsiveTable
            rowKey={(r) => r.key}
            onRowClick={open}
            rows={needApproval}
            empty={t('Nothing waiting for your approval.')}
            columns={[
              { label: 'Assigned date', minWidth: 140, render: (r) => <Box component="span" sx={{ whiteSpace: 'nowrap' }}>{formatDate(r.assigned)}</Box> },
              { label: 'Manifest', render: (r) => <Id>{r.id}</Id> },
              { label: 'Client', render: (r) => r.party },
              { label: 'Bill of Entry', render: (r) => (r.boes.length ? r.boes.map((b) => <Id key={b} sx={{ display: 'block' }}>{b}</Id>) : '–') },
              { label: 'Delivery route', render: routeTags },
              { label: '', align: 'right', render: (r) => <Button size="small" variant="contained" onClick={(e) => { e.stopPropagation(); approve(r); }}>{t('Approve')}</Button> },
            ]}
          />
        </Card>
      )}
      {tab === 'list' && (
      <Card sx={{ p: { xs: 1.5, sm: 3 } }}>
        <Stack direction="row" spacing={2} alignItems="center" justifyContent="space-between" sx={{ mb: 2 }}>
          <Typography variant="h6" component="h2">{t('Manifest list')}</Typography>
          <Stack direction="row" spacing={1.5}>
            <TextField select size="small" label={t('Type')} value={kind} onChange={(e) => setKind(e.target.value)} sx={{ minWidth: 160 }}>
              <MenuItem value="all">{t('All')}</MenuItem>
              <MenuItem value="import">{t('Import')}</MenuItem>
              <MenuItem value="export">{t('Export')}</MenuItem>
            </TextField>
            <TextField select size="small" label={t('Delivery route')} value={route} onChange={(e) => setRoute(e.target.value)} sx={{ minWidth: 180 }}>
              <MenuItem value="all">{t('All')}</MenuItem>
              <MenuItem value="Transshipment">{t('Transshipment')}</MenuItem>
              <MenuItem value="Warehousing">{t('Warehousing')}</MenuItem>
            </TextField>
          </Stack>
        </Stack>
        <ResponsiveTable
          rowKey={(r) => r.key}
          onRowClick={open}
          rows={shown}
          empty={kind !== 'all' || route !== 'all' ? t('Nothing matches this filter.') : 'No consignment is tagged to this agency yet. An importer tags its agency in its own portal.'}
          columns={[
            { label: 'Assigned date', minWidth: 140, render: (r) => <Box component="span" sx={{ whiteSpace: 'nowrap' }}>{formatDate(r.assigned)}</Box> },
            { label: 'Manifest', render: (r) => <Id>{r.id}</Id> },
            { label: 'Client', render: (r) => r.party },
            { label: 'Status', render: (r) => <Label color={r.kind === 'Import' ? 'info' : 'warning'}>{t(r.kind)}</Label> },
            { label: 'Delivery route', render: routeTags },
            { label: 'Owed', align: 'right', render: (r) => (r.owed ? formatBDT(r.owed) : '–') },
          ]}
        />
      </Card>
      )}
      <Confirmation text={msg} onClose={() => setMsg('')} />
    </>
  );
}
