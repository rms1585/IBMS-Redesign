import { Box, ButtonBase, Card, Stack, Typography } from '@mui/material';
import { alpha, useTheme } from '@mui/material/styles';
import { CheckCircleRoundedIcon, ChevronRightRoundedIcon } from '../../components/icons';
import { muiColorOf } from '../../demo/status';
import { StatusPill } from '../../demo/ui';
import { useT } from '../../i18n/LanguageContext';
import { attentionSentence, fill, JOURNEYS } from './journeys';

const MAX_ITEMS = 3;

// "Needs attention": up to three items, most serious first, each opening its journey (audit H1, H8, M-11).
// The status word is always in a pill, so the tint is never the only signal.
export default function AttentionStrip({ items, onOpen }) {
  const t = useT();
  const shown = items.slice(0, MAX_ITEMS);
  const more = items.length - shown.length;
  return (
    <Box component="section" aria-labelledby="attention-title" sx={{ mb: 3 }}>
      <Stack direction="row" alignItems="baseline" gap={1} sx={{ mb: 1.5 }}>
        <Typography id="attention-title" variant="h6" component="h2">{t('Needs attention')}</Typography>
        {more > 0 && <Typography variant="body2" color="text.secondary">{fill(t('and {n} more in the journey views'), { n: more })}</Typography>}
      </Stack>
      {shown.length === 0 ? <NothingNeedsAttention /> : (
        <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr', md: `repeat(${MAX_ITEMS}, minmax(0, 1fr))` } }}>
          {shown.map((item) => <AttentionItem key={item.id} item={item} onOpen={onOpen} />)}
        </Box>
      )}
    </Box>
  );
}

function NothingNeedsAttention() {
  const t = useT();
  return (
    <Card sx={{ px: 2.5, py: 2 }}>
      <Stack direction="row" alignItems="center" gap={1.5}>
        <CheckCircleRoundedIcon color="success" />
        <Typography variant="subtitle2">{t('Nothing needs attention')}</Typography>
        <Typography variant="body2" color="text.secondary">{t('No holds, stops or slow stages right now.')}</Typography>
      </Stack>
    </Card>
  );
}

function AttentionItem({ item, onOpen }) {
  const t = useT();
  const theme = useTheme();
  const tone = theme.palette[muiColorOf(item.word)];
  const sentence = attentionSentence(item, t);
  const journey = t(JOURNEYS[item.journey].label);
  return (
    <Card sx={{ borderLeft: `4px solid ${tone.main}` }}>
      <ButtonBase
        onClick={() => onOpen(item.journey)}
        aria-label={`${t(item.word)}. ${sentence} ${fill(t('Open {journey}'), { journey })}.`}
        sx={{ width: '100%', height: '100%', px: 2.5, py: 2, gap: 0.75, flexDirection: 'column', alignItems: 'stretch', justifyContent: 'flex-start', textAlign: 'left', '&:hover': { bgcolor: alpha(tone.main, 0.04) } }}
      >
        <Stack direction="row" alignItems="center" justifyContent="space-between" gap={1.5}>
          <StatusPill word={item.word} />
          <Stack direction="row" alignItems="center" gap={0.25}>
            <Typography variant="h6" component="p" sx={{ whiteSpace: 'nowrap' }}>{`${item.figure.value} ${t(item.figure.unit)}`}</Typography>
            <ChevronRightRoundedIcon fontSize="small" sx={{ color: 'text.secondary' }} />
          </Stack>
        </Stack>
        <Typography variant="body2" color="text.secondary">{sentence}</Typography>
      </ButtonBase>
    </Card>
  );
}
