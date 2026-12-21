import { useLayoutEffect, useState } from 'react';
import { createPortal } from 'react-dom';

// The place in the top bar, beside Lookup, that a page can fill with a control of its own (DashboardLayout keeps it).
export const TOP_BAR_SLOT = 'top-bar-slot';

// Draws its children in the top bar's slot instead of where it is placed. Nothing shows where there is no top bar
// (the TV display), so a page that uses it there shows the control itself.
export default function InTopBar({ children }) {
  const [slot, setSlot] = useState(null);
  useLayoutEffect(() => setSlot(document.getElementById(TOP_BAR_SLOT)), []);
  return slot ? createPortal(children, slot) : null;
}
