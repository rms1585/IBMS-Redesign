import { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, Box, Card, Stack, TextField, Typography } from '@mui/material';
import { alpha } from '@mui/material/styles';
import { PageHeader } from '../components/common';
import { tareValid, usePort, useStoredState } from '../demo/PortStore';
import { usePortRules } from '../demo/portRules';
import { billableTonnes, formatKg, formatTonnes } from '../demo/format';
import { ActionFoot, Bench, Confirmation, Fact, Facts, HoldRow, Plate, useKeyAction } from '../demo/ui';
import { BlankCapture, CaptureButtons, CaptureCamera, ManualEntry, plateValid, samePlate } from '../demo/capture';
import ScalePosition, { SETTLE_MS } from '../demo/ScalePosition';
import { LockOutlinedIcon } from '../components/icons';
import { useT, tr } from '../i18n/LanguageContext';

// M-04: the reading comes from the scale against the visit opened at the gate. Over tolerance is a flag, never a hold.
// Layout (product owner, 2026-11-30), the Border gate's camera-first pattern: no worklist, no context strip and no
// checks list. The record starts empty; "Capture vehicle plate" reads the truck on the scale and shows its live weight;
// "Add manually" is for a scale or camera outage, a truck not in the system or a plate that cannot be read: the officer
// types the plate, the weight from the scale display and the reason, and the record stays empty.

const NO_LIST = [];
const MANUAL_REASONS = ['Scale or camera is down', 'Vehicle is not in the system', 'Plate cannot be read'];

// What the demo scale sends: a seeded reading, or the declared weight plus a small variance.
const scaleReading = (v, declared) => v.pendingReadingKg ?? Math.round((declared || 12000) * 1.012 + 380);

export default function Weighbridge() {
  const p = usePort();
  const t = useT();
  const [msg, setMsg] = useState(null);
  const closeMsg = useCallback(() => setMsg(null), []);
  const loaded = p.state.visits.filter((v) => v.gateIn && !v.weigh && v.stage !== 'Exited');
  const empty = p.state.visits.filter((v) => v.receipt?.locked && v.stage !== 'Exited' && !tareValid(v.plate) && !v.emptyWeighed);
  const queue = [...loaded.map((v) => ({ ...v, job: 'loaded' })), ...empty.map((v) => ({ ...v, job: 'empty' }))];
  // The captured truck (a copy taken at capture, so it stays on screen after its weight is locked), or the manual
  // form while the officer fills it in. `phase`: 'moving' onto the deck, 'ready' fully on it, 'locked' once captured.
  const [snap, setSnap] = useState(null);
  const [phase, setPhase] = useState(null);
  const [shownKg, setShownKg] = useState(0);
  const [manual, setManual] = useState(null);
  const [tried, setTried] = useState(false);
  const [, setManualLog] = useStoredState('weighbridgeManualEntries', NO_LIST);
  const [rules] = usePortRules();
  const [seal, setSeal] = useState('');
  // When every truck has been weighed, a capture still shows a known truck: a demo copy of one with a manifest, so
  // the success state is always there to show. It is never written to the store.
  const template = p.state.visits.find((x) => x.manifests.length && !x.late) ?? p.state.visits[0];
  const demoTruck = template ? { ...template, id: 'demo-capture', demo: true, job: 'loaded', weigh: null } : null;
  const item = snap;
  const v = item;
  const declared = v ? p.declaredKgOfVisit(item.demo ? template : v) : 0;
  const readingOf = (x, d) => (x.job === 'empty' ? 7420 : scaleReading(x, d));
  const kg = v ? readingOf(item, declared) : null;
  const overOf = (x, d, w) => !x.late && x.job !== 'empty' && d > 0 && w && Math.abs(w - d) / d > p.port.tolerancePct / 100;
  const over = v && overOf(item, declared, kg);

  const clear = () => { setSnap(null); setPhase(null); setManual(null); setTried(false); setSeal(''); };

  // The truck drives on; the reading climbs with it and settles once the truck is fully inside the marked area.
  const started = useRef(0);
  useEffect(() => {
    if (phase !== 'moving' || !kg) return undefined;
    started.current = performance.now();
    const tick = setInterval(() => {
      const f = Math.min(1, (performance.now() - started.current) / SETTLE_MS);
      setShownKg(Math.round(kg * (1 - (1 - f) ** 3)));
    }, 80);
    const done = setTimeout(() => { setShownKg(kg); setPhase('ready'); }, SETTLE_MS);
    return () => { clearInterval(tick); clearTimeout(done); };
  }, [phase, kg, snap]);
  // Demo: a capture always reads a truck the portal knows, within tolerance, so the record shows straight away with
  // no message: no hold, no reading over tolerance. Loaded trucks with a manifest come first.
  const capture = () => {
    setManual(null);
    setTried(false);
    const quiet = queue.filter((x) => !p.holdsOnVisit(x).length && !overOf(x, p.declaredKgOfVisit(x), readingOf(x, p.declaredKgOfVisit(x))));
    const next = quiet.find((x) => x.job === 'loaded' && !x.late) ?? quiet[0];
    setSnap(next ?? demoTruck);
    setShownKg(0);
    setPhase('moving');
  };
  const startManual = () => { setSnap(null); setPhase(null); setTried(false); setManual({ plate: '', kg: '', reason: '', note: '' }); };
  // Capture weight waits until the truck stands fully on the scale; a typed weight needs no deck view.
  const ready = Boolean(manual) || phase === 'ready';
  const save = useCallback(() => {
    if (!ready) return;
    if (manual) {
      setTried(true);
      const plate = manual.plate.trim().toUpperCase();
      const typedKg = Number(manual.kg);
      if (!plateValid(plate) || !(typedKg > 0) || !manual.reason) return;
      const reason = manual.note.trim() ? `${manual.reason}: ${manual.note.trim()}` : manual.reason;
      // A plate on the scale's list keeps its visit; any other is logged for the supervisor.
      const known = queue.find((x) => samePlate(x.plate, plate));
      if (known) p.captureWeight(known.id, typedKg, { typedReason: reason, empty: known.job === 'empty' });
      else setManualLog((l) => [...l, { plate, kg: typedKg, reason, at: new Date().toISOString() }]);
      setMsg({ text: `Weight captured for ${plate}: ${formatKg(typedKg)}. Entered by hand (${tr(manual.reason).toLowerCase()})` });
      clear();
    } else {
      // The reading is locked as the truck's weight and stays on screen until the officer moves on.
      if (!v.demo) p.captureWeight(v.id, kg, { empty: item.job === 'empty' });
      setPhase('locked');
      setMsg({ text: `Weight captured for ${v.plate}: ${formatKg(kg)}` });
    }
  }, [ready, manual, queue, p, v, kg, item, setManualLog]);
  useKeyAction('c', save, ready);

  const center = v ? (
    <Stack spacing={2.5}>
      <Box>
        <Plate size="hero">{v.plate}</Plate>
        <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
          {item.job === 'empty' ? tr('Empty weighing') : `${v.manifests.length ? `${v.manifests.length} ${tr(v.manifests.length === 1 ? 'manifest' : 'manifests')}` : tr('No manifest')} · ${v.vehicleClass}`}
        </Typography>
      </Box>
      <ScalePosition key={item.id} phase={phase} lockedKg={kg} />
      <Card variant="outlined" sx={{ p: 2.5, textAlign: 'center', ...(phase === 'locked' && { borderColor: 'success.main', bgcolor: (th) => alpha(th.palette.success.main, 0.04) }) }}>
        <Stack direction="row" spacing={0.75} alignItems="center" justifyContent="center">
          {phase === 'locked' && <LockOutlinedIcon sx={{ fontSize: 16, color: 'success.main' }} />}
          <Typography variant="caption" color={phase === 'locked' ? 'success.dark' : 'text.secondary'} sx={{ fontWeight: phase === 'locked' ? 600 : 400 }}>
            {phase === 'locked' ? tr('Locked weight, Scale 2') : tr('Live weight from Scale 2')}
          </Typography>
        </Stack>
        <Typography variant="h2" color={phase === 'moving' ? 'text.secondary' : 'text.primary'}>{(phase === 'moving' ? shownKg : kg).toLocaleString('en-US')} <Typography component="span" variant="h5">{tr('kg')}</Typography></Typography>
        {item.job !== 'empty' && phase !== 'moving' && <Typography variant="body2" color="text.secondary">Billable {formatTonnes(billableTonnes(kg))} (rounded up to the next whole tonne)</Typography>}
        {phase === 'moving' && <Typography variant="body2" color="text.secondary">{tr('Settling while the truck moves onto the scale')}</Typography>}
      </Card>
      {item.job !== 'empty' && !v.late && phase !== 'moving' && (
        <Facts cols={3}>
          <Fact label={tr('Declared weight')}>{formatKg(declared)}</Fact>
          <Fact label={tr('Difference')}>{`${(kg - declared).toLocaleString('en-US')} kg (${(((kg - declared) / declared) * 100).toFixed(1)}%)`}</Fact>
          <Fact label={tr('Tolerance')}>{p.port.tolerancePct}%</Fact>
        </Facts>
      )}
      {rules.fields.sealNumber && item.job !== 'empty' && <TextField size="small" label={tr('Seal number')} value={seal} onChange={(e) => setSeal(e.target.value)} helperText={tr('Shown because this port records seal numbers (Port setup)')} sx={{ maxWidth: 280 }} />}
      {over && <Alert severity="warning">{tr('Weight over tolerance. Capturing it flags the reading to the BLPA and Customs officials; IBMS places no hold of its own. An authorized official may place one.')}</Alert>}
      {!v.demo && p.holdsOnVisit(v).map((h) => <HoldRow key={h.id} hold={h} />)}
    </Stack>
  ) : <BlankCapture title="No truck on the scale yet" text="When a truck stops on the scale, capture its plate to see its live weight here." />;

  return (
    <>
      <PageHeader title={t('Weighbridge')} subtitle={`${tr('Weight tolerance')} ${p.port.tolerancePct}% · ${p.port.tareRule}`} />
      <Bench
        fill
        center={center}
        right={(
          <>
            <CaptureCamera lane="Scale 2" title="Scale camera">
              {manual
                ? <ManualEntry form={manual} onChange={setManual} tried={tried} reasons={MANUAL_REASONS} weight />
                : <CaptureButtons onCapture={capture} onManual={startManual} />}
            </CaptureCamera>
            <Box sx={{ mt: 'auto' }}>
              {phase === 'locked'
                ? <ActionFoot label={tr('Weigh next truck')} onClick={clear} />
                : <ActionFoot label={t('Capture weight')} onClick={save} disabled={!ready} secondary={v || manual ? { label: tr('Cancel'), onClick: clear } : undefined} />}
            </Box>
          </>
        )}
      />
      <Confirmation text={msg?.text ?? ''} severity={msg?.severity} onClose={closeMsg} />
    </>
  );
}
