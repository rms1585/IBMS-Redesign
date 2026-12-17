import { useState } from 'react';
import {
  Box, Card, Stack, Typography, Button, Grid2 as Grid, TextField, Switch, Divider, Alert, Snackbar, MenuItem,
  Table, TableHead, TableRow, TableCell, TableBody, ButtonBase,
  LinearProgress, Checkbox,
} from '@mui/material';
import { alpha } from '@mui/material/styles';
import { PageHeader, SectionCard, UserAvatar } from '../components/common';
import Label from '../components/Label';
import { ports, agencies, users } from '../data/mock';
import { usePort, useStoredState } from '../demo/PortStore';
import FormDrawer, { useFreshForm } from '../components/FormDrawer';
import { SCREEN_FIELDS, usePortRules } from '../demo/portRules';
import { missingRates } from '../demo/tariff';

// Module switches and tolerance are kept per port in the shared record.
const NO_SETTINGS = {};
const DEFAULT_MODULES = { warehousing: true, outsideYard: false, rail: true, busTerminal: true, truckScanner: false, exportStorage: false };
import { AddRoundedIcon, CancelRoundedIcon, CheckCircleRoundedIcon, LockOutlinedIcon } from '../components/icons';
import { tr } from '../i18n/LanguageContext';
import { SortHeadCell, useTableSort } from '../components/tableSort';

const RESOURCE_COLUMNS = ['Name', 'Type', 'Details', 'Status'].map((label, index) => ({ label, index }));
const resourceValue = (column, row) => row[column.index];

const steps = [
  { key: 'port', title: 'The port', desc: 'Name and Customs station' },
  { key: 'modules', title: 'Modules', desc: 'What this port handles' },
  { key: 'resources', title: 'What the port has', desc: 'Gates, scales, sheds, yards' },
  { key: 'rules', title: 'Rules and limits', desc: 'Fields, holding area, aging, approvals' },
  { key: 'people', title: 'Who works here', desc: 'Staff and agencies' },
  { key: 'golive', title: 'Go live', desc: 'Checks and approval' },
];

function StepPort({ port }) {
  return (
    <Grid container spacing={2.5}>
      <Grid size={4}>
        <TextField fullWidth label={tr("Port code")} value={port.code} disabled slotProps={{ input: { endAdornment: <LockOutlinedIcon fontSize="small" sx={{ color: 'text.disabled' }} /> } }} helperText={tr("Fixed after creation")} />
      </Grid>
      <Grid size={8}><TextField fullWidth label={tr("Port name")} defaultValue={port.name} /></Grid>
      <Grid size={12}><TextField fullWidth label={tr("Customs station")} defaultValue={port.station} helperText={tr("Incoming NSW messages are routed by this station code")} /></Grid>
      <Grid size={12}>
        <TextField fullWidth label={tr("Tariff order")} value={port.tariff} disabled helperText={tr("Assigned by head office. Rates are set centrally, not per port.")} />
      </Grid>
    </Grid>
  );
}

function StepModules({ modules, setModules }) {
  const rows = [
    ['gates', 'Border and inland gates, weighing, billing and Exit Passes', 'Always on', true],
    ['warehousing', 'Warehouse', 'Sheds and posting. Product routing follows the modules switched on.', false],
    ['outsideYard', 'Outside yard (stone route)', 'Stays disabled until NBR and BLPA decide the stone route control.', false],
    ['rail', 'Rail', 'Rake records at the port siding.', false],
    ['busTerminal', 'Bus terminal', 'Bus desk and bus terminal charges.', false],
    ['truckScanner', 'Truck scanner', 'Scanner lane at the gate.', false],
    ['exportStorage', 'Export storage', 'Off at every port by default: export trucks stay loaded.', false],
  ];
  return (
    <>
      <Alert severity="info" sx={{ mb: 2 }}>{tr("At a live port, switching a module sends a request to head office. Nothing changes until it is approved, and a module cannot be turned off while work is in flight.")}</Alert>
      <Stack divider={<Divider sx={{ borderStyle: 'dashed' }} />}>
        {rows.map(([k, title, desc, fixed]) => (
          <Stack key={k} direction="row" alignItems="center" spacing={2} sx={{ py: 2 }}>
            <Box sx={{ flex: 1 }}>
              <Typography variant="subtitle2">{title}</Typography>
              <Typography variant="body2" color="text.secondary">{desc}</Typography>
            </Box>
            {fixed ? <Label>{tr("Always on")}</Label> : <Switch inputProps={{ 'aria-label': title }} checked={Boolean(modules[k])} onChange={(e) => setModules({ ...modules, [k]: e.target.checked })} />}
          </Stack>
        ))}
      </Stack>
    </>
  );
}

const RESOURCE_TYPES = {
  'Border gate': { label: 'Lanes', placeholder: 'B3, B4', help: 'Lane codes, separated by commas', format: (v) => `Lanes ${v}` },
  'Inland gate': { label: 'Lanes', placeholder: 'I3', help: 'Lane codes, separated by commas', format: (v) => `Lanes ${v}` },
  Weighbridge: { label: 'Calibrated until', type: 'date', help: 'From the calibration certificate', format: (v) => `Calibrated to ${v}` },
  'Rail siding': { label: 'Lines', placeholder: '2', help: 'Number of lines', format: (v) => `${v} line${v === '1' ? '' : 's'}` },
  'Exit check camera': { label: 'Lane', placeholder: 'I1', help: 'The inland lane it watches', format: (v) => `Lane ${v}` },
};
const EMPTY_RESOURCE = { name: '', type: 'Border gate', detail: '' };

// Sheds and yards are added in Warehouse layout, so they are not offered here.
function ResourceDrawer({ open, onClose, onSave, taken }) {
  const [f, set, dirty] = useFreshForm(open, EMPTY_RESOURCE);
  const kind = RESOURCE_TYPES[f.type];
  const dup = taken.includes(f.name.trim().toLowerCase());
  const ready = f.name.trim() && !dup && f.detail.trim();
  const why = !f.name.trim() ? 'Enter the resource name.' : dup ? 'A resource with this name already exists.' : !f.detail.trim() ? `Enter the ${kind.label.toLowerCase()}.` : '';
  return (
    <FormDrawer
      open={open}
      dirty={dirty}
      why={why}
      onClose={onClose}
      title={tr("Add resource")}
      subtitle={tr("It starts as Setting up and goes live when the port administrator confirms it.")}
      actions={<><Button variant="outlined" color="inherit" onClick={onClose}>{tr("Cancel")}</Button><Button variant="contained" disabled={!ready} onClick={() => onSave({ name: f.name.trim(), type: f.type, detail: kind.format(f.detail.trim()) })}>{tr("Add resource")}</Button></>}
    >
      <Stack spacing={2.5}>
        <TextField select fullWidth label={tr("Type")} value={f.type} onChange={set('type')} helperText={tr("Sheds and yards are added in Warehouse layout")}>{Object.keys(RESOURCE_TYPES).map((t) => <MenuItem key={t} value={t}>{t}</MenuItem>)}</TextField>
        <TextField fullWidth required autoFocus label={tr("Name")} placeholder={f.type === 'Weighbridge' ? 'Scale 3' : `${f.type} 2`} value={f.name} onChange={set('name')} error={dup} helperText={dup ? 'A resource with this name already exists' : ' '} />
        <TextField fullWidth required type={kind.type ?? 'text'} label={kind.label} placeholder={kind.placeholder} value={f.detail} onChange={set('detail')} helperText={kind.help} slotProps={kind.type === 'date' ? { inputLabel: { shrink: true } } : undefined} />
      </Stack>
    </FormDrawer>
  );
}

function StepResources({ port, modules }) {
  const [added, setAdded] = useStoredState('portResources', NO_SETTINGS);
  const [adding, setAdding] = useState(false);
  const [toast, setToast] = useState('');
  const [tolerances, setTolerances] = useStoredState('portTolerance', NO_SETTINGS);
  const tolerance = tolerances[port.code] ?? '5';
  const setTolerance = (value) => setTolerances((all) => ({ ...all, [port.code]: value }));
  const toleranceValid = /^\d+(\.\d+)?$/.test(tolerance) && Number(tolerance) >= 1 && Number(tolerance) <= 20;
  const resources = [
    ['Border gate 1', 'Border gate', 'Lanes B1, B2', 'Live'],
    ['Inland gate', 'Inland gate', 'Lanes I1, I2', 'Live'],
    ['Scale 1', 'Weighbridge', 'Calibrated to 12 Jan 2027', 'Live'],
    ['Scale 2', 'Weighbridge', 'Calibration due in 6 days', 'Live'],
    ...(modules.warehousing ? [['Shed 5', 'Shed', '2 zones · 56 bays', 'Live'], ['Shed 9', 'Shed', '1 zone · 24 bays', 'Live']] : []),
    ...(modules.rail ? [['Benapole siding', 'Rail siding', '2 lines', 'Live']] : []),
    ...(added[port.code] ?? []).map((r) => [r.name, r.type, r.detail, 'Setting up']),
  ];
  const sorting = useTableSort(resources, RESOURCE_COLUMNS, resourceValue);
  return (
    <>
      <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 2 }}>
        <Typography variant="body2" color="text.secondary">{tr("Border gates face the zero line. Inland gates face the Bangladesh road.")}</Typography>
        <Button variant="outlined" color="inherit" startIcon={<AddRoundedIcon />} onClick={() => setAdding(true)}>{tr("Add resource")}</Button>
      </Stack>
      <Card variant="outlined" sx={{ boxShadow: 'none' }}>
        <Table size="small">
          <TableHead><TableRow>{RESOURCE_COLUMNS.map((c, i) => <SortHeadCell key={c.label} sort={sorting.headProps(c)} sx={i === 0 ? { pl: 2 } : undefined}>{tr(c.label)}</SortHeadCell>)}<TableCell sx={{ pr: 2 }} /></TableRow></TableHead>
          <TableBody>
            {sorting.rows.map(([n, t, d, s]) => (
              <TableRow key={n} hover>
                <TableCell sx={{ pl: 2, fontWeight: 600 }}>{n}</TableCell>
                <TableCell>{t}</TableCell>
                <TableCell sx={{ color: d.includes('due') ? 'warning.text' : 'text.secondary' }}>{d}</TableCell>
                <TableCell><Label color={s === 'Live' ? 'success' : 'warning'}>{s}</Label></TableCell>
                <TableCell sx={{ pr: 2 }}><Stack direction="row" spacing={1} justifyContent="flex-end"><Button size="small" variant="outlined" color="inherit">{tr("Edit")}</Button><Button size="small" variant="outlined" color="error">{tr("Retire")}</Button></Stack></TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Card>
      <Box sx={{ mt: 3, p: 2.5, borderRadius: 2, bgcolor: 'background.neutral' }}>
        <Typography variant="subtitle2" sx={{ mb: 1.5 }}>{tr("Weighing rules")}</Typography>
        <Grid container spacing={2}>
          <Grid size={{ xs: 12, sm: 6 }}><TextField
            fullWidth
            size="small"
            label={tr("Weight tolerance at this port (%)")}
            value={tolerance}
            onChange={(e) => setTolerance(e.target.value)}
            error={!toleranceValid}
            helperText={toleranceValid ? 'Set by BLPA and Customs together. A versioned rule: a change goes to a second approver, and each weight check records the version it used.' : 'Enter a percentage from 1 to 20.'}
          /></Grid>
          <Grid size={{ xs: 12, sm: 6 }}>
            <Typography variant="caption" color="text.secondary" component="div">{tr("Tare rule (every port)")}</Typography>
            <Typography variant="body2" fontWeight={600}>{tr("Stored tare valid for 3 months")}</Typography>
            <Typography variant="caption" color="text.secondary">{tr("Set by BLPA headquarters, the same at every port. A port cannot change it.")}</Typography>
          </Grid>
        </Grid>
      </Box>
      <ResourceDrawer
        open={adding}
        taken={resources.map((r) => r[0].toLowerCase())}
        onClose={() => setAdding(false)}
        onSave={(r) => {
          setAdded((all) => ({ ...all, [port.code]: [...(all[port.code] ?? []), r] }));
          setAdding(false);
          setToast(`${r.name} added as Setting up.`);
        }}
      />
      <Snackbar open={Boolean(toast)} autoHideDuration={3000} onClose={() => setToast('')} anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}>
        <Alert severity="success" variant="filled" onClose={() => setToast('')}>{toast}</Alert>
      </Snackbar>
    </>
  );
}

const wholeNumber = (v) => /^\d+$/.test(v) && Number(v) > 0;

// Rules and limits this port sets for itself (M-12). Saved per port; the benches read them (src/demo/portRules.js).
function StepRules({ port }) {
  const [rules, setRules] = usePortRules(port.code);
  const setRow = (key, i, field) => (e) => setRules({ [key]: rules[key].map((r, j) => (j === i ? { ...r, [field]: e.target.value } : r)) });
  const percentOk = wholeNumber(rules.shedApprovalPct) && Number(rules.shedApprovalPct) <= 100;
  const agingOk = wholeNumber(rules.agingFlag) && wholeNumber(rules.agingRefer) && Number(rules.agingRefer) > Number(rules.agingFlag);
  const block = (title, children) => (
    <Box sx={{ p: 2.5, borderRadius: 2, bgcolor: 'background.neutral' }}>
      <Typography variant="subtitle2" sx={{ mb: 1.5 }}>{title}</Typography>
      {children}
    </Box>
  );
  return (
    <Stack spacing={2.5}>
      <Alert severity="info">{tr("At a live port each change here goes to head office for approval and is kept as a new version.")}</Alert>
      {block('Manifests entered by hand', (
        <Stack direction="row" spacing={2} alignItems="center">
          <Box sx={{ flex: 1 }}>
            <Typography variant="body2">{tr("Allow \"Other\" manifest entry")}</Typography>
            <Typography variant="caption" color="text.secondary">{tr("In BNSW-down mode the gate keys the Car Pass lines as a manifest marked \"Other\", unmatched until BNSW confirms it. Off: the truck waits until BNSW returns.")}</Typography>
          </Box>
          <Switch inputProps={{ 'aria-label': 'Allow Other manifest entry' }} checked={rules.otherManifest} onChange={(e) => setRules({ otherManifest: e.target.checked })} />
        </Stack>
      ))}
      {block('BRTA link', (
        <Stack direction="row" spacing={2} alignItems="center">
          <Box sx={{ flex: 1 }}>
            <Typography variant="body2">{tr('Show BRTA fitness at the inland gate')}</Typography>
            <Typography variant="caption" color="text.secondary">{tr("Where the BRTA link is in place, the entry bench shows a local truck's fitness for information. Expired or unfit is a warning; admitting still goes ahead.")}</Typography>
          </Box>
          <Switch inputProps={{ 'aria-label': 'Show BRTA fitness at the inland gate' }} checked={rules.brtaLink} onChange={(e) => setRules({ brtaLink: e.target.checked })} />
        </Stack>
      ))}
      {block('Optional fields on screens', (
        <>
        <Typography variant="caption" color="text.secondary" component="div" sx={{ mb: 1 }}>{tr('M2 lets each port switch screen fields on or off but names none. These two are demo examples, not M2 fields.')}</Typography>
        <Stack divider={<Divider sx={{ borderStyle: 'dashed' }} />}>
          {SCREEN_FIELDS.map(([k, label, screen]) => (
            <Stack key={k} direction="row" spacing={2} alignItems="center" sx={{ py: 1 }}>
              <Box sx={{ flex: 1 }}><Typography variant="body2">{label}</Typography><Typography variant="caption" color="text.secondary">{screen}</Typography></Box>
              <Switch inputProps={{ 'aria-label': label }} checked={Boolean(rules.fields[k])} onChange={(e) => setRules({ fields: { ...rules.fields, [k]: e.target.checked } })} />
            </Stack>
          ))}
        </Stack>
        </>
      ))}
      <Grid container spacing={2.5}>
        <Grid size={{ xs: 12, md: 6 }}>{block('Holding area', (
          <Stack spacing={2}>
            <TextField size="small" label={tr('Places')} value={rules.holdingPlaces} onChange={(e) => setRules({ holdingPlaces: e.target.value })} error={!wholeNumber(rules.holdingPlaces)} helperText={wholeNumber(rules.holdingPlaces) ? 'Trucks that can wait at once' : 'A whole number above zero'} />
            <TextField size="small" label={tr('Call time (minutes)')} value={rules.callMinutes} onChange={(e) => setRules({ callMinutes: e.target.value })} error={!wholeNumber(rules.callMinutes)} helperText={wholeNumber(rules.callMinutes) ? 'A called truck that does not move in this time loses its turn' : 'A whole number above zero'} />
          </Stack>
        ))}</Grid>
        <Grid size={{ xs: 12, md: 6 }}>{block('Shed approval', (
          <TextField size="small" label={tr('Ask the shed when it is this full (%)')} value={rules.shedApprovalPct} onChange={(e) => setRules({ shedApprovalPct: e.target.value })} error={!percentOk} helperText={percentOk ? 'Below this, a posting goes straight to the shed with no approval' : 'A whole number from 1 to 100'} />
        ))}</Grid>
        <Grid size={{ xs: 12, md: 6 }}>{block('Aging limits', (
          <Stack spacing={2}>
            <TextField size="small" label={tr('Flag a lot after (days)')} value={rules.agingFlag} onChange={(e) => setRules({ agingFlag: e.target.value })} error={!agingOk} />
            <TextField size="small" label={tr('Refer to the port in-charge after (days)')} value={rules.agingRefer} onChange={(e) => setRules({ agingRefer: e.target.value })} error={!agingOk} helperText={agingOk ? 'Disposal is decided by Customs and the disposal committee' : 'Whole numbers; the referral comes after the flag'} />
          </Stack>
        ))}</Grid>
      </Grid>
      {block('Approval time limits and night delegates', (
        <Stack spacing={2}>
          {rules.approvals.map((a, i) => (
            <Box key={a.act} sx={{ display: 'grid', gap: 1.5, alignItems: 'center', gridTemplateColumns: { xs: '1fr', sm: '2fr 1fr 2fr' } }}>
              <Typography variant="body2">{a.act}</Typography>
              <TextField size="small" label={tr('Within (hours)')} value={a.hours} onChange={setRow('approvals', i, 'hours')} error={!wholeNumber(a.hours)} />
              <TextField size="small" label={tr('Night delegate')} value={a.night} onChange={setRow('approvals', i, 'night')} error={!a.night.trim()} />
            </Box>
          ))}
          <Typography variant="caption" color="text.secondary">{tr("Past the limit, or at night, the item goes to the delegate and the original approver is told.")}</Typography>
        </Stack>
      ))}
      {block('Open-record limits', (
        <Stack spacing={2}>
          {rules.openRecords.map((r, i) => (
            <Box key={r.what} sx={{ display: 'grid', gap: 1.5, alignItems: 'center', gridTemplateColumns: { xs: '1fr', sm: '2fr 1fr 2fr' } }}>
              <Typography variant="body2">{r.what}</Typography>
              <TextField size="small" label={tr('After (days)')} value={r.days} onChange={setRow('openRecords', i, 'days')} error={!wholeNumber(r.days)} />
              <TextField size="small" label={tr('Owner')} value={r.owner} onChange={setRow('openRecords', i, 'owner')} error={!r.owner.trim()} />
            </Box>
          ))}
          <Typography variant="caption" color="text.secondary">{tr("A record open past its limit appears on the owner's Inbox and the open-record list.")}</Typography>
        </Stack>
      ))}
    </Stack>
  );
}

function StepPeople() {
  return (
    <Grid container spacing={3}>
      <Grid size={7}>
        <Typography variant="subtitle2" sx={{ mb: 1 }}>{tr("BLPA staff at this port")}</Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>{tr("Assign existing national users. New identities are created in Users, not here.")}</Typography>
        <Stack spacing={1.5}>
          {users.filter((u) => u.org === 'BLPA' && u.status === 'Active').map((u) => (
            <Stack key={u.email} direction="row" spacing={1.5} alignItems="center">
              <UserAvatar name={u.name} size={36} />
              <Box sx={{ flex: 1, minWidth: 0 }}>
                <Typography variant="subtitle2">{u.name}</Typography>
                <Typography variant="caption" color="text.secondary" noWrap component="div">{u.assignments.join(' · ')}</Typography>
              </Box>
            </Stack>
          ))}
        </Stack>
      </Grid>
      <Grid size={5}>
        <Typography variant="subtitle2" sx={{ mb: 1 }}>{tr("C&F agencies permitted here")}</Typography>
        <Stack>
          {agencies.map((a) => (
            <Stack key={a.id} direction="row" alignItems="center">
              <Checkbox defaultChecked={a.ports.includes('BEN')} />
              <Box>
                <Typography variant="body2">{a.name}</Typography>
                <Typography variant="caption" color="text.secondary">{a.licence} · valid to {a.validTo}</Typography>
              </Box>
            </Stack>
          ))}
        </Stack>
      </Grid>
    </Grid>
  );
}

function StepGoLive({ port, modules, onRequest }) {
  const { tariff } = usePort();
  // RC-2: a module whose charge the order in force does not price blocks go-live, naming the charge.
  const unpriced = missingRates(modules, tariff);
  const checks = [
    [unpriced.length ? `The tariff order in force has no rate for: ${unpriced.map((c) => c.what).join(', ')}` : 'The tariff order in force prices every charge the switched-on modules create', unpriced.length === 0, true],
    ['Identity and Customs station set, approved tariff assigned', true, true],
    ['Every handled product has an enabled route', true, true],
    ['Posting depends on Warehousing', modules.warehousing, true],
    ['At least one border gate, one inland gate and one calibrated scale', true, true],
    ...(modules.warehousing ? [['Warehouse facilities, zones and bays recorded', true, true]] : []),
    ...(modules.rail ? [['Rail siding recorded', port.code !== 'HIL', true]] : []),
    ['Equipment and labour recorded', port.readiness > 50, true],
    ['At least one port configuration administrator', true, true],
    ['At least two access administrators', port.readiness === 100, true],
    ['Staff for border gate, weighbridge, billing, finance, inland gate and supervision', port.readiness > 70, true],
    ['Paper fallback consent recorded', false, false],
  ];
  const blocking = checks.filter(([, ok, required]) => required && !ok);
  return (
    <>
      <Stack direction="row" spacing={2} alignItems="center" sx={{ mb: 3 }}>
        <Box sx={{ flex: 1 }}>
          <Typography variant="subtitle2">{checks.filter(([, ok]) => ok).length} of {checks.length} checks pass</Typography>
          <LinearProgress variant="determinate" value={(checks.filter(([, ok]) => ok).length / checks.length) * 100} sx={{ mt: 1 }} />
        </Box>
        <Button variant="outlined" color="inherit">{tr("Re-run checks")}</Button>
      </Stack>
      <Stack spacing={1.25}>
        {checks.map(([l, ok, required]) => (
          <Stack key={l} direction="row" spacing={1.25} alignItems="center">
            {ok ? <CheckCircleRoundedIcon color="success" fontSize="small" /> : <CancelRoundedIcon color={required ? 'error' : 'disabled'} fontSize="small" />}
            <Typography variant="body2" sx={{ flex: 1 }} color={ok || !required ? 'text.primary' : 'error.text'}>{l}</Typography>
            {!required && <Label>{tr("Advisory")}</Label>}
          </Stack>
        ))}
      </Stack>
      <Divider sx={{ my: 3, borderStyle: 'dashed' }} />
      {blocking.length ? (
        <Alert severity="error">{blocking.length} blocking check{blocking.length > 1 ? 's' : ''} must pass before you can request go-live.</Alert>
      ) : (
        <Stack direction="row" justifyContent="space-between" alignItems="center">
          <Typography variant="body2" color="text.secondary">{tr("A head-office approver reviews the request. You cannot approve your own request.")}</Typography>
          <Button variant="contained" size="large" onClick={onRequest}>{tr("Request go-live")}</Button>
        </Stack>
      )}
    </>
  );
}

const stateColor = (state) => (state === 'Live' ? 'success' : state.startsWith('Awaiting') ? 'info' : state === 'Not started' ? 'default' : 'warning');

// One port's line in the picker and its closed field: name, code, and status in words as well as colour
// (M2 Annex 24.5: never a coloured dot alone).
function PortOption({ port }) {
  return (
    <Stack direction="row" spacing={1} alignItems="center" sx={{ minWidth: 0, width: '100%' }}>
      <Typography component="span" variant="body2" noWrap sx={{ fontWeight: 600 }}>{port.name}</Typography>
      <Typography component="span" variant="caption" color="text.secondary" sx={{ fontWeight: 700 }}>{port.code}</Typography>
      <Box sx={{ flex: 1 }} />
      <Label color={stateColor(port.state)}>{tr(port.state)}</Label>
    </Stack>
  );
}

export default function PortSetup() {
  const [portCode, setPortCode] = useState('SON');
  const [step, setStep] = useState(0);
  const [portModules, setPortModules] = useStoredState('portModules', NO_SETTINGS);
  const modules = portModules[portCode] ?? DEFAULT_MODULES;
  const setModules = (value) => setPortModules((all) => ({ ...all, [portCode]: value }));
  const [toast, setToast] = useState('');
  const port = ports.find((p) => p.code === portCode);

  return (
    <>
      <PageHeader title={tr("Port setup")} links={[{ name: 'Administration' }, { name: 'Port setup' }, { name: `${port.name} (${port.code})` }]}
      action={(
        // With 15 to 20 ports, tabs would scroll out of sight, so the port is picked from a list beside the title,
        // with the count under it (product owner, 2026-12-13). The selected port's status and readiness also show
        // in the steps panel.
        <TextField
          select
          label={tr('Port')}
          value={portCode}
          onChange={(e) => { setPortCode(e.target.value); setStep(0); }}
          helperText={`${ports.length} ${tr('ports')} · ${ports.filter((p) => p.state === 'Live').length} ${tr('live')} · ${ports.filter((p) => p.state !== 'Live' && p.state !== 'Not started').length} ${tr('in setup')} · ${ports.filter((p) => p.state === 'Not started').length} ${tr('not started')}`}
          sx={{ width: { xs: '100%', sm: 420 } }}
          slotProps={{ select: { renderValue: (code) => <PortOption port={ports.find((p) => p.code === code)} />, MenuProps: { slotProps: { paper: { sx: { maxHeight: 440 } } } } } }}
        >
          {ports.map((p) => <MenuItem key={p.code} value={p.code}><PortOption port={p} /></MenuItem>)}
        </TextField>
      )}
      />

      <Grid container spacing={3}>
        <Grid size={{ xs: 12, lg: 3 }}>
          <Card sx={{ p: 1.5 }}>
            <Box sx={{ p: 1.5, pb: 2 }}>
              <Stack direction="row" justifyContent="space-between" alignItems="center" gap={1} flexWrap="wrap" sx={{ mb: 1.25 }}>
                <Label color={stateColor(port.state)}>{port.state}</Label>
                <Typography variant="caption" color="text.secondary">{port.readiness}% ready</Typography>
              </Stack>
              <LinearProgress variant="determinate" value={port.readiness} color={port.readiness === 100 ? 'success' : 'primary'} />
            </Box>
            <Divider sx={{ borderStyle: 'dashed', mx: 1.5, mb: 1 }} />
            {steps.map((s, i) => {
              const active = i === step;
              const done = i < step;
              return (
                <ButtonBase
                  key={s.key}
                  onClick={() => setStep(i)}
                  sx={{
                    width: '100%', justifyContent: 'flex-start', gap: 1.5, p: 1.5, borderRadius: 1.5, textAlign: 'left',
                    ...(active && { bgcolor: (t) => alpha(t.palette.primary.main, 0.08) }),
                  }}
                >
                  <Box
                    sx={{
                      width: 28, height: 28, borderRadius: '50%', display: 'grid', placeItems: 'center', flexShrink: 0, typography: 'subtitle2',
                      bgcolor: active || done ? 'primary.main' : 'action.selected', color: active || done ? 'primary.contrastText' : 'text.secondary',
                    }}
                  >
                    {i < steps.length - 1 ? i + 1 : 'L'}
                  </Box>
                  <Box>
                    <Typography variant="subtitle2" color={active ? 'primary.main' : 'text.primary'}>{tr(s.title)}</Typography>
                    <Typography variant="caption" color="text.secondary">{tr(s.desc)}</Typography>
                  </Box>
                </ButtonBase>
              );
            })}
          </Card>
        </Grid>
        <Grid size={{ xs: 12, lg: 9 }}>
          <SectionCard title={tr(steps[step].title)} subheader={tr(steps[step].desc)}>
            <Box sx={{ px: 3, pb: 3 }}>
              {step === 0 && <StepPort key={port.code} port={port} />}
              {step === 1 && <StepModules modules={modules} setModules={setModules} />}
              {step === 2 && <StepResources port={port} modules={modules} />}
              {step === 3 && <StepRules key={port.code} port={port} />}
              {step === 4 && <StepPeople />}
              {step === 5 && <StepGoLive port={port} modules={modules} onRequest={() => setToast(`Go-live request for ${port.name} sent to head office.`)} />}
            </Box>
            <Divider sx={{ borderStyle: 'dashed' }} />
            <Stack direction="row" justifyContent="space-between" flexWrap="wrap" gap={1.5} sx={{ p: 3 }}>
              <Button variant="outlined" color="inherit" disabled={step === 0} onClick={() => setStep((s) => s - 1)}>{tr("Previous")}</Button>
              <Stack direction="row" spacing={1.5}>
                {step < 4 && <Button variant="outlined" color="inherit" onClick={() => setToast('Changes saved.')}>{tr("Save")}</Button>}
                {step < 4 && <Button variant="contained" onClick={() => setStep((s) => s + 1)}>Next: {steps[step + 1].title}</Button>}
              </Stack>
            </Stack>
          </SectionCard>
        </Grid>
      </Grid>
      <Snackbar open={Boolean(toast)} autoHideDuration={4000} onClose={() => setToast('')} anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}>
        <Alert severity="success" variant="filled" onClose={() => setToast('')}>{toast}</Alert>
      </Snackbar>
    </>
  );
}
