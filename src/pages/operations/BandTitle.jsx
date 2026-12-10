import { Box, Stack, Typography } from '@mui/material';
import { useWall } from '../../components/WallDensity';
import { WALL_LABEL_SX } from '../../components/common';
import { StatusPill } from '../../demo/ui';
import { useT } from '../../i18n/LanguageContext';

// The heading of one band of the page: Now, This period, Trend (audit H2).
export default function BandTitle({ title, live, detail, id, beside }) {
  const wall = useWall();
  const t = useT();
  return (
    <Stack direction={beside ? 'column' : 'row'} alignItems={beside ? 'flex-start' : 'center'} flexWrap="wrap" columnGap={1.5} rowGap={1} sx={{ mb: beside ? 0 : 1 }}>
      <Typography id={id} variant={wall ? 'wallLabel' : 'h6'} component="h2" sx={{ fontWeight: 700 }}>{t(title)}</Typography>
      {live && <StatusPill word="Live" sx={wall ? WALL_LABEL_SX : undefined} />}
      {detail && <Typography variant={wall ? 'wallBody' : 'body2'} color="text.secondary">{detail}</Typography>}
    </Stack>
  );
}

// A band whose title sits at its left on the wall (one screen at 1080p) and above it on desktop.
export function BandLayout({ title, children }) {
  const wall = useWall();
  if (!wall) return <>{title}{children}</>;
  return (
    <Box sx={{ display: 'grid', gridTemplateColumns: '200px minmax(0, 1fr)', gap: 3, alignItems: 'center' }}>
      {title}
      {children}
    </Box>
  );
}
