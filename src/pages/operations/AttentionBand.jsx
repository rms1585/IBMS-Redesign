import { Box, ButtonBase, Card, Stack, Typography } from '@mui/material';
import { alpha, useTheme } from '@mui/material/styles';
import { WALL_LABEL_SX } from '../../components/common';
import { CheckCircleRoundedIcon, ChevronRightRoundedIcon } from '../../components/icons';
import { StatusPill } from '../../demo/ui';
import { muiColorOf } from '../../demo/status';
import { useT } from '../../i18n/LanguageContext';
import BandTitle, { BandLayout } from './BandTitle';
import { fill, JOURNEYS } from './journeys';

const MAX_ITEMS = 3;

// "Needs attention": up to three items, most serious first, each opening its journey (audit H1, H8, M-11).
// Each item is tinted in its status tone, with the word in a pill, so it never relies on colour alone.
export default function AttentionBand({ items, onOpen }) {
  const t = useT();
  const shown = items.slice(0, MAX_ITEMS);
  const more = items.length - shown.length;
  return (
    <Box component="section" aria-labelledby="attention-title">
      <BandLayout title={<BandTitle id="attention-title" title="Needs attention" beside detail={more > 0 ? fill(t('and {n} more in the journey views'), { n: more }) : null} />}>
        {shown.length === 0 ? <NothingNeedsAttention /> : (
          <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: `repeat(${MAX_ITEMS}, minmax(0, 1fr))` }}>
            {shown.map((item) => <AttentionItem key={item.id} item={item} onOpen={onOpen} />)}
          </Box>
        )}
      </BandLayout>
    </Box>
  );
}

function NothingNeedsAttention() {
  const t = useT();
  const theme = useTheme();
  return (
    <Card sx={{ p: 3, bgcolor: alpha(theme.palette.success.main, 0.08), boxShadow: 'none', border: `1px solid ${alpha(theme.palette.success.main, 0.24)}` }}>
      <Stack direction="row" alignItems="center" gap={2}>
        <CheckCircleRoundedIcon color="success" sx={{ fontSize: 40 }} />
        <Typography variant="wallLabel" component="p">{t('Nothing needs attention')}</Typography>
        <Typography variant="wallBody" color="text.secondary">{t('No holds, stops or slow stages right now.')}</Typography>
      </Stack>
    </Card>
  );
}

function AttentionItem({ item, onOpen }) {
  const t = useT();
  const theme = useTheme();
  const tone = theme.palette[muiColorOf(item.word)];
  const sentence = fill(t(item.text.key), Object.fromEntries(Object.entries(item.text.vars).map(([k, v]) => [k, typeof v === 'string' ? t(v) : v])));
  const journey = t(JOURNEYS[item.journey].label);
  const figure = `${item.figure.value} ${t(item.figure.unit)}`;
  return (
    <Card sx={{ overflow: 'visible', boxShadow: 'none', bgcolor: alpha(tone.main, 0.1), border: `1px solid ${alpha(tone.main, 0.32)}`, borderLeft: `8px solid ${tone.main}` }}>
      <ButtonBase
        onClick={() => onOpen(item.journey)}
        aria-label={`${t(item.word)}. ${sentence} ${fill(t('Open {journey}'), { journey })}.`}
        sx={{ width: '100%', height: '100%', px: 2.5, py: 1.5, gap: 0.5, borderRadius: 'inherit', flexDirection: 'column', alignItems: 'stretch', justifyContent: 'flex-start', textAlign: 'left', '&:hover': { bgcolor: alpha(tone.main, 0.08) } }}
      >
        <Stack direction="row" alignItems="center" justifyContent="space-between" gap={2}>
          <StatusPill word={item.word} sx={WALL_LABEL_SX} />
          <Stack direction="row" alignItems="center" gap={0.5}>
            <Typography variant="wallTitle" component="p" sx={{ whiteSpace: 'nowrap' }}>{figure}</Typography>
            <ChevronRightRoundedIcon sx={{ color: 'text.secondary', fontSize: 32 }} />
          </Stack>
        </Stack>
        <Typography variant="wallBody" component="p">{sentence}</Typography>
      </ButtonBase>
    </Card>
  );
}
