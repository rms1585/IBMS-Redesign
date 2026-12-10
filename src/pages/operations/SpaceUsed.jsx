import { Box, LinearProgress, Stack, Typography } from '@mui/material';
import { SectionCard } from '../../components/common';
import { formatCount } from '../../demo/format';
import { StatusPill } from '../../demo/ui';
import { useT } from '../../i18n/LanguageContext';
import { fill } from './journeys';

const NEARLY_FULL = 80;

// "Space used", live: sheds, the import holding area and the transshipment yard, then how long cargo stays.
// A bar turns amber from 80% full; the percentage is always written beside it.
export default function SpaceUsed({ live }) {
  const t = useT();
  const bars = [
    { label: 'Warehouse sheds', detail: fill(t('{used} of {cap} t'), { used: formatCount(live.shedT), cap: formatCount(live.shedCap) }), used: live.shedT, cap: live.shedCap },
    { label: 'Holding area, import', detail: fill(t('{used} of {cap} trucks'), { used: live.holding, cap: live.holdCap }), used: live.holding, cap: live.holdCap },
    { label: 'Transshipment yard', detail: fill(t('{used} of {cap} bays'), { used: live.yardUsed, cap: live.yardCap }), used: live.yardUsed, cap: live.yardCap },
  ];
  const stays = [
    [`${live.shedDays} ${t('days')}`, live.shedDaysUsual ? fill(t('average in shed (usual {n})'), { n: live.shedDaysUsual }) : t('average in shed')],
    [live.lots30to60, t('lots 30 to 60 days')],
    [live.lotsOver60, t('over 60 days')],
  ];
  return (
    <SectionCard title="Space used" action={<StatusPill word="Live" />} sx={{ height: '100%' }} contentSx={{ px: 3, pb: 3 }}>
      <Stack gap={2.5}>
        {bars.map((b) => {
          const pct = Math.round((b.used / b.cap) * 100);
          return (
            <Box key={b.label}>
              <Stack direction="row" alignItems="baseline" justifyContent="space-between" gap={1} sx={{ mb: 0.75 }}>
                <Typography variant="subtitle2">{t(b.label)} <Typography component="span" variant="body2" color="text.secondary">{b.detail}</Typography></Typography>
                <Typography variant="subtitle2" color={pct >= NEARLY_FULL ? 'warning.dark' : 'text.primary'}>{pct}%</Typography>
              </Stack>
              <LinearProgress variant="determinate" value={Math.min(100, pct)} color={pct >= NEARLY_FULL ? 'warning' : 'primary'} aria-label={`${t(b.label)}: ${pct}%`} sx={{ height: 8, borderRadius: 4 }} />
            </Box>
          );
        })}
        <Box sx={{ display: 'grid', gap: 1.5, gridTemplateColumns: 'repeat(3, minmax(0, 1fr))' }}>
          {stays.map(([value, label]) => (
            <Box key={label} sx={{ p: 1.5, borderRadius: 1.5, bgcolor: 'background.neutral' }}>
              <Typography variant="h6" component="p">{value}</Typography>
              <Typography variant="caption" color="text.secondary">{label}</Typography>
            </Box>
          ))}
        </Box>
      </Stack>
    </SectionCard>
  );
}
