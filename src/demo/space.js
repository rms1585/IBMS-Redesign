import { usePort } from './PortStore';
import { billableTonnes } from './format';

// How full each shed and yard is: stored goods, trucks already posted there and cargo moves waiting for its approval
// (product owner, 2026-12-17). Posting and Warehouse view both decide on these figures.
export function useFreeSpace() {
  const p = usePort();
  return p.port.sheds.map((s) => {
    const posted = p.state.visits.filter((v) => v.posting?.shed === s.id && v.posting.accepted !== false && !v.receipt?.locked).reduce((sum, v) => sum + billableTonnes(v.weigh?.kg ?? 0), 0);
    const moving = (p.state.cargoMoves ?? []).filter((m) => m.status === 'waiting' && m.to.place === s.id).reduce((sum, m) => sum + m.kg / 1000, 0);
    const freeT = Math.max(0, Math.round((s.capacityT - s.usedT - posted - moving) * 10) / 10);
    return { ...s, freeT, fillPct: Math.round(((s.capacityT - freeT) / s.capacityT) * 100) };
  });
}
