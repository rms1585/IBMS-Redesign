import { useCallback, useEffect, useState } from 'react';
import { Box, Button, Card, IconButton, Stack, Tab, Tabs, Tooltip, Typography } from '@mui/material';
import { useSearchParams } from 'react-router-dom';
import { LocalShippingRoundedIcon, ScanRoundedIcon } from '../components/icons';
import { PageHeader, SearchField } from '../components/common';
import { useRole } from '../RoleContext';
import { useStoredState } from '../demo/PortStore';
import { billableTonnes, formatKg, searchKey, tons } from '../demo/format';
import { ActionFoot, Bench, ChoiceBlocks, Confirmation, DecisionSection, EquipmentField, InfoReveal, infoSurface, Plate, QueueList, QueueViewCaption, QueueViewMenu, ResponsiveTable, StickyQueueHead } from '../demo/ui';
import { initialEquipment } from './Equipment';
import { Tile } from './Warehousing';
import TransferRequests from './TransferRequests';
import { useT, tr } from '../i18n/LanguageContext';

// Transshipment management and history (product owner, 2026-12-03). Posting sends a foreign truck to a transshipment
// shed; its C&F agency assigns the Bangladeshi trucks that take the goods straight from it. The list has two tabs.
// Approval needed: the officer checks the truck, its lines and the Bangladeshi trucks, tags the labour association,
// picks any equipment and approves. Waiting for unloading: the officer types the start and end times and completes the
// transfer, which moves the truck to Transshipment history. The older transfer-request screen still opens at ?view=transfer.

const ASSOCIATIONS = ['Benapole Port Labour Association No. 1', 'Benapole Port Labour Association No. 2', 'Benapole Port Labour Association No. 3'];
const NO_STATE = { approved: {}, done: {} };
const NO_TIMERS = {};
const ago = (h) => new Date(Date.now() - h * 3600000).toISOString();
const hhmmOf = (iso) => (iso ? new Date(new Date(iso).getTime() + 6 * 3600000).toISOString().slice(11, 16) : '–');
const shortLabour = (a) => (a ? a.replace('Benapole Port ', '') : '–');

const bd = (plate, type, kg, driver, gate) => ({ plate, type, kg, driver, gate });
const line = (goods, importer, kg, packages, unit, category) => ({ goods, importer, kg, packages, unit, category });

// Foreign trucks Posting sent to a transshipment shed, each with the Bangladeshi trucks its C&F agency assigned.
const TRUCKS = [
  { id: 'TS-5512', plate: 'WB 37 C 5512', vehicleClass: '10-wheel truck', manifest: '2026/601/08841', agency: 'Jamuna C&F Services', weighedKg: 8120, shed: 'Shed 9', proposedBy: 'Farhana Yasmin', at: ago(1.2),
    lines: [line('Lentils, red, split', 'Delta Foods Ltd', 8000, 400, 'bags', 'perishable')],
    bd: [bd('Jessore-TA 11-4418', '6-wheel truck · 10 t', 4000, 'Abdul Karim', ago(0.9)), bd('Jessore-TA 11-5021', '6-wheel truck · 7.5 t', 2500, 'Monir Hossain', ago(0.5)), bd('Khulna-TA 14-7730', '4-wheel truck · 2.5 t', 1500, 'Rafiq Mia', null)] },
  { id: 'TS-2209', plate: 'WB 18 F 2209', vehicleClass: '12-wheel truck', manifest: '2026/601/08938', agency: 'Padma C&F Agency', weighedKg: 15460, shed: 'Shed 9', proposedBy: 'Farhana Yasmin', at: ago(1.6),
    lines: [line('Onions', 'Bharat Agro Imports', 9000, 360, 'bags', 'perishable'), line('Potatoes, fresh', 'Bharat Agro Imports', 6000, 240, 'bags', 'perishable')],
    bd: [bd('Dhaka Metro-TA 15-3381', '6-wheel truck · 10 t', 4000, 'Selim Reza', ago(1.1)), bd('Dhaka Metro-TA 19-0472', '6-wheel truck · 8 t', 3000, 'Jahangir Alam', ago(0.8)), bd('Jessore-TA 12-6619', '6-wheel truck · 8 t', 3000, 'Babul Sheikh', ago(0.6)), bd('Khulna-TA 11-2045', '4-wheel truck · 5 t', 2500, 'Nurul Amin', null), bd('Satkhira-TA 11-0938', '4-wheel truck · 5 t', 2500, 'Kamrul Hasan', null)] },
  { id: 'TS-6640', plate: 'WB 29 A 6640', vehicleClass: '10-wheel truck', manifest: '2026/601/08944', agency: 'Jamuna C&F Services', weighedKg: 6230, shed: 'Open yard B', proposedBy: 'Farhana Yasmin', at: ago(2.1),
    lines: [line('Fresh apples', 'Delta Foods Ltd', 6000, 300, 'cartons', 'perishable')],
    bd: [bd('Chattogram-TA 18-2276', '6-wheel truck · 10 t', 4000, 'Shafiqul Islam', ago(1.4)), bd('Jessore-TA 13-8804', '4-wheel truck · 3.5 t', 2000, 'Alamgir Hossain', null)] },
  { id: 'TS-1078', plate: 'WB 33 K 1078', vehicleClass: '10-wheel truck', manifest: '2026/601/08951', agency: 'Padma C&F Agency', weighedKg: 9180, shed: 'Shed 9', proposedBy: 'Farhana Yasmin', at: ago(2.6),
    lines: [line('Green chillies', 'Rahman Traders Ltd', 9000, 450, 'crates', 'perishable')],
    bd: [bd('Jessore-TA 14-1120', '6-wheel truck · 8 t', 3000, 'Mizanur Rahman', ago(2)), bd('Jessore-TA 11-7712', '6-wheel truck · 8 t', 2500, 'Habib Ullah', ago(1.7)), bd('Khulna-TA 16-4453', '4-wheel truck · 5 t', 2000, 'Sohel Rana', null), bd('Narail-TA 11-0217', '4-wheel truck · 1.5 t', 1500, 'Liton Das', null)] },
  { id: 'TS-3315', plate: 'WB 40 D 3315', vehicleClass: '12-wheel truck', manifest: '2026/601/08957', agency: 'Jamuna C&F Services', weighedKg: 12340, shed: 'Shed 9', proposedBy: 'Farhana Yasmin', at: ago(3),
    lines: [line('Oranges, fresh', 'Delta Foods Ltd', 7000, 350, 'cartons', 'perishable'), line('Grapes, fresh', 'Delta Foods Ltd', 5000, 250, 'cartons', 'perishable')],
    bd: [bd('Dhaka Metro-TA 21-5560', '6-wheel truck · 10 t', 4000, 'Ariful Haque', ago(2.4)), bd('Dhaka Metro-TA 13-9087', '6-wheel truck · 8 t', 3000, 'Shamim Ahmed', ago(2.2)), bd('Bogura-TA 12-3341', '6-wheel truck · 8 t', 3000, 'Mostafa Kamal', ago(1.9)), bd('Jessore-TA 15-6028', '4-wheel truck · 5 t', 2000, 'Rubel Hossain', null)] },
  // Approved by the warehouse already: wait for the transfer.
  { id: 'TS-4471', plate: 'WB 21 B 4471', vehicleClass: '10-wheel truck', manifest: '2026/601/08926', agency: 'Padma C&F Agency', weighedKg: 7140, shed: 'Shed 9', proposedBy: 'Farhana Yasmin', at: ago(4.5),
    lines: [line('Tomatoes, fresh', 'Rahman Traders Ltd', 7000, 350, 'crates', 'perishable')],
    bd: [bd('Jessore-TA 12-3307', '6-wheel truck · 10 t', 4000, 'Tariqul Islam', ago(3.8)), bd('Jessore-TA 16-5512', '6-wheel truck · 8 t', 3000, 'Faruk Ahmed', ago(3.5))],
    approved: { association: 'Benapole Port Labour Association No. 1', equipment: ['Forklift 3 t'], by: 'Shahidul Islam', at: ago(3.2) } },
  { id: 'TS-8830', plate: 'WB 16 E 8830', vehicleClass: '12-wheel truck', manifest: '2026/601/08919', agency: 'Jamuna C&F Services', weighedKg: 14220, shed: 'Shed 9', proposedBy: 'Farhana Yasmin', at: ago(5),
    lines: [line('Cauliflower', 'Bharat Agro Imports', 8000, 400, 'crates', 'perishable'), line('Cabbage', 'Bharat Agro Imports', 6000, 300, 'crates', 'perishable')],
    bd: [bd('Dhaka Metro-TA 17-2290', '6-wheel truck · 10 t', 4000, 'Anwar Hossain', ago(4.2)), bd('Dhaka Metro-TA 22-0815', '6-wheel truck · 10 t', 4000, 'Delwar Hossain', ago(4)), bd('Khulna-TA 13-6604', '6-wheel truck · 8 t', 3000, 'Imran Khan', ago(3.6)), bd('Jessore-TA 11-9930', '6-wheel truck · 8 t', 3000, 'Nasir Uddin', ago(3.4))],
    approved: { association: 'Benapole Port Labour Association No. 2', equipment: [], by: 'Shahidul Islam', at: ago(3.8) } },
  { id: 'TS-5096', plate: 'WB 27 H 5096', vehicleClass: '10-wheel truck', manifest: '2026/601/08931', agency: 'Padma C&F Agency', weighedKg: 5110, shed: 'Open yard B', proposedBy: 'Farhana Yasmin', at: ago(5.5),
    lines: [line('Pomegranates', 'Delta Foods Ltd', 5000, 250, 'cartons', 'perishable')],
    bd: [bd('Chattogram-TA 14-7781', '6-wheel truck · 8 t', 3000, 'Rashed Karim', ago(4.6)), bd('Jessore-TA 13-2264', '4-wheel truck · 5 t', 2000, 'Masud Rana', ago(4.4))],
    approved: { association: 'Benapole Port Labour Association No. 3', equipment: ['Forklift 3 t', 'Reach stacker'], by: 'Shahidul Islam', at: ago(4.1) } },
  { id: 'TS-9902', plate: 'WB 12 G 9902', vehicleClass: '10-wheel truck', manifest: '2026/601/08922', agency: 'Jamuna C&F Services', weighedKg: 8060, shed: 'Shed 9', proposedBy: 'Farhana Yasmin', at: ago(6),
    lines: [line('Ginger, fresh', 'Rahman Traders Ltd', 8000, 320, 'bags', 'perishable')],
    bd: [bd('Jessore-TA 14-6650', '6-wheel truck · 10 t', 4000, 'Kawsar Ahmed', ago(5.1)), bd('Khulna-TA 12-3398', '6-wheel truck · 8 t', 3000, 'Sabbir Hossain', ago(4.9)), bd('Narail-TA 11-4402', '4-wheel truck · 1 t', 1000, 'Rana Sheikh', ago(4.7))],
    approved: { association: 'Benapole Port Labour Association No. 1', equipment: [], by: 'Shahidul Islam', at: ago(4.6) } },
];

// Transfers finished before today, for Transshipment history.
const HISTORY_DEMO = [
  { plate: 'WB 31 C 2018', vehicle: '10-wheel truck', manifest: '2026/601/08702', equipment: ['Forklift 3 t'], goods: 'Lentils, red, split', weight: '9,000 kg · 450 bags', party: 'Delta Foods Ltd · Jamuna C&F Services', trucks: ['Jessore-TA 11-2208', 'Jessore-TA 14-3317', 'Khulna-TA 12-0941'], shed: 'Shed 9', labour: 'Labour Association No. 1', time: '15:10–16:20', day: 'Yesterday' },
  { plate: 'WB 22 A 7714', vehicle: '12-wheel truck', manifest: '2026/601/08695', equipment: ['Forklift 5 t'], goods: 'Onions', weight: '12,000 kg · 480 bags', party: 'Bharat Agro Imports · Padma C&F Agency', trucks: ['Dhaka Metro-TA 18-2271', 'Dhaka Metro-TA 11-6603', 'Jessore-TA 12-0058', 'Satkhira-TA 11-4410'], shed: 'Shed 9', labour: 'Labour Association No. 2', time: '11:40–13:05', day: 'Yesterday' },
  { plate: 'WB 19 F 3360', vehicle: '10-wheel truck', manifest: '2026/601/08681', equipment: [], goods: 'Fresh apples', weight: '6,000 kg · 300 cartons', party: 'Delta Foods Ltd · Jamuna C&F Services', trucks: ['Chattogram-TA 21-1180', 'Jessore-TA 15-2296'], shed: 'Open yard B', labour: 'Labour Association No. 3', time: '09:15–10:00', day: 'Yesterday' },
  { plate: 'WB 35 K 6027', vehicle: '10-wheel truck', manifest: '2026/601/08644', equipment: ['Forklift 3 t'], goods: 'Green chillies', weight: '7,500 kg · 375 crates', party: 'Rahman Traders Ltd · Padma C&F Agency', trucks: ['Jessore-TA 13-7742', 'Khulna-TA 16-0019', 'Narail-TA 11-5536'], shed: 'Shed 9', labour: 'Labour Association No. 1', time: '16:30–17:25', day: '30 Nov' },
  { plate: 'WB 14 D 8851', vehicle: '10-wheel truck', manifest: '2026/601/08637', equipment: [], goods: 'Tomatoes, fresh', weight: '8,000 kg · 400 crates', party: 'Rahman Traders Ltd · Padma C&F Agency', trucks: ['Jessore-TA 11-3304', 'Jessore-TA 16-8817', 'Khulna-TA 14-2290'], shed: 'Shed 9', labour: 'Labour Association No. 2', time: '13:00–14:10', day: '30 Nov' },
  { plate: 'WB 28 B 4402', vehicle: '12-wheel truck', manifest: '2026/601/08610', equipment: ['Forklift 5 t'], goods: 'Oranges, fresh', weight: '10,000 kg · 500 cartons', party: 'Delta Foods Ltd · Jamuna C&F Services', trucks: ['Dhaka Metro-TA 14-7789', 'Dhaka Metro-TA 20-3315', 'Bogura-TA 11-6620'], shed: 'Shed 9', labour: 'Labour Association No. 1', time: '10:20–11:45', day: '29 Nov' },
  { plate: 'WB 11 H 1937', vehicle: '12-wheel truck', manifest: '2026/601/08598', equipment: ['Forklift 5 t'], goods: 'Potatoes, fresh', weight: '11,000 kg · 440 bags', party: 'Bharat Agro Imports · Padma C&F Agency', trucks: ['Jessore-TA 12-9902', 'Jessore-TA 14-0076', 'Satkhira-TA 11-2281', 'Khulna-TA 11-8834'], shed: 'Shed 9', labour: 'Labour Association No. 3', time: '15:45–17:10', day: '29 Nov' },
  { plate: 'WB 39 E 5524', vehicle: '6-wheel truck', manifest: '2026/601/08583', equipment: [], goods: 'Grapes, fresh', weight: '4,000 kg · 200 cartons', party: 'Delta Foods Ltd · Jamuna C&F Services', trucks: ['Chattogram-TA 16-4408', 'Jessore-TA 13-1159'], shed: 'Open yard B', labour: 'Labour Association No. 2', time: '08:50–09:30', day: '28 Nov' },
];

const totalKg = (t) => t.lines.reduce((n, l) => n + l.kg, 0);

// The foreign truck as Posting sent it: the plate on top, then the facts and where each line goes.
// Space needed, with the unit written in full (product owner, 2026-12-03).

function TruckHead({ t }) {
  return (
    <Box>
      <Plate size="hero">{t.plate}</Plate>
      <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>{t.vehicleClass} · {tr('manifest')} {t.manifest} · {t.agency}</Typography>
    </Box>
  );
}

function ForeignTruck({ t }) {
  return (
    <>
      <Box sx={{ display: 'grid', gap: 1.5, gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', '@container (max-width: 420px)': { gridTemplateColumns: 'minmax(0, 1fr)' } }}>
        <Tile label="Space needed" value={tons(billableTonnes(t.weighedKg))} />
        <Tile label="Weighed" value={formatKg(t.weighedKg)} />
        <Tile label="Packages" value={`${t.lines.reduce((n, l) => n + l.packages, 0).toLocaleString('en-US')} ${new Set(t.lines.map((l) => l.unit)).size === 1 ? tr(t.lines[0].unit) : tr('packages')}`} />
      </Box>
      <Box>
        <Typography variant="subtitle1">{tr('Where each line goes')}</Typography>
        <Stack spacing={1} sx={{ mt: 1 }}>
          {t.lines.map((l) => (
            <Stack key={l.goods} direction="row" alignItems="center" justifyContent="space-between" spacing={2} sx={{ ...infoSurface, px: 1.5, py: 1.25 }}>
              <Box sx={{ minWidth: 0 }}>
                <Typography variant="body2" sx={{ fontWeight: 600 }}>{l.goods}</Typography>
                <Typography variant="caption" color="text.secondary">{l.importer} · {formatKg(l.kg)} · {l.packages.toLocaleString('en-US')} {tr(l.unit)} · {tr(l.category)}</Typography>
              </Box>
              <Typography variant="body2" sx={{ whiteSpace: 'nowrap' }}>{t.shed} · {tr('transshipment')}</Typography>
            </Stack>
          ))}
        </Stack>
      </Box>
    </>
  );
}

const clock = (ms) => {
  const s = Math.max(0, Math.floor(ms / 1000));
  const p = (n) => String(n).padStart(2, '0');
  return `${p(Math.floor(s / 3600))}:${p(Math.floor(s / 60) % 60)}:${p(s % 60)}`;
};

// Waiting for unloading only: how long this Bangladeshi truck has been loading. A foreign truck fills one Bangladeshi
// truck at a time, so Start now is off on the others while one runs.
function LoadingTimer({ timer, blocked, onStart, onStop }) {
  const running = Boolean(timer?.start && !timer.end);
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    if (!running) return undefined;
    setNow(Date.now());
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [running]);
  const elapsed = timer?.start ? (timer.end ? new Date(timer.end) : now) - new Date(timer.start) : 0;
  return (
    <Stack direction="row" justifyContent="space-between" alignItems="center" spacing={1} sx={{ mt: 1, pt: 1.25, borderTop: '1px dashed', borderColor: 'divider' }}>
      <Stack direction="row" alignItems="center" spacing={0.75} sx={running ? { px: 1, py: 0.25, borderRadius: 1, bgcolor: 'success.lighter', color: 'success.dark' } : { color: timer?.end ? 'text.primary' : 'text.secondary' }}>
        {running && <Box sx={{ width: 8, height: 8, borderRadius: '50%', bgcolor: 'success.main', '@keyframes tsPulse': { '0%, 100%': { opacity: 1 }, '50%': { opacity: 0.25 } }, animation: 'tsPulse 1.2s ease-in-out infinite' }} />}
        <Typography variant="subtitle2" component="span" role="timer" aria-live="off" sx={{ fontVariantNumeric: 'tabular-nums' }}>{clock(elapsed)}</Typography>
      </Stack>
      {timer?.end ? (
        <Typography variant="body2" color="text.secondary">{tr('Stopped')}</Typography>
      ) : running ? (
        <Button size="small" variant="contained" color="error" disableElevation onClick={onStop}>{tr('Stop now')}</Button>
      ) : (
        <Button size="small" variant="contained" color="success" disableElevation disabled={blocked} onClick={onStart}>{tr('Start now')}</Button>
      )}
    </Stack>
  );
}

// The Bangladeshi trucks the C&F agency assigned to take this foreign truck's goods.
function ReceivingTrucks({ t, timers, setTimers }) {
  const keyOf = (b) => `${t.id}|${b.plate}`;
  const busy = timers ? t.bd.some((b) => timers[keyOf(b)]?.start && !timers[keyOf(b)].end) : false;
  const stamp = (b, field) => setTimers((all) => ({ ...all, [keyOf(b)]: { ...all[keyOf(b)], [field]: new Date().toISOString() } }));
  const row = (k, v) => (
    <Stack direction="row" justifyContent="space-between" spacing={1}>
      <Typography variant="body2" color="text.secondary">{tr(k)}</Typography>
      <Typography variant="body2" sx={{ textAlign: 'right' }}>{v}</Typography>
    </Stack>
  );
  return (
    <Box>
      <Stack direction="row" justifyContent="space-between" alignItems="baseline" spacing={2} flexWrap="wrap">
        <Typography variant="subtitle1">{tr('Bangladeshi trucks to receive the goods')}</Typography>
        <Typography variant="caption" color="text.secondary">{tr('Assigned by')} {t.agency}</Typography>
      </Stack>
      <Box sx={{ mt: 1, display: 'grid', gap: 1.5, gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', '@container (max-width: 520px)': { gridTemplateColumns: 'minmax(0, 1fr)' } }}>
        {t.bd.map((b) => (
          <Box key={b.plate} sx={timers ? { px: 1.5, py: 1.25, border: 1, borderColor: timers[keyOf(b)]?.start && !timers[keyOf(b)].end ? 'success.main' : 'divider', borderRadius: 1.5 } : { ...infoSurface, px: 1.5, py: 1.25 }}>
            <Stack direction="row" spacing={1.25} alignItems="center" sx={{ mb: 0.75 }}>
              <Box sx={{ width: 36, height: 36, flexShrink: 0, borderRadius: '50%', bgcolor: 'warning.lighter', color: 'warning.dark', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <LocalShippingRoundedIcon sx={{ fontSize: 20 }} />
              </Box>
              <Box sx={{ minWidth: 0 }}>
                <Typography variant="subtitle2">{b.plate}</Typography>
                <Typography variant="caption" color="text.secondary">{b.type.split(' · ')[0]}</Typography>
              </Box>
            </Stack>
            <Stack sx={{ gap: '8px', pt: 0.5, pb: 0.5 }}>
              {row('Capacity', b.type.includes(' · ') ? tons(parseFloat(b.type.split(' · ')[1])) : '–')}
              {row('Driver', b.driver)}
            </Stack>
            {timers && (
              <LoadingTimer
                timer={timers[keyOf(b)]}
                blocked={busy}
                onStart={() => stamp(b, 'start')}
                onStop={() => stamp(b, 'end')}
              />
            )}
          </Box>
        ))}
      </Box>
    </Box>
  );
}

const TAB_LABELS = { approve: 'Approval needed', unload: 'Waiting for unloading' };

function TransshipBench({ onDone }) {
  const { role } = useRole();
  const [work, setWork] = useStoredState('transshipmentBench', NO_STATE);
  const [machines] = useStoredState('equipmentCategories', initialEquipment);
  const [timers, setTimers] = useStoredState('transshipmentTimers', NO_TIMERS);
  const [tab, setTab] = useState('approve');
  const [q, setQ] = useState('');
  const [selBy, setSelBy] = useState({});
  const [forms, setForms] = useState({});
  const approvalOf = (t) => work.approved[t.id] ?? t.approved;
  const k = searchKey(q);
  const onTab = (x) => (approvalOf(x) ? 'unload' : 'approve');
  const pending = TRUCKS.filter((x) => !work.done[x.id]);
  const matches = (x) => !k || searchKey(`${x.plate} ${x.manifest} ${x.agency} ${x.lines.map((l) => l.goods).join(' ')} ${x.bd.map((b) => b.plate).join(' ')}`).includes(k);
  // Both tabs are counted so the pills show how many match the search on each (same as Warehousing, 2026-12-15).
  const lists = Object.fromEntries(Object.keys(TAB_LABELS).map((key) => [key, pending.filter((x) => onTab(x) === key && matches(x))]));
  const views = Object.entries(TAB_LABELS).map(([value, label]) => ({ value, label, count: lists[value].length }));
  const list = lists[tab];
  const t = list.find((x) => x.id === selBy[tab]) ?? list[0];
  const f = t ? forms[t.id] ?? { association: '', equipment: [] } : null;
  const setF = (patch) => setForms((all) => ({ ...all, [t.id]: { ...f, ...patch } }));
  const approval = t ? approvalOf(t) : null;

  const approve = useCallback(() => {
    if (!t || !f.association) return;
    setWork((w) => ({ ...w, approved: { ...w.approved, [t.id]: { association: f.association, equipment: f.equipment.map((c) => machines.find((m) => m.code === c)?.name ?? c), by: role.person, at: new Date().toISOString() } } }));
    onDone(`${t.plate} approved. It moved to Waiting for unloading`);
  }, [t, f, machines, role.person, setWork, onDone]);

  // Unloading completed opens only once every Bangladeshi truck has a start and an end on its timer.
  const runs = t ? t.bd.map((b) => timers[`${t.id}|${b.plate}`]) : [];
  const blocker = !t ? null : runs.every((r) => r?.start && r?.end) ? null : 'Finish loading every Bangladeshi truck.';
  const complete = useCallback(() => {
    if (!t || blocker) return;
    const starts = runs.map((r) => r.start).sort();
    const ends = runs.map((r) => r.end).sort();
    setWork((w) => ({ ...w, done: { ...w.done, [t.id]: { start: starts[0], end: ends[ends.length - 1], loads: t.bd.map((b, i) => ({ plate: b.plate, start: runs[i].start, end: runs[i].end })), by: role.person, at: new Date().toISOString() } } }));
    onDone(`${t.plate} unloaded. It is now in Transshipment history`);
  }, [t, runs, blocker, role.person, setWork, onDone]);

  // Scan number plate: the demo reads the plate of another truck sent for transshipment and opens it on whichever tab
  // it waits in. A scan clears the search, so an earlier search cannot hide the truck it opens.
  const scan = () => {
    setQ('');
    const others = pending.filter((x) => x.id !== t?.id);
    if (!others.length) { onDone(pending.length ? `Plate read: ${pending[0].plate}. It is already open` : 'Plate read. No truck sent for transshipment has that plate'); return; }
    const hit = others[Math.floor(Math.random() * others.length)];
    setTab(onTab(hit));
    setSelBy((m) => ({ ...m, [onTab(hit)]: hit.id }));
    onDone(`Plate read: ${hit.plate}. Opened in ${TAB_LABELS[onTab(hit)]}`);
  };

  return (
    <Bench fill
      queue={(
        <Stack spacing={1.5} useFlexGap>
          {/* Same head as Warehousing (product owner, 2026-12-15): search, scan and a filter for the view (2026-12-15), sticky
              at the top of the card while the trucks scroll under it. */}
          <StickyQueueHead>
            <Stack direction="row" spacing={1} alignItems="center">
              <SearchField value={q} onChange={setQ} placeholder="Search trucks" sx={{ minWidth: 0, flex: 1 }} />
              <Tooltip title={tr('Scan number plate')}>
                <IconButton aria-label={tr('Scan number plate')} onClick={scan} sx={{ border: 1, borderColor: 'divider', borderRadius: 1, width: 40, height: 40, color: 'text.secondary' }}>
                  <ScanRoundedIcon fontSize="small" />
                </IconButton>
              </Tooltip>
              <QueueViewMenu title="Show" value={tab} onChange={setTab} options={views} />
            </Stack>
            <QueueViewCaption label={TAB_LABELS[tab]} count={lists[tab].length} />
          </StickyQueueHead>
          <QueueList
            title="Sent for transshipment"
            noHeader
            items={list}
            selected={t?.id}
            onSelect={(id) => setSelBy((m) => ({ ...m, [tab]: id }))}
            empty={k ? tr('Nothing matches. Try the plate without spaces.') : tab === 'approve' ? tr('No truck waiting for approval.') : tr('No truck waiting for unloading.')}
            render={(x) => (
              <>
                <Plate>{x.plate}</Plate>
                <Typography variant="caption" color="text.secondary" component="div">{x.lines.length} {x.lines.length === 1 ? tr('line') : tr('lines')} · {x.shed} · {x.bd.length} {tr('Bangladeshi trucks')}</Typography>
              </>
            )}
          />
        </Stack>
      )}
      center={t ? (
        <Stack spacing={2.5}>
          {tab === 'approve' ? (
            <InfoReveal key={t.id} head={<TruckHead t={t} />}>
              <ForeignTruck t={t} />
              <ReceivingTrucks t={t} timers={null} setTimers={setTimers} />
            </InfoReveal>
          ) : (
            <>
              <TruckHead t={t} />
              <ForeignTruck t={t} />
              <ReceivingTrucks t={t} timers={timers} setTimers={setTimers} />
            </>
          )}
          {tab === 'approve' ? (
            <>
              <DecisionSection>
                <ChoiceBlocks label="Labour association" required value={f.association} onChange={(association) => setF({ association })} helper="The association chooses who comes. IBMS never tags individual labourers." options={ASSOCIATIONS.map((a) => ({ value: a, title: a }))} />
                <EquipmentField machines={machines} value={f.equipment} onChange={(equipment) => setF({ equipment })} />
              </DecisionSection>
              <ActionFoot label={tr('Approve')} onClick={approve} disabled={!f.association} extraBlocker={f.association ? undefined : { label: tr('Not yet'), text: tr('Choose the labour association.') }} />
            </>
          ) : (
            <>
              <Box sx={{ ...infoSurface, px: 2, py: 1 }}>
                {[
                  ['Labour association', approval?.association ?? '–'],
                  ['Equipment', approval?.equipment?.length ? approval.equipment.join(', ') : tr('None')],
                  ['Approved by', approval?.by ?? '–'],
                ].map(([key, val], j, arr) => (
                  <Stack key={key} direction="row" justifyContent="space-between" spacing={2} sx={{ py: 1, borderBottom: j < arr.length - 1 ? 1 : 0, borderColor: 'divider' }}>
                    <Typography variant="body2" color="text.secondary">{tr(key)}</Typography>
                    <Typography variant="body2" sx={{ textAlign: 'right' }}>{val}</Typography>
                  </Stack>
                ))}
              </Box>
              <ActionFoot label={tr('Unloading completed')} onClick={complete} disabled={Boolean(blocker)} extraBlocker={blocker ? { label: tr('Not yet'), text: tr(blocker) } : undefined} />
            </>
          )}
        </Stack>
      ) : <Typography variant="body2" color="text.secondary">{tab === 'approve' ? tr('No truck waiting for approval.') : tr('No truck waiting for unloading.')}</Typography>}
    />
  );
}

// Demo history: the Bangladeshi trucks loaded one after another inside the unloading window, with a few minutes
// between them for the next truck to back in.
const secOf = (hhmm) => Number(hhmm.slice(0, 2)) * 3600 + Number(hhmm.slice(3)) * 60;
const hhmmSec = (sec) => `${String(Math.floor(sec / 3600)).padStart(2, '0')}:${String(Math.floor(sec / 60) % 60).padStart(2, '0')}`;
function demoLoads(trucks, time) {
  const [from, to] = time.split('–').map(secOf);
  const gap = 180;
  const weights = [1.15, 0.85, 1.05, 0.95, 1].slice(0, trucks.length);
  const sum = weights.reduce((n, w) => n + w, 0);
  const work = to - from - gap * (trucks.length - 1);
  let at = from;
  return trucks.map((plate, i) => {
    const took = i === trucks.length - 1 ? to - at : Math.round((work * weights[i]) / sum) - ((i * 17 + 13) % 50);
    const start = at;
    at = start + took + gap;
    return { plate, range: `${hhmmSec(start)}–${hhmmSec(start + took)}`, took: took * 1000 };
  });
}

function TransshipHistory() {
  const [work] = useStoredState('transshipmentBench', NO_STATE);
  const [timers] = useStoredState('transshipmentTimers', NO_TIMERS);
  const [q, setQ] = useState('');
  const done = TRUCKS.filter((t) => work.done[t.id]).sort((a, b) => (work.done[a.id].at < work.done[b.id].at ? 1 : -1)).map((t) => {
    const d = work.done[t.id];
    const a = work.approved[t.id] ?? t.approved;
    const timed = t.bd.map((b) => {
      const r = d.loads?.find((x) => x.plate === b.plate) ?? timers[`${t.id}|${b.plate}`];
      return { plate: b.plate, range: r?.start && r?.end ? `${hhmmOf(r.start)}–${hhmmOf(r.end)}` : '–', took: r?.start && r?.end ? new Date(r.end) - new Date(r.start) : null };
    });
    // A record finished before the per-truck timers existed is spread over its unloading window like the demo rows.
    const loads = timed.some((l) => l.took != null) ? timed : demoLoads(t.bd.map((b) => b.plate), `${hhmmOf(d.start)}–${hhmmOf(d.end)}`);
    return {
      plate: t.plate,
      vehicle: t.vehicleClass,
      manifest: t.manifest,
      equipment: a?.equipment ?? [],
      loads,
      total: new Date(d.end) - new Date(d.start),
      goods: t.lines.map((l) => l.goods).join(' · '),
      weight: `${formatKg(totalKg(t))} · ${t.lines.reduce((n, l) => n + l.packages, 0).toLocaleString('en-US')} ${new Set(t.lines.map((l) => l.unit)).size === 1 ? tr(t.lines[0].unit) : tr('packages')}`,
      party: `${[...new Set(t.lines.map((l) => l.importer))].join(', ')} · ${t.agency}`,
      trucks: t.bd.map((b) => b.plate),
      shed: t.shed,
      labour: shortLabour(a?.association),
      time: `${hhmmOf(d.start)}–${hhmmOf(d.end)}`,
      day: 'Today',
    };
  });
  const k = searchKey(q);
  const demo = HISTORY_DEMO.map((r) => {
    const [from, to] = r.time.split('–').map(secOf);
    return { ...r, loads: demoLoads(r.trucks, r.time), total: (to - from) * 1000 };
  });
  const rows = [...done, ...demo].filter((r) => !k || searchKey(`${r.plate} ${r.manifest} ${r.goods} ${r.party} ${r.trucks.join(' ')}`).includes(k));
  return (
    <Card sx={{ p: 3 }}>
      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} alignItems={{ sm: 'center' }} justifyContent="space-between" sx={{ mb: 2 }}>
        <Typography variant="h6">{tr('Transshipment history')}</Typography>
        <SearchField value={q} onChange={setQ} placeholder="Plate, goods or Bangladeshi truck" sx={{ minWidth: 280 }} />
      </Stack>
      <ResponsiveTable
        scroll
        rowKey={(r) => r.plate}
        rows={rows}
        empty={tr('Nothing matches. Try the plate without spaces.')}
        columns={[
          { label: 'Foreign truck', minWidth: 200, render: (r) => <><Plate>{r.plate}</Plate><Typography variant="caption" color="text.secondary" component="div">{r.vehicle}</Typography><Typography variant="caption" color="text.secondary" component="div">{tr('Manifest')} {r.manifest}</Typography></> },
          { label: 'Goods and weight', minWidth: 240, render: (r) => <><Typography variant="body2">{r.goods}</Typography><Typography variant="caption" color="text.secondary">{r.weight}</Typography></> },
          { label: 'Importer · C&F', minWidth: 260, render: (r) => r.party },
          { label: 'Bangladeshi trucks and loading time', minWidth: 320, render: (r) => (
            <Stack spacing={1}>
              {r.loads.map((l) => (
                <Stack key={l.plate} direction="row" justifyContent="space-between" spacing={2}>
                  <Box sx={{ minWidth: 0 }}>
                    <Typography variant="body2" sx={{ whiteSpace: 'nowrap' }}>{l.plate}</Typography>
                    <Typography variant="caption" color="text.secondary">{l.range}</Typography>
                  </Box>
                  <Typography variant="body2" sx={{ whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums' }}>{l.took == null ? '–' : clock(l.took)}</Typography>
                </Stack>
              ))}
            </Stack>
          ) },
          { label: 'Shed', minWidth: 120, render: (r) => r.shed },
          { label: 'Labour and equipment', minWidth: 220, render: (r) => <><Typography variant="body2">{r.labour}</Typography><Typography variant="caption" color="text.secondary">{r.equipment.length ? r.equipment.join(', ') : tr('No equipment')}</Typography></> },
          { label: 'Unloading time', render: (r) => <Box sx={{ whiteSpace: 'nowrap' }}><Typography variant="body2">{r.time}</Typography><Typography variant="caption" color="text.secondary">{tr('Total')} {clock(r.total)}</Typography></Box> },
          { label: 'Day', render: (r) => <Box component="span" sx={{ whiteSpace: 'nowrap' }}>{tr(r.day)}</Box> },
        ]}
      />
    </Card>
  );
}

export default function Transshipment() {
  const t = useT();
  const [params, setParams] = useSearchParams();
  const view = params.get('view');
  const [msg, setMsg] = useState('');
  if (view === 'transfer') return <TransferRequests />;
  const page = view === 'history' ? 'history' : 'manage';
  return (
    <>
      <PageHeader title={t('Transshipment')} />
      <Tabs value={page} onChange={(_, v) => setParams(v === 'manage' ? {} : { view: v })} aria-label={t('Transshipment')} variant="scrollable" allowScrollButtonsMobile sx={{ mb: 3 }}>
        <Tab value="manage" label={t('Transshipment management')} />
        <Tab value="history" label={t('Transshipment history')} />
      </Tabs>
      {page === 'manage' ? <TransshipBench onDone={setMsg} /> : <TransshipHistory />}
      <Confirmation text={msg} onClose={() => setMsg('')} />
    </>
  );
}

