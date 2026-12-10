import { Alert } from '@mui/material';
import { useWall } from '../../components/WallDensity';
import { clockLabel } from '../../data/portOperations';
import { useT } from '../../i18n/LanguageContext';
import { fill } from './journeys';

// A full-width strip when the figures stop arriving: amber after 2 minutes, red when the connection is lost
// (audit T5, Annex 24.10). Static, never flashing (Annex 24.8).
export default function FreshnessStrip({ state, updatedAt }) {
  const wall = useWall();
  const t = useT();
  if (state === 'live') return null;
  const at = clockLabel(updatedAt);
  const text = state === 'offline'
    ? fill(t('Connection lost. The figures are from {at}.'), { at })
    : fill(t('Not updated since {at}. The figures may be out of date.'), { at });
  return (
    <Alert severity={state === 'offline' ? 'error' : 'warning'} variant="filled" role="status" sx={wall ? { typography: 'wallLabel', py: 1.5, '& .MuiAlert-icon': { fontSize: 36 } } : undefined}>
      {text}
    </Alert>
  );
}
