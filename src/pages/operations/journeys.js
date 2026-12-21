import { AllJourneysIcon, DirectionsBusRoundedIcon, LocalShippingRoundedIcon, LocationOnRoundedIcon, PublicRoundedIcon, TrainRoundedIcon } from '../../components/icons';

// Each journey has an icon, a name and a palette colour for its icon tile (product owner, 2026-12-10).
// The name always goes with the colour, so colour is never the only key (Annex 24.8).
export const JOURNEYS = {
  all: { label: 'All journeys', Icon: AllJourneysIcon },
  // Not a journey but a view of them: where every truck is right now (product owner, 2026-12-20).
  live: { label: 'Live map', Icon: LocationOnRoundedIcon },
  imp: { label: 'Import', unit: 'trucks', Icon: LocalShippingRoundedIcon, color: 'primary' },
  exp: { label: 'Export', unit: 'trucks', Icon: PublicRoundedIcon, color: 'info' },
  pax: { label: 'Passengers and buses', short: 'Passengers', unit: 'people', Icon: DirectionsBusRoundedIcon, color: 'warning' },
  rail: { label: 'Rail', unit: 'wagons', Icon: TrainRoundedIcon, color: 'violet' },
};

// The Live map comes first and opens by default (product owner, 2026-12-21).
export const DEFAULT_JOURNEY = 'live';
export const journeysOf = (port) => ['live', 'all', 'imp', 'exp', ...(port.hasPax ? ['pax'] : []), ...(port.hasRail ? ['rail'] : [])];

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

// The sentence of a "Needs attention" item, translated, with its stage or body names translated too.
export function attentionSentence(item, t) {
  const vars = Object.fromEntries(Object.entries(item.text.vars).map(([k, v]) => [k, typeof v === 'string' ? t(v) : v]));
  return fill(t(item.text.key), vars);
}
