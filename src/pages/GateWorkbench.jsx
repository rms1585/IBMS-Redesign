import { useCallback, useState } from 'react';
import { Box, Button, Stack, TextField, Typography } from '@mui/material';
import { PageHeader } from '../components/common';
import Label from '../components/Label';
import { BlankCapture, CaptureButtons, CaptureCamera, ManualEntry, plateValid, samePlate } from '../demo/capture';
import { agencyName, importerName, usePort, useStoredState } from '../demo/PortStore';
import { formatDuration, formatKg } from '../demo/format';
import { usePortRules } from '../demo/portRules';
import { ActionFoot, Bench, Confirmation, DetailCard, HoldRow, Plate, SectionTitle, SourceMarker, useKeyAction } from '../demo/ui';
import { useT, tr } from '../i18n/LanguageContext';

// M-03 Border gate, entry lane. Flow (product owner, 2026-11-30): no queue and no checks list. The record starts empty.
// "Capture vehicle plate" reads the truck at the camera and fills the record; it is admitted in one click. "Add manually"
// is for a system or camera outage, a truck not in the system, or a plate that cannot be read: the officer types the
// plate and picks the reason, the record stays empty, and "Admit truck" records the entry.

const NO_LIST = [];
const NO_MAP = {};
const MANUAL_REASONS = ['System or camera is down', 'Vehicle is not in the system', 'Plate cannot be read'];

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

function EntryBench({ onDone }) {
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
      if (known) p.admitAtBorder(known.id, { typedReason: reason });
      else setManualLog((l) => [...l, { plate, reason, at: new Date().toISOString() }]);
      onDone({ text: `Admitted ${plate}. Entered by hand (${tr(manual.reason).toLowerCase()})` });
    } else {
      if (!v.demo) p.admitAtBorder(v.id, {});
      onDone({ text: v.late ? `Admitted ${v.plate}. Manifest not yet available; it goes to weighing, then the holding area` : `Admitted ${v.plate}` });
    }
    clear();
  }, [ready, v, manual, queue, p, onDone, setManualLog]);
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
          <CaptureCamera lane="Lane 2">
            {manual ? (
              <ManualEntry form={manual} onChange={setManual} tried={tried} reasons={MANUAL_REASONS} />
            ) : (
              <CaptureButtons onCapture={capture} onManual={startManual} />
            )}
          </CaptureCamera>
          <Box sx={{ mt: 'auto' }}>
            <ActionFoot checks={checks} label={t('Admit truck')} onClick={admit} disabled={!v && !manual} secondary={v || manual ? { label: tr('Cancel'), onClick: clear } : undefined} />
          </Box>
        </>
      )}
    />
  );
}

export default function GateWorkbench() {
  const t = useT();
  const [msg, setMsg] = useState(null);
  const close = useCallback(() => setMsg(null), []);
  return (
    <>
      <PageHeader title={t('Border gate')} subtitle={`Benapole · ${tr('Border gate 1')} · ${tr('Lane 2, entry')}`} />
      <EntryBench onDone={setMsg} />
      <Confirmation text={msg?.text ?? ''} severity={msg?.severity} onClose={close} />
    </>
  );
}
