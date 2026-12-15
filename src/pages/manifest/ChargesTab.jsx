import { Fragment } from 'react';
import { Box, Card, LinearProgress, Stack, Table, TableBody, TableCell, TableHead, TableRow, Typography } from '@mui/material';
import Label from '../../components/Label';
import { formatBDT, formatDateTime } from '../../demo/format';
import { tr } from '../../i18n/LanguageContext';

// Charges and payments: everything BLPA charged on the manifest, by what it was measured on, then the bills that
// carried the charges and how each was paid.

const money = (n) => Number(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const sumOf = (items) => items.reduce((s, c) => s + c.amount, 0);

function Totals({ charges }) {
  const cells = [['Billed', charges.billed], ['Paid', charges.paid], ['Balance due', charges.balance]];
  return (
    <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: 'repeat(auto-fill, minmax(180px, 1fr))' }}>
      {cells.map(([label, n]) => (
        <Card key={label} variant="outlined" sx={{ p: 2 }}>
          <Typography variant="body2" color="text.secondary">{tr(label)}</Typography>
          <Typography variant="h6" color={label === 'Balance due' && n > 0 ? 'error.main' : 'text.primary'}>{formatBDT(n)}</Typography>
        </Card>
      ))}
    </Box>
  );
}

function Split({ charges }) {
  const parts = [...charges.groups.map((g) => [g.label, sumOf(g.items)]), ['VAT', charges.vat]];
  return (
    <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: 'repeat(auto-fill, minmax(160px, 1fr))' }}>
      {parts.map(([label, n]) => {
        const pct = charges.billed ? Math.round((n / charges.billed) * 100) : 0;
        return (
          <Box key={label}>
            <Typography variant="caption" color="text.secondary">{tr(label)}</Typography>
            <Typography variant="subtitle2">{formatBDT(n)}</Typography>
            <LinearProgress variant="determinate" value={pct} sx={{ my: 0.5 }} aria-label={`${tr(label)} ${pct}%`} />
            <Typography variant="caption" color="text.secondary">{pct}%</Typography>
          </Box>
        );
      })}
    </Box>
  );
}

function WhatWasCharged({ charges }) {
  const net = charges.groups.reduce((s, g) => s + sumOf(g.items), 0);
  return (
    <Box sx={{ overflowX: 'auto' }}>
      <Table sx={{ minWidth: 680 }}>
        <TableHead>
          <TableRow>
            <TableCell>{tr('Charge')}</TableCell>
            <TableCell>{tr('Basis')}</TableCell>
            <TableCell>{tr('Bill')}</TableCell>
            <TableCell align="right">{tr('Amount')}</TableCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {charges.groups.map((g) => (
            <Fragment key={g.id}>
              <TableRow sx={{ bgcolor: 'background.neutral' }}>
                <TableCell colSpan={3}>
                  <Typography variant="subtitle2">{tr(g.label)}</Typography>
                  <Typography variant="caption" color="text.secondary">{tr(g.basis)}</Typography>
                </TableCell>
                <TableCell align="right"><Typography variant="subtitle2">{money(sumOf(g.items))}</Typography></TableCell>
              </TableRow>
              {g.items.map((c) => (
                <TableRow key={c.key}>
                  <TableCell>{c.what}{c.on && !c.on.includes('/') ? `, ${c.on}` : ''}{c.note ? ` (${c.note})` : ''}</TableCell>
                  <TableCell>{c.basis}</TableCell>
                  <TableCell>{c.bill}</TableCell>
                  <TableCell align="right">{money(c.amount)}</TableCell>
                </TableRow>
              ))}
            </Fragment>
          ))}
          {[['Charges', net], ['VAT', charges.vat], ['Total billed', charges.billed], ['Paid', charges.paid], ['Balance due', charges.balance]].map(([label, n]) => (
            <TableRow key={label}>
              <TableCell colSpan={3}><Typography variant="subtitle2">{tr(label)}</Typography></TableCell>
              <TableCell align="right"><Typography variant="subtitle2">{money(n)}</Typography></TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </Box>
  );
}

function BillsAndPayments({ bills }) {
  return (
    <Box sx={{ overflowX: 'auto' }}>
      <Table sx={{ minWidth: 680 }}>
        <TableHead>
          <TableRow>
            {['Bill', 'Raised for', 'Payer', 'Charges', 'VAT', 'Total', 'Paid'].map((h, i) => <TableCell key={h} align={i >= 3 && i <= 5 ? 'right' : 'left'}>{tr(h)}</TableCell>)}
          </TableRow>
        </TableHead>
        <TableBody>
          {bills.map((b) => (
            <TableRow key={b.id}>
              <TableCell><Typography variant="body2" sx={{ fontWeight: 600 }}>{b.paymentId}</Typography><Typography variant="caption" color="text.secondary">{formatDateTime(b.raisedAt)}</Typography></TableCell>
              <TableCell><Typography variant="body2">{b.boe}</Typography><Typography variant="caption" color="text.secondary">{b.dr}</Typography></TableCell>
              <TableCell>{b.payer}</TableCell>
              <TableCell align="right">{money(b.net)}</TableCell>
              <TableCell align="right">{money(b.vat)}</TableCell>
              <TableCell align="right">{money(b.total)}</TableCell>
              <TableCell>
                <Label color={b.paid ? 'success' : 'warning'}>{tr(b.paid ? 'Paid' : b.status)}</Label>
                {b.paidAt && <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>{formatDateTime(b.paidAt)}{b.provider ? ` · ${b.provider}` : ''}</Typography>}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </Box>
  );
}

export default function ChargesTab({ view }) {
  const { charges } = view;
  return (
    <Card sx={{ p: { xs: 2, sm: 3 } }}>
      <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 1 }}>
        <Typography variant="h6">{tr('Charges and payments')}</Typography>
        <Label>{formatBDT(charges.billed)}</Label>
      </Stack>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 2, maxWidth: 900 }}>
        {tr('Everything BLPA charged on this manifest, by what it was charged on: each foreign truck, the Bangladeshi trucks and each cargo line. Then the bills that carried the charges and how each was paid. Amounts in BDT.')}
      </Typography>
      {charges.bills.length === 0 ? <Typography variant="body2" color="text.secondary">{tr('No BLPA bill yet. Bills are raised with each Delivery Request.')}</Typography> : (
        <Stack spacing={3}>
          <Totals charges={charges} />
          <Split charges={charges} />
          <Box><Typography variant="subtitle1" sx={{ mb: 1 }}>{tr('What was charged')}</Typography><WhatWasCharged charges={charges} /></Box>
          <Box><Typography variant="subtitle1" sx={{ mb: 1 }}>{tr('Bills and payments')}</Typography><BillsAndPayments bills={charges.bills} /></Box>
        </Stack>
      )}
    </Card>
  );
}
