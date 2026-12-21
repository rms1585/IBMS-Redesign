import { Box, Stack, Typography } from '@mui/material';
import { useT } from '../../i18n/LanguageContext';
import { hhmmss, now, speed } from '../../live/clock';
import { useEverySecond } from './live/parts';

// The clock at the end of the Dashboard's tab row, on every tab (from the product owner's mock-up, 2026-12-21): the
// port's time to the second. A still dot, not a pulse: the TV must not pulse (Annex 24.8) and the desk does not need
// to. While the Live map's demo runs the clock faster it says so, in amber. Phones need the whole row for the tabs.
export default function LiveClock() {
  useEverySecond();
  const t = useT();
  const demo = speed() > 1;
  return (
    <Stack direction="row" alignItems="center" gap={1} sx={{ display: { xs: 'none', sm: 'flex' }, flexShrink: 0, whiteSpace: 'nowrap' }}>
      <Box aria-hidden sx={{ width: 8, height: 8, borderRadius: '50%', bgcolor: demo ? 'warning.main' : 'success.main' }} />
      <Typography variant="body2" component="span" sx={{ fontWeight: 600 }}>{t(demo ? 'Demo time' : 'Live')}</Typography>
      <Typography variant="body2" component="span" color="text.secondary" sx={{ fontVariantNumeric: 'tabular-nums' }}>{hhmmss(now())}</Typography>
    </Stack>
  );
}
