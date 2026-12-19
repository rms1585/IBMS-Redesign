import { useMemo, useRef, useState } from 'react';
import { Alert, Box, Button, ButtonBase, Dialog, DialogActions, DialogContent, DialogTitle, Stack, Tooltip, Typography } from '@mui/material';
import { alpha } from '@mui/material/styles';
import { useSearchParams } from 'react-router-dom';
import Label from '../components/Label';
import { SearchField } from '../components/common';
import { useRole } from '../RoleContext';
import { importerName, usePort } from '../demo/PortStore';
import { BLOCKED_SLOTS, PLACE_BLOCKS, ageTag, cargoLots, inStock, slotCode, usedSlots } from '../demo/cargo';
import { usePortRules } from '../demo/portRules';
import { useFreeSpace } from '../demo/space';
import { daysSince, formatDate, formatDateTime, formatKg, searchKey } from '../demo/format';
import { ActionFoot, BENCH_PHONE, Bench, ChoiceBlocks, DecisionSection, QueueList, ReasonField, infoSurface } from '../demo/ui';
import { tr } from '../i18n/LanguageContext';
import { fill } from './operations/journeys';

// Warehouse view (product owner, 2026-12-19): what stands in every slot of every shed and yard, and moving a lot to
// another slot or another warehouse. The warehouses sit above the slot map, so the map keeps the width its rows need;
// the chosen lot is on the right.

// The shed in-charge sees the map and answers requests to their shed; moving cargo is the warehouse manager's work.
const MAY_NOT_MOVE = ['shed'];

export const slotText = (at) => `${at.place} · ${at.slot}`;
const fmtT = (t) => `${Number.isInteger(t) ? t : t.toFixed(1)} t`;
const daysText = (n) => `${n} ${tr(n === 1 ? 'day' : 'days')}`;

// Colour never carries the status alone: every used slot also shows its days, and the panel names the tag.
const TONES = {
  free: (th) => ({ bgcolor: 'background.paper', borderColor: alpha(th.palette.grey[500], 0.32), color: 'text.secondary' }),
  stock: (th) => ({ bgcolor: alpha(th.palette.grey[500], 0.2), borderColor: 'transparent', color: 'text.primary' }),
  warning: (th) => ({ bgcolor: alpha(th.palette.warning.main, 0.28), borderColor: 'transparent', color: 'text.primary' }),
  error: (th) => ({ bgcolor: alpha(th.palette.error.main, 0.2), borderColor: 'transparent', color: 'text.primary' }),
  reserved: (th) => ({ bgcolor: 'background.paper', borderColor: th.palette.grey[500], borderStyle: 'dashed', color: 'text.secondary' }),
  blocked: (th) => ({ backgroundImage: `repeating-linear-gradient(45deg, ${alpha(th.palette.grey[500], 0.28)} 0 4px, transparent 4px 8px)`, borderColor: alpha(th.palette.grey[500], 0.32), color: 'text.secondary' }),
};
const LEGEND = [['free', 'Free'], ['stock', 'In store'], ['warning', 'Aging'], ['error', 'Auction or destruction'], ['reserved', 'Reserved'], ['blocked', 'Blocked']];

function SlotCell({ code, tone, note, label, selected, disabled, onClick }) {
  return (
    <Tooltip title={label} arrow disableInteractive>
      <Box component="span" sx={{ display: 'block', minWidth: 0 }}>
        <ButtonBase
          aria-label={`${tr('Slot')} ${code}: ${label}`}
          aria-pressed={selected}
          aria-disabled={disabled}
          onClick={disabled ? undefined : onClick}
          sx={(th) => ({
            width: '100%', height: 48, borderRadius: 1, border: '1px solid', display: 'flex', flexDirection: 'column', lineHeight: 1.3,
            ...TONES[tone](th),
            ...(disabled && { opacity: 0.45, cursor: 'not-allowed' }),
            ...(selected && { borderColor: 'primary.main', borderStyle: 'solid', boxShadow: `inset 0 0 0 1px ${th.palette.primary.main}`, ...(tone === 'free' && { bgcolor: 'primary.lighter', color: 'primary.dark' }) }),
            ...(!disabled && { '&:hover': { borderColor: 'primary.main' } }),
            '&.Mui-focusVisible': { outline: `2px solid ${th.palette.primary.main}`, outlineOffset: 2 },
          })}
        >
          <Typography variant="caption" component="span" sx={{ fontWeight: 600, lineHeight: 1.3 }}>{code.split('-')[1]}</Typography>
          <Typography variant="caption" component="span" sx={{ lineHeight: 1.3 }}>{note || '\u00a0'}</Typography>
        </ButtonBase>
      </Box>
    </Tooltip>
  );
}

function Legend() {
  return (
    <Stack direction="row" flexWrap="wrap" columnGap={2} rowGap={0.75}>
      {LEGEND.map(([tone, word]) => (
        <Stack key={tone} direction="row" alignItems="center" spacing={0.75}>
          <Box aria-hidden sx={(th) => ({ width: 14, height: 14, borderRadius: 0.5, border: '1px solid', ...TONES[tone](th) })} />
          <Typography variant="caption" color="text.secondary">{tr(word)}</Typography>
        </Stack>
      ))}
    </Stack>
  );
}

function Rows({ rows }) {
  return (
    <Box sx={{ ...infoSurface, px: 2, py: 1 }}>
      {rows.map(([k, val], i) => (
        <Stack key={k} direction="row" flexWrap="wrap" justifyContent="space-between" columnGap={2} sx={{ py: 0.75, borderBottom: i < rows.length - 1 ? '1px dashed' : 0, borderColor: 'divider' }}>
          <Typography variant="body2" color="text.secondary" sx={{ flexShrink: 0 }}>{tr(k)}</Typography>
          <Typography variant="body2" sx={{ ml: 'auto', textAlign: 'right', minWidth: 0, overflowWrap: 'anywhere' }}>{val}</Typography>
        </Stack>
      ))}
    </Box>
  );
}

const lotRows = (lot) => [
  ['Location', slotText(lot.at)],
  ['Importer', importerName(lot.importer)],
  ['Manifest', lot.manifest],
  ['Weight', formatKg(lot.kg)],
  ['Packages', (lot.packages ?? 0).toLocaleString('en-US')],
  ['In store since', `${formatDate(lot.arrivedAt)} · ${daysText(daysSince(lot.arrivedAt))}`],
];

function LotHead({ lot, tag }) {
  return (
    <Box>
      <Stack direction="row" alignItems="center" justifyContent="space-between" flexWrap="wrap" gap={1}>
        <Typography variant="h6" component="h2" sx={{ overflowWrap: 'anywhere' }}>{lot.id}</Typography>
        {tag && <Label color={tag.color}>{tr(tag.word)}</Label>}
      </Stack>
      <Typography variant="body2" color="text.secondary">{lot.goods}</Typography>
    </Box>
  );
}

// Why a place cannot take the lot, or null.
function refusal(place, lot) {
  if (place.id === lot.at.place) return null;
  if (place.takes !== lot.category) return `${tr('Takes')} ${tr(place.takes)} ${tr('only')}`;
  if (place.freeT < lot.kg / 1000) return fill(tr('No room: {free} free, this lot needs {need}'), { free: fmtT(place.freeT), need: fmtT(lot.kg / 1000) });
  return null;
}

export default function WarehouseView({ onDone }) {
  const p = usePort();
  const { role } = useRole();
  const [rules] = usePortRules();
  const space = useFreeSpace();
  const [params] = useSearchParams();
  const lots = useMemo(() => cargoLots(p.state).filter(inStock), [p.state]);
  // "Show on map" in Aging and auction opens the tab on its lot.
  const asked = lots.find((l) => l.id === params.get('lot'));
  const [placeId, setPlaceId] = useState(asked?.at.place ?? 'Shed 12');
  const [slot, setSlot] = useState(asked?.at.slot ?? null);
  const [q, setQ] = useState('');
  const [move, setMove] = useState(null); // { lotId, place, slot, reason } while a move is being filled in

  const moving = move && lots.find((l) => l.id === move.lotId);
  const shown = moving ? move.place : placeId;
  const place = space.find((s) => s.id === shown);
  const used = usedSlots(lots, shown);
  const here = new Map(lots.filter((l) => l.at.place === shown).map((l) => [l.at.slot, l]));
  const lot = lots.find((l) => l.at.place === placeId && l.at.slot === slot);
  const limitPct = Number(rules.shedApprovalPct);
  const other = moving && move.place !== moving.at.place;
  const needsApproval = Boolean(other && place.fillPct >= limitPct);

  const openLot = (l) => { setQ(''); setMove(null); setPlaceId(l.at.place); setSlot(l.at.slot); };
  const pickPlace = (id) => {
    if (!moving) { setPlaceId(id); setSlot(null); return; }
    const target = space.find((s) => s.id === id);
    if (id !== move.place && !refusal(target, moving)) setMove({ ...move, place: id, slot: null });
  };

  // On a phone the lot's details are stacked below the map, so each step brings the part it needs into view. Side by
  // side, both are already visible and nothing scrolls.
  const mapRef = useRef(null);
  const panelRef = useRef(null);
  const reveal = (ref) => requestAnimationFrame(() => {
    const stacked = panelRef.current?.getBoundingClientRect().top >= mapRef.current?.getBoundingClientRect().bottom;
    if (stacked) ref.current.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  });

  const submit = () => {
    const to = { place: move.place, slot: move.slot };
    p.moveCargo(moving, to, move.reason.trim(), { needsApproval, fillAt: place.fillPct, limitPct });
    setMove(null);
    if (!needsApproval) { setPlaceId(to.place); setSlot(to.slot); }
    onDone(fill(tr(needsApproval ? 'Move of {lot} proposed. {place} may deny it' : '{lot} moved to {to}'), { lot: moving.id, place: to.place, to: slotText(to) }));
  };

  const k = searchKey(q);
  const hits = k ? lots.filter((l) => searchKey(`${l.id} ${l.goods} ${l.manifest} ${importerName(l.importer)}`).includes(k)) : [];
  const tagCount = (id, color) => lots.filter((l) => l.at.place === id && ageTag(l, rules)?.color === color).length;

  const cell = (code) => {
    const l = here.get(code);
    const blocked = BLOCKED_SLOTS[shown]?.[code];
    const reserved = !l && !blocked && used[code];
    const tag = l && ageTag(l, rules);
    const free = !used[code];
    const days = l && daysSince(l.arrivedAt);
    return (
      <SlotCell
        key={code}
        code={code}
        tone={l ? tag?.color ?? 'stock' : blocked ? 'blocked' : reserved ? 'reserved' : 'free'}
        note={l ? `${days}${tr('d')}` : ''}
        label={l ? `${l.id} · ${l.goods} · ${daysText(days)}${tag ? ` · ${tr(tag.word)}` : ''}` : blocked ? `${tr('Blocked')}: ${tr(blocked)}` : reserved || tr('Free')}
        selected={moving ? code === move.slot || l?.id === moving.id : code === slot}
        // While a lot is being moved only free slots can be chosen; otherwise any slot opens.
        disabled={moving ? !free && l?.id !== moving.id : false}
        onClick={() => { if (!moving) setSlot(code); else if (free) setMove({ ...move, slot: code }); reveal(panelRef); }}
      />
    );
  };

  const map = (
    <Stack ref={mapRef} spacing={2.5} sx={{ scrollMarginTop: 88 }}>
      <Legend />
      {PLACE_BLOCKS.map((b) => {
        const codes = Array.from({ length: b.rows * b.cols }, (_, i) => slotCode(b, Math.floor(i / b.cols), i % b.cols));
        const freeCount = codes.filter((c) => !used[c]).length;
        return (
          <Box key={b.code} component="section" aria-label={`${tr('Block')} ${b.code}`}>
            <Stack direction="row" alignItems="center" spacing={1} sx={{ mb: 1 }}>
              <Typography variant="subtitle1" component="h3">{tr('Block')} {b.code}</Typography>
              <Typography variant="body2" color="text.secondary">{freeCount} {tr(freeCount === 1 ? 'free slot' : 'free slots')}</Typography>
            </Stack>
            {/* The eight columns hold while each slot keeps 44px to touch; a narrower card reflows them. */}
            <Box sx={{ display: 'grid', gap: 0.75, gridTemplateColumns: `repeat(${b.cols}, minmax(0, 1fr))`, '@container (max-width: 395px)': { gridTemplateColumns: 'repeat(auto-fill, minmax(44px, 1fr))' } }}>
              {codes.map(cell)}
            </Box>
          </Box>
        );
      })}
    </Stack>
  );

  const center = (
    <Stack spacing={2.5}>
      <Box role="group" aria-label={tr('Warehouses')} sx={{ display: 'grid', gap: 1, gridTemplateColumns: 'repeat(auto-fit, minmax(116px, 1fr))' }}>
        {space.map((s) => {
          const on = s.id === shown;
          const no = moving && refusal(s, moving);
          const [aging, due] = [tagCount(s.id, 'warning'), tagCount(s.id, 'error')];
          return (
            <ButtonBase
              key={s.id}
              aria-pressed={on}
              disabled={Boolean(no)}
              onClick={() => { setQ(''); pickPlace(s.id); }}
              sx={(th) => ({
                display: 'flex', flexDirection: 'column', alignItems: 'flex-start', justifyContent: 'flex-start', textAlign: 'left', px: 1.25, py: 1, borderRadius: 1.5, border: 1, opacity: no ? 0.5 : 1,
                borderColor: on ? 'primary.main' : 'divider', boxShadow: on ? `inset 0 0 0 1px ${th.palette.primary.main}` : 'none',
                bgcolor: on ? alpha(th.palette.primary.main, 0.08) : 'background.paper',
                '&:hover': { borderColor: on ? 'primary.main' : 'grey.400', bgcolor: on ? alpha(th.palette.primary.main, 0.12) : 'grey.100' },
                '&.Mui-focusVisible': { outline: `2px solid ${th.palette.primary.main}`, outlineOffset: 2 },
              })}
            >
              <Typography variant="subtitle2" noWrap>{s.id}</Typography>
              <Typography variant="caption" color="text.secondary" component="div">{s.fillPct}% {tr('full')}</Typography>
              <Stack direction="row" flexWrap="wrap" gap={0.5} sx={{ mt: 0.5, minHeight: 20 }}>
                {aging > 0 && <Label color="warning" sx={{ height: 20 }}>{aging} {tr('aging')}</Label>}
                {due > 0 && <Label color="error" sx={{ height: 20 }}>{due} {tr('overdue')}</Label>}
              </Stack>
            </ButtonBase>
          );
        })}
      </Box>
      <Stack direction="row" flexWrap="wrap" alignItems="center" justifyContent="space-between" gap={1.5}>
        <Box>
          <Typography variant="h5" component="h2">{place.id}</Typography>
          <Typography variant="body2" color="text.secondary">{tr('Takes')} {tr(place.takes)} {tr('goods')} · {fmtT(place.freeT)} {tr('free')}</Typography>
        </Box>
        {/* Kept in place but off while a lot is being moved, so nothing shifts. */}
        <SearchField value={q} onChange={setQ} disabled={Boolean(moving)} placeholder="Search lot, goods or importer" sx={{ flex: '0 1 280px', minWidth: 0 }} />
      </Stack>
      {k && !moving ? (
        <QueueList
          title="Lots found"
          items={hits}
          selected={lot?.id}
          onSelect={(id) => openLot(lots.find((l) => l.id === id))}
          empty={tr('No lot matches the search.')}
          render={(l) => <><Typography variant="subtitle2">{l.id}</Typography><Typography variant="caption" color="text.secondary" component="div">{l.goods} · {importerName(l.importer)} · {slotText(l.at)}</Typography></>}
        />
      ) : map}
    </Stack>
  );

  const history = lot ? (p.state.cargoMoves ?? []).filter((m) => m.lot === lot.id && m.status !== 'waiting').reverse() : [];
  const mayMove = !MAY_NOT_MOVE.includes(role.id);
  const blocker = !move ? null : !move.slot ? 'Choose a free slot on the map.' : !move.reason.trim() ? 'Give a reason for the move.' : null;

  const right = moving ? (
    <Stack spacing={2.5} sx={{ flex: 1 }}>
      <Box>
        <Typography variant="h6" component="h2">{tr('Move')} {moving.id}</Typography>
        <Typography variant="body2" color="text.secondary">{moving.goods} · {formatKg(moving.kg)} · {tr('now at')} {slotText(moving.at)}</Typography>
      </Box>
      <DecisionSection>
        <ChoiceBlocks
          label="Move to"
          required
          value={move.place}
          onChange={pickPlace}
          options={[...space].sort((a, b) => (b.id === moving.at.place) - (a.id === moving.at.place) || Boolean(refusal(a, moving)) - Boolean(refusal(b, moving))).map((s) => {
            const no = refusal(s, moving);
            return {
              value: s.id, title: s.id, disabled: Boolean(no), warning: no ?? undefined,
              detail: s.id === moving.at.place ? tr('Another slot in this warehouse') : `${s.fillPct}% ${tr('full')} · ${fmtT(s.freeT)} ${tr('free')}`,
            };
          })}
        />
        <Box sx={{ ...infoSurface, px: 2, py: 1.25 }}>
          <Typography variant="caption" color="text.secondary" component="div">{tr('New slot')}</Typography>
          <Typography variant="subtitle1" aria-live="polite">{move.slot ? `${move.place} · ${move.slot}` : tr('Choose a free slot on the map')}</Typography>
          <Button size="small" onClick={() => reveal(mapRef)} sx={{ display: 'none', ml: -0.5, [BENCH_PHONE]: { display: 'inline-flex' } }}>{tr('Show on the map')}</Button>
        </Box>
        {needsApproval && (
          <Alert severity="warning">{fill(tr('{place} is {fill}% full, at or over the {limit}% limit, so {place} must approve this move.'), { place: move.place, fill: place.fillPct, limit: limitPct })}</Alert>
        )}
        <ReasonField value={move.reason} onChange={(reason) => setMove({ ...move, reason })} />
      </DecisionSection>
      <ActionFoot
        label={tr(needsApproval ? 'Propose move' : 'Move cargo')}
        onClick={submit}
        extraBlocker={blocker ? { label: tr('Not yet'), text: tr(blocker) } : undefined}
        secondary={{ label: tr('Cancel'), onClick: () => setMove(null) }}
      />
    </Stack>
  ) : lot ? (
    <Stack spacing={2.5} sx={{ flex: 1 }}>
      <LotHead lot={lot} tag={ageTag(lot, rules)} />
      <Rows rows={lotRows(lot)} />
      {lot.waiting && (
        <Alert severity="info" action={mayMove && <Button size="small" color="inherit" onClick={() => { p.settleCargoMove(lot.waiting.id, 'cancelled'); onDone(fill(tr('Move of {lot} cancelled'), { lot: lot.id })); }}>{tr('Cancel move')}</Button>}>
          {fill(tr('Move to {to} waits for {place} to approve it.'), { to: slotText(lot.waiting.to), place: lot.waiting.to.place })}
        </Alert>
      )}
      {history.length > 0 && (
        <Box>
          <Typography variant="subtitle2" component="h3" sx={{ mb: 1 }}>{tr('Earlier moves')}</Typography>
          <Stack spacing={1.5}>
            {history.map((m) => (
              <Box key={m.id}>
                <Typography variant="body2">{slotText(m.from)} → {slotText(m.to)}{m.status !== 'done' && ` · ${tr(m.status === 'denied' ? 'Denied' : 'Cancelled')}`}</Typography>
                <Typography variant="caption" color="text.secondary" component="div">{m.denyReason ?? m.reason} · {m.by} · {formatDateTime(m.at)}</Typography>
              </Box>
            ))}
          </Stack>
        </Box>
      )}
      {mayMove && !lot.waiting && <ActionFoot label={tr('Move cargo')} onClick={() => { setMove({ lotId: lot.id, place: lot.at.place, slot: null, reason: '' }); reveal(panelRef); }} />}
    </Stack>
  ) : (
    <Box>
      <Typography variant="h6" component="h2">{slot ? `${placeId} · ${slot}` : tr('No slot chosen')}</Typography>
      <Typography variant="body2" color="text.secondary">
        {!slot ? tr('Choose a slot on the map to see what is in it.') : BLOCKED_SLOTS[placeId]?.[slot] ? `${tr('Blocked')}: ${tr(BLOCKED_SLOTS[placeId][slot])}` : used[slot] ?? tr('This slot is free.')}
      </Typography>
    </Box>
  );

  return <Bench fill center={center} right={<Box ref={panelRef} sx={{ flex: 1, display: 'flex', flexDirection: 'column', scrollMarginTop: 88 }}>{right}</Box>} />;
}

// A move into a place at the fill limit, answered in Warehouse management > Approval needed.
export function CargoMoveRequest({ item, onDone }) {
  const p = usePort();
  const { role } = useRole();
  const [rules] = usePortRules();
  const [denying, setDenying] = useState(false);
  const [reason, setReason] = useState('');
  const { lot, m } = item;
  // The one who asks does not answer for the receiving shed.
  const ownRequest = role.id === 'warehouse-manager';
  return (
    <Stack spacing={2.5}>
      <LotHead lot={lot} tag={ageTag(lot, rules)} />
      <Alert severity="warning">{fill(tr('{place} was {fill}% full, at or over the {limit}% limit. Approve the move or deny it with a reason.'), { place: m.to.place, fill: m.fillAt, limit: m.limitPct })}</Alert>
      <Rows rows={[['Move to', slotText(m.to)], ...lotRows(lot), ['Reason', m.reason], ['Asked by', `${m.by} · ${formatDateTime(m.at)}`]]} />
      <ActionFoot
        label={tr('Approve move')}
        onClick={() => { p.settleCargoMove(m.id, 'done'); onDone(fill(tr('{lot} moved to {to}'), { lot: lot.id, to: slotText(m.to) })); }}
        extraBlocker={ownRequest ? { label: tr('Not yet'), text: fill(tr('The shed in-charge of {place} answers this move.'), { place: m.to.place }) } : undefined}
        secondary={ownRequest ? undefined : { label: tr('Deny'), onClick: () => { setReason(''); setDenying(true); } }}
      />
      <Dialog open={denying} onClose={() => setDenying(false)} fullWidth maxWidth="xs">
        <DialogTitle>{fill(tr('Deny the move of {lot}'), { lot: lot.id })}</DialogTitle>
        <DialogContent>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>{fill(tr('The lot stays at {from}.'), { from: slotText(lot.at) })}</Typography>
          <ReasonField value={reason} onChange={setReason} />
        </DialogContent>
        <DialogActions>
          <Button color="inherit" onClick={() => setDenying(false)}>{tr('Cancel')}</Button>
          <Button variant="contained" color="error" disabled={!reason.trim()} onClick={() => { p.settleCargoMove(m.id, 'denied', reason.trim()); setDenying(false); onDone(fill(tr('Move of {lot} denied. It stays at {from}'), { lot: lot.id, from: slotText(lot.at) })); }}>{tr('Deny move')}</Button>
        </DialogActions>
      </Dialog>
    </Stack>
  );
}
