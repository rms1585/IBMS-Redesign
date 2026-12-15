// Shared by the manifest page, its truck view and its PDF: the reference's number and time formats, and its
// 24-unit stroke icons (drawn here so the page and the PDF share them, as in the 2026-12-08 reference).
// Times are stored in UTC and shown in the browser's local time (Bangladesh time at the port).

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const pad2 = (n) => String(n).padStart(2, '0');

export const num = (n, dp = 0) => (n == null || n === '' || Number.isNaN(Number(n)) ? '—' : Number(n).toLocaleString('en-US', { minimumFractionDigits: dp, maximumFractionDigits: dp }));
export const kg = (n) => `${num(Math.round(n || 0))} kg`;
export const tonnes = (n) => `${(Math.round((n || 0) / 100) / 10).toLocaleString('en-US')} t`;
export const money = (n) => `BDT ${num(n || 0)}`;
export const money2 = (n) => num(n || 0, 2);
export const hm = (iso) => {
  if (!iso) return '';
  const d = new Date(iso);
  return `${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
};
export const day = (iso) => {
  if (!iso) return '—';
  const d = new Date(iso);
  return `${DAYS[d.getDay()]} ${d.getDate()} ${MONTHS[d.getMonth()]}`;
};
export const dayTime = (iso) => (iso ? `${day(iso)}, ${hm(iso)}` : '—');
// "5 Dec 09:20": a truck's own steps, where the weekday is noise.
export const shortDayTime = (iso) => (iso ? `${day(iso).replace(/^\w+ /, '')} ${hm(iso)}` : '—');
export const dateTime = (iso) => {
  if (!iso) return '—';
  const d = new Date(iso);
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())} ${hm(iso)}`;
};
export const duration = (h) => {
  if (h == null || Number.isNaN(h)) return '—';
  if (h < 1) return `${Math.round(h * 60)} min`;
  if (h < 48) return `${Math.round(h * 10) / 10} h`;
  return `${Math.floor(h / 24)} d ${Math.round(h % 24)} h`;
};
export const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
// "SI" for Shahjalal Impex Ltd: the avatar on the parties card.
export const initials = (name) => String(name || '?').split(/\s+/).filter((w) => /^[A-Za-z]/.test(w)).slice(0, 2).map((w) => w[0]).join('').toUpperCase();

export const ICON_PATHS = {
  doc: '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5M9 13h6M9 17h4"/>',
  file: '<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8 8h8M8 12h8M8 16h5"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6"/>',
  users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c1-3.5 3.6-5.5 6.5-5.5s5.5 2 6.5 5.5"/><path d="M16 4.5a3.5 3.5 0 0 1 0 7M18 14.8c1.8.8 3 2.6 3.5 5.2"/>',
  truck: '<path d="M2 6h11v10H2zM13 9h4.5L21 12.5V16h-8z"/><circle cx="6" cy="17.5" r="1.8"/><circle cx="17" cy="17.5" r="1.8"/>',
  box: '<path d="M3 7.5 12 3l9 4.5v9L12 21l-9-4.5z"/><path d="M3 7.5 12 12l9-4.5M12 12v9"/>',
  shed: '<path d="M3 21V9l9-5 9 5v12"/><path d="M7 21v-7h10v7M7 17h10"/>',
  shield: '<path d="M12 3 4 6v6c0 4.5 3.4 8 8 9 4.6-1 8-4.5 8-9V6z"/><path d="m8.5 12 2.5 2.5 4.5-5"/>',
  money: '<rect x="2.5" y="6" width="19" height="12" rx="2"/><circle cx="12" cy="12" r="2.6"/><path d="M6 9.5v5M18 9.5v5"/>',
  exit: '<path d="M14 4h4a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-4"/><path d="M10 16l4-4-4-4M14 12H3"/>',
  check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
  scale: '<path d="M12 4v16M5 20h14M4 9l3-5 3 5a3 3 0 0 1-6 0zM14 9l3-5 3 5a3 3 0 0 1-6 0zM7 4h10"/>',
  rail: '<rect x="5" y="3" width="14" height="13" rx="3"/><path d="M5 10h14M8 16l-3 5M16 16l3 5M8.5 13h.01M15.5 13h.01"/>',
  swap: '<path d="M4 8h13l-3-3M20 16H7l3 3"/>',
  tag: '<path d="M3 12V4h8l10 10-8 8z"/><circle cx="7.5" cy="8.5" r="1.4"/>',
  edit: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="m13.5 6.5 4 4"/>',
  arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  download: '<path d="M12 4v11M7 10l5 5 5-5M4 20h16"/>',
  alert: '<path d="M12 3 2 20h20z"/><path d="M12 10v4M12 17h.01"/>',
  link: '<path d="M10 14a4 4 0 0 0 6 0l3-3a4 4 0 0 0-6-6l-1 1"/><path d="M14 10a4 4 0 0 0-6 0l-3 3a4 4 0 0 0 6 6l1-1"/>',
  x: '<path d="M6 6l12 12M18 6 6 18"/>',
  list: '<path d="M8 6h13M8 12h13M8 18h13M3.5 6h.01M3.5 12h.01M3.5 18h.01"/>',
  flow: '<circle cx="5" cy="6" r="2"/><circle cx="5" cy="18" r="2"/><circle cx="19" cy="12" r="2"/><path d="M7 6h4a3 3 0 0 1 3 3v0a3 3 0 0 0 3 3M7 18h4a3 3 0 0 0 3-3v0a3 3 0 0 1 3-3"/>',
  csv: '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5M8 13h8M8 17h8M12 11v8"/>',
};

// The same icon as an SVG string, for the PDF.
export const iconSvg = (name, size = 18, stroke = 2) => `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${stroke}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON_PATHS[name] ?? ICON_PATHS.doc}</svg>`;

// Timeline filters, and the stage icon and colour of each kind of event.
export const TIMELINE_FILTERS = [['key', 'Key events'], ['all', 'Everything'], ['trucks', 'Trucks and goods'], ['customs', 'Customs'], ['money', 'Money'], ['changes', 'Changes']];
// Key events leave out the routine steps a truck goes through.
const KEY_OUT = new Set(['truck', 'weighbridge', 'routing', 'posting', 'pass', 'bill', 'document']);
const GROUP_OF = { igm: 'changes', agency: 'changes', truck: 'trucks', entry: 'trucks', weighbridge: 'trucks', routing: 'trucks', posting: 'trucks', unloading: 'trucks', transfer: 'trucks', delivery: 'trucks', exit: 'trucks', shift: 'trucks', pass: 'trucks', customs: 'customs', bill: 'money', payment: 'money', document: 'changes', attention: 'changes', closure: 'changes' };
export const STAGE_ICON = { correction: ['edit', 't-change'], export: ['download', ''], refused: ['x', 't-alert'], igm: ['doc', 't-done'], agency: ['users', 't-change'], truck: ['truck', ''], entry: ['truck', ''], weighbridge: ['scale', ''], routing: ['flow', ''], posting: ['shed', ''], unloading: ['box', ''], transfer: ['swap', 't-local'], delivery: ['exit', 't-local'], customs: ['shield', 't-customs'], bill: ['money', 't-money'], payment: ['money', 't-money'], pass: ['file', 't-local'], exit: ['exit', ''], document: ['doc', ''], attention: ['alert', 't-alert'], closure: ['check', 't-done'], shift: ['swap', 't-change'] };
export const eventMatches = (e, filter) => filter === 'all' || (filter === 'key' ? !KEY_OUT.has(e.stage) : GROUP_OF[e.stage] === filter);

export const truckById = (J, id) => J.trucks.find((x) => x.journeyId === id) ?? { journeyId: id, plate: '?', group: 'local' };

// The stage of an event from the port record, read from its wording; it picks the icon. Used by the manifest
// timeline for manifests outside the reference and by the audit log. Order matters: the first match wins.
const STAGE_RULES = [
  [/^Refused/i, 'refused'],
  [/audit log exported/i, 'export'],
  [/hold (placed|lifted|received)|re-weigh flagged|mismatch/i, 'attention'],
  [/correction|override|tariff order|licence|truck change|extra truck/i, 'correction'],
  [/manifest .*(received|version)|version \d/i, 'igm'],
  [/agency|tagged|appointed|alert to/i, 'agency'],
  [/\bpaid\b|payment/i, 'payment'],
  [/\bbill\b(?! of entry)/i, 'bill'],
  [/bill of entry|customs|release|inspection/i, 'customs'],
  [/weigh|weight/i, 'weighbridge'],
  [/exit pass|signed exit/i, 'pass'],
  [/left the port|exited|\bleft\b/i, 'exit'],
  [/transfer/i, 'transfer'],
  [/unload|receipt|received .* into/i, 'unloading'],
  [/post(ed|ing)|placed in|called forward|route/i, 'posting'],
  [/delivery request|loaded|load of/i, 'delivery'],
  [/admitted|entered|gate|arrived|plate .* (keyed|typed)|typed plate/i, 'entry'],
  [/closed/i, 'closure'],
];
export const eventStage = (text = '') => STAGE_RULES.find(([re]) => re.test(text))?.[1] ?? 'document';
