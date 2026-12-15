// One manifest that has gone all the way through the port, so Manifest tracking can show every section filled in
// (product owner, 2026-12-15, after the 2026-12-08 reference). Three lines on two foreign trucks: rice and cotton
// fabric through the shed, onions truck to truck; three Bills of Entry, four Bangladeshi trucks out, three paid bills.
// Records use the same shapes as the rest of the store, with a few extra fields only this history needs (bay moves,
// truck-to-truck transfers, the agency changes, what each bill line was charged on). Added to a saved record too.

const MID = '2026/601/08460';
const RECEIVED_HOURS_AGO = 200;
// Hours after the manifest arrived, as an ISO time.
const at = (h) => new Date(Date.now() - (RECEIVED_HOURS_AGO - h) * 3600 * 1000).toISOString();
const RAHMAN = '000123456-0101';
const PADMA = '301045';
const JAMUNA = '301112';
const L1 = `${MID}-1`;
const L2 = `${MID}-2`;
const L3 = `${MID}-3`;

const manifest = {
  id: MID, alias: 'LC 0417-26-0040', source: 'BNSW', receivedAt: at(0), exporter: 'Bharat Agro', version: 1,
  lines: [
    { id: L1, manifest: MID, no: 1, importer: RAHMAN, goods: 'Rice, parboiled', packages: 360, declaredKg: 18000, category: 'general' },
    { id: L2, manifest: MID, no: 2, importer: RAHMAN, goods: 'Cotton fabric rolls', packages: 180, declaredKg: 9000, category: 'general' },
    { id: L3, manifest: MID, no: 3, importer: RAHMAN, goods: 'Onion', packages: 300, declaredKg: 15000, category: 'perishable' },
  ],
  tags: { [RAHMAN]: PADMA },
  agencyOnManifest: JAMUNA,
  agencyHistory: [
    { at: at(0.5), importer: RAHMAN, from: null, to: JAMUNA, by: 'Nusrat Jahan' },
    { at: at(26.2), importer: RAHMAN, from: JAMUNA, to: PADMA, by: 'Nusrat Jahan' },
  ],
  closedAt: at(56.15),
};

const visits = [
  {
    id: 'V-26-C1180', plate: 'WB 25 F 1180', kind: 'foreign', vehicleClass: '12-wheel truck', axles: 4,
    driver: { name: 'Gopal Das', nid: 'Car Pass driver ID 7123', licence: 'DL-71230' }, carPass: 'CP-BEN-26-76300',
    manifests: [MID], enteredBy: JAMUNA, enteredAt: at(2),
    stage: 'Exited',
    gateIn: { at: at(2.87), gate: 'Border gate 1', lane: 'Lane 1', by: 'Abdul Karim' },
    weigh: { kg: 27160, at: at(3.4), scale: 'Scale 2', source: 'Device', declaredKg: 27000, overTolerance: false },
    posting: { shed: 'Shed 12', accepted: true, by: 'Habibur Rahman', at: at(4.2) },
    receipt: {
      locked: true, by: 'Habibur Rahman', at: at(7.5), association: 'Benapole Port Labour Association No. 1',
      lines: {
        [L1]: { packages: 360, counted: true, receiptKg: 18000, bay: 'Shed 12, bay A02', at: at(5.42), by: 'Nasrin Sultana', moved: { to: 'Shed 12, bay B03', at: at(27.33), by: 'Mizanur Rahman', why: 'Bay A02 freed for the next rice lot; stock consolidated in row B' } },
        [L2]: { packages: 180, counted: true, receiptKg: 9000, bay: 'Shed 12, bay A03', at: at(6), by: 'Nasrin Sultana' },
      },
    },
    exitAt: at(29.75), exitGate: 'Border gate 2', emptyWeighed: true,
    events: {},
  },
  {
    id: 'V-26-C5520', plate: 'WB 19 K 5520', kind: 'foreign', vehicleClass: '10-wheel truck', axles: 3,
    driver: { name: 'Sukumar Pal', nid: 'Car Pass driver ID 7124', licence: 'DL-71231' }, carPass: 'CP-BEN-26-76301',
    manifests: [MID], enteredBy: JAMUNA, enteredAt: at(2.1),
    stage: 'Exited',
    gateIn: { at: at(3.1), gate: 'Border gate 1', lane: 'Lane 1', by: 'Abdul Karim' },
    weigh: { kg: 15120, at: at(3.63), scale: 'Scale 1', source: 'Device', declaredKg: 15000, overTolerance: false },
    transferredLines: [L3],
    transfers: [
      { line: L3, plate: 'Jessore-TA 27-4410', kg: 8250, at: at(6.5), by: 'Rubina Yasmin' },
      { line: L3, plate: 'Jessore-TA 33-9087', kg: 6750, at: at(6.92), by: 'Rubina Yasmin' },
    ],
    exitAt: at(7.63), exitGate: 'Border gate 2', emptyWeighed: true,
    events: {},
  },
];

const release = (h, ref, kg) => ({ at: at(h), source: 'BNSW', ref, kg, exitNotes: {} });
const boes = [
  { id: 'BOE-460-3', type: 'C', office: '601', reg: 'C-46031', date: '2026-12-05', manifest: MID, importer: RAHMAN, agency: JAMUNA, lines: [L3],
    recordedAt: at(3.75), lodgedBy: 'Arif Hasan', source: 'BNSW', release: release(7.25, 'RO 601/2026/16031', 15000), deliveredKg: 15000, closed: true, closedAt: at(8.53) },
  { id: 'BOE-460-1', type: 'C', office: '601', reg: 'C-46044', date: '2026-12-06', manifest: MID, importer: RAHMAN, agency: PADMA, lines: [L1],
    recordedAt: at(28), lodgedBy: 'Delwar Hossain', source: 'BNSW', release: release(51, 'RO 601/2026/16044', 18000), deliveredKg: 18000, closed: true, closedAt: at(52.97) },
  { id: 'BOE-460-2', type: 'C', office: '601', reg: 'C-46052', date: '2026-12-06', manifest: MID, importer: RAHMAN, agency: PADMA, lines: [L2],
    recordedAt: at(28.5), lodgedBy: 'Delwar Hossain', source: 'BNSW', release: release(54.5, 'RO 601/2026/16052', 9000), deliveredKg: 9000, closed: true, closedAt: at(56.13) },
];

const slot = (plate, entered, kg, loaded, pass, extra) => ({ plate, entryPass: `EP-26-4${pass.slice(-4)}`, enteredAt: at(entered), load: { kg, lockedAt: at(loaded), lockedBy: 'Nasrin Sultana' }, pass, ...extra });
const deliveryRequests = [
  { id: 'DR-2026-0288', boe: 'BOE-460-3', day: at(3.9), kg: 15000, ceiling: 2, agency: JAMUNA, raisedAt: at(3.9), bill: 'BILL-0253', closed: true,
    slots: [
      slot('Jessore-TA 27-4410', 4.67, 8250, 6.5, 'BEN-PASS-004253', { fromTruck: 'WB 19 K 5520' }),
      slot('Jessore-TA 33-9087', 4.73, 6750, 6.92, 'BEN-PASS-004254', { fromTruck: 'WB 19 K 5520' }),
    ] },
  { id: 'DR-2026-0289', boe: 'BOE-460-1', day: at(51.67), kg: 18000, ceiling: 1, agency: PADMA, raisedAt: at(51.67), bill: 'BILL-0254', closed: true,
    slots: [slot('Jessore-TA 41-2205', 52.33, 18000, 52.58, 'BEN-PASS-004255')] },
  { id: 'DR-2026-0290', boe: 'BOE-460-2', day: at(54.83), kg: 9000, ceiling: 1, agency: PADMA, raisedAt: at(54.83), bill: 'BILL-0255', closed: true,
    slots: [slot('Dhaka Metro-TA 15-3390', 55.5, 9000, 55.75, 'BEN-PASS-004256')] },
];

const pass = (id, dr, plate, goods, kg, signed, used) => ({
  id, dr, plate, goods, kg, validDay: at(signed),
  approvals: {
    shed: { name: 'Nasrin Sultana', role: 'Shed in-charge', at: at(signed - 0.1), device: 'Shed 12 handheld' },
    aro: { name: 'Md. Jahid Hasan', role: 'Customs Assistant Revenue Officer', at: at(signed - 0.05), device: 'Phone' },
    signer: { name: 'Kamal Hossain', role: 'C&F authorized signer', at: at(signed), device: 'Phone' },
  },
  used: { at: at(used), gate: 'Inland gate', lane: 'Lane 1' }, invalidatedBy: null,
});
const passes = [
  pass('BEN-PASS-004253', 'DR-2026-0288', 'Jessore-TA 27-4410', 'Onion', 8250, 7.9, 8.42),
  pass('BEN-PASS-004254', 'DR-2026-0288', 'Jessore-TA 33-9087', 'Onion', 6750, 7.9, 8.53),
  pass('BEN-PASS-004255', 'DR-2026-0289', 'Jessore-TA 41-2205', 'Rice, parboiled', 18000, 52.75, 52.97),
  pass('BEN-PASS-004256', 'DR-2026-0290', 'Dhaka Metro-TA 15-3390', 'Cotton fabric rolls', 9000, 55.92, 56.13),
];

// `group` and `on` say what each charge was measured on, so Manifest tracking can sum by foreign truck, Bangladeshi
// truck and cargo line. Bills elsewhere in the demo carry neither; the page then groups them by their wording.
const charge = (what, qty, unit, rate, group, on) => ({ what, qty, unit, rate, group, on });
const bills = [
  { id: 'BILL-0253', paymentId: 'PAY-601-26-0253', party: JAMUNA, for: { kind: 'dr', id: 'DR-2026-0288' }, raisedAt: at(7.75),
    lines: [
      charge('Entrance fee, foreign truck', 1, 'truck', 184.7, 'foreign', 'WB 19 K 5520'),
      charge('Weighing, 15 t', 15, 'tonne', 76.83, 'foreign', 'WB 19 K 5520'),
      charge('Entrance fee, receiving truck', 1, 'truck', 153.58, 'local', 'Jessore-TA 27-4410'),
      charge('Entrance fee, receiving truck', 1, 'truck', 153.58, 'local', 'Jessore-TA 33-9087'),
      charge('Transfer, truck to truck, 8 t', 8, 'tonne', 140.45, 'handling', L3),
      charge('Transfer, truck to truck, 7 t', 7, 'tonne', 140.45, 'handling', L3),
    ],
    status: 'Paid', paidAt: at(7.9), provider: 'Online payment gateway, mobile, ref PG-00212' },
  { id: 'BILL-0254', paymentId: 'PAY-601-26-0254', party: PADMA, for: { kind: 'dr', id: 'DR-2026-0289' }, raisedAt: at(51.67),
    lines: [
      charge('Entrance fee, foreign truck', 1, 'truck', 184.7, 'foreign', 'WB 25 F 1180'),
      charge('Weighing, 27 t', 27, 'tonne', 76.83, 'foreign', 'WB 25 F 1180'),
      charge('Overnight stay, 1 night', 1, 'night', 190.17, 'foreign', 'WB 25 F 1180'),
      charge('Entrance fee, delivery truck', 1, 'truck', 153.58, 'local', 'Jessore-TA 41-2205'),
      charge('Unloading, forklift, 18 t', 18, 'tonne', 140.45, 'handling', L1),
      charge('Warehouse rent, days 1 to 10, 18 t', 18, 'tonne', 21.5, 'storage', L1),
      charge('Loading, manual, 18 t', 18, 'tonne', 76.83, 'handling', L1),
    ],
    status: 'Paid', paidAt: at(51.87), provider: 'Online payment gateway, card, ref PG-00213' },
  { id: 'BILL-0255', paymentId: 'PAY-601-26-0255', party: PADMA, for: { kind: 'dr', id: 'DR-2026-0290' }, raisedAt: at(54.83),
    lines: [
      charge('Entrance fee, delivery truck', 1, 'truck', 153.58, 'local', 'Dhaka Metro-TA 15-3390'),
      charge('Unloading, manual, 9 t', 9, 'tonne', 76.83, 'handling', L2),
      charge('Warehouse rent, days 1 to 10, 9 t', 9, 'tonne', 21.5, 'storage', L2),
      charge('Loading, manual, 9 t', 9, 'tonne', 76.83, 'handling', L2),
    ],
    status: 'Paid', paidAt: at(55.03), provider: 'Online payment gateway, card, ref PG-00214' },
];

// `kind` files each event under a timeline filter; `key` marks the milestones shown under Key events.
let n = 0;
const ev = (h, text, by, role, source, kind, key = false, detail) => ({ id: `E-460-${++n}`, at: at(h), text, detail, record: MID, by, role, source, kind, key });
const events = [
  ev(0, `Manifest ${MID} arrived from BNSW`, 'BNSW', 'Customs system', 'BNSW', 'change', true, '3 cargo lines, 42,000 kg declared: Rice, parboiled 18,000 kg; Cotton fabric rolls 9,000 kg; Onion 15,000 kg. Version 1.'),
  ev(0.5, 'Rahman Traders Ltd appointed Jamuna C&F Services', 'Nusrat Jahan', 'Importer user', 'IBMS', 'change', true, 'Lines 1, 2 and 3'),
  ev(2.87, 'Foreign truck WB 25 F 1180 admitted at Border gate 1, Lane 1', 'Abdul Karim', 'Gate officer', 'Device', 'truck', true),
  ev(3.1, 'Foreign truck WB 19 K 5520 admitted at Border gate 1, Lane 1', 'Abdul Karim', 'Gate officer', 'Device', 'truck'),
  ev(3.4, 'WB 25 F 1180 weighed 27,160 kg on Scale 2', 'Scale 2', 'Weighbridge', 'Device', 'truck'),
  ev(3.63, 'WB 19 K 5520 weighed 15,120 kg on Scale 1', 'Scale 1', 'Weighbridge', 'Device', 'truck'),
  ev(3.75, 'Bill of Entry C 601 C-46031 lodged for Rahman Traders Ltd', 'Arif Hasan', 'C&F agent user', 'BNSW', 'customs', true, 'Claims line 3'),
  ev(3.9, 'Delivery Request DR-2026-0288 raised: 15,000 kg on up to 2 trucks', 'Arif Hasan', 'C&F agent user', 'IBMS', 'customs'),
  ev(4.67, 'Receiving truck Jessore-TA 27-4410 admitted at the inland gate', 'Sharmin Akter', 'Gate officer', 'Device', 'truck'),
  ev(4.73, 'Receiving truck Jessore-TA 33-9087 admitted at the inland gate', 'Sharmin Akter', 'Gate officer', 'Device', 'truck'),
  ev(5.42, 'Received 18,000 kg of Rice, parboiled from WB 25 F 1180 into Shed 12, bay A02', 'Nasrin Sultana', 'Shed in-charge', 'IBMS', 'truck', true, 'Quantity measured at the shed'),
  ev(6, 'Received 9,000 kg of Cotton fabric rolls from WB 25 F 1180 into Shed 12, bay A03', 'Nasrin Sultana', 'Shed in-charge', 'IBMS', 'truck'),
  ev(6.5, 'Transferred 8,250 kg of Onion to Jessore-TA 27-4410', 'Rubina Yasmin', 'Transshipment officer', 'IBMS', 'truck', false, 'Truck to truck'),
  ev(6.92, 'Transferred 6,750 kg of Onion to Jessore-TA 33-9087', 'Rubina Yasmin', 'Transshipment officer', 'IBMS', 'truck', false, 'Truck to truck'),
  ev(7.25, 'Customs released Bill of Entry C 601 C-46031', 'BNSW', 'Customs system', 'BNSW', 'customs', true, 'Release order RO 601/2026/16031'),
  ev(7.63, 'Foreign truck WB 19 K 5520 left the port at Border gate 2', 'Automated exit check', 'Gate', 'Device', 'truck'),
  ev(7.75, 'Bill PAY-601-26-0253 raised', 'IBMS', 'Billing', 'IBMS', 'money'),
  ev(7.9, 'Bill PAY-601-26-0253 paid', 'Online payment gateway', 'Payment provider', 'IBMS', 'money', true),
  ev(8.42, 'Receiving truck Jessore-TA 27-4410 left the port at the inland gate', 'Automated exit check', 'Gate', 'Device', 'truck'),
  ev(8.53, 'Receiving truck Jessore-TA 33-9087 left the port at the inland gate', 'Automated exit check', 'Gate', 'Device', 'truck'),
  ev(8.53, 'Bill of Entry C 601 C-46031 closed: every claimed kilogram out', 'IBMS', 'System', 'IBMS', 'customs'),
  ev(26.2, 'Rahman Traders Ltd changed agency: Jamuna C&F Services to Padma C&F Agency', 'Nusrat Jahan', 'Importer user', 'IBMS', 'change', true, 'Lines 1, 2 and 3'),
  ev(27.33, 'Rice, parboiled moved: Shed 12, bay A02 to bay B03', 'Mizanur Rahman', 'Warehouse officer', 'IBMS', 'truck', false, 'Bay A02 freed for the next rice lot; stock consolidated in row B'),
  ev(28, 'Bill of Entry C 601 C-46044 lodged for Rahman Traders Ltd', 'Delwar Hossain', 'C&F agent user', 'BNSW', 'customs', true, 'Claims line 1'),
  ev(28.5, 'Bill of Entry C 601 C-46052 lodged for Rahman Traders Ltd', 'Delwar Hossain', 'C&F agent user', 'BNSW', 'customs', false, 'Claims line 2'),
  ev(29.75, 'Foreign truck WB 25 F 1180 left the port at Border gate 2', 'Automated exit check', 'Gate', 'Device', 'truck'),
  ev(51, 'Customs released Bill of Entry C 601 C-46044', 'BNSW', 'Customs system', 'BNSW', 'customs', true, 'Release order RO 601/2026/16044'),
  ev(51.67, 'Delivery Request DR-2026-0289 raised: 18,000 kg on 1 truck', 'Delwar Hossain', 'C&F agent user', 'IBMS', 'customs'),
  ev(51.87, 'Bill PAY-601-26-0254 paid', 'Online payment gateway', 'Payment provider', 'IBMS', 'money', true),
  ev(52.33, 'Delivery truck Jessore-TA 41-2205 admitted at the inland gate', 'Sharmin Akter', 'Gate officer', 'Device', 'truck'),
  ev(52.58, 'Loaded 18,000 kg onto Jessore-TA 41-2205', 'Nasrin Sultana', 'Shed in-charge', 'IBMS', 'truck'),
  ev(52.97, 'Delivery truck Jessore-TA 41-2205 left the port at the inland gate', 'Automated exit check', 'Gate', 'Device', 'truck'),
  ev(54.5, 'Customs released Bill of Entry C 601 C-46052', 'BNSW', 'Customs system', 'BNSW', 'customs', true, 'Release order RO 601/2026/16052'),
  ev(54.83, 'Delivery Request DR-2026-0290 raised: 9,000 kg on 1 truck', 'Delwar Hossain', 'C&F agent user', 'IBMS', 'customs'),
  ev(55.03, 'Bill PAY-601-26-0255 paid', 'Online payment gateway', 'Payment provider', 'IBMS', 'money', true),
  ev(55.5, 'Delivery truck Dhaka Metro-TA 15-3390 admitted at the inland gate', 'Sharmin Akter', 'Gate officer', 'Device', 'truck'),
  ev(55.75, 'Loaded 9,000 kg onto Dhaka Metro-TA 15-3390', 'Nasrin Sultana', 'Shed in-charge', 'IBMS', 'truck'),
  ev(56.13, 'Delivery truck Dhaka Metro-TA 15-3390 left the port at the inland gate', 'Automated exit check', 'Gate', 'Device', 'truck'),
  ev(56.15, `Manifest ${MID} closed`, 'IBMS', 'System', 'IBMS', 'change', true, 'Every truck out, every line cleared, every bill paid and no case open.'),
];

export function closedManifestDemo() {
  return { manifests: [manifest], visits, boes, deliveryRequests, passes, bills, events };
}

// Adds the closed manifest's records to a record saved before it existed, once.
export function withClosedManifest(saved) {
  if (!saved.manifests || saved.manifests.some((m) => m.id === MID)) return saved;
  const demo = closedManifestDemo();
  return {
    ...saved,
    manifests: [...saved.manifests, ...demo.manifests],
    visits: [...(saved.visits ?? []), ...demo.visits],
    boes: [...(saved.boes ?? []), ...demo.boes],
    deliveryRequests: [...(saved.deliveryRequests ?? []), ...demo.deliveryRequests],
    passes: [...(saved.passes ?? []), ...demo.passes],
    bills: [...(saved.bills ?? []), ...demo.bills],
    events: [...(saved.events ?? []), ...demo.events],
  };
}
