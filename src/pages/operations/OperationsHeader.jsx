import { Box, Button, Stack, Typography } from '@mui/material';
import { useWall } from '../../components/WallDensity';
import { WALL_LABEL_SX } from '../../components/common';
import { ChevronLeftRoundedIcon } from '../../components/icons';
import { bangladeshClock, clockLabel, dayLabel } from '../../data/portOperations';
import { StatusPill } from '../../demo/ui';
import { useT } from '../../i18n/LanguageContext';
import { fill, JOURNEYS, journeysOf, PERIODS } from './journeys';
import { JourneyPicker, PeriodPicker, PortPicker } from './OperationsControls';

// Where you are and how fresh the figures are, then the pickers (audit I2, T5). "Back to overview" is always on screen inside a journey.
export default function OperationsHeader({ port, state, updatedAt, now, tools, backRef }) {
  const wall = useWall();
  const t = useT();
  // The port buttons share the top row, so the journey and period pickers fit one row below.
  const ports = state.canPickPort && <PortPicker value={state.port} onChange={state.setPort} />;
  const view = `${t(JOURNEYS[state.journey]?.label ?? '')} · ${t(PERIODS[state.period].name)}`;
  return (
    <Stack gap={wall ? 2 : 2}>
      <Stack direction="row" alignItems="center" flexWrap="wrap" gap={wall ? 3 : 2}>
        {state.journey !== 'all' && (
          <Button
            ref={backRef}
            variant="contained"
            color="inherit"
            size="large"
            startIcon={<ChevronLeftRoundedIcon sx={wall ? { fontSize: 32 } : undefined} />}
            onClick={() => state.setJourney('all')}
            sx={wall ? { typography: 'wallLabel', height: 'auto', minHeight: (th) => th.wall.target, px: 3, borderRadius: '12px' } : undefined}
          >
            {t('Back to overview')}
          </Button>
        )}
        <Box sx={{ minWidth: 0, flex: '1 1 320px' }}>
          <Typography variant={wall ? 'wallTitle' : 'h5'} component={wall ? 'h1' : 'p'} noWrap>{port.name}</Typography>
          <Typography variant={wall ? 'wallBody' : 'body2'} color="text.secondary">{view}</Typography>
        </Box>
        <Stack direction="row" alignItems="center" gap={wall ? 3 : 2} sx={{ ml: 'auto' }}>
          {ports}
          <Stack alignItems="flex-end">
            <Stack direction="row" alignItems="center" gap={1}>
              <StatusPill word="Live" sx={wall ? WALL_LABEL_SX : undefined} />
              <Typography variant={wall ? 'wallBody' : 'body2'} color="text.secondary" sx={{ whiteSpace: 'nowrap' }}>{fill(t('Updated {at}'), { at: clockLabel(updatedAt) })}</Typography>
            </Stack>
            <Typography variant={wall ? 'wallBody' : 'body2'} color="text.secondary" sx={{ whiteSpace: 'nowrap' }}>{dayLabel(bangladeshClock(now).date)}</Typography>
          </Stack>
          {wall && <Typography variant="wallTitle" component="p" aria-label={fill(t('Time {at}'), { at: clockLabel(now) })} sx={{ fontVariantNumeric: 'tabular-nums' }}>{clockLabel(now)}</Typography>}
          {tools}
        </Stack>
      </Stack>
      <Stack direction="row" alignItems="center" flexWrap="wrap" gap={wall ? 3 : 2}>
        <JourneyPicker value={state.journey} journeys={journeysOf(port)} onChange={state.setJourney} />
        <Box sx={{ flex: 1 }} />
        <PeriodPicker value={state.period} onChange={state.setPeriod} />
      </Stack>
    </Stack>
  );
}
