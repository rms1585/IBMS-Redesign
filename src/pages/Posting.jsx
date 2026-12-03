import { useCallback, useState } from 'react';
import { Alert, Box, Button, Card, Dialog, DialogActions, DialogContent, DialogTitle, FormControlLabel, MenuItem, Radio, RadioGroup, Stack, TextField, ToggleButton, ToggleButtonGroup, Typography } from '@mui/material';
import { alpha } from '@mui/material/styles';
import { useSearchParams } from 'react-router-dom';
import VehicleTerminal from './VehicleTerminal';
import { PageHeader } from '../components/common';
import { agencyName, importerName, usePort, useStoredState } from '../demo/PortStore';
import { usePortRules } from '../demo/portRules';
import { storageRules as SEED_RULES } from '../data/mock';
import { billableTonnes, formatDateTime, formatDuration, formatKg, tons } from '../demo/format';
import { ActionFoot, Bench, Confirmation, HoldRow, Plate, QueueList, ReasonField, SectionTitle, useKeyAction } from '../demo/ui';

const NO_MAP = {};

// Storage rules (Administration > Storage rules) are pairs of goods categories that must not share a place. Posting
// checks the active ones against what the chosen place already holds (M-05, M-12; M2 B18). Demo contents.
const PLACE_HOLDS = { 'Shed 7': ['Rubber'], 'Shed 12': ['Textile'], 'Shed 31': ['Chemical'], 'Open yard B': ['Stone'] };
const ruleCategoryOf = (line) => {
  if (line.category === 'perishable' || /lentil|rice|onion|food|fruit|apple|fish/i.test(line.goods)) return 'Food';
  if (line.category === 'chemicals' || /chemical|dye|acid/i.test(line.goods)) return 'Chemical';
  if (/yarn|fabric|cotton|textile|fibre/i.test(line.goods)) return 'Textile';
  if (/stone|boulder/i.test(line.goods)) return 'Stone';
  return null;
};
import { useT, tr } from '../i18n/LanguageContext';

// M-05: route each line, check free space, propose a shed; the holding area is only for trucks with nowhere to go.

const ROUTE = { perishable: 'Transshipment', heavy: 'Open yard B', chemicals: 'Shed 31', general: 'Shed 12' };

// Space needed, with the unit written in full (product owner, 2026-12-03).

function useFreeSpace() {
  const p = usePort();
  return p.port.sheds.map((s) => {
    const pending = p.state.visits.filter((v) => v.posting?.shed === s.id && v.posting.accepted !== false && !v.receipt?.locked).reduce((sum, v) => sum + billableTonnes(v.weigh?.kg ?? 0), 0);
    return { ...s, freeT: Math.max(0, s.capacityT - s.usedT - pending) };
  });
}

// Per-line places (product owner, 2026-12-01): a truck's lines can go to one place or each to its own place (fabric
// in one shed, cast iron in a yard). Each line starts on the place suggested for its category; the officer can change
// it. The checks that used to sit in a third column (route, free space, drop points) now show where they matter: under
// a line, on the space bars and on the unloading stops. Propose posting sits at the foot of the record.
const lineTonnes = (l) => Math.round(l.declaredKg / 100) / 10;
const fmtT = (t) => tons(Number.isInteger(t) ? t : Number(t.toFixed(1)));

// Space bar under a line's place (product owner, 2026-12-01): this line's share in full colour, other lines of the same
// truck going to the same place in a lighter tint, against that place's free space.
function SpaceBar({ place, mineT, totalT, freeT, with: others }) {
  const over = totalT > freeT;
  const pct = (t) => (freeT ? Math.min(100, (t / freeT) * 100) : 100);
  const fill = over ? 'error.main' : 'primary.main';
  return (
    <Box sx={{ mt: 1.25 }}>
      <Stack direction="row" justifyContent="space-between" spacing={2}>
        <Typography variant="caption" color="text.secondary">{others.length ? `${tr('With')} ${others.join(', ')} ${tr('in the same place')}` : `${tr('Space in')} ${place}`}</Typography>
        <Typography variant="caption" color={over ? 'error.text' : 'text.secondary'} sx={{ whiteSpace: 'nowrap' }}>{fmtT(totalT)} {tr('of')} {fmtT(freeT)} {tr('free')}</Typography>
      </Stack>
      <Box sx={{ mt: 0.5, height: 6, borderRadius: 3, bgcolor: 'action.selected', overflow: 'hidden', display: 'flex' }}>
        <Box sx={{ height: '100%', width: `${pct(mineT)}%`, bgcolor: fill }} />
        <Box sx={{ height: '100%', width: `${Math.max(0, pct(totalT) - pct(mineT))}%`, bgcolor: fill, opacity: 0.45 }} />
      </Box>
    </Box>
  );
}

const HOLD_REASONS = ['No free space in the chosen shed', 'Goods to be inspected (Customs or another body)', 'Waiting for receiving trucks (transshipment)', 'Other'];
const MANIFEST_WAIT = 'Manifest not yet available';

// Pop-up asking why a truck goes to the holding area (product owner, 2026-12-01). The reason is required; the note is
// optional. Both are kept with the truck and shown on the Holding area tab.
function HoldDialog({ plate, open, preselect, onClose, onPlace }) {
  const [reason, setReason] = useState(null);
  const [note, setNote] = useState('');
  const [tried, setTried] = useState(false);
  const close = () => { setReason(null); setNote(''); setTried(false); onClose(); };
  const chosen = reason ?? preselect;
  return (
    <Dialog open={open} onClose={close} fullWidth maxWidth="xs" TransitionProps={{ onEnter: () => { setReason(null); setNote(''); setTried(false); } }}>
      <DialogTitle>{tr('Place')} {plate} {tr('in the holding area')}</DialogTitle>
      <DialogContent>
        <Typography variant="body2" color={tried && !chosen ? 'error.text' : 'text.secondary'} sx={{ mb: 0.5 }}>{tr('Why is this truck going to the holding area?')} *</Typography>
        <RadioGroup value={chosen ?? ''} onChange={(e) => setReason(e.target.value)}>
          {HOLD_REASONS.map((r) => <FormControlLabel key={r} value={r} control={<Radio size="small" sx={{ p: '5px' }} />} label={<Typography variant="body2">{tr(r)}</Typography>} />)}
        </RadioGroup>
        {tried && !chosen && <Typography variant="caption" color="error.text">{tr('Pick a reason.')}</Typography>}
        <TextField
          fullWidth
          size="small"
          placeholder={tr('Note (optional)')}
          inputProps={{ 'aria-label': tr('Note (optional)') }}
          value={note}
          onChange={(e) => setNote(e.target.value)}
          multiline
          minRows={2}
          sx={{
            mt: 1.5,
            '& .MuiOutlinedInput-root': {
              bgcolor: (th) => alpha(th.palette.grey[500], 0.08),
              '& fieldset': { borderColor: 'transparent' },
              '&:hover': { bgcolor: (th) => alpha(th.palette.grey[500], 0.16) },
              '&:hover fieldset': { borderColor: 'transparent' },
              '&.Mui-focused': { bgcolor: 'background.paper' },
              '&.Mui-focused fieldset': { borderColor: 'primary.main', borderWidth: 2 },
            },
          }}
        />
        <Typography variant="caption" color="text.secondary" component="div" sx={{ mt: 0.75 }}>{tr('The reason, the note, your name and the time are saved with the truck.')}</Typography>
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2.5 }}>
        <Button variant="outlined" color="inherit" onClick={close}>{tr('Cancel')}</Button>
        <Button variant="contained" onClick={() => { setTried(true); if (!chosen) return; onPlace(chosen, note.trim()); close(); }}>{tr('Place in holding area')}</Button>
      </DialogActions>
    </Dialog>
  );
}

function Tile({ label, value }) {
  return (
    <Box sx={{ px: 1.5, py: 1.25, border: 1, borderColor: 'divider', borderRadius: 1.5 }}>
      <Typography variant="caption" color="text.secondary" component="div">{tr(label)}</Typography>
      <Typography variant="subtitle1">{value}</Typography>
    </Box>
  );
}
const TILE_GRID = { display: 'grid', gap: 1.5, gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', '@container (max-width: 420px)': { gridTemplateColumns: 'minmax(0, 1fr)' } };

// One bench for both tabs (product owner, 2026-12-01). Assign posting: trucks waiting for a place; Place in holding area
// asks why. Holding area: trucks in holding, why each is held, and a posting proposed straight from there.
function PostingBench({ tab, onDone }) {
  const p = usePort();
  const space = useFreeSpace();
  const holdingTab = tab === 'holding';
  // A truck sent back down the queue goes behind the others until it is called again (M2 B4).
  const [sentBack] = useStoredState('postingSentBack', NO_MAP);
  const [overrides] = useStoredState('postingOverrides', NO_MAP);
  const [rules] = usePortRules();
  const waiting = p.state.visits.filter((v) => v.stage === 'Weighed' && !v.posting && !v.holding)
    .sort((a, b) => (sentBack[a.id] ?? '').localeCompare(sentBack[b.id] ?? ''));
  const holding = p.state.visits.filter((v) => (v.holding || v.stage === MANIFEST_WAIT) && !v.posting && v.stage !== 'Exited');
  const queue = holdingTab ? holding : waiting;
  const [selBy, setSelBy] = useState({});
  const sel = selBy[tab];
  const v = queue.find((x) => x.id === sel) ?? queue[0];
  const manifestWait = Boolean(v && v.stage === MANIFEST_WAIT);
  // Lines already moved truck to truck are no longer aboard (TS-4).
  const lines = v ? p.linesOfVisit(v).filter((l) => !(v.transferredLines ?? []).includes(l.id)) : [];
  const shedLines = lines.filter((l) => l.category !== 'perishable');
  const [mode, setMode] = useState('per');
  const [picks, setPicks] = useState({});
  const [one, setOne] = useState('');
  const [holdOpen, setHoldOpen] = useState(false);
  const suggestedOf = (l) => ROUTE[l.category] ?? 'Shed 12';
  const oneDefault = suggestedOf(shedLines[0] ?? { category: 'general' });
  const placeOf = (l) => (l.category === 'perishable' ? 'Transshipment' : mode === 'one' ? (one || oneDefault) : (picks[l.id] || suggestedOf(l)));
  const reset = () => { setPicks({}); setOne(''); setMode('per'); };

  // Space each chosen place must give this truck, line weights added together.
  const needBy = {};
  for (const l of shedLines) needBy[placeOf(l)] = (needBy[placeOf(l)] ?? 0) + lineTonnes(l);
  // Shed rules: what a place takes, and storage rules against what it already holds.
  const [storageRules] = useStoredState('storageRules', SEED_RULES);
  const active = storageRules.filter((r) => r.state === 'Active');
  const lineProblem = (l) => {
    if (l.category === 'perishable') return null;
    const place = placeOf(l);
    const s = space.find((x) => x.id === place);
    if (!s) return 'Choose a shed or yard.';
    if (s.takes !== l.category && !overrides[`${v.id}:${place}`]) return `${place} only takes ${s.takes} goods.`;
    const c = ruleCategoryOf(l); const held = PLACE_HOLDS[place] ?? [];
    const clash = c && active.find((r) => (r.a === c && held.includes(r.b)) || (r.b === c && held.includes(r.a)));
    if (clash && !overrides[`${v.id}:${place}`]) return `Storage rule: ${clash.a} not with ${clash.b} (${clash.reason}); ${place} holds ${held.join(', ')}.`;
    return null;
  };
  const spaceProblem = (l) => { if (l.category === 'perishable') return null; const place = placeOf(l); const s2 = space.find((x) => x.id === place); return s2 && (needBy[place] ?? 0) > s2.freeT ? `${place} has ${fmtT(s2.freeT)} free; these lines need ${fmtT(needBy[place])}.` : null; };
  const problems = [
    ...(manifestWait ? ['Waits until the manifest is matched from BNSW.'] : []),
    ...(!p.port.modules.warehousing && shedLines.length ? ['Warehousing is switched off at this port (Port setup, step 2), so non-perishable cargo has no shed to go to.'] : []),
    ...shedLines.map((l) => lineProblem(l) && `${l.goods.split(',')[0]}: ${lineProblem(l)}`).filter(Boolean),
    ...Object.entries(needBy).map(([place, t]) => { const s = space.find((x) => x.id === place); return s && t > s.freeT ? `${place} has ${fmtT(s.freeT)} free; these lines need ${fmtT(t)}.` : null; }).filter(Boolean),
  ];
  // Unloading stops: warehouse places first, in line order; the transshipment bay last so it does not block a shed.
  const stops = [...new Set(lines.map(placeOf))].sort((a, b) => (a === 'Transshipment') - (b === 'Transshipment'));

  const propose = useCallback(() => {
    if (!v || problems.length) return;
    const lineSheds = Object.fromEntries(lines.map((l) => [l.id, placeOf(l)]));
    p.proposePosting(v.id, stops[0], { lineSheds, stops });
    onDone(`Posting proposed for ${v.plate}: ${stops.join(' → ')}`);
    reset();
  }, [v, problems, lines, stops, p]);
  useKeyAction('p', propose, Boolean(v) && !problems.length);
  // The place the officer was trying when sending the truck to holding: the first one without room, else the first.
  const fullPlace = Object.keys(needBy).find((place) => (space.find((x) => x.id === place)?.freeT ?? 0) < needBy[place]);
  const triedPlace = fullPlace ?? Object.keys(needBy)[0];
  const placeInHolding = (reason, note) => {
    const s = space.find((x) => x.id === triedPlace);
    const text = reason === HOLD_REASONS[0] && triedPlace ? `No free space in ${triedPlace}` : reason;
    const situation = s ? `${triedPlace} had ${fmtT(s.freeT)} free; this truck needs ${fmtT(needBy[triedPlace])}` : undefined;
    p.sendToHolding(v.id, text, { note, situation });
    onDone(`${v.plate} placed in the holding area`);
    reset();
  };
  // Trucks already posted to a place and not yet unloaded there: a queue at its door even when it has free space.
  const headingTo = (place) => p.state.visits.filter((x) => x.posting && x.posting.accepted !== false && !x.receipt?.locked && x.stage !== 'Exited'
    && (x.posting.lineSheds ? Object.values(x.posting.lineSheds).includes(place) : x.posting.shed === place)).length;
  const placeOptions = (l) => space.map((s) => (
    <MenuItem key={s.id} value={s.id}>
      {s.id} · {tons(s.freeT)} {tr('free')} · {tr('takes')} {s.takes}{headingTo(s.id) ? ` · ${headingTo(s.id)} ${tr(headingTo(s.id) === 1 ? 'truck already heading there' : 'trucks already heading there')}` : ''}{l && s.takes !== l.category ? ` · ${tr('not for')} ${l.category}` : ''}{l && suggestedOf(l) === s.id ? ` · ${tr('suggested')}` : ''}
    </MenuItem>
  ));
  const held = v?.holding;

  return (
    <>
      <Bench
        queue={
          <QueueList
            title={holdingTab ? 'Holding vehicles' : 'Waiting for posting'}
            pill
            items={queue}
            selected={v?.id}
            onSelect={(id) => { setSelBy((m) => ({ ...m, [tab]: id })); reset(); }}
            empty={holdingTab ? tr('The holding area is empty.') : tr('No weighed truck is waiting for a posting.')}
            render={(x) => (
              <>
                <Plate>{x.plate}</Plate>
                <Typography variant="caption" color="text.secondary" component="div">
                  {holdingTab
                    ? `${x.stage === MANIFEST_WAIT ? tr(MANIFEST_WAIT) : x.holding.reason} · ${formatDuration(x.holding?.since ?? x.weigh?.at ?? x.gateIn?.at)}`
                    : `Weighed ${formatDuration(x.weigh.at)} ago · ${p.linesOfVisit(x).length} ${p.linesOfVisit(x).length === 1 ? tr('line') : tr('lines')}`}
                </Typography>
              </>
            )}
          />
        }
        center={v ? (
          <Stack spacing={2.5}>
            <Box>
              <Plate size="hero">{v.plate}</Plate>
              <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>{v.vehicleClass} · {tr('manifest')} {v.manifests.join(', ') || v.carPassManifest} · {agencyName(v.enteredBy)}</Typography>
            </Box>
            {holdingTab ? (
              <>
                <Box sx={TILE_GRID}>
                  <Tile label="Holding place" value={`${holding.indexOf(v) + 1} ${tr('of')} ${rules.holdingPlaces}`} />
                  <Tile label="In holding for" value={formatDuration(held?.since ?? v.weigh?.at ?? v.gateIn?.at)} />
                  <Tile label="Space needed" value={v.weigh ? tons(billableTonnes(v.weigh.kg)) : '–'} />
                </Box>
                <Box sx={{ px: 2, py: 1.5, border: 1, borderColor: 'divider', borderRadius: 1.5 }}>
                  <Typography variant="subtitle2" sx={{ mb: 0.5 }}>{tr('Why it is held')}</Typography>
                  {[
                    ['Reason', manifestWait ? tr(MANIFEST_WAIT) : held?.reason],
                    ['Note', manifestWait ? tr('The manifest on the Car Pass has not reached IBMS from BNSW yet.') : held?.note],
                    ...(held?.situation ? [['At the time', held.situation]] : []),
                    ['Placed by', manifestWait ? tr('IBMS, automatically at the gate') : held?.by ? `${held.by}${held.byRole ? `, ${held.byRole.split(' (')[0].toLowerCase()}` : ''} · ${formatDateTime(held.since)}` : formatDateTime(held?.since)],
                  ].map(([k, val], i, arr) => (
                    <Stack key={k} direction="row" justifyContent="space-between" spacing={2} sx={{ py: 0.75, borderBottom: i < arr.length - 1 ? '1px dashed' : 0, borderColor: 'divider' }}>
                      <Typography variant="body2" color="text.secondary">{tr(k)}</Typography>
                      <Typography variant="body2" sx={{ textAlign: 'right', fontWeight: k === 'Reason' ? 600 : 400 }}>{val || '–'}</Typography>
                    </Stack>
                  ))}
                </Box>
              </>
            ) : (
              /* The three facts the place depends on, as tiles (product owner, 2026-12-01). */
              <Box sx={TILE_GRID}>
                <Tile label="Space needed" value={tons(billableTonnes(v.weigh.kg))} />
                <Tile label="Weighed" value={formatKg(v.weigh.kg)} />
                <Tile label="Packages" value={`${lines.reduce((n, l) => n + (l.packages ?? 0), 0).toLocaleString('en-US')} ${tr('packages')}`} />
              </Box>
            )}
            {v.weigh?.overTolerance && <Alert severity="warning">{tr("Weight over tolerance is flagged to the officials. If one places a hold, the truck waits in the holding area while the goods are inspected.")}</Alert>}
            {p.holdsOnVisit(v).map((h) => <HoldRow key={h.id} hold={h} />)}

            {lines.length > 0 && (
              <>
                <Stack direction="row" alignItems="center" justifyContent="space-between" flexWrap="wrap" gap={1.5}>
                  <Typography variant="subtitle1">{tr('Where each line is unloaded')}</Typography>
                  {shedLines.length > 1 && (
                    <ToggleButtonGroup exclusive size="small" value={mode} onChange={(_, m) => m && setMode(m)} aria-label={tr('Where each line is unloaded')}>
                      <ToggleButton value="one">{tr('One place for all')}</ToggleButton>
                      <ToggleButton value="per">{tr('A place per line')}</ToggleButton>
                    </ToggleButtonGroup>
                  )}
                </Stack>
                {mode === 'one' && shedLines.length > 1 && (
                  <TextField select size="small" label={tr('All lines go to')} value={one || oneDefault} onChange={(e) => setOne(e.target.value)}>{placeOptions(null)}</TextField>
                )}
                <Stack spacing={1.5}>
                  {lines.map((l) => {
                    const pr = lineProblem(l);
                    return (
                      <Box key={l.id} sx={{ p: 1.5, border: 1, borderColor: pr || spaceProblem(l) ? 'error.main' : 'divider', borderRadius: 1.5 }}>
                        <Stack direction="row" justifyContent="space-between" spacing={2}>
                          <Typography variant="body2" sx={{ fontWeight: 600 }}>{l.goods}</Typography>
                          <Typography variant="body2" sx={{ whiteSpace: 'nowrap' }}>{formatKg(l.declaredKg)}</Typography>
                        </Stack>
                        <Typography variant="caption" color="text.secondary">{importerName(l.importer)} · {l.category} · {(l.packages ?? 0).toLocaleString('en-US')} {tr('packages')}</Typography>
                        {l.category === 'perishable' ? (
                          <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>Transshipment ({tr('truck to truck; the tagged agency raises the transfer request')})</Typography>
                        ) : mode === 'per' || shedLines.length === 1 ? (
                          <TextField select fullWidth size="small" label={tr('Unload at')} value={placeOf(l)} onChange={(e) => setPicks((m) => ({ ...m, [l.id]: e.target.value }))} sx={{ mt: 1.5 }}>{placeOptions(l)}</TextField>
                        ) : (
                          <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>{placeOf(l)}</Typography>
                        )}
                        {l.category !== 'perishable' && (() => {
                          const place = placeOf(l);
                          const freeT = space.find((x) => x.id === place)?.freeT ?? 0;
                          return <SpaceBar place={place} mineT={lineTonnes(l)} totalT={needBy[place] ?? 0} freeT={freeT} with={shedLines.filter((o) => o.id !== l.id && placeOf(o) === place).map((o) => o.goods.split(',')[0])} />;
                        })()}
                        {(pr || spaceProblem(l)) && <Typography variant="body2" color="error.text" sx={{ mt: 0.75 }}>{pr || spaceProblem(l)}</Typography>}
                      </Box>
                    );
                  })}
                </Stack>
              </>
            )}

            <ActionFoot
              label={tr("Propose posting")}
              onClick={propose}
              disabled={problems.length > 0}
              extraBlocker={problems.length ? { label: tr('Not yet'), text: problems[0] } : undefined}
              secondary={holdingTab ? undefined : { label: tr('Place in holding area'), onClick: () => setHoldOpen(true) }}
            />
          </Stack>
        ) : <Typography variant="body2" color="text.secondary">{holdingTab ? tr('The holding area is empty.') : tr('Select a truck.')}</Typography>}
      />
      {v && <HoldDialog plate={v.plate} open={holdOpen} preselect={fullPlace ? HOLD_REASONS[0] : null} onClose={() => setHoldOpen(false)} onPlace={placeInHolding} />}
    </>
  );
}

// Trucks whose posting was accepted but not yet unloaded (PO-4, YD-2). The posting officer may move a posting before
// receipt starts (same space and rule checks; the new shed decides again, both stay on record). Yard staff correct a
// line's route with a reason, offered only the routes the port's modules allow; the original route stays visible.
const ROUTE_OPTIONS = [['Warehouse', 'warehousing'], ['Transshipment', null], ['Stone route', 'outsideYard']];
const routeOfLine = (l) => (l.category === 'perishable' ? 'Transshipment' : 'Warehouse');

function AcceptedPostings({ onDone }) {
  const p = usePort();
  const space = useFreeSpace();
  // Accepted postings, and moved ones waiting for the new shed to accept.
  const trucks = p.state.visits.filter((v) => (v.posting?.accepted || v.posting?.changedFrom) && !v.receipt?.locked && v.stage !== 'Exited');
  const [open, setOpen] = useState(null);
  const [shed, setShed] = useState('');
  const [lineId, setLineId] = useState('');
  const [route, setRoute] = useState('');
  const [reason, setReason] = useState('');
  const reset = () => { setOpen(null); setShed(''); setLineId(''); setRoute(''); setReason(''); };
  if (!trucks.length) return null;
  const routes = ROUTE_OPTIONS.filter(([, mod]) => !mod || p.port.modules[mod]).map(([r]) => r);
  return (
    <Card sx={{ p: 3, mt: 3 }}>
      <SectionTitle>{tr('Accepted, not yet unloaded')}</SectionTitle>
      <Stack spacing={2}>
        {trucks.map((v) => {
          const lines = p.linesOfVisit(v);
          const started = Boolean(v.receipt?.association || v.receipt?.times);
          const needT = billableTonnes(v.weigh?.kg ?? 0);
          const target = space.find((x) => x.id === shed);
          const category = lines[0]?.category ?? 'general';
          const why = open?.kind === 'move'
            ? (started ? 'Receipt has started at the shed: the shed must shift it.' : !target ? 'Choose the new place.' : shed === v.posting.shed ? 'Choose a different place.' : target.freeT < needT ? `${shed} has ${tons(target.freeT)} free; this truck needs ${tons(needT)}.` : target.takes !== category && category !== 'perishable' ? `${shed} takes ${target.takes} goods, not ${category}.` : !reason.trim() ? 'Give the reason.' : '')
            : (!lineId ? 'Choose the line.' : !route ? 'Choose the new route.' : !reason.trim() ? 'Give the reason.' : '');
          return (
            <Box key={v.id} sx={{ pb: 2, borderBottom: 1, borderColor: 'divider' }}>
              <Stack direction="row" spacing={1.5} alignItems="center" flexWrap="wrap" useFlexGap>
                <Plate>{v.plate}</Plate>
                <Typography variant="body2" sx={{ flex: 1 }}>{v.posting.shed}{v.posting.changedFrom ? ` (moved from ${v.posting.changedFrom})` : ''} · {v.posting.accepted === null ? tr('waiting for the shed to accept') : tr('accepted')}</Typography>
                {open?.id !== v.id && (
                  <>
                    <Button size="small" variant="outlined" color="inherit" onClick={() => { reset(); setOpen({ id: v.id, kind: 'move' }); }}>{tr('Change place')}</Button>
                    <Button size="small" variant="outlined" color="inherit" onClick={() => { reset(); setOpen({ id: v.id, kind: 'route' }); }}>{tr("Correct a line's route")}</Button>
                  </>
                )}
              </Stack>
              {(v.postingHistory ?? []).map((h, i) => <Typography key={i} variant="caption" color="text.secondary" component="div">{tr('Earlier place')}: {h.shed}, {h.accepted ? 'accepted' : 'proposed'} · {tr('changed by')} {h.replacedBy}: {h.reason}</Typography>)}
              {(v.routeCorrections ?? []).map((c, i) => <Typography key={i} variant="caption" color="text.secondary" component="div">{tr('Route corrected')}: {c.line} {c.from} → {c.to} · {c.by}, {formatDuration(c.at)} ago: {c.reason}</Typography>)}
              {open?.id === v.id && (
                <Stack spacing={1.5} sx={{ mt: 1.5, p: 2, border: 1, borderColor: 'divider', borderRadius: 1 }}>
                  {open.kind === 'move' ? (
                    <TextField select size="small" label={tr('New place')} value={shed} onChange={(e) => setShed(e.target.value)} disabled={started} sx={{ maxWidth: 360 }}>
                      {space.map((x) => <MenuItem key={x.id} value={x.id}>{x.id} · {tons(x.freeT)} {tr('free')} · {tr('takes')} {x.takes}</MenuItem>)}
                    </TextField>
                  ) : (
                    <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5}>
                      <TextField select size="small" label={tr('Line')} value={lineId} onChange={(e) => setLineId(e.target.value)} sx={{ minWidth: 240 }}>
                        {lines.map((l) => <MenuItem key={l.id} value={l.id}>Line {l.no}: {l.goods} · {routeOfLine(l)}</MenuItem>)}
                      </TextField>
                      <TextField select size="small" label={tr('New route')} value={route} onChange={(e) => setRoute(e.target.value)} sx={{ minWidth: 200 }} helperText={tr('Only routes this port has switched on')}>
                        {routes.map((r) => <MenuItem key={r} value={r}>{r}</MenuItem>)}
                      </TextField>
                    </Stack>
                  )}
                  <ReasonField value={reason} onChange={setReason} />
                  <Stack direction="row" spacing={1.5} justifyContent="flex-end" alignItems="center">
                    {why && <Typography variant="caption" color={started && open.kind === 'move' ? 'error.text' : 'text.secondary'} role="status" sx={{ flex: 1 }}>{tr(why)}</Typography>}
                    <Button variant="outlined" color="inherit" onClick={reset}>{tr('Cancel')}</Button>
                    <Button variant="contained" disabled={Boolean(why)} onClick={() => {
                      if (open.kind === 'move') { p.changePosting(v.id, shed, reason.trim()); onDone(`Posting moved to ${shed}; the shed and the agency are told`); }
                      else { const l = lines.find((x) => x.id === lineId); p.correctRoute(v.id, lineId, routeOfLine(l), route, reason.trim()); onDone('Route corrected'); }
                      reset();
                    }}>{open.kind === 'move' ? tr('Move the posting') : tr('Correct the route')}</Button>
                  </Stack>
                </Stack>
              )}
            </Box>
          );
        })}
      </Stack>
    </Card>
  );
}

// Posting and holding area (product owner, 2026-12-01): two views switched by a toggle under the title. The cargo
// vehicle terminal stays a view of Posting (M2 Annex 24.12), reached at ?view=terminal; its switch was removed.
export default function Posting() {
  const t = useT();
  const [params, setParams] = useSearchParams();
  const [msg, setMsg] = useState('');
  if (params.get('view') === 'terminal') return <><PageHeader title={t('Posting and holding area')} /><VehicleTerminal /></>;
  const tab = params.get('tab') === 'holding' ? 'holding' : 'assign';
  return (
    <>
      <PageHeader title={t('Posting and holding area')} />
      <ToggleButtonGroup exclusive size="small" value={tab} onChange={(_, v) => v && setParams(v === 'assign' ? {} : { tab: v })} aria-label={t('Posting and holding area')} sx={{ mt: -2, mb: 3 }}>
        <ToggleButton value="assign">{t('Assign posting')}</ToggleButton>
        <ToggleButton value="holding">{t('Holding area')}</ToggleButton>
      </ToggleButtonGroup>
      <PostingBench key={tab} tab={tab} onDone={setMsg} />
      {tab === 'assign' && <AcceptedPostings onDone={setMsg} />}
      <Confirmation text={msg} onClose={() => setMsg('')} />
    </>
  );
}
