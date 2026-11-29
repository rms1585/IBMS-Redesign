import { useEffect, useState } from 'react';
import { Box } from '@mui/material';
import { keyframes, useTheme } from '@mui/material/styles';
import { tr } from '../i18n/LanguageContext';

// The weighbridge's camera view of the deck (M2 Annex 9: the live reading is shown beside the camera view). In the
// demo it is a looping illustration, not footage: a truck drives onto the deck and stops fully on the scale. With
// reduced motion the truck simply stands on the deck.
const driveOn = keyframes`
  0% { transform: translateX(-210px); opacity: 0; }
  6% { opacity: 1; }
  48% { transform: translateX(0); }
  100% { transform: translateX(0); opacity: 1; }
`;
const settle = keyframes`
  0%, 50% { opacity: 0; }
  58%, 100% { opacity: 1; }
`;
const blink = keyframes`
  0%, 49% { opacity: 1; }
  50%, 100% { opacity: 0.2; }
`;

const LOOP = '7s';

export default function DeckCamera({ lane }) {
  const theme = useTheme();
  const g = theme.palette.grey;
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(id);
  }, []);
  const stamp = new Date(now.getTime() + 6 * 3600000).toISOString().slice(0, 19).replace('T', ' ');
  return (
    <Box
      role="img"
      aria-label={`${tr('Demo animation of the deck camera')}, ${lane}: ${tr('a truck drives onto the weighbridge and stops fully on the scale')}`}
      sx={{
        position: 'relative', aspectRatio: '16 / 9', borderRadius: 1, overflow: 'hidden', bgcolor: g[800],
        '& .truck': { animation: `${driveOn} ${LOOP} ease-out infinite` },
        '& .on-scale': { animation: `${settle} ${LOOP} linear infinite` },
        '& .rec': { animation: `${blink} 1s steps(1) infinite` },
        '@media (prefers-reduced-motion: reduce)': { '& .truck, & .on-scale, & .rec': { animation: 'none' } },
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
