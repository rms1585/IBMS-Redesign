import { createContext, useContext, useMemo, useState } from 'react';
import { Outlet } from 'react-router-dom';
import Login from './pages/Login';

// Demo sign-in (product owner, 2026-12-16): it only remembers that someone pressed Login. Nothing is checked, sent or
// stored about the account, so this protects nothing; real sign-in needs a server.
// "Remember me" keeps the visit signed in after the browser closes; otherwise it ends with the tab.
const STORAGE_KEY = 'ibms-demo-signed-in';

const readSignedIn = () => {
  try {
    return Boolean(localStorage.getItem(STORAGE_KEY) || sessionStorage.getItem(STORAGE_KEY));
  } catch {
    return false;
  }
};

const SessionContext = createContext(null);

export function SessionProvider({ children }) {
  const [signedIn, setSignedIn] = useState(readSignedIn);
  const value = useMemo(() => ({
    signedIn,
    signIn: (remember) => {
      setSignedIn(true);
      try { (remember ? localStorage : sessionStorage).setItem(STORAGE_KEY, '1'); } catch { /* storage unavailable */ }
    },
    signOut: () => {
      setSignedIn(false);
      try { localStorage.removeItem(STORAGE_KEY); sessionStorage.removeItem(STORAGE_KEY); } catch { /* storage unavailable */ }
    },
  }), [signedIn]);
  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export const useSession = () => useContext(SessionContext);

// Shows the login in place of the screen, keeping the address, so a shared link opens its own screen after login.
export function RequireLogin() {
  return useSession().signedIn ? <Outlet /> : <Login />;
}
