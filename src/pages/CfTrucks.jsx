import { useEffect, useState } from 'react';
import { Box, Button, Card, MenuItem, Stack, TextField, Typography } from '@mui/material';
import FormDrawer, { useFreshForm } from '../components/FormDrawer';
import { usePort, useStoredState } from '../demo/PortStore';
import { dayKey, formatBoe, formatDate, formatDateTime, formatDuration, formatKg, tons } from '../demo/format';
import { Plate, ResponsiveTable } from '../demo/ui';
import { tr } from '../i18n/LanguageContext';

// The C&F agency's trucks on one manifest (product owner, 2026-12-09): the Indian trucks it entered, the Bangladeshi
// trucks it assigned to take the goods on, and where each truck is right now.

export const INDIAN_CLASSES = [['10-wheel truck', 3], ['12-wheel truck', 4], ['6-wheel truck', 2], ['Covered van', 2]];
export const BD_CLASSES = ['6-wheel truck', '4-wheel truck', '10-wheel truck', 'Covered van'];

// Each line goes to transshipment or to a shed: the posting decides, and until then the rule Posting applies
// (perishable goods are transshipped).
export function routeOf(line, visit) {
  const place = visit?.posting ? (visit.posting.lineSheds?.[line.id] ?? visit.posting.shed) : null;
  return (place ? place === 'Transshipment' : line.category === 'perishable') ? 'Transshipment' : 'Warehousing';
}

// Re-renders every 30 seconds so "for 25 min" keeps counting while the page is open.
function useNow() {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 30000);
    return () => clearInterval(id);
  }, []);
  return now;
}

// Steps of a truck's visit, oldest first, each with the time it happened (null while still to come), and the
// sentence the Live status column shows while the truck sits at that step.
export function indianSteps(v) {
  const shed = v.posting?.shed;
  return [
    { label: 'Added by your agency', at: v.enteredAt, now: 'Expected at the border' },
    { label: 'Entered at the border gate', at: v.gateIn?.at, now: 'At the port, waiting to be weighed' },
    { label: v.weigh ? `Weighed · ${formatKg(v.weigh.kg)}` : 'Weighed', at: v.weigh?.at, now: v.holding ? 'In the holding area' : 'Weighed, waiting for its shed' },
    { label: shed ? `Posted to ${shed}` : 'Posted to a shed', at: v.posting?.accepted ? v.posting.at : null, now: shed ? `At ${shed}, unloading` : 'Unloading' },
    { label: 'Unloaded', at: v.receipt?.at, now: 'Unloaded, heading to the exit' },
    { label: 'Left the port', at: v.exitAt, now: 'Left the port' },
  ];
}
export function bdSteps(b) {
  return [
    { label: 'Assigned by your agency', at: b.addedAt, now: 'Expected at the inland gate' },
    { label: 'Entered at the inland gate', at: b.gateAt, now: 'At the port, waiting to load' },
    { label: b.shed ? `Loaded at ${b.shed}` : 'Loaded', at: b.loadedAt, now: 'Loaded, heading to the exit' },
    { label: 'Left the port', at: b.exitAt, now: 'Left the port' },
  ];
}
const since = (at) => (Date.now() - new Date(at) < 60000 ? tr('Just now') : `${tr('for')} ${formatDuration(at)}`);
const currentOf = (steps) => steps.reduce((last, s, i) => (s.at ? i : last), 0);

export function LiveStatus({ steps }) {
  useNow();
  const i = currentOf(steps);
  const s = steps[i];
  const done = i === steps.length - 1;
  return (
    <Stack direction="row" spacing={0.75} alignItems="center">
      {!done && <Box sx={{ width: 8, height: 8, flexShrink: 0, borderRadius: '50%', bgcolor: 'success.main', '@keyframes cfLive': { '0%, 100%': { opacity: 1 }, '50%': { opacity: 0.3 } }, animation: 'cfLive 1.6s ease-in-out infinite' }} />}
      <Box sx={{ minWidth: 0 }}>
        <Typography variant="body2" color={done ? 'text.secondary' : 'text.primary'}>{tr(s.now)}</Typography>
        <Typography variant="caption" color="text.secondary">{done ? formatDateTime(s.at) : since(s.at)}</Typography>
      </Box>
    </Stack>
  );
}

// The side drawer behind Track: every step, done ones with their time, the current one marked live.
function TrackDrawer({ open, plate, steps, onClose }) {
  useNow();
  const i = steps ? currentOf(steps) : 0;
  return (
    <FormDrawer open={open} onClose={onClose} title={plate ?? ''} subtitle="Live status" width={420} actions={<Button variant="outlined" color="inherit" onClick={onClose}>{tr('Close')}</Button>}>
      {steps && (
        <Stack spacing={0}>
          {steps.map((s, j) => {
            const state = j < i ? 'done' : j === i ? (j === steps.length - 1 ? 'done' : 'live') : 'next';
            return (
              <Stack key={s.label} direction="row" spacing={1.5}>
                <Stack alignItems="center" sx={{ width: 14 }}>
                  <Box sx={{ width: 12, height: 12, mt: 0.5, borderRadius: '50%', border: 2, borderColor: state === 'next' ? 'divider' : 'success.main', bgcolor: state === 'next' ? 'transparent' : 'success.main' }} />
                  {j < steps.length - 1 && <Box sx={{ flex: 1, width: 2, my: 0.5, bgcolor: j < i ? 'success.main' : 'divider' }} />}
                </Stack>
                <Box sx={{ pb: 2.5, minWidth: 0 }}>
                  <Typography variant="subtitle2" color={state === 'next' ? 'text.disabled' : state === 'live' ? 'success.dark' : 'text.primary'}>{tr(s.label)}</Typography>
                  {s.at && <Typography variant="caption" color="text.secondary" component="div">{formatDateTime(s.at)}{state === 'live' ? ` · ${since(s.at)}` : ''}</Typography>}
                </Box>
              </Stack>
            );
          })}
        </Stack>
      )}
    </FormDrawer>
  );
}

function SectionHead({ title, action }) {
  return (
    <Stack direction="row" spacing={2} alignItems="center" justifyContent="space-between" sx={{ mb: 2 }}>
      <Typography variant="h6" component="h2">{title}</Typography>
      {action}
    </Stack>
  );
}

// ----- Indian trucks -----

const EMPTY_INDIAN = { plate: '', cls: '10-wheel truck', driverName: '', driverId: '', carPass: '' };

function AddIndianTruck({ open, onClose, mid, ain, onDone }) {
  const p = usePort();
  const [f, set, dirty] = useFreshForm(open, EMPTY_INDIAN);
  const problem = p.licenceProblem(ain);
  const why = problem || (!f.plate.trim() ? 'Enter the plate.' : !f.driverName.trim() ? "Enter the driver's name." : !f.driverId.trim() ? "Enter the driver's identity number." : !f.carPass.trim() ? 'Enter the Car Pass number.' : '');
  const save = () => {
    const plate = f.plate.trim().toUpperCase();
    p.enterTruck({ plate, vehicleClass: f.cls, axles: INDIAN_CLASSES.find((c) => c[0] === f.cls)[1], driverName: f.driverName.trim(), driverId: f.driverId.trim(), carPass: f.carPass.trim(), mid, ain });
    onDone(`Truck ${plate} added`);
    onClose();
  };
  return (
    <FormDrawer open={open} onClose={onClose} dirty={dirty} title="Add foreign truck" subtitle="As written on the Car Pass" why={why} actions={<Button variant="contained" disabled={Boolean(why)} onClick={save}>{tr('Add truck')}</Button>}>
      <Stack spacing={2.5}>
        <TextField required label={tr('Plate')} placeholder="WB 23 D 1187" value={f.plate} onChange={set('plate')} />
        <TextField select label={tr('Vehicle class')} value={f.cls} onChange={set('cls')}>
          {INDIAN_CLASSES.map(([c, a]) => <MenuItem key={c} value={c}>{c} ({a} axles)</MenuItem>)}
        </TextField>
        <TextField required label={tr("Driver's name")} value={f.driverName} onChange={set('driverName')} />
        <TextField required label={tr("Driver's identity number on the Car Pass")} value={f.driverId} onChange={set('driverId')} />
        <TextField required label={tr('Car Pass number')} value={f.carPass} onChange={set('carPass')} />
      </Stack>
    </FormDrawer>
  );
}

// `readOnly`: the importer follows the same trucks but changes nothing.
export function IndianTrucks({ m, ain, onDone, readOnly = false }) {
  const p = usePort();
  const [adding, setAdding] = useState(false);
  const [tracking, setTracking] = useState(null);
  const visits = p.state.visits.filter((v) => v.manifests.includes(m.id) && v.kind !== 'inland');
  const tracked = visits.find((v) => v.id === tracking);
  return (
    <Card sx={{ p: 3 }}>
      <SectionHead title={`${tr('Foreign trucks')} · ${visits.length}`} action={!readOnly && <Button variant="contained" disabled={Boolean(p.licenceProblem(ain))} onClick={() => setAdding(true)}>{tr('Add foreign truck')}</Button>} />
      <ResponsiveTable
        scroll
        rowKey={(v) => v.id}
        rows={visits}
        empty={tr(readOnly ? 'Your C&F agent has not added a truck yet.' : 'No foreign truck added yet.')}
        columns={[
          { label: 'Plate', minWidth: 130, render: (v) => <Plate>{v.plate}</Plate> },
          { label: 'Vehicle class', minWidth: 130, render: (v) => v.vehicleClass },
          { label: 'Driver', minWidth: 150, render: (v) => v.driver?.name ?? '–' },
          { label: 'Car Pass', minWidth: 150, render: (v) => v.carPass ?? '–' },
          { label: 'Added', minWidth: 120, render: (v) => formatDateTime(v.enteredAt) },
          { label: 'Live status', minWidth: 200, render: (v) => <LiveStatus steps={indianSteps(v)} /> },
          !readOnly && { label: '', align: 'right', render: (v) => <Button size="small" onClick={() => setTracking(v.id)}>{tr('Track')}</Button> },
        ].filter(Boolean)}
      />
      <AddIndianTruck open={adding} onClose={() => setAdding(false)} mid={m.id} ain={ain} onDone={onDone} />
      <TrackDrawer open={Boolean(tracked)} plate={tracked?.plate} steps={tracked && indianSteps(tracked)} onClose={() => setTracking(null)} />
    </Card>
  );
}

// ----- Bangladeshi trucks -----

const agoIso = (h) => new Date(Date.now() - h * 3600000).toISOString();
// Demo: trucks Padma C&F Agency already assigned, at different points of their visit.
export const INITIAL_BD = {
  '2026/601/08907': [
    { id: 'BD-1', plate: 'Jessore-TA 11-4418', cls: '6-wheel truck', capacityT: 10, driver: 'Abdul Karim', mobile: '01711-402218', boe: null, day: dayKey(), shed: 'Shed 9', addedAt: agoIso(5), gateAt: agoIso(1.4), loadedAt: null, exitAt: null },
    { id: 'BD-2', plate: 'Khulna-TA 14-7730', cls: '4-wheel truck', capacityT: 2.5, driver: 'Rafiq Mia', mobile: '01819-337045', boe: null, day: dayKey(), shed: null, addedAt: agoIso(3), gateAt: null, loadedAt: null, exitAt: null },
  ],
  '2026/601/08852': [
    { id: 'BD-3', plate: 'Dhaka Metro-TA 15-3381', cls: '10-wheel truck', capacityT: 15, driver: 'Selim Reza', mobile: '01552-118930', boe: null, day: dayKey(), shed: 'Shed 7', addedAt: agoIso(30), gateAt: agoIso(26), loadedAt: agoIso(25), exitAt: agoIso(24.5) },
  ],
};

const EMPTY_BD = { plate: '', cls: '6-wheel truck', capacity: '', driver: '', mobile: '', boe: '', day: '' };

function AssignBdTruck({ open, onClose, boes, onSave }) {
  const [f, set, dirty] = useFreshForm(open, EMPTY_BD);
  const capacity = Number(f.capacity);
  const why = !f.plate.trim() ? 'Enter the plate.' : !(capacity > 0) ? 'Enter the capacity in tons.' : !f.driver.trim() ? "Enter the driver's name." : !/^01\d{3}-?\d{6}$/.test(f.mobile.trim()) ? "Enter the driver's mobile number, for example 01711-402218." : '';
  const save = () => {
    onSave({ plate: f.plate.trim(), cls: f.cls, capacityT: capacity, driver: f.driver.trim(), mobile: f.mobile.trim(), boe: f.boe || null, day: f.day || dayKey() });
    onClose();
  };
  return (
    <FormDrawer open={open} onClose={onClose} dirty={dirty} title="Assign inland truck" subtitle="The truck that takes the goods on" why={why} actions={<Button variant="contained" disabled={Boolean(why)} onClick={save}>{tr('Assign truck')}</Button>}>
      <Stack spacing={2.5}>
        <TextField required label={tr('Plate')} placeholder="Jessore-TA 11-4418" value={f.plate} onChange={set('plate')} />
        <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: 'minmax(0, 1fr) 140px' }}>
          <TextField select label={tr('Vehicle class')} value={f.cls} onChange={set('cls')}>
            {BD_CLASSES.map((c) => <MenuItem key={c} value={c}>{c}</MenuItem>)}
          </TextField>
          <TextField required label={tr('Capacity (tons)')} inputMode="decimal" value={f.capacity} onChange={(e) => set('capacity')({ target: { value: e.target.value.replace(/[^\d.]/g, '') } })} />
        </Box>
        <TextField required label={tr("Driver's name")} value={f.driver} onChange={set('driver')} />
        <TextField required label={tr("Driver's mobile number")} placeholder="01711-402218" inputMode="tel" value={f.mobile} onChange={set('mobile')} />
        <TextField select label={tr('Bill of Entry')} value={f.boe} onChange={set('boe')} SelectProps={{ displayEmpty: true }} InputLabelProps={{ shrink: true }}>
          <MenuItem value="">{tr('Not recorded yet')}</MenuItem>
          {boes.map((b) => <MenuItem key={b.id} value={b.id}>{formatBoe(b)}</MenuItem>)}
        </TextField>
        <TextField label={tr('Delivery day')} type="date" value={f.day || dayKey()} onChange={set('day')} InputLabelProps={{ shrink: true }} />
      </Stack>
    </FormDrawer>
  );
}

export function BangladeshiTrucks({ m, ain, onDone, readOnly = false }) {
  const p = usePort();
  const [all, setAll] = useStoredState('cfBangladeshiTrucks', INITIAL_BD);
  const [adding, setAdding] = useState(false);
  const [tracking, setTracking] = useState(null);
  const trucks = all[m.id] ?? [];
  const boes = p.state.boes.filter((b) => b.manifest === m.id && b.agency === ain);
  const tracked = trucks.find((b) => b.id === tracking);
  const save = (truck) => {
    setAll((a) => ({ ...a, [m.id]: [...(a[m.id] ?? []), { ...truck, id: `BD-${Date.now()}`, shed: null, addedAt: new Date().toISOString(), gateAt: null, loadedAt: null, exitAt: null }] }));
    onDone(`${truck.plate} assigned`);
  };
  return (
    <Card sx={{ p: 3 }}>
      <SectionHead title={`${tr('Inland trucks')} · ${trucks.length}`} action={!readOnly && <Button variant="contained" disabled={Boolean(p.licenceProblem(ain))} onClick={() => setAdding(true)}>{tr('Assign inland truck')}</Button>} />
      <ResponsiveTable
        scroll
        rowKey={(b) => b.id}
        rows={trucks}
        empty={tr('No inland truck assigned yet.')}
        columns={[
          { label: 'Plate', minWidth: 150, render: (b) => <Plate>{b.plate}</Plate> },
          { label: 'Vehicle class', minWidth: 120, render: (b) => <>{b.cls}<Typography variant="caption" color="text.secondary" component="div">{tons(b.capacityT)}</Typography></> },
          { label: 'Driver', minWidth: 150, render: (b) => <>{b.driver}{!readOnly && <Typography variant="caption" color="text.secondary" component="div">{b.mobile}</Typography>}</> },
          !readOnly && { label: 'Bill of Entry', minWidth: 110, render: (b) => { const boe = boes.find((x) => x.id === b.boe); return boe ? formatBoe(boe) : '–'; } },
          !readOnly && { label: 'Delivery day', minWidth: 110, render: (b) => formatDate(`${b.day}T12:00:00+06:00`) },
          { label: 'Live status', minWidth: 200, render: (b) => <LiveStatus steps={bdSteps(b)} /> },
          !readOnly && { label: '', align: 'right', render: (b) => <Button size="small" onClick={() => setTracking(b.id)}>{tr('Track')}</Button> },
        ].filter(Boolean)}
      />
      <AssignBdTruck open={adding} onClose={() => setAdding(false)} boes={boes} onSave={save} />
      <TrackDrawer open={Boolean(tracked)} plate={tracked?.plate} steps={tracked && bdSteps(tracked)} onClose={() => setTracking(null)} />
    </Card>
  );
}
