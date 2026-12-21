import { useCallback, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useRole } from '../../RoleContext';
import { PILOT_PORTS } from '../../data/portOperations';
import { DEFAULT_JOURNEY, PERIODS } from './journeys';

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
  const isPilot = (code) => PILOT_PORTS.some((p) => p.code === code);
  // While all ports are open, `from` remembers the port that was open before, to go back to.
  const wanted = asked === ALL_PORTS ? params.get('from') : asked;
  const port = canPickPort && isPilot(wanted) ? wanted : OWN_PORT;
  // HQ can also look across every pilot port at once (port=ALL); `port` then stays a real port for the TV.
  const allPorts = canPickPort && asked === ALL_PORTS;
  const period = PERIODS[params.get('period')] ? params.get('period') : 'today';
  const journey = params.get('journey') ?? DEFAULT_JOURNEY;

  const set = useCallback((key, value) => {
    setParams((prev) => {
      const next = new URLSearchParams(prev);
      next.set(key, value);
      if (value === ALL_PORTS) next.set('from', port);
      else if (key === 'port') next.delete('from');
      // Another port opens on all its journeys, but the live map stays the live map.
      if (key === 'port' && prev.get('journey') !== 'live') next.set('journey', 'all');
      return next;
    }, { replace: true });
  }, [setParams, port]);

  return useMemo(() => ({
    port, allPorts, period, journey, canPickPort, search: params.toString(),
    setPort: (v) => set('port', v), setAllPorts: (all) => set('port', all ? ALL_PORTS : port), setPeriod: (v) => set('period', v), setJourney: (v) => set('journey', v),
  }), [port, allPorts, period, journey, canPickPort, params, set]);
}
