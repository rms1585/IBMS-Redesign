import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Box } from '@mui/material';

// On the TV, a view taller than the screen is drawn smaller, and wider to keep the screen's shape, so it always fits
// without scrolling (product owner, 2026-12-13). Only the view below the tab row is shrunk: the tabs and controls keep
// one size on every tab (product owner, 2026-12-21). `viewKey` changes with the view, which is then measured afresh.
export default function TvFit({ viewKey, children }) {
  const ref = useRef(null);
  const { fit, settled } = useFit(ref, viewKey);
  return (
    // Hidden for the moment it takes to measure, so the screen never shows a view jumping to size.
    <Box ref={ref} sx={{ width: `${100 / fit}%`, transform: `scale(${fit})`, transformOrigin: 'top left', visibility: settled ? 'visible' : 'hidden' }}>
      {children}
    </Box>
  );
}

// The scale (at most 1) that fits the view in the room left on the TV screen under the tab row. Measured at full size,
// then checked again once drawn, since the wider reflow can make some cards a little taller.
function useFit(ref, viewKey) {
  const [fit, setFit] = useState(1);
  const [settled, setSettled] = useState(false);
  useLayoutEffect(() => { setFit(1); setSettled(false); }, [viewKey]);
  useEffect(() => {
    const measure = () => {
      const view = ref.current;
      const screen = view?.closest('main');
      if (!view || !screen) return;
      const style = getComputedStyle(screen);
      // The TV stage scales the whole canvas to the set, so on-screen distances are converted back to canvas pixels;
      // the screen's own sizes (clientHeight, padding) are canvas pixels already.
      const stage = screen.getBoundingClientRect().height / screen.offsetHeight || 1;
      const viewTop = (view.getBoundingClientRect().top - screen.getBoundingClientRect().top) / stage;
      const room = screen.clientTop + screen.clientHeight - parseFloat(style.paddingBottom) - viewTop;
      const drawn = view.scrollHeight * fit;
      if (drawn > room + 0.5) setFit(Math.floor(fit * (room / drawn) * 1000) / 1000);
      else setSettled(true);
    };
    // Charts and fonts settle just after the first paint.
    const timer = setTimeout(measure, 200);
    return () => clearTimeout(timer);
  }, [fit, ref, viewKey]);
  return { fit, settled };
}
