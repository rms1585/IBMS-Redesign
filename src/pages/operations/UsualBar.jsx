import { Box } from '@mui/material';

// How long something took against its usual time: the bar is the time, the tick marks usual.
// Amber from `slowAt` minutes over usual; otherwise the brand green.
export default function UsualBar({ mins, usual, slowAt = 5, height = 6 }) {
  const scale = Math.max(mins, usual) * 1.15 || 1;
  const slow = mins - usual >= slowAt;
  return (
    <Box aria-hidden sx={{ position: 'relative', height, my: 0.75, borderRadius: height / 2, bgcolor: 'background.neutral' }}>
      <Box sx={{ width: `${Math.min(100, (mins / scale) * 100)}%`, height: '100%', borderRadius: height / 2, bgcolor: slow ? 'warning.main' : 'primary.main' }} />
      <Box sx={{ position: 'absolute', top: -3, bottom: -3, left: `${(usual / scale) * 100}%`, width: 2, bgcolor: 'text.primary' }} />
    </Box>
  );
}
