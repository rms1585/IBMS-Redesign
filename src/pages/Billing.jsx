import { useState } from 'react';
import Label from '../components/Label';
import { Box, Button, Card, Divider, Stack, TextField, Typography } from '@mui/material';
import { PageHeader } from '../components/common';
import { useRole } from '../RoleContext';
import { agencyName, billTotals, usePort } from '../demo/PortStore';
import { formatBDT, formatDateTime, searchKey } from '../demo/format';
import { Confirmation, Id, ReasonField, Refusal, ResponsiveTable, StatusPill } from '../demo/ui';
import { useT, tr } from '../i18n/LanguageContext';

// M-09: bills built from recorded events and the tariff in force. Paid comes only from the provider; paid never means released.

// Right edge lines up with the Amount column: table cells pad 16px, phone row cards pad 12px.
// A payment the provider confirmed today settles to BLPA's account on the next settlement run (demo rule).
const notSettled = (b) => b.status === 'Paid' && b.paidAt && new Date(b.paidAt).toDateString() === new Date().toDateString();

function BillTotals({ bill, tot }) {
  const rows = [
    ['Net', formatBDT(tot.net)],
    ['VAT', formatBDT(tot.vat)],
    ['Total', formatBDT(tot.total), true],
    ['Paid', formatBDT(tot.paid)],
    ['Balance', formatBDT(tot.total - tot.paid), true],
  ];
  // The bill table runs edge to edge with 24px inside its last cell, so totals at the card's padding line up with Amount.
  return (
    <Stack alignItems="flex-end" sx={{ mt: 2 }}>
      <Box sx={{ display: 'grid', gridTemplateColumns: 'auto auto', columnGap: 4, rowGap: 0.75, textAlign: 'right' }}>
        {rows.map(([label, value, strong]) => (
          <Box key={label} sx={{ display: 'contents', typography: strong ? 'subtitle2' : 'body2', color: strong ? 'text.primary' : 'text.secondary' }}>
            <Box>{label}</Box>
            <Box sx={{ color: 'text.primary' }}>{value}</Box>
          </Box>
        ))}
      </Box>
      {bill.paidAt && <Typography variant="caption" color="text.secondary" sx={{ mt: 1.5 }}>{bill.provider}, {formatDateTime(bill.paidAt)}</Typography>}
    </Stack>
  );
}

function BillDetail({ bill, onDone }) {
  const p = usePort();
  const tot = billTotals(bill);
  const [correcting, setCorrecting] = useState(false);
  const [amount, setAmount] = useState('');
  const [reason, setReason] = useState('');
  return (
    <Card variant="outlined" sx={{ p: 3 }}>
      <Stack direction="row" justifyContent="space-between" alignItems="center" flexWrap="wrap" gap={1} sx={{ mb: 2 }}>
        <Box>
          <Typography variant="subtitle1">{tr("Payment ID")} <Id sx={{ typography: 'subtitle1' }}>{bill.paymentId}</Id></Typography>
          <Typography variant="body2" color="text.secondary">{agencyName(bill.party)} · {bill.for.id} · raised {formatDateTime(bill.raisedAt)} · {p.tariff.version}</Typography>
        </Box>
        <Stack direction="row" spacing={1}>{bill.adjustment && <Label color="warning">{tr("Adjustment bill after outage")}</Label>}{notSettled(bill) ? <Label color="info">{tr('Paid, not yet settled')}</Label> : <StatusPill word={bill.status} />}</Stack>
      </Stack>
      <ResponsiveTable
        rowKey={(l) => l.what}
        rows={bill.lines}
        columns={[
          { label: 'For', render: (l) => l.what },
          { label: 'Quantity × rate', nowrap: true, render: (l) => `${l.qty} ${l.unit} × ${formatBDT(l.rate)}` },
          { label: 'VAT', align: 'right', priority: 'low', render: (l) => formatBDT(l.qty * l.rate * p.tariff.vat) },
          { label: 'Amount', align: 'right', render: (l) => formatBDT(l.qty * l.rate) },
        ]}
      />
      <BillTotals bill={bill} tot={tot} />
      <Divider sx={{ mt: 2.5, mb: 2 }} />
      <Typography variant="body2" color="text.secondary">{tr("A billed line never changes. A correcting line is approved by a different person.")}</Typography>
      {correcting ? (
        <Stack spacing={1.5} sx={{ mt: 2 }}>
          <TextField type="number" label={tr("Correcting amount (BDT, negative for a credit)")} value={amount} onChange={(e) => setAmount(e.target.value)} sx={{ maxWidth: 320 }} />
          <ReasonField value={reason} onChange={setReason} />
          <Stack direction="row" spacing={1}>
            <Button variant="contained" disabled={!Number(amount) || !reason.trim()} onClick={() => { p.requestCorrection({ record: bill.paymentId, field: 'Correcting line', from: '–', to: formatBDT(Number(amount)), reason: reason.trim() }); setCorrecting(false); setAmount(''); setReason(''); onDone('Correcting line sent for approval'); }}>{tr("Send for approval")}</Button>
            <Button variant="outlined" color="inherit" onClick={() => setCorrecting(false)}>{tr("Cancel")}</Button>
          </Stack>
        </Stack>
      ) : <Button size="small" variant="outlined" sx={{ mt: 1.5 }} onClick={() => setCorrecting(true)}>{tr("Add a correcting line")}</Button>}
    </Card>
  );
}

function BankCounter({ onDone }) {
  const p = usePort();
  // BC-4: while the port cannot reach IBMS the bank counter takes no payment; bills raised before the outage can
  // still be paid online by the agency.
  const offline = ['lost', 'manual'].includes(p.state.outage?.phase);
  const [q, setQ] = useState('');
  const k = searchKey(q);
  const found = k.length >= 3 ? p.state.bills.filter((b) => searchKey(b.paymentId).includes(k) || searchKey(b.for.id).includes(k)) : [];
  return (
    <Card sx={{ p: 3 }}>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>{tr("Find a bill by payment ID or Delivery Request. Payment is recorded through the bank interface; the receipt prints once the bank confirms.")}</Typography>
      {offline && <Box sx={{ mb: 2 }}><Refusal title={tr('The bank counter takes no payment now')} items={[tr('This port cannot reach IBMS, so a payment here could not be confirmed against its bill. Bills raised before the outage can still be paid online by the C&F agency.')]} /></Box>}
      <TextField label={tr("Payment ID or request")} value={q} onChange={(e) => setQ(e.target.value)} sx={{ maxWidth: 420, mb: 2 }} fullWidth />
      {k.length >= 3 && !found.length && <Typography variant="body2" color="text.secondary">{tr("Nothing matches. Check the payment ID on the C&F agent's bill.")}</Typography>}
      <Stack spacing={1.5}>
        {found.map((b) => (
          <Stack key={b.id} direction="row" spacing={2} alignItems="center" flexWrap="wrap">
            <Id>{b.paymentId}</Id>
            <Typography variant="body2">{formatBDT(billTotals(b).total)}</Typography>
            <StatusPill word={b.status} />
            {b.status === 'Payment due' && <Button variant="contained" disabled={offline} onClick={() => { p.payBill(b.id); onDone('Payment recorded. The bank confirmed it'); }}>{tr("Take payment")}</Button>}
          </Stack>
        ))}
      </Stack>
    </Card>
  );
}


export default function Billing() {
  const p = usePort();
  const t = useT();
  const { role } = useRole();
  const [msg, setMsg] = useState('');
  if (role.id === 'bank') {
    return (<><PageHeader title="Take payment" subtitle={tr("Bank counter, Benapole")} /><BankCounter onDone={setMsg} /><Confirmation text={msg} onClose={() => setMsg('')} /></>);
  }
  // Bills only (product owner, 2026-11-30). The supplementary-bill, Customs-decision, release-by-reference, Finance and
  // stone-route sections were removed knowingly; see DESIGN_NOTES for the M2 functions this leaves out.
  return (
    <>
      <PageHeader title={t('Billing and payment')} subtitle={`${p.tariff.version} · VAT 15% per line. No bill is computed from papers and no one marks a bill paid by hand.`} />
      <Stack spacing={2}>{p.state.bills.map((b) => <BillDetail key={b.id} bill={b} onDone={setMsg} />)}</Stack>
      <Confirmation text={msg} onClose={() => setMsg('')} />
    </>
  );
}
