import { useState } from 'react';
import Label from '../components/Label';
import { Box, Button, Card, Divider, Stack, Tab, Tabs, TextField, Typography } from '@mui/material';
import { useSearchParams } from 'react-router-dom';
import FormDrawer from '../components/FormDrawer';
import { PageHeader, SearchField } from '../components/common';
import { useRole } from '../RoleContext';
import { agencyName, billTotals, usePort } from '../demo/PortStore';
import { formatBDT, formatDateTime, searchKey } from '../demo/format';
import { ChoiceBlocks, Confirmation, Id, ReasonField, Refusal, ResponsiveTable, StatusPill } from '../demo/ui';
import { useT, tr } from '../i18n/LanguageContext';
import { BillsTabIcon, CustomsRefTabIcon, PaymentCasesTabIcon } from '../components/icons';
import { CustomsReferences, PaymentCases } from './BillingTabs';

const TABS = [
  { value: 'bills', label: 'Bills', Icon: BillsTabIcon },
  { value: 'cases', label: 'Payment cases', Icon: PaymentCasesTabIcon, Panel: PaymentCases },
  { value: 'customs', label: 'Customs references', Icon: CustomsRefTabIcon, Panel: CustomsReferences },
];

// M-09: bills built from recorded events and the tariff in force. Paid never means released. A port user finds the bill by
// manifest or delivery request and accepts the payment by hand (product-owner exception to M2 Report 7.11, 2026-12-02);
// the audit trail records who and how. Billing is cashless; only the bank counter takes cash (2026-12-19).
const METHODS = ['Card', 'Mobile banking', 'Bank transfer'];

const requestOf = (state, bill) => state.deliveryRequests.find((d) => d.id === bill.for.id);
const manifestOf = (state, bill) => state.boes.find((b) => b.id === requestOf(state, bill)?.boe)?.manifest ?? '–';
const billMatches = (state, bill, key) => [manifestOf(state, bill), bill.for.id, bill.paymentId].some((x) => searchKey(x).includes(key));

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
function BillDetail({ bill, method, onMethod, onDone }) {
  const p = usePort();
  const tot = billTotals(bill);
  const [correcting, setCorrecting] = useState(false);
  const [amount, setAmount] = useState('');
  const [reason, setReason] = useState('');
  const facts = [
    ['Payment ID', <Id key="id">{bill.paymentId}</Id>],
    ['Delivery request', bill.for.id],
    ['Local trucks', requestOf(p.state, bill)?.ceiling ?? '–'],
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
      {tot.total - tot.paid > 0 && (
        <ChoiceBlocks
          label="Payment method"
          required
          minWidth={150}
          value={method}
          onChange={onMethod}
          helper="Cashless only. Cash is paid at the bank counter."
          options={METHODS.map((m) => ({ value: m, title: tr(m) }))}
        />
      )}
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
  const found = k.length >= 3 ? p.state.bills.filter((b) => billMatches(p.state, b, k)) : [];
  return (
    <Card sx={{ p: 3 }}>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>{tr("Find a bill by manifest, delivery request or payment ID. The bank counter takes cash; the receipt prints once the bank confirms.")}</Typography>
      {offline && <Box sx={{ mb: 2 }}><Refusal title={tr('The bank counter takes no payment now')} items={[tr('This port cannot reach IBMS, so a payment here could not be confirmed against its bill. Bills raised before the outage can still be paid online by the C&F agency.')]} /></Box>}
      <TextField label={tr("Manifest, delivery request or payment ID")} value={q} onChange={(e) => setQ(e.target.value)} sx={{ maxWidth: 420, mb: 2 }} fullWidth />
      {k.length >= 3 && !found.length && <Typography variant="body2" color="text.secondary">{tr("Nothing matches. Check the number on the C&F agent's bill.")}</Typography>}
      <Stack spacing={2.5}>
        {found.map((b) => (
          <Stack key={b.id} direction="row" columnGap={2} rowGap={0.75} alignItems="center" flexWrap="wrap">
            <Id>{b.paymentId}</Id>
            <Typography variant="body2" color="text.secondary">{manifestOf(p.state, b)} · {b.for.id}</Typography>
            <Typography variant="body2">{formatBDT(billTotals(b).total)}</Typography>
            <StatusPill word={b.status} />
            {b.status === 'Payment due' && <Button variant="contained" disabled={offline} onClick={() => { p.payBillAtBank(b.id); onDone('Payment recorded. The bank confirmed it'); }}>{tr("Take payment")}</Button>}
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
  const [method, setMethod] = useState('');
  const [q, setQ] = useState('');
  const [params, setParams] = useSearchParams();
  const tab = TABS.find((x) => x.value === params.get('tab')) ?? TABS[0];
  if (role.id === 'bank') {
    return (<><PageHeader title="Take payment" /><BankCounter onDone={setMsg} /><Confirmation text={msg} onClose={() => setMsg('')} /></>);
  }
  // One row per bill; clicking the row opens its payment details (product owner, 2026-12-02). No status column.
  const key = searchKey(q);
  const bills = [...p.state.bills].sort((a, b) => (a.raisedAt < b.raisedAt ? 1 : -1));
  const found = key ? bills.filter((b) => billMatches(p.state, b, key)) : bills;
  const open = bills.find((b) => b.id === openId);
  const openTot = open && billTotals(open);
  const due = openTot && openTot.total - openTot.paid > 0;
  const accept = () => {
    p.markBillPaid(open.id, method);
    setOpenId(null);
    setMsg(`${tr('Payment accepted')}: ${open.for.id}`);
  };
  return (
    <>
      <PageHeader title={t('Billing and payment')} />
      <Tabs value={tab.value} onChange={(_, v) => setParams(v === 'bills' ? {} : { tab: v })} aria-label={t('Billing and payment')} variant="scrollable" allowScrollButtonsMobile sx={{ mb: 3 }}>
        {TABS.map(({ value, label, Icon }) => <Tab key={value} value={value} icon={<Icon fontSize="small" />} label={t(label)} />)}
      </Tabs>
      {tab.Panel ? <tab.Panel onDone={setMsg} /> : (
      <Card sx={{ p: 3 }}>
        <SearchField placeholder="Manifest or delivery request" value={q} onChange={setQ} sx={{ width: '100%', maxWidth: 420, mb: 2 }} />
        <ResponsiveTable
          rowKey={(b) => b.id}
          rows={found}
          empty={tr(key ? 'No bill matches. Check the manifest or delivery request number.' : 'No bill yet.')}
          onRowClick={(b) => { setMethod(''); setOpenId(b.id); }}
          columns={[
            { label: 'Manifest no.', render: (b) => <Box component="span" sx={{ fontWeight: 600 }}>{manifestOf(p.state, b)}</Box> },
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
        subtitle={open ? `${tr('Manifest')} ${manifestOf(p.state, open)}` : ''}
        tag={open && (notSettled(open) ? <Label color="info">{tr('Paid, not yet settled')}</Label> : <StatusPill word={open.status} />)}
        width={560}
        actions={due
          ? <Button variant="contained" size="large" disabled={!method} onClick={accept}>{tr('Accept payment')}</Button>
          : <Button variant="outlined" color="inherit" onClick={() => setOpenId(null)}>{tr('Close')}</Button>}
      >
        {open && <BillDetail key={open.id} bill={open} method={method} onMethod={setMethod} onDone={(m) => { setOpenId(null); setMsg(m); }} />}
      </FormDrawer>
      <Confirmation text={msg} onClose={() => setMsg('')} />
    </>
  );
}
