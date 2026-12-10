import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { Box, IconButton } from '@mui/material';
import { createTheme, ThemeProvider } from '@mui/material/styles';
import { createAppTheme } from '../theme';
import { WallDensity } from '../components/WallDensity';
import { DarkModeOutlinedIcon, FullscreenRoundedIcon, LightModeOutlinedIcon, LogoutRoundedIcon } from '../components/icons';
import { clockLabel, portOperations } from '../data/portOperations';
import { useRole } from '../RoleContext';
import { useT } from '../i18n/LanguageContext';
import FreshnessStrip from './operations/FreshnessStrip';
import OperationsBands from './operations/OperationsBands';
import OperationsHeader from './operations/OperationsHeader';
import useArrowNavigation from './operations/useArrowNavigation';
import useFreshness from './operations/useFreshness';
import useOperationsState from './operations/useOperationsState';
import { useReturnFocus } from './PortOperations';

const MODE_KEY = 'ibms-wall-mode';

// Port operations on a wall display: the same page and components in wall density, full screen, with no
// navigation around it (audit T4 option B). Dark by default, against glare and screen burn-in (audit T5).
// Nothing changes view by itself (Annex 24.8; the product owner chose no automatic return, 2026-12-10).
export default function PortOperationsWall() {
  const { canOpen } = useRole();
  const [mode, setMode] = useState(() => {
    try { return localStorage.getItem(MODE_KEY) === 'light' ? 'light' : 'dark'; } catch { return 'dark'; }
  });
  // No ripple on the wall: a focused button's ripple pulses, and nothing on the wall may pulse (Annex 24.8).
  const theme = useMemo(() => createTheme(createAppTheme(mode), { components: { MuiButtonBase: { defaultProps: { disableRipple: true } } } }), [mode]);
  const toggleMode = () => setMode((m) => {
    const next = m === 'dark' ? 'light' : 'dark';
    try { localStorage.setItem(MODE_KEY, next); } catch { /* storage unavailable */ }
    return next;
  });
  if (!canOpen('/operations')) return <Navigate to="/" replace />;
  return (
    <ThemeProvider theme={theme}>
      <WallDensity>
        <WallScreen mode={mode} onToggleMode={toggleMode} />
      </WallDensity>
    </ThemeProvider>
  );
}

function WallScreen({ mode, onToggleMode }) {
  const t = useT();
  const navigate = useNavigate();
  const rootRef = useRef(null);
  const backRef = useRef(null);
  const state = useOperationsState();
  const { updatedAt, now, state: freshness } = useFreshness();
  const minute = clockLabel(now);
  const port = useMemo(() => portOperations(state.port, now), [state.port, minute]);
  const returnTo = useReturnFocus(state.journey);
  const onOpen = useCallback((journey, from) => { returnTo.current = from; state.setJourney(journey); }, [state, returnTo]);
  const onBack = useCallback(() => {
    if (state.journey === 'all') return false;
    state.setJourney('all');
    return true;
  }, [state]);
  useArrowNavigation(rootRef, { onBack });

  // Focus starts on the selected journey button; inside a journey, on "Back to overview" (audit I1).
  useEffect(() => {
    if (state.journey !== 'all') backRef.current?.focus();
    else if (!rootRef.current.contains(document.activeElement)) rootRef.current.querySelector('[data-picker="Journey"] .Mui-selected')?.focus();
  }, [state.journey]);

  const tools = (
    <Box sx={{ display: 'flex', gap: 1 }}>
      <WallIconButton label={t(mode === 'dark' ? 'Light mode' : 'Dark mode')} onClick={onToggleMode}>{mode === 'dark' ? <LightModeOutlinedIcon /> : <DarkModeOutlinedIcon />}</WallIconButton>
      <WallIconButton label={t('Full screen')} onClick={() => (document.fullscreenElement ? document.exitFullscreen?.() : document.documentElement.requestFullscreen?.())}><FullscreenRoundedIcon /></WallIconButton>
      <WallIconButton label={t('Exit wall display')} onClick={() => navigate(`/operations?${state.search}`)}><LogoutRoundedIcon /></WallIconButton>
    </Box>
  );

  return (
    <Box
      ref={rootRef}
      component="main"
      sx={(th) => ({
        minHeight: '100vh', display: 'flex', flexDirection: 'column', gap: 2, px: 3, py: 2.5,
        bgcolor: 'background.default', color: 'text.primary',
        '& .Mui-focusVisible, & :focus-visible': { ...th.wall.focusRing },
        '& .MuiCardActionArea-focusHighlight': { display: 'none' },
      })}
    >
      <FreshnessStrip state={freshness} updatedAt={updatedAt} />
      <OperationsHeader port={port} state={state} updatedAt={updatedAt} now={now} tools={tools} backRef={backRef} />
      <OperationsBands port={port} period={state.period} journey={state.journey} onOpen={onOpen} />
    </Box>
  );
}

function WallIconButton({ label, onClick, children }) {
  return (
    <IconButton aria-label={label} title={label} onClick={onClick} sx={(th) => ({ width: th.wall.target, height: th.wall.target, borderRadius: '12px', bgcolor: 'background.paper', boxShadow: th.customShadows.card, '& > span': { fontSize: 32 } })}>
      {children}
    </IconButton>
  );
}
