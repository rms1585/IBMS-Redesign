import { Box, Stack, Typography } from '@mui/material';
import { ChevronRightRoundedIcon } from '../../components/icons';
import { formatCount } from '../../demo/format';
import { StatusPill } from '../../demo/ui';
import { useT } from '../../i18n/LanguageContext';
import { fill } from './journeys';
import UsualBar from './UsualBar';

const SLOW_AT = 10;

// One stage of a journey: how many are there now (big), minutes per truck against usual (bar, tick = usual),
// and what was done in the period (last line). `kind`: 'stage' (in the port), 'outside' (beyond the port,
// dashed) or 'other' (an exception or another agency's step, grey).
// `accent` is the journey's palette colour for the stage's top edge (Rail draws in violet; the rest in green).
export default function StageCard({ number, name, status, now, nowText, mins, usual, done, kind = 'stage', accent = 'primary' }) {
  const t = useT();
  const over = mins == null ? 0 : mins - usual;
  const slow = kind === 'stage' && over >= SLOW_AT;
  return (
    <Box
      sx={(th) => ({
        height: '100%', minWidth: 0, p: 1.25, borderRadius: 1.5, display: 'flex', flexDirection: 'column', gap: 0.5,
        bgcolor: kind === 'stage' ? 'background.paper' : 'background.neutral',
        border: `1px ${kind === 'outside' ? 'dashed' : 'solid'} ${th.palette.divider}`,
        borderTop: `3px solid ${slow ? th.palette.warning.main : kind === 'stage' ? th.palette[accent].main : th.palette.divider}`,
      })}
    >
      {/* In a narrow card the status drops under the name, and a long name breaks, so nothing leaves the card. */}
      <Stack direction="row" flexWrap="wrap" alignItems="center" justifyContent="space-between" gap={0.75} sx={{ minHeight: 24 }}>
        <Stack direction="row" alignItems="center" gap={0.75} sx={{ minWidth: 0, maxWidth: '100%' }}>
          {number && (
            <Box sx={{ width: 20, height: 20, borderRadius: '50%', display: 'grid', placeItems: 'center', bgcolor: 'background.neutral', typography: 'caption', fontWeight: 700, flexShrink: 0 }}>{number}</Box>
          )}
          <Typography variant="subtitle2" sx={{ minWidth: 0, lineHeight: 1.3, overflowWrap: 'anywhere', hyphens: 'auto' }}>{t(name)}</Typography>
        </Stack>
        {status && <StatusPill word={status} />}
      </Stack>
      {now != null && (
        <Stack direction="row" alignItems="baseline" gap={0.75}>
          <Typography variant="h5" component="p" sx={{ fontWeight: 700, fontVariantNumeric: 'tabular-nums' }}>{formatCount(now)}</Typography>
          <Typography variant="body2" color="text.secondary">{nowText}</Typography>
        </Stack>
      )}
      {mins != null && (
        <Box>
          <UsualBar mins={mins} usual={usual} slowAt={SLOW_AT} />
          {/* "usual" drops to a line of its own in a narrow card, so the text never runs past the card's edge. */}
          <Stack direction="row" flexWrap="wrap" justifyContent="space-between" columnGap={1} sx={{ typography: 'caption', color: 'text.secondary', '& > span': { whiteSpace: 'nowrap' } }}>
            <span>
              <Box component="span" sx={{ color: 'text.primary', fontWeight: 600 }}>{fill(t('{n} min'), { n: mins })}</Box>
              {' '}<Box component="span" sx={{ color: slow ? 'warning.text' : 'text.secondary', fontWeight: slow ? 600 : 400 }}>{over === 0 ? '±0' : `${over > 0 ? '+' : '−'}${Math.abs(over)}`}</Box>
            </span>
            <span>{fill(t('usual {n}'), { n: usual })}</span>
          </Stack>
        </Box>
      )}
      {done && <Typography variant="caption" color="text.secondary" component="div">{done}</Typography>}
    </Box>
  );
}

// The arrow between two stages.
export function FlowArrow() {
  return (
    <Box aria-hidden sx={{ display: 'grid', placeItems: 'center', color: 'text.disabled', '& svg': { fontSize: 16 } }}>
      <ChevronRightRoundedIcon />
    </Box>
  );
}

// A bold figure inside a stage's last line.
export function B({ children }) {
  return <Box component="span" sx={{ color: 'text.primary', fontWeight: 600 }}>{children}</Box>;
}
