import { Box, Grid2 as Grid, Typography } from '@mui/material';
import { useTheme } from '@mui/material/styles';
import { SectionCard } from '../../components/common';
import { useT } from '../../i18n/LanguageContext';
import { changeText, fill, PERIODS } from './journeys';

// The row of six headline cards at the top of a journey view: 2 across on a tablet, 3 on a laptop, 6 on a wide screen.
// On the TV (theme.tv) the gaps between the blocks are tighter, so a journey fits one screen.
export const useGap = () => (useTheme().tv ? 2 : 3);

export function StatRow({ children }) {
  const gap = useGap();
  return (
    <Grid container spacing={2} sx={{ mb: gap }}>
      {children.filter(Boolean).map((card, i) => <Grid key={i} size={{ xs: 12, sm: 6, md: 4, xl: 2 }}>{card}</Grid>)}
    </Grid>
  );
}

// The journey's stages, left to right. The card grows with its content and never scrolls on its own: the page
// is the only scroll (product owner, 2026-12-10).
export function FlowCard({ title, subheader, children }) {
  const gap = useGap();
  return (
    <SectionCard title={title} subheader={subheader} sx={{ mb: gap }} contentSx={{ px: 3, pb: gap }}>
      {children}
    </SectionCard>
  );
}

// The three cards under the flow: a chart, a live or reconciliation card, and the charges. Below 1,536px the
// charges take a row of their own, so no card is squeezed.
export function LowRow({ children }) {
  const gap = useGap();
  return (
    <Grid container spacing={gap}>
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
