import { useState } from 'react';
import { Alert, Box, Button, Card, Dialog, DialogActions, DialogContent, DialogTitle, MenuItem, Stack, TextField, Typography, useMediaQuery } from '@mui/material';
import { useTheme } from '@mui/material/styles';
import { Link as RouterLink } from 'react-router-dom';
import { EmptyState, PageHeader, SearchField } from '../components/common';
import { BalanceRoundedIcon, ChevronLeftRoundedIcon, NotificationsNoneRoundedIcon, ShieldRoundedIcon, WarningAmberRoundedIcon } from '../components/icons';
import Label from '../components/Label';
import { importerName, usePort, useStoredState } from '../demo/PortStore';
import { roles, useRole } from '../RoleContext';
import SignAndConfirm from '../demo/SignaturePad';
import { useTypedPlates } from '../demo/typedPlates';
import { escalation, refuseSelfApproval } from '../demo/inbox';
import { usePortRules } from '../demo/portRules';
import { MISSING_PAYMENTS } from '../data/finance';
import { formatBDT, formatBoe, formatDateTime, formatKg, formatWaited } from '../demo/format';
import { CameraStill, Confirmation, ReasonField } from '../demo/ui';
import { useT, tr } from '../i18n/LanguageContext';

// M-13: every approval and request in one inbox, as a list on the left and the chosen item on the right.
// The maker never sees Approve or Reject, the super admin included.

const NO_MAP = {};
const NO_LIST = [];

// Rules that allow an override with a reason, and acts that never do (M-13, Table 59).
const OVERRIDABLE = ['Storage rule for a place', 'Holding-area call time', 'Aging limit for a lot', 'Weighbridge queue order'];
// PI-2: overrides that carry real consequence (money, custody time) need the port in-charge, not a supervisor.
const IN_CHARGE_LEVEL = ['Aging limit for a lot', 'Holding-area call time'];
const IN_CHARGE_ROLES = ['port-incharge', 'super-admin', 'platform-admin'];
const NEVER = ["Customs' release or exit note", 'A paid status', 'A locked load', 'An Exit Pass', 'An active hold', 'An approved correction'];

// Alerts the person subscribed to (acceptance story: "newest first, marked unread").
const ALERT_TYPES = ['Weight over tolerance', 'Hold placed or lifted', 'Link to NDC down', 'Class E exception', 'Lot referred for aging'];
const SEED_ALERTS = [
  { id: 'AL-5', type: 'Hold placed or lifted', text: 'Customs hold placed on manifest 2026/601/08852: sample for lab test', at: new Date(Date.now() - 25 * 60000).toISOString(), read: false },
  { id: 'AL-4', type: 'Weight over tolerance', text: 'WB 11 C 4420 weighed 3.8% over its declared weight', at: new Date(Date.now() - 2.2 * 3600000).toISOString(), read: false },
  { id: 'AL-3', type: 'Lot referred for aging', text: 'LOT-3374 (truck tyres) passed 60 days and is referred to the port in-charge', at: new Date(Date.now() - 6 * 3600000).toISOString(), read: true },
  { id: 'AL-2', type: 'Link to NDC down', text: 'Link 2 to NDC Agargaon dropped for 4 minutes; link 1 carried the traffic', at: new Date(Date.now() - 26 * 3600000).toISOString(), read: true },
];

const CHIPS = ['All', 'Needs my approval', 'Needs attention', 'Alert', 'Reconciliation', 'Decided'];
const CHIP_LOOK = {
  'Needs my approval': { color: 'warning', Icon: ShieldRoundedIcon },
  'Needs attention': { color: 'error', Icon: WarningAmberRoundedIcon },
  Alert: { color: 'info', Icon: NotificationsNoneRoundedIcon },
  Reconciliation: { color: 'warning', Icon: BalanceRoundedIcon },
  Decided: { color: 'success', Icon: ShieldRoundedIcon },
};
const WAITED = [['Any time', 0], ['Over 1 hour', 1], ['Over 1 day', 24], ['Over 1 week', 168]];
const SORTS = ['Waiting longest first', 'Newest first'];
// Search spans the row on phones, where the four dropdowns sit two by two.
const FILTER_GRID_SX = { display: 'grid', gap: 2, gridTemplateColumns: { xs: 'repeat(2, minmax(0, 1fr))', md: '2fr repeat(3, minmax(0, 1fr)) minmax(0, 1.4fr)' } };
const SHRUNK_SELECT = { select: { displayEmpty: true }, inputLabel: { shrink: true } };

const hoursSince = (at) => (Date.now() - new Date(at).getTime()) / 3600000;
const addHours = (at, hours) => new Date(new Date(at).getTime() + Number(hours) * 3600000).toISOString();
const isKeyed = (b) => b.source === 'Keyed by the agency' || b.release?.source === "Keyed from Customs' reference";
const personOf = (roleId) => roles.find((r) => r.id === roleId)?.person;
const uniqueSorted = (values) => [...new Set(values.filter(Boolean))].sort();

// ---------------------------------------------------------------------------------------------------------------
// One shape for every item, so the list, filters, counts and detail panel all read the same thing:
// `chip` is where it belongs, `at` when it started waiting, `deadline` comes only from Port setup approval limits
// or a back-entry case's own due time, `fields` are the detail rows and `records` pick its history from the log.
// ---------------------------------------------------------------------------------------------------------------
function useInboxItems() {
  const p = usePort();
  const { list: typed } = useTypedPlates();
  const [rules] = usePortRules();
  const [alerts] = useStoredState('inboxAlerts', SEED_ALERTS);
  const [subs] = useStoredState('alertSubscriptions', ALERT_TYPES);
  const s = p.state;
  const limit = (act) => rules.approvals.find((a) => a.act.startsWith(act));
  const deadlineFrom = (at, rule) => (rule && at ? addHours(at, rule.hours) : undefined);
  const partyOf = (record) => {
    const bin = s.manifests.find((m) => m.id === record)?.lines?.[0]?.importer;
    return bin ? importerName(bin) : undefined;
  };
  const today = new Date().toDateString();
  const decisionRow = (d) => d && [tr('Decision'), `${d.approve ? tr('Approved') : tr('Rejected')} by ${d.by}, ${formatDateTime(d.at)}${d.remarks ? `: ${d.remarks}` : ''}`, d.approve ? 'success' : 'error'];

  const items = [
    ...s.corrections.map((c) => ({
      key: `cor:${c.id}`, kind: 'correction', source: c, chip: c.decision ? 'Decided' : 'Needs my approval', type: 'Correction',
      title: `${tr('Correction')}, ${c.field}`, ref: c.record, party: partyOf(c.record), summary: `${c.from} to ${c.to} · ${tr('asked by')} ${c.by}`,
      by: c.by, at: c.at, owner: personOf('supervisor'), records: [c.record], about: /correction/i,
      fields: [[tr('Record'), c.record], [tr('Field'), c.field], [tr('Value now'), c.from], [tr('Value asked for'), c.to, 'strong'], [tr('Reason'), c.reason], [tr('Asked by'), `${c.by}, ${c.role}`], decisionRow(c.decision)],
    })),
    ...(s.tariffOrders ?? NO_LIST).filter((o) => o.status === 'Waiting for approval').map((o) => ({
      key: `tariff:${o.ref}`, kind: 'tariff', source: o, chip: 'Needs my approval', type: 'Tariff order',
      title: tr('Tariff order to approve'), ref: o.ref, party: o.legalRef, summary: `${tr('Effective')} ${o.effective} · ${tr('sent by')} ${o.sentBy}`,
      by: o.sentBy, at: o.sentAt, owner: personOf('hq-approver'), records: [o.ref],
      fields: [[tr('Legal reference'), o.legalRef], [tr('Effective'), o.effective], [tr('Billing at'), o.ports.join(', ')], [tr('Sent by'), o.sentBy],
        ...Object.entries(o.rates).map(([k, r]) => {
          const before = p.tariff.rates[k]?.rate;
          const changed = before !== r.rate;
          return [r.what, `${formatBDT(r.rate)} per ${r.unit}${changed ? ` (${tr('in force')}: ${before == null ? tr('no rate') : formatBDT(before)})` : ''}`, changed ? 'strong' : undefined];
        })],
    })),
    ...(s.overrideRequests ?? NO_LIST).map((o) => ({
      key: `override:${o.id}`, kind: 'override', source: o, chip: o.decision ? 'Decided' : 'Needs my approval', type: 'Override',
      title: `${tr('Override')}: ${tr(o.rule)}`, ref: o.record, summary: `${o.reason} · ${tr('asked by')} ${o.by}`,
      by: o.by, at: o.at, owner: personOf(IN_CHARGE_LEVEL.includes(o.rule) ? 'port-incharge' : 'supervisor'), records: [o.record], about: /override/i,
      fields: [[tr('Rule'), tr(o.rule)], [tr('Record or place'), o.record], [tr('Reason'), o.reason], [tr('Asked by'), `${o.by}, ${o.role}`], decisionRow(o.decision)],
    })),
    ...typed.filter((e) => new Date(e.at).toDateString() === today).map((e) => ({
      key: `typed:${e.id}`, kind: 'typed', source: e, chip: e.review ? 'Decided' : 'Needs attention', type: 'Plate typed by hand',
      title: tr('Plate typed by hand'), ref: e.lane, summary: `${e.typed} ${tr('typed')}, ${e.plate} ${tr('expected')}`,
      by: e.operator, at: e.at, owner: personOf('supervisor'), records: [e.typed, e.plate],
      fields: [[tr('Typed plate'), e.typed, e.typed === e.plate ? undefined : 'error'], [tr('Expected plate'), e.plate], [tr('Reason'), e.reason], [tr('Operator'), e.operator], [tr('Camera still'), e.still],
        e.review && [tr('Review'), e.review.mismatch ? `${tr('Mismatch')}: ${e.review.reason} · ${e.review.by}` : `${tr('Reviewed')} · ${e.review.by}`, e.review.mismatch ? 'error' : 'success']],
    })),
    ...s.passes.filter((x) => p.passStatus(x) === 'Waiting approval').map((x) => {
      const at = x.approvals.shed?.at ?? x.validDay;
      const rule = limit(x.approvals.aro ? 'Exit Pass' : 'Load lock');
      const given = Object.values(x.approvals).filter(Boolean).length;
      const step = (a) => (a ? `${a.name}, ${formatDateTime(a.at)}` : tr('Waiting'));
      return {
        key: `pass:${x.id}`, kind: 'pass', source: x, rule, chip: 'Needs attention', type: 'Exit Pass',
        title: tr('Exit Pass waiting for approval'), ref: x.id, party: x.plate, summary: `${3 - given} ${tr('of 3 approvals missing')}`,
        at, deadline: deadlineFrom(at, rule), owner: personOf(x.approvals.aro ? 'shed' : 'customs'), records: [x.id, x.plate],
        fields: [[tr('Exit Pass'), x.id], [tr('Plate'), x.plate], [tr('Goods'), `${x.goods} · ${formatKg(x.kg)}`], [tr('Shed in-charge'), step(x.approvals.shed), x.approvals.shed ? undefined : 'warning'], [tr('Customs ARO'), step(x.approvals.aro), x.approvals.aro ? undefined : 'warning'], [tr('Signer'), step(x.approvals.signer), x.approvals.signer ? undefined : 'warning']],
      };
    }),
    ...s.truckChanges.filter((tc) => !tc.done).map((tc) => {
      const rule = limit('Truck change');
      return {
        key: `change:${tc.id}`, kind: 'change', source: tc, rule, chip: 'Needs attention', type: 'Truck change',
        title: tr('Truck change after the lock'), ref: tc.pass, summary: `${tc.from} to ${tc.to}`,
        at: tc.at, deadline: deadlineFrom(tc.at, rule), owner: personOf('shed'), records: [tc.pass, tc.from, tc.to],
        fields: [[tr('Exit Pass'), tc.pass], [tr('From truck'), tc.from], [tr('To truck'), tc.to], [tr('Approved by'), tr('Shed in-charge and Customs ARO')]],
      };
    }),
    ...s.visits.filter((v) => v.weigh?.overTolerance && !v.weigh.inspection).map((v) => ({
      key: `flag:${v.id}`, kind: 'flag', source: v, chip: 'Needs attention', type: 'Weight over tolerance',
      title: tr('Weight over tolerance'), ref: v.plate, party: v.manifests?.[0], summary: tr('Flagged to BLPA and Customs, no inspection outcome yet'),
      at: v.weigh.at, owner: personOf('supervisor'), records: [v.plate, ...(v.manifests ?? NO_LIST)], about: /weigh|inspection|tolerance/i,
      fields: [[tr('Plate'), v.plate], [tr('Weighed'), formatKg(v.weigh.kg)], [tr('Declared'), formatKg(v.weigh.declaredKg)], [tr('Difference'), `${((Math.abs(v.weigh.kg - v.weigh.declaredKg) / v.weigh.declaredKg) * 100).toFixed(1)}%`, 'error'], [tr('Scale'), v.weigh.scale], [tr('Inspection'), tr('No outcome yet'), 'warning']],
    })),
    ...s.visits.filter((v) => v.late && v.gateIn).map((v) => ({
      key: `late:${v.id}`, kind: 'late', source: v, chip: 'Needs attention', type: 'Manifest not yet available',
      title: tr('Manifest not matched'), ref: v.plate, party: v.carPassManifest, summary: `${tr('Admitted')} ${formatDateTime(v.gateIn.at)}`,
      at: v.gateIn.at, owner: personOf('posting'), records: [v.plate, v.carPassManifest], about: /car pass|matched|admit|entered/i,
      fields: [[tr('Plate'), v.plate], [tr('Admitted'), formatDateTime(v.gateIn.at)], [tr('Manifest on the Car Pass'), v.carPassManifest], [tr('Exception'), 'EXC-04'], [tr('Manifest in IBMS'), tr('Not yet'), 'warning']],
    })),
    ...(s.outageCases ?? NO_LIST).filter((c) => c.cls !== 'A').map((c) => ({
      key: `case:${c.id}`, kind: 'case', source: c, chip: 'Reconciliation', type: 'Back-entry exception',
      title: `${tr('Back-entry exception')}, ${tr('class')} ${c.cls}`, ref: c.id, party: c.reason, summary: c.text,
      deadline: c.referred ? undefined : c.deadline, ownerText: c.owner, records: [c.id],
      fields: [[tr('Class'), c.cls, c.cls === 'E' || c.cls === 'D' ? 'error' : undefined], [tr('What'), c.text], [tr('Owner'), c.owner], [tr('Due'), formatDateTime(c.deadline)], [tr('Status'), c.referred ? tr('With owner') : tr('Open'), c.referred ? 'success' : 'warning']],
    })),
    ...s.boes.filter(isKeyed).map((b) => ({
      key: `keyed:${b.id}`, kind: 'keyed', source: b, chip: 'Reconciliation', type: 'Keyed while BNSW was down',
      title: tr('Bill of Entry keyed, BNSW check'), ref: b.reg, party: b.manifest, summary: b.release?.source === "Keyed from Customs' reference" ? tr("Release keyed from Customs' reference") : tr('Keyed by the agency'),
      at: b.recordedAt, owner: personOf('finance'), records: [b.manifest],
      fields: [[tr('Bill of Entry'), formatBoe(b)], [tr('Manifest'), b.manifest], [tr('Release'), b.release?.ref ?? tr('None yet')], [tr('Source'), b.release?.source === "Keyed from Customs' reference" ? b.release.source : b.source], [tr('BNSW check'), tr('When BNSW returns'), 'warning']],
    })),
    ...MISSING_PAYMENTS.map((m) => ({
      key: `payment:${m.id}`, kind: 'payment', source: m, chip: 'Reconciliation', type: 'Payment not received',
      title: tr('Payment not received'), ref: m.paymentId, party: m.provider, summary: `${formatBDT(m.amount)} · ${m.provider}`,
      at: m.at, owner: personOf('finance'), records: [m.id, m.paymentId],
      fields: [[tr('Case'), m.id], [tr('Payment ID'), m.paymentId], [tr('Amount'), formatBDT(m.amount)], [tr('Paid through'), m.provider], [tr('Settlement from the provider'), tr('Not received'), 'error'], [tr('Case status'), m.status]],
    })),
    ...alerts.filter((a) => subs.includes(a.type)).map((a) => ({
      key: `alert:${a.id}`, kind: 'alert', source: a, chip: 'Alert', type: a.type, read: a.read,
      title: tr(a.type), ref: a.id, summary: a.text, at: a.at, records: [],
      fields: [[tr('Alert'), a.text], [tr('Received'), formatDateTime(a.at)], [tr('Status'), a.read ? tr('Read') : tr('Unread'), a.read ? undefined : 'info']],
    })),
  ];
  return items.map((it) => ({
    ...it,
    fields: it.fields.filter(Boolean),
    overdue: Boolean(it.deadline && new Date(it.deadline) < new Date()),
    done: it.chip === 'Decided' || (it.kind === 'alert' && it.read),
    text: [it.title, it.ref, it.party, it.summary],
  }));
}

const matchesSearch = (item, q) => !q || [...item.text, item.type, item.by].filter(Boolean).join(' ').toLowerCase().includes(q.toLowerCase());

// Items with no start time (back-entry cases) go last in either order.
const sortItems = (list, sort) => [...list].sort((a, b) => {
  if (!a.at || !b.at) return Number(!a.at) - Number(!b.at);
  const diff = new Date(a.at) - new Date(b.at);
  return sort === SORTS[0] ? diff : -diff;
});

// ---------------------------------------------------------------------------------------------------------------
// Filter card
// ---------------------------------------------------------------------------------------------------------------

// A filter chip with its count; the selected one is filled.
function CountChip({ label, count, selected, onClick }) {
  return (
    <Button
      onClick={onClick}
      aria-pressed={selected}
      color="inherit"
      size="small"
      variant={selected ? 'contained' : 'outlined'}
      endIcon={<Label color={selected ? 'default' : 'success'} sx={{ height: 20, minWidth: 20, px: 0.5, ...(selected && { color: 'inherit' }) }}>{count}</Label>}
      sx={{ borderRadius: 99, borderColor: 'divider', px: 1.5, '& .MuiButton-endIcon': { ml: 0.75 }, ...(selected && { bgcolor: 'text.primary', color: 'background.paper', '&:hover': { bgcolor: 'text.primary' } }) }}
    >
      {label}
    </Button>
  );
}

// ---------------------------------------------------------------------------------------------------------------
// List
// ---------------------------------------------------------------------------------------------------------------

function WaitedLine({ item }) {
  if (!item.at && !item.deadline) return null;
  const text = item.at ? formatWaited(item.at) : `${tr('due')} ${formatDateTime(item.deadline)}`;
  return (
    <Typography variant="body2" sx={{ color: item.overdue ? 'error.main' : 'text.secondary' }}>
      {text}{item.overdue ? ` · ${tr('overdue')}` : ''}
    </Typography>
  );
}

function ItemCard({ item, selected, onSelect }) {
  const { color, Icon } = CHIP_LOOK[item.chip];
  return (
    <Box
      component="button"
      type="button"
      onClick={onSelect}
      aria-current={selected || undefined}
      sx={{
        display: 'flex', gap: 1.5, width: '100%', textAlign: 'left', font: 'inherit', color: 'text.primary', cursor: 'pointer',
        p: 2.5, borderRadius: 2, border: 1, borderLeftWidth: 4,
        borderColor: selected ? 'primary.main' : 'divider',
        borderLeftColor: item.done ? 'divider' : `${color}.main`,
        bgcolor: selected ? 'action.selected' : 'background.paper',
        '&:hover': { bgcolor: selected ? 'action.selected' : 'action.hover' },
        '&:focus-visible': { outline: 2, outlineStyle: 'solid', outlineColor: 'primary.main', outlineOffset: 2 },
      }}
    >
      <Icon sx={{ color: 'text.secondary', mt: 0.25, flexShrink: 0 }} aria-hidden />
      <Box sx={{ minWidth: 0, flex: 1 }}>
        <Typography variant="subtitle1" sx={{ fontWeight: item.kind === 'alert' && item.read ? 400 : 600 }}>{item.title}</Typography>
        <Typography variant="body2" color="text.secondary" noWrap>{[item.ref, item.party].filter(Boolean).join(' · ')}</Typography>
        <Typography variant="body1" sx={{ mt: 0.5 }}>{item.summary}</Typography>
        <Stack direction="row" spacing={1.5} alignItems="center" flexWrap="wrap" useFlexGap sx={{ mt: 1 }}>
          <Label color={color}>{tr(item.chip)}</Label>
          <WaitedLine item={item} />
        </Stack>
      </Box>
    </Box>
  );
}

// ---------------------------------------------------------------------------------------------------------------
// Detail panel
// ---------------------------------------------------------------------------------------------------------------

function FieldTable({ rows }) {
  return (
    <Box sx={{ border: 1, borderColor: 'divider', borderRadius: 2 }}>
      {rows.map(([label, value, tone], i) => (
        <Stack key={`${label}-${i}`} direction="row" spacing={2} justifyContent="space-between" sx={{ px: 2.5, py: 1.75, borderTop: i ? 1 : 0, borderColor: 'divider' }}>
          <Typography variant="body1" color="text.secondary" sx={{ flexShrink: 0, maxWidth: '45%' }}>{label}</Typography>
          <Typography variant="body1" sx={{ textAlign: 'right', fontWeight: tone === 'strong' ? 600 : 400, color: tone && tone !== 'strong' ? `${tone}.main` : 'text.primary', overflowWrap: 'anywhere' }}>{value}</Typography>
        </Stack>
      ))}
    </Box>
  );
}

function History({ item }) {
  const p = usePort();
  // A record such as a manifest collects many events; `about` keeps only the ones on this item. Newest first;
  // with none logged, the item shows who raised it.
  const events = p.state.events.filter((e) => item.records.includes(e.record) && (!item.about || item.about.test(e.text))).slice(0, 5);
  const raised = item.by && item.at ? [{ id: 'raised', at: item.at, text: `${tr('Raised by')} ${item.by}` }] : NO_LIST;
  const shown = events.length ? events : raised;
  return (
    <Box sx={{ border: 1, borderColor: 'divider', borderRadius: 2, p: 2.5 }}>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5 }}>{tr('What happened')}</Typography>
      {shown.length === 0 && <Typography variant="body2" color="text.secondary">{tr('Nothing recorded yet.')}</Typography>}
      <Stack component="ol" spacing={1.5} sx={{ listStyle: 'none', p: 0, m: 0 }}>
        {shown.map((e) => (
          <Box component="li" key={e.id}>
            <Typography variant="body2">{e.text}</Typography>
            <Typography variant="caption" color="text.secondary">{formatDateTime(e.at)}{e.by ? ` · ${e.by}` : ''}</Typography>
          </Box>
        ))}
      </Stack>
    </Box>
  );
}

function DetailPanel({ item, onDone, onBack }) {
  const owner = item.owner ?? item.ownerText;
  const escalated = item.rule && item.at ? escalation(item.at, item.rule) : null;
  return (
    <Card sx={{ p: { xs: 2.5, sm: 4 } }}>
      {onBack && <Button color="inherit" startIcon={<ChevronLeftRoundedIcon />} onClick={onBack} sx={{ mb: 2, ml: -1 }}>{tr('Back to the list')}</Button>}
      <Typography variant="h4" component="h2">{item.title}</Typography>
      <Typography variant="body1" color="text.secondary" sx={{ mt: 1 }}>{[item.ref, item.party].filter(Boolean).join(' · ')}</Typography>
      {(owner || item.deadline) && (
        <Typography variant="body2" color="text.secondary" sx={{ mt: 0.75 }}>
          {owner && `${tr('Owner')}: ${owner}`}
          {owner && item.deadline && ' · '}
          {item.deadline && <Box component="span" sx={{ color: item.overdue ? 'error.main' : 'inherit' }}>{tr('Deadline')}: {formatDateTime(item.deadline)}{item.overdue ? `, ${tr('passed')}` : ''}</Box>}
        </Typography>
      )}
      {escalated && <Box sx={{ mt: 1.5 }}><Label color="warning">{tr('Escalated to')} {escalated.delegate} · {tr(escalated.why)}</Label></Box>}
      <Stack spacing={3} sx={{ mt: 3 }}>
        {item.kind === 'typed' && <Box sx={{ maxWidth: 360 }}><CameraStill lane={item.source.lane} read={null} expected={item.source.plate} label={item.source.still} /></Box>}
        <FieldTable rows={item.fields} />
        <History item={item} />
        <DetailActions item={item} onDone={onDone} />
      </Stack>
    </Card>
  );
}

// ---------------------------------------------------------------------------------------------------------------
// Actions, one per kind. The decision rules are the ones the Inbox always had.
// ---------------------------------------------------------------------------------------------------------------

// The maker sees why they cannot approve; trying anyway is refused and recorded in the audit trail (AU-2).
function SelfRefusal({ text, onTry }) {
  const [tried, setTried] = useState(false);
  return (
    <Stack direction="row" spacing={1.5} alignItems="center" flexWrap="wrap" useFlexGap>
      <Typography variant="body2" color="text.secondary" sx={{ flex: 1 }}>{tried ? tr('Refused: you cannot approve your own request. The attempt is recorded in the audit log.') : text}</Typography>
      {!tried && <Button size="small" variant="outlined" color="inherit" onClick={() => { onTry(); setTried(true); }}>{tr('Approve')}</Button>}
    </Stack>
  );
}

function CorrectionActions({ c, onDone }) {
  const p = usePort();
  const [remarks, setRemarks] = useState('');
  const [signing, setSigning] = useState(false);
  const [signature, setSignature] = useState(null);
  const [signatures, setSignatures] = useStoredState('approvalSignatures', NO_MAP);
  const signed = signatures[c.id];
  if (c.decision) {
    return signed ? (
      <Stack direction="row" spacing={2} alignItems="center">
        <Box component="img" src={signed.image} alt={`Signature of ${c.decision.by}`} sx={{ height: 40, border: 1, borderColor: 'divider', borderRadius: 0.5, bgcolor: 'background.neutral' }} />
        <Typography variant="caption" color="text.secondary">Signed on the device · second sign-in factor confirmed · {formatDateTime(signed.at)}</Typography>
      </Stack>
    ) : <Typography variant="body2" color="text.secondary">{tr('Both values are kept on the record.')}</Typography>;
  }
  if (c.by === p.actor.name) return <SelfRefusal text={tr('You asked for this change, so someone else decides it. It does not apply until approved.')} onTry={() => refuseSelfApproval(p, `the correction on ${c.record}`, c.record)} />;
  return (
    <Stack spacing={2}>
      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5}>
        <TextField size="small" label={tr('Remarks (required to reject)')} value={remarks} onChange={(e) => setRemarks(e.target.value)} sx={{ flex: 1 }} />
        <Button variant="contained" onClick={() => setSigning(true)} disabled={signing}>{tr('Approve correction')}</Button>
        <Button color="error" variant="outlined" disabled={!remarks.trim()} onClick={() => { p.decideCorrection(c.id, false, remarks.trim()); onDone('Correction rejected'); }}>{tr('Reject correction')}</Button>
      </Stack>
      {signing && (
        <Stack spacing={1.5} sx={{ p: 2, border: 1, borderColor: 'divider', borderRadius: 1 }}>
          <Typography variant="subtitle2">{tr('Sign to approve')}</Typography>
          <SignAndConfirm person={p.actor.name} onChange={setSignature} />
          <Stack direction="row" spacing={1.5} justifyContent="flex-end" alignItems="center">
            {!signature && <Typography variant="caption" color="text.secondary" role="status" sx={{ flex: 1 }}>{tr('Sign and enter the six-digit code to approve.')}</Typography>}
            <Button variant="outlined" color="inherit" onClick={() => setSigning(false)}>{tr('Cancel')}</Button>
            <Button variant="contained" disabled={!signature} onClick={() => { setSignatures((all) => ({ ...all, [c.id]: { ...signature, at: new Date().toISOString() } })); p.decideCorrection(c.id, true, remarks.trim()); onDone('Correction approved and signed'); }}>{tr('Sign and approve')}</Button>
          </Stack>
        </Stack>
      )}
    </Stack>
  );
}

// Tariff orders wait for the head-office approver (HO-1, Annex 8.2). The person who sent the order cannot approve it.
function TariffActions({ o, onDone }) {
  const p = usePort();
  const [remarks, setRemarks] = useState('');
  const decide = (approve) => {
    p.setStored('tariffOrders', NO_LIST, (l) => l.map((x) => (x.ref === o.ref ? { ...x, status: approve ? 'Approved' : 'Rejected', approval: { approve, by: p.actor.name, at: new Date().toISOString(), remarks: remarks.trim() } } : x)));
    p.logEvent(`Tariff order ${o.ref} ${approve ? `approved, in force from ${o.effective}` : `rejected: ${remarks.trim()}`}. Sent by ${o.sentBy}.`, o.ref);
    onDone(approve ? `${o.ref} approved. It comes into force on ${o.effective}` : `${o.ref} rejected and sent back`);
  };
  if (o.sentBy === p.actor.name) return <SelfRefusal text={tr('You sent this order, so a different head-office approver decides it.')} onTry={() => refuseSelfApproval(p, `tariff order ${o.ref}`, o.ref)} />;
  return (
    <Stack spacing={1.5}>
      <Typography variant="caption" color="text.secondary">{tr('Changed amounts are in bold. Entered by hand from the order; no source document was read.')}</Typography>
      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5}>
        <TextField size="small" label={tr('Remarks (required to reject)')} value={remarks} onChange={(e) => setRemarks(e.target.value)} sx={{ flex: 1 }} />
        <Button variant="contained" onClick={() => decide(true)}>{tr('Approve order')}</Button>
        <Button variant="outlined" color="error" disabled={!remarks.trim()} onClick={() => decide(false)}>{tr('Reject order')}</Button>
      </Stack>
    </Stack>
  );
}

function OverrideActions({ o, onDone }) {
  const p = usePort();
  const { role } = useRole();
  if (o.decision) return null;
  const decide = (approve) => {
    p.setStored('overrideRequests', NO_LIST, (l) => l.map((x) => (x.id === o.id ? { ...x, decision: { approve, by: p.actor.name, at: new Date().toISOString() } } : x)));
    p.logEvent(`Override on ${o.record} (${o.rule}) ${approve ? 'approved' : 'rejected'} by ${p.actor.name}, ${p.actor.role}. ${o.by} is told`, o.record);
    onDone(`Override ${approve ? 'approved' : 'rejected'}`);
  };
  if (o.by === p.actor.name) return <SelfRefusal text={tr('You asked, so someone else decides')} onTry={() => refuseSelfApproval(p, `the override on ${o.record}`, o.record)} />;
  if (IN_CHARGE_LEVEL.includes(o.rule) && !IN_CHARGE_ROLES.includes(role.id)) return <Typography variant="body2" color="text.secondary">{tr('Needs the port in-charge')}</Typography>;
  return (
    <Stack direction="row" spacing={1.5}>
      <Button variant="contained" onClick={() => decide(true)}>{tr('Approve')}</Button>
      <Button variant="outlined" color="error" onClick={() => decide(false)}>{tr('Reject')}</Button>
    </Stack>
  );
}

// SV-8: the supervisor marks each hand-typed plate reviewed, or a mismatch with a reason flagged to the port in-charge.
function TypedPlateActions({ e, onDone }) {
  const { review } = useTypedPlates();
  const [flagging, setFlagging] = useState(false);
  const [why, setWhy] = useState('');
  if (e.review) return null;
  if (flagging) {
    return (
      <Stack spacing={1.5}>
        <ReasonField value={why} onChange={setWhy} helper="For example: the camera still shows a different last digit." />
        <Stack direction="row" spacing={1.5}>
          <Button variant="outlined" color="inherit" onClick={() => setFlagging(false)}>{tr('Cancel')}</Button>
          <Button variant="contained" color="error" disabled={!why.trim()} onClick={() => { review(e.id, true, why.trim()); onDone('Mismatch flagged to the port in-charge'); }}>{tr('Flag mismatch')}</Button>
        </Stack>
      </Stack>
    );
  }
  return (
    <Stack direction="row" spacing={1.5}>
      <Button variant="contained" onClick={() => { review(e.id, false); onDone('Marked reviewed'); }}>{tr('Mark reviewed')}</Button>
      <Button variant="outlined" color="error" onClick={() => { setFlagging(true); setWhy(''); }}>{tr('Mismatch')}</Button>
    </Stack>
  );
}

function AlertActions({ a }) {
  const [, setAlerts] = useStoredState('inboxAlerts', SEED_ALERTS);
  if (a.read) return null;
  return <Box><Button variant="outlined" color="inherit" onClick={() => setAlerts((l) => l.map((x) => (x.id === a.id ? { ...x, read: true } : x)))}>{tr('Mark read')}</Button></Box>;
}

const OPEN_SCREEN = { pass: ['/inland-gate', 'Open inland gate'], late: ['/posting', 'Open posting'], case: ['/back-entry', 'Open back-entry'], payment: ['/billing', 'Open billing'], keyed: ['/manifests', 'Open manifest tracking'] };

function DetailActions({ item, onDone }) {
  const { canOpen } = useRole();
  const s = item.source;
  if (item.kind === 'correction') return <CorrectionActions c={s} onDone={onDone} />;
  if (item.kind === 'tariff') return <TariffActions o={s} onDone={onDone} />;
  if (item.kind === 'override') return <OverrideActions o={s} onDone={onDone} />;
  if (item.kind === 'typed') return <TypedPlateActions e={s} onDone={onDone} />;
  if (item.kind === 'alert') return <AlertActions a={s} />;
  const screen = OPEN_SCREEN[item.kind];
  if (!screen || !canOpen(screen[0]) || (item.kind === 'case' && s.referred)) return null;
  return <Box><Button variant="outlined" color="inherit" component={RouterLink} to={screen[0]}>{tr(screen[1])}</Button></Box>;
}

// ---------------------------------------------------------------------------------------------------------------
// Dialogs from the header
// ---------------------------------------------------------------------------------------------------------------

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

// Anyone can ask for an override with a reason; a second person decides it in the Inbox (M-13, Table 59).
function RequestOverride({ open, onClose, onDone }) {
  const p = usePort();
  const [rule, setRule] = useState(OVERRIDABLE[0]);
  const [record, setRecord] = useState('');
  const [reason, setReason] = useState('');
  const never = NEVER.includes(rule);
  const why = never ? `${rule} never allows an override. Ask the body that owns it instead.` : !record.trim() ? 'Name the record or place.' : !reason.trim() ? 'Give the reason.' : '';
  const raise = () => {
    p.setStored('overrideRequests', NO_LIST, (l) => [{ id: `OVR-${l.length + 101}`, rule, record: record.trim(), reason: reason.trim(), by: p.actor.name, role: p.actor.role, at: new Date().toISOString(), decision: null }, ...l]);
    p.logEvent(`Override requested on ${record.trim()} (${rule}): ${reason.trim()}`, record.trim());
    setRecord(''); setReason('');
    onDone('Override requested; a second person decides it');
    onClose();
  };
  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="sm">
      <DialogTitle>{tr('Request override')}</DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ pt: 1 }}>
          <TextField select label={tr('Rule to override')} value={rule} onChange={(e) => setRule(e.target.value)}>
            {OVERRIDABLE.map((r) => <MenuItem key={r} value={r}>{tr(r)}</MenuItem>)}
            <MenuItem disabled divider sx={{ typography: 'caption' }}>{tr('Never overridable')}</MenuItem>
            {NEVER.map((r) => <MenuItem key={r} value={r}>{tr(r)}</MenuItem>)}
          </TextField>
          <TextField label={tr('Record or place')} placeholder="Shed 31 · Bay 2" value={record} onChange={(e) => setRecord(e.target.value)} disabled={never} />
          {never ? <Alert severity="error" variant="outlined">{rule} never allows an override in IBMS, for any role. Customs, the provider or the approver who owns it must act.</Alert> : <ReasonField value={reason} onChange={setReason} />}
        </Stack>
      </DialogContent>
      <DialogActions>
        {why && !never && <Typography variant="caption" color="text.secondary" role="status" sx={{ flex: 1, pl: 2 }}>{tr(why)}</Typography>}
        <Button color="inherit" onClick={onClose}>{tr('Cancel')}</Button>
        <Button variant="contained" disabled={Boolean(why)} onClick={raise}>{tr('Request override')}</Button>
      </DialogActions>
    </Dialog>
  );
}

// ---------------------------------------------------------------------------------------------------------------
// Page
// ---------------------------------------------------------------------------------------------------------------

export default function Inbox() {
  const t = useT();
  const theme = useTheme();
  const phone = useMediaQuery(theme.breakpoints.down('md'));
  const [msg, setMsg] = useState('');
  const [chip, setChip] = useState('All');
  const [q, setQ] = useState('');
  const [type, setType] = useState('');
  const [by, setBy] = useState('');
  const [waited, setWaited] = useState(0);
  const [sort, setSort] = useState(SORTS[0]);
  const [dialog, setDialog] = useState(null);
  const [selectedKey, setSelectedKey] = useState(null);
  const [alerts, setAlerts] = useStoredState('inboxAlerts', SEED_ALERTS);
  const items = useInboxItems();

  const filtered = items.filter((it) => (!type || it.type === type) && (!by || it.by === by) && (!waited || (it.at && hoursSince(it.at) >= waited)) && matchesSearch(it, q.trim()));
  const counts = Object.fromEntries(CHIPS.map((c) => [c, c === 'All' ? filtered.length : filtered.filter((it) => it.chip === c).length]));
  const visible = sortItems(filtered.filter((it) => chip === 'All' || it.chip === chip), sort);
  const overdue = visible.filter((it) => it.overdue).length;
  const filtering = Boolean(q.trim() || type || by || waited);
  // On a desktop the first item is open by default; on a phone the list shows until an item is tapped.
  const current = visible.find((it) => it.key === selectedKey) ?? (phone ? null : visible[0]);

  const list = (
    <Stack component="ul" spacing={2} sx={{ listStyle: 'none', p: 0, m: 0 }} aria-label={t('Inbox items')}>
      {visible.map((it) => (
        <li key={it.key}><ItemCard item={it} selected={current?.key === it.key} onSelect={() => setSelectedKey(it.key)} /></li>
      ))}
    </Stack>
  );

  return (
    <>
      <PageHeader
        title={t('Inbox')}
        action={(
          <Stack direction="row" spacing={1.5}>
            <Button variant="outlined" color="inherit" onClick={() => setDialog('override')}>{t('Request override')}</Button>
            <Button variant="outlined" color="inherit" onClick={() => setDialog('alerts')}>{t('Alerts you follow')}</Button>
          </Stack>
        )}
      />
      {!(phone && current) && (
        <Card sx={{ p: { xs: 2, sm: 3 }, mb: 3 }}>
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
          <Stack direction="row" alignItems="center" justifyContent="space-between" sx={{ mt: 2, mb: 1.5 }}>
            <Typography variant="body2" color="text.secondary" role="status">
              {visible.length} {t(visible.length === 1 ? 'item' : 'items')}{overdue ? ` · ${overdue} ${t('overdue')}` : ''}
            </Typography>
            {chip === 'Alert' && alerts.some((a) => !a.read) && <Button size="small" color="inherit" onClick={() => setAlerts((l) => l.map((a) => ({ ...a, read: true })))}>{t('Mark all as read')}</Button>}
          </Stack>
          <Stack direction="row" flexWrap="wrap" gap={1} role="group" aria-label={t('Show')}>
            {CHIPS.map((c) => <CountChip key={c} label={t(c)} count={counts[c]} selected={chip === c} onClick={() => { setChip(c); setSelectedKey(null); }} />)}
          </Stack>
        </Card>
      )}
      {visible.length === 0 ? (
        <EmptyState
          title={tr(filtering ? 'Nothing matches these filters' : 'Nothing here')}
          description={tr(filtering ? 'Clear the search or a filter to see more.' : 'New items appear here as soon as they need you.')}
        />
      ) : phone ? (
        current ? <DetailPanel item={current} onDone={setMsg} onBack={() => setSelectedKey(null)} /> : list
      ) : (
        <Box sx={{ display: 'grid', gap: 3, gridTemplateColumns: 'minmax(0, 5fr) minmax(0, 6fr)', alignItems: 'start' }}>
          {list}
          <Box sx={{ position: 'sticky', top: 88 }}>{current && <DetailPanel key={current.key} item={current} onDone={setMsg} />}</Box>
        </Box>
      )}
      <AlertsYouFollow open={dialog === 'alerts'} onClose={() => setDialog(null)} />
      <RequestOverride open={dialog === 'override'} onClose={() => setDialog(null)} onDone={setMsg} />
      <Confirmation text={msg} onClose={() => setMsg('')} />
    </>
  );
}
