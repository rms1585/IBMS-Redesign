import { useEffect } from 'react';

const FOCUSABLE = 'button:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])';
// The remote's Back key: Escape and Backspace on a keyboard, BrowserBack, and the codes LG (461) and
// Samsung (10009) TV browsers send.
const isBack = (e) => ['Escape', 'Backspace', 'BrowserBack', 'GoBack'].includes(e.key) || e.keyCode === 461 || e.keyCode === 10009;
const DIRECTIONS = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };

// Gap between two spans on one axis; 0 when they overlap.
const gap = (a1, a2, b1, b2) => Math.max(0, b1 - a2, a1 - b2);

// The nearest control in the pressed direction. Distance is measured between edges: the gap along the
// direction, plus the sideways gap counted double. Left and right stay within the same row, as on a TV
// remote; up and down may move to any column, preferring the one straight above or below.
function nearest(from, candidates, [dx, dy]) {
  const a = from.getBoundingClientRect();
  let best = null;
  let bestScore = Infinity;
  candidates.forEach((el) => {
    if (el === from) return;
    const b = el.getBoundingClientRect();
    if (!b.width || !b.height) return;
    const ahead = dx ? (dx > 0 ? b.left >= a.right - 1 : b.right <= a.left + 1) : (dy > 0 ? b.top >= a.bottom - 1 : b.bottom <= a.top + 1);
    if (!ahead) return;
    const along = dx ? (dx > 0 ? b.left - a.right : a.left - b.right) : (dy > 0 ? b.top - a.bottom : a.top - b.bottom);
    const across = dx ? gap(a.top, a.bottom, b.top, b.bottom) : gap(a.left, a.right, b.left, b.right);
    if (dx && across > 0) return;
    // Ties (several controls straight ahead) go to the one whose centre is closest.
    const offset = dx ? Math.abs((b.top + b.bottom) / 2 - (a.top + a.bottom) / 2) : Math.abs((b.left + b.right) / 2 - (a.left + a.right) / 2);
    const score = Math.max(0, along) + across * 2 + offset / 1000;
    if (score < bestScore) { bestScore = score; best = el; }
  });
  return best;
}

// Arrow keys move to the control in that direction; OK (Enter) opens it, as buttons already do; Back goes up
// one level (audit I1). Browsers move only in one line with Tab, so the wall needs this for a TV remote.
export default function useArrowNavigation(rootRef, { onBack } = {}) {
  useEffect(() => {
    const onKey = (e) => {
      const root = rootRef.current;
      if (!root || e.altKey || e.ctrlKey || e.metaKey) return;
      if (isBack(e)) {
        if (onBack?.()) e.preventDefault();
        return;
      }
      const dir = DIRECTIONS[e.key];
      if (!dir) return;
      // An open menu (the port picker's list) sits outside the screen and handles its own arrow keys.
      const active = document.activeElement;
      if (active && active !== document.body && !root.contains(active)) return;
      const candidates = [...root.querySelectorAll(FOCUSABLE)];
      const current = root.contains(document.activeElement) && document.activeElement !== root ? document.activeElement : null;
      const next = current ? nearest(current, candidates, dir) : candidates[0];
      e.preventDefault();
      if (next) {
        next.focus();
        next.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [rootRef, onBack]);
}
