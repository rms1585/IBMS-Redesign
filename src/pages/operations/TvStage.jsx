import { useEffect, useState } from 'react';
import { Box } from '@mui/material';

// The page is laid out once on a fixed canvas and scaled to fill whatever screen shows it, keeping its shape.
// The TV screen uses a 1920×1080 canvas: the desktop design at its own size on a 1080p TV.
export default function TvStage({ width, height, children }) {
  const fit = () => Math.min(window.innerWidth / width, window.innerHeight / height);
  const [scale, setScale] = useState(fit);
  useEffect(() => {
    const onResize = () => setScale(Math.min(window.innerWidth / width, window.innerHeight / height));
    onResize();
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [width, height]);
  return (
    <Box sx={{ position: 'fixed', inset: 0, overflow: 'hidden', bgcolor: 'background.neutral' }}>
      <Box
        sx={{
          position: 'absolute', left: '50%', top: '50%', width, height,
          transform: `translate(-50%, -50%) scale(${scale})`,
          display: 'flex', flexDirection: 'column',
        }}
      >
        {children}
      </Box>
    </Box>
  );
}
