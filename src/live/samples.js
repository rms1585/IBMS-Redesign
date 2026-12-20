// Invented people, cargo and plates for the live map's trucks. Nothing here comes from the demo record.

import { now } from './clock';

// Seeded, so the map opens the same way each time.
let seed = 0;
export const reseed = () => { seed = 20261215; };
reseed();
export function random() {
  seed = (seed + 0x6D2B79F5) | 0;
  let v = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  v = (v + Math.imul(v ^ (v >>> 7), 61 | v)) ^ v;
  return ((v ^ (v >>> 14)) >>> 0) / 4294967296;
}
export const between = (a, b) => a + Math.floor(random() * (b - a + 1));
export const pick = (list) => list[Math.floor(random() * list.length)];

const FIRST = ['Sanjay', 'Bikash', 'Amit', 'Rakesh', 'Sukumar', 'Pintu', 'Tapas', 'Gopal', 'Ranjit', 'Subrata', 'Dilip', 'Manoj', 'Biswajit', 'Uttam', 'Prosenjit'];
const LAST = ['Mondal', 'Ghosh', 'Das', 'Paul', 'Sarkar', 'Biswas', 'Roy', 'Saha', 'Pramanik', 'Haldar'];
const LOCAL_DRIVERS = ['Md. Rafiqul Islam', 'Abdul Karim', 'Shahidul Hossain', 'Jamal Uddin', 'Mizanur Rahman', 'Md. Alamgir', 'Kamrul Hasan', 'Nazrul Islam', 'Md. Shafiq', 'Abul Kalam', 'Rashed Mia', 'Faruk Ahmed', 'Md. Babul', 'Liton Sheikh'];
export const IMPORTERS = ['Shahjalal Impex', 'Padma Steel Mills', 'Karnaphuli Agro', 'Delta Textiles', 'Surma Foods', 'Jamuna Traders', 'Rupsha Chemicals', 'Bengal Yarn House', 'Meghna Commodities', 'Teesta Fresh'];
export const STONE_BUYERS = ['Rupsha Stone Traders', 'Teesta Aggregates', 'Padma Builders Supply', 'North Bengal Stone House'];
export const EXPORTERS = ['Janata Jute Mills', 'Bengal Garments', 'Rahman Batteries', 'Kushtia Plastics', 'Sonali Fisheries', 'Chitra Melamine'];
export const AGENTS = ['Rupali C&F', 'Meghna C&F', 'Sundarban Agencies', 'Kopotakkho Clearing', 'Bhairab C&F', 'Chitra Logistics'];

// Import cargo and the sheds it may go to (sample rule, numbered as at Benapole and scaled to smaller ports).
export const IMPORT_CARGO = [
  { name: 'onion', sheds: [1, 6] }, { name: 'rice', sheds: [7, 12] }, { name: 'maize', sheds: [7, 12] }, { name: 'fabric', sheds: [13, 20] },
  { name: 'cotton yarn', sheds: [13, 20] }, { name: 'machinery parts', sheds: [21, 28] }, { name: 'fresh fruit', sheds: [29, 32] },
  { name: 'tyres', sheds: [33, 38] }, { name: 'ceramic tiles', sheds: [33, 38] }, { name: 'chemicals', sheds: [39, 42] },
];
export const EXPORT_CARGO = ['jute yarn', 'jute bags', 'garments', 'batteries', 'plastic goods', 'frozen fish', 'melamine ware'];
export const STONE_CARGO = ['boulder stone', 'crushed stone'];

const LETTERS = 'ABCDEFGHJK';
const letter = () => LETTERS[between(0, 9)];
const DISTRICTS = ['Jashore', 'Khulna', 'Dhaka Metro', 'Chattogram', 'Satkhira', 'Kushtia', 'Jhenaidah'];
export const foreignPlate = () => `WB ${between(11, 79)} ${letter()}${random() < 0.35 ? letter() : ''} ${between(1000, 9999)}`;
export const localPlate = () => `${pick(DISTRICTS)} Ta ${between(11, 24)}-${between(1000, 9999)}`;
export const driverName = (foreign) => (foreign ? `${pick(FIRST)} ${pick(LAST)}` : pick(LOCAL_DRIVERS));

// Who is on duty where, at Benapole. In the live system this comes from the shift roster and each officer's profile.
// The three shifts of a day; the one on now is worked out from the clock.
const shiftNow = () => ['22:00–06:00', '06:00–14:00', '14:00–22:00'][Math.floor((((now() / 3600) % 24) + 2) / 8) % 3];
const YARD_STAFF = ['Rafiqul Bari', 'Yard staff'];
const DUTY = {
  bgate: ['Abdul Karim', 'Border gate operator', 111], wbI: ['Mizanur Rahman', 'Weighbridge operator', 112], hold: ['Farhana Yasmin', 'Posting officer', 113],
  ts: ['Shahidul Islam', 'Transshipment officer', 114], ett: [...YARD_STAFF, 115], xhold: [...YARD_STAFF, 116],
  customs: ['Md. Jahid Hasan', 'Customs user (Assistant Revenue Officer)', 117], sheds: ['Selina Parvin', 'Warehouse manager', 118],
  wbX: ['Jahangir Alam', 'Weighbridge operator', 119], igate: ['Ruhul Amin', 'Inland gate operator', 120], stone: ['Anwar Hossain', 'Yard staff', 121],
};
const SHED_OFFICERS = ['Aminul Haque', 'Belal Hossain', 'Delwar Hossain', 'Faruk Ahmed', 'Golam Mostafa', 'Habibur Rahman', 'Iqbal Hossain', 'Jasim Uddin', 'Khairul Bashar', 'Liton Mia', 'Monirul Islam', 'Nurul Amin', 'Obaidul Haque', 'Rabiul Islam'];
const officer = (name, role, extension) => ({ name, role, phone: `01700-000 ${extension}`, shift: shiftNow() });

export function onDuty(portCode, place, shed) {
  if (portCode !== 'BEN') return null;
  if (shed) {
    // One in-charge for every three sheds.
    const i = Math.floor((shed - 1) / 3);
    return officer(SHED_OFFICERS[i % SHED_OFFICERS.length], 'Shed in-charge', 210 + i);
  }
  return DUTY[place] ? officer(...DUTY[place]) : null;
}
