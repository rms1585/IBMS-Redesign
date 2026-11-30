// Vehicle fitness from BRTA, shown for information at the inland gate entry (M2 Report 3.4.10; #45, F19).
// BRTA holds fitness only for Bangladeshi-registered vehicles: an Indian truck gets no status, never an invented one.
// Expired or unfit needs attention but stops nothing (Annex 24.5). Demo records; the BRTA link is simulated.
const BRTA_RECORDS = {
  'Khulna-TA 12-4410': { status: 'Expired', date: '2026-10-31' },
  'Dhaka Metro-TA 14-2231': { status: 'Fit', date: '2027-03-15' },
  'Jessore-TA 14-0951': { status: 'Fit', date: '2027-01-20' },
  'Jessore-TA 11-0388': { status: 'Fit', date: '2026-12-28' },
  'Jessore-TA 14-2207': { status: 'Unfit', date: '2026-11-12' },
};

// Indian plates in the demo start with a West Bengal code (WB ...).
const isIndian = (plate) => /^WB\b/i.test(plate.trim());

export function fitnessCheck(plate) {
  if (isIndian(plate)) return { label: 'BRTA fitness: no status', state: 'info', text: 'Indian-registered: BRTA does not cover it.' };
  const r = BRTA_RECORDS[plate];
  if (!r) return { label: 'BRTA fitness: No record', state: 'info', text: 'BRTA has no fitness record for this plate. For information; admitting goes ahead.' };
  if (r.status === 'Fit') return { label: 'BRTA fitness: Fit', state: 'info', text: `Valid to ${r.date}.` };
  return { label: `BRTA fitness: ${r.status}`, state: 'warn', text: `${r.status === 'Expired' ? 'Expired on' : 'Found unfit on'} ${r.date}. For information; admitting still goes ahead.` };
}
