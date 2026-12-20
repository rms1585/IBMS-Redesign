import { useEffect, useState } from 'react';
import { Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, Divider, IconButton, Radio, Stack, Typography } from '@mui/material';
import FormDrawer from './FormDrawer';
import { CloseRoundedIcon, CreditCardRoundedIcon, SmartphoneRoundedIcon } from './icons';
import { useT } from '../i18n/LanguageContext';

const METHODS = [
  { value: 'card', label: 'Card', hint: 'Visa, Mastercard, Amex', Icon: CreditCardRoundedIcon },
  { value: 'mobile', label: 'Mobile banking', hint: 'bKash, Nagad, Rocket', Icon: SmartphoneRoundedIcon },
];

// Online payment of a land-port bill: pick card or mobile banking, then confirm (product owner, 2026-12-09).
// The demo's provider confirms at once; the bill is paid only on that confirmation.
// On a desktop it is a drawer from the right, like every other form (product owner, 2026-12-20); in the phone apps it
// stays a bottom sheet.
export default function PayDialog({ bill: openBill, amount: openAmount, onClose, onPaid, container, mobile = false }) {
  const t = useT();
  const [method, setMethod] = useState('card');
  const open = Boolean(openBill);
  // Keeps the bill on show while the panel slides out, after the page has already let go of it.
  const [last, setLast] = useState({});
  useEffect(() => { if (openBill) { setMethod('card'); setLast({ bill: openBill, amount: openAmount }); } }, [openBill, openAmount]);
  const { bill, amount } = open ? { bill: openBill, amount: openAmount } : last;
  const title = `${t('Pay now')}: ${bill?.paymentId ?? ''}`;
  const body = (
    <>
      <Box sx={{ textAlign: 'center', my: 2 }}>
        <Typography sx={{ fontSize: mobile ? 40 : { xs: 40, sm: 56 }, fontWeight: 700, lineHeight: 1.1 }}>
          {Number(amount ?? 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
        </Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
          {t('BDT to pay on bill')} {bill?.id}, {t('payment ID')} {bill?.paymentId}
        </Typography>
      </Box>
      <Typography variant="subtitle2" sx={{ mb: 1.5 }}>{t('Pay with')}</Typography>
      <Stack spacing={1.5} role="radiogroup" aria-label={t('Pay with')}>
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
    </>
  );
  if (!mobile) {
    return (
      <FormDrawer
        open={open} onClose={onClose} title={title}
        actions={(
          <>
            <Button variant="outlined" color="inherit" onClick={onClose}>{t('Cancel')}</Button>
            <Button variant="contained" onClick={() => onPaid(method)}>{t('Confirm payment')}</Button>
          </>
        )}
      >
        {body}
      </FormDrawer>
    );
  }
  return (
    <Dialog
      open={open} onClose={onClose} maxWidth="sm" fullWidth container={container}
      sx={{ position: 'absolute', '& .MuiBackdrop-root': { position: 'absolute' }, '& .MuiDialog-container': { alignItems: 'flex-end' } }}
      PaperProps={{ sx: { m: 0, width: '100%', maxWidth: '100%', borderRadius: '20px 20px 0 0' } }}
    >
      <DialogTitle sx={{ pr: 7 }}>{title}</DialogTitle>
      <IconButton aria-label={t('Close')} onClick={onClose} sx={{ position: 'absolute', right: 16, top: 14 }}><CloseRoundedIcon /></IconButton>
      <DialogContent>{body}</DialogContent>
      <Divider />
      <DialogActions sx={{ p: 2.5, gap: 1 }}>
        <Button variant="outlined" color="inherit" size="large" onClick={onClose} sx={{ flex: 1 }}>{t('Cancel')}</Button>
        <Button variant="contained" size="large" onClick={() => onPaid(method)} sx={{ flex: 1 }}>{t('Confirm payment')}</Button>
      </DialogActions>
    </Dialog>
  );
}
