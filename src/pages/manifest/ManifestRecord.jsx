import { useState } from 'react';
import { Alert, Box, Button, Card, GlobalStyles, Grid2 as Grid, Stack, Tab, Tabs, Typography } from '@mui/material';
import { KpiCard, PageHeader } from '../../components/common';
import Label from '../../components/Label';
import { FileDownloadOutlinedIcon, LocalShippingRoundedIcon, ReceiptLongRoundedIcon, RequestQuoteRoundedIcon, ScaleRoundedIcon, WarehouseRoundedIcon } from '../../components/icons';
import { usePort } from '../../demo/PortStore';
import { formatBDT, formatDate, formatDateTime, formatKg, formatWaited } from '../../demo/format';
import { HoldRow } from '../../demo/ui';
import { tr, useT } from '../../i18n/LanguageContext';
import { buildManifestView } from './model';
import { downloadManifestCsv } from './exportCsv';
import CargoFlow from './CargoFlow';
import TrucksTab, { TruckDrawer } from './TrucksTab';
import BoesTab from './BoesTab';
import ChargesTab from './ChargesTab';
import PartiesTab from './PartiesTab';
import TimelineTab from './TimelineTab';

// Manifest tracking, one manifest end to end (product owner, 2026-12-15, after the 2026-12-08 reference): header,
// summary, six figures, then six tabs. Read-only: it performs nothing (Annex 7.2).

const TABS = [
  { id: 'cargo', label: 'Cargo flow' },
  { id: 'trucks', label: 'Trucks' },
  { id: 'boes', label: 'Bills of Entry' },
  { id: 'charges', label: 'Charges and payments' },
  { id: 'parties', label: 'Parties and changes' },
  { id: 'timeline', label: 'Timeline' },
];

// Printing (Download PDF) shows every tab one after another and hides the app's navigation and header.
const PRINT_STYLES = (
  <GlobalStyles
    styles={{
      '@media print': {
        'nav, header, .MuiDrawer-root, .no-print': { display: 'none !important' },
        '.manifest-panel': { display: 'block !important', breakBefore: 'page' },
        'main': { padding: '0 !important', margin: '0 !important' },
      },
    }}
  />
);

function SummaryFact({ label, value, sub }) {
  return (
    <Box sx={{ p: { xs: 2, sm: 2.5 }, minWidth: 0 }}>
      <Typography variant="body2" color="text.secondary">{tr(label)}</Typography>
      <Typography variant="subtitle1" sx={{ mt: 0.25, overflowWrap: 'anywhere' }}>{value}</Typography>
      {sub && <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.25 }}>{sub}</Typography>}
    </Box>
  );
}

function Summary({ view }) {
  const { summary } = view;
  const inPort = summary.timeInPort.to ? formatWaited(summary.timeInPort.from, summary.timeInPort.to) : formatWaited(summary.timeInPort.from);
  return (
    <Card
      sx={{
        display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' },
        // Hairlines between the four facts, as in the reference.
        '& > *': { borderColor: 'divider', borderStyle: 'solid', borderWidth: 0 },
        '& > :nth-of-type(n+2)': { borderTopWidth: { xs: 1, sm: 0 } },
        '& > :nth-of-type(n+3)': { borderTopWidth: 1 },
        '& > :nth-of-type(even)': { borderLeftWidth: { xs: 0, sm: 1 } },
      }}
    >
      <SummaryFact label="Importer" value={summary.importer.name} sub={summary.importer.sub} />
      <SummaryFact label="C&F agency" value={summary.agency.name} sub={summary.agency.sub} />
      <SummaryFact label="Received" value={formatDateTime(summary.received)} sub={tr(view.manifest.source === 'BNSW' ? 'From BNSW' : view.manifest.source)} />
      <SummaryFact label="Time in port" value={inPort} sub={tr(summary.timeInPort.to ? 'Manifest to the last truck out' : 'So far, still open')} />
    </Card>
  );
}

function Tiles({ view }) {
  const t = view.tiles;
  const pct = t.declaredKg ? Math.round((t.outKg / t.declaredKg) * 100) : 0;
  const tiles = [
    { title: 'Declared', value: formatKg(t.declaredKg), caption: `${t.lineCount} ${tr(t.lineCount === 1 ? 'cargo line' : 'cargo lines')}`, icon: <ScaleRoundedIcon />, color: 'info' },
    { title: 'Gone out', value: formatKg(t.outKg), caption: `${pct}% ${tr('of the cargo')}`, icon: <LocalShippingRoundedIcon />, color: 'success' },
    { title: 'Still in port', value: formatKg(t.stillKg), caption: tr(t.stillKg ? 'In sheds or on trucks' : 'Nothing left'), icon: <WarehouseRoundedIcon />, color: t.stillKg ? 'warning' : 'success' },
    { title: 'Trucks', value: `${t.foreignCount + t.localCount}`, caption: `${t.foreignCount} ${tr('foreign')} · ${t.localCount} ${tr('Bangladeshi')} · ${t.trucksInPort ? `${t.trucksInPort} ${tr('in the port now')}` : tr('none in the port now')}`, icon: <LocalShippingRoundedIcon />, color: 'primary' },
    { title: 'Bills of Entry', value: `${t.boeCount}`, caption: `${t.releasedCount} ${tr('released')}`, icon: <ReceiptLongRoundedIcon />, color: 'secondary' },
    { title: 'BLPA bills', value: formatBDT(t.billed), caption: t.billed ? (t.balance > 0 ? `${formatBDT(t.balance)} ${tr('due')}` : tr('All paid')) : tr('No bill yet'), icon: <RequestQuoteRoundedIcon />, color: t.balance > 0 ? 'warning' : 'success' },
  ];
  return (
    <Grid container spacing={2}>
      {tiles.map((x) => <Grid key={x.title} size={{ xs: 12, sm: 6, lg: 4 }}><KpiCard {...x} /></Grid>)}
    </Grid>
  );
}

export default function ManifestRecord({ id }) {
  const p = usePort();
  const t = useT();
  const [tab, setTab] = useState('cargo');
  const [truck, setTruck] = useState(null);
  const view = buildManifestView(p, id);
  if (!view) return <><PageHeader title={t('Manifest tracking')} /><Alert severity="info">{tr('Nothing matches')} {id}. {tr('It may not have reached IBMS from BNSW yet.')}</Alert></>;
  const trucks = [...view.foreign, ...view.local];
  const openTruck = (plate) => setTruck(trucks.find((x) => x.plate === plate) ?? null);
  const panels = {
    cargo: <CargoFlow view={view} onTruck={openTruck} />,
    trucks: <TrucksTab view={view} onTruck={openTruck} />,
    boes: <BoesTab view={view} onTruck={openTruck} />,
    charges: <ChargesTab view={view} />,
    parties: <PartiesTab view={view} />,
    timeline: <TimelineTab view={view} />,
  };
  return (
    <>
      {PRINT_STYLES}
      <PageHeader
        title={view.manifest.id}
        links={[{ name: 'Manifest tracking', href: '/manifests' }, { name: view.manifest.id }]}
        action={(
          <Stack direction="row" spacing={1.5} className="no-print">
            <Button variant="outlined" color="inherit" onClick={() => downloadManifestCsv(view)}>CSV</Button>
            <Button variant="contained" startIcon={<FileDownloadOutlinedIcon />} onClick={() => window.print()}>{t('Download PDF')}</Button>
          </Stack>
        )}
      />
      <Stack spacing={3}>
        <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap sx={{ mt: -2 }}>
          <Label color={view.closed ? 'success' : 'warning'}>{view.closed ? `${tr('Closed')} ${formatDate(view.closedAt)}` : tr('Open')}</Label>
          <Label>{tr('Version')} {view.manifest.version ?? 1}</Label>
          <Label>{view.manifest.alias}</Label>
          <Label>{tr('Import manifest')} · {tr('Road')}</Label>
        </Stack>
        {view.holds.length > 0 && <Stack spacing={1}>{view.holds.map((h) => <HoldRow key={h.id} hold={h} />)}</Stack>}
        {!view.closed && (
          <Alert severity="info">
            <Typography variant="subtitle2">{tr('Why this manifest is still open')}</Typography>
            <Box component="ul" sx={{ m: 0, pl: 2.5 }}>{view.reasons.map((r) => <li key={r}><Typography variant="body2">{r}</Typography></li>)}</Box>
          </Alert>
        )}
        <Summary view={view} />
        <Tiles view={view} />
        <Box>
          <Tabs value={tab} onChange={(_, v) => setTab(v)} variant="scrollable" allowScrollButtonsMobile sx={{ mb: 3 }} className="no-print">
            {TABS.map((x) => <Tab key={x.id} value={x.id} label={t(x.label)} />)}
          </Tabs>
          {TABS.map((x) => (
            <Box key={x.id} className="manifest-panel" role="tabpanel" aria-label={t(x.label)} sx={{ display: tab === x.id ? 'block' : 'none' }}>
              {panels[x.id]}
            </Box>
          ))}
        </Box>
      </Stack>
      <TruckDrawer truck={truck} onClose={() => setTruck(null)} />
    </>
  );
}
