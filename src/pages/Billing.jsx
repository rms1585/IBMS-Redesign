import { useState } from 'react';
import Label from '../components/Label';
import { Box, Button, Card, Divider, Stack, Tab, Tabs, TextField, Typography } from '@mui/material';
import { useSearchParams } from 'react-router-dom';
import FormDrawer from '../components/FormDrawer';
import { PageHeader } from '../components/common';
import { useRole } from '../RoleContext';
import { agencyName, billTotals, usePort } from '../demo/PortStore';
import { formatBDT, formatDateTime, searchKey } from '../demo/format';
import { Confirmation, Id, ReasonField, Refusal, ResponsiveTable, StatusPill } from '../demo/ui';
import { useT, tr } from '../i18n/LanguageContext';
import { BillsTabIcon, CustomsRefTabIcon, PaymentCasesTabIcon, TruckBillsTabIcon, UnpricedTabIcon } from '../components/icons';
import { CustomsReferences, LinesNotPriced, PaymentCases, TruckBills } from './BillingTabs';

const TABS = [
  { value: 'bills', label: 'Bills', Icon: BillsTabIcon },
  { value: 'unpriced', label: 'Lines not priced', Icon: UnpricedTabIcon, Panel: LinesNotPriced },
  { value: 'cases', label: 'Payment cases', Icon: PaymentCasesTabIcon, Panel: PaymentCases },
  { value: 'customs', label: 'Customs references', Icon: CustomsRefTabIcon, Panel: CustomsReferences },
  { value: 'trucks', label: 'Truck bills', Icon: TruckBillsTabIcon, Panel: TruckBills },
];

// M-09: bills built from recorded events and the tariff in force. Paid never means released. A port user may mark a
// payment received by hand (product-owner exception to M2 Report 7.11, 2026-12-02); the audit trail records who.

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

// The bill inside the payment drawer: who and what it is for, its lines with VAT, the totals, and the correcting line.
function BillDetail({ bill, onDone }) {
  const p = usePort();
  const tot = billTotals(bill);
  const [correcting, setCorrecting] = useState(false);
  const [amount, setAmount] = useState('');
  const [reason, setReason] = useState('');
  const facts = [
    ['Payment ID', <Id key="id">{bill.paymentId}</Id>],
    ['Delivery request', bill.for.id],
    ['C&F agency', agencyName(bill.party)],
    ['Raised', formatDateTime(bill.raisedAt)],
  ];
  return (
    <Stack spacing={3}>
      {bill.adjustment && <Box><Label color="warning">{tr('Adjustment bill after outage')}</Label></Box>}
      <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0,1fr))', gap: 2 }}>
        {facts.map(([label, value]) => (
          <Box key={label} sx={{ minWidth: 0 }}>
            <Typography variant="caption" color="text.secondary" component="div">{tr(label)}</Typography>
            <Typography variant="body2" component="div" sx={{ overflowWrap: 'anywhere' }}>{value}</Typography>
          </Box>
        ))}
      </Box>
      <Box>
        <ResponsiveTable
          rowKey={(l) => l.what}
          rows={bill.lines}
          columns={[
            { label: 'For', render: (l) => l.what },
            { label: 'Quantity × rate', nowrap: true, render: (l) => `${l.qty} ${l.unit} × ${formatBDT(l.rate)}` },
            { label: 'Amount', align: 'right', render: (l) => formatBDT(l.qty * l.rate) },
          ]}
        />
        <BillTotals bill={bill} tot={tot} />
      </Box>
      <Box>
        <Divider sx={{ mb: 2 }} />
        <Typography variant="body2" color="text.secondary">{tr('A billed line never changes. A correcting line is approved by a different person.')}</Typography>
        {correcting ? (
          <Stack spacing={1.5} sx={{ mt: 2 }}>
            <TextField type="number" label={tr('Correcting amount (BDT, negative for a credit)')} value={amount} onChange={(e) => setAmount(e.target.value)} />
            <ReasonField value={reason} onChange={setReason} />
            <Stack direction="row" spacing={1}>
              <Button variant="contained" disabled={!Number(amount) || !reason.trim()} onClick={() => { p.requestCorrection({ record: bill.paymentId, field: 'Correcting line', from: '–', to: formatBDT(Number(amount)), reason: reason.trim() }); setCorrecting(false); setAmount(''); setReason(''); onDone('Correcting line sent for approval'); }}>{tr('Send for approval')}</Button>
              <Button variant="outlined" color="inherit" onClick={() => setCorrecting(false)}>{tr('Cancel')}</Button>
            </Stack>
          </Stack>
        ) : <Button size="small" variant="outlined" sx={{ mt: 1.5 }} onClick={() => setCorrecting(true)}>{tr('Add a correcting line')}</Button>}
      </Box>
    </Stack>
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
  const [openId, setOpenId] = useState(null);
  const [params, setParams] = useSearchParams();
  const tab = TABS.find((x) => x.value === params.get('tab')) ?? TABS[0];
  if (role.id === 'bank') {
    return (<><PageHeader title="Take payment" /><BankCounter onDone={setMsg} /><Confirmation text={msg} onClose={() => setMsg('')} /></>);
  }
  // One row per bill; clicking the row opens its payment details (product owner, 2026-12-02). No status column.
  const manifestsOf = (bill) => {
    const dr = p.state.deliveryRequests.find((d) => d.id === bill.for.id);
    const boe = dr && p.state.boes.find((b) => b.id === dr.boe);
    return boe?.manifest ?? '–';
  };
  const bills = [...p.state.bills].sort((a, b) => (a.raisedAt < b.raisedAt ? 1 : -1));
  const open = bills.find((b) => b.id === openId);
  const openTot = open && billTotals(open);
  const due = openTot && openTot.total - openTot.paid > 0;
  const received = () => {
    p.markBillPaid(open.id);
    setOpenId(null);
    setMsg(`Payment received for ${manifestsOf(open)}`);
  };
  return (
    <>
      <PageHeader title={t('Billing and payment')} />
      <Tabs value={tab.value} onChange={(_, v) => setParams(v === 'bills' ? {} : { tab: v })} aria-label={t('Billing and payment')} variant="scrollable" allowScrollButtonsMobile sx={{ mb: 3 }}>
        {TABS.map(({ value, label, Icon }) => <Tab key={value} value={value} icon={<Icon fontSize="small" />} label={t(label)} />)}
      </Tabs>
      {tab.Panel ? <tab.Panel onDone={setMsg} /> : (
      /* No top padding: the table's header row is the card's top edge. */
      <Card sx={{ px: 3, pt: 0, pb: 3 }}>
        <ResponsiveTable
          rowKey={(b) => b.id}
          rows={bills}
          empty={tr('No bill yet.')}
          onRowClick={(b) => setOpenId(b.id)}
          columns={[
            { label: 'Manifest no.', render: (b) => <Box component="span" sx={{ fontWeight: 600 }}>{manifestsOf(b)}</Box> },
            { label: 'Delivery request', render: (b) => b.for.id },
            { label: 'C&F agency', priority: 'low', render: (b) => agencyName(b.party) },
            { label: 'Total', align: 'right', render: (b) => formatBDT(billTotals(b).total) },
            { label: 'Balance', align: 'right', render: (b) => { const x = billTotals(b); return formatBDT(x.total - x.paid); } },
          ]}
        />
      </Card>
      )}
      <FormDrawer
        open={Boolean(open)}
        onClose={() => setOpenId(null)}
        title="Payment details"
        subtitle={open ? `${tr('Manifest')} ${manifestsOf(open)}` : ''}
        tag={open && (notSettled(open) ? <Label color="info">{tr('Paid, not yet settled')}</Label> : <StatusPill word={open.status} />)}
        width={560}
        actions={due
          ? <Button variant="contained" size="large" onClick={received}>{tr('Payment received')}</Button>
          : <Button variant="outlined" color="inherit" onClick={() => setOpenId(null)}>{tr('Close')}</Button>}
      >
        {open && <BillDetail key={open.id} bill={open} onDone={(m) => { setOpenId(null); setMsg(m); }} />}
      </FormDrawer>
      <Confirmation text={msg} onClose={() => setMsg('')} />
    </>
  );
}
