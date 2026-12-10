import { Box, Stack, Typography } from '@mui/material';
import { WALL_LABEL_SX } from '../../components/common';
import { StatusPill } from '../../demo/ui';
import { useT } from '../../i18n/LanguageContext';

// The heading of one band of the screen: Needs attention, Now, Every journey, Trend (audit H2).
export default function BandTitle({ title, live, detail, id, beside, action }) {
  const t = useT();
  return (
    <Stack direction={beside ? 'column' : 'row'} alignItems={beside ? 'flex-start' : 'center'} columnGap={1.5} rowGap={1} sx={{ mb: beside ? 0 : 1.5, minWidth: 0 }}>
      <Typography id={id} variant="wallLabel" component="h2" sx={{ fontWeight: 700 }} noWrap>{t(title)}</Typography>
      {live && <StatusPill word="Live" sx={WALL_LABEL_SX} />}
      {detail && <Typography variant="wallBody" color="text.secondary" noWrap={!beside} sx={{ minWidth: 0 }}>{detail}</Typography>}
      {action && <Box sx={{ ml: 'auto', flexShrink: 0 }}>{action}</Box>}
    </Stack>
  );
}

// A band whose title sits at its left, so the whole screen fits 1920×1080.
export function BandLayout({ title, children }) {
  return (
    <Box sx={{ display: 'grid', gridTemplateColumns: '200px minmax(0, 1fr)', gap: 3, alignItems: 'center' }}>
      {title}
      {children}
    </Box>
  );
}
