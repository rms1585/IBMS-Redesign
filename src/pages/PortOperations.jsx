import { useCallback, useEffect, useMemo, useRef } from 'react';
import { Navigate } from 'react-router-dom';
import { Box } from '@mui/material';
import { createTheme, ThemeProvider, useTheme } from '@mui/material/styles';
import { WallDensity } from '../components/WallDensity';
import { clockLabel, portOperations } from '../data/portOperations';
import { useRole } from '../RoleContext';
import FreshnessStrip from './operations/FreshnessStrip';
import OperationsBands from './operations/OperationsBands';
import OperationsTopBar from './operations/OperationsTopBar';
import TvStage from './operations/TvStage';
import useArrowNavigation from './operations/useArrowNavigation';
import useFreshness from './operations/useFreshness';
import useOperationsState from './operations/useOperationsState';

// Port operations (M-11, 2026-12-10): one screen designed for a wall TV and used the same way on a desktop.
// What needs attention, what is in the port now, each journey against usual, and the trend. Demo figures.
// Full screen, outside the app's navigation; nothing changes view by itself (Annex 24.8).
export default function PortOperations() {
  const { canOpen } = useRole();
  const appTheme = useTheme();
  // No ripple: a focused button's ripple pulses, and nothing on this screen may pulse (Annex 24.8).
  const theme = useMemo(() => createTheme(appTheme, { components: { MuiButtonBase: { defaultProps: { disableRipple: true } } } }), [appTheme]);
  if (!canOpen('/operations')) return <Navigate to="/" replace />;
  return (
    <ThemeProvider theme={theme}>
      <WallDensity>
        <TvStage>
          <OperationsScreen />
        </TvStage>
      </WallDensity>
    </ThemeProvider>
  );
}

function OperationsScreen() {
  const rootRef = useRef(null);
  const backRef = useRef(null);
  const returnTo = useRef(null);
  const state = useOperationsState();
  const { updatedAt, now, state: freshness } = useFreshness();
  const minute = clockLabel(now);
  // The figures follow the time of day, so they are worked out again each minute.
  const port = useMemo(() => portOperations(state.port, now), [state.port, minute]);

  const onOpen = useCallback((journey, from) => { returnTo.current = from; state.setJourney(journey); }, [state]);
  const onBack = useCallback(() => {
    if (state.journey === 'all') return false;
    state.setJourney('all');
    return true;
  }, [state]);
  useArrowNavigation(rootRef, { onBack });

  // Focus starts on the selected journey; inside a journey on "Back to overview"; back on the overview, on the
  // item that was opened (audit I1).
  useEffect(() => {
    const root = rootRef.current;
    if (state.journey !== 'all') { backRef.current?.focus(); return; }
    const opened = returnTo.current && root.querySelector(`[data-return-id="${returnTo.current}"]`);
    returnTo.current = null;
    const target = opened ? (opened.matches('button') ? opened : opened.querySelector('button')) : null;
    if (target) target.focus();
    else if (!root.contains(document.activeElement)) root.querySelector('[data-picker="Journey"] .Mui-selected')?.focus();
  }, [state.journey]);

  return (
    <Box
      ref={rootRef}
      component="main"
      sx={(th) => ({
        flex: 1, display: 'flex', flexDirection: 'column', color: 'text.primary',
        '& .Mui-focusVisible, & :focus-visible': { ...th.wall.focusRing },
        '& .MuiCardActionArea-focusHighlight': { display: 'none' },
      })}
    >
      <OperationsTopBar port={port} state={state} updatedAt={updatedAt} now={now} />
      <Box sx={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 1.75, px: 3, pt: 2, pb: 3, minHeight: 0 }}>
        <FreshnessStrip state={freshness} updatedAt={updatedAt} />
        <OperationsBands port={port} state={state} onOpen={onOpen} backRef={backRef} />
      </Box>
    </Box>
  );
}
