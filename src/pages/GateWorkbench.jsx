import { useCallback, useState } from 'react';
import { Alert, Box, Button, InputAdornment, Stack, TextField, ToggleButton, ToggleButtonGroup, Typography } from '@mui/material';
import { PageHeader } from '../components/common';
import Label from '../components/Label';
import { BusinessCenterRoundedIcon, LocalShippingRoundedIcon, SearchRoundedIcon, VideocamOutlinedIcon } from '../components/icons';
import DeckCamera from '../demo/DeckCamera';
import { agencyName, importerName, usePort, useStoredState } from '../demo/PortStore';
import { formatDateTime, formatDuration, formatKg, searchKey } from '../demo/format';
import { usePortRules } from '../demo/portRules';
import { ActionFoot, BENCH_PHONE, Bench, CheckSummary, Confirmation, DetailCard, HoldRow, Plate, QueueGroups, ReasonField, SectionTitle, SourceMarker, useKeyAction } from '../demo/ui';
import { useT, tr } from '../i18n/LanguageContext';

// M-03 Border gate: admit by plate against the agency's entry and the BNSW manifest; exit lanes run the automated check.
// Layout (product owner, 2026-11-30): search and the Arriving / Leaving switch head the queue; the truck's details sit in
// two cards; the camera, the checks and the one action share the right column.

const NO_LIST = [];
const NO_MAP = {};
const samePlate = (a, b) => a.replace(/\s/g, '').toUpperCase() === b.replace(/\s/g, '').toUpperCase();

// Search covers plate, manifest and Car Pass, the three numbers an operator has in hand.
function matchesSearch(v, q) {
  const k = searchKey(q);
  return !k || searchKey(`${v.plate} ${v.manifests.join(' ')} ${v.carPassManifest ?? ''} ${v.carPass}`).includes(k);
}

function QueueTop({ tab, onTab, search, onSearch }) {
  return (
    <Stack spacing={1.5} sx={{ mb: 2 }}>
      <TextField
        size="small"
        placeholder={tr('Search plate, manifest or Car Pass')}
        value={search}
        onChange={(e) => onSearch(e.target.value)}
        inputProps={{ 'aria-label': tr('Search plate, manifest or Car Pass') }}
        InputProps={{ startAdornment: <InputAdornment position="start"><SearchRoundedIcon fontSize="small" /></InputAdornment> }}
      />
      <ToggleButtonGroup exclusive fullWidth size="small" value={tab} onChange={(_, v) => v && onTab(v)} aria-label={tr('Border gate view')}>
        <ToggleButton value="entry">{tr('Arriving')}</ToggleButton>
        <ToggleButton value="exit">{tr('Leaving')}</ToggleButton>
      </ToggleButtonGroup>
    </Stack>
  );
}

function QueueRow({ plate, line }) {
  return (
    <>
      <Plate>{plate}</Plate>
      <Typography variant="caption" color="text.secondary" component="div">{line}</Typography>
    </>
  );
}

function TruckTitle({ v, visitNo }) {
  return (
    <Box>
      <Plate size="hero">{v.plate}</Plate>
      <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" useFlexGap sx={{ mt: 0.5 }}>
        <Typography variant="body2" color="text.secondary">{tr('Foreign truck')} · {v.vehicleClass}</Typography>
        <Label>{visitNo === 1 ? tr('First visit') : `${tr('Visit')} ${visitNo}`}</Label>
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

function LaneCamera({ lane, read, expected, children }) {
  const match = read ? samePlate(read, expected) : null;
  return (
    // On a phone the camera drops below the checks and the action, so the action stays near the record.
    <Box sx={{ mb: 2, [BENCH_PHONE]: { order: 1, mb: 0, mt: 2 } }}>
      <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 1 }}>
        <VideocamOutlinedIcon fontSize="small" />
        <Typography variant="subtitle2" sx={{ flex: 1 }}>{tr('Lane camera')}</Typography>
        <Typography variant="caption" color="text.secondary">{lane}</Typography>
      </Stack>
      <DeckCamera lane={lane} />
      <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" useFlexGap sx={{ mt: 1.5 }}>
        <Typography variant="caption" color="text.secondary">{tr('Camera plate')}</Typography>
        {read ? <Plate>{read}</Plate> : <Typography variant="body2" color="text.secondary">{expected ? tr('No read') : tr('Waiting for a truck')}</Typography>}
        {match === true && <Label color="success">{tr('Matches')}</Label>}
        {match === false && <Label color="error">{tr('Does not match')}</Label>}
      </Stack>
      {children}
    </Box>
  );
}

// Before a truck is picked: say what to do, and how many trucks are waiting.
function BlankRecord({ waiting, leaving = false }) {
  const none = waiting === 0;
  return (
    <Stack spacing={1.5} alignItems="center" justifyContent="center" textAlign="center" sx={{ height: '100%', minHeight: 320, px: 2 }}>
      <Box sx={{ width: 56, height: 56, borderRadius: '50%', bgcolor: 'background.neutral', color: 'text.secondary', display: 'grid', placeItems: 'center' }}>
        <LocalShippingRoundedIcon />
      </Box>
      <Typography variant="h6" component="h2">
        {none ? (leaving ? tr('No truck at the exit lane') : tr('No truck expected')) : tr('No truck selected')}
      </Typography>
      <Typography variant="body2" color="text.secondary" sx={{ maxWidth: 380 }}>
        {none
          ? (leaving ? tr('Trucks appear here once they have unloaded.') : tr('Trucks appear here once a tagged agency enters them, or when one arrives with a Car Pass.'))
          : tr('Pick the truck at the barrier from the list, or search by plate, manifest or Car Pass number.')}
      </Typography>
      {!none && <Label>{waiting} {tr(leaving ? 'waiting to leave' : 'waiting')}</Label>}
    </Stack>
  );
}

// The camera stays on the lane; the action waits for a truck.
function BlankAction({ lane, label }) {
  return (
    <>
      <LaneCamera lane={lane} read={null} expected="" />
      <Box sx={{ mt: 'auto', pt: 1.5, borderTop: 1, borderColor: 'divider' }}>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>{tr('Select a truck to see its checks.')}</Typography>
        <Button size="large" variant="contained" fullWidth disabled>{label}</Button>
      </Box>
    </>
  );
}

function EntryBench({ tab, onTab, onDone }) {
  const p = usePort();
  const t = useT();
  const [search, setSearch] = useState('');
  const queue = p.state.visits.filter((v) => v.stage === 'Expected');
  const shown = queue.filter((v) => matchesSearch(v, search));
  // Nothing is selected on arrival: the operator picks the truck at the barrier (blank state, 2026-11-30).
  const [sel, setSel] = useState(null);
  const [typing, setTyping] = useState(false);
  const [typedPlate, setTypedPlate] = useState('');
  const [reason, setReason] = useState('');
  const [noPlate, setNoPlate] = useState(false);
  const [parkPass, setParkPass] = useState('');
  const [parkNumber, setParkNumber] = useState('');
  const [parked, setParked] = useStoredState('gateParkedNoPlate', NO_LIST);
  const [keyedLines, setKeyedLines] = useStoredState('gateKeyedLines', NO_MAP);
  const [lineGoods, setLineGoods] = useState('');
  const [lineKg, setLineKg] = useState('');
  const v = queue.find((x) => x.id === sel) ?? null;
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
  const checks = v ? [
    ...p.admissionChecks(v),
    ...(openTwin ? [{ label: 'One open visit per plate', state: 'fail', text: `${v.plate} already has an open visit (${openTwin.id}). Second gate-in refused and the supervisor alerted (EXC-03).` }] : []),
    ...(otherOff ? [{ label: 'Manual "Other" manifest', state: 'fail', text: 'This port does not allow "Other" manifest entry (Port setup). The truck waits until BNSW returns.' }] : needKeyed ? [{ label: 'Manifest lines keyed from the Car Pass', state: keyedForV.length ? 'pass' : 'fail', text: keyedForV.length ? `${keyedForV.length} line${keyedForV.length === 1 ? '' : 's'} keyed (BNSW-down mode).` : 'BNSW is down: key the manifest lines written on the Car Pass.' }] : []),
  ] : [];
  const blocked = checks.some((c) => c.state === 'fail');
  const typedWrong = typing && (!reason.trim() || !samePlate(typedPlate, v?.plate ?? ''));
  const stopTyping = () => { setTyping(false); setReason(''); setTypedPlate(''); };
  const admit = useCallback(() => {
    if (!v || blocked || typedWrong) return;
    p.admitAtBorder(v.id, typing ? { typedReason: reason } : {});
    onDone(v.late ? `Admitted ${v.plate}. Manifest not yet available; it goes to weighing, then the holding area` : `Admitted ${v.plate}`);
    stopTyping();
    setSel(null);
  }, [v, blocked, typedWrong, typing, reason, p, onDone, queue]);
  useKeyAction('a', admit, Boolean(v) && !blocked && !typedWrong);

  const select = (id) => { setSel(id); stopTyping(); };
  const lines = v ? p.linesOfVisit(v) : NO_LIST;
  const visitNo = v ? p.state.visits.filter((x) => x.plate === v.plate && (x.id === v.id || x.gateIn)).length : 1;

  return (
    <Bench
      fill
      queue={(
        <>
          <QueueTop tab={tab} onTab={onTab} search={search} onSearch={setSearch} />
          <QueueGroups
            label="Arriving"
            selected={v?.id}
            onSelect={select}
            groups={[
              { title: 'Entered by the C&F agency', items: shown.filter((x) => x.enteredBy) },
              { title: 'Not entered by an agency yet', items: shown.filter((x) => !x.enteredBy && !x.late) },
              { title: 'Car Pass only, manifest not in IBMS', items: shown.filter((x) => x.late) },
            ]}
            empty={search ? tr('No arriving truck matches the search.') : tr('No truck expected. Trucks appear here once a tagged agency enters them, or when one arrives with a Car Pass.')}
            render={(x) => <QueueRow plate={x.plate} line={x.manifests[0] ?? x.carPassManifest} />}
          />
          {/* EXC-30: a vehicle with no plate is never admitted here; it goes to the exception lane until BLPA rules on it. */}
          <Box sx={{ mt: 2, pt: 1.5, borderTop: 1, borderColor: 'divider' }}>
            {noPlate ? (
              <Stack spacing={1}>
                <TextField size="small" label={tr('Car Pass number')} value={parkPass} onChange={(e) => setParkPass(e.target.value)} />
                <TextField size="small" label={tr('Vehicle number (if painted or temporary)')} value={parkNumber} onChange={(e) => setParkNumber(e.target.value)} helperText={tr('Optional')} />
                <Stack direction="row" spacing={1}>
                  <Button size="small" variant="outlined" color="inherit" onClick={() => { setNoPlate(false); setParkPass(''); setParkNumber(''); }}>{tr('Cancel')}</Button>
                  <Button size="small" variant="contained" disabled={!parkPass.trim()} onClick={() => { setParked((l) => [...l, { carPass: parkPass.trim(), number: parkNumber.trim(), at: new Date().toISOString() }]); setNoPlate(false); setParkPass(''); setParkNumber(''); onDone('Vehicle with no plate sent to the exception lane. BLPA rules on it (EXC-30)'); }}>{tr('Send to exception lane')}</Button>
                </Stack>
              </Stack>
            ) : <Button size="small" color="inherit" onClick={() => setNoPlate(true)}>{tr('Vehicle with no plate')}</Button>}
            {parked.length > 0 && <Typography variant="caption" color="text.secondary" component="div" sx={{ mt: 1 }}>{tr('In the exception lane, waiting for BLPA')}: {parked.map((x) => `Car Pass ${x.carPass}${x.number ? ` (${x.number})` : ''}`).join(', ')}</Typography>}
          </Box>
        </>
      )}
      center={v ? (
        <Stack spacing={2.5}>
          <TruckTitle v={v} visitNo={visitNo} />
          {v.late ? (
            <Alert severity="warning">The manifest {v.carPassManifest} on the Car Pass is not in IBMS yet. Admit on plate and Car Pass number: the visit is marked "manifest not yet available", is weighed and waits in the holding area until it is matched (EXC-04).</Alert>
          ) : v.enteredBy ? (
            <Alert severity="success" icon={<BusinessCenterRoundedIcon fontSize="small" />}>
              <Typography variant="subtitle2">{tr('Entered by')} {agencyName(v.enteredBy)}</Typography>
              {tr('Check the plate on the truck and the driver against this card, then admit.')}
            </Alert>
          ) : (
            <Alert severity="error">{tr('No tagged agency has entered this truck. It waits outside until the agency enters it.')}</Alert>
          )}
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
          {p.holdsOnVisit(v).map((h) => <HoldRow key={h.id} hold={h} />)}
        </Stack>
      ) : <BlankRecord waiting={queue.length} />}
      right={v ? (
        <>
          <LaneCamera lane="Lane 2" read={typing ? null : v.plate} expected={v.plate}>
            {typing ? (
              <Stack spacing={1.5} sx={{ mt: 1.5 }}>
                <TextField size="small" label={tr('Plate')} value={typedPlate} onChange={(e) => setTypedPlate(e.target.value)} />
                <ReasonField value={reason} onChange={setReason} helper="The failed read and the typed plate are logged." />
                {typedPlate && !samePlate(typedPlate, v.plate) && <Typography variant="body2" color="error.text">{tr('The typed plate does not match the selected truck.')}</Typography>}
              </Stack>
            ) : (
              <Box sx={{ display: 'flex', justifyContent: 'flex-end', mt: 1 }}>
                <Button size="small" variant="outlined" color="inherit" onClick={() => onDone(`Plate read again: ${v.plate}`)}>{tr('Read the plate again')}</Button>
              </Box>
            )}
          </LaneCamera>
          <CheckSummary checks={checks} />
          <ActionFoot
            checks={checks}
            label={t('Admit truck')}
            keyHint="A"
            onClick={admit}
            extraBlocker={typedWrong ? { label: 'Typed plate', text: 'Type the plate as it appears and give a reason.' } : undefined}
          />
          <Button size="small" onClick={() => (typing ? stopTyping() : setTyping(true))} sx={{ mt: 1, alignSelf: 'center' }}>
            {typing ? tr('Use the camera read') : tr('Type the plate by hand')}
          </Button>
        </>
      ) : <BlankAction lane="Lane 2" label={t('Admit truck')} />}
    />
  );
}

function ExitBench({ tab, onTab, onDone }) {
  const p = usePort();
  const [search, setSearch] = useState('');
  const queue = p.state.visits.filter((v) => v.kind === 'foreign' && v.gateIn && v.stage !== 'Exited' && (v.receipt?.locked || v.stage === 'Unloaded'));
  const shown = queue.filter((v) => matchesSearch(v, search));
  // Nothing is selected on arrival: the operator picks the truck at the barrier (blank state, 2026-11-30).
  const [sel, setSel] = useState(null);
  const v = queue.find((x) => x.id === sel) ?? null;
  const checks = v ? p.borderExitChecks(v) : [];
  const blocked = checks.some((c) => c.state === 'fail');
  const read = useCallback(() => {
    if (!v || blocked) return;
    p.exitAtBorder(v.id);
    onDone(`Exit recorded for ${v.plate}. The barrier opened and the visit closed`);
  }, [v, blocked, p, onDone]);
  useKeyAction('e', read, Boolean(v) && !blocked);
  const lines = v ? p.linesOfVisit(v) : NO_LIST;
  const visitNo = v ? p.state.visits.filter((x) => x.plate === v.plate && x.gateIn).length : 1;
  return (
    <Bench
      fill
      queue={(
        <>
          <QueueTop tab={tab} onTab={onTab} search={search} onSearch={setSearch} />
          <QueueGroups
            label="Leaving"
            selected={v?.id}
            onSelect={setSel}
            groups={[{ title: 'Unloaded, at the exit lane', items: shown }]}
            empty={search ? tr('No leaving truck matches the search.') : tr('No foreign truck is waiting to leave.')}
            render={(x) => <QueueRow plate={x.plate} line={`${tr('Unloaded')} ${formatDateTime(x.receipt?.at)}`} />}
          />
        </>
      )}
      center={v ? (
        <Stack spacing={2.5}>
          <TruckTitle v={v} visitNo={visitNo} />
          {blocked
            ? <Alert severity="error">{tr('Held at the barrier')}: {checks.find((c) => c.state === 'fail').text}</Alert>
            : <Alert severity="info">{tr("The system decides; the operator watches. Payment is not checked for a foreign truck that unloaded here: its charges are finalized on the visit and carried on its importers' bills.")}</Alert>}
          <DetailPair>
            <DetailCard title="Vehicle and driver" rows={[
              { label: 'Driver', value: v.driver.name },
              { label: 'Vehicle class', value: `${v.vehicleClass}, ${v.axles} ${tr('axles')}` },
              { label: 'Car Pass number', value: v.carPass, id: true },
              { label: 'Admitted', value: formatDateTime(v.gateIn?.at) },
            ]} />
            <DetailCard title="Shipment details" rows={[
              { label: 'Manifest', value: v.manifests.join(', '), id: true },
              { label: 'C&F agency', value: v.enteredBy ? agencyName(v.enteredBy) : null },
              { label: 'Unloaded at', value: v.posting?.shed },
              { label: 'Unloaded', value: formatDateTime(v.receipt?.at) },
              { label: 'Cargo', value: cargoOf(lines) },
            ]} />
          </DetailPair>
        </Stack>
      ) : <BlankRecord waiting={queue.length} leaving />}
      right={v ? (
        <>
          <LaneCamera lane="Lane 4" read={v.plate} expected={v.plate} />
          <CheckSummary checks={checks} />
          <ActionFoot checks={checks} label={tr('Run the exit check')} keyHint="E" onClick={read} />
        </>
      ) : <BlankAction lane="Lane 4" label={tr('Run the exit check')} />}
    />
  );
}

export default function GateWorkbench() {
  const t = useT();
  const [tab, setTab] = useState('entry');
  const [msg, setMsg] = useState('');
  return (
    <>
      <PageHeader title={t('Border gate')} subtitle={`Benapole · ${tr('Border gate 1')} · ${tab === 'entry' ? tr('Lane 2, entry') : tr('Lane 4, exit (automated)')}`} />
      {tab === 'entry' ? <EntryBench tab={tab} onTab={setTab} onDone={setMsg} /> : <ExitBench tab={tab} onTab={setTab} onDone={setMsg} />}
      <Confirmation text={msg} onClose={() => setMsg('')} />
    </>
  );
}
