import { Box, Button, IconButton, Stack, Tooltip, Typography } from '@mui/material';
import { useTheme } from '@mui/material/styles';
import { useT } from '../../../i18n/LanguageContext';
import { say } from '../../../live/wording';
import { LocationOnRoundedIcon } from '../../../components/icons';

const CLIPS = { gate: 'gate-demo', weighbridge: 'weighbridge-side-demo', deck: 'weighbridge-demo' };
// The deck recording has no still of its own, so it shows the first frame instead.
const POSTERS = { gate: 'gate-demo.jpg', weighbridge: 'weighbridge-side-demo.jpg' };
const KIND_NOTES = { gate: 'Plate camera, demonstration recording', weighbridge: 'Side camera, demonstration recording', deck: 'Deck camera, demonstration recording' };
const media = (name) => `${import.meta.env.BASE_URL}media/${name}`;

// One of the application's own cameras, played from a demonstration recording. It starts by itself on a desk; on the
// TV, and for anyone who asked for less motion, it waits for Play. With `fill`, the feeds fill their grid cell (the
// Live map's Cameras tab, two by two) and the picture is cropped to fit, so the list never scrolls; on phones it keeps 16:9.
export default function CameraFeed({ camera, onShow, fill = false }) {
  const t = useT();
  const { tv } = useTheme();
  const plays = !tv && !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const name = say(t, camera.name);
  return (
    <Box component="figure" sx={{ m: 0, ...(fill && { flex: { md: 1 }, minHeight: { md: 0 }, display: 'flex', flexDirection: 'column' }) }}>
      <Box
        component="video" src={media(`${CLIPS[camera.kind]}.mp4`)} poster={POSTERS[camera.kind] && media(POSTERS[camera.kind])} preload="metadata" autoPlay={plays} muted loop playsInline controls
        aria-label={say(t, ['Camera: {name}', { name }])}
        sx={{ display: 'block', width: '100%', aspectRatio: fill ? { xs: '16 / 9', md: 'auto' } : '16 / 9', objectFit: 'cover', borderRadius: 1, bgcolor: 'grey.900', ...(fill && { flex: { md: 1 }, minHeight: { md: 0 } }) }}
      />
      <Stack component="figcaption" direction="row" justifyContent="space-between" alignItems="center" gap={1} sx={{ mt: 0.5, flexShrink: 0 }}>
        <Box sx={{ minWidth: 0 }}>
          <Typography variant="subtitle2" noWrap>{name}</Typography>
          <Typography variant="caption" color="text.secondary" noWrap component="p">{t(KIND_NOTES[camera.kind])}</Typography>
        </Box>
        {/* In the two-column grid a text button does not fit beside the name, so it shrinks to an icon. */}
        {fill ? (
          <Tooltip title={t('Show on map')}><IconButton size="small" aria-label={say(t, ['Show {name} on the map', { name }])} onClick={onShow} sx={{ color: 'primary.main', flexShrink: 0 }}><LocationOnRoundedIcon fontSize="small" /></IconButton></Tooltip>
        ) : <Button size="small" onClick={onShow}>{t('Show on map')}</Button>}
      </Stack>
    </Box>
  );
}
