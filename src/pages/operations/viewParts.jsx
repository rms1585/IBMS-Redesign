import { Box, Grid2 as Grid, Typography } from '@mui/material';
import { SectionCard } from '../../components/common';
import { useT } from '../../i18n/LanguageContext';
import { changeText, fill, PERIODS } from './journeys';

// The row of six headline cards at the top of a journey view: 2 across on a tablet, 3 on a laptop, 6 on a wide screen.
export function StatRow({ children }) {
  return (
    <Grid container spacing={2} sx={{ mb: 3 }}>
      {children.filter(Boolean).map((card, i) => <Grid key={i} size={{ xs: 12, sm: 6, md: 4, xl: 2 }}>{card}</Grid>)}
    </Grid>
  );
}

// The journey's stages, left to right. Below about 1,000px the flow keeps its shape and scrolls sideways.
export function FlowCard({ title, subheader, children }) {
  return (
    <SectionCard title={title} subheader={subheader} sx={{ mb: 3 }} contentSx={{ px: 3, pb: 3 }}>
      <Box sx={{ overflowX: 'auto', mx: -3, px: 3, pb: 0.5 }}>
        <Box sx={{ minWidth: 960 }}>{children}</Box>
      </Box>
    </SectionCard>
  );
}

// The three cards under the flow: a chart, a live or reconciliation card, and the charges. Below 1,536px the
// charges take a row of their own, so no card is squeezed.
export function LowRow({ children }) {
  return (
    <Grid container spacing={3}>
      {children.filter(Boolean).map((card, i, all) => (
        <Grid key={i} size={i === all.length - 1 ? { xs: 12, xl: 4 } : { xs: 12, md: 6, xl: 4 }}>{card}</Grid>
      ))}
    </Grid>
  );
}

// "+4%" against the comparison named in the page header (audit H4), or a plain note when there is none.
export function useCompare() {
  const t = useT();
  return (cur, prev) => {
    if (!prev) return cur ? t('none in the comparison period') : t('no change');
    return t(changeText(cur, prev));
  };
}

// "+15 min slower than usual" or "about usual".
export function useAgainstUsual() {
  const t = useT();
  return (mins, usual) => {
    const d = mins - usual;
    if (Math.abs(d) < 5) return t('about usual');
    return fill(t(d > 0 ? '{n} min slower than usual' : '{n} min faster than usual'), { n: Math.abs(d) });
  };
}

// A short label of a part of a lane: a bold heading with a plain-language line under it.
export function LaneLabel({ title, text }) {
  const t = useT();
  return (
    <Box sx={{ minWidth: 0 }}>
      <Typography variant="subtitle2">{t(title)}</Typography>
      <Typography variant="caption" color="text.secondary">{t(text)}</Typography>
    </Box>
  );
}

export const periodWord = (t, period) => t(PERIODS[period].name);
