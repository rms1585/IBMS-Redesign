import { Box, ButtonBase, Card, Stack, Typography } from '@mui/material';
import { alpha, useTheme } from '@mui/material/styles';
import { useWall } from '../../components/WallDensity';
import { WALL_LABEL_SX } from '../../components/common';
import { CheckCircleRoundedIcon, ChevronRightRoundedIcon } from '../../components/icons';
import { StatusPill } from '../../demo/ui';
import { muiColorOf } from '../../demo/status';
import { useT } from '../../i18n/LanguageContext';
import { fill, JOURNEYS } from './journeys';
import BandTitle, { BandLayout } from './BandTitle';

const MAX_ITEMS = 3;

// "Needs attention": up to three items, most serious first, each opening its journey (audit H1, H8, M-11).
export default function AttentionBand({ items, onOpen }) {
  const wall = useWall();
  const t = useT();
  const shown = items.slice(0, MAX_ITEMS);
  const more = items.length - shown.length;
  return (
    <Box component="section" aria-labelledby="attention-title">
      <BandLayout title={<BandTitle id="attention-title" title="Needs attention" beside={wall} detail={more > 0 ? fill(t('and {n} more in the journey views'), { n: more }) : null} />}>
      {shown.length === 0 ? <NothingNeedsAttention /> : (
        <Box sx={{ display: 'grid', gap: wall ? 2 : 1.5, gridTemplateColumns: { xs: '1fr', md: `repeat(${MAX_ITEMS}, minmax(0, 1fr))` } }}>
          {shown.map((item) => <AttentionItem key={item.id} item={item} onOpen={onOpen} />)}
        </Box>
      )}
      </BandLayout>
    </Box>
  );
}

function NothingNeedsAttention() {
  const wall = useWall();
  const t = useT();
  return (
    <Card sx={{ p: wall ? 3 : 2, flex: 1 }}>
      <Stack direction="row" alignItems="center" gap={1.5}>
        <CheckCircleRoundedIcon color="success" sx={wall ? { fontSize: 40 } : undefined} />
        <Typography variant={wall ? 'wallLabel' : 'subtitle1'} component="p">{t('Nothing needs attention')}</Typography>
        <Typography variant={wall ? 'wallBody' : 'body2'} color="text.secondary">{t('No holds, stops or slow stages right now.')}</Typography>
      </Stack>
    </Card>
  );
}

function AttentionItem({ item, onOpen }) {
  const wall = useWall();
  const t = useT();
  const theme = useTheme();
  const tone = theme.palette[muiColorOf(item.word)];
  const sentence = fill(t(item.text.key), Object.fromEntries(Object.entries(item.text.vars).map(([k, v]) => [k, typeof v === 'string' ? t(v) : v])));
  const journey = t(JOURNEYS[item.journey].label);
  const figure = `${item.figure.value} ${t(item.figure.unit)}`;
  return (
    <Card sx={{ overflow: 'visible', borderLeft: `${wall ? 8 : 4}px solid ${tone.main}` }}>
      <ButtonBase
        onClick={() => onOpen(item.journey)}
        aria-label={`${t(item.word)}. ${sentence} ${fill(t('Open {journey}'), { journey })}.`}
        sx={{ width: '100%', height: '100%', p: 2, gap: 1, borderRadius: 'inherit', flexDirection: 'column', alignItems: 'stretch', justifyContent: 'flex-start', textAlign: 'left', '&:hover': { bgcolor: alpha(tone.main, 0.06) } }}
      >
        <Stack direction="row" alignItems="center" justifyContent="space-between" gap={2}>
          <StatusPill word={item.word} sx={wall ? WALL_LABEL_SX : undefined} />
          <Stack direction="row" alignItems="center" gap={0.5}>
            <Typography variant={wall ? 'wallTitle' : 'h5'} component="p" sx={{ whiteSpace: 'nowrap' }}>{figure}</Typography>
            <ChevronRightRoundedIcon sx={{ color: 'text.secondary' }} fontSize={wall ? 'large' : 'medium'} />
          </Stack>
        </Stack>
        <Typography variant={wall ? 'wallBody' : 'body2'} component="p">{sentence}</Typography>
      </ButtonBase>
    </Card>
  );
}
