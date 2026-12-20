import { useState } from 'react';
import { Alert, Button, Stack, TextField, Typography } from '@mui/material';
import { importerName, usePort } from '../demo/PortStore';
import { formatBoe } from '../demo/format';
import { tr } from '../i18n/LanguageContext';

// M2 M-01 (C&F portal) flows shared by the portals: tying a waiting truck, the demo documents, and a
// download of the consignment record.

// A truck admitted on its Car Pass before the manifest reached IBMS waits until the agency enters its plate.
export function TieWaitingTruck({ m, ain, onDone }) {
  const p = usePort();
  const waiting = p.state.visits.find((v) => v.late && v.carPassManifest === m.id);
  const [plate, setPlate] = useState('');
  const [error, setError] = useState('');
  if (!waiting) return null;
  const tie = () => {
    const refused = p.tieVisit(m.id, plate, ain);
    if (refused) setError(refused);
    else onDone(`${waiting.plate} is now tied to ${m.id}`);
  };
  return (
    <Alert severity="warning" sx={{ alignItems: 'flex-start' }}>
      <Typography variant="subtitle2">{tr('A truck admitted on this manifest is waiting')}</Typography>
      <Typography variant="body2" sx={{ mb: 1.5 }}>{tr('It was admitted on its Car Pass before the manifest reached IBMS and waits in the holding area. Enter its plate to tie it to this manifest.')}</Typography>
      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5} alignItems={{ sm: 'flex-start' }}>
        <TextField size="small" label={tr('Plate of the waiting truck')} value={plate} onChange={(e) => { setPlate(e.target.value); setError(''); }} error={Boolean(error)} helperText={error || ' '} />
        <Button variant="contained" disabled={!plate.trim()} onClick={tie}>{tr('Tie the truck')}</Button>
      </Stack>
    </Alert>
  );
}

// The kinds of document an agency uploads (M-01).
export const DOC_TYPES = ['Bill of Entry copy', 'Commercial invoice', 'Packing list'];
// Two documents already uploaded on 2026/601/08934, so the list is not empty in the demo (product owner, 2026-12-09).
const hAgo = (h) => new Date(Date.now() - h * 3600000).toISOString();
export const SEED_DOCS = [
  { id: 'DOC-S1', mid: '2026/601/08934', name: 'Invoice_BharatAgro_0309.pdf', type: 'Commercial invoice', at: hAgo(5), size: '412 KB', differences: [] },
  { id: 'DOC-S2', mid: '2026/601/08934', name: 'Packing_list_08934.jpg', type: 'Packing list', at: hAgo(3.5), size: '1.2 MB', differences: ['Gross weight'] },
  // and three on 2026/601/08915, for the importer app's detail page (product owner, 2026-12-17).
  { id: 'DOC-S3', mid: '2026/601/08915', name: 'BoE_copy_08915_rice.pdf', type: 'Bill of Entry copy', at: hAgo(2.2), size: '286 KB', differences: [] },
  { id: 'DOC-S4', mid: '2026/601/08915', name: 'Invoice_PatelAgro_0144.pdf', type: 'Commercial invoice', at: hAgo(2.6), size: '390 KB', differences: [] },
  { id: 'DOC-S5', mid: '2026/601/08915', name: 'Packing_list_08915.jpg', type: 'Packing list', at: hAgo(2.4), size: '980 KB', differences: ['Packages'] },
];
export const withSeedDocs = (docs) => [...SEED_DOCS.filter((s) => !docs.some((d) => d.id === s.id)), ...docs];

// The consignment record as a file the agent keeps: lines, trucks, Bills of Entry and events.
export function downloadRecord(m, lines, visits, boes, events) {
  const rows = [
    ['Consignment record', m.id], ['Alias', m.alias], ['Downloaded', new Date().toISOString()], [],
    ['Line', 'Goods', 'Importer', 'Declared kg'], ...lines.map((l) => [l.no, l.goods, importerName(l.importer), l.declaredKg]), [],
    ['Truck', 'Stage', 'Car Pass'], ...visits.map((v) => [v.plate, v.stage, v.carPass]), [],
    ['Bill of Entry', 'Released', 'Delivered kg'], ...boes.map((b) => [formatBoe(b), b.release ? 'Yes' : 'No', b.deliveredKg]), [],
    ['Event time', 'Event', 'By'], ...events.map((e) => [e.at, e.text, e.by]),
  ];
  const csv = rows.map((r) => r.map((c) => `"${String(c ?? '').replace(/"/g, '""')}"`).join(',')).join('\n');
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = `${m.id.replace(/\//g, '-')}_consignment-record.csv`;
  a.click();
  URL.revokeObjectURL(url);
}
