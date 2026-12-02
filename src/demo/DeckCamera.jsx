import { useEffect, useRef, useState } from 'react';
import { Box, Button, Stack, Typography } from '@mui/material';
import { alpha, useTheme } from '@mui/material/styles';
import { tr } from '../i18n/LanguageContext';

// A camera view at a lane or the weighbridge deck. The bench shows the camera still (M2 Annex 24.3), and nothing
// moves without a user action (Annex 24.8): every box shows one frame of a free Pexels clip by Suraphat Nuea-on
// (Pexels licence, credit given), and "Play camera clip" plays 0:02 to 0:13, where a truck drives in, once.
// If the video cannot load, the drawn deck below stands in, still.
function DeckDrawing({ lane }) {
  const theme = useTheme();
  const g = theme.palette.grey;
  const stamp = useStamp();
  return (
    <Box
      role="img"
      aria-label={`${tr('Demo drawing of the deck camera')}, ${lane}: ${tr('a truck fully on the scale')}`}
      sx={{
        position: 'relative', aspectRatio: '16 / 9', borderRadius: 1, overflow: 'hidden', bgcolor: g[800],
      }}
    >
      <Box component="svg" viewBox="0 0 320 180" preserveAspectRatio="xMidYMid slice" sx={{ display: 'block', width: '100%', height: '100%' }}>
        {/* Yard, road and the scale deck, seen from a camera on a pole */}
        <rect width="320" height="180" fill={g[800]} />
        <rect y="96" width="320" height="84" fill={g[700]} />
        <rect x="70" y="118" width="190" height="30" rx="2" fill={g[600]} stroke={g[500]} />
        {[0, 1, 2, 3, 4, 5].map((i) => <line key={i} x1={100 + i * 26} y1="118" x2={100 + i * 26} y2="148" stroke={g[500]} strokeWidth="1" />)}
        <text x="165" y="162" textAnchor="middle" fontSize="8" fill={g[400]} fontFamily="monospace">{lane.toUpperCase()} · DECK</text>
        {/* Truck: cargo box, cab and wheels */}
        <g className="truck">
          <rect x="88" y="78" width="118" height="44" rx="2" fill={g[300]} />
          <rect x="206" y="90" width="38" height="32" rx="4" fill={g[200]} />
          <rect x="226" y="95" width="14" height="11" rx="1" fill={g[600]} />
          {[108, 132, 190, 228].map((x) => <circle key={x} cx={x} cy="126" r="8" fill={g[900]} stroke={g[500]} strokeWidth="2" />)}
        </g>
        {/* Camera overlay */}
        <text x="10" y="16" fontSize="9" fill={g[300]} fontFamily="monospace">CAM 2 · {lane.toUpperCase()}</text>
        <circle className="rec" cx="262" cy="13" r="3" fill={theme.palette.error.main} />
        <text x="270" y="16" fontSize="9" fill={g[300]} fontFamily="monospace">DEMO</text>
        <text x="10" y="172" fontSize="8" fill={g[400]} fontFamily="monospace">{stamp}</text>
        <g className="on-scale">
          <rect x="196" y="161" width="116" height="14" rx="3" fill={theme.palette.success.dark} />
          <text x="254" y="171" textAnchor="middle" fontSize="8" fill={theme.palette.common.white} fontFamily="monospace">FULLY ON THE SCALE</text>
        </g>
      </Box>
    </Box>
  );
}

const CLIP = `${import.meta.env.BASE_URL}media/weighbridge-demo.mp4`;
const LOOP_FROM = 2;
const LOOP_TO = 13;

// The time the still was taken, at UTC+6. It does not tick: a still does not change on its own.
function useStamp() {
  const [at] = useState(() => new Date());
  return new Date(at.getTime() + 6 * 3600000).toISOString().slice(0, 19).replace('T', ' ');
}

const STILL_AT = 12;

// `bare` shows the still alone, without the credit line and the play button (Border gate, product owner 2026-11-30).
export default function DeckCamera({ lane, bare = false }) {
  const theme = useTheme();
  const video = useRef(null);
  const [failed, setFailed] = useState(false);
  const [playing, setPlaying] = useState(false);
  const stamp = useStamp();
  useEffect(() => {
    const v = video.current;
    if (!v) return undefined;
    const showStill = () => { v.currentTime = STILL_AT; };
    // Played once on request: stop at the end of the stretch and go back to the still.
    const stopAtEnd = () => { if (v.currentTime >= LOOP_TO) { v.pause(); v.currentTime = STILL_AT; setPlaying(false); } };
    v.addEventListener('loadedmetadata', showStill);
    v.addEventListener('timeupdate', stopAtEnd);
    if (v.readyState >= 1) showStill();
    return () => { v.removeEventListener('loadedmetadata', showStill); v.removeEventListener('timeupdate', stopAtEnd); };
  }, [failed]);
  if (failed) return <DeckDrawing lane={lane} />;
  const toggle = () => {
    const v = video.current;
    if (playing) { v.pause(); v.currentTime = STILL_AT; setPlaying(false); return; }
    v.currentTime = LOOP_FROM;
    v.play().then(() => setPlaying(true)).catch(() => {});
  };
  const label = { position: 'absolute', px: 0.75, py: 0.25, borderRadius: 0.5, bgcolor: alpha(theme.palette.common.black, 0.55), color: theme.palette.common.white, fontFamily: 'monospace', fontSize: 10, lineHeight: 1.4 };
  return (
    <Box>
      <Box sx={{ position: 'relative', aspectRatio: '16 / 9', borderRadius: 1, overflow: 'hidden', bgcolor: theme.palette.grey[800] }}>
        <Box
          component="video"
          ref={video}
          src={CLIP}
          muted
          playsInline
          preload="metadata"
          onError={() => setFailed(true)}
          aria-label={`${tr('Camera still')}, ${lane}: ${tr('a truck on the deck')}`}
          sx={{ display: 'block', width: '100%', height: '100%', objectFit: 'cover' }}
        />
        <Box sx={{ ...label, top: 6, left: 6, maxWidth: '62%', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>CAM · {lane.toUpperCase()}</Box>
        <Box sx={{ ...label, top: 6, right: 6, display: 'flex', alignItems: 'center', gap: 0.5 }}>
          <Box component="span" sx={{ width: 6, height: 6, borderRadius: '50%', bgcolor: 'error.main' }} />DEMO
        </Box>
        <Box sx={{ ...label, bottom: 6, left: 6 }}>{stamp}</Box>
      </Box>
      {!bare && <Stack direction="row" alignItems="center" justifyContent="space-between" flexWrap="wrap" useFlexGap columnGap={1} sx={{ mt: 0.5 }}>
        <Typography variant="caption" color="text.secondary">{tr('Demo video')}: Suraphat Nuea-on, Pexels</Typography>
        <Button size="small" color="inherit" onClick={toggle} aria-pressed={playing}>{playing ? tr('Stop camera clip') : tr('Play camera clip')}</Button>
      </Stack>}
    </Box>
  );
}
