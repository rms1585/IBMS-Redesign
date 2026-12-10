import { Box, Stack, Typography } from '@mui/material';
import { useT } from '../../i18n/LanguageContext';

// Labelled horizontal bars, one per row, each with its figure at the end. Bars share one scale.
export default function BarList({ rows, labelWidth = 150 }) {
  const t = useT();
  const max = Math.max(...rows.map((r) => r.value), 1);
  return (
    <Stack gap={1}>
      {rows.map((r) => (
        <Box key={r.label} sx={{ display: 'grid', gridTemplateColumns: `${labelWidth}px minmax(0, 1fr) auto`, alignItems: 'center', gap: 1.5 }}>
          <Typography variant="body2" noWrap>{t(r.label)}</Typography>
          <Box aria-hidden sx={{ height: 10, borderRadius: 1, bgcolor: 'background.neutral' }}>
            <Box sx={{ width: `${(r.value / max) * 100}%`, height: '100%', borderRadius: 1, bgcolor: r.color ?? 'primary.main' }} />
          </Box>
          <Typography variant="subtitle2" sx={{ fontVariantNumeric: 'tabular-nums', textAlign: 'right', minWidth: 48 }}>{r.display ?? r.value}</Typography>
        </Box>
      ))}
    </Stack>
  );
}
