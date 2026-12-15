import { useState } from 'react';
import { Box, Button, Card, MenuItem, Stack, TextField, Typography } from '@mui/material';
import Label from '../components/Label';
import { ReasonDialog } from '../components/common';
import { usePort, useStoredState } from '../demo/PortStore';
import { useRole } from '../RoleContext';
import { formatBDT, formatDateTime } from '../demo/format';
import { Id, Plate, ResponsiveTable } from '../demo/ui';
import { tr } from '../i18n/LanguageContext';

// The four Billing tabs beside Bills (product owner, 2026-12-15): lines the tariff could not price, payment cases,
// Customs decisions keyed by reference, and the per-visit truck bill. Demo data, kept in the port record.

const at = (hours) => new Date(Date.now() - hours * 3600 * 1000).toISOString();
const VAT = 0.15;

function Intro({ children }) {
  return <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>{children}</Typography>;
}

function TwoLines({ main, sub, subColor = 'text.secondary' }) {
  return (
    <>
      <Typography variant="body2" component="div">{main}</Typography>
      {sub && <Typography variant="caption" color={subColor} component="div">{sub}</Typography>}
    </>
  );
}

// --- Lines not priced ---------------------------------------------------------------------------------------------

const UNPRICED = [
  { id: 'UP-1', paymentId: 'PAY-601-26-0315', line: 'Reefer plug-in, LOT-3395', detail: '2 days: no rate in TO-2026-03 v2 · Shed storage and handling', why: 'Tariff order 2026/03 v2 has no rate for this line.' },
];

export function LinesNotPriced({ onDone }) {
  const [lines, setLines] = useStoredState('unpricedLines', UNPRICED);
  const [prices, setPrices] = useState({});
  const valid = (id) => Number(prices[id]) > 0;
  const price = (l) => {
    setLines((all) => all.filter((x) => x.id !== l.id));
    onDone(`${l.line} priced at ${formatBDT(Number(prices[l.id]))} net. The bill can be paid.`);
  };
  return (
    <Card sx={{ p: 3 }}>
      <Intro>{tr('No pass is issued while a line on the bill is not priced. Price it from the tariff, then the bill can be paid.')}</Intro>
      <ResponsiveTable
        rowKey={(l) => l.id}
        rows={lines}
        empty={tr('Every line is priced.')}
        columns={[
          { label: 'Payment ID', render: (l) => <Id>{l.paymentId}</Id> },
          { label: 'Line', render: (l) => <TwoLines main={l.line} sub={l.detail} /> },
          { label: 'Why it is not priced', render: (l) => l.why },
          {
            label: 'Price, BDT net',
            sortable: false,
            render: (l) => (
              <Stack direction="row" spacing={1} alignItems="center">
                <TextField size="small" type="number" value={prices[l.id] ?? ''} onChange={(e) => setPrices((all) => ({ ...all, [l.id]: e.target.value }))} slotProps={{ htmlInput: { min: 0, 'aria-label': `${tr('Price, BDT net')}: ${l.line}` } }} sx={{ width: 140 }} />
                <Button variant="outlined" disabled={!valid(l.id)} onClick={() => price(l)} sx={{ whiteSpace: 'nowrap' }}>{tr('Price it')}</Button>
              </Stack>
            ),
          },
        ]}
      />
    </Card>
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

// --- Truck bills --------------------------------------------------------------------------------------------------

// Demo rate: one night at the port and one weighing come to BDT 1,000 net, BDT 1,150 with VAT.
const NIGHT_RATE = 700;
const WEIGH_RATE = 300;
const truckTotal = (b) => (b.nights * NIGHT_RATE + b.weighings * WEIGH_RATE) * (1 + VAT);

const TRUCK_BILLS = [
  ['TB-601-26-0058', 'WB 22 E 9147', 'Amal Ghosh', 7, 2, 1, null],
  ['TB-601-26-0059', 'WB 18 C 6604', 'Pradip Saha', 3, 1, 1, null],
  ['TB-601-26-0052', 'WB 51 B 3968', 'Bishu Sarkar', 33, 1, 1, 'online'],
  ['TB-601-26-0053', 'WB 33 K 7833', 'Krishna Pal', 33, 1, 1, 'online'],
  ['TB-601-26-0054', 'WB 46 D 7314', 'Ranjit Barui', 14, 1, 1, 'online'],
  ['TB-601-26-0055', 'WB 56 N 2809', 'Rabin Mahato', 32, 1, 1, 'cash'],
  ['TB-601-26-0056', 'WB 29 D 2001', 'Bhola Nath Dey', 30, 1, 1, 'online'],
  ['TB-601-26-0057', 'WB 59 F 6336', 'Subrata Pal', 26, 1, 1, 'online'],
  ['TB-601-26-0044', 'WB 31 C 2018', 'Sujit Biswas', 26, 1, 1, 'online'],
].map(([id, plate, driver, hours, nights, weighings, paid]) => ({ id, plate, driver, admitted: at(hours), nights, weighings, paid }));

const PAID_LABEL = { online: 'Paid online', cash: 'Paid in cash' };

export function TruckBills({ onDone }) {
  const [bills, setBills] = useStoredState('truckBills', TRUCK_BILLS);
  const pay = (b, how) => {
    setBills((all) => all.map((x) => (x.id === b.id ? { ...x, paid: how } : x)));
    onDone(`${b.id} ${how === 'cash' ? 'paid in cash' : 'paid online'}. ${b.plate} may leave.`);
  };
  return (
    <Card sx={{ p: 3 }}>
      <Intro>{tr('One charge for each foreign truck visit, by nights at the port and weighings. It is paid at the border gate, in cash or online, before the truck leaves.')}</Intro>
      <ResponsiveTable
        rowKey={(b) => b.id}
        rows={bills}
        empty={tr('No truck bill yet.')}
        columns={[
          { label: 'Truck bill', render: (b) => <Id>{b.id}</Id> },
          { label: 'Truck · driver', sortValue: (b) => b.plate, render: (b) => <TwoLines main={<Plate>{b.plate}</Plate>} sub={b.driver} /> },
          { label: 'Admitted', sortValue: (b) => b.admitted, render: (b) => formatDateTime(b.admitted) },
          { label: 'Nights · weighings', sortValue: (b) => b.nights * 100 + b.weighings, render: (b) => `${b.nights} · ${b.weighings}` },
          { label: 'Total with VAT', align: 'right', sortValue: truckTotal, render: (b) => formatBDT(truckTotal(b)) },
          {
            label: 'Payment',
            align: 'right',
            sortValue: (b) => (b.paid ? PAID_LABEL[b.paid] : 'Due'),
            render: (b) => (b.paid
              ? <Label color="success">{tr(PAID_LABEL[b.paid])}</Label>
              : (
                <Stack direction="row" spacing={1} justifyContent="flex-end">
                  <Button size="small" variant="outlined" color="inherit" onClick={() => pay(b, 'cash')} sx={{ whiteSpace: 'nowrap' }}>{tr('Cash received')}</Button>
                  <Button size="small" variant="outlined" color="inherit" onClick={() => pay(b, 'online')} sx={{ whiteSpace: 'nowrap' }}>{tr('Paid online')}</Button>
                </Stack>
              )),
          },
        ]}
      />
    </Card>
  );
}
