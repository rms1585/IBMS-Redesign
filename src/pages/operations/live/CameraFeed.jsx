import { Box, Button, IconButton, Stack, Tooltip, Typography } from '@mui/material';
import { alpha, useTheme } from '@mui/material/styles';
import Label from '../../../components/Label';
import { ChevronLeftRoundedIcon, ChevronRightRoundedIcon } from '../../../components/icons';
import { useT } from '../../../i18n/LanguageContext';
import { say } from '../../../live/wording';

const CLIPS = { gate: 'gate-demo', weighbridge: 'weighbridge-side-demo', deck: 'weighbridge-demo' };
// The deck recording has no still of its own, so it shows the first frame instead.
const POSTERS = { gate: 'gate-demo.jpg', weighbridge: 'weighbridge-side-demo.jpg' };
// The camera column names the place; the view (a lane, a weighbridge, side or deck) sits on the picture.
const PLACE_TITLES = { bgate: 'Border gate (in)', wbI: 'Weighbridge', wbX: 'Inland weighbridge', igate: 'Inland gate (out)' };
const KIND_NOTES = { gate: 'Plate camera, demonstration recording', weighbridge: 'Side camera, demonstration recording', deck: 'Deck camera, demonstration recording' };
// Matches STACKED_BELOW in LiveMapView: above it the map and the camera column sit side by side.
const SIDE_BY_SIDE = '@container (min-width: 720px)';
// The demo has one recording per kind of camera, so each view of a place starts the clip at its own point and frames it
// differently (zoom and corner), the way a second camera at the same place would: a different truck moment, a different
// angle. Real feeds replace this.
const FRAMINGS = [
  { scale: 1, origin: 'center' },
  { scale: 1.35, origin: 'left center' },
  { scale: 1.25, origin: 'right top' },
  { scale: 1.45, origin: 'center bottom' },
];
const startAt = (slot) => (event) => {
  const clip = event.currentTarget;
  if (clip.duration) clip.currentTime = (clip.duration * ((slot * 0.37) % 1));
};
const media = (name) => `${import.meta.env.BASE_URL}media/${name}`;

// One of the application's own cameras, played from a demonstration recording. It starts by itself on a desk; on the
// TV, and for anyone who asked for less motion, it waits for Play. With `fill`, the feed fills its cell in the Live
// map's camera column, the picture cropped to fit, under just its name; where the layout is stacked (the same width
// rule as the map's layout) it keeps 16:9. `views` (in the camera column) is the place's view switcher: which of its
// cameras is showing, how many it has, and a step to the previous or next one.
export default function CameraFeed({ camera, onShow, fill = false, views }) {
  const t = useT();
  const theme = useTheme();
  const { tv } = theme;
  const plays = !tv && !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const name = say(t, camera.name);
  // In the camera column a playing feed is framed like its own camera; it then needs no controls (the reference has none),
  // which would otherwise be cropped by the zoom. On the TV, or with less motion, it keeps Play and the plain picture.
  const framed = fill && plays;
  const framing = FRAMINGS[(camera.slot ?? 0) % FRAMINGS.length];
  const onPicture = { position: 'absolute', top: 6, left: 6, display: 'flex', alignItems: 'center', gap: 0.5, pointerEvents: 'none' };
  return (
    <Box component="figure" sx={{ m: 0, ...(fill && { [SIDE_BY_SIDE]: { minHeight: 0, display: 'flex', flexDirection: 'column' } }) }}>
      <Box sx={{ position: 'relative', overflow: 'hidden', borderRadius: 1, ...(fill && { [SIDE_BY_SIDE]: { flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column' } }) }}>
        <Box
          key={camera.id} component="video" src={media(`${CLIPS[camera.kind]}.mp4`)} poster={POSTERS[camera.kind] && media(POSTERS[camera.kind])} preload="metadata" autoPlay={plays} muted loop playsInline controls={!framed}
          aria-label={say(t, ['Camera: {name}', { name }])}
          onLoadedMetadata={startAt(camera.slot ?? 0)}
          sx={{ display: 'block', width: '100%', aspectRatio: '16 / 9', objectFit: 'cover', borderRadius: 1, bgcolor: 'grey.900', ...(framed && { transform: `scale(${framing.scale})`, transformOrigin: framing.origin }), ...(fill && { [SIDE_BY_SIDE]: { aspectRatio: 'auto', flex: 1, minHeight: 0 } }) }}
        />
        {fill && (
          // LIVE and the view sit on the picture: the 220px column has no room for them beside the place and the switcher.
          <Box sx={onPicture}>
            <Label color="primary" variant="filled" sx={{ height: 16, px: 0.5, borderRadius: 8, fontSize: theme.typography.micro.fontSize }}>{t('LIVE')}</Label>
            {camera.view && (
              <Typography variant="micro" noWrap sx={{ px: 0.5, borderRadius: 0.5, color: 'common.white', bgcolor: alpha(theme.palette.grey[900], 0.64) }}>{say(t, camera.view)}</Typography>
            )}
          </Box>
        )}
      </Box>
      {fill ? (
        // The camera column shows the place and the view switcher (product owner, 2026-12-21); the camera's own panel has the rest.
        <Stack component="figcaption" direction="row" alignItems="center" gap={0.5} sx={{ mt: 0.75, flexShrink: 0, minWidth: 0 }}>
          <Typography variant="caption" noWrap sx={{ flex: 1, minWidth: 0, fontWeight: 700 }} title={name}>{t(PLACE_TITLES[camera.at] ?? camera.at)}</Typography>
          {views?.count > 1 && <ViewSwitcher {...views} />}
        </Stack>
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

// Previous and next view of a place, with where in the set it is ("2 of 3").
function ViewSwitcher({ index, count, onStep }) {
  const t = useT();
  const step = (by, label, Icon) => (
    <Tooltip title={t(label)}>
      <IconButton
        size="small" aria-label={t(label)} onClick={() => onStep(by)}
        sx={{ width: 22, height: 22, p: 0, flexShrink: 0, borderRadius: 0.75, border: 1, borderColor: 'divider', color: 'text.primary' }}
      >
        <Icon sx={{ fontSize: 16 }} />
      </IconButton>
    </Tooltip>
  );
  return (
    <Stack direction="row" alignItems="center" gap={0.5} sx={{ flexShrink: 0 }}>
      <Typography variant="micro" color="text.secondary" noWrap aria-live="polite" aria-label={say(t, ['{n} of {of}', { n: index + 1, of: count }])} sx={{ flexShrink: 0, mr: 0.25 }}>{say(t, ['{n}/{of}', { n: index + 1, of: count }])}</Typography>
      {step(-1, 'Previous camera at this place', ChevronLeftRoundedIcon)}
      {step(1, 'Next camera at this place', ChevronRightRoundedIcon)}
    </Stack>
  );
}
