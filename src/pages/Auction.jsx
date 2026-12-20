import { useMemo, useState } from 'react';
import { Button, Grid2 as Grid, Link, Stack, Tab, Tabs, TextField, Typography } from '@mui/material';
import { Link as RouterLink } from 'react-router-dom';
import { AssumptionNote, KpiCard, ReasonDialog, formatKg } from '../components/common';
import DataTable from '../components/DataTable';
import Label from '../components/Label';
import { usePort } from '../demo/PortStore';
import { ageTag, cargoLots } from '../demo/cargo';
import { usePortRules } from '../demo/portRules';
import { daysSince } from '../demo/format';
import { tr } from '../i18n/LanguageContext';
import { fill } from './operations/journeys';
import { slotText } from './WarehouseView';

const VIEWS = [['aging', 'Aging stock'], ['auction', 'Auction list'], ['destruction', 'Destruction list']];

// The "Aging and auction" tab of Warehousing (M2 Annex 24.12; product owner, 2026-12-19), so it has no page header of its
// own. A lot is tagged by its days in store, gets a notice, then goes on the auction or the destruction list. The
// auction itself is outside IBMS.
export default function Auction({ onDone }) {
  const p = usePort();
  const [rules] = usePortRules();
  const flagAt = Number(rules.agingFlag);
  const dueAt = Number(rules.agingRefer);
  const [view, setView] = useState('aging');
  const [asking, setAsking] = useState(null); // { kind, lot } while a dialog asks for the reason
  const [decision, setDecision] = useState('');

  const lots = useMemo(() => cargoLots(p.state).map((l) => ({ ...l, days: daysSince(l.arrivedAt), location: slotText(l.at) })).sort((a, b) => b.days - a.days), [p.state]);
  const rows = {
    aging: lots.filter((l) => l.days >= flagAt && !l.tags.auction && !l.tags.listed && !l.tags.destroyed),
    auction: lots.filter((l) => l.tags.auction && !l.tags.listed && !l.tags.destroyed),
    destruction: lots.filter((l) => l.tags.listed || l.tags.destroyed),
  };
  const due = rows.aging.filter((l) => l.days >= dueAt);

  const tag = (lot, tags, entry, text) => { p.tagCargo(lot, tags, entry); onDone(text); };
  const close = () => { setAsking(null); setDecision(''); };
  const askFor = (kind, lot) => { setDecision(''); setAsking({ kind, lot }); };
  const ASK = {
    auction: {
      title: 'Put {lot} on the auction list?', text: 'The lot gets the tag For auction. It stays in its slot and can still be moved.', confirm: 'Mark for auction',
      run: (lot, reason) => tag(lot, { auction: true }, `${lot.id} marked for auction: ${reason}`, fill(tr('{lot} marked for auction'), { lot: lot.id })),
    },
    undo: {
      title: 'Take {lot} off the auction list?', text: 'The lot goes back to Aging stock.', confirm: 'Take off the list',
      run: (lot, reason) => tag(lot, { auction: false }, `${lot.id} taken off the auction list: ${reason}`, fill(tr('{lot} taken off the auction list'), { lot: lot.id })),
    },
    destruction: {
      title: 'Add {lot} to the destruction list?', text: 'The lot leaves aging stock and waits to be recorded as destroyed.', confirm: 'Add to list',
      run: (lot, reason) => tag(lot, { listed: true }, `${lot.id} added to the destruction list: ${reason}`, fill(tr('{lot} added to the destruction list'), { lot: lot.id })),
    },
    destroy: {
      title: 'Record {lot} as destroyed?', text: 'Disposal is decided by Customs and the disposal committee. Record the goods leaving custody against that decision; they are removed from stock and the record stays in this list.', confirm: 'Record as destroyed', color: 'error',
      run: (lot, reason) => tag(lot, { destroyed: { place: lot.at.place, kg: lot.kg }, decision: decision.trim() }, `${lot.id} recorded as destroyed against ${decision.trim()}: ${reason}`, fill(tr('{lot} recorded as destroyed'), { lot: lot.id })),
    },
  };
  const ask = asking && ASK[asking.kind];

  const action = (label, onClick, props) => <Button size="small" variant="outlined" color="inherit" onClick={onClick} sx={{ whiteSpace: 'nowrap' }} {...props}>{tr(label)}</Button>;
  const columns = [
    { key: 'id', label: 'Lot', render: (l) => <><Typography variant="subtitle2">{l.id}</Typography><Typography variant="caption" color="text.secondary">{l.manifest}</Typography></> },
    { key: 'goods', label: 'Goods', render: (l) => <>{l.goods}<Typography variant="caption" color="text.secondary" component="div">{formatKg(l.kg)}</Typography></> },
    { key: 'location', label: 'Location', render: (l) => (l.tags.destroyed ? tr('Removed from stock') : <Link component={RouterLink} to={`/warehousing?view=map&lot=${encodeURIComponent(l.id)}`} aria-label={`${l.location}. ${tr('Show on the map')}`}>{l.location}</Link>) },
    { key: 'days', label: 'In store', render: (l) => `${l.days} ${tr(l.days === 1 ? 'day' : 'days')}` },
    { key: 'tag', label: 'Tag', render: (l) => { const x = ageTag(l, rules); return x && <Label color={x.color}>{tr(x.word)}</Label>; } },
    ...(view === 'aging' ? [{ key: 'notice', label: 'Auction notice', render: (l) => (l.tags.notice ? <Label color="success">{tr('Sent')}</Label> : l.days >= dueAt ? <Label color="error">{tr('Due')}</Label> : <Label>{tr('Not due')}</Label>) }] : []),
    {
      key: 'actions', label: '', render: (l) => (
        // The next step comes first; the buttons stack when the table is narrow, so it never scrolls sideways.
        <Stack direction="row" spacing={1} useFlexGap flexWrap="wrap" justifyContent="flex-end">
          {view === 'aging' && l.days >= dueAt && (l.tags.notice
            ? action('Mark for auction', () => askFor('auction', l), { color: 'primary' })
            : action('Send notice', () => tag(l, { notice: true }, `Auction notice sent for ${l.id}`, fill(tr('Auction notice sent for {lot}'), { lot: l.id })), { color: 'primary' }))}
          {view === 'auction' && action('Take off the list', () => askFor('undo', l))}
          {view !== 'destruction' && action('Add to destruction list', () => askFor('destruction', l))}
          {view === 'destruction' && (l.tags.destroyed
            ? <Typography variant="caption" color="text.secondary">{l.tags.decision}</Typography>
            : action('Record as destroyed', () => askFor('destroy', l), { color: 'error' }))}
        </Stack>
      ),
    },
  ];

  return (
    <>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>{fill(tr('Goods in store are tagged Aging after {flag} days and Auction due after {due} days. Port setup holds both limits.'), { flag: flagAt, due: dueAt })}</Typography>
      <AssumptionNote code="F28" sx={{ mb: 3 }}>{tr("The minutes don't state the auction-list age. Here the notice is due at two months.")}</AssumptionNote>
      <Grid container spacing={3} sx={{ mb: 3 }}>
        <Grid size={{ xs: 12, sm: 4 }}><KpiCard title="Aging" value={rows.aging.length - due.length} color="warning" /></Grid>
        <Grid size={{ xs: 12, sm: 4 }}><KpiCard title="Auction due" value={due.length} color="error" /></Grid>
        <Grid size={{ xs: 12, sm: 4 }}><KpiCard title="On the auction list" value={rows.auction.length} color="error" /></Grid>
      </Grid>
      <Tabs value={view} onChange={(_, v) => { setView(v); close(); }} aria-label={tr('Aging and auction')} variant="scrollable" allowScrollButtonsMobile sx={{ mb: 3 }}>
        {VIEWS.map(([value, label]) => <Tab key={value} value={value} label={`${tr(label)} (${rows[value].length})`} />)}
      </Tabs>
      <DataTable key={view} rows={rows[view]} columns={columns} searchKeys={['id', 'goods', 'manifest', 'location']} searchPlaceholder="Search lot, goods or manifest" rowKey={(l) => l.id} />
      {/* The form is inline, so the lists stay clickable. The key clears a typed reason when the lot changes. */}
      <ReasonDialog
        key={asking ? `${asking.kind}-${asking.lot.id}` : 'closed'}
        open={Boolean(ask)}
        title={ask ? fill(tr(ask.title), { lot: asking.lot.id }) : ''}
        description={ask ? tr(ask.text) : ''}
        confirmLabel={ask ? tr(ask.confirm) : ''}
        confirmColor={ask?.color}
        extra={asking?.kind === 'destroy' && <TextField fullWidth required label={tr('Disposal decision reference')} placeholder="DC-BEN-2026-014" value={decision} onChange={(e) => setDecision(e.target.value)} helperText={tr('Recorded by the revenue desk from the committee minutes')} sx={{ mb: 2 }} />}
        canConfirm={asking?.kind !== 'destroy' || Boolean(decision.trim())}
        onClose={close}
        onConfirm={(reason) => { ask.run(asking.lot, reason); close(); }}
      />
    </>
  );
}
