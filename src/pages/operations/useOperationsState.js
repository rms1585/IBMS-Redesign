import { useCallback, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useRole } from '../../RoleContext';
import { PILOT_PORTS } from '../../data/portOperations';
import { PERIODS } from './journeys';

export const ALL_PORTS = 'ALL';

// The port in-charge's own port: the demo's port record is Benapole.
const OWN_PORT = 'BEN';

// Port, journey and period live in the address, so the wall and the desktop open the same view, and the
// browser's Back works too. A port in-charge sees only their own port, with no picker (audit H7, Annex 24.9).
export default function useOperationsState() {
  const [params, setParams] = useSearchParams();
  const { role } = useRole();
  const canPickPort = role.id !== 'port-incharge';
  const asked = params.get('port');
  const port = canPickPort && PILOT_PORTS.some((p) => p.code === asked) ? asked : OWN_PORT;
  // HQ can also look across every pilot port at once (port=ALL); `port` then stays a real port for the TV.
  const allPorts = canPickPort && asked === ALL_PORTS;
  const period = PERIODS[params.get('period')] ? params.get('period') : 'today';
  const journey = params.get('journey') ?? 'all';

  const set = useCallback((key, value) => {
    setParams((prev) => {
      const next = new URLSearchParams(prev);
      next.set(key, value);
      // Another port opens on all its journeys, but the live map stays the live map.
      if (key === 'port' && prev.get('journey') !== 'live') next.set('journey', 'all');
      return next;
    }, { replace: true });
  }, [setParams]);

  return useMemo(() => ({
    port, allPorts, period, journey, canPickPort, search: params.toString(),
    setPort: (v) => set('port', v), setPeriod: (v) => set('period', v), setJourney: (v) => set('journey', v),
  }), [port, allPorts, period, journey, canPickPort, params, set]);
}
