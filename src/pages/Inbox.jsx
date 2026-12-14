import { createContext, useContext, useState } from 'react';
import { Alert, Box, Button, Card, Dialog, DialogActions, DialogContent, DialogTitle, MenuItem, Stack, TextField, Typography } from '@mui/material';
import { Link as RouterLink } from 'react-router-dom';
import { EmptyState, PageHeader, SearchField } from '../components/common';
import Label from '../components/Label';
import { usePort, useStoredState } from '../demo/PortStore';
import { useRole } from '../RoleContext';
import SignAndConfirm from '../demo/SignaturePad';
import { useTypedPlates } from '../demo/typedPlates';
import { escalation, refuseSelfApproval } from '../demo/inbox';
import { usePortRules } from '../demo/portRules';
import { MISSING_PAYMENTS } from '../data/finance';
import { formatBDT, formatDateTime } from '../demo/format';
import { CameraStill, Confirmation, Plate, ReasonField, SectionTitle, SourceMarker, StatusPill } from '../demo/ui';
import { useT, tr } from '../i18n/LanguageContext';

// M-13: every approval and request in one inbox. The maker never sees Approve or Reject, the super admin included.

// The maker sees why they cannot approve; trying anyway is refused and recorded in the audit trail (AU-2).
function SelfRefusal({ text, onTry }) {
  const [tried, setTried] = useState(false);
  return (
    <Stack direction="row" spacing={1.5} alignItems="center" flexWrap="wrap" useFlexGap sx={{ mt: 1 }}>
      <Typography variant="body2" color="text.secondary" sx={{ flex: 1 }}>{tried ? tr('Refused: you cannot approve your own request. The attempt is recorded in the audit log.') : text}</Typography>
      {!tried && <Button size="small" variant="outlined" color="inherit" onClick={() => { onTry(); setTried(true); }}>{tr('Approve')}</Button>}
    </Stack>
  );
}

// XC-7: past its time limit, or at night, the item goes to the night delegate set in Port setup.
function Escalated({ since, rule }) {
  const e = escalation(since, rule);
  if (!e) return null;
  return <Label color="warning">{tr('Escalated to')} {e.delegate} · {tr(e.why)}</Label>;
}

function CorrectionItem({ c, onDone }) {
  const p = usePort();
  const [remarks, setRemarks] = useState('');
  const [signing, setSigning] = useState(false);
  const [signature, setSignature] = useState(null);
  const [signatures, setSignatures] = useStoredState('approvalSignatures', NO_MAP);
  const signed = signatures[c.id];
  const mine = c.by === p.actor.name;
  return (
    <Card variant="outlined" sx={{ p: 2.5 }}>
      <Stack direction="row" spacing={1.5} alignItems="center" flexWrap="wrap" sx={{ mb: 1 }}>
        <Typography variant="subtitle1">Correction on {c.record}</Typography>
        <StatusPill word={c.decision ? (c.decision.approve ? 'Approved' : 'Rejected') : mine ? 'Sent for approval' : 'Waiting approval'} />
      </Stack>
      <Box sx={{ display: 'grid', gap: 1.5, gridTemplateColumns: { xs: '1fr', sm: 'repeat(3, minmax(0,1fr))' }, mb: 1.5 }}>
        <Box><Typography variant="caption" color="text.secondary">{tr("Field")}</Typography><Typography variant="body2">{c.field}</Typography></Box>
        <Box><Typography variant="caption" color="text.secondary">{tr("Value now")}</Typography><Typography variant="body2">{c.from}</Typography></Box>
        <Box><Typography variant="caption" color="text.secondary">{tr("Value asked for")}</Typography><Typography variant="body2" fontWeight={600}>{c.to}</Typography></Box>
      </Box>
      <Typography variant="body2">Reason: {c.reason}</Typography>
      <Typography variant="caption" color="text.secondary">Asked by {c.by}, {c.role} · {formatDateTime(c.at)}</Typography>
      {c.decision && <Typography variant="body2" sx={{ mt: 1 }}>{c.decision.approve ? 'Approved' : 'Rejected'} by {c.decision.by}, {formatDateTime(c.decision.at)}{c.decision.remarks ? `: ${c.decision.remarks}` : ''}. Both values are kept on the record.</Typography>}
      {signed && (
        <Stack direction="row" spacing={2} alignItems="center" sx={{ mt: 1 }}>
          <Box component="img" src={signed.image} alt={`Signature of ${c.decision?.by ?? 'the approver'}`} sx={{ height: 40, border: 1, borderColor: 'divider', borderRadius: 0.5, bgcolor: 'background.neutral' }} />
          <Typography variant="caption" color="text.secondary">Signed on the device · second sign-in factor confirmed · {formatDateTime(signed.at)}</Typography>
        </Stack>
      )}
      {!c.decision && mine && <SelfRefusal text={tr("You asked for this change, so someone else decides it. It does not apply until approved.")} onTry={() => refuseSelfApproval(p, `the correction on ${c.record}`, c.record)} />}
      {!c.decision && !mine && (
        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5} sx={{ mt: 1.5 }}>
          <TextField size="small" label={tr("Remarks (required to reject)")} value={remarks} onChange={(e) => setRemarks(e.target.value)} sx={{ flex: 1 }} />
          <Button variant="contained" onClick={() => setSigning(true)} disabled={signing}>{tr("Approve correction")}</Button>
          <Button color="error" variant="outlined" disabled={!remarks.trim()} onClick={() => { p.decideCorrection(c.id, false, remarks.trim()); onDone('Correction rejected'); }}>{tr("Reject correction")}</Button>
        </Stack>
      )}
      {!c.decision && !mine && signing && (
        <Stack spacing={1.5} sx={{ mt: 2, p: 2, border: 1, borderColor: 'divider', borderRadius: 1 }}>
          <Typography variant="subtitle2">{tr("Sign to approve")}</Typography>
          <SignAndConfirm person={p.actor.name} onChange={setSignature} />
          <Stack direction="row" spacing={1.5} justifyContent="flex-end" alignItems="center">
            {!signature && <Typography variant="caption" color="text.secondary" role="status" sx={{ flex: 1 }}>{tr("Sign and enter the six-digit code to approve.")}</Typography>}
            <Button variant="outlined" color="inherit" onClick={() => setSigning(false)}>{tr("Cancel")}</Button>
            <Button variant="contained" disabled={!signature} onClick={() => { setSignatures((all) => ({ ...all, [c.id]: { ...signature, at: new Date().toISOString() } })); p.decideCorrection(c.id, true, remarks.trim()); onDone('Correction approved and signed'); }}>{tr("Sign and approve")}</Button>
          </Stack>
        </Stack>
      )}
    </Card>
  );
}

const NO_MAP = {};
const NO_LIST = [];

// Rules that allow an override with a reason, and acts that never do (M-13, Table 59).
const OVERRIDABLE = ['Storage rule for a place', 'Holding-area call time', 'Aging limit for a lot', 'Weighbridge queue order'];
// PI-2: overrides that carry real consequence (money, custody time) need the port in-charge, not a supervisor.
const IN_CHARGE_LEVEL = ['Aging limit for a lot', 'Holding-area call time'];
const IN_CHARGE_ROLES = ['port-incharge', 'super-admin', 'platform-admin'];
const NEVER = ["Customs' release or exit note", 'A paid status', 'A locked load', 'An Exit Pass', 'An active hold', 'An approved correction'];

// Tariff orders waiting for the head-office approver (HO-1, Annex 8.2): every amount, what changes against the
// order in force, the legal reference and effective date. The person who sent the order cannot approve it.
// The day's plates typed by hand at the exit lanes (SV-8): camera still, typed plate, reason, operator and time.
// The supervisor marks each reviewed or a mismatch with a reason; a mismatch is flagged to the port in-charge.
function TypedPlateReview({ onDone }) {
  const { list, review } = useTypedPlates();
  const pick = usePick();
  const [mismatchFor, setMismatchFor] = useState(null);
  const [why, setWhy] = useState('');
  const today = pick(list, (e) => `typed:${e.id}`);
  if (!today.length) return null;
  return (
    <Card sx={{ p: 3 }}>
      <SectionTitle>{tr('Plates typed by hand at the exit lanes today')}</SectionTitle>
      <Stack spacing={2}>
        {today.map((e) => (
          <Stack key={e.id} direction={{ xs: 'column', md: 'row' }} spacing={2} sx={{ pb: 2, borderBottom: 1, borderColor: 'divider' }}>
            <Box sx={{ width: { md: 260 }, flexShrink: 0 }}><CameraStill lane={e.lane} read={null} expected={e.plate} label={e.still} /></Box>
            <Box sx={{ flex: 1, minWidth: 0 }}>
              <Typography variant="body2">{tr('Typed')} <Plate>{e.typed}</Plate> · {tr('expected')} <Plate>{e.plate}</Plate></Typography>
              <Typography variant="body2" color="text.secondary">{e.reason} · {e.operator}, {formatDateTime(e.at)} · {e.still}</Typography>
              {e.review ? (
                <Typography variant="body2" sx={{ mt: 1 }}>{e.review.mismatch ? `${tr('Mismatch')}: ${e.review.reason}. ${tr('Flagged to the port in-charge.')}` : tr('Reviewed')} · {e.review.by}</Typography>
              ) : mismatchFor === e.id ? (
                <Stack spacing={1.5} sx={{ mt: 1 }}>
                  <ReasonField value={why} onChange={setWhy} helper="For example: the camera still shows a different last digit." />
                  <Stack direction="row" spacing={1}>
                    <Button size="small" variant="outlined" color="inherit" onClick={() => setMismatchFor(null)}>{tr('Cancel')}</Button>
                    <Button size="small" variant="contained" color="error" disabled={!why.trim()} onClick={() => { review(e.id, true, why.trim()); setMismatchFor(null); setWhy(''); onDone('Mismatch flagged to the port in-charge'); }}>{tr('Flag mismatch')}</Button>
                  </Stack>
                </Stack>
              ) : (
                <Stack direction="row" spacing={1} sx={{ mt: 1 }}>
                  <Button size="small" variant="outlined" color="inherit" onClick={() => { review(e.id, false); onDone('Marked reviewed'); }}>{tr('Mark reviewed')}</Button>
                  <Button size="small" variant="outlined" color="error" onClick={() => { setMismatchFor(e.id); setWhy(''); }}>{tr('Mismatch')}</Button>
                </Stack>
              )}
            </Box>
          </Stack>
        ))}
      </Stack>
    </Card>
  );
}

function TariffApprovals({ onDone }) {
  const p = usePort();
  const orders = usePick()(p.state.tariffOrders ?? NO_LIST, (o) => `tariff:${o.ref}`);
  const [remarks, setRemarks] = useState({});
  if (!orders.length) return null;
  const decide = (o, approve) => {
    p.setStored('tariffOrders', NO_LIST, (l) => l.map((x) => (x.ref === o.ref ? { ...x, status: approve ? 'Approved' : 'Rejected', approval: { approve, by: p.actor.name, at: new Date().toISOString(), remarks: remarks[o.ref]?.trim() ?? '' } } : x)));
    p.logEvent(`Tariff order ${o.ref} ${approve ? `approved, in force from ${o.effective}` : `rejected: ${remarks[o.ref]?.trim()}`}. Sent by ${o.sentBy}.`, o.ref);
    onDone(approve ? `${o.ref} approved. It comes into force on ${o.effective}` : `${o.ref} rejected and sent back`);
  };
  return (
    <Card sx={{ p: 3 }}>
      <SectionTitle>{tr('Tariff orders to approve')}</SectionTitle>
      <Stack spacing={3}>
        {orders.map((o) => {
          const mine = o.sentBy === p.actor.name;
          return (
            <Box key={o.ref}>
              <Stack direction="row" spacing={1.5} alignItems="center" flexWrap="wrap" useFlexGap>
                <Typography variant="subtitle1">{o.ref}</Typography>
                <StatusPill word="Waiting approval" />
              </Stack>
              <Typography variant="body2" color="text.secondary">{o.legalRef} · effective {o.effective} · billing at {o.ports.join(', ')} · sent by {o.sentBy}</Typography>
              <Box sx={{ display: 'grid', gap: 0.75, mt: 1.5, gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, minmax(0,1fr))' } }}>
                {Object.entries(o.rates).map(([k, r]) => {
                  const before = p.tariff.rates[k]?.rate;
                  const changed = before !== r.rate;
                  return <Typography key={k} variant="body2" fontWeight={changed ? 600 : 400}>{r.what}: {formatBDT(r.rate)} per {r.unit}{changed ? ` (in force: ${before == null ? 'no rate' : formatBDT(before)})` : ''}</Typography>;
                })}
              </Box>
              <Typography variant="caption" color="text.secondary" component="div" sx={{ mt: 1 }}>{tr('Changed amounts are in bold. Entered by hand from the order; no source document was read.')}</Typography>
              {mine ? (
                <Box sx={{ mt: 1.5 }}><SelfRefusal text={tr('You sent this order, so a different head-office approver decides it.')} onTry={() => refuseSelfApproval(p, `tariff order ${o.ref}`, o.ref)} /></Box>
              ) : (
                <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5} sx={{ mt: 1.5 }}>
                  <TextField size="small" label={tr('Remarks (required to reject)')} value={remarks[o.ref] ?? ''} onChange={(e) => setRemarks({ ...remarks, [o.ref]: e.target.value })} sx={{ flex: 1 }} />
                  <Button variant="contained" onClick={() => decide(o, true)}>{tr('Approve order')}</Button>
                  <Button variant="outlined" color="error" disabled={!remarks[o.ref]?.trim()} onClick={() => decide(o, false)}>{tr('Reject order')}</Button>
                </Stack>
              )}
            </Box>
          );
        })}
      </Stack>
    </Card>
  );
}

// The request form shows only under "Needs my approval"; the requests themselves follow the filter.
function OverrideRequests({ onDone, showForm }) {
  const p = usePort();
  const { role } = useRole();
  const requests = usePick()(p.state.overrideRequests ?? NO_LIST, (o) => `override:${o.id}`);
  const [rule, setRule] = useState(OVERRIDABLE[0]);
  const [record, setRecord] = useState('');
  const [reason, setReason] = useState('');
  const save = (update) => p.setStored('overrideRequests', NO_LIST, update);
  const never = NEVER.includes(rule);
  const why = never ? `${rule} never allows an override. Ask the body that owns it instead.` : !record.trim() ? 'Name the record or place.' : !reason.trim() ? 'Give the reason.' : '';
  const raise = () => {
    save((l) => [{ id: `OVR-${l.length + 101}`, rule, record: record.trim(), reason: reason.trim(), by: p.actor.name, role: p.actor.role, at: new Date().toISOString(), decision: null }, ...l]);
    p.logEvent(`Override requested on ${record.trim()} (${rule}): ${reason.trim()}`, record.trim());
    setRecord(''); setReason('');
    onDone('Override requested; a second person decides it');
  };
  const decide = (o, approve) => {
    save((l) => l.map((x) => (x.id === o.id ? { ...x, decision: { approve, by: p.actor.name, at: new Date().toISOString() } } : x)));
    p.logEvent(`Override on ${o.record} (${o.rule}) ${approve ? 'approved' : 'rejected'} by ${p.actor.name}, ${p.actor.role}. ${o.by} is told`, o.record);
    onDone(`Override ${approve ? 'approved' : 'rejected'}`);
  };
  if (!showForm && !requests.length) return null;
  return (
    <Card sx={{ p: 3 }}>
      <SectionTitle>{tr("Overrides")}</SectionTitle>
      {showForm && (<>
      <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr', md: 'repeat(2, minmax(0,1fr))' } }}>
        <TextField select label={tr("Rule to override")} value={rule} onChange={(e) => setRule(e.target.value)}>
          {OVERRIDABLE.map((r) => <MenuItem key={r} value={r}>{tr(r)}</MenuItem>)}
          <MenuItem disabled divider sx={{ typography: 'caption' }}>{tr("Never overridable")}</MenuItem>
          {NEVER.map((r) => <MenuItem key={r} value={r}>{tr(r)}</MenuItem>)}
        </TextField>
        <TextField label={tr("Record or place")} placeholder="Shed 31 · Bay 2" value={record} onChange={(e) => setRecord(e.target.value)} disabled={never} />
      </Box>
      {never ? <Alert severity="error" variant="outlined" sx={{ mt: 2 }}>{rule} never allows an override in IBMS, for any role. Customs, the provider or the approver who owns it must act.</Alert> : <Box sx={{ mt: 2 }}><ReasonField value={reason} onChange={setReason} /></Box>}
      <Stack direction="row" spacing={1.5} justifyContent="flex-end" alignItems="center" sx={{ mt: 2 }}>
        {why && !never && <Typography variant="caption" color="text.secondary" role="status" sx={{ flex: 1 }}>{tr(why)}</Typography>}
        <Button variant="contained" disabled={Boolean(why)} onClick={raise}>{tr("Request override")}</Button>
      </Stack>
      </>)}
      {requests.length > 0 && (
        <Stack spacing={1.5} sx={{ mt: showForm ? 3 : 0 }}>
          {requests.map((o) => (
            <Stack key={o.id} direction={{ xs: 'column', sm: 'row' }} spacing={1.5} alignItems={{ sm: 'center' }} sx={{ pt: 1.5, borderTop: 1, borderColor: 'divider' }}>
              <Box sx={{ flex: 1 }}>
                <Typography variant="body2">{o.rule} on {o.record}: {o.reason}{IN_CHARGE_LEVEL.includes(o.rule) ? ` · ${tr('port in-charge decides')}` : ''}</Typography>
                <Typography variant="caption" color="text.secondary">Asked by {o.by}, {formatDateTime(o.at)}{o.decision ? ` · ${o.decision.approve ? 'approved' : 'rejected'} by ${o.decision.by}` : ''}</Typography>
              </Box>
              {o.decision ? <StatusPill word={o.decision.approve ? 'Approved' : 'Rejected'} />
                : o.by === p.actor.name ? <SelfRefusal text={tr("You asked, so someone else decides")} onTry={() => refuseSelfApproval(p, `the override on ${o.record}`, o.record)} />
                  : IN_CHARGE_LEVEL.includes(o.rule) && !IN_CHARGE_ROLES.includes(role.id) ? <Typography variant="caption" color="text.secondary">{tr('Needs the port in-charge')}</Typography>
                  : <Stack direction="row" spacing={1}><Button size="small" variant="contained" onClick={() => decide(o, true)}>{tr("Approve")}</Button><Button size="small" variant="outlined" color="error" onClick={() => decide(o, false)}>{tr("Reject")}</Button></Stack>}
            </Stack>
          ))}
        </Stack>
      )}
    </Card>
  );
}

// Reconciliation: outage exceptions, values keyed while BNSW was down, and payments that did not arrive.
function Reconciliation() {
  const p = usePort();
  const pick = usePick();
  const cases = pick(p.state.outageCases ?? NO_LIST, (c) => `case:${c.id}`);
  const keyed = pick(p.state.boes, (b) => `keyed:${b.id}`);
  const payments = pick(MISSING_PAYMENTS, (m) => `payment:${m.id}`);
  return (
    <>
      {cases.length > 0 && (
        <Card sx={{ p: 3 }}>
          <SectionTitle>{tr("After the manual procedure")}</SectionTitle>
          <Stack spacing={1.5}>{cases.map((c) => (
            <Stack key={c.id} direction="row" spacing={1.5} alignItems="center" flexWrap="wrap" useFlexGap>
              <Label color={c.cls === 'E' || c.cls === 'D' ? 'error' : c.cls === 'C' ? 'warning' : 'info'}>Class {c.cls}</Label>
              <Typography variant="body2" sx={{ flex: 1 }}>{c.text} · {c.owner}, due {formatDateTime(c.deadline)}</Typography>
              {c.referred ? <Label color="success">{tr("With owner")}</Label> : <Button size="small" variant="outlined" color="inherit" component={RouterLink} to="/back-entry">{tr("Open")}</Button>}
            </Stack>
          ))}</Stack>
        </Card>
      )}
      {keyed.length > 0 && (
        <Card sx={{ p: 3 }}>
          <SectionTitle>{tr("Keyed while BNSW was down")}</SectionTitle>
          <Stack spacing={1.5}>{keyed.map((b) => (
            <Stack key={b.id} direction="row" spacing={1.5} alignItems="center" flexWrap="wrap" useFlexGap>
              <Typography variant="body2" sx={{ flex: 1 }}>Bill of Entry {b.reg} for {b.manifest}{b.release?.ref ? `, release ${b.release.ref}` : ''}: checked against BNSW when it returns</Typography>
              <SourceMarker source={b.release?.source === "Keyed from Customs' reference" ? b.release.source : b.source} />
            </Stack>
          ))}</Stack>
        </Card>
      )}
      {payments.length > 0 && (
      <Card sx={{ p: 3 }}>
        <SectionTitle>{tr("Payments that did not arrive")}</SectionTitle>
        <Stack spacing={1.5}>{payments.map((m) => (
          <Stack key={m.id} direction="row" spacing={1.5} alignItems="center" flexWrap="wrap" useFlexGap>
            <Typography variant="body2" sx={{ flex: 1 }}>{m.id}: payment ID {m.paymentId}, {m.provider}, open since {m.since}. {m.status}.</Typography>
            <Button size="small" variant="outlined" color="inherit" component={RouterLink} to="/billing">{tr("Open")}</Button>
          </Stack>
        ))}</Stack>
      </Card>
      )}
    </>
  );
}

// Alerts the person subscribed to, newest first; unread ones are marked (acceptance story: "newest first, marked unread").
const ALERT_TYPES = ['Weight over tolerance', 'Hold placed or lifted', 'Link to NDC down', 'Class E exception', 'Lot referred for aging'];
const SEED_ALERTS = [
  { id: 'AL-5', type: 'Hold placed or lifted', text: 'Customs hold placed on manifest 2026/601/08852: sample for lab test', at: new Date(Date.now() - 25 * 60000).toISOString(), read: false },
  { id: 'AL-4', type: 'Weight over tolerance', text: 'WB 11 C 4420 weighed 3.8% over its declared weight', at: new Date(Date.now() - 2.2 * 3600000).toISOString(), read: false },
  { id: 'AL-3', type: 'Lot referred for aging', text: 'LOT-3374 (truck tyres) passed 60 days and is referred to the port in-charge', at: new Date(Date.now() - 6 * 3600000).toISOString(), read: true },
  { id: 'AL-2', type: 'Link to NDC down', text: 'Link 2 to NDC Agargaon dropped for 4 minutes; link 1 carried the traffic', at: new Date(Date.now() - 26 * 3600000).toISOString(), read: true },
];

function Alerts() {
  const [alerts, setAlerts] = useStoredState('inboxAlerts', SEED_ALERTS);
  const shown = usePick()(alerts, (a) => `alert:${a.id}`);
  if (!shown.length) return null;
  return (
      <Card sx={{ p: 3 }}>
        <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 2 }}>
          <SectionTitle>{tr("Alerts")}</SectionTitle>
          <Button size="small" color="inherit" disabled={!shown.some((a) => !a.read)} onClick={() => setAlerts((l) => l.map((a) => ({ ...a, read: true })))}>{tr("Mark all as read")}</Button>
        </Stack>
        <Stack spacing={1}>{shown.map((a) => (
          <Stack key={a.id} direction="row" spacing={1.5} alignItems="center" sx={{ p: 1.5, borderRadius: 1, bgcolor: a.read ? 'transparent' : 'background.neutral' }}>
            <Box sx={{ width: 8, height: 8, borderRadius: '50%', flexShrink: 0, bgcolor: a.read ? 'transparent' : 'primary.main' }} aria-hidden />
            <Box sx={{ flex: 1 }}>
              <Typography variant="body2" fontWeight={a.read ? 400 : 600}>{a.text}</Typography>
              <Typography variant="caption" color="text.secondary">{a.type} · {formatDateTime(a.at)}{a.read ? '' : ' · unread'}</Typography>
            </Box>
            {!a.read && <Button size="small" color="inherit" onClick={() => setAlerts((l) => l.map((x) => (x.id === a.id ? { ...x, read: true } : x)))}>{tr("Mark read")}</Button>}
          </Stack>
        ))}</Stack>
      </Card>
  );
}

// The alert types a person follows, opened from the page header.
function AlertsYouFollow({ open, onClose }) {
  const [subs, setSubs] = useStoredState('alertSubscriptions', ALERT_TYPES);
  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="sm">
      <DialogTitle>{tr('Alerts you follow')}</DialogTitle>
      <DialogContent>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>{tr('Only the types you follow appear in your Inbox.')}</Typography>
        <Stack direction="row" flexWrap="wrap" gap={1}>
          {ALERT_TYPES.map((tp) => {
            const on = subs.includes(tp);
            return <Button key={tp} size="small" variant={on ? 'contained' : 'outlined'} color={on ? 'primary' : 'inherit'} aria-pressed={on} onClick={() => setSubs((l) => (on ? l.filter((x) => x !== tp) : [...l, tp]))}>{tr(tp)}</Button>;
          })}
        </Stack>
      </DialogContent>
      <DialogActions><Button variant="contained" onClick={onClose}>{tr('Done')}</Button></DialogActions>
    </Dialog>
  );
}

// The chips, counts and filters all read one list of the Inbox's items. Each section keeps its own cards and asks
// `pick` which of its records the current filter shows, in the chosen order.
const CHIPS = ['All', 'Needs my approval', 'Needs attention', 'Alert', 'Reconciliation', 'Decided'];
const WAITED = [['Any time', 0], ['Over 1 hour', 1], ['Over 1 day', 24], ['Over 1 week', 168]];
const SORTS = ['Waiting longest first', 'Newest first'];
// Search spans the row on phones, where the four dropdowns sit two by two.
const FILTER_GRID_SX = { display: 'grid', gap: 2, gridTemplateColumns: { xs: 'repeat(2, minmax(0, 1fr))', md: '2fr repeat(3, minmax(0, 1fr)) minmax(0, 1.4fr)' } };
const SHRUNK_SELECT = { select: { displayEmpty: true }, inputLabel: { shrink: true } };

const PickContext = createContext((list) => list);
const usePick = () => useContext(PickContext);

const hoursSince = (at) => (Date.now() - new Date(at).getTime()) / 3600000;
const isKeyed = (b) => b.source === 'Keyed by the agency' || b.release?.source === "Keyed from Customs' reference";

// One line per item: `chip` is where it belongs, `at` when it started waiting, `overdue` when a time limit has passed.
function useInboxItems() {
  const p = usePort();
  const { list: typed } = useTypedPlates();
  const [rules] = usePortRules();
  const [alerts] = useStoredState('inboxAlerts', SEED_ALERTS);
  const [subs] = useStoredState('alertSubscriptions', ALERT_TYPES);
  const s = p.state;
  const limit = (act) => rules.approvals.find((a) => a.act.startsWith(act));
  const pastLimit = (at, rule) => Boolean(rule && at && hoursSince(at) > Number(rule.hours));
  const today = new Date().toDateString();
  return [
    ...s.corrections.map((c) => ({ key: `cor:${c.id}`, chip: c.decision ? 'Decided' : 'Needs my approval', type: 'Correction', by: c.by, at: c.at, text: [c.record, c.field, c.reason] })),
    ...(s.tariffOrders ?? NO_LIST).filter((o) => o.status === 'Waiting for approval').map((o) => ({ key: `tariff:${o.ref}`, chip: 'Needs my approval', type: 'Tariff order', by: o.sentBy, at: o.sentAt, text: [o.ref, o.legalRef] })),
    ...(s.overrideRequests ?? NO_LIST).map((o) => ({ key: `override:${o.id}`, chip: o.decision ? 'Decided' : 'Needs my approval', type: 'Override', by: o.by, at: o.at, text: [o.rule, o.record, o.reason] })),
    ...typed.filter((e) => new Date(e.at).toDateString() === today).map((e) => ({ key: `typed:${e.id}`, chip: e.review ? 'Decided' : 'Needs attention', type: 'Plate typed by hand', by: e.operator, at: e.at, text: [e.typed, e.plate, e.reason] })),
    ...s.passes.filter((x) => p.passStatus(x) === 'Waiting approval').map((x) => {
      const at = x.approvals.shed?.at ?? x.validDay;
      return { key: `pass:${x.id}`, chip: 'Needs attention', type: 'Exit Pass', at, overdue: pastLimit(at, limit(x.approvals.aro ? 'Exit Pass' : 'Load lock')), text: [x.id, x.plate] };
    }),
    ...s.truckChanges.filter((tc) => !tc.done).map((tc) => ({ key: `change:${tc.id}`, chip: 'Needs attention', type: 'Truck change', at: tc.at, overdue: pastLimit(tc.at, limit('Truck change')), text: [tc.from, tc.to, tc.pass] })),
    ...s.visits.filter((v) => v.weigh?.overTolerance && !v.weigh.inspection).map((v) => ({ key: `flag:${v.id}`, chip: 'Needs attention', type: 'Weight over tolerance', at: v.weigh.at, text: [v.plate] })),
    ...s.visits.filter((v) => v.late && v.gateIn).map((v) => ({ key: `late:${v.id}`, chip: 'Needs attention', type: 'Manifest not yet available', at: v.gateIn.at, text: [v.plate, v.carPassManifest] })),
    ...(s.outageCases ?? NO_LIST).filter((c) => c.cls !== 'A').map((c) => ({ key: `case:${c.id}`, chip: 'Reconciliation', type: 'Back-entry exception', overdue: !c.referred && new Date(c.deadline) < new Date(), text: [c.text, c.owner] })),
    ...s.boes.filter(isKeyed).map((b) => ({ key: `keyed:${b.id}`, chip: 'Reconciliation', type: 'Keyed while BNSW was down', at: b.recordedAt, text: [b.reg, b.manifest, b.release?.ref] })),
    ...MISSING_PAYMENTS.map((m) => ({ key: `payment:${m.id}`, chip: 'Reconciliation', type: 'Payment not received', at: m.at, text: [m.id, m.paymentId, m.provider] })),
    ...alerts.filter((a) => subs.includes(a.type)).map((a) => ({ key: `alert:${a.id}`, chip: 'Alert', type: a.type, at: a.at, text: [a.text] })),
  ];
}

const matchesSearch = (item, q) => !q || [...item.text, item.type, item.by].filter(Boolean).join(' ').toLowerCase().includes(q.toLowerCase());

// Items with no start time (back-entry cases) go last in either order.
const sortItems = (list, sort) => [...list].sort((a, b) => {
  if (!a.at || !b.at) return Number(!a.at) - Number(!b.at);
  const diff = new Date(a.at) - new Date(b.at);
  return sort === SORTS[0] ? diff : -diff;
});

const uniqueSorted = (values) => [...new Set(values.filter(Boolean))].sort();

// A filter chip with its count; the selected one is filled.
function CountChip({ label, count, selected, onClick }) {
  return (
    <Button
      onClick={onClick}
      aria-pressed={selected}
      color="inherit"
      variant={selected ? 'contained' : 'outlined'}
      endIcon={<Label color={selected ? 'default' : 'success'} sx={selected ? { color: 'inherit' } : undefined}>{count}</Label>}
      sx={{ borderRadius: 99, borderColor: 'divider', ...(selected && { bgcolor: 'text.primary', color: 'background.paper', '&:hover': { bgcolor: 'text.primary' } }) }}
    >
      {label}
    </Button>
  );
}

export default function Inbox() {
  const p = usePort();
  const t = useT();
  const [rules] = usePortRules();
  const [msg, setMsg] = useState('');
  const [chip, setChip] = useState('All');
  const [q, setQ] = useState('');
  const [type, setType] = useState('');
  const [by, setBy] = useState('');
  const [waited, setWaited] = useState(0);
  const [sort, setSort] = useState(SORTS[0]);
  const [following, setFollowing] = useState(false);
  const items = useInboxItems();

  const filtered = items.filter((it) => (!type || it.type === type) && (!by || it.by === by) && (!waited || (it.at && hoursSince(it.at) >= waited)) && matchesSearch(it, q.trim()));
  const counts = Object.fromEntries(CHIPS.map((c) => [c, c === 'All' ? filtered.length : filtered.filter((it) => it.chip === c).length]));
  const visible = sortItems(filtered.filter((it) => chip === 'All' || it.chip === chip), sort);
  const overdue = visible.filter((it) => it.overdue).length;
  const rank = new Map(visible.map((it, i) => [it.key, i]));
  const pick = (list, keyOf) => list.filter((x) => rank.has(keyOf(x))).sort((a, b) => rank.get(keyOf(a)) - rank.get(keyOf(b)));
  const filtering = Boolean(q.trim() || type || by || waited);

  const corrections = pick(p.state.corrections, (c) => `cor:${c.id}`);
  const open = corrections.filter((c) => !c.decision);
  const decided = corrections.filter((c) => c.decision);
  const passes = pick(p.state.passes, (x) => `pass:${x.id}`);
  const changes = pick(p.state.truckChanges, (tc) => `change:${tc.id}`);
  const flags = pick(p.state.visits, (v) => `flag:${v.id}`);
  const late = pick(p.state.visits, (v) => `late:${v.id}`);

  return (
    <PickContext.Provider value={pick}>
      <PageHeader
        title={t('Inbox')}
        subtitle={`${p.actor.name} · ${p.actor.role}`}
        action={<Button variant="outlined" color="inherit" onClick={() => setFollowing(true)}>{t('Alerts you follow')}</Button>}
      />
      <Card sx={{ p: { xs: 2, sm: 2.5 }, mb: 3 }}>
        <Box sx={FILTER_GRID_SX}>
          <SearchField value={q} onChange={setQ} placeholder="Search vehicle, manifest or reference" sx={{ minWidth: 0, gridColumn: { xs: '1 / -1', md: 'auto' } }} />
          <TextField select size="small" label={t('Type')} value={type} onChange={(e) => setType(e.target.value)} slotProps={SHRUNK_SELECT}>
            <MenuItem value="">{t('All types')}</MenuItem>
            {uniqueSorted(items.map((it) => it.type)).map((v) => <MenuItem key={v} value={v}>{t(v)}</MenuItem>)}
          </TextField>
          <TextField select size="small" label={t('Raised by')} value={by} onChange={(e) => setBy(e.target.value)} slotProps={SHRUNK_SELECT}>
            <MenuItem value="">{t('Anyone')}</MenuItem>
            {uniqueSorted(items.map((it) => it.by)).map((v) => <MenuItem key={v} value={v}>{v}</MenuItem>)}
          </TextField>
          <TextField select size="small" label={t('Waited')} value={waited} onChange={(e) => setWaited(Number(e.target.value))}>
            {WAITED.map(([label, hours]) => <MenuItem key={hours} value={hours}>{t(label)}</MenuItem>)}
          </TextField>
          <TextField select size="small" label={t('Sort')} value={sort} onChange={(e) => setSort(e.target.value)}>
            {SORTS.map((v) => <MenuItem key={v} value={v}>{t(v)}</MenuItem>)}
          </TextField>
        </Box>
        <Typography variant="body2" color="text.secondary" role="status" sx={{ mt: 2, mb: 1.5 }}>
          {visible.length} {t(visible.length === 1 ? 'item' : 'items')}{overdue ? ` · ${overdue} ${t('overdue')}` : ''}
        </Typography>
        <Stack direction="row" flexWrap="wrap" gap={1} role="group" aria-label={t('Show')}>
          {CHIPS.map((c) => <CountChip key={c} label={t(c)} count={counts[c]} selected={chip === c} onClick={() => setChip(c)} />)}
        </Stack>
      </Card>
      <Stack spacing={3}>
        {open.length > 0 && (
          <Card sx={{ p: 3 }}>
            <SectionTitle>{tr('Corrections to approve')}</SectionTitle>
            <Stack spacing={2}>{open.map((c) => <CorrectionItem key={c.id} c={c} onDone={setMsg} />)}</Stack>
          </Card>
        )}
        <TariffApprovals onDone={setMsg} />
        <OverrideRequests onDone={setMsg} showForm={chip === 'Needs my approval'} />
        <TypedPlateReview onDone={setMsg} />
        {passes.length + changes.length + flags.length + late.length > 0 && (
          <Card sx={{ p: 3 }}>
            <SectionTitle>{tr('Needs attention')}</SectionTitle>
            <Stack spacing={1.5}>
              {passes.map((x) => (
                <Stack key={x.id} direction="row" spacing={1.5} alignItems="center" flexWrap="wrap">
                  <StatusPill word="Waiting approval" />
                  <Typography variant="body2">Exit Pass {x.id} for <Plate>{x.plate}</Plate>: {3 - Object.values(x.approvals).filter(Boolean).length} of 3 approvals missing</Typography>
                  <Button size="small" variant="outlined" component={RouterLink} to="/inland-gate">{tr('Open')}</Button>
                  <Escalated since={x.approvals.shed?.at ?? x.validDay} rule={rules.approvals.find((a) => a.act.startsWith(x.approvals.aro ? 'Exit Pass' : 'Load lock'))} />
                </Stack>
              ))}
              {changes.map((tc) => (
                <Stack key={tc.id} direction="row" spacing={1.5} alignItems="center" flexWrap="wrap">
                  <StatusPill word="Waiting approval" />
                  <Typography variant="body2">Truck change {tc.from} to {tc.to} on {tc.pass}: shed in-charge and Customs ARO approve</Typography>
                  <Escalated since={tc.at} rule={rules.approvals.find((a) => a.act.startsWith('Truck change'))} />
                </Stack>
              ))}
              {flags.map((v) => (
                <Stack key={v.id} direction="row" spacing={1.5} alignItems="center" flexWrap="wrap">
                  <StatusPill word="Weight over tolerance" />
                  <Typography variant="body2"><Plate>{v.plate}</Plate>{tr(': flagged to BLPA and Customs officials, no inspection outcome yet')}</Typography>
                </Stack>
              ))}
              {late.map((v) => (
                <Stack key={v.id} direction="row" spacing={1.5} alignItems="center" flexWrap="wrap">
                  <StatusPill word="Manifest not yet available" />
                  <Typography variant="body2"><Plate>{v.plate}</Plate>: admitted {formatDateTime(v.gateIn.at)}, manifest {v.carPassManifest} not matched (EXC-04). Owner: posting officer.</Typography>
                </Stack>
              ))}
            </Stack>
          </Card>
        )}
        <Reconciliation />
        <Alerts />
        {decided.length > 0 && (
          <Card sx={{ p: 3 }}>
            <SectionTitle>{tr('Decided corrections')}</SectionTitle>
            <Stack spacing={2}>{decided.map((c) => <CorrectionItem key={c.id} c={c} onDone={setMsg} />)}</Stack>
          </Card>
        )}
        {visible.length === 0 && (
          <EmptyState
            title={tr(filtering ? 'Nothing matches these filters' : 'Nothing here')}
            description={tr(filtering ? 'Clear the search or a filter to see more.' : 'New items appear here as soon as they need you.')}
          />
        )}
      </Stack>
      <AlertsYouFollow open={following} onClose={() => setFollowing(false)} />
      <Confirmation text={msg} onClose={() => setMsg('')} />
    </PickContext.Provider>
  );
}
