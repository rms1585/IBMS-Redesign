import { Box, Card, Stack, Typography } from '@mui/material';
import Label from '../../components/Label';
import { formatBDT, formatDateTime, formatKg } from '../../demo/format';
import { StatusPill } from '../../demo/ui';
import { tr } from '../../i18n/LanguageContext';
import { TruckChip } from './CargoFlow';

// Bills of Entry: the clearance and money side. Each one claims manifest lines, Customs releases it, and the goods
// leave on its Delivery Requests, each with its own BLPA bill.

function Step({ label, at, children }) {
  return (
    <Box sx={{ minWidth: 0 }}>
      <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>{tr(label)}</Typography>
      <Typography variant="body2" sx={{ fontWeight: 600 }} color={at ? 'text.primary' : 'text.disabled'}>{at ? formatDateTime(at) : tr('Not yet')}</Typography>
      {children}
    </Box>
  );
}

function BoeCard({ boe, onTruck }) {
  return (
    <Card variant="outlined" sx={{ p: 2.5 }}>
      <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" useFlexGap>
        <Typography variant="subtitle1" sx={{ whiteSpace: 'nowrap' }}>{boe.label}</Typography>
        <StatusPill word={boe.status} />
      </Stack>
      <Typography variant="body2" color="text.secondary">{boe.importer} · {boe.agency}</Typography>
      <Typography variant="body2" sx={{ mt: 1 }}>{boe.claims}</Typography>
      <Box sx={{ mt: 2, display: 'grid', gap: 2, gridTemplateColumns: 'repeat(auto-fill, minmax(180px, 1fr))' }}>
        <Step label="Lodged" at={boe.lodged.at}>
          {boe.lodged.by && <Typography variant="caption" color="text.secondary">{tr('by')} {boe.lodged.by}</Typography>}
        </Step>
        <Step label="Released" at={boe.release?.at}>
          {boe.release && <Typography variant="caption" color="text.secondary">{boe.release.ref}</Typography>}
        </Step>
        <Step label="Closed" at={boe.closedAt}>
          {boe.closedAt && <Typography variant="caption" color="text.secondary">{tr('Every claimed kilogram out')}</Typography>}
        </Step>
      </Box>
      {boe.drs.map((d) => (
        <Box key={d.id} sx={{ mt: 2, pt: 2, borderTop: 1, borderColor: 'divider' }}>
          <Typography variant="body2" sx={{ fontWeight: 600 }}>{tr('Delivery Request')} {d.id} · {formatKg(d.kg)}</Typography>
          {d.bill && (
            <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>
              {tr('Bill')} {d.bill.paymentId} {formatBDT(d.bill.total)} · {d.bill.paidAt ? `${tr('paid')} ${formatDateTime(d.bill.paidAt)}` : tr(d.bill.status)} · {tr('see Charges and payments')}
            </Typography>
          )}
          <Box sx={{ mt: 1, display: 'grid', gap: 1, gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))' }}>
            {d.trucks.map((x) => (
              <Stack key={x.plate} spacing={0.25}>
                <TruckChip plate={x.plate} onClick={onTruck} />
                <Typography variant="caption" color="text.secondary">{x.out ? `${tr('out')} ${formatDateTime(x.out)}` : tr('still in the port')}</Typography>
              </Stack>
            ))}
          </Box>
        </Box>
      ))}
    </Card>
  );
}

export default function BoesTab({ view, onTruck }) {
  return (
    <Card sx={{ p: { xs: 2, sm: 3 } }}>
      <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 1 }}>
        <Typography variant="h6">{tr('Bills of Entry')}</Typography>
        <Label>{view.boes.length}</Label>
      </Stack>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 2, maxWidth: 900 }}>
        {tr('The clearance and money side. A Bill of Entry claims manifest lines, Customs releases it, and the goods leave on its Delivery Requests. Each Delivery Request has its own BLPA bill.')}
      </Typography>
      {view.boes.length === 0 ? <Typography variant="body2" color="text.secondary">{tr('No Bill of Entry yet.')}</Typography> : (
        <Stack spacing={2}>{view.boes.map((b) => <BoeCard key={b.id} boe={b} onTruck={onTruck} />)}</Stack>
      )}
    </Card>
  );
}
