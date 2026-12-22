import { useCallback, useEffect, useMemo, useState } from 'react';
import { Alert, Box, Button, ButtonBase, Card, IconButton, MenuItem, Stack, Tab, Tabs, TextField, Tooltip, Typography } from '@mui/material';
import FormDrawer from '../components/FormDrawer';
import { BlockView } from './VehicleTerminal';
import { AuctionTabIcon, CheckCircleRoundedIcon, HistoryTabIcon, KeyboardArrowDownRoundedIcon, ScanRoundedIcon, WarehouseManageTabIcon, WarehouseViewTabIcon } from '../components/icons';
import { useSearchParams } from 'react-router-dom';
import Auction from './Auction';
import WarehouseView, { CargoMoveRequest, slotText } from './WarehouseView';
import { PAST_MOVES, PLACE_BLOCKS, cargoLots, usedSlots } from '../demo/cargo';
import { initialEquipment } from './Equipment';
import Label from '../components/Label';
import { PageHeader, SearchField } from '../components/common';
import { useRole } from '../RoleContext';
import { agencyName, importerName, usePort, useStoredState } from '../demo/PortStore';
import { billableTonnes, daysSince, formatBoe, formatDateTime, formatKg, searchKey } from '../demo/format';
import { ActionFoot, ApprovalRow, Bench, Checklist, ChoiceBlocks, ClockAdornment, Confirmation, DecisionSection, EquipmentField, Fact, Facts, HoldRow, Id, InfoReveal, Plate, QueueList, QueueViewCaption, QueueViewMenu, ReasonField, ResponsiveTable, SectionTitle, SegmentedTabs, StatusPill, StickyQueueHead, infoSurface } from '../demo/ui';
import { useT, tr } from '../i18n/LanguageContext';
import { fill } from './operations/journeys';

// M-06: shed work on the handheld; the warehouse manager enters job times; loads lock with the Customs ARO's co-approval.

const NO_MAP = {};
const NO_LIST = [];

const ASSOCIATIONS = ['Benapole Port Labour Association No. 1', 'Benapole Port Labour Association No. 2', 'Benapole Port Labour Association No. 3'];


// Warehouse management (product owner, 2026-12-01): the shed's list has two tabs. Approval needed: postings sent from
// Posting; the officer sees where each line goes, tags the labour association, picks any equipment and approves.
// Waiting for unloading: the officer picks the bay, types the start and end times and completes the unloading, which
// locks the receipt and moves the truck to Warehouse history.
const TODAY = () => new Date(Date.now() + 6 * 3600000).toISOString().slice(0, 10);
export const atToday = (hhmm) => new Date(`${TODAY()}T${hhmm}:00+06:00`).toISOString();
export const hhmmOf = (iso) => (iso ? new Date(new Date(iso).getTime() + 6 * 3600000).toISOString().slice(11, 16) : '–');
export const validTime = (v) => /^([01]\d|2[0-3]):[0-5]\d$/.test(v);
export const minutes = (v) => Number(v.slice(0, 2)) * 60 + Number(v.slice(3));

// Also used by Transshipment. Time typed as four digits: 0930 becomes 09:30; the arrow keys step by five minutes.
export function TimeField({ label, value, onChange, error }) {
  const step = (d) => { const m = validTime(value) ? minutes(value) : 0; const t = (((m + d) % 1440) + 1440) % 1440; onChange(`${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`); };
  return (
    <TextField
      size="small"
      label={label}
      required
      placeholder="hh:mm"
      value={value}
      error={Boolean(error)}
      helperText={error || ' '}
      slotProps={{ htmlInput: { inputMode: 'numeric', 'aria-label': label }, input: { endAdornment: <ClockAdornment /> } }}
      onChange={(e) => { let d = e.target.value.replace(/\D/g, '').slice(0, 4); if (d.length >= 3) d = `${d.slice(0, 2)}:${d.slice(2)}`; onChange(d); }}
      onKeyDown={(e) => { if (e.key === 'ArrowUp' || e.key === 'ArrowDown') { e.preventDefault(); step(e.key === 'ArrowUp' ? 5 : -5); } }}
    />
  );
}

export function Tile({ label, value }) {
  return (
    <Box sx={{ ...infoSurface, px: 1.5, py: 1.25 }}>
      <Typography variant="caption" color="text.secondary" component="div">{tr(label)}</Typography>
      <Typography variant="subtitle1">{value}</Typography>
    </Box>
  );
}

// What Posting decided for the truck: the facts it was posted on and where each line goes. With `slots`, each line card
// opens on its place's blocks so a slot is chosen inside the card (Waiting for unloading).
function PostedTruck({ v, slots, fold = false }) {
  const p = usePort();
  const lines = p.linesOfVisit(v);
  const placeOf = (l) => v.posting.lineSheds?.[l.id] ?? v.posting.shed;
  const head = (
    <Box>
      <Plate size="hero">{v.plate}</Plate>
      <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>{v.vehicleClass} · {tr('manifest')} {v.manifests.join(', ')} · {agencyName(v.enteredBy)}</Typography>
    </Box>
  );
  const holds = p.holdsOnVisit(v).map((h) => <HoldRow key={h.id} hold={h} />);
  const tiles = (
    <Box sx={{ display: 'grid', gap: 1.5, gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', '@container (max-width: 420px)': { gridTemplateColumns: 'minmax(0, 1fr)' } }}>
      <Tile label="Space needed" value={`${billableTonnes(v.weigh?.kg ?? 0)} t`} />
      <Tile label="Weighed" value={formatKg(v.weigh?.kg)} />
      <Tile label="Packages" value={`${lines.reduce((n, l) => n + (l.packages ?? 0), 0).toLocaleString('en-US')} ${tr('packages')}`} />
    </Box>
  );
  const lineList = (
    <Box>
      <Typography variant="subtitle1">{tr('Where each line goes')} <Typography component="span" variant="body2" color="text.secondary">· {tr('from Posting')}</Typography></Typography>
      <Stack spacing={1} sx={{ mt: 1 }}>
        {lines.map((l) => {
          const place = placeOf(l);
          const chosen = slots?.value[l.id];
          const open = slots?.open === l.id;
          return (
            <Box key={l.id} sx={slots ? { border: 1, borderColor: open ? 'primary.main' : 'divider', borderRadius: 1.5, overflow: 'hidden' } : { ...infoSurface, overflow: 'hidden' }}>
              <Box
                component={slots ? ButtonBase : 'div'}
                onClick={slots ? () => slots.setOpen(open ? null : l.id) : undefined}
                aria-expanded={slots ? open : undefined}
                sx={{ display: 'flex', width: '100%', textAlign: 'left', alignItems: 'center', justifyContent: 'space-between', gap: 2, px: 1.5, py: 1.25 }}
              >
                <Box sx={{ minWidth: 0 }}>
                  <Typography variant="body2" sx={{ fontWeight: 600 }}>{l.goods}</Typography>
                  <Typography variant="caption" color="text.secondary">{importerName(l.importer)} · {formatKg(l.declaredKg)} · {(l.packages ?? 0).toLocaleString('en-US')} {tr('packages')}</Typography>
                </Box>
                {slots ? (
                  <Stack direction="row" alignItems="center" spacing={0.5} sx={{ flexShrink: 0, px: 1, py: 0.5, borderRadius: 1, border: 1, borderColor: chosen ? 'primary.main' : 'divider', bgcolor: chosen ? 'primary.lighter' : 'transparent', color: chosen ? 'primary.dark' : 'text.primary', typography: 'body2' }}>
                    {chosen && <CheckCircleRoundedIcon sx={{ fontSize: 16 }} />}
                    <span>{place} · {chosen ? `${tr('Block')} ${chosen.split('-')[0]} · ${chosen.split('-')[1]}` : tr('choose a slot')}</span>
                    <KeyboardArrowDownRoundedIcon sx={{ fontSize: 18, transition: 'transform 150ms', transform: open ? 'rotate(180deg)' : 'none' }} />
                  </Stack>
                ) : <Typography variant="body2" sx={{ whiteSpace: 'nowrap' }}>→ {place}</Typography>}
              </Box>
              {open && (
                <Stack spacing={2.5} divider={<Box sx={{ borderTop: '1px dashed', borderColor: 'divider' }} />} sx={{ px: 1.5, pt: 1.5, pb: 2, borderTop: '1px dashed', borderColor: 'divider' }}>
                  {PLACE_BLOCKS.map((b) => (
                    <BlockView
                      key={b.code}
                      block={{ ...b, use: place }}
                      vehicle={{ use: place }}
                      pattern={false}
                      assigned={slots.takenFor(l, place)}
                      selected={chosen}
                      onSelect={(code) => { slots.onPick(l.id, code); slots.setOpen(null); }}
                    />
                  ))}
                </Stack>
              )}
            </Box>
          );
        })}
      </Stack>
      <Typography variant="caption" color="text.secondary" component="div" sx={{ mt: 0.75 }}>{tr('Proposed by')} {v.posting.proposedBy ?? '–'}{v.posting.at ? ` · ${formatDateTime(v.posting.at)}` : ''}</Typography>
    </Box>
  );
  // Holds stay outside the fold: they can stop the truck, so they are never one tap away.
  return fold ? (
    <>
      <InfoReveal key={v.id} head={head}>{tiles}{lineList}</InfoReveal>
      {holds}
    </>
  ) : (
    <>{head}{tiles}{holds}{lineList}</>
  );
}

const TAB_LABELS = { approve: 'Approval needed', unload: 'To unload', load: 'To load' };

// Why a posting needs this shed's answer (product owner, 2026-12-17): only a place that was at the approval limit when
// the officer chose it can deny. Older records without the numbers read as a plain proposal.
const fullnessText = (posting) => (posting.approvalFor ?? [posting.shed])
  .map((place) => (posting.fillAt?.[place] != null ? `${place} ${tr('was')} ${posting.fillAt[place]}% ${tr('full')}` : place))
  .join(tr(' and '));

// Deny a posting: the reason is required and goes back to the posting officer with the truck.
function DenyDrawer({ plate, open, onClose, onDeny }) {
  const [reason, setReason] = useState('');
  useEffect(() => { if (open) setReason(''); }, [open]);
  return (
    <FormDrawer
      open={open} onClose={onClose} dirty={Boolean(reason.trim())}
      title={fill(tr('Deny the posting of {plate}'), { plate })}
      subtitle="The truck goes back to the posting officer to choose another place."
      actions={(
        <>
          <Button variant="outlined" color="inherit" onClick={onClose}>{tr('Cancel')}</Button>
          <Button variant="contained" color="error" disabled={!reason.trim()} onClick={() => onDeny(reason.trim())}>{tr('Deny posting')}</Button>
        </>
      )}
    >
      <ReasonField value={reason} onChange={setReason} />
    </FormDrawer>
  );
}
const EMPTY = { approve: 'No truck waiting for approval.', unload: 'No truck waiting to unload.', load: 'No truck waiting to load.' };

function WarehouseBench({ onDone }) {
  const p = usePort();
  const lots = useMemo(() => cargoLots(p.state), [p.state]);
  const [machines] = useStoredState('equipmentCategories', initialEquipment);
  const [requisitions, setRequisitions] = useStoredState('equipmentRequisitions', NO_MAP);
  // Two kinds of truck in each list (product owner, 2026-12-01): foreign trucks posted here to unload, and inland trucks
  // the C&F agency put on a delivery request to load released goods out.
  const foreign = (approved) => p.state.visits
    // A truck going only to the transshipment bay has nothing for a shed, so it never shows here.
    .filter((v) => v.posting && v.stage !== 'Exited' && (v.posting.stops ?? [v.posting.shed]).some((place) => place !== 'Transshipment'))
    .filter((v) => (approved ? v.posting.accepted && !v.receipt?.locked : v.posting.accepted === null))
    .map((v) => ({ id: v.id, kind: 'foreign', plate: v.plate, v }));
  const inland = (approved) => {
    const parts = p.state.deliveryRequests.filter((d) => !d.closed).flatMap((d) => (d.slots ?? [])
      .map((sl, i) => ({ d, i, sl }))
      .filter((x) => x.sl.plate && !x.sl.load && Boolean(x.sl.wh?.approved) === approved));
    const byPlate = new Map();
    for (const part of parts) byPlate.set(part.sl.plate, [...(byPlate.get(part.sl.plate) ?? []), part]);
    return [...byPlate].map(([plate, ps]) => ({ id: `inland:${plate}`, kind: 'inland', plate, parts: ps }));
  };
  // Cargo moves into a place at the fill limit (product owner, 2026-12-19).
  const cargoMoves = lots.filter((l) => l.waiting).map((l) => ({ id: l.waiting.id, kind: 'move', plate: l.id, lot: l, m: l.waiting }));
  // Three tabs at the top of the left card (product owner, 2026-12-15): Approval needed holds both kinds of truck;
  // To unload the approved foreign trucks; To load the approved inland trucks.
  const [tab, setTab] = useState('approve');
  // Search by plate (product owner, 2026-12-15): narrows every tab, and the counts show the matches.
  const [q, setQ] = useState('');
  const k = searchKey(q);
  const match = (list) => (k ? list.filter((x) => searchKey(x.plate).includes(k)) : list);
  const lists = { approve: [match(foreign(false)), match(inland(false)), match(cargoMoves)], unload: [match(foreign(true)), [], []], load: [[], match(inland(true)), []] };
  const views = Object.entries(TAB_LABELS).map(([value, label]) => ({ value, label, count: lists[value].flat().length }));
  const groups = lists[tab];
  const items = groups.flat();
  const [selBy, setSelBy] = useState({});
  const item = items.find((x) => x.id === selBy[tab]) ?? items[0];
  // Scan number plate (product owner, 2026-12-03): the demo reads the plate of another truck proposed to this shed and
  // opens it on whichever tab it waits in. The scan button sits beside the search (2026-12-15); a scan clears the search.
  const scan = () => {
    setQ('');
    const all = { approve: [foreign(false), inland(false)], unload: [foreign(true), []], load: [[], inland(true)] };
    const pending = Object.entries(all).flatMap(([onTab, [a, b]]) => [...a, ...b].map((x) => [onTab, x]));
    const others = pending.filter(([, x]) => x.id !== item?.id);
    if (!others.length) { onDone(pending.length ? `Plate read: ${pending[0][1].plate}. It is already open` : 'Plate read. No truck proposed to this shed has that plate'); return; }
    const [onTab, hit] = others[Math.floor(Math.random() * others.length)];
    setTab(onTab);
    setSelBy((m) => ({ ...m, [onTab]: hit.id }));
    onDone(`Plate read: ${hit.plate}. Opened in ${TAB_LABELS[onTab]}`);
  };
  const v = item?.kind === 'foreign' ? item.v : null;
  const inl = item?.kind === 'inland' ? item : null;
  // Per-truck form state, so switching trucks keeps what was entered.
  const [forms, setForms] = useState({});
  const f = v ? forms[v.id] ?? { association: v.receipt?.association ?? '', equipment: [], slots: {}, start: '', end: '' } : null;
  const [openLine, setOpenLine] = useState(null);
  const setF = (patch) => setForms((all) => ({ ...all, [v.id]: { ...f, ...patch } }));
  const vLines = v ? p.linesOfVisit(v) : NO_LIST;
  // Slots in a place already used by another truck being unloaded, or by this truck's other line.
  const takenFor = (line, place) => {
    const out = usedSlots(lots, place);
    for (const x of p.state.visits) {
      if (x.id === v.id || x.receipt?.locked) continue;
      for (const s of Object.values(x.receipt?.lineSlots ?? {})) if (s.place === place) out[s.slot] = `Occupied by ${x.plate}`;
    }
    for (const o of vLines) if (o.id !== line.id && (v.posting.lineSheds?.[o.id] ?? v.posting.shed) === place && f.slots[o.id]) out[f.slots[o.id]] = `Taken by ${o.goods.split(',')[0]}`;
    return out;
  };

  const approve = useCallback(() => {
    if (!v || tab !== 'approve' || !f.association) return;
    p.decidePosting(v.id, true);
    p.tagAssociation(v.id, f.association);
    if (f.equipment.length) setRequisitions((all) => ({ ...all, [v.id]: [...(all[v.id] ?? []), ...f.equipment.map((code) => ({ code, name: machines.find((m) => m.code === code)?.name ?? code, at: new Date().toISOString() }))] }));
    onDone(`${v.plate} approved. It moved to Waiting for unloading`);
  }, [v, tab, f, p, machines, setRequisitions, onDone]);
  const [denyOpen, setDenyOpen] = useState(false);
  const deny = (reason) => {
    p.decidePosting(v.id, false, reason);
    setDenyOpen(false);
    onDone(`${v.plate} denied. It went back to the posting officer`);
  };
  // A posting that needed no approval reaches To unload without a labour association, so it is chosen here.
  const needsLabour = Boolean(v && tab === 'unload' && !v.receipt?.association);

  const timeError = f && validTime(f.start) && validTime(f.end) && minutes(f.end) <= minutes(f.start) ? 'The end time must be after the start time.' : '';
  const missingSlot = vLines.filter((l) => !f?.slots[l.id]);
  const unloadBlocker = !f ? null : needsLabour && !f.association ? 'Choose the labour association.' : missingSlot.length ? `Choose a slot for ${missingSlot.map((l) => l.goods.split(',')[0]).join(' and ')}.` : !validTime(f.start) || !validTime(f.end) ? 'Enter the start and end times as hh:mm.' : timeError || null;
  const complete = useCallback(() => {
    if (!v || tab !== 'unload' || unloadBlocker) return;
    const lineSlots = Object.fromEntries(vLines.map((l) => [l.id, { place: v.posting.lineSheds?.[l.id] ?? v.posting.shed, slot: f.slots[l.id] }]));
    if (needsLabour) {
      p.tagAssociation(v.id, f.association);
      if (f.equipment.length) setRequisitions((all) => ({ ...all, [v.id]: [...(all[v.id] ?? []), ...f.equipment.map((code) => ({ code, name: machines.find((m) => m.code === code)?.name ?? code, at: new Date().toISOString() }))] }));
    }
    p.setUnloadSlot(v.id, Object.values(lineSlots).map((s) => `${s.place} · ${s.slot}`).join(', '), lineSlots);
    p.setJobTimes(v.id, atToday(f.start), atToday(f.end));
    p.lockReceipt(v.id, {});
    onDone(`${v.plate} unloaded. It is now in Warehouse history`);
  }, [v, tab, unloadBlocker, needsLabour, f, vLines, p, machines, setRequisitions, onDone]);

  const chosen = v ? requisitions[v.id] ?? NO_LIST : NO_LIST;
  return (
    <Bench fill
      queue={(
        <Stack spacing={1.5} useFlexGap>
          {/* Sticky at the top of the card (product owner, 2026-12-15): the tabs, then search and scan below them; the
              trucks scroll under both. */}
          <StickyQueueHead>
            <Stack direction="row" spacing={1} alignItems="center">
              <SearchField value={q} onChange={setQ} placeholder="Search plate or lot" sx={{ minWidth: 0, flex: 1 }} />
              <Tooltip title={tr('Scan number plate')}>
                <IconButton aria-label={tr('Scan number plate')} onClick={scan} sx={{ border: 1, borderColor: 'divider', borderRadius: 1, width: 40, height: 40, color: 'text.secondary' }}>
                  <ScanRoundedIcon fontSize="small" />
                </IconButton>
              </Tooltip>
              <QueueViewMenu title="Show" value={tab} onChange={setTab} options={views} />
            </Stack>
            <QueueViewCaption label={TAB_LABELS[tab]} count={views.find((o) => o.value === tab).count} />
          </StickyQueueHead>
          {items.length === 0 && <Typography variant="body2" color="text.secondary">{k ? tr('Nothing matches the search.') : tr(EMPTY[tab])}</Typography>}
          {[['Foreign trucks', groups[0]], ['Inland trucks', groups[1]], ['Cargo moves', groups[2]]].map(([title, list]) => list.length > 0 && (
            <Box key={title}>
              {/* Only the tag; no explanatory text beside it (product owner, 2026-12-01). Shown where both kinds share a tab. */}
              {tab === 'approve' && (
                <Box sx={{ mb: 0.75, mt: 0.5 }}>
                  <Label color={{ 'Foreign trucks': 'success', 'Inland trucks': 'warning', 'Cargo moves': 'info' }[title]}>{tr(title)}</Label>
                </Box>
              )}
              <QueueList
                title={title}
                noHeader
                items={list}
                selected={item?.id}
                onSelect={(id) => setSelBy((m) => ({ ...m, [tab]: id }))}
                render={(x) => (x.kind === 'move'
                  ? <><Plate>{x.plate}</Plate><Typography variant="caption" color="text.secondary" component="div">{x.lot.goods} · {slotText(x.m.from)} → {slotText(x.m.to)}</Typography></>
                  : x.kind === 'foreign'
                  ? <><Plate>{x.plate}</Plate><Typography variant="caption" color="text.secondary" component="div">{p.linesOfVisit(x.v).length} {p.linesOfVisit(x.v).length === 1 ? tr('line') : tr('lines')} · {tab === 'approve' ? fullnessText(x.v.posting) : `${x.v.posting.shed} · ${tr(x.v.posting.direct ? 'Posted, to unload' : 'Approved, to unload')}`}</Typography></>
                  : <><Plate>{x.plate}</Plate><Typography variant="caption" color="text.secondary" component="div">{x.parts.length} {x.parts.length === 1 ? tr('manifest') : tr('manifests')} · {agencyName(x.parts[0].d.agency)} · {tab === 'approve' ? tr('Approval to decide') : tr('Approved, to load')}</Typography></>)}
              />
            </Box>
          ))}
        </Stack>
      )}
      center={v ? (
        <Stack spacing={2.5}>
          <PostedTruck v={v} fold={tab === 'approve'} slots={tab === 'unload' ? { value: f.slots, open: openLine, setOpen: setOpenLine, onPick: (lineId, code) => setF({ slots: { ...f.slots, [lineId]: code } }), takenFor } : undefined} />
          {tab === 'approve' ? (
            <>
              <Alert severity="warning">
                {fullnessText(v.posting)}{v.posting.limitPct ? `, ${fill(tr('at or over the {limit}% limit'), { limit: v.posting.limitPct })}` : ''}. {tr('Approve the posting or deny it with a reason.')}
              </Alert>
              <DecisionSection>
                <ChoiceBlocks label="Labour association" required value={f.association} onChange={(association) => setF({ association })} helper="The association chooses who comes. IBMS never tags individual labourers." options={ASSOCIATIONS.map((a) => ({ value: a, title: a }))} />
                <EquipmentField machines={machines} value={f.equipment} onChange={(equipment) => setF({ equipment })} />
              </DecisionSection>
              <ActionFoot label={tr('Approve')} onClick={approve} disabled={!f.association} extraBlocker={f.association ? undefined : { label: tr('Not yet'), text: tr('Choose the labour association.') }} secondary={{ label: tr('Deny'), onClick: () => setDenyOpen(true) }} />
              <DenyDrawer plate={v.plate} open={denyOpen} onClose={() => setDenyOpen(false)} onDeny={deny} />
            </>
          ) : (
            <>
              {needsLabour && (
                <DecisionSection>
                  <ChoiceBlocks label="Labour association" required value={f.association} onChange={(association) => setF({ association })} helper="The association chooses who comes. IBMS never tags individual labourers." options={ASSOCIATIONS.map((a) => ({ value: a, title: a }))} />
                  <EquipmentField machines={machines} value={f.equipment} onChange={(equipment) => setF({ equipment })} />
                </DecisionSection>
              )}
              <Box sx={{ ...infoSurface, px: 2, py: 1 }}>
                {[
                  ...(needsLabour ? [] : [
                    ['Labour association', v.receipt?.association ?? '–'],
                    ['Equipment', chosen.length ? chosen.map((m) => m.name).join(', ') : tr('None')],
                  ]),
                  v.posting.direct
                    ? ['Posted by', `${v.posting.by ?? v.posting.proposedBy ?? '–'} · ${tr('no approval needed')}`]
                    : ['Approved by', v.posting.by ?? '–'],
                ].map(([k, val], i, arr) => (
                  <Stack key={k} direction="row" justifyContent="space-between" spacing={2} sx={{ py: 0.75, borderBottom: i < arr.length - 1 ? '1px dashed' : 0, borderColor: 'divider' }}>
                    <Typography variant="body2" color="text.secondary">{tr(k)}</Typography>
                    <Typography variant="body2" sx={{ textAlign: 'right' }}>{val}</Typography>
                  </Stack>
                ))}
              </Box>
              <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: 'repeat(2, minmax(0, 1fr))' }}>
                <TimeField label={tr('Unloading started')} value={f.start} onChange={(start) => setF({ start })} />
                <TimeField label={tr('Unloading ended')} value={f.end} onChange={(end) => setF({ end })} error={timeError} />
              </Box>
              <ActionFoot label={tr('Unloading completed')} onClick={complete} disabled={Boolean(unloadBlocker)} extraBlocker={unloadBlocker ? { label: tr('Not yet'), text: tr(unloadBlocker) } : undefined} />
            </>
          )}
        </Stack>
      ) : item?.kind === 'move' ? <CargoMoveRequest key={item.id} item={item} onDone={onDone} /> : inl ? <InlandTruck key={inl.id} item={inl} tab={tab} onDone={onDone} /> : <Typography variant="body2" color="text.secondary">{tr(EMPTY[tab])}</Typography>}
    />
  );
}

// An inland (Bangladeshi) truck the C&F agency assigned to one or more manifests through delivery requests (product
// owner, 2026-12-01). The panel shows, per manifest, what it is, who sent it, whose goods, which truck unloaded them and
// how much this truck loads, so the officer can size the labour and the equipment. Approval: labour association and
// equipment for the truck. Waiting: a bay per manifest's place, the typed times, then Loading completed locks every load
// and prepares the Exit Passes.
function InlandTruck({ item, tab, onDone }) {
  const p = usePort();
  const [machines] = useStoredState('equipmentCategories', initialEquipment);
  const [requisitions, setRequisitions] = useStoredState('equipmentRequisitions', NO_MAP);
  const parts = item.parts.map(({ d, i, sl }) => {
    const boe = p.state.boes.find((x) => x.id === d.boe);
    const m = boe && p.manifest(boe.manifest);
    const lines = boe && m ? m.lines.filter((l) => (boe.lines ?? []).includes(l.id)) : NO_LIST;
    const origin = boe && p.state.visits.find((v) => v.manifests.includes(boe.manifest));
    const place = (lines[0] && origin?.posting?.lineSheds?.[lines[0].id]) ?? origin?.posting?.shed ?? 'Shed 12';
    const shareKg = Math.round(d.kg / Math.max(1, d.ceiling ?? d.slots.length));
    const declared = lines.reduce((n, l) => n + l.declaredKg, 0) || 1;
    return { key: `${d.id}#${i}`, d, i, sl, boe, m, lines, origin, place, shareKg, packagesOf: (l) => Math.round((l.packages ?? 0) * (shareKg / declared)) };
  });
  const totalKg = parts.reduce((n, x) => n + x.shareKg, 0);
  const first = parts[0];
  const [association, setAssociation] = useState('');
  const [equipment, setEquipment] = useState([]);
  const [slots, setSlots] = useState({});
  const [open, setOpen] = useState(null);
  const [start, setStart] = useState('');
  const [end, setEnd] = useState('');
  const chosen = requisitions[item.id] ?? NO_LIST;
  // Bays in a place already used by a truck being unloaded or loaded now, or by this truck's other manifest.
  const takenFor = (part) => {
    const out = usedSlots(cargoLots(p.state), part.place);
    for (const x of p.state.visits) if (!x.receipt?.locked) for (const s2 of Object.values(x.receipt?.lineSlots ?? {})) if (s2.place === part.place) out[s2.slot] = `Occupied by ${x.plate}`;
    for (const dr of p.state.deliveryRequests) (dr.slots ?? []).forEach((s2, j) => { if (s2.wh?.slot && !s2.load && s2.wh.place === part.place && s2.plate !== item.plate) out[s2.wh.slot] = `Occupied by ${s2.plate}`; });
    for (const o of parts) if (o.key !== part.key && o.place === part.place && slots[o.key]) out[slots[o.key]] = `Taken by manifest ${o.m?.id ?? ''}`;
    return out;
  };

  const approve = () => {
    if (!association) return;
    for (const x of parts) p.approveLoadingTruck(x.d.id, x.i, association);
    if (equipment.length) setRequisitions((all) => ({ ...all, [item.id]: [...(all[item.id] ?? []), ...equipment.map((code) => ({ code, name: machines.find((m) => m.code === code)?.name ?? code, at: new Date().toISOString() }))] }));
    onDone(`${item.plate} approved. It moved to Waiting for unloading`);
  };
  const timeError = validTime(start) && validTime(end) && minutes(end) <= minutes(start) ? 'The end time must be after the start time.' : '';
  const missing = parts.filter((x) => !slots[x.key]);
  const blocker = missing.length ? `Choose a slot for manifest ${missing.map((x) => x.m?.id ?? x.d.id).join(' and ')}.` : !validTime(start) || !validTime(end) ? 'Enter the start and end times as hh:mm.' : timeError || null;
  const complete = () => {
    if (blocker) return;
    for (const x of parts) {
      p.setLoadingJob(x.d.id, x.i, x.place, slots[x.key], atToday(start), atToday(end));
      p.lockLoad(x.d.id, x.i, x.shareKg);
    }
    onDone(`${item.plate} loaded. It is now in Warehouse history`);
  };
  const row = (k, v) => (
    <Stack key={k} direction="row" justifyContent="space-between" spacing={2} sx={{ py: 0.5 }}>
      <Typography variant="body2" color="text.secondary">{tr(k)}</Typography>
      <Typography variant="body2" sx={{ textAlign: 'right' }}>{v}</Typography>
    </Stack>
  );
  const head = (
    <Box>
      <Plate size="hero">{item.plate}</Plate>
      <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>{tr('Bangladeshi truck')} · {agencyName(first.d.agency)} · {parts.length} {parts.length === 1 ? tr('manifest') : tr('manifests')}</Typography>
    </Box>
  );
  const facts = (
    <>
      <Box sx={{ display: 'grid', gap: 1.5, gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', '@container (max-width: 420px)': { gridTemplateColumns: 'minmax(0, 1fr)' } }}>
        <Tile label="To load" value={formatKg(totalKg)} />
        <Tile label="Bill of Entry" value={parts.length === 1 ? (first.boe ? formatBoe(first.boe) : '–') : `${parts.length} ${tr('Bills of Entry')}`} />
        <Tile label="Goods unloaded by" value={[...new Set(parts.map((x) => x.origin?.plate).filter(Boolean))].join(', ') || '–'} />
      </Box>
      <Box>
        <Typography variant="subtitle1">{tr(parts.length === 1 ? 'Manifest on this truck' : 'Manifests on this truck')}</Typography>
        <Stack spacing={1.5} sx={{ mt: 1 }}>
          {parts.map((x) => {
            const isOpen = open === x.key;
            const slot = slots[x.key];
            return (
              <Box key={x.key} sx={{ border: 1, borderColor: isOpen ? 'primary.main' : 'divider', borderRadius: 1.5, overflow: 'hidden' }}>
                <Box sx={{ px: 1.5, pt: 1.25, pb: 1 }}>
                  <Typography variant="subtitle2">{tr('Manifest')} {x.m?.id ?? '–'}</Typography>
                  {/* The LC and Bill of Entry sit in the list with the rest, not beside the title (2026-12-01). */}
                  <Box sx={{ mt: 0.75, borderTop: '1px dashed', borderColor: 'divider', pt: 0.5 }}>
                    {row('LC number', x.m?.alias ?? '–')}
                    {row('Bill of Entry', x.boe ? formatBoe(x.boe) : '–')}
                    {row('Sent by', x.m?.exporter ?? '–')}
                    {row('Importer', x.boe ? importerName(x.boe.importer) : '–')}
                    {row('Unloaded by', x.origin ? `${x.origin.plate}${x.origin.receipt?.at ? ` · ${formatDateTime(x.origin.receipt.at)}` : ''}` : '–')}
                    {row('Delivery request', `${x.d.id} · ${formatDateTime(x.d.raisedAt)}`)}
                  </Box>
                  <Stack spacing={0.75} sx={{ mt: 1 }}>
                    {x.lines.map((l) => (
                      <Box key={l.id} sx={{ px: 1.25, py: 1, borderRadius: 1, bgcolor: 'action.hover' }}>
                        <Stack direction="row" justifyContent="space-between" spacing={2}>
                          <Typography variant="body2" sx={{ fontWeight: 600 }}>{l.goods}</Typography>
                          <Typography variant="body2" sx={{ whiteSpace: 'nowrap' }}>{formatKg(x.shareKg)}</Typography>
                        </Stack>
                        <Typography variant="caption" color="text.secondary">{l.category} · {x.packagesOf(l).toLocaleString('en-US')} {tr('packages')} {tr('of')} {(l.packages ?? 0).toLocaleString('en-US')} · {tr('declared')} {formatKg(l.declaredKg)}</Typography>
                      </Box>
                    ))}
                  </Stack>
                </Box>
                <Box
                  component={tab === 'load' ? ButtonBase : 'div'}
                  onClick={tab === 'load' ? () => setOpen(isOpen ? null : x.key) : undefined}
                  aria-expanded={tab === 'load' ? isOpen : undefined}
                  sx={{ display: 'flex', width: '100%', alignItems: 'center', justifyContent: 'space-between', gap: 2, px: 1.5, py: 1, borderTop: 1, borderColor: 'divider' }}
                >
                  <Typography variant="body2" color="text.secondary">{tr('Loads from')}</Typography>
                  {tab === 'load' ? (
                    <Stack direction="row" alignItems="center" spacing={0.5} sx={{ flexShrink: 0, px: 1, py: 0.5, borderRadius: 1, border: 1, borderColor: slot ? 'primary.main' : 'divider', bgcolor: slot ? 'primary.lighter' : 'transparent', color: slot ? 'primary.dark' : 'text.primary', typography: 'body2' }}>
                      {slot && <CheckCircleRoundedIcon sx={{ fontSize: 16 }} />}
                      <span>{x.place} · {slot ? `${tr('Block')} ${slot.split('-')[0]} · ${slot.split('-')[1]}` : tr('choose a slot')}</span>
                      <KeyboardArrowDownRoundedIcon sx={{ fontSize: 18, transition: 'transform 150ms', transform: isOpen ? 'rotate(180deg)' : 'none' }} />
                    </Stack>
                  ) : <Typography variant="body2" sx={{ fontWeight: 600 }}>{x.place}</Typography>}
                </Box>
                {isOpen && (
                  <Stack spacing={2.5} divider={<Box sx={{ borderTop: '1px dashed', borderColor: 'divider' }} />} sx={{ px: 1.5, pt: 1.5, pb: 2, borderTop: '1px dashed', borderColor: 'divider' }}>
                    {PLACE_BLOCKS.map((b) => <BlockView key={b.code} block={{ ...b, use: x.place }} vehicle={{ use: x.place }} pattern={false} assigned={takenFor(x)} selected={slot} onSelect={(code) => { setSlots((all) => ({ ...all, [x.key]: code })); setOpen(null); }} />)}
                  </Stack>
                )}
              </Box>
            );
          })}
        </Stack>
      </Box>
    </>
  );
  return (
    <Stack spacing={2.5}>
      {tab === 'approve' ? (
        <InfoReveal head={head}>{facts}</InfoReveal>
      ) : (
        <>{head}{facts}</>
      )}
      {tab === 'approve' ? (
        <>
          <DecisionSection>
            <ChoiceBlocks label="Labour association" required value={association} onChange={setAssociation} helper="The association chooses who comes. IBMS never tags individual labourers." options={ASSOCIATIONS.map((a) => ({ value: a, title: a }))} />
            <EquipmentField machines={machines} value={equipment} onChange={setEquipment} />
          </DecisionSection>
          <ActionFoot label={tr('Approve')} onClick={approve} disabled={!association} extraBlocker={association ? undefined : { label: tr('Not yet'), text: tr('Choose the labour association.') }} />
        </>
      ) : (
        <>
          <Box sx={{ ...infoSurface, px: 2, py: 1 }}>
            {[
              ['Labour association', first.sl.wh?.association ?? '–'],
              ['Equipment', chosen.length ? chosen.map((m) => m.name).join(', ') : tr('None')],
              ['Approved by', first.sl.wh?.by ?? '–'],
            ].map(([k, val], j, arr) => (
              <Stack key={k} direction="row" justifyContent="space-between" spacing={2} sx={{ py: 0.75, borderBottom: j < arr.length - 1 ? '1px dashed' : 0, borderColor: 'divider' }}>
                <Typography variant="body2" color="text.secondary">{tr(k)}</Typography>
                <Typography variant="body2" sx={{ textAlign: 'right' }}>{val}</Typography>
              </Stack>
            ))}
          </Box>
          <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: 'repeat(2, minmax(0, 1fr))' }}>
            <TimeField label={tr('Loading started')} value={start} onChange={setStart} />
            <TimeField label={tr('Loading ended')} value={end} onChange={setEnd} error={timeError} />
          </Box>
          <ActionFoot label={tr('Loading completed')} onClick={complete} disabled={Boolean(blocker)} extraBlocker={blocker ? { label: tr('Not yet'), text: tr(blocker) } : undefined} />
        </>
      )}
    </Stack>
  );
}

// Warehouse history (product owner, 2026-12-01): both kinds of truck. Foreign trucks unloaded goods into a shed; inland
// (Bangladeshi) trucks later loaded those goods out on an Exit Pass. Read only: a search field and a truck-type filter.
// Demo rows fill the table when the record has few finished jobs.
const HISTORY_DEMO = [
  { kind: 'inland', plate: 'DHAKA METRO-TA 11-2041', goods: 'Cotton yarn, 40s combed', weight: '9,600 kg · 320 bags', party: 'Rahman Traders Ltd · Padma C&F Agency', place: 'from Shed 12 · A-1A', paper: 'Exit Pass BEN-PASS-004812', from: 'WB 23 D 1187', labour: 'Labour Association No. 1', time: '14:10–14:55', day: 'Today' },
  { kind: 'inland', plate: 'JESSORE-TA 11-2101', goods: 'Steel billets', weight: '21,640 kg · 22 bundles', party: 'Meghna Steel Mills · Padma C&F Agency', place: 'from Open yard B · B-3H', paper: 'Exit Pass BEN-PASS-004805', from: 'WB 11 C 4420', labour: 'Labour Association No. 3', time: '08:20–09:40', day: 'Today' },
  { kind: 'foreign', plate: 'WB 41 B 2240', goods: 'Polyester staple fibre', weight: '18,000 kg · 360 bales', party: 'Rahman Traders Ltd · Padma C&F Agency', place: 'into Shed 12 · B-1A', paper: 'Manifest 2026/601/08874', labour: 'Labour Association No. 1', time: '16:20–17:15', day: 'Yesterday' },
  { kind: 'inland', plate: 'KHULNA-TA 14-3307', goods: 'Reactive dyes', weight: '4,000 kg · 160 drums', party: 'Surma Textiles · Jamuna C&F Services', place: 'from Shed 31 · B-2F', paper: 'Exit Pass BEN-PASS-004799', from: 'WB 25 A 3307', labour: 'Labour Association No. 2', time: '16:05–16:40', day: 'Yesterday' },
  { kind: 'foreign', plate: 'WB 19 K 3302', goods: 'Steel angle bars', weight: '14,200 kg · 40 bundles', party: 'Meghna Steel Mills · Padma C&F Agency', place: 'into Open yard B · B-3H', paper: 'Manifest 2026/601/08909', labour: 'Labour Association No. 3', time: '15:00–16:40', day: 'Yesterday' },
  { kind: 'inland', plate: 'DHAKA METRO-TA 18-5520', goods: 'Polyester staple fibre (part)', weight: '9,000 kg · 180 bales', party: 'Rahman Traders Ltd · Padma C&F Agency', place: 'from Shed 12 · B-1A', paper: 'Exit Pass BEN-PASS-004791', from: 'WB 41 B 2240', labour: 'Labour Association No. 1', time: '11:30–12:05', day: 'Yesterday' },
  { kind: 'foreign', plate: 'WB 37 D 1022', goods: 'Jute bags, woven', weight: '5,500 kg · 220 bales', party: 'Surma Textiles · Padma C&F Agency', place: 'into Shed 12 · A-1G', paper: 'Manifest 2026/601/08908', labour: 'Labour Association No. 2', time: '10:15–11:00', day: 'Yesterday' },
  { kind: 'inland', plate: 'CHATTOGRAM-TA 21-8814', goods: 'Lentils, red, split', weight: '8,000 kg · 320 bags', party: 'Delta Foods Ltd · Padma C&F Agency', place: 'from Shed 12 · A-1A', paper: 'Exit Pass BEN-PASS-004786', from: 'WB 23 D 1187', labour: 'Labour Association No. 2', time: '09:15–09:50', day: '27 Nov' },
  { kind: 'foreign', plate: 'WB 12 H 6634', goods: 'Rice, parboiled', weight: '10,000 kg · 400 bags', party: 'Delta Foods Ltd · Jamuna C&F Services', place: 'into Shed 12 · A-2D', paper: 'Manifest 2026/601/08907', labour: 'Labour Association No. 1', time: '16:45–17:50', day: '28 Nov' },
  { kind: 'foreign', plate: 'WB 29 G 7408', goods: 'Denim fabric, indigo', weight: '7,200 kg · 160 rolls', party: 'Surma Textiles · Padma C&F Agency', place: 'into Shed 12 · B-3C', paper: 'Manifest 2026/601/08903', labour: 'Labour Association No. 2', time: '14:20–15:05', day: '28 Nov' },
];
const shortLabour = (a) => (a ? a.replace('Benapole Port ', '') : '–');
const dayOf = (iso) => formatDateTime(iso).split(' ')[0];

const MOVE_STATUS = { done: ['Moved', 'success'], waiting: ['Waiting for approval', 'warning'], denied: ['Denied', 'error'], cancelled: ['Cancelled', 'default'] };

// Every cargo move, with who asked, why and how it ended (product owner, 2026-12-19).
function CargoMoveHistory() {
  const p = usePort();
  const [q, setQ] = useState('');
  const k = searchKey(q);
  const rows = [...PAST_MOVES, ...(p.state.cargoMoves ?? [])]
    .filter((m) => !k || searchKey(`${m.lot} ${m.goods} ${slotText(m.from)} ${slotText(m.to)} ${m.by}`).includes(k))
    .sort((a, b) => b.at.localeCompare(a.at));
  return (
    <Card sx={{ p: 3 }}>
      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} alignItems={{ sm: 'center' }} justifyContent="space-between" sx={{ mb: 2 }}>
        <Typography variant="h6">{tr('Cargo moves')}</Typography>
        <SearchField value={q} onChange={setQ} placeholder="Lot, goods, place or name" sx={{ minWidth: 280 }} />
      </Stack>
      <ResponsiveTable
        rowKey={(m) => m.id}
        rows={rows}
        empty={tr('No cargo move matches.')}
        columns={[
          { label: 'Lot', render: (m) => <><Id>{m.lot}</Id><Typography variant="caption" color="text.secondary" component="div">{m.goods} · {formatKg(m.kg)}</Typography></> },
          { label: 'From', render: (m) => <Box component="span" sx={{ whiteSpace: 'nowrap' }}>{slotText(m.from)}</Box> },
          { label: 'To', render: (m) => <Box component="span" sx={{ whiteSpace: 'nowrap' }}>{slotText(m.to)}</Box> },
          { label: 'Reason', render: (m) => <>{m.reason}{m.denyReason && <Typography variant="caption" color="error.text" component="div">{tr('Denied')}: {m.denyReason}</Typography>}</> },
          { label: 'Status', render: (m) => <Label color={MOVE_STATUS[m.status][1]}>{tr(MOVE_STATUS[m.status][0])}</Label> },
          { label: 'Moved by', render: (m) => <>{m.by}{m.decidedBy && m.status !== 'cancelled' && <Typography variant="caption" color="text.secondary" component="div">{tr('Answered by')} {m.decidedBy}</Typography>}</> },
          { label: 'When', render: (m) => formatDateTime(m.at) },
        ]}
      />
    </Card>
  );
}

const HISTORY_VIEWS = [{ value: 'trucks', label: 'Trucks' }, { value: 'moves', label: 'Cargo moves' }];
function WarehouseHistory() {
  const [shown, setShown] = useState('trucks');
  return (
    <Stack spacing={2}>
      <SegmentedTabs label="Warehouse history" value={shown} onChange={setShown} options={HISTORY_VIEWS} />
      {shown === 'trucks' ? <TruckHistory /> : <CargoMoveHistory />}
    </Stack>
  );
}

function TruckHistory() {
  const p = usePort();
  const [q, setQ] = useState('');
  const [kind, setKind] = useState('all');
  // Foreign trucks that finished unloading.
  const unloads = p.state.visits.filter((v) => v.receipt?.locked && v.receipt.times).sort((a, b) => (a.receipt.at < b.receipt.at ? 1 : -1)).map((v) => {
    const lines = p.linesOfVisit(v);
    return {
      kind: v.kind === 'local' ? 'inland' : 'foreign', plate: v.plate, at: v.receipt.at,
      goods: lines.map((l) => l.goods).join(' · '),
      weight: `${formatKg(lines.reduce((n, l) => n + l.declaredKg, 0))} · ${lines.reduce((n, l) => n + (l.packages ?? 0), 0).toLocaleString('en-US')} ${tr('packages')}`,
      party: `${[...new Set(lines.map((l) => importerName(l.importer)))].join(', ')} · ${agencyName(v.enteredBy)}`,
      place: `into ${v.receipt.lineSlots ? Object.values(v.receipt.lineSlots).map((x) => `${x.place} · ${x.slot}`).join(', ') : `${v.posting?.shed ?? '–'}${v.receipt.slot ? ` · ${v.receipt.slot}` : ''}`}`,
      paper: `Manifest ${v.manifests.join(', ')}`,
      labour: shortLabour(v.receipt.association),
      time: `${hhmmOf(v.receipt.times.start)}–${hhmmOf(v.receipt.times.end)}`,
      day: dayOf(v.receipt.at),
    };
  });
  // Inland trucks that loaded goods out: a locked load on a delivery request.
  const loads = p.state.deliveryRequests.flatMap((d) => {
    const boe = p.state.boes.find((x) => x.id === d.boe);
    const line = boe && p.manifest(boe.manifest)?.lines.find((l) => l.id === boe.lines?.[0]);
    const origin = boe && p.state.visits.find((v) => v.manifests.includes(boe.manifest));
    return (d.slots ?? []).filter((sl) => sl.load).map((sl) => ({
      kind: 'inland', plate: sl.plate, at: sl.load.lockedAt,
      goods: line?.goods ?? '–',
      weight: formatKg(sl.load.kg),
      party: `${line ? importerName(line.importer) : '–'} · ${agencyName(d.agency)}`,
      place: sl.wh?.slot ? `from ${sl.wh.place} · ${sl.wh.slot}` : `from ${origin?.posting?.shed ?? '–'}`,
      paper: sl.pass ? `Exit Pass ${sl.pass}` : tr('Exit Pass waiting for approval'),
      from: origin?.plate,
      labour: shortLabour(sl.wh?.association ?? origin?.receipt?.association),
      time: sl.wh?.times ? `${hhmmOf(sl.wh.times.start)}–${hhmmOf(sl.wh.times.end)}` : `–${hhmmOf(sl.load.lockedAt)}`,
      day: dayOf(sl.load.lockedAt),
    }));
  });
  const real = [...unloads, ...loads].sort((a, b) => (a.at < b.at ? 1 : -1));
  const seen = new Set(real.map((r) => r.plate));
  const all = [...real, ...HISTORY_DEMO.filter((r) => !seen.has(r.plate))];
  const k = searchKey(q);
  const rows = all.filter((r) => (kind === 'all' || r.kind === kind) && (!k || searchKey(`${r.plate} ${r.goods} ${r.paper} ${r.from ?? ''} ${r.party}`).includes(k)));
  return (
    <Card sx={{ p: 3 }}>
      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} alignItems={{ sm: 'center' }} justifyContent="space-between" sx={{ mb: 2 }}>
        <Typography variant="h6">{tr('Warehouse history')}</Typography>
        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5}>
          <SearchField value={q} onChange={setQ} placeholder={tr('Plate, goods, manifest or Exit Pass')} sx={{ minWidth: 280 }} />
          <TextField select size="small" label={tr('Truck type')} value={kind} onChange={(e) => setKind(e.target.value)} sx={{ minWidth: 180 }}>
            <MenuItem value="all">{tr('All trucks')}</MenuItem>
            <MenuItem value="foreign">{tr('Foreign trucks')}</MenuItem>
            <MenuItem value="inland">{tr('Inland trucks')}</MenuItem>
          </TextField>
        </Stack>
      </Stack>
      <ResponsiveTable
        scroll
        rowKey={(r) => `${r.kind}-${r.plate}-${r.paper}`}
        rows={rows}
        empty={tr('Nothing matches. Try the plate without spaces, or clear the filter.')}
        columns={[
          { label: 'Truck type', minWidth: 130, render: (r) => <Label color={r.kind === 'foreign' ? 'success' : 'warning'}>{r.kind === 'foreign' ? tr('Foreign truck') : tr('Inland truck')}</Label> },
          { label: 'Truck', minWidth: 200, render: (r) => <Plate>{r.plate}</Plate> },
          { label: 'Goods and weight', minWidth: 280, render: (r) => <><Typography variant="body2">{r.goods}</Typography><Typography variant="caption" color="text.secondary">{r.weight}</Typography></> },
          { label: 'Importer · C&F', minWidth: 280, render: (r) => r.party },
          { label: 'Shed · slot', minWidth: 230, render: (r) => r.place },
          { label: 'Paper', minWidth: 250, render: (r) => (
            <>
              <Typography variant="body2" sx={{ whiteSpace: 'nowrap' }}>{r.paper}</Typography>
              {r.from && <Typography variant="caption" color="text.secondary">{tr('Goods from')} <Box component="button" type="button" onClick={() => { setQ(r.from); setKind('all'); }} sx={{ all: 'unset', cursor: 'pointer', color: 'primary.main', fontWeight: 600 }}>{r.from}</Box></Typography>}
            </>
          ) },
          { label: 'Labour', minWidth: 200, render: (r) => r.labour },
          { label: 'Time', render: (r) => <Box component="span" sx={{ whiteSpace: 'nowrap' }}>{r.time}</Box> },
          { label: 'Day', render: (r) => <Box component="span" sx={{ whiteSpace: 'nowrap' }}>{r.day}</Box> },
        ]}
      />
    </Card>
  );
}

const PAGES = [['manage', 'Warehouse management', WarehouseManageTabIcon], ['map', 'Warehouse view', WarehouseViewTabIcon], ['aging', 'Aging and auction', AuctionTabIcon], ['history', 'Warehouse history', HistoryTabIcon]];

export default function Warehousing() {
  const t = useT();
  const [params, setParams] = useSearchParams();
  const view = params.get('view');
  const [msg, setMsg] = useState('');
  const page = PAGES.some(([v]) => v === view) ? view : 'manage';
  return (
    <>
      <PageHeader
        title={t('Warehousing')}
      />
      <Tabs value={page} onChange={(_, v) => setParams(v === 'manage' ? {} : { view: v })} aria-label={t('Warehousing')} variant="scrollable" allowScrollButtonsMobile sx={{ mb: 3 }}>
        {PAGES.map(([value, label, Icon]) => <Tab key={value} value={value} icon={<Icon fontSize="small" />} label={t(label)} />)}
      </Tabs>
      {page === 'manage' && <WarehouseBench onDone={setMsg} />}
      {page === 'map' && <WarehouseView onDone={setMsg} />}
      {page === 'aging' && <Auction onDone={setMsg} />}
      {page === 'history' && <WarehouseHistory />}
      <Confirmation text={msg} onClose={() => setMsg('')} />
    </>
  );
}
