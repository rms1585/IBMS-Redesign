import { useCallback, useEffect, useMemo, useRef } from 'react';
import { Navigate } from 'react-router-dom';
import { Box } from '@mui/material';
import { createTheme, ThemeProvider, useTheme } from '@mui/material/styles';
import { useRole } from '../RoleContext';
import PortOperations from './PortOperations';
import TvStage from './operations/TvStage';
import useArrowNavigation from './operations/useArrowNavigation';
import useOperationsState from './operations/useOperationsState';
import { DEFAULT_JOURNEY } from './operations/journeys';

// The Dashboard on a wall TV (product owner, 2026-12-13): the desktop design itself, outside the app's navigation,
// laid out on a 1920×1080 canvas so the overview fits one 1080p screen without scrolling. Nothing changes
// view by itself (Annex 24.8); the remote's arrows move between controls and Back leaves a journey.
const CANVAS = { width: 1920, height: 1080 };
// Every text size on the TV is 2px bigger than on desktop (product owner, 2026-12-13).
const TV_FONT_BUMP = 2;
const TEXT_VARIANTS = ['h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'subtitle1', 'subtitle2', 'body1', 'body2', 'caption', 'overline', 'button'];

// A variant's size plus the bump, keeping the same gap between lines.
function bumped(variant, htmlFontSize) {
  const size = parseFloat(variant.fontSize) * (String(variant.fontSize).endsWith('rem') ? htmlFontSize : 1);
  const line = size * variant.lineHeight;
  return { fontSize: `${size + TV_FONT_BUMP}px`, lineHeight: (line + TV_FONT_BUMP) / (size + TV_FONT_BUMP) };
}

function tvTheme(appTheme) {
  const { typography } = appTheme;
  const plus = (px) => `${px + TV_FONT_BUMP}px`;
  return createTheme(appTheme, {
    typography: Object.fromEntries(TEXT_VARIANTS.map((v) => [v, bumped(typography[v], typography.htmlFontSize)])),
    tvFontBump: TV_FONT_BUMP,
    // Shared dashboard parts read this to use the TV's tighter gaps.
    tv: true,
    components: {
      // No ripple: a focused button's ripple pulses, and nothing on this screen may pulse (Annex 24.8).
      MuiButtonBase: { defaultProps: { disableRipple: true } },
      // Sizes the app theme sets outside the type scale.
      MuiTableCell: { styleOverrides: { head: { fontSize: plus(14) } } },
      MuiMenuItem: { styleOverrides: { root: { fontSize: plus(14) } } },
      MuiButton: { styleOverrides: { sizeLarge: { fontSize: plus(16) }, sizeSmall: { fontSize: plus(14) } } },
    },
  });
}

export default function PortOperationsTv() {
  const { canOpen } = useRole();
  const appTheme = useTheme();
  const theme = useMemo(() => tvTheme(appTheme), [appTheme]);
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
    if (state.journey === DEFAULT_JOURNEY) return false;
    state.setJourney(DEFAULT_JOURNEY);
    return true;
  }, [state]);
  useArrowNavigation(rootRef, { onBack });

  // Focus starts on the selected journey tab, so the remote has somewhere to begin, and comes back to it after a
  // change of view unless it is already on the screen. The tab row is never hidden or shrunk (see TvFit).
  useEffect(() => {
    const root = rootRef.current;
    if (root && root.contains(document.activeElement)) return;
    root?.querySelector('[role="tab"][aria-selected="true"]')?.focus();
  }, [state.journey]);


  return (
    <Box ref={rootRef} component="main" sx={{ flex: 1, minHeight: 0, overflow: 'hidden', px: 4, pt: 3, pb: 3, bgcolor: 'background.default', color: 'text.primary' }}>
      <PortOperations tv />
    </Box>
  );
}
