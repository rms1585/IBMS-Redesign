import { Box, Button, Stack, Typography } from '@mui/material';
import { useTheme } from '@mui/material/styles';
import { useT } from '../../../i18n/LanguageContext';
import { say } from '../../../live/wording';

const CLIPS = { gate: 'gate-demo', weighbridge: 'weighbridge-side-demo' };
const media = (name) => `${import.meta.env.BASE_URL}media/${name}`;

// One of the application's own cameras, played from a demonstration recording. It starts by itself on a desk; on the
// TV, and for anyone who asked for less motion, it waits for Play. With `fill`, the feeds share the height they are
// given (the Live map's Cameras tab) and the picture is cropped to fit, so the list never scrolls; on phones it keeps 16:9.
export default function CameraFeed({ camera, onShow, fill = false }) {
  const t = useT();
  const { tv } = useTheme();
  const plays = !tv && !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const name = say(t, camera.name);
  return (
    <Box component="figure" sx={{ m: 0, ...(fill && { flex: { md: 1 }, minHeight: { md: 0 }, display: 'flex', flexDirection: 'column' }) }}>
      <Box
        component="video" src={media(`${CLIPS[camera.kind]}.mp4`)} poster={media(`${CLIPS[camera.kind]}.jpg`)} autoPlay={plays} muted loop playsInline controls
        aria-label={say(t, ['Camera: {name}', { name }])}
        sx={{ display: 'block', width: '100%', aspectRatio: fill ? { xs: '16 / 9', md: 'auto' } : '16 / 9', objectFit: 'cover', borderRadius: 1, bgcolor: 'grey.900', ...(fill && { flex: { md: 1 }, minHeight: { md: 0 } }) }}
      />
      <Stack component="figcaption" direction="row" justifyContent="space-between" alignItems="center" gap={1} sx={{ mt: 0.5, flexShrink: 0 }}>
        <Box sx={{ minWidth: 0 }}>
          <Typography variant="subtitle2" noWrap>{name}</Typography>
          <Typography variant="caption" color="text.secondary" noWrap component="p">{t(camera.kind === 'gate' ? 'Plate camera, demonstration recording' : 'Side camera, demonstration recording')}</Typography>
        </Box>
        <Button size="small" onClick={onShow}>{t('Show on map')}</Button>
      </Stack>
    </Box>
  );
}
