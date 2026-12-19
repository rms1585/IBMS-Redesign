import { useState } from 'react';
import { Box, Button, Card, MenuItem, Stack, TextField, Typography } from '@mui/material';
import Label from '../components/Label';
import { ReasonDialog } from '../components/common';
import { usePort, useStoredState } from '../demo/PortStore';
import { useRole } from '../RoleContext';
import { formatDateTime } from '../demo/format';
import { Id, ResponsiveTable } from '../demo/ui';
import { tr } from '../i18n/LanguageContext';

// The two Billing tabs beside Bills: payment cases and Customs decisions keyed by reference. Lines not priced and Truck
// bills were removed (product owner, 2026-12-19). Demo data, kept in the port record.

const at = (hours) => new Date(Date.now() - hours * 3600 * 1000).toISOString();

function TwoLines({ main, sub, subColor = 'text.secondary' }) {
  return (
    <>
      <Typography variant="body2" component="div">{main}</Typography>
      {sub && <Typography variant="caption" color={subColor} component="div">{sub}</Typography>}
    </>
  );
}

// --- Payment cases ------------------------------------------------------------------------------------------------

const CASES = [
  { id: 'PC-BEN-2026-012', paymentId: 'PAY-601-26-0309', channel: 'Online payment gateway', what: 'Payment did not arrive', detail: 'Payment did not arrive (PAY-NO-SETTLEMENT)', since: at(18 * 24 + 9), owner: 'Rakib Hasan', due: at(18 * 24) },
  { id: 'PC-BEN-2026-013', paymentId: 'PAY-601-26-0305', channel: 'Bank counter, cash', what: 'Overpayment BDT 500.00', detail: 'Overpayment BDT 500.00: refund', since: at(26), owner: 'Nusrat Jahan', due: at(-22) },
  { id: 'PC-BEN-2026-014', paymentId: 'PAY-601-26-0318', channel: 'Online payment gateway', what: 'Waiting for bKash confirmation', detail: 'Waiting for bKash confirmation (customer says paid yesterday 22:18)', since: at(20), owner: 'Nusrat Jahan', due: null },
];

const overdueDays = (iso) => Math.floor((Date.now() - new Date(iso).getTime()) / 86400000);

export function PaymentCases({ onDone }) {
  const p = usePort();
  const [cases, setCases] = useStoredState('paymentCases', CASES);
  const [closing, setClosing] = useState(null);
  const ownerCell = (c) => {
    if (!c.due) return <TwoLines main={c.owner} sub="–" />;
    const late = overdueDays(c.due);
    return late > 0
      ? <TwoLines main={c.owner} sub={`${tr('due')} ${formatDateTime(c.due)}, ${late} ${late === 1 ? tr('day overdue') : tr('days overdue')}`} subColor="error.text" />
      : <TwoLines main={c.owner} sub={formatDateTime(c.due)} />;
  };
  return (
    <Card sx={{ px: 3, pt: 0, pb: 3 }}>
      <ResponsiveTable
        rowKey={(c) => c.id}
        rows={cases}
        empty={tr('No open payment case.')}
        columns={[
          { label: 'Case', render: (c) => <Id>{c.id}</Id> },
          { label: 'Payment ID', render: (c) => <TwoLines main={<Id>{c.paymentId}</Id>} sub={c.channel} /> },
          { label: 'What happened', render: (c) => <TwoLines main={c.what} sub={c.detail} /> },
          { label: 'Open since', sortValue: (c) => c.since, render: (c) => formatDateTime(c.since) },
          { label: 'Owner · due by', sortValue: (c) => c.due ?? '', render: ownerCell },
          { label: '', align: 'right', render: (c) => <Button variant="outlined" color="inherit" onClick={() => setClosing(c)} sx={{ whiteSpace: 'nowrap' }}>{tr('Close the case')}</Button> },
        ]}
      />
      <ReasonDialog
        open={Boolean(closing)}
        title={`${tr('Close the case')} ${closing?.id ?? ''}`}
        description={tr('Say how it was settled: the payment arrived, the refund was made, or the bill was raised again.')}
        confirmLabel={tr('Close the case')}
        onClose={() => setClosing(null)}
        onConfirm={(reason) => {
          setCases((all) => all.filter((x) => x.id !== closing.id));
          p.logEvent(`Payment case ${closing.id} closed: ${reason}`, closing.paymentId);
          onDone(`${closing.id} closed`);
          setClosing(null);
        }}
      />
    </Card>
  );
}

// --- Customs references -------------------------------------------------------------------------------------------

const DECISIONS = ['Released', 'Held', 'Sample taken', 'Temporary-import terms'];
const DECISION_COLOR = { Released: 'success', Held: 'warning', 'Sample taken': 'info', 'Temporary-import terms': 'default' };

const RECORDED = [
  { id: 'CR-2', lot: '2026/601/08860 line 1, Reactive dyes', boe: 'C 601 C-48370', decision: 'Held', note: 'Classification query on reactive dyes', ref: 'CUS-BEN-26-5534', by: 'Md. Jahid Hasan', at: at(19) },
  { id: 'CR-1', lot: 'LOT-3418, Reactive dyes', boe: 'C 601 C-48120', decision: 'Released', note: 'Sample result awaited', ref: 'CUS-BEN-26-5530', by: 'Md. Jahid Hasan', at: at(18) },
];
const EMPTY_FORM = { lot: '', boe: '', decision: 'Held', ref: '', note: '' };

export function CustomsReferences({ onDone }) {
  const p = usePort();
  const { role } = useRole();
  const [rows, setRows] = useStoredState('customsReferences', RECORDED);
  const [f, setF] = useState(EMPTY_FORM);
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.value }));
  // A release is keyed by hand only while BNSW is down; otherwise it arrives from Customs through BNSW.
  const releaseBlocked = f.decision === 'Released' && !p.state.bnswDown;
  const ready = f.lot.trim() && f.boe.trim() && f.ref.trim() && !releaseBlocked;
  const record = () => {
    setRows((all) => [{ id: `CR-${Date.now()}`, ...f, by: role.person, at: new Date().toISOString() }, ...all]);
    onDone(`${f.decision} recorded on ${f.lot.trim()}`);
    setF(EMPTY_FORM);
  };
  return (
    <Card sx={{ p: 3 }}>
      <Typography variant="subtitle1" component="h2" sx={{ mb: 2 }}>{tr('Record a Customs decision on a lot')}</Typography>
      <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, minmax(0, 1fr))' } }}>
        <TextField label={tr('Lot')} required value={f.lot} onChange={set('lot')} />
        <TextField label={tr('Bill of Entry')} required value={f.boe} onChange={set('boe')} placeholder="C 601 C-48211" />
        <TextField select label={tr('Decision')} value={f.decision} onChange={set('decision')}>
          {DECISIONS.map((d) => <MenuItem key={d} value={d}>{tr(d)}</MenuItem>)}
        </TextField>
        <TextField label={tr("Customs' reference")} required value={f.ref} onChange={set('ref')} placeholder="CUS-BEN-26-5540" />
        <TextField label={tr('Note')} value={f.note} onChange={set('note')} sx={{ gridColumn: '1 / -1' }} />
      </Box>
      <Typography variant="body2" color={releaseBlocked ? 'error.text' : 'text.secondary'} sx={{ mt: 2 }}>
        {p.state.bnswDown ? tr('BNSW is down. Key a release from the Customs reference.') : releaseBlocked ? tr('BNSW is live, so releases come from BNSW. Choose another decision.') : tr('BNSW is live. Releases come from BNSW.')}
      </Typography>
      <Button variant="contained" disabled={!ready} onClick={record} sx={{ mt: 2, mb: 3 }}>{tr('Record the decision')}</Button>
      <ResponsiveTable
        rowKey={(r) => r.id}
        rows={rows}
        empty={tr('No Customs decision recorded yet.')}
        columns={[
          { label: 'Lot', render: (r) => r.lot },
          { label: 'Bill of Entry', render: (r) => r.boe },
          { label: 'Decision', sortValue: (r) => r.decision, render: (r) => <Stack spacing={0.5} alignItems="flex-start"><Label color={DECISION_COLOR[r.decision]}>{tr(r.decision)}</Label>{r.note && <Typography variant="caption" color="text.secondary">{r.note}</Typography>}</Stack> },
          { label: "Customs' reference", render: (r) => <Id>{r.ref}</Id> },
          { label: 'Recorded by', sortValue: (r) => r.at, render: (r) => <TwoLines main={r.by} sub={formatDateTime(r.at)} /> },
        ]}
      />
    </Card>
  );
}
