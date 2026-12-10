import { createContext, useContext } from 'react';

// Wall display density (Port operations on a wall screen): the same components, with the wall type sizes, the
// bold focus ring and larger targets from the theme. Desktop pages never set it.
const WallContext = createContext(false);

export function WallDensity({ children }) {
  return <WallContext.Provider value>{children}</WallContext.Provider>;
}

export const useWall = () => useContext(WallContext);
