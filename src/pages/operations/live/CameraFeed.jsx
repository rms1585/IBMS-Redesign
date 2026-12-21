import { Box, Button, Stack, Typography } from '@mui/material';
import { useTheme } from '@mui/material/styles';
import { useT } from '../../../i18n/LanguageContext';
import { say } from '../../../live/wording';

const CLIPS = { gate: 'gate-demo', weighbridge: 'weighbridge-side-demo', deck: 'weighbridge-demo' };
// The deck recording has no still of its own, so it shows the first frame instead.
const POSTERS = { gate: 'gate-demo.jpg', weighbridge: 'weighbridge-side-demo.jpg' };
const KIND_NOTES = { gate: 'Plate camera, demonstration recording', weighbridge: 'Side camera, demonstration recording', deck: 'Deck camera, demonstration recording' };
// Matches STACKED_BELOW in LiveMapView: above it the map and the camera column sit side by side.
const SIDE_BY_SIDE = '@container (min-width: 720px)';
const media = (name) => `${import.meta.env.BASE_URL}media/${name}`;

// One of the application's own cameras, played from a demonstration recording. It starts by itself on a desk; on the
// TV, and for anyone who asked for less motion, it waits for Play. With `fill`, the feed fills its cell in the Live
// map's camera column, the picture cropped to fit, under just its name; where the layout is stacked (the same width
// rule as the map's layout) it keeps 16:9.
export default function CameraFeed({ camera, onShow, fill = false }) {
  const t = useT();
  const { tv } = useTheme();
  const plays = !tv && !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const name = say(t, camera.name);
  return (
    <Box component="figure" sx={{ m: 0, ...(fill && { [SIDE_BY_SIDE]: { minHeight: 0, display: 'flex', flexDirection: 'column' } }) }}>
      <Box
        component="video" src={media(`${CLIPS[camera.kind]}.mp4`)} poster={POSTERS[camera.kind] && media(POSTERS[camera.kind])} preload="metadata" autoPlay={plays} muted loop playsInline controls
        aria-label={say(t, ['Camera: {name}', { name }])}
        sx={{ display: 'block', width: '100%', aspectRatio: '16 / 9', objectFit: 'cover', borderRadius: 1, bgcolor: 'grey.900', ...(fill && { [SIDE_BY_SIDE]: { aspectRatio: 'auto', flex: 1, minHeight: 0 } }) }}
      />
      {fill ? (
        // The camera column shows only the name (product owner, 2026-12-21); the camera's own panel has the rest.
        <Typography component="figcaption" variant="subtitle2" noWrap sx={{ mt: 0.5, flexShrink: 0 }}>{name}</Typography>
      ) : (
        <Stack component="figcaption" direction="row" justifyContent="space-between" alignItems="center" gap={1} sx={{ mt: 0.5 }}>
          <Box sx={{ minWidth: 0 }}>
            <Typography variant="subtitle2" noWrap>{name}</Typography>
            <Typography variant="caption" color="text.secondary" noWrap component="p">{t(KIND_NOTES[camera.kind])}</Typography>
          </Box>
          <Button size="small" onClick={onShow}>{t('Show on map')}</Button>
        </Stack>
      )}
    </Box>
  );
}
