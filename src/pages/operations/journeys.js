import { DirectionsBusRoundedIcon, LocalShippingRoundedIcon, PublicRoundedIcon, TrainRoundedIcon } from '../../components/icons';

// Journeys are told apart by icon and name, never by colour: green, blue, amber, red and grey mean status
// only (audit H5, Annex 24.5).
export const JOURNEYS = {
  all: { label: 'All journeys' },
  imp: { label: 'Import', unit: 'trucks', Icon: LocalShippingRoundedIcon },
  exp: { label: 'Export', unit: 'trucks', Icon: PublicRoundedIcon },
  pax: { label: 'Passengers and buses', short: 'Passengers', unit: 'people', Icon: DirectionsBusRoundedIcon },
  rail: { label: 'Rail', unit: 'wagons', Icon: TrainRoundedIcon },
};

export const journeysOf = (port) => ['all', 'imp', 'exp', ...(port.hasPax ? ['pax'] : []), ...(port.hasRail ? ['rail'] : [])];

export const PERIODS = {
  today: { label: 'Today', name: 'today since 00:00', comparison: 'compared with the same hours yesterday' },
  yesterday: { label: 'Yesterday', name: 'yesterday', comparison: 'compared with the day before' },
  week: { label: 'Last 7 days', name: 'the last 7 days', comparison: 'compared with the 7 days before' },
};

// Fills "{name}" placeholders in an already translated sentence.
export const fill = (template, vars = {}) => template.replace(/\{(\w+)\}/g, (_, k) => vars[k] ?? '');

// "+4%", "−3%" or "no change", against the comparison period named in the header (audit H4).
export function changeText(cur, prev) {
  if (!prev) return null;
  const p = Math.round(((cur - prev) / prev) * 100);
  if (p === 0) return 'no change';
  return `${p > 0 ? '+' : '−'}${Math.abs(p)}%`;
}
