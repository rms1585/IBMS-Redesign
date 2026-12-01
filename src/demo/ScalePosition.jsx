import { useEffect, useRef, useState } from 'react';
import { Box, Stack, Typography } from '@mui/material';
import { alpha, useTheme } from '@mui/material/styles';
import { keyframes } from '@mui/system';
import { CheckCircleRoundedIcon, LockOutlinedIcon } from '../components/icons';
import { tr } from '../i18n/LanguageContext';

// Deck camera at the weighbridge (product owner, 2026-12-01): a 300px panel above the live weight. When the plate is
// captured the camera comes up focused on the scale deck and shows the truck driving onto it, then holds on the truck
// standing on the deck, inside the marked area. "Capture weight" waits for it.
// `phase` is 'moving' (driving on), 'ready' (fully on the scale) or 'locked' (weight captured, `lockedKg`).
// The footage is the demo clip (Suraphat Nuea-on, Pexels); if it cannot load, a drawing of the deck stands in.
export const SETTLE_MS = 2600;

const driveOn = keyframes`
  from { transform: translateX(-330px); }
  to { transform: translateX(0); }
`;
const pulse = keyframes`
  0%, 100% { opacity: 1; }
  50% { opacity: 0.35; }
`;

function DeckDrawing({ phase, scale }) {
  const theme = useTheme();
  const g = theme.palette.grey;
  const inPlace = phase !== 'moving';
  const zone = inPlace ? theme.palette.success.main : theme.palette.text.disabled;
  return (
    <Box sx={{ position: 'absolute', inset: 0, bgcolor: alpha(g[500], 0.06) }}>
      <Box component="svg" viewBox="0 0 600 300" preserveAspectRatio="xMidYMid meet" sx={{ display: 'block', width: '100%', height: '100%' }}>
        {/* Approach road, then the scale deck sunk level with it */}
        <rect x="0" y="214" width="600" height="86" fill={alpha(g[500], 0.12)} />
        <rect x="150" y="210" width="300" height="12" rx="2" fill={alpha(g[500], 0.32)} />
        {[0, 1, 2, 3, 4].map((i) => <line key={i} x1={150 + i * 75} y1="210" x2={150 + i * 75} y2="222" stroke={alpha(g[600], 0.5)} />)}
        <text x="300" y="250" textAnchor="middle" fontSize="12" fill={theme.palette.text.secondary} fontFamily="monospace">{scale.toUpperCase()} · DECK</text>
        {/* Marked area: the truck must stand fully inside it */}
        <rect x="150" y="60" width="300" height="162" rx="4" fill={inPlace ? alpha(zone, 0.06) : 'none'} stroke={zone} strokeWidth="2" strokeDasharray="8 6" style={{ transition: 'stroke 300ms, fill 300ms' }} />
        {/* Truck, side view: cargo box, cab, wheels. It drives on from the left and stops inside the marked area. */}
        <Box component="g" sx={{ animation: phase === 'moving' ? `${driveOn} ${SETTLE_MS}ms cubic-bezier(0.22, 0.8, 0.3, 1) both` : 'none' }}>
          <rect x="172" y="104" width="186" height="86" rx="4" fill={g[300]} stroke={g[500]} strokeWidth="2" />
          <path d="M358 128h46l26 30v32h-72z" fill={g[200]} stroke={g[500]} strokeWidth="2" strokeLinejoin="round" />
          <path d="M366 136h34l18 22h-52z" fill={alpha(theme.palette.info.main, 0.25)} />
          {[206, 246, 330, 404].map((x) => <circle key={x} cx={x} cy="198" r="13" fill={g[800]} stroke={g[500]} strokeWidth="3" />)}
        </Box>
      </Box>
    </Box>
  );
}

const CLIP = `${import.meta.env.BASE_URL}media/weighbridge-demo.mp4`;
const CLIP_FROM = 2;
const CLIP_STILL = 12;

export default function ScalePosition({ phase, lockedKg, scale = 'Scale 2' }) {
  const theme = useTheme();
  const video = useRef(null);
  const [failed, setFailed] = useState(false);
  const inPlace = phase !== 'moving';
  // Moving: the clip of the truck driving on plays fast enough to end as the reading settles. Otherwise it holds on
  // the truck standing on the deck.
  useEffect(() => {
    const v = video.current;
    if (!v || failed) return undefined;
    const still = () => { v.pause(); v.currentTime = CLIP_STILL; };
    if (phase !== 'moving') {
      if (v.readyState >= 1) still(); else v.addEventListener('loadedmetadata', still, { once: true });
      return () => v.removeEventListener('loadedmetadata', still);
    }
    const start = () => {
      v.currentTime = CLIP_FROM;
      v.playbackRate = ((CLIP_STILL - CLIP_FROM) * 1000) / SETTLE_MS;
      v.play().catch(() => still());
    };
    const stop = () => { if (v.currentTime >= CLIP_STILL) still(); };
    if (v.readyState >= 1) start(); else v.addEventListener('loadedmetadata', start, { once: true });
    v.addEventListener('timeupdate', stop);
    return () => { v.removeEventListener('loadedmetadata', start); v.removeEventListener('timeupdate', stop); };
  }, [phase, failed]);
  const status = phase === 'locked'
    ? { icon: <LockOutlinedIcon sx={{ fontSize: 16 }} />, text: `${tr('Weight locked')} · ${(lockedKg ?? 0).toLocaleString('en-US')} ${tr('kg')}`, ok: true }
    : inPlace
      ? { icon: <CheckCircleRoundedIcon sx={{ fontSize: 16 }} />, text: tr('Truck fully on the scale'), ok: true }
      : { icon: <Box component="span" sx={{ width: 8, height: 8, borderRadius: '50%', bgcolor: 'currentColor', animation: `${pulse} 1s ease-in-out infinite` }} />, text: tr('Truck moving onto the scale'), ok: false };
  const tag = { position: 'absolute', px: 0.75, py: 0.25, borderRadius: 0.5, bgcolor: alpha(theme.palette.common.black, 0.55), color: 'common.white', fontFamily: 'monospace', fontSize: 11, lineHeight: 1.4 };
  return (
    <Box
      role="img"
      aria-label={`${tr('Deck camera')}, ${scale}: ${status.text}`}
      sx={{ position: 'relative', height: 300, borderRadius: 1.5, overflow: 'hidden', bgcolor: theme.palette.grey[800] }}
    >
      {failed ? <DeckDrawing phase={phase} scale={scale} /> : (
        <Box
          component="video"
          ref={video}
          src={CLIP}
          muted
          playsInline
          preload="auto"
          onError={() => setFailed(true)}
          sx={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', objectPosition: 'center 60%' }}
        />
      )}
      {/* Focus frame: corner marks around the deck view, green once the truck stands fully on the scale. The truck in
          the footage fills the frame, so a smaller marked box would not match it. */}
      {!failed && ['top-left', 'top-right', 'bottom-left', 'bottom-right'].map((c) => {
        const [v, h] = c.split('-');
        return (
          <Box
            key={c}
            sx={{
              position: 'absolute', [v]: 8, [h]: 8, width: 28, height: 28,
              [`border${v === 'top' ? 'Top' : 'Bottom'}`]: '3px solid', [`border${h === 'left' ? 'Left' : 'Right'}`]: '3px solid',
              borderColor: inPlace ? theme.palette.success.main : alpha(theme.palette.common.white, 0.8),
              transition: 'border-color 300ms',
            }}
          />
        );
      })}
      <Box sx={{ ...tag, top: 16, right: 16 }}>CAM · {scale.toUpperCase()} · DECK</Box>
      <Stack
        direction="row"
        spacing={0.75}
        alignItems="center"
        sx={{
          position: 'absolute', top: 16, left: 16, px: 1.25, py: 0.5, borderRadius: 1,
          bgcolor: status.ok ? theme.palette.success.main : alpha(theme.palette.common.black, 0.6),
          color: 'common.white',
        }}
      >
        {status.icon}
        <Typography component="span" variant="caption" sx={{ fontWeight: 600 }}>{status.text}</Typography>
      </Stack>
    </Box>
  );
}
