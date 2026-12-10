import { Box, Button, Card, Stack } from '@mui/material';
import { EmptyState } from '../../components/common';
import { ChevronLeftRoundedIcon } from '../../components/icons';
import { useT } from '../../i18n/LanguageContext';
import AttentionBand from './AttentionBand';
import JourneyOverview from './JourneyOverview';
import { fill, JOURNEYS, journeysOf } from './journeys';
import NowBand from './NowBand';
import { JourneyPicker, PeriodPicker } from './OperationsControls';
import TrendBand from './TrendBand';

// Under the top bar: the journey and period buttons, then Needs attention → Now → Every journey and Trend
// (audit H1, H2). Inside a journey, "Back to overview" is always on screen (audit I2).
export default function OperationsBands({ port, state, onOpen, backRef }) {
  const t = useT();
  const inJourney = state.journey !== 'all';
  return (
    <>
      <Stack direction="row" alignItems="center" gap={3}>
        {inJourney && (
          <Button
            ref={backRef}
            variant="contained"
            startIcon={<ChevronLeftRoundedIcon sx={{ fontSize: 32 }} />}
            onClick={() => state.setJourney('all')}
            sx={{ typography: 'wallLabel', height: 56, px: 3, borderRadius: '12px' }}
          >
            {t('Back to overview')}
          </Button>
        )}
        <JourneyPicker value={state.journey} journeys={journeysOf(port)} onChange={state.setJourney} />
        <Box sx={{ ml: 'auto' }}><PeriodPicker value={state.period} onChange={state.setPeriod} /></Box>
      </Stack>
      {inJourney ? (
        <Card sx={{ flex: 1, display: 'grid', placeItems: 'center' }}>
          <EmptyState
            title={fill(t('The {journey} view is being built'), { journey: t(JOURNEYS[state.journey].label) })}
            description={t('It follows the journey stage by stage. For now, the overview shows every journey.')}
            sx={{ '& .MuiTypography-subtitle1': { typography: 'wallLabel' }, '& .MuiTypography-body2': { typography: 'wallBody' } }}
          />
        </Card>
      ) : (
        <>
          <AttentionBand items={port.attention} onOpen={onOpen} />
          <NowBand live={port.live} onOpen={onOpen} />
          <Box sx={{ display: 'grid', gap: 3, flex: 1, minHeight: 0, gridTemplateColumns: 'minmax(0, 2.2fr) minmax(0, 1fr)' }}>
            <JourneyOverview port={port} period={state.period} onOpen={onOpen} />
            <TrendBand port={port} period={state.period} />
          </Box>
        </>
      )}
    </>
  );
}
