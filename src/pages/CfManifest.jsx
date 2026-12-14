import { useState } from 'react';
import { Alert, Box, Button, Card, Stack, Typography } from '@mui/material';
import { useParams } from 'react-router-dom';
import { PageHeader } from '../components/common';
import { billTotals, importerName, usePort } from '../demo/PortStore';
import { formatBDT, formatBoe, formatDate, formatDateTime, formatKg } from '../demo/format';
import { Confirmation, Fact, Facts, HoldRow, Id, ResponsiveTable, SourceMarker, StatusPill } from '../demo/ui';
import { LicenceBanner, useAgency } from './CfPortal';
import { tr } from '../i18n/LanguageContext';
import { Documents, TieWaitingTruck, downloadRecord } from './CfExtras';
import { BangladeshiTrucks, IndianTrucks, routeOf } from './CfTrucks';
import Label from '../components/Label';
import PayDialog from '../components/PayDialog';

// The manifest's bills for this agency: delivery-request bills on its Bills of Entry and the charges of its foreign
// trucks (product owner, 2026-12-09).
export function manifestBills(p, m, ain) {
  return p.state.bills
    .filter((b) => b.party === ain)
    .filter((b) => (b.for.kind === 'manifest' ? b.for.id === m.id : b.for.kind === 'dr' ? p.boe(p.dr(b.for.id)?.boe)?.manifest === m.id : p.state.visits.find((v) => v.id === b.for.id)?.manifests.includes(m.id)))
    .sort((a, b) => (a.raisedAt < b.raisedAt ? 1 : -1));
}
export const billForOf = (p, b) => (b.for.kind === 'manifest' ? (b.lines[0].note ?? tr('This manifest')) : b.for.kind === 'dr' ? `${tr('Delivery request')} ${b.for.id}` : `${tr('Truck')} ${p.state.visits.find((v) => v.id === b.for.id)?.plate ?? b.for.id}`);

function Billing({ m, ain, onDone }) {
  const p = usePort();
  const [paying, setPaying] = useState(null);
  const bills = manifestBills(p, m, ain);
  const owed = bills.filter((b) => b.status === 'Payment due').reduce((s, b) => s + billTotals(b).total, 0);
  const forOf = (b) => billForOf(p, b);
  return (
    <Card sx={{ p: { xs: 1.5, sm: 3 } }}>
      <Stack direction="row" spacing={2} alignItems="center" justifyContent="space-between" sx={{ mb: 2 }}>
        <Typography variant="h6" component="h2">{tr('Billing')}</Typography>
        {owed > 0 && <Typography variant="subtitle1">{tr('Owed')}: <b>{formatBDT(owed)}</b></Typography>}
      </Stack>
      <ResponsiveTable
        rowKey={(b) => b.id}
        rows={bills}
        empty={tr('No bill for this manifest yet.')}
        columns={[
          { label: 'Payment ID', minWidth: 150, render: (b) => <Id>{b.paymentId}</Id> },
          { label: 'Raised', minWidth: 130, render: (b) => <Box component="span" sx={{ whiteSpace: 'nowrap' }}>{formatDateTime(b.raisedAt)}</Box> },
          { label: 'For', minWidth: 190, render: (b) => forOf(b) },
          { label: 'Charges', minWidth: 260, render: (b) => b.lines.map((l) => tr(l.what)).join(', ') },
          { label: 'Amount', align: 'right', render: (b) => <Box component="span" sx={{ whiteSpace: 'nowrap' }}>{formatBDT(billTotals(b).total)}</Box> },
          { label: 'Status', render: (b) => <StatusPill word={b.status} /> },
          { label: '', align: 'right', render: (b) => (b.status === 'Payment due' ? <Button size="small" variant="contained" onClick={() => setPaying(b)}>{tr('Pay')}</Button> : null) },
        ]}
      />
      <PayDialog
        bill={paying}
        amount={paying ? billTotals(paying).total : 0}
        onClose={() => setPaying(null)}
        onPaid={(method) => {
          p.payBill(paying.id, method);
          onDone(`${paying.paymentId} paid by ${method === 'card' ? 'card' : 'mobile banking'}: ${formatBDT(billTotals(paying).total)}`);
          setPaying(null);
        }}
      />
    </Card>
  );
}

export default function CfManifest() {
  const { manifestId } = useParams();
  const p = usePort();
  const { ain } = useAgency();
  const [msg, setMsg] = useState('');
  const m = p.manifest(decodeURIComponent(manifestId));
  if (!m || !Object.values(m.tags).includes(ain)) {
    return (
      <>
        <PageHeader title={tr("Consignment")} links={[{ name: 'C&F portal', href: '/cf-portal' }, { name: 'Not found' }]} />
        <Alert severity="info">This consignment is not tagged to your agency, so it is not shown. An importer tags its agency in its own portal.</Alert>
      </>
    );
  }
  const lines = m.lines.filter((l) => m.tags[l.importer] === ain);
  const visits = p.state.visits.filter((v) => v.manifests.includes(m.id));
  const boes = p.state.boes.filter((b) => b.manifest === m.id && b.agency === ain);
  const events = p.state.events.filter((e) => e.record === m.id).slice(0, 12);
  const visitOfLine = visits.find((v) => v.posting) ?? visits[0];
  const routes = [...new Set(lines.map((l) => routeOf(l, visitOfLine)))].sort().reverse();
  const assigned = Object.entries(m.taggedAt ?? {}).filter(([bin]) => m.tags[bin] === ain).map(([, at]) => at).sort().pop() ?? m.receivedAt;
  return (
    <>
      <PageHeader
        title={m.id}
        links={[{ name: 'C&F portal', href: '/cf-portal' }, { name: m.id }]}
        subtitle={`${m.alias} · from ${m.exporter}`}
        action={<Button variant="outlined" color="inherit" onClick={() => downloadRecord(m, lines, visits, boes, events)}>{tr('Download the record')}</Button>}
      />
      <LicenceBanner ain={ain} />
      <Stack spacing={3}>
        {p.holdsOnManifest(m.id).map((h) => <HoldRow key={h.id} hold={h} />)}
        <TieWaitingTruck m={m} ain={ain} onDone={setMsg} />

        {/* Manifest and Bill of Entry (product owner, 2026-12-09) */}
        <Card sx={{ p: 3 }}>
          <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" useFlexGap sx={{ mb: 2 }}>
            <Typography variant="h6" component="h2" sx={{ mr: 1 }}>{tr('Manifest and Bill of Entry')}</Typography>
            <Label color="info">{tr('Import')}</Label>
            {routes.map((r) => <Label key={r} color={r === 'Transshipment' ? 'success' : 'default'}>{tr(r)}</Label>)}
          </Stack>
          <Facts cols={4}>
            <Fact label={tr('Received from BNSW')}>{formatDate(m.receivedAt)}</Fact>
            <Fact label={tr('Assigned date')}>{formatDate(assigned)}</Fact>
            <Fact label={tr('Importer')}>{[...new Set(lines.map((l) => importerName(l.importer)))].join(', ')}</Fact>
            <Fact label={tr('Declared weight')}>{formatKg(lines.reduce((n, l) => n + l.declaredKg, 0))}</Fact>
          </Facts>
          <Box sx={{ mt: 2.5 }}>
            <ResponsiveTable
              rowKey={(l) => l.id}
              rows={lines}
              columns={[
                { label: 'Line', render: (l) => l.no },
                { label: 'Goods', render: (l) => l.goods },
                { label: 'Declared weight', align: 'right', render: (l) => formatKg(l.declaredKg) },
                { label: 'Delivery route', render: (l) => { const r = routeOf(l, visitOfLine); return <Label color={r === 'Transshipment' ? 'success' : 'default'}>{tr(r)}</Label>; } },
                { label: 'Bill of Entry', render: (l) => { const b = p.boeOfLine(l.id); return b ? <Stack direction="row" spacing={1} alignItems="center"><Id>{formatBoe(b)}</Id><SourceMarker source={b.source} /></Stack> : '–'; } },
                { label: 'Status', render: (l) => { const b = p.boeOfLine(l.id); return <StatusPill word={!b ? 'Open' : b.release ? 'Released' : 'Awaiting Customs'} />; } },
              ]}
            />
          </Box>
        </Card>

        <IndianTrucks m={m} ain={ain} onDone={setMsg} />
        <BangladeshiTrucks m={m} ain={ain} onDone={setMsg} />
        <Documents m={m} lines={lines} />
        <Billing m={m} ain={ain} onDone={setMsg} />
      </Stack>
      <Confirmation text={msg} onClose={() => setMsg('')} />
    </>
  );
}
