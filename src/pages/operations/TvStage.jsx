import { useEffect, useState } from 'react';
import { Box } from '@mui/material';

// The page is designed once, on a 1920×1080 canvas (a 55-inch TV at 1080p), and scaled to fit whatever screen
// shows it: 1.0 on the TV, about 0.75 on a 1440 laptop, 2.0 on a 4K screen. One design, no separate desktop version.
const WIDTH = 1920;
const HEIGHT = 1080;
const fit = () => Math.min(window.innerWidth / WIDTH, window.innerHeight / HEIGHT);

export default function TvStage({ children }) {
  const [scale, setScale] = useState(fit);
  useEffect(() => {
    const onResize = () => setScale(fit());
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);
  return (
    <Box sx={{ position: 'fixed', inset: 0, overflow: 'hidden', bgcolor: 'background.neutral' }}>
      <Box
        sx={{
          position: 'absolute', left: '50%', top: '50%', width: WIDTH, height: HEIGHT,
          transform: `translate(-50%, -50%) scale(${scale})`,
          display: 'flex', flexDirection: 'column',
        }}
      >
        {children}
      </Box>
    </Box>
  );
}
