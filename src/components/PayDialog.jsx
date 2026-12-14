import { useEffect, useState } from 'react';
import { Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, Divider, IconButton, Radio, Stack, Typography } from '@mui/material';
import { CloseRoundedIcon, CreditCardRoundedIcon, SmartphoneRoundedIcon } from './icons';
import { useT } from '../i18n/LanguageContext';

const METHODS = [
  { value: 'card', label: 'Card', hint: 'Visa, Mastercard, Amex', Icon: CreditCardRoundedIcon },
  { value: 'mobile', label: 'Mobile banking', hint: 'bKash, Nagad, Rocket', Icon: SmartphoneRoundedIcon },
];

// Online payment of a land-port bill: pick card or mobile banking, then confirm (product owner, 2026-12-09).
// The demo's provider confirms at once; the bill is paid only on that confirmation.
export default function PayDialog({ bill, amount, onClose, onPaid, container, mobile = false, note }) {
  const t = useT();
  const [method, setMethod] = useState('card');
  useEffect(() => { if (bill) setMethod('card'); }, [bill]);
  return (
    <Dialog
      open={Boolean(bill)} onClose={onClose} maxWidth="sm" fullWidth container={container}
      sx={mobile ? { position: 'absolute', '& .MuiBackdrop-root': { position: 'absolute' }, '& .MuiDialog-container': { alignItems: 'flex-end' } } : undefined}
      PaperProps={{ sx: mobile ? { m: 0, width: '100%', maxWidth: '100%', borderRadius: '20px 20px 0 0' } : { borderRadius: 3 } }}
    >
      <DialogTitle sx={{ pr: 7 }}>{t('Pay now')}: {bill?.paymentId}</DialogTitle>
      <IconButton aria-label={t('Close')} onClick={onClose} sx={{ position: 'absolute', right: 16, top: 14 }}><CloseRoundedIcon /></IconButton>
      <DialogContent>
        <Box sx={{ textAlign: 'center', my: 2 }}>
          <Typography sx={{ fontSize: mobile ? 40 : { xs: 40, sm: 56 }, fontWeight: 700, lineHeight: 1.1 }}>
            {Number(amount ?? 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
            {note ?? <>{t('BDT to pay on bill')} {bill?.id}, {t('payment ID')} {bill?.paymentId}</>}
          </Typography>
        </Box>
        <Typography variant="subtitle2" sx={{ mb: 1.5 }}>{t('Pay with')}</Typography>
        <Stack direction={mobile ? 'column' : { xs: 'column', sm: 'row' }} spacing={mobile ? 1.5 : 2} role="radiogroup" aria-label={t('Pay with')}>
          {METHODS.map(({ value, label, hint, Icon }) => {
            const on = method === value;
            return (
              <Box
                key={value}
                component="label"
                sx={{
                  flex: 1, display: 'flex', alignItems: 'center', gap: 1.5, p: 2, borderRadius: 2, cursor: 'pointer',
                  border: on ? 2 : 1, borderColor: on ? 'primary.main' : 'divider', bgcolor: on ? 'primary.lighter' : 'background.paper',
                }}
              >
                <Radio checked={on} value={value} onChange={() => setMethod(value)} sx={{ p: 0.5 }} />
                <Icon fontSize="small" />
                <Box>
                  <Typography variant="subtitle1" sx={{ fontWeight: 600 }}>{t(label)}</Typography>
                  <Typography variant="body2" color="text.secondary">{hint}</Typography>
                </Box>
              </Box>
            );
          })}
        </Stack>
        <Typography variant="body2" color="text.secondary" sx={{ mt: 2.5 }}>
          {t('Demo control: simulated payment provider. No real card or wallet is charged; the provider confirms at once and the bill is paid on that confirmation.')}
        </Typography>
      </DialogContent>
      <Divider />
      <DialogActions sx={{ p: 2.5, gap: 1 }}>
        <Button variant="outlined" color="inherit" size="large" onClick={onClose} sx={mobile ? { flex: 1 } : undefined}>{t('Cancel')}</Button>
        <Button variant="contained" size="large" onClick={() => onPaid(method)} sx={mobile ? { flex: 1 } : undefined}>{t('Confirm payment')}</Button>
      </DialogActions>
    </Dialog>
  );
}
