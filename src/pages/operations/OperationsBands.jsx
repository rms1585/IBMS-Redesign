import { Box, Card } from '@mui/material';
import { EmptyState } from '../../components/common';
import { useWall } from '../../components/WallDensity';
import { useT } from '../../i18n/LanguageContext';
import AttentionBand from './AttentionBand';
import JourneyOverview from './JourneyOverview';
import { fill, JOURNEYS } from './journeys';
import NowBand from './NowBand';
import TrendBand from './TrendBand';

// The page under the header: Needs attention, then Now → this period against usual → Trend (audit H1, H2).
// Wall and desktop share it; the wall only changes sizes.
export default function OperationsBands({ port, period, journey, onOpen }) {
  const wall = useWall();
  const t = useT();
  if (journey !== 'all') {
    return (
      <Card>
        <EmptyState title={fill(t('The {journey} view is being built'), { journey: t(JOURNEYS[journey].label) })} description={t('It follows the journey stage by stage. For now, the overview shows every journey.')} />
      </Card>
    );
  }
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: wall ? 2 : 3, flex: 1, minHeight: 0 }}>
      <AttentionBand items={port.attention} onOpen={onOpen} />
      <NowBand live={port.live} onOpen={onOpen} />
      {/* The wall puts the table and the trend side by side to fit one screen; desktop stacks them. */}
      <Box sx={{ display: 'grid', gap: 3, flex: 1, minHeight: 0, gridTemplateColumns: wall ? 'minmax(0, 2.2fr) minmax(0, 1fr)' : '1fr' }}>
        <JourneyOverview port={port} period={period} onOpen={onOpen} />
        <TrendBand port={port} period={period} />
      </Box>
    </Box>
  );
}
