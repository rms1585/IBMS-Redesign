import { useCallback, useState } from 'react';
import { Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, IconButton, Menu, MenuItem, Stack, TextField, Typography } from '@mui/material';
import { MoreVertRoundedIcon } from '../components/icons';
import { PageHeader } from '../components/common';
import Label from '../components/Label';
import { BlankCapture, CaptureButtons, CaptureCamera, ManualEntry, plateValid, samePlate } from '../demo/capture';
import { agencyName, importerName, usePort, useStoredState } from '../demo/PortStore';
import { dayKey, formatDuration, formatKg, formatTime, searchKey } from '../demo/format';
import { usePortRules } from '../demo/portRules';
import { ActionFoot, Bench, Confirmation, DetailCard, HoldRow, Id, Plate, ResponsiveTable, SectionTitle, SourceMarker, useKeyAction } from '../demo/ui';
import { FilterBar } from './portals/shared';
import { useT, tr } from '../i18n/LanguageContext';

// M-03 Border gate, entry lane. Flow (product owner, 2026-11-30): no queue and no checks list. The record starts empty.
// "Capture vehicle plate" reads the truck at the camera and fills the record; it is admitted in one click. "Add manually"
// is for a system or camera outage, a truck not in the system, or a plate that cannot be read: the officer types the
// plate and picks the reason, the record stays empty, and "Admit truck" records the entry.

const NO_LIST = [];
const NO_MAP = {};
const MANUAL_REASONS = ['System or camera is down', 'Vehicle is not in the system', 'Plate cannot be read'];
// The port's border gates and the lane each one's camera watches. The officer picks the gate from the page title
// (product owner, 2026-12-22); every admission records it.
const GATES = [{ gate: 'Border gate 1', lane: 'Lane 2' }, { gate: 'Border gate 2', lane: 'Lane 3' }];
const ENTRY_VIEWS = [
  ['all', 'All entries', () => true],
  ['camera', 'Read by the camera', (e) => e.source === 'Camera'],
  ['hand', 'Typed by hand', (e) => e.source === 'Typed by hand'],
  ['nomanifest', 'No manifest yet', (e) => !e.manifest],
];

// Every truck admitted at this gate today, newest first: visits the portal knows, plus plates typed by hand that it
// did not know (kept in the manual log until the Single Window check).
function useTodaysEntries(gate) {
  const p = usePort();
  const [manualLog] = useStoredState('gateManualEntries', NO_LIST);
  const today = dayKey();
  const known = p.state.visits.filter((v) => v.gateIn && v.gateIn.gate === gate && dayKey(v.gateIn.at) === today).map((v) => ({
    key: v.id, at: v.gateIn.at, plate: v.plate, source: v.gateIn.typedReason ? 'Typed by hand' : 'Camera',
    manifest: v.manifests[0] ?? null, by: v.gateIn.by, now: v.stage,
  }));
  const typed = manualLog.map((e, i) => ({ ...e, i })).filter((e) => (e.gate ?? GATES[0].gate) === gate && dayKey(e.at) === today).map((e) => ({
    key: `typed-${e.i}-${e.at}`, typedIndex: e.i, at: e.at, plate: e.plate, source: 'Typed by hand', manifest: null, by: e.by ?? '–', now: 'Not in the system',
  }));
  return [...known, ...typed].sort((a, b) => (a.at < b.at ? 1 : -1));
}

const NOW_COLOR = { Admitted: 'success', 'Manifest not yet available': 'warning', 'Not in the system': 'warning', Exited: 'default' };

// The options behind each entry's ⋮ button (product owner, 2026-12-22): fix a misread plate, or undo an admission.
// Both only while the truck is still at the gate: once it is weighed, other records carry the plate.
const AT_GATE = ['Admitted', 'Manifest not yet available', 'Not in the system'];

function EntryActions({ entry, onCorrect, onReverse }) {
  const t = useT();
  const [anchor, setAnchor] = useState(null);
  const close = () => setAnchor(null);
  const locked = !AT_GATE.includes(entry.now);
  return (
    <>
      <IconButton size="small" aria-label={`${t('Options for')} ${entry.plate}`} aria-haspopup="menu" onClick={(e) => setAnchor(e.currentTarget)}>
        <MoreVertRoundedIcon fontSize="small" />
      </IconButton>
      <Menu anchorEl={anchor} open={Boolean(anchor)} onClose={close} anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }} transformOrigin={{ vertical: 'top', horizontal: 'right' }}>
        <MenuItem disabled={locked} onClick={() => { close(); onCorrect(entry); }}>{t('Correct plate')}</MenuItem>
        <MenuItem disabled={locked} onClick={() => { close(); onReverse(entry); }}>{t('Reverse admit')}</MenuItem>
        {locked && <MenuItem disabled sx={{ typography: 'caption', whiteSpace: 'normal', maxWidth: 240 }}>{t('Already past the gate, so the entry can no longer change.')}</MenuItem>}
      </Menu>
    </>
  );
}

function CorrectPlate({ entry, onClose, onSave, taken }) {
  const t = useT();
  const [plate, setPlate] = useState('');
  const [tried, setTried] = useState(false);
  const value = plate.trim().toUpperCase();
  const why = !plateValid(value) ? 'Enter the plate as written on the truck.' : samePlate(value, entry?.plate ?? '') ? 'This is the plate already recorded.' : taken(value) ? 'This plate already has an open visit.' : '';
  return (
    <Dialog open={Boolean(entry)} onClose={onClose} fullWidth maxWidth="xs" TransitionProps={{ onEnter: () => { setPlate(entry?.plate ?? ''); setTried(false); } }} aria-labelledby="correct-plate-title">
      <DialogTitle id="correct-plate-title">{t('Correct plate')}</DialogTitle>
      <DialogContent>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>{t('Recorded as')} {entry?.plate}</Typography>
        <TextField autoFocus fullWidth label={t('Plate')} value={plate} onChange={(e) => setPlate(e.target.value)} error={tried && Boolean(why)} helperText={tried && why ? t(why) : ' '} />
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2.5 }}>
        <Button variant="outlined" color="inherit" onClick={onClose}>{t('Cancel')}</Button>
        <Button variant="contained" onClick={() => { setTried(true); if (!why) onSave(entry, value); }}>{t('Save plate')}</Button>
      </DialogActions>
    </Dialog>
  );
}

function ReverseAdmit({ entry, onClose, onConfirm }) {
  const t = useT();
  return (
    <Dialog open={Boolean(entry)} onClose={onClose} fullWidth maxWidth="xs" aria-labelledby="reverse-admit-title">
      <DialogTitle id="reverse-admit-title">{t('Reverse admit')} {entry?.plate}?</DialogTitle>
      <DialogContent>
        <Typography variant="body2" color="text.secondary">
          {t(entry?.typedIndex != null ? 'The entry is taken off today\'s list.' : 'The truck goes back to Expected, so it can be admitted again, and its entry charge is removed.')}
        </Typography>
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2.5 }}>
        <Button variant="outlined" color="inherit" onClick={onClose}>{t('Cancel')}</Button>
        <Button variant="contained" color="error" onClick={() => onConfirm(entry)}>{t('Reverse admit')}</Button>
      </DialogActions>
    </Dialog>
  );
}

function TodaysEntries({ gate, open, onClose, entries }) {
  const p = usePort();
  const [, setManualLog] = useStoredState('gateManualEntries', NO_LIST);
  const [note, setNote] = useState('');
  const [correcting, setCorrecting] = useState(null);
  const [reversing, setReversing] = useState(null);
  const taken = (plate) => p.state.visits.some((x) => x.id !== correcting?.key && samePlate(x.plate, plate) && x.gateIn && x.stage !== 'Exited');
  const saveplate = (e, plate) => {
    if (e.typedIndex != null) setManualLog((l) => l.map((x, i) => (i === e.typedIndex ? { ...x, plate } : x)));
    else p.correctBorderPlate(e.key, plate);
    setNote(`${tr('Plate corrected')}: ${e.plate} → ${plate}`);
    setCorrecting(null);
  };
  const reverse = (e) => {
    if (e.typedIndex != null) setManualLog((l) => l.filter((_, i) => i !== e.typedIndex));
    else p.reverseBorderAdmit(e.key);
    setNote(`${tr('Admission reversed')}: ${e.plate}`);
    setReversing(null);
  };
  const t = useT();
  const [q, setQ] = useState('');
  const [view, setView] = useState('all');
  const k = searchKey(q);
  const inView = (e) => ENTRY_VIEWS.find((x) => x[0] === view)[2](e);
  const rows = entries.filter((e) => inView(e) && (!k || [e.plate, e.manifest, e.by].some((x) => searchKey(x).includes(k))));
  // The same size however many entries there are, so the pop-up does not jump as the list grows or a filter empties
  // it (product owner, 2026-12-22). A long list scrolls inside.
  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="lg" aria-labelledby="todays-entries-title" PaperProps={{ sx: { height: 'min(800px, calc(100vh - 64px))' } }}>
      <DialogTitle id="todays-entries-title">{t("Today's entries")} · {t(gate)}</DialogTitle>
      <DialogContent>
        <Box sx={{ mb: 2 }}>
          <FilterBar
            query={q} onQuery={setQ} placeholder="Plate, manifest or operator" view={view} onView={setView} count={rows.length}
            views={ENTRY_VIEWS.map(([value, label, test]) => ({ value, label, count: entries.filter(test).length }))}
          />
        </Box>
        <ResponsiveTable
          rowKey={(e) => e.key} rows={rows} empty={entries.length ? t('No entry matches these filters.') : t('No truck has entered at this gate today.')}
          columns={[
            { label: 'Time', nowrap: true, sortValue: (e) => e.at, render: (e) => formatTime(e.at) },
            { label: 'Plate', nowrap: true, render: (e) => <Plate>{e.plate}</Plate> },
            { label: 'Source', render: (e) => t(e.source) },
            { label: 'Manifest', nowrap: true, render: (e) => (e.manifest ? <Id>{e.manifest}</Id> : <Typography variant="body2" color="text.secondary">{t('Not yet')}</Typography>) },
            { label: 'Operator', render: (e) => e.by },
            { label: 'Status', sortValue: (e) => e.now, render: (e) => <Label color={NOW_COLOR[e.now] ?? 'info'}>{t(e.now)}</Label> },
            { label: 'Action', align: 'right', sortable: false, render: (e) => <EntryActions entry={e} onCorrect={setCorrecting} onReverse={setReversing} /> },
          ]}
        />
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2.5, justifyContent: 'space-between' }}>
        <Typography variant="body2" color="text.secondary" role="status">{note}</Typography>
        <Button variant="outlined" color="inherit" onClick={onClose}>{t('Close')}</Button>
      </DialogActions>
      <CorrectPlate entry={correcting} onClose={() => setCorrecting(null)} onSave={saveplate} taken={taken} />
      <ReverseAdmit entry={reversing} onClose={() => setReversing(null)} onConfirm={reverse} />
    </Dialog>
  );
}

function TruckTitle({ plate, sub, chip }) {
  return (
    <Box>
      <Plate size="hero">{plate}</Plate>
      <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" useFlexGap sx={{ mt: 0.5 }}>
        {sub && <Typography variant="body2" color="text.secondary">{sub}</Typography>}
        {chip}
      </Stack>
    </Box>
  );
}

// Two cards side by side where the record card is wide enough, stacked otherwise.
function DetailPair({ children }) {
  return <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: 'minmax(0,1fr)', '@container (min-width: 620px)': { gridTemplateColumns: 'repeat(2, minmax(0,1fr))' } }}>{children}</Box>;
}

function cargoOf(lines) {
  if (!lines.length) return null;
  return lines.map((l) => `${l.goods} ${formatKg(l.declaredKg)}`).join(', ');
}

function EntryBench({ gate, onDone }) {
  const { lane } = GATES.find((g) => g.gate === gate);
  const entries = useTodaysEntries(gate);
  const [showEntries, setShowEntries] = useState(false);
  const p = usePort();
  const t = useT();
  const queue = p.state.visits.filter((v) => v.stage === 'Expected');
  // The captured visit, or the manual form while the officer fills it in.
  const [sel, setSel] = useState(null);
  const [manual, setManual] = useState(null);
  const [tried, setTried] = useState(false);
  const [, setManualLog] = useStoredState('gateManualEntries', NO_LIST);
  const [keyedLines, setKeyedLines] = useStoredState('gateKeyedLines', NO_MAP);
  const [lineGoods, setLineGoods] = useState('');
  const [lineKg, setLineKg] = useState('');
  // When every expected truck has been admitted, a capture still shows a known truck: a demo copy of one the agency
  // entered, so the success state is always there to show (product owner, 2026-11-30). It is never written to the store.
  const template = p.state.visits.find((x) => x.enteredBy && !x.late) ?? p.state.visits[0];
  const demoTruck = template ? { ...template, id: 'demo-capture', demo: true, gateIn: null, stage: 'Expected' } : null;
  const v = sel === 'demo-capture' ? demoTruck : queue.find((x) => x.id === sel) ?? null;
  // EXC-03: a plate that already has an open visit is a hard stop.
  const openTwin = v ? p.state.visits.find((x) => x.id !== v.id && x.plate === v.plate && x.gateIn && x.stage !== 'Exited') : null;
  const keyedForV = v ? keyedLines[v.id] ?? NO_LIST : NO_LIST;
  const [rules] = usePortRules();
  // Optional fields this port switched on in Port setup; recorded per visit.
  const [extra, setExtra] = useStoredState('gateExtraFields', NO_MAP);
  const extraOf = (key) => (v ? extra[v.id]?.[key] ?? '' : '');
  const setExtraOf = (key) => (e) => setExtra((all) => ({ ...all, [v.id]: { ...all[v.id], [key]: e.target.value } }));
  const needKeyed = v && v.late && p.state.bnswDown;
  const otherOff = needKeyed && !rules.otherManifest;
  const checks = v && !v.demo ? [
    ...p.admissionChecks(v),
    ...(openTwin ? [{ label: 'One open visit per plate', state: 'fail', text: `${v.plate} already has an open visit (${openTwin.id}). Second gate-in refused and the supervisor alerted (EXC-03).` }] : []),
    ...(otherOff ? [{ label: 'Manual "Other" manifest', state: 'fail', text: 'This port does not allow "Other" manifest entry (Port setup). The truck waits until BNSW returns.' }] : needKeyed ? [{ label: 'Manifest lines keyed from the Car Pass', state: keyedForV.length ? 'pass' : 'fail', text: keyedForV.length ? `${keyedForV.length} line${keyedForV.length === 1 ? '' : 's'} keyed (BNSW-down mode).` : 'BNSW is down: key the manifest lines written on the Car Pass.' }] : []),
  ] : [];
  const blocked = checks.some((c) => c.state === 'fail');
  const ready = Boolean(v || manual) && !blocked;

  const clear = () => { setSel(null); setManual(null); setTried(false); };
  // Demo: a capture always reads a truck the portal knows and can admit, so the record shows straight away with no
  // message (product owner, 2026-11-30). The other cases go through "Add manually".
  const capture = () => {
    setManual(null);
    setTried(false);
    const admissible = queue.filter((x) => !p.admissionChecks(x).some((c) => c.state === 'fail') && !p.state.visits.some((y) => y.id !== x.id && y.plate === x.plate && y.gateIn && y.stage !== 'Exited'));
    // A truck with its manifest in IBMS first; one on a Car Pass only is still admissible.
    const next = admissible.find((x) => !x.late) ?? admissible[0];
    setSel(next ? next.id : 'demo-capture');
  };
  const startManual = () => { setSel(null); setTried(false); setManual({ plate: '', reason: '', note: '' }); };
  const admit = useCallback(() => {
    if (!ready) return;
    if (manual) {
      setTried(true);
      const plate = manual.plate.trim().toUpperCase();
      if (!plateValid(plate) || !manual.reason) return;
      const reason = manual.note.trim() ? `${manual.reason}: ${manual.note.trim()}` : manual.reason;
      // A plate the portal knows keeps its visit; any other is logged for the BNSW check.
      const known = queue.find((x) => samePlate(x.plate, plate));
      if (known) p.admitAtBorder(known.id, { typedReason: reason, gate, lane });
      else setManualLog((l) => [...l, { plate, reason, gate, by: p.actor.name, at: new Date().toISOString() }]);
      onDone({ text: `Admitted ${plate}. Entered by hand (${tr(manual.reason).toLowerCase()})` });
    } else {
      if (!v.demo) p.admitAtBorder(v.id, { gate, lane });
      onDone({ text: v.late ? `Admitted ${v.plate}. Manifest not yet available; it goes to weighing, then the holding area` : `Admitted ${v.plate}` });
    }
    clear();
  }, [ready, v, manual, queue, p, onDone, setManualLog, gate, lane]);
  useKeyAction('a', admit, ready);

  const lines = v ? p.linesOfVisit(v.demo ? template : v) : NO_LIST;
  const visitNo = v && !v.demo ? p.state.visits.filter((x) => x.plate === v.plate && (x.id === v.id || x.gateIn)).length : 1;

  const center = v ? (
    <Stack spacing={2.5}>
      <TruckTitle
        plate={v.plate}
        sub={`${tr('Foreign truck')} · ${v.vehicleClass}`}
        chip={<><Label>{visitNo === 1 ? tr('First visit') : `${tr('Visit')} ${visitNo}`}</Label></>}
      />
      <DetailPair>
        <DetailCard title="Vehicle and driver" rows={[
          { label: 'Driver', value: v.driver.name },
          { label: 'Driver ID', value: v.driver.nid },
          { label: 'Vehicle class', value: `${v.vehicleClass}, ${v.axles} ${tr('axles')}` },
          { label: 'Car Pass number', value: v.carPass, id: true },
          { label: 'Declared weight', value: lines.length ? formatKg(lines.reduce((n, l) => n + l.declaredKg, 0)) : null },
        ]} />
        <DetailCard title="Shipment details" rows={[
          { label: 'Manifest', value: v.manifests.join(', ') || v.carPassManifest, id: true },
          { label: 'C&F agency', value: v.enteredBy ? agencyName(v.enteredBy) : tr('Not entered yet') },
          { label: 'Entered', value: v.enteredAt ? `${formatDuration(v.enteredAt)} ${tr('ago')}` : null },
          { label: 'Direction', value: tr('Import') },
          { label: 'Cargo', value: cargoOf(lines) },
        ]} />
      </DetailPair>
      {lines.length > 1 && (
        <Box>
          <SectionTitle>{tr('Manifest lines')}</SectionTitle>
          {lines.map((l) => (
            <Stack key={l.id} direction="row" justifyContent="space-between" spacing={2} sx={{ py: 0.5 }}>
              <Typography variant="body2">Line {l.no}: {l.goods} · {importerName(l.importer)}</Typography>
              <Stack direction="row" spacing={1} alignItems="center"><Typography variant="body2" sx={{ whiteSpace: 'nowrap' }}>{formatKg(l.declaredKg)}</Typography>{p.state.bnswDown && <SourceMarker source="Keyed at the gate" />}</Stack>
            </Stack>
          ))}
        </Box>
      )}
      {rules.fields.truckColour && <TextField size="small" label={tr('Truck colour')} value={extraOf('truckColour')} onChange={setExtraOf('truckColour')} sx={{ maxWidth: 280 }} />}
      {needKeyed && !otherOff && (
        <Box>
          <SectionTitle>{tr('Manifest lines keyed from the Car Pass (BNSW down)')}</SectionTitle>
          {keyedForV.map((l, i) => <Stack key={i} direction="row" justifyContent="space-between" sx={{ py: 0.5 }}><Typography variant="body2">Line {i + 1}: {l.goods}</Typography><Stack direction="row" spacing={1} alignItems="center"><Typography variant="body2">{formatKg(l.kg)}</Typography><SourceMarker source="Keyed at the gate" /></Stack></Stack>)}
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5} sx={{ mt: 1 }}>
            <TextField size="small" label={tr('Goods')} value={lineGoods} onChange={(e) => setLineGoods(e.target.value)} />
            <TextField size="small" label={tr('Declared kg')} inputMode="numeric" value={lineKg} onChange={(e) => setLineKg(e.target.value.replace(/\D/g, ''))} />
            <Button size="small" variant="outlined" color="inherit" disabled={!lineGoods.trim() || !lineKg} onClick={() => { setKeyedLines((all) => ({ ...all, [v.id]: [...(all[v.id] ?? []), { goods: lineGoods.trim(), kg: Number(lineKg) }] })); setLineGoods(''); setLineKg(''); }}>{tr('Add the line')}</Button>
          </Stack>
        </Box>
      )}
      {!v.demo && p.holdsOnVisit(v).map((h) => <HoldRow key={h.id} hold={h} />)}
    </Stack>
  ) : <BlankCapture title="No vehicle detected yet" text="When a truck stops at the lane camera, capture its plate to see the details here." />;

  return (
    <Bench
      fill
      center={center}
      right={(
        <>
          <CaptureCamera lane={lane}>
            <Button fullWidth variant="outlined" color="inherit" sx={{ mt: 2 }} onClick={() => setShowEntries(true)}>
              {t("Today's entries")} · {entries.length}
            </Button>
            {manual ? (
              <ManualEntry form={manual} onChange={setManual} tried={tried} reasons={MANUAL_REASONS} />
            ) : (
              <CaptureButtons onCapture={capture} onManual={startManual} />
            )}
          </CaptureCamera>
          <Box sx={{ mt: 'auto' }}>
            <ActionFoot checks={checks} label={t('Admit truck')} onClick={admit} disabled={!v && !manual} secondary={v || manual ? { label: tr('Cancel'), onClick: clear } : undefined} />
          </Box>
          <TodaysEntries gate={gate} open={showEntries} onClose={() => setShowEntries(false)} entries={entries} />
        </>
      )}
    />
  );
}

export default function GateWorkbench() {
  const t = useT();
  const [msg, setMsg] = useState(null);
  const close = useCallback(() => setMsg(null), []);
  const [gate, setGate] = useStoredState('borderGate', GATES[0].gate);
  return (
    <>
      <PageHeader title={t(gate)} titleMenu={{ options: GATES.map((g) => g.gate), onChange: setGate, label: 'Switch border gate' }} />
      {/* A new gate is a new lane: start its record empty. */}
      <EntryBench key={gate} gate={gate} onDone={setMsg} />
      <Confirmation text={msg?.text ?? ''} severity={msg?.severity} onClose={close} />
    </>
  );
}
