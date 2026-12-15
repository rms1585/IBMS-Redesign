import { useState } from 'react';
import { Alert, Card, Stack, Tab, Tabs } from '@mui/material';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { PageHeader, SearchField } from '../components/common';
import { usePort } from '../demo/PortStore';
import { formatBoe, searchKey } from '../demo/format';
import { Id, Plate, ResponsiveTable, StatusPill } from '../demo/ui';
import { useT } from '../i18n/LanguageContext';
import ManifestRecord from './manifest/ManifestRecord';

// M-02: one read-only record per consignment. It performs nothing (Annex 7.2).

function ManifestList() {
  const p = usePort();
  const navigate = useNavigate();
  const t = useT();
  const [q, setQ] = useState('');
  const [params, setParams] = useSearchParams();
  const tab = params.get('tab') === 'open' ? 'open' : 'all';
  const k = searchKey(q);
  const isOpen = (m) => p.openReasons(m.id).length > 0;
  const openCount = p.state.manifests.filter(isOpen).length;
  const rows = p.state.manifests.filter((m) => (tab === 'all' || isOpen(m)) && (!k || searchKey(m.id).includes(k) || searchKey(m.alias).includes(k) || p.state.visits.some((v) => v.manifests.includes(m.id) && searchKey(v.plate).includes(k)) || (m.trucks ?? []).some((t) => searchKey(t.plate).includes(k)) || p.state.boes.some((b) => b.manifest === m.id && searchKey(formatBoe(b)).includes(k))));
  const lateVisits = p.state.visits.filter((v) => v.late && v.gateIn);
  return (
    <>
      <PageHeader title={t('Manifest tracking')} />
      <Tabs value={tab} onChange={(_, v) => setParams(v === 'all' ? {} : { tab: v })} aria-label={t('Manifest tracking')} variant="scrollable" allowScrollButtonsMobile sx={{ mb: 3 }}>
        <Tab value="all" label={t('All manifests')} />
        <Tab value="open" label={`${t('Open records')} (${openCount})`} />
      </Tabs>
      {lateVisits.length > 0 && (
        <Alert severity="warning" sx={{ mb: 2 }}>
          {lateVisits.map((v) => `${v.plate} was admitted with manifest ${v.carPassManifest} not yet available (EXC-04).`).join(' ')} Nothing on the visit is routed, posted or unloaded until the manifest is matched.
        </Alert>
      )}
      <Card sx={{ p: { xs: 1.5, sm: 3 } }}>
        <SearchField value={q} onChange={setQ} placeholder="Search manifest, plate, Bill of Entry or alias" sx={{ width: '100%', mb: 3 }} />
        <ResponsiveTable
          rowKey={(m) => m.id}
          rows={rows}
          empty={tab === 'open' && !k ? 'Every manifest is closed.' : 'Nothing matches. Try the plate without spaces, or the manifest number.'}
          onRowClick={(m) => navigate(`/manifests/${encodeURIComponent(m.id)}`)}
          columns={[
            { label: 'Manifest', render: (m) => <Stack direction="row" spacing={1} alignItems="center"><Id>{m.id}</Id>{m.source === 'Other' && <StatusPill word="Unmatched" />}</Stack> },
            { label: 'Alias', priority: 'low', render: (m) => m.alias },
            { label: 'Truck', render: (m) => { const v = p.visitOfManifest(m.id) ?? (m.trucks?.[0] && { plate: m.trucks[0].plate, stage: 'Exited' }); return v ? <Stack direction="row" spacing={1} alignItems="center"><Plate>{v.plate}</Plate><StatusPill word={v.stage} /></Stack> : '–'; } },
            { label: 'Holds', render: (m) => { const h = p.holdsOnManifest(m.id); return h.length ? <StatusPill word={`${h[0].body === 'BGB' ? 'BGB stop' : `${h[0].body} hold`}`} /> : '–'; } },
            { label: 'Status', render: (m) => <StatusPill word={p.openReasons(m.id).length ? 'Open' : 'Closed'} /> },
          ]}
        />
      </Card>
    </>
  );
}

export default function Manifests() {
  const { manifestId } = useParams();
  return manifestId ? <ManifestRecord id={decodeURIComponent(manifestId)} /> : <ManifestList />;
}
