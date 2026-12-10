import { Box, Card, Stack, Typography } from '@mui/material';
import { StatusPill } from '../../demo/ui';
import { useT } from '../../i18n/LanguageContext';

// One headline figure of a journey view (the figure shrinks to fit a narrow card rather than being cut off): title, the figure, how it compares, and what it is made of as a split
// bar with a key (the wireframe's KPI cards). `parts` colours are theme colours; the key always names each part.
export default function StatCard({ title, live, value, compare, parts = [], footer, children }) {
  const t = useT();
  const total = parts.reduce((sum, p) => sum + p.value, 0) || 1;
  return (
    <Card sx={{ p: 2.5, height: '100%', display: 'flex', flexDirection: 'column', containerType: 'inline-size' }}>
      <Stack direction="row" alignItems="center" gap={1} sx={{ minHeight: 24 }}>
        <Typography variant="subtitle2" color="text.secondary">{t(title)}</Typography>
        {live && <StatusPill word="Live" />}
      </Stack>
      <Typography variant="h4" component="p" sx={{ mt: 1, fontWeight: 700, fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap', fontSize: 'min(2rem, 11cqi)' }}>{value}</Typography>
      {compare && <Typography variant="body2" color="text.secondary" sx={{ mt: 0.25 }}>{compare}</Typography>}
      <Box sx={{ flex: 1 }} />
      {children}
      {parts.length > 0 && (
        <>
          <Stack direction="row" gap="2px" aria-hidden sx={{ height: 6, mt: 1.5, borderRadius: 3, overflow: 'hidden', bgcolor: 'background.neutral' }}>
            {parts.map((p, i) => <Box key={i} sx={{ width: `${(p.value / total) * 100}%`, bgcolor: p.color }} />)}
          </Stack>
          <Stack direction="row" flexWrap="wrap" columnGap={1.5} rowGap={0.25} sx={{ mt: 1 }}>
            {parts.filter((p) => p.label).map((p) => (
              <Stack key={p.label} direction="row" alignItems="center" gap={0.75}>
                <Box sx={{ width: 8, height: 8, borderRadius: '2px', bgcolor: p.color, flexShrink: 0 }} />
                <Typography variant="caption" color="text.secondary">
                  <Box component="span" sx={{ color: 'text.primary', fontWeight: 600 }}>{p.display ?? p.value.toLocaleString('en-US')}</Box> {t(p.label)}
                </Typography>
              </Stack>
            ))}
          </Stack>
        </>
      )}
      {footer && <Typography variant="caption" color="text.secondary" sx={{ mt: 1 }}>{footer}</Typography>}
    </Card>
  );
}
