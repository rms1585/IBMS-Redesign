import { Box, Button, Stack, Typography } from '@mui/material';
import { useTheme } from '@mui/material/styles';
import { useT } from '../../../i18n/LanguageContext';
import { say } from '../../../live/wording';

const CLIPS = { gate: 'gate-demo', weighbridge: 'weighbridge-side-demo' };
const media = (name) => `${import.meta.env.BASE_URL}media/${name}`;

// One of the application's own cameras, played from a demonstration recording. It starts by itself on a desk; on the
// TV, and for anyone who asked for less motion, it waits for Play.
export default function CameraFeed({ camera, onShow }) {
  const t = useT();
  const { tv } = useTheme();
  const plays = !tv && !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const name = say(t, camera.name);
  return (
    <Box component="figure" sx={{ m: 0 }}>
      <Box
        component="video" src={media(`${CLIPS[camera.kind]}.mp4`)} poster={media(`${CLIPS[camera.kind]}.jpg`)} autoPlay={plays} muted loop playsInline controls
        aria-label={say(t, ['Camera: {name}', { name }])}
        sx={{ display: 'block', width: '100%', aspectRatio: '16 / 9', objectFit: 'cover', borderRadius: 1, bgcolor: 'grey.900' }}
      />
      <Stack component="figcaption" direction="row" justifyContent="space-between" alignItems="center" gap={1} sx={{ mt: 0.5 }}>
        <Box>
          <Typography variant="subtitle2">{name}</Typography>
          <Typography variant="caption" color="text.secondary">{t(camera.kind === 'gate' ? 'Plate camera, demonstration recording' : 'Side camera, demonstration recording')}</Typography>
        </Box>
        <Button size="small" onClick={onShow}>{t('Show on map')}</Button>
      </Stack>
    </Box>
  );
}
