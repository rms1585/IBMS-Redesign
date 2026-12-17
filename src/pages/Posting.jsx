import { useCallback, useState } from 'react';
import { Alert, Box, Button, Dialog, IconButton, ListItemIcon, ListSubheader, Menu, DialogActions, DialogContent, DialogTitle, FormControlLabel, MenuItem, Radio, RadioGroup, Stack, Tab, Tabs, TextField, ToggleButton, ToggleButtonGroup, Tooltip, Typography } from '@mui/material';
import { alpha } from '@mui/material/styles';
import { useSearchParams } from 'react-router-dom';
import { AccessTimeRoundedIcon, AssignPostingIcon, CheckCircleRoundedIcon, CheckRoundedIcon, FilterListRoundedIcon, HoldingAreaIcon, ProposedIcon, WarningAmberRoundedIcon } from '../components/icons';
import Label from '../components/Label';
import VehicleTerminal from './VehicleTerminal';
import { PageHeader, SearchField } from '../components/common';
import { agencyName, importerName, usePort, useStoredState } from '../demo/PortStore';
import { usePortRules } from '../demo/portRules';
import { storageRules as SEED_RULES } from '../data/mock';
import { billableTonnes, dayKey, formatDate, formatDateTime, formatDuration, formatKg, searchKey } from '../demo/format';
import { ActionFoot, Bench, ChoiceBlocks, Confirmation, DecisionSection, infoSurface, StickyQueueHead, HoldRow, Plate, QueueList, useKeyAction } from '../demo/ui';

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
import { fill } from './operations/journeys';

// M-05: route each line, check free space, propose a shed; the holding area is only for trucks with nowhere to go.

const ROUTE = { perishable: 'Transshipment', heavy: 'Open yard B', chemicals: 'Shed 31', general: 'Shed 12' };

function useFreeSpace() {
  const p = usePort();
  return p.port.sheds.map((s) => {
    const pending = p.state.visits.filter((v) => v.posting?.shed === s.id && v.posting.accepted !== false && !v.receipt?.locked).reduce((sum, v) => sum + billableTonnes(v.weigh?.kg ?? 0), 0);
    const freeT = Math.max(0, s.capacityT - s.usedT - pending);
    // How full the place is before this truck: stored goods plus trucks already posted to it (product owner, 2026-12-17).
    return { ...s, freeT, fillPct: Math.round(((s.capacityT - freeT) / s.capacityT) * 100) };
  });
}

// The three queues of the page.
const isWaiting = (v) => v.stage === 'Weighed' && !v.posting && !v.holding;

// "Weighed today at 05:03", or "Weighed on 2026-12-02 at 14:05" for an earlier day (Bangladesh time).
function weighedWhen(iso) {
  const time = formatDateTime(iso).slice(-5);
  return formatDate(iso) === dayKey()
    ? fill(tr('Weighed today at {time}'), { time })
    : fill(tr('Weighed on {date} at {time}'), { date: formatDate(iso), time });
}

// A waiting truck's card: when it was weighed, then how long it has waited since, which is what decides who goes first.
function WaitingSince({ weighedAt, lines }) {
  return (
    <Typography variant="caption" color="text.secondary" component="div">
      <Box component="span" sx={{ display: 'block' }}>{weighedWhen(weighedAt)} · {lines} {lines === 1 ? tr('line') : tr('lines')}</Box>
      {' '}
      <Label color="warning" startIcon={<AccessTimeRoundedIcon sx={{ fontSize: 16 }} />} sx={{ mt: 0.75, height: 22, fontWeight: 400, bgcolor: (theme) => alpha(theme.palette.warning.main, 0.24) }}>
        {fill(tr('Waiting for {time}'), { time: formatDuration(weighedAt) })}
      </Label>
    </Typography>
  );
}
const isHeld = (v) => (v.holding || v.stage === MANIFEST_WAIT) && !v.posting && v.stage !== 'Exited';
// Proposed to the sheds: a place was at the approval limit and has not answered yet, or it denied the posting and the
// truck needs a new one. Postings to places under the limit are final and never show here (product owner, 2026-12-17).
const isProposed = (v) => v.posting && v.posting.accepted !== true && v.stage !== 'Exited';

// Search and Arrival above the cards (product owner, 2026-12-15), the same on every tab. Arrival is when the truck
// came into the port; First in keeps the queue's fair order, Last in shows the newest first.
const ARRIVALS = ['First in', 'Last in'];
const arrivedAt = (v) => v.gateIn?.at ?? v.weigh?.at ?? '';
function useArrange(p, { q, arrival }) {
  const k = searchKey(q);
  return (list) => list
    .filter((v) => !k || searchKey(`${v.plate} ${v.manifests.join(' ')} ${v.carPassManifest ?? ''} ${agencyName(v.enteredBy)} ${p.linesOfVisit(v).map((l) => l.goods).join(' ')}`).includes(k))
    .sort((a, b) => (arrival === 'Last in' ? arrivedAt(b).localeCompare(arrivedAt(a)) : arrivedAt(a).localeCompare(arrivedAt(b))));
}

// Search and the Arrival filter, side by side at the top of the queue card (product owner, 2026-12-15). The filter is
// an icon; it opens a menu with the two orders. The icon turns green while Last in is chosen, so a changed order shows.
function QueueTools({ view }) {
  const [anchor, setAnchor] = useState(null);
  const label = `${tr('Arrival')}: ${tr(view.arrival)}`;
  return (
    <StickyQueueHead>
      <Stack direction="row" spacing={1} alignItems="center">
        <SearchField value={view.q} onChange={view.setQ} placeholder="Search trucks" sx={{ minWidth: 0, flex: 1 }} />
        <Tooltip title={label}>
          <IconButton
            aria-label={label}
            aria-haspopup="menu"
            aria-expanded={Boolean(anchor)}
            onClick={(e) => setAnchor(e.currentTarget)}
            sx={{ border: 1, borderColor: 'divider', borderRadius: 1, width: 40, height: 40, color: view.arrival === ARRIVALS[0] ? 'text.secondary' : 'primary.main' }}
          >
            <FilterListRoundedIcon fontSize="small" />
          </IconButton>
        </Tooltip>
      </Stack>
      <Menu anchorEl={anchor} open={Boolean(anchor)} onClose={() => setAnchor(null)} anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }} transformOrigin={{ vertical: 'top', horizontal: 'right' }}>
        <ListSubheader sx={{ lineHeight: '32px' }}>{tr('Arrival')}</ListSubheader>
        {ARRIVALS.map((a) => (
          <MenuItem key={a} selected={a === view.arrival} onClick={() => { view.setArrival(a); setAnchor(null); }} sx={{ minWidth: 160 }}>
            <ListItemIcon>{a === view.arrival && <CheckRoundedIcon fontSize="small" />}</ListItemIcon>
            {tr(a)}
          </MenuItem>
        ))}
      </Menu>
    </StickyQueueHead>
  );
}

// Per-line places (product owner, 2026-12-01): a truck's lines can go to one place or each to its own place (fabric
// in one shed, cast iron in a yard). Each line starts on the place suggested for its category; the officer can change
// it. The checks that used to sit in a third column (route, free space, drop points) now show where they matter: under
// a line, on the space bars and on the unloading stops. Propose posting sits at the foot of the record.
const lineTonnes = (l) => Math.round(l.declaredKg / 100) / 10;
const fmtT = (t) => `${Number.isInteger(t) ? t : t.toFixed(1)} t`;

// Does it fit? (product owner, 2026-12-15, replaces the space bar): one plain sentence under the place, in green when
// the place has room for every line of this truck going there, in red when it does not.
function FitNote({ place, needT, freeT, with: others, fillPct, limitPct }) {
  const fits = needT <= freeT;
  const needsApproval = fits && fillPct >= limitPct;
  const withText = others.length ? ` ${tr('with')} ${others.join(', ')}` : '';
  return (
    <Stack direction="row" spacing={0.75} alignItems="flex-start" sx={{ mt: 1, color: fits ? 'success.text' : 'error.text' }}>
      {fits ? <CheckCircleRoundedIcon sx={{ fontSize: 16, mt: '2px' }} /> : <WarningAmberRoundedIcon sx={{ fontSize: 16, mt: '2px' }} />}
      <Typography variant="body2" sx={{ color: 'inherit' }}>
        {fits
          ? `${tr('Fits')}${withText}. ${place} ${tr('will have')} ${fmtT(Math.round((freeT - needT) * 10) / 10)} ${tr('free after this truck.')}`
          : `${tr('Too big')}${withText}. ${place} ${tr('has only')} ${fmtT(freeT)} ${tr('free; this truck needs')} ${fmtT(needT)}.`}
        {needsApproval && (
          <Box component="span" sx={{ display: 'block', color: 'warning.text' }}>
            {fill(tr('{place} is {fill}% full, at or over the {limit}% limit, so {place} may deny this posting.'), { place, fill: fillPct, limit: limitPct })}
          </Box>
        )}
      </Typography>
    </Stack>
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
    <Box sx={{ ...infoSurface, px: 1.5, py: 1.25 }}>
      <Typography variant="caption" color="text.secondary" component="div">{tr(label)}</Typography>
      <Typography variant="subtitle1">{value}</Typography>
    </Box>
  );
}
const TILE_GRID = { display: 'grid', gap: 1.5, gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', '@container (max-width: 420px)': { gridTemplateColumns: 'minmax(0, 1fr)' } };

// One bench for both tabs (product owner, 2026-12-01). Assign posting: trucks waiting for a place; Place in holding area
// asks why. Holding area: trucks in holding, why each is held, and a posting proposed straight from there.
function PostingBench({ tab, view, onDone }) {
  const p = usePort();
  const arrange = useArrange(p, view);
  const space = useFreeSpace();
  const holdingTab = tab === 'holding';
  // A truck sent back down the queue goes behind the others until it is called again (M2 B4).
  const [sentBack] = useStoredState('postingSentBack', NO_MAP);
  const [overrides] = useStoredState('postingOverrides', NO_MAP);
  const [rules] = usePortRules();
  // A truck sent back goes behind the others whichever arrival order is chosen.
  const waiting = arrange(p.state.visits.filter(isWaiting))
    .sort((a, b) => (sentBack[a.id] ?? '').localeCompare(sentBack[b.id] ?? ''));
  const holding = arrange(p.state.visits.filter(isHeld));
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
  // Places already at the port's approval limit (product owner, 2026-12-17): only they may deny the posting.
  const limitPct = Number(rules.shedApprovalPct) || 60;
  const fillOf = (place) => space.find((x) => x.id === place)?.fillPct;
  const approvalFor = stops.filter((place) => (fillOf(place) ?? 0) >= limitPct);

  const propose = useCallback(() => {
    if (!v || problems.length) return;
    const lineSheds = Object.fromEntries(lines.map((l) => [l.id, placeOf(l)]));
    const fillAt = Object.fromEntries(stops.filter((place) => fillOf(place) != null).map((place) => [place, fillOf(place)]));
    p.proposePosting(v.id, stops[0], { lineSheds, stops, approvalFor, fillAt, limitPct });
    onDone(approvalFor.length
      ? `Posting proposed for ${v.plate}: ${stops.join(' → ')}. ${approvalFor.join(' and ')} may deny it`
      : `${v.plate} posted to ${stops.join(' → ')}. The drop point went to the C&F agency`);
    reset();
  }, [v, problems, lines, stops, approvalFor, p]);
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
  // Places as radio blocks (product owner, 2026-12-15, replaces the dropdown): every choice is visible and one tap
  // picks it. Every place is shown (product owner: nothing hidden): the suggested one first, then the places that take
  // the goods, then the rest. A place that does not take the goods says so in red but can still be picked,
  // since a shed rule can be overridden. Each block: name and Suggested tag, then free space and trucks on the way.
  const isSuggested = (l, id) => (l ? suggestedOf(l) === id : oneDefault === id);
  const placeChoices = (l, value, onPick) => {
    const takesIt = (x) => !l || x.takes === l.category;
    // Suggested first, then the other places that take the goods, then the rest; most free space first within each.
    const ordered = [...space].sort((a, b) => isSuggested(l, b.id) - isSuggested(l, a.id) || takesIt(b) - takesIt(a) || b.freeT - a.freeT);
    return (
      <ChoiceBlocks
        ariaLabel={l ? `${tr('Unload at')}: ${l.goods}` : tr('All lines go to')}
        value={value}
        onChange={onPick}
        sx={{ mt: 1.5 }}
        options={ordered.map((x) => {
          const n = headingTo(x.id);
          return {
            value: x.id,
            title: x.id,
            tag: isSuggested(l, x.id) ? <Label color="success" sx={{ height: 20 }}>{tr('Suggested')}</Label> : undefined,
            detail: `${x.fillPct}% ${tr('full')} · ${fmtT(x.freeT)} ${tr('free')}${l ? '' : ` · ${tr('takes')} ${x.takes}`}${n ? ` · ${n} ${tr(n === 1 ? 'truck on the way' : 'trucks on the way')}` : ''}`,
            warning: takesIt(x) ? undefined : `${tr('Takes')} ${x.takes} ${tr('only')}`,
          };
        })}
      />
    );
  };
  const fitFor = (place, l) => {
    const freeT = space.find((x) => x.id === place)?.freeT ?? 0;
    const others = l ? shedLines.filter((o) => o.id !== l.id && placeOf(o) === place).map((o) => o.goods.split(',')[0]) : [];
    return <FitNote place={place} needT={needBy[place] ?? 0} freeT={freeT} with={others} fillPct={fillOf(place) ?? 0} limitPct={limitPct} />;
  };
  const held = v?.holding;

  return (
    <>
      <Bench
        fill
        queue={(
          <Stack spacing={1.5} useFlexGap>
          <QueueTools view={view} />
          <QueueList
            title={holdingTab ? 'Holding vehicles' : 'Waiting for posting'}
            pill
            items={queue}
            selected={v?.id}
            onSelect={(id) => { setSelBy((m) => ({ ...m, [tab]: id })); reset(); }}
            empty={view.q ? tr('No truck matches the search.') : holdingTab ? tr('The holding area is empty.') : tr('No weighed truck is waiting for a posting.')}
            render={(x) => (
              <>
                <Plate>{x.plate}</Plate>
                {holdingTab ? (
                  <Typography variant="caption" color="text.secondary" component="div">
                    {`${x.stage === MANIFEST_WAIT ? tr(MANIFEST_WAIT) : x.holding.reason} · ${formatDuration(x.holding?.since ?? x.weigh?.at ?? x.gateIn?.at)}`}
                  </Typography>
                ) : (
                  <WaitingSince weighedAt={x.weigh.at} lines={p.linesOfVisit(x).length} />
                )}
              </>
            )}
          />
          </Stack>
        )}
        center={v ? (
          <Stack spacing={2.5}>
            <Box>
              <Plate size="hero">{v.plate}</Plate>
              <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>{v.vehicleClass} · {tr('manifest')} {v.manifests.join(', ') || v.carPassManifest} · {agencyName(v.enteredBy)}</Typography>
            </Box>
            {holdingTab ? (
              <>
                <Box sx={TILE_GRID}>
                  <Tile label="Holding place" value={`${p.state.visits.filter(isHeld).indexOf(v) + 1} ${tr('of')} ${rules.holdingPlaces}`} />
                  <Tile label="In holding for" value={formatDuration(held?.since ?? v.weigh?.at ?? v.gateIn?.at)} />
                  <Tile label="Space needed" value={v.weigh ? `${billableTonnes(v.weigh.kg)} t` : '–'} />
                </Box>
                <Box sx={{ ...infoSurface, px: 2, py: 1.5 }}>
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
                <Tile label="Space needed" value={`${billableTonnes(v.weigh.kg)} t`} />
                <Tile label="Weighed" value={formatKg(v.weigh.kg)} />
                <Tile label="Packages" value={`${lines.reduce((n, l) => n + (l.packages ?? 0), 0).toLocaleString('en-US')} ${tr('packages')}`} />
              </Box>
            )}
            {v.weigh?.overTolerance && <Alert severity="warning">{tr("Weight over tolerance is flagged to the officials. If one places a hold, the truck waits in the holding area while the goods are inspected.")}</Alert>}
            {p.holdsOnVisit(v).map((h) => <HoldRow key={h.id} hold={h} />)}

            {lines.length > 0 && (
              <DecisionSection>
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
                  <Box>
                    <Typography variant="body2" color="text.secondary">{tr('All lines go to')}</Typography>
                    {placeChoices(null, one || oneDefault, setOne)}
                    {fitFor(one || oneDefault, null)}
                  </Box>
                )}
                {/* Lines sit straight in the decision section (no card each), split by a dashed rule; a line with a
                    problem gets a red outline. The places are the only boxes here, so they read as the choices. */}
                <Stack divider={<Box sx={{ borderTop: '1px dashed', borderColor: 'divider' }} />}>
                  {lines.map((l) => {
                    const pr = lineProblem(l);
                    return (
                      <Box key={l.id} sx={{ p: 1.5, mx: -1.5, border: 1, borderColor: pr || spaceProblem(l) ? 'error.main' : 'transparent', borderRadius: 1.5 }}>
                        <Stack direction="row" spacing={2} alignItems="flex-start">
                          <Box sx={{ flex: 1, minWidth: 0 }}>
                            <Typography variant="body2" sx={{ fontWeight: 600 }}>{l.goods}</Typography>
                            <Typography variant="caption" color="text.secondary" component="div">{formatKg(l.declaredKg)} · {(l.packages ?? 0).toLocaleString('en-US')} {tr('packages')} · {l.category} · {importerName(l.importer)}</Typography>
                          </Box>
                          {(l.category === 'perishable' || (mode === 'one' && shedLines.length > 1)) && (
                            <Typography variant="body2" sx={{ fontWeight: 600, flexShrink: 0 }}>→ {placeOf(l)}</Typography>
                          )}
                        </Stack>
                        {l.category !== 'perishable' && (mode === 'per' || shedLines.length === 1) && placeChoices(l, placeOf(l), (id) => setPicks((m) => ({ ...m, [l.id]: id })))}
                        {l.category === 'perishable' && <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>{tr('Truck to truck; the tagged agency raises the transfer request.')}</Typography>}
                        {l.category !== 'perishable' && (mode === 'per' || shedLines.length === 1) && fitFor(placeOf(l), l)}
                        {pr && <Typography variant="body2" color="error.text" sx={{ mt: 0.75 }}>{pr}</Typography>}
                      </Box>
                    );
                  })}
                </Stack>
              </DecisionSection>
            )}

            {/* Same button, same place: it says Assign when the posting is final and Propose when a shed may deny it. */}
            <ActionFoot
              label={tr(approvalFor.length ? 'Propose posting' : 'Assign posting')}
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

// Proposed to the sheds (product owner, 2026-12-15; 2026-12-17): postings to a place that was at the approval limit,
// waiting for its answer, and any it denied. A denied truck goes back to Assign posting with "Post again".
function ProposedBench({ view, onDone }) {
  const p = usePort();
  const proposed = useArrange(p, view)(p.state.visits.filter(isProposed));
  const [sel, setSel] = useState(null);
  const v = proposed.find((x) => x.id === sel) ?? proposed[0];
  const rejected = v?.posting.accepted === false;
  // Places that may deny; an older record without the list waits on every stop.
  const deciders = v ? (v.posting.approvalFor ?? v.posting.stops ?? [v.posting.shed]) : [];
  const lines = v ? p.linesOfVisit(v).filter((l) => !(v.transferredLines ?? []).includes(l.id)) : [];
  const placeOf = (l) => v.posting.lineSheds?.[l.id] ?? (l.category === 'perishable' ? 'Transshipment' : v.posting.shed);
  const stops = v ? (v.posting.stops ?? [v.posting.shed]) : [];
  const postAgain = () => {
    p.postAgain(v.id);
    onDone(`${v.plate} is back in Assign posting`);
  };
  return (
    <Bench
      fill
      queue={(
        <Stack spacing={1.5} useFlexGap>
        <QueueTools view={view} />
        <QueueList
          title="Proposed to the sheds"
          pill
          items={proposed}
          selected={v?.id}
          onSelect={setSel}
          empty={view.q ? tr('No truck matches the search.') : tr('No posting is waiting for a shed.')}
          render={(x) => (
            <>
              <Plate>{x.plate}</Plate>
              <Typography variant="caption" color={x.posting.accepted === false ? 'error.text' : 'text.secondary'} component="div">
                {x.posting.accepted === false
                  ? `${tr('Denied by')} ${x.posting.shed}`
                  : `${(x.posting.stops ?? [x.posting.shed]).join(' → ')} · ${tr('proposed')} ${formatDuration(x.posting.at)} ${tr('ago')}`}
              </Typography>
            </>
          )}
        />
        </Stack>
      )}
      center={v ? (
        <Stack spacing={2.5}>
          <Box>
            <Plate size="hero">{v.plate}</Plate>
            <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>{v.vehicleClass} · {tr('manifest')} {v.manifests.join(', ') || v.carPassManifest} · {agencyName(v.enteredBy)}</Typography>
          </Box>
          <Box sx={TILE_GRID}>
            <Tile label="Proposed to" value={stops.join(' → ')} />
            <Tile label={rejected ? 'Denied' : 'Waiting for'} value={rejected ? (v.posting.by ?? v.posting.shed) : formatDuration(v.posting.at)} />
            <Tile label="Space needed" value={v.weigh ? `${billableTonnes(v.weigh.kg)} t` : '–'} />
          </Box>
          {rejected
            ? <Alert severity="error">{v.posting.shed} {tr('denied the posting')}{v.posting.reason ? `: ${v.posting.reason.replace(/\.?$/, '.')}` : '.'} {tr('Post the truck again to choose another place.')}</Alert>
            : (
              <Alert severity="info">
                {deciders.map((place) => (v.posting.fillAt?.[place] != null ? `${place} ${tr('was')} ${v.posting.fillAt[place]}% ${tr('full')}` : place)).join(tr(' and '))}
                {v.posting.limitPct ? `, ${fill(tr('at or over the {limit}% limit'), { limit: v.posting.limitPct })}` : ''}
                {'. '}{tr('The shed approves or denies it. Once approved, the drop point goes to the C&F agency and the truck moves on to unloading.')}
              </Alert>
            )}
          <Box sx={{ ...infoSurface, px: 2, py: 1.5 }}>
            <Typography variant="subtitle2" sx={{ mb: 0.5 }}>{tr('Where each line is unloaded')}</Typography>
            {lines.map((l, i) => (
              <Stack key={l.id} direction="row" justifyContent="space-between" spacing={2} sx={{ py: 0.75, borderBottom: i < lines.length - 1 ? '1px dashed' : 0, borderColor: 'divider' }}>
                <Box sx={{ minWidth: 0 }}>
                  <Typography variant="body2" sx={{ fontWeight: 600 }}>{l.goods}</Typography>
                  <Typography variant="caption" color="text.secondary">{importerName(l.importer)} · {formatKg(l.declaredKg)}</Typography>
                </Box>
                <Typography variant="body2" sx={{ whiteSpace: 'nowrap' }}>→ {placeOf(l)}</Typography>
              </Stack>
            ))}
            <Stack direction="row" justifyContent="space-between" spacing={2} sx={{ pt: 1, mt: 0.5, borderTop: 1, borderColor: 'divider' }}>
              <Typography variant="body2" color="text.secondary">{tr('Proposed by')}</Typography>
              <Typography variant="body2" sx={{ textAlign: 'right' }}>{v.posting.proposedBy} · {formatDateTime(v.posting.at)}</Typography>
            </Stack>
          </Box>
          {/* The foot stays on both states so the layout does not move between trucks; it acts only on a rejection. */}
          <ActionFoot
            label={tr('Post again')}
            onClick={postAgain}
            disabled={!rejected}
          />
        </Stack>
      ) : <Typography variant="body2" color="text.secondary">{tr('No posting is waiting for a shed.')}</Typography>}
    />
  );
}

// Posting and holding area (product owner, 2026-12-01): two views switched by a toggle under the title. The cargo
// vehicle terminal stays a view of Posting (M2 Annex 24.12), reached at ?view=terminal; its switch was removed.
export default function Posting() {
  const t = useT();
  const [params, setParams] = useSearchParams();
  const [msg, setMsg] = useState('');
  if (params.get('view') === 'terminal') return <><PageHeader title={t('Posting and holding area')} /><VehicleTerminal /></>;
  const [q, setQ] = useState('');
  const [arrival, setArrival] = useState(ARRIVALS[0]);
  const view = { q, setQ, arrival, setArrival };
  const tab = ['holding', 'proposed'].includes(params.get('tab')) ? params.get('tab') : 'assign';
  return (
    <>
      <PageHeader title={t('Posting and holding area')} />
      <Tabs value={tab} onChange={(_, v) => setParams(v === 'assign' ? {} : { tab: v })} aria-label={t('Posting and holding area')} variant="scrollable" allowScrollButtonsMobile sx={{ mb: 3 }}>
        <Tab value="assign" icon={<AssignPostingIcon fontSize="small" />} label={t('Assign posting')} />
        <Tab value="proposed" icon={<ProposedIcon fontSize="small" />} label={t('Proposed to the sheds')} />
        <Tab value="holding" icon={<HoldingAreaIcon fontSize="small" />} label={t('Holding area')} />
      </Tabs>
      {tab === 'proposed' ? <ProposedBench view={view} onDone={setMsg} /> : <PostingBench key={tab} tab={tab} view={view} onDone={setMsg} />}
      <Confirmation text={msg} onClose={() => setMsg('')} />
    </>
  );
}
