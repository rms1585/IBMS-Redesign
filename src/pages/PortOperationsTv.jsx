import { useCallback, useEffect, useMemo, useRef } from 'react';
import { Navigate } from 'react-router-dom';
import { Box } from '@mui/material';
import { createTheme, ThemeProvider, useTheme } from '@mui/material/styles';
import { useRole } from '../RoleContext';
import PortOperations from './PortOperations';
import TvStage from './operations/TvStage';
import useArrowNavigation from './operations/useArrowNavigation';
import useOperationsState from './operations/useOperationsState';

// The Dashboard on a wall TV (product owner, 2026-12-13): the desktop design itself, outside the app's navigation,
// laid out on a 1920×1080 canvas so the overview fits one 1080p screen without scrolling. Nothing changes
// view by itself (Annex 24.8); the remote's arrows move between controls and Back leaves a journey.
const CANVAS = { width: 1920, height: 1080 };

export default function PortOperationsTv() {
  const { canOpen } = useRole();
  const appTheme = useTheme();
  // No ripple: a focused button's ripple pulses, and nothing on this screen may pulse (Annex 24.8).
  const theme = useMemo(() => createTheme(appTheme, { components: { MuiButtonBase: { defaultProps: { disableRipple: true } } } }), [appTheme]);
  if (!canOpen('/operations')) return <Navigate to="/" replace />;
  return (
    <ThemeProvider theme={theme}>
      <TvStage {...CANVAS}>
        <TvScreen />
      </TvStage>
    </ThemeProvider>
  );
}

function TvScreen() {
  const rootRef = useRef(null);
  const state = useOperationsState();
  const onBack = useCallback(() => {
    if (state.journey === 'all') return false;
    state.setJourney('all');
    return true;
  }, [state]);
  useArrowNavigation(rootRef, { onBack });

  // Focus starts on the selected journey tab, so the remote has somewhere to begin.
  useEffect(() => {
    rootRef.current?.querySelector('[role="tab"][aria-selected="true"]')?.focus();
  }, [state.journey]);

  return (
    // A journey view or all ports can run past one screen; the overview fits.
    <Box ref={rootRef} component="main" sx={{ flex: 1, minHeight: 0, overflowY: 'auto', px: 4, pt: 3, pb: 3, bgcolor: 'background.default', color: 'text.primary' }}>
      <PortOperations tv />
    </Box>
  );
}
