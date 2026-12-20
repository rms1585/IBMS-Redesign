import { useState } from 'react';
import { Alert, Box, Button, Card, Stack, Typography } from '@mui/material';
import { useParams } from 'react-router-dom';
import { PageHeader } from '../../components/common';
import Label from '../../components/Label';
import { assignedAtFor, importerName, lineAgency, usePort, useStoredState } from '../../demo/PortStore';
import { formatBoe, formatDate, formatKg } from '../../demo/format';
import { Fact, Facts, HoldRow, Id, ResponsiveTable, StatusPill } from '../../demo/ui';
import { tr, useT } from '../../i18n/LanguageContext';
import { UploadDocSheet, billSubject, useShell } from '../../mobile/CfMobile';
import { TieWaitingTruck, downloadRecord, withSeedDocs } from '../CfExtras';
import { BangladeshiTrucks, IndianTrucks, routeOf } from '../CfTrucks';
import { LicenceBanner, manifestBills, useAgency } from './cfData';
import { BillingCard, DocumentsCard, RouteTags, billTime } from './shared';

const NO_DOCS = [];

// One consignment for the C&F agency, in the phone app's order: the manifest and its Bills of Entry, foreign trucks,
// inland trucks, billing, documents.
export default function CfManifest() {
  const t = useT();
  const p = usePort();
  const { manifestId } = useParams();
  const { toast } = useShell();
  const { ain } = useAgency();
  const [docs, setDocs] = useStoredState('cfDocuments', NO_DOCS);
  const [uploading, setUploading] = useState(false);
  const id = decodeURIComponent(manifestId);
  const m = p.manifest(id);
  const trail = (name) => [{ name: 'C&F portal', href: '/cf-portal' }, { name: 'Manifests', href: '/cf-portal/manifests' }, { name }];
  if (!m || !m.lines.some((l) => lineAgency(m, l) === ain)) {
    return (
      <>
        <PageHeader title={t('Consignment')} links={trail(id)} />
        <Alert severity="info">{t('This consignment is not tagged to your agency.')}</Alert>
      </>
    );
  }
  const lines = m.lines.filter((l) => lineAgency(m, l) === ain);
  const visits = p.state.visits.filter((v) => v.manifests.includes(m.id));
  const visitOfLine = visits.find((v) => v.posting) ?? visits[0];
  // One route per consignment, never both: any line to a shed makes it Warehousing (product owner, 2026-12-10).
  const routes = [...new Set(lines.map((l) => routeOf(l, visitOfLine)))].sort().reverse().slice(0, 1);
  const myDocs = withSeedDocs(docs).filter((d) => d.mid === m.id).sort((a, b) => (a.at < b.at ? 1 : -1));
  const download = () => downloadRecord(m, lines, visits, p.state.boes.filter((b) => b.manifest === m.id && b.agency === ain), p.state.events.filter((e) => e.record === m.id));
  return (
    <>
      <PageHeader title={m.id} links={trail(m.id)} action={<Button variant="outlined" color="inherit" onClick={download}>{t('Download the record')}</Button>} />
      <LicenceBanner ain={ain} />
      <Stack spacing={3}>
        {p.holdsOnManifest(m.id).map((h) => <HoldRow key={h.id} hold={h} />)}
        <TieWaitingTruck m={m} ain={ain} onDone={toast} />

        <Card sx={{ p: 3 }}>
          <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" useFlexGap sx={{ mb: 2 }}>
            <Typography variant="h6" component="h2" sx={{ mr: 1 }}>{t('Manifest and Bill of Entry')}</Typography>
            <Label color="info">{t('Import')}</Label>
            <RouteTags routes={routes} />
          </Stack>
          <Facts cols={3}>
            <Fact label="Received from BNSW">{formatDate(m.receivedAt)}</Fact>
            <Fact label="Assigned date">{formatDate(assignedAtFor(m, ain))}</Fact>
            <Fact label="Importer">{[...new Set(lines.map((l) => importerName(l.importer)))].join(', ')}</Fact>
            <Fact label="Exporter">{m.exporter}</Fact>
            <Fact label="Alias">{m.alias}</Fact>
            <Fact label="Declared weight">{formatKg(lines.reduce((sum, l) => sum + l.declaredKg, 0))}</Fact>
          </Facts>
          <Box sx={{ mt: 2.5 }}>
            <ResponsiveTable
              rowKey={(l) => l.id} rows={lines}
              columns={[
                { label: 'Line', render: (l) => l.no },
                { label: 'Goods', render: (l) => l.goods },
                { label: 'Declared weight', nowrap: true, render: (l) => formatKg(l.declaredKg) },
                { label: 'Bill of Entry', nowrap: true, render: (l) => { const b = p.boeOfLine(l.id); return b ? <Id>{formatBoe(b)}</Id> : '–'; } },
                { label: 'Delivery route', render: (l) => <RouteTags routes={[routeOf(l, visitOfLine)]} /> },
                { label: 'Status', render: (l) => { const b = p.boeOfLine(l.id); return <StatusPill word={!b ? 'Open' : b.release ? 'Released' : 'Awaiting Customs'} />; } },
              ]}
            />
          </Box>
        </Card>

        <IndianTrucks m={m} ain={ain} onDone={toast} />
        {routes.includes('Warehousing') && <BangladeshiTrucks m={m} ain={ain} onDone={toast} />}
        <BillingCard bills={manifestBills(p, m, ain)} subjectOf={(b) => billSubject(p, b)} noteOf={billTime} />
        <DocumentsCard docs={myDocs} empty="No document uploaded yet." action={<Button variant="contained" onClick={() => setUploading(true)}>{t('Upload document')}</Button>} />
      </Stack>
      <UploadDocSheet
        open={uploading} onClose={() => setUploading(false)} m={m} lines={lines}
        onKeep={(doc) => {
          setDocs((all) => [...all, { ...doc, id: `DOC-${Date.now()}`, mid: m.id, at: new Date().toISOString() }]);
          toast(`${tr(doc.type)} ${tr('uploaded')}`);
        }}
      />
    </>
  );
}
