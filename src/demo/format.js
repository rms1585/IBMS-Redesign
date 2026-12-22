import { tr } from '../i18n/LanguageContext';

// Annex 24.6: how identifiers, dates, money and weights read on every screen.

const pad = (n) => String(n).padStart(2, '0');

// Bangladesh time (UTC+6, no daylight saving), whatever the viewer's own time zone is.
const toBdt = (iso) => new Date(new Date(iso).getTime() + 6 * 3600 * 1000);

const ymd = (d) => `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
const hm = (d) => `${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}`;

export const dayKey = (iso = new Date().toISOString()) => ymd(toBdt(iso));

// "2026-11-24 14:05", or "Today 14:05" for an event earlier today.
export function formatDateTime(iso) {
  if (!iso) return '–';
  const d = toBdt(iso);
  return ymd(d) === dayKey() ? `Today ${hm(d)}` : `${ymd(d)} ${hm(d)}`;
}

// "14:05", Bangladesh time: for lists that only hold today's events.
export const formatTime = (iso) => (iso ? hm(toBdt(iso)) : '–');

export const formatDate = (iso) => (iso ? ymd(toBdt(iso)) : '–');

// Durations in hours and minutes.
export function formatDuration(fromIso, toIso = new Date().toISOString()) {
  if (!fromIso) return '–';
  const mins = Math.max(0, Math.round((new Date(toIso) - new Date(fromIso)) / 60000));
  const h = Math.floor(mins / 60);
  return h ? `${h} h ${mins % 60} min` : `${mins} min`;
}

// A number of minutes as text, "2 h 40 min", so a screen reader says it as a duration (audit, Annex 24.6).
export function formatMinutes(mins) {
  if (mins == null) return '–';
  const h = Math.floor(mins / 60);
  if (!h) return `${mins} min`;
  return mins % 60 ? `${h} h ${mins % 60} min` : `${h} h`;
}

// Storage and halting count in days.
export function daysSince(iso, toIso = new Date().toISOString()) {
  if (!iso) return 0;
  return Math.max(0, Math.ceil((new Date(toIso) - new Date(iso)) / 86400000));
}

// A non-breaking space keeps the currency or unit with its number, so an amount never splits across lines.
export const formatBDT = (n) =>
  n == null ? '–' : `BDT\u00a0${Number(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

// Whole taka, for the wall display: the same BDT form, without the paisa, so it reads from across the room.
export const formatBDTWhole = (n) => (n == null ? '–' : `BDT\u00a0${Math.round(n).toLocaleString('en-US')}`);

// Counts with thousands separators.
export const formatCount = (n) => (n == null ? '–' : Math.round(n).toLocaleString('en-US'));

export const formatKg = (n) => (n == null ? '–' : `${Number(n).toLocaleString('en-US')}\u00a0kg`);

// Billable weight: whole tonnes, always rounded up.
export const billableTonnes = (kg) => (kg == null ? null : Math.ceil(kg / 1000));
// Tonnes are written in full (product owner, 2026-12-03): "10 tons", never "10 t".
export const tons = (n) => `${n} ${n === 1 ? tr('ton') : tr('tons')}`;
export const formatTonnes = (t) => (t == null ? '–' : `${t} t`);

// Searching ignores spaces, dashes, slashes and capitals (Annex 24.6).
export const searchKey = (s) => String(s ?? '').replace(/[\s\-/.]/g, '').toUpperCase();

// The Bill of Entry in its four parts: type, office, registration number, date.
export const formatBoe = (boe) => (boe ? `${boe.type} ${boe.office} ${boe.reg} ${boe.date}` : '–');

// How long something has waited: "17 d 10 h", "3 h 5 min" or "12 min".
export function formatWaited(fromIso, toIso = new Date().toISOString()) {
  const mins = Math.max(0, Math.round((new Date(toIso) - new Date(fromIso)) / 60000));
  const days = Math.floor(mins / 1440);
  const hours = Math.floor((mins % 1440) / 60);
  if (days) return `${days} d ${hours} h`;
  return hours ? `${hours} h ${mins % 60} min` : `${mins} min`;
}
