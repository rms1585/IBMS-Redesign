import { useEffect, useMemo, useRef, useState } from 'react';
import { Alert, Avatar, Box, Button, ButtonBase, Checkbox, Drawer, IconButton, InputBase, Radio, Stack, Switch, TextField, Typography } from '@mui/material';
import { alpha } from '@mui/material/styles';
import { Navigate, useNavigate, useParams } from 'react-router-dom';
import {
  CloseRoundedIcon, SearchRoundedIcon, DescriptionRoundedIcon, HomeRoundedIcon, NotificationsNoneRoundedIcon, CreditCardRoundedIcon,
  WarningAmberRoundedIcon, ReceiptLongRoundedIcon, ShieldRoundedIcon, TranslateRoundedIcon, LogoutRoundedIcon, PhoneRoundedIcon,
  MoreVertRoundedIcon, SyncAltRoundedIcon, CancelRoundedIcon, LockOutlinedIcon, AddRoundedIcon, BusinessCenterRoundedIcon,
  ChevronRightRoundedIcon, PeopleAltRoundedIcon, HistoryRoundedIcon, BadgeRoundedIcon,
} from '../components/icons';
import Label from '../components/Label';
import blpaLogo from '../assets/blpa-logo.png';
import seliseLogo from '../assets/selise-logo.png';
import portView from '../assets/login-port-illustration.svg';

// Sky stops of login-port-illustration.svg (mock-up; not yet in the theme).
const SKY_TOP = '#DDEDE6';
const SKY_BOTTOM = '#EEF1DD';
import PayDialog from '../components/PayDialog';
import { withSeedDocs } from '../pages/CfExtras';
import { INITIAL_BD, LiveStatus, bdSteps, indianSteps, routeOf } from '../pages/CfTrucks';
import { agencyName, agencyOf, billTotals, importerName, lineAgency, usePort, useStoredState } from '../demo/PortStore';
import { formatBDT, formatBoe, formatDate, formatDateTime, formatKg, tons } from '../demo/format';
import { StatusPill } from '../demo/ui';
import { tr, useLanguage, useT } from '../i18n/LanguageContext';
import { setMobileSession, useMobileSession } from './session';
import {
  ALERT_BUTTON, AppBar, Empty, MCard, MobileShell, Page, Row, Section, Sheet, TONES, Tile, ago, billManifest, dayGroup, daysDue, initials, stripDate, useShell,
} from './CfMobile';

// The importer as a phone app (product owner, 2026-12-14): the C&F app's look, four tabs, and a C&F agency for each
// Bill of Entry. The importer sees and pays; the port work stays with the agency it assigns.

export const IMP_BASE = '/importer-mobile';
const BASE = IMP_BASE;
const TABS = [
  { path: '', label: 'Home', Icon: HomeRoundedIcon },
  { path: 'manifests', label: 'Manifests', Icon: DescriptionRoundedIcon },
  { path: 'bills', label: 'Bills', Icon: CreditCardRoundedIcon },
  { path: 'alerts', label: 'Alerts', Icon: NotificationsNoneRoundedIcon },
];

// The demo user behind each role: in this test build, choosing a role and tapping Log in signs in as it,
// with no username or password (product owner, 2026-12-17).
const ACCOUNTS = [
  { username: 'padma.cf', role: 'cf', name: 'Kamal Hossain', ain: '301045' },
  { username: 'delta.foods', role: 'importer', name: 'Nusrat Jahan', bin: '000234567-0202', phone: '+880 1819-552730' },
];
const DEFAULT_SESSION = { role: 'importer', ...ACCOUNTS[1] };
const NO_CASES = [];
const NO_READ = {};
const NO_DOCS = [];

function useSession() {
  const session = useMobileSession();
  return session?.role === 'importer' ? session : DEFAULT_SESSION;
}

// ----- What the importer's manifests look like from its side -----

// A Bill of Entry is the unit an agency is assigned to; a line without one yet stands for its future Bill of Entry.
function unitsOf(p, m, bin) {
  const units = [];
  m.lines.filter((l) => l.importer === bin).forEach((l) => {
    const b = p.boeOfLine(l.id);
    const u = b && units.find((x) => x.boe?.id === b.id);
    if (u) u.lines.push(l);
    else units.push({ key: b ? b.id : l.id, boe: b ?? null, lines: [l] });
  });
  return units.map((u, i) => ({ ...u, n: i + 1, agency: lineAgency(m, u.lines[0]), kg: u.lines.reduce((s, l) => s + l.declaredKg, 0) }));
}

// The bills a manifest's importer pays: its own Bills of Entry's charges, and the manifest's truck and port charges.
function billsOf(p, m, bin) {
  return p.state.bills.filter((b) => {
    if (billManifest(p, b) !== m.id) return false;
    if (b.for.kind === 'dr') return p.boe(p.dr(b.for.id)?.boe)?.importer === bin;
    if (b.line) return m.lines.find((l) => l.id === b.line)?.importer === bin;
    return true;
  });
}

export function useImporter() {
  const p = usePort();
  const session = useSession();
  const { bin } = session;
  return useMemo(() => {
    const rows = p.state.manifests.filter((m) => m.lines.some((l) => l.importer === bin)).map((m) => {
      const units = unitsOf(p, m, bin);
      const v = p.visitOfManifest(m.id);
      const released = units.length > 0 && units.every((u) => u.boe?.release);
      const done = Boolean(m.closedAt) || (released && Boolean(v?.exitAt));
      const bills = billsOf(p, m, bin);
      const owed = bills.filter((b) => b.status === 'Payment due').reduce((s, b) => s + billTotals(b).total, 0);
      const missing = units.filter((u) => !u.agency).length;
      return {
        m, units, v, bills, owed, missing, done, released,
        holds: p.holdsOnManifest(m.id),
        state: done ? 'history' : missing ? 'approval' : 'active',
        kg: units.reduce((s, u) => s + u.kg, 0),
        goods: [...new Set(units.flatMap((u) => u.lines.map((l) => l.goods)))].join(', '),
        agencies: [...new Set(units.map((u) => u.agency).filter(Boolean))],
      };
    }).sort((a, b) => (a.m.receivedAt < b.m.receivedAt ? 1 : -1));
    const dueBills = rows.flatMap((r) => r.bills.filter((b) => b.status === 'Payment due'));
    return {
      session, bin, rows,
      approval: rows.filter((r) => r.state === 'approval'),
      active: rows.filter((r) => r.state === 'active'),
      history: rows.filter((r) => r.state === 'history'),
      dueBills, owed: dueBills.reduce((s, b) => s + billTotals(b).total, 0),
    };
  }, [p, p.state, bin, session]);
}

// Where a manifest stands now, in one line for its card.
export function nowOf(r) {
  if (r.done) return { label: 'Completed', at: r.m.closedAt ?? r.v?.exitAt };
  if (r.holds.length) return { label: 'Customs hold', at: r.holds[0].at };
  if (r.missing) return { label: r.missing === r.units.length ? 'No C&F agent yet' : `${r.units.length - r.missing} ${tr('of')} ${r.units.length} ${tr('have a C&F agent')}`, at: r.m.receivedAt };
  if (r.released) return { label: 'Released by Customs', at: r.units.map((u) => u.boe.release.at).sort().pop() };
  if (r.v?.receipt?.at) return { label: 'Unloaded, with Customs', at: r.v.receipt.at };
  if (r.v?.weigh?.at) return { label: 'Weighed at the port', at: r.v.weigh.at };
  if (r.v?.gateIn?.at) return { label: 'Truck at the port', at: r.v.gateIn.at };
  return { label: 'Expected at the border', at: r.m.receivedAt };
}

// ----- The phone frame and its routes -----

// Only a signed-in importer gets in; anyone else starts at the sign-in screen.
export default function ImporterMobileApp() {
  const session = useMobileSession();
  if (session?.role !== 'importer') return <Navigate to="/mobile" replace />;
  return <ImporterShell />;
}

function ImporterShell() {
  const d = useImporter();
  const [read] = useStoredState('impAlertsRead', NO_READ);
  const alerts = useImporterAlerts(d);
  const unread = alerts.filter((a) => !read[a.id]).length;
  return <MobileShell base={BASE} tabs={TABS} badges={{ alerts: unread }} />;
}

const Segments = ({ value, options, onChange, sx }) => (
  <Stack direction="row" sx={{ p: '3px', borderRadius: '12px', bgcolor: 'grey.200', ...sx }}>
    {options.map(([k, label, n]) => {
      const on = value === k;
      return (
        <ButtonBase key={k} onClick={() => onChange(k)} aria-pressed={on} sx={{ flex: 1, py: 1, borderRadius: '10px', fontSize: 14, fontWeight: on ? 600 : 500, color: on ? 'text.primary' : 'text.secondary', bgcolor: on ? 'background.paper' : 'transparent', boxShadow: on ? 1 : 0 }}>
          {tr(label)}{n !== undefined ? ` ${n}` : ''}
        </ButtonBase>
      );
    })}
  </Stack>
);

const linkSx = { color: 'primary.main', fontWeight: 600, fontSize: 14 };

function ManifestCard({ r, onOpen }) {
  const t = useT();
  const now = nowOf(r);
  const tone = r.done ? 'default' : r.holds.length ? 'error' : r.missing ? 'warning' : r.released ? 'success' : 'info';
  return (
    <MCard onClick={onOpen}>
      <Stack direction="row" justifyContent="space-between" alignItems="flex-start" spacing={1}>
        <Box sx={{ minWidth: 0 }}>
          <Typography variant="subtitle1" sx={{ fontWeight: 700, overflowWrap: 'anywhere' }}>{r.m.id}</Typography>
          <Typography variant="body2" color="text.secondary" noWrap>{r.goods}</Typography>
        </Box>
        <ChevronRightRoundedIcon fontSize="small" sx={{ color: 'text.disabled', mt: 0.5, flexShrink: 0 }} />
      </Stack>
      <Stack direction="row" spacing={0.75} useFlexGap flexWrap="wrap" sx={{ mt: 1.25 }}>
        <Label color={tone}>{t(now.label)}</Label>
        <Label>{r.units.length} {t(r.units.length === 1 ? 'Bill of Entry' : 'Bills of Entry')}</Label>
      </Stack>
      <Box sx={{ display: 'grid', gridTemplateColumns: 'minmax(0,1fr) auto', columnGap: 1.5, mt: 1.5, pt: 1.25, borderTop: '1px dashed', borderColor: 'divider' }}>
        <Box sx={{ minWidth: 0 }}>
          <Typography variant="caption" color="text.secondary" component="div">{t(r.agencies.length ? 'C&F agent' : 'Exporter')}</Typography>
          <Typography variant="body2" sx={{ fontWeight: 600 }} noWrap>{r.agencies.length ? r.agencies.map(agencyName).join(', ') : r.m.exporter}</Typography>
        </Box>
        <Box sx={{ textAlign: 'right' }}>
          <Typography variant="caption" color="text.secondary" component="div">{t(r.owed > 0 ? 'Owed' : r.done ? 'Completed' : 'Received')}</Typography>
          <Typography variant="body2" sx={{ fontWeight: 700, color: r.owed > 0 ? 'warning.dark' : 'text.primary' }} noWrap>
            {r.owed > 0 ? formatBDT(r.owed) : formatDate(r.done ? now.at : r.m.receivedAt)}
          </Typography>
        </Box>
      </Box>
    </MCard>
  );
}

const openManifest = (navigate, id) => navigate(`${BASE}/manifests/${encodeURIComponent(id)}`);

// ----- Home -----

export function ImporterHome() {
  const t = useT();
  const navigate = useNavigate();
  const d = useImporter();
  const [tab, setTab] = useState(d.approval.length ? 'approval' : 'active');
  const holds = d.rows.filter((r) => !r.done && r.holds.length);
  const list = tab === 'approval' ? d.approval : d.active;
  const current = d.approval.length + d.active.length;
  return (
    <>
      <AppBar title={importerName(d.bin)} subtitle={`BIN ${d.bin}`} right={<ProfileButton name={d.session.name} />} />
      <Page>
        {holds.length > 0 && (
          <Stack spacing={1} sx={{ mb: 2 }}>
            {holds.map((r) => (
              <ButtonBase key={r.m.id} onClick={() => openManifest(navigate, r.m.id)} sx={{ display: 'flex', justifyContent: 'flex-start', textAlign: 'left', gap: 1, px: 1.5, py: 1.25, borderRadius: '16px', bgcolor: 'error.lighter', color: 'error.darker' }}>
                <WarningAmberRoundedIcon fontSize="small" />
                <Typography variant="body2" sx={{ fontWeight: 600 }}>{r.holds[0].body} {t('hold on')} {r.m.id}: {r.holds[0].reason}</Typography>
              </ButtonBase>
            ))}
          </Stack>
        )}

        <Box sx={{ display: 'grid', gridTemplateColumns: 'minmax(0,1fr) minmax(0,1fr)', gap: 1.25, mb: 3 }}>
          <Tile brand label="Total manifests" value={current} note={d.approval.length ? `${d.approval.length} ${t('need a C&F agent')}` : t('All have an agent')} onClick={() => navigate(`${BASE}/manifests`)} />
          <Tile arrow label="Payment due" unit="BDT" value={Math.round(d.owed).toLocaleString('en-US')} note={d.dueBills.length ? `${d.dueBills.length} ${t(d.dueBills.length === 1 ? 'bill unpaid' : 'bills unpaid')}` : t('All paid')} onClick={() => navigate(`${BASE}/bills`)} />
        </Box>

        <Section title="Manifests" extra={<ButtonBase onClick={() => navigate(`${BASE}/manifests`)} sx={linkSx}>{t('View all')}</ButtonBase>}>
          <Segments value={tab} onChange={setTab} options={[['approval', 'Need approval', d.approval.length], ['active', 'Active', d.active.length]]} sx={{ mb: 1.5 }} />
          {list.length === 0 && (
            <MCard><Empty>{t(tab === 'approval' ? 'Every manifest has a C&F agent.' : 'No manifest is being cleared right now.')}</Empty></MCard>
          )}
          <Stack spacing={1.25}>
            {list.map((r) => <ManifestCard key={r.m.id} r={r} onOpen={() => openManifest(navigate, r.m.id)} />)}
          </Stack>
        </Section>
      </Page>
    </>
  );
}

// ----- Manifests: current and history -----

export function ImporterManifests() {
  const t = useT();
  const p = usePort();
  const navigate = useNavigate();
  const d = useImporter();
  const [tab, setTab] = useState('current');
  const [q, setQ] = useState('');
  const [finding, setFinding] = useState(false);
  const key = (x) => String(x ?? '').replace(/[\s\-/.]/g, '').toLowerCase();
  const k = key(q);
  const plates = (id) => p.state.visits.filter((v) => v.manifests.includes(id)).map((v) => v.plate);
  const match = (r) => !k || [r.m.id, r.m.alias, r.m.exporter, r.goods, ...r.units.map((u) => u.boe && formatBoe(u.boe)), ...plates(r.m.id)].some((x) => key(x).includes(k));
  const current = [...d.approval, ...d.active].filter(match);
  const history = d.history.filter(match);
  const shown = tab === 'current' ? current : history;
  return (
    <>
      <AppBar title={t('Manifests')} subtitle={`${d.approval.length + d.active.length} ${t('current')} · ${d.history.length} ${t('in history')}`} />
      <Box sx={{ px: 2, pt: 1.25, pb: 1.25, bgcolor: 'background.paper', borderBottom: 1, borderColor: 'divider' }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, px: 1.5, height: 44, borderRadius: 2, border: 1, borderColor: 'divider', bgcolor: 'background.neutral' }}>
          <SearchRoundedIcon fontSize="small" sx={{ color: 'text.secondary' }} />
          <InputBase value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('Manifest, Bill of Entry or plate')} inputProps={{ 'aria-label': t('Search manifests'), enterKeyHint: 'search' }} sx={{ flex: 1, fontSize: 16 }} />
          {q && <IconButton size="small" aria-label={t('Clear')} onClick={() => setQ('')}><CloseRoundedIcon fontSize="small" /></IconButton>}
        </Box>
        <Segments value={tab} onChange={setTab} options={[['current', 'Current', current.length], ['history', 'History', history.length]]} sx={{ mt: 1.25 }} />
      </Box>
      <Page>
        {shown.length === 0 && (
          <MCard>
            <Empty>{t(q ? 'Nothing matches your search.' : tab === 'current' ? 'No current manifest.' : 'No finished manifest yet.')}</Empty>
          </MCard>
        )}
        <Stack spacing={1.5}>
          {shown.map((r) => <ManifestCard key={r.m.id} r={r} onOpen={() => openManifest(navigate, r.m.id)} />)}
        </Stack>
        {tab === 'current' && (
          <Box sx={{ textAlign: 'center', pt: 2.5, pb: 1 }}>
            <ButtonBase onClick={() => setFinding(true)} sx={{ ...linkSx, px: 1, py: 0.5, borderRadius: 1 }}>{t("Can't find your manifest?")}</ButtonBase>
          </Box>
        )}
      </Page>
      <FindSheet open={finding} onClose={() => setFinding(false)} bin={d.bin} />
    </>
  );
}

// "Can't find your manifest?": the manifest names another importer's BIN, so a case goes to Customs through BNSW.
// IBMS never changes the consignee itself (M-15).
export function FindSheet({ open, onClose, bin }) {
  const t = useT();
  const p = usePort();
  const navigate = useNavigate();
  const { toast, base = BASE } = useShell();
  const [no, setNo] = useState('');
  const [cases, setCases] = useStoredState('importerCases', NO_CASES);
  useEffect(() => { if (open) setNo(''); }, [open]);
  const key = (x) => String(x ?? '').replace(/[\s\-/.]/g, '').toLowerCase();
  const m = no.trim() && p.state.manifests.find((x) => key(x.id) === key(no) || key(x.alias) === key(no));
  const mine = m && m.lines.some((l) => l.importer === bin);
  const open_ = m && cases.find((c) => c.mid === m.id && c.bin === bin);
  const why = !no.trim() ? 'Enter the manifest number.' : !m ? 'No manifest has this number. Check it with your exporter.' : mine ? '' : open_ ? `${tr('Case')} ${open_.id} ${tr('is already with Customs.')}` : '';
  const save = () => {
    if (mine) { onClose(); navigate(`${base}/manifests/${encodeURIComponent(m.id)}`); return; }
    const id = `CASE-${String(118 + cases.length)}`;
    setCases((c) => [...c, { id, mid: m.id, bin, at: new Date().toISOString(), status: 'With Customs' }]);
    p.logEvent(`${importerName(bin)} raised ${id}: manifest ${m.id} names another importer's BIN; sent to Customs through BNSW`, m.id, 'BNSW');
    toast(`${id} ${tr('sent to Customs')}`);
    onClose();
  };
  return (
    <Sheet open={open} onClose={onClose} title="Can't find your manifest?" subtitle="Enter its number. If it names another importer, Customs checks it." why={why} action={mine ? 'Open the manifest' : 'Raise a case with Customs'} onSave={save}>
      <TextField autoFocus label={t('Manifest number')} placeholder="2026/601/08912" value={no} onChange={(e) => setNo(e.target.value)} />
      {m && mine && <Alert severity="success">{t('This manifest is yours. Open it to see its Bills of Entry.')}</Alert>}
      {m && !mine && !open_ && (
        <Alert severity="warning">
          {t('This manifest names')} {[...new Set(m.lines.map((l) => importerName(l.importer)))].join(', ')}. {t('A case goes to Customs through BNSW. IBMS does not change the consignee.')}
        </Alert>
      )}
    </Sheet>
  );
}

// ----- Manifest details: before and after the C&F agent -----

export function AgencyAvatar({ ain, size = 36 }) {
  return (
    <Avatar sx={{ width: size, height: size, fontSize: size * 0.36, fontWeight: 700, bgcolor: 'primary.lighter', color: 'primary.darker' }}>
      {initials(agencyName(ain).replace(/C&F/g, ''))}
    </Avatar>
  );
}

export const unitTitle = (u) => (u.boe ? stripDate(formatBoe(u.boe)) : `${tr('Bill of Entry')} ${u.n}`);
export const unitLines = (u) => `${tr(u.lines.length === 1 ? 'Line' : 'Lines')} ${u.lines.map((l) => l.no).join(', ')}`;

// What the importer may still do with a Bill of Entry's agent. Released goods are final; once the goods are at the
// port Customs needs an agent in charge, so the agent can be changed but not removed (product owner, 2026-12-14).
export function unitRules(r, u) {
  if (r.done || u.boe?.release) return { locked: true, reason: 'Customs released these goods.' };
  const atPort = Boolean(r.v?.gateIn);
  return { locked: false, canRemove: Boolean(u.agency) && !atPort, removeWhy: atPort ? 'The goods are at the port. Change the agent instead; Customs needs one in charge.' : '' };
}

export function unitStatus(p, r, u) {
  if (!u.agency) return <Label color="warning">{tr('No agent')}</Label>;
  if (u.boe && p.holdsOnManifest(r.m.id).some((h) => h.target.kind !== 'boe' || h.target.id === u.boe.id)) return <Label color="error">{tr('Customs hold')}</Label>;
  return <StatusPill word={!u.boe ? 'Open' : u.boe.release ? 'Released' : 'Awaiting Customs'} />;
}

function UnitCard({ p, r, u, onAssign, onManage }) {
  const t = useT();
  const rules = unitRules(r, u);
  const lic = u.agency && p.licenceProblem(u.agency);
  return (
    <MCard sx={lic && !rules.locked ? { borderColor: 'error.main' } : undefined}>
      <Stack direction="row" justifyContent="space-between" alignItems="flex-start" spacing={1}>
        <Box sx={{ minWidth: 0 }}>
          <Typography variant="caption" color="text.secondary">{unitTitle(u)} · {unitLines(u)}</Typography>
          <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>{u.lines.map((l) => l.goods).join(', ')}</Typography>
        </Box>
        {unitStatus(p, r, u)}
      </Stack>
      <Box sx={{ mt: 1 }}>
        <Row label="Declared weight">{formatKg(u.kg)}</Row>
        <Row label="Packages">{u.lines.reduce((s, l) => s + l.packages, 0).toLocaleString('en-US')}</Row>
      </Box>
      <Box sx={{ mt: 1, pt: 1.25, borderTop: '1px dashed', borderColor: 'divider' }}>
        {u.agency ? (
          <Stack direction="row" spacing={1.25} alignItems="center">
            <AgencyAvatar ain={u.agency} />
            <Box sx={{ minWidth: 0, flex: 1 }}>
              <Typography variant="body2" sx={{ fontWeight: 700 }} noWrap>{agencyName(u.agency)}</Typography>
              <Typography variant="caption" color={lic ? 'error.main' : 'text.secondary'} component="div" noWrap>{lic ? t('Licence problem. Choose another agent.') : `AIN ${u.agency}`}</Typography>
            </Box>
            {agencyOf(u.agency)?.profile?.phone && (
              <IconButton component="a" href={`tel:${agencyOf(u.agency).profile.phone.replace(/[^\d+]/g, '')}`} aria-label={t('Call the agent')} sx={{ bgcolor: (th) => alpha(th.palette.primary.main, 0.1), color: 'primary.main', width: 36, height: 36 }}>
                <PhoneRoundedIcon sx={{ fontSize: 18 }} />
              </IconButton>
            )}
            {!rules.locked && (
              <IconButton aria-label={t('Manage the agent')} onClick={onManage} sx={{ width: 36, height: 36 }}><MoreVertRoundedIcon /></IconButton>
            )}
          </Stack>
        ) : (
          <Button fullWidth variant="outlined" size="large" startIcon={<AddRoundedIcon />} onClick={onAssign}>{t('Assign agent')}</Button>
        )}
      </Box>
    </MCard>
  );
}

// What an importer's bill is for: its Bill of Entry, its truck, or the charges themselves.
export function importerBillSubject(p, b) {
  const boe = b.for.kind === 'dr' ? p.boe(p.dr(b.for.id)?.boe) : b.line ? p.boeOfLine(b.line) : null;
  const truck = p.state.visits.find((v) => v.id === b.for.id);
  const what = b.lines.map((l) => tr(l.what)).join(', ');
  if (boe) return { k: 'Bill of Entry', v: stripDate(formatBoe(boe)), sub: what };
  if (truck) return { k: 'Truck', v: truck.plate, sub: what };
  return { k: 'Charges', v: what, sub: b.lines.map((l) => l.note).filter(Boolean).join(' · ') };
}

function ImporterBillCard({ p, b, onPay }) {
  const t = useT();
  const subject = importerBillSubject(p, b);
  const due = b.status === 'Payment due';
  const late = due ? daysDue(b) : 0;
  return (
    <MCard>
      <Stack direction="row" justifyContent="space-between" alignItems="flex-start" spacing={1}>
        <Typography sx={{ fontSize: 20, fontWeight: 700, lineHeight: 1.3 }}>{formatBDT(billTotals(b).total)}</Typography>
        <Label color={!due ? 'success' : late >= 1 ? 'error' : 'warning'} sx={{ flexShrink: 0 }}>
          {!due ? t('Paid') : late >= 1 ? `${t('Due')} ${late} ${t(late === 1 ? 'day' : 'days')}` : t('Payment due')}
        </Label>
      </Stack>
      <Box sx={{ mt: 1 }}>
        <Typography variant="caption" color="text.secondary" component="div">{t(subject.k)}</Typography>
        <Typography variant="body1" sx={{ fontWeight: 600 }} noWrap>{subject.v}</Typography>
        <Typography variant="body2" color="text.secondary" noWrap>{subject.sub}</Typography>
      </Box>
      <Stack direction="row" justifyContent="space-between" alignItems="center" spacing={1} sx={{ mt: 1.5, pt: 1.25, borderTop: '1px dashed', borderColor: 'divider', minHeight: 44 }}>
        <Typography variant="caption" color="text.secondary" sx={{ minWidth: 0 }}>
          {b.paymentId} · {due ? formatDateTime(b.raisedAt) : `${t('Paid by')} ${b.paidBy ?? agencyName(b.party)}`}
        </Typography>
        {due && <Button variant="contained" onClick={onPay} sx={{ flexShrink: 0, px: 2.5 }}>{t('Pay')}</Button>}
      </Stack>
    </MCard>
  );
}

export function ImporterManifest() {
  const t = useT();
  const p = usePort();
  const navigate = useNavigate();
  const { manifestId } = useParams();
  const { frame, toast } = useShell();
  const d = useImporter();
  const [bdAll] = useStoredState('cfBangladeshiTrucks', INITIAL_BD);
  const [docs] = useStoredState('cfDocuments', NO_DOCS);
  const [assign, setAssign] = useState(null);
  const [manage, setManage] = useState(null);
  const [removing, setRemoving] = useState(null);
  const [paying, setPaying] = useState(null);
  const r = d.rows.find((x) => x.m.id === decodeURIComponent(manifestId));
  if (!r) {
    return (<><AppBar title={t('Manifest')} back={`${BASE}/manifests`} /><Page><Empty>{t('This manifest is not yours, or it is no longer in IBMS.')}</Empty></Page></>);
  }
  const { m, units } = r;
  const assigned = units.some((u) => u.agency);
  const changeable = units.filter((u) => !unitRules(r, u).locked);
  const others = [...new Set(m.lines.filter((l) => l.importer !== d.bin).map((l) => l.importer))];
  const foreign = p.state.visits.filter((v) => v.manifests.includes(m.id) && v.kind !== 'inland');
  const inland = bdAll[m.id] ?? [];
  const routes = [...new Set(units.flatMap((u) => u.lines.map((l) => routeOf(l, r.v))))].sort().reverse().slice(0, 1);
  const myDocs = withSeedDocs(docs).filter((x) => x.mid === m.id).sort((a, b) => (a.at < b.at ? 1 : -1));
  const viewOnly = !r.missing || r.done;
  const bills = [...r.bills].sort((a, b) => (a.status === b.status ? (a.raisedAt < b.raisedAt ? -1 : 1) : a.status === 'Payment due' ? -1 : 1));
  return (
    <>
      <AppBar
        title={m.id} subtitle={`${m.alias} · ${m.exporter}`} back={`${BASE}/manifests`}
        right={viewOnly ? <Label startIcon={<LockOutlinedIcon sx={{ fontSize: 14 }} />}>{t('View only')}</Label> : null}
      />
      <Page>
        {r.missing > 0 && !r.done && (
          <Stack direction="row" spacing={1} alignItems="flex-start" sx={{ px: 1.5, py: 1.25, mb: 2, borderRadius: '16px', bgcolor: 'warning.lighter', color: 'warning.darker' }}>
            <WarningAmberRoundedIcon fontSize="small" />
            <Box>
              <Typography variant="body2" sx={{ fontWeight: 700 }}>
                {r.missing === units.length ? t('No C&F agent yet') : `${units.length - r.missing} ${t('of')} ${units.length} ${t('Bills of Entry have a C&F agent')}`}
              </Typography>
              <Typography variant="body2">{t('Port work starts on each Bill of Entry once it has an agent.')}</Typography>
            </Box>
          </Stack>
        )}
        {r.holds.length > 0 && !r.done && (
          <Stack direction="row" spacing={1} alignItems="flex-start" sx={{ px: 1.5, py: 1.25, mb: 2, borderRadius: '16px', bgcolor: 'error.lighter', color: 'error.darker' }}>
            <ShieldRoundedIcon fontSize="small" />
            <Box>
              <Typography variant="body2" sx={{ fontWeight: 700 }}>{r.holds[0].body} {t('hold')}: {r.holds[0].reason}</Typography>
              <Typography variant="body2">{t('Ask your C&F agent or Customs. BLPA cannot lift it.')}</Typography>
            </Box>
          </Stack>
        )}

        <Section title="Manifest">
          <MCard>
            <Stack direction="row" spacing={0.75} useFlexGap flexWrap="wrap" sx={{ mb: 1.5 }}>
              <Label color="info">{t('Import')}</Label>
              {assigned && routes.map((x) => <Label key={x} color={x === 'Transshipment' ? 'success' : 'default'}>{t(x)}</Label>)}
              {r.done && <Label>{t('Completed')}</Label>}
            </Stack>
            <Row label="Received from BNSW">{formatDateTime(m.receivedAt)}</Row>
            <Row label="Exporter">{m.exporter}</Row>
            <Row label="Land port">{t('Benapole')}</Row>
            <Row label="Your declared weight">{formatKg(r.kg)}</Row>
            {r.done && <Row label="Completed">{formatDate(m.closedAt ?? r.v?.exitAt)}</Row>}
            {others.length > 0 && (
              <Typography variant="caption" color="text.secondary" component="div" sx={{ mt: 1 }}>
                {t("This manifest also carries other importers' goods. You see only your own.")}
              </Typography>
            )}
          </MCard>
        </Section>

        <Section
          title={`${t('Bills of Entry')} · ${units.length}`}
          extra={changeable.length > 1 && (
            <Button size="small" onClick={() => setAssign({ keys: changeable.map((u) => u.key) })} sx={{ height: 'auto', minHeight: 0, py: '6px', px: 1.5, borderRadius: 99, fontSize: 13, fontWeight: 500, color: 'primary.main', bgcolor: (th) => alpha(th.palette.primary.main, 0.1), '@media (max-width:599.95px)': { minHeight: 0 } }}>
              {t('Assign all to one')}
            </Button>
          )}
        >
          <Stack spacing={1.25}>
            {units.map((u) => (
              <UnitCard key={u.key} p={p} r={r} u={u} onAssign={() => setAssign({ keys: [u.key] })} onManage={() => setManage(u)} />
            ))}
          </Stack>
        </Section>

        {assigned && (
          <>

            <Section title={`${t('Foreign trucks')} · ${foreign.length}`}>
              {foreign.length === 0 ? <MCard><Empty>{t('Your C&F agent has not added a truck yet.')}</Empty></MCard> : (
                <Stack spacing={1.25}>
                  {foreign.map((v) => (
                    <MCard key={v.id}>
                      <Stack direction="row" justifyContent="space-between" spacing={1}>
                        <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>{v.plate}</Typography>
                        <Typography variant="caption" color="text.secondary" sx={{ mt: 0.5 }}>{v.vehicleClass}</Typography>
                      </Stack>
                      <Row label="Driver">{v.driver?.name ?? '–'}</Row>
                      <Row label="Car Pass">{v.carPass ?? '–'}</Row>
                      <Box sx={{ mt: 1, pt: 1.25, borderTop: '1px dashed', borderColor: 'divider' }}><LiveStatus steps={indianSteps(v)} /></Box>
                    </MCard>
                  ))}
                </Stack>
              )}
            </Section>

            {inland.length > 0 && (
              <Section title={`${t('Inland trucks')} · ${inland.length}`}>
                <Stack spacing={1.25}>
                  {inland.map((b) => (
                    <MCard key={b.id}>
                      <Stack direction="row" justifyContent="space-between" spacing={1}>
                        <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>{b.plate}</Typography>
                        <Typography variant="caption" color="text.secondary" sx={{ mt: 0.5 }}>{b.cls} · {tons(b.capacityT)}</Typography>
                      </Stack>
                      <Row label="Driver">{b.driver}</Row>
                      <Box sx={{ mt: 1, pt: 1.25, borderTop: '1px dashed', borderColor: 'divider' }}><LiveStatus steps={bdSteps(b)} /></Box>
                    </MCard>
                  ))}
                </Stack>
              </Section>
            )}

            <Section title="Billing" extra={r.owed > 0 ? <Typography variant="body2">{t('Owed')}: <b>{formatBDT(r.owed)}</b></Typography> : null}>
              {bills.length === 0 ? <MCard><Empty>{t('No bill for this manifest yet.')}</Empty></MCard> : (
                <Stack spacing={1.25}>{bills.map((b) => <ImporterBillCard key={b.id} p={p} b={b} onPay={() => setPaying(b)} />)}</Stack>
              )}
            </Section>

            <Section title={`${t('Documents')} · ${myDocs.length}`}>
              {myDocs.length === 0 ? <MCard><Empty>{t('Your C&F agent has not uploaded a document yet.')}</Empty></MCard> : (
                <Stack spacing={1.25}>
                  {myDocs.map((x) => (
                    <MCard key={x.id}>
                      <Stack direction="row" spacing={1.5} alignItems="flex-start">
                        <Box sx={{ width: 40, height: 40, borderRadius: '10px', flexShrink: 0, display: 'grid', placeItems: 'center', bgcolor: (th) => alpha(th.palette.primary.main, 0.1), color: 'primary.main' }}>
                          <DescriptionRoundedIcon sx={{ fontSize: 22 }} />
                        </Box>
                        <Box sx={{ minWidth: 0, flex: 1 }}>
                          <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>{t(x.type)}</Typography>
                          <Typography variant="body2" color="text.secondary" noWrap>{x.name}</Typography>
                          <Typography variant="caption" color="text.secondary" component="div">{[x.size, formatDateTime(x.at)].filter(Boolean).join(' · ')}</Typography>
                        </Box>
                      </Stack>
                      <Box sx={{ mt: 1.25, pt: 1.25, borderTop: '1px dashed', borderColor: 'divider' }}>
                        {x.differences.length
                          ? <Label color="warning">{t('Differs')}: {x.differences.map((y) => t(y)).join(', ')}</Label>
                          : <Label color="success">{t('Matches the record')}</Label>}
                      </Box>
                    </MCard>
                  ))}
                  <Typography variant="caption" color="text.secondary" sx={{ textAlign: 'center' }}>{t('Your C&F agent uploads the documents. You can view them here.')}</Typography>
                </Stack>
              )}
            </Section>
          </>
        )}
      </Page>

      <AssignSheet
        open={Boolean(assign)} onClose={() => setAssign(null)} r={r} initial={assign?.keys ?? []} presetAin={assign?.ain ?? ''}
        onSave={(keys, ain) => {
          const lineIds = units.filter((u) => keys.includes(u.key)).flatMap((u) => u.lines.map((l) => l.id));
          p.assignLines(m.id, lineIds, ain);
          toast(`${agencyName(ain)} ${tr('assigned to')} ${keys.length} ${tr(keys.length === 1 ? 'Bill of Entry' : 'Bills of Entry')}`);
          setAssign(null);
        }}
      />
      <ManageSheet
        u={manage} r={r} onClose={() => setManage(null)}
        onChange={() => { setAssign({ keys: [manage.key], from: manage.agency }); setManage(null); }}
        onApplyMore={() => { setAssign({ keys: changeable.map((x) => x.key), ain: manage.agency }); setManage(null); }}
        onRemove={() => { setRemoving(manage); setManage(null); }}
      />
      <ConfirmSheet
        open={Boolean(removing)} onClose={() => setRemoving(null)} danger
        title={removing ? `${t('Remove')} ${agencyName(removing.agency)}?` : ''}
        body={removing ? `${agencyName(removing.agency)} ${t('loses access to')} ${unitTitle(removing)} ${t('at once, and the Bill of Entry it filed is withdrawn. Assign another agent so the work can go on.')}` : ''}
        action="Remove agent"
        onConfirm={() => {
          p.unassignLines(m.id, removing.lines.map((l) => l.id));
          toast(`${agencyName(removing.agency)} ${tr('removed from')} ${unitTitle(removing)}`);
          setRemoving(null);
        }}
      />
      <PayDialog
        mobile container={frame} bill={paying} amount={paying ? billTotals(paying).total : 0}
        onClose={() => setPaying(null)}
        onPaid={(method) => {
          p.payBill(paying.id, method, importerName(d.bin));
          toast(`${paying.paymentId} ${tr('paid')}: ${formatBDT(billTotals(paying).total)}`);
          setPaying(null);
        }}
      />
    </>
  );
}

// Choose the Bills of Entry and the agency: one, several or all at once (product owner, 2026-12-14).
export function AssignSheet({ open, onClose, r, initial, presetAin, onSave }) {
  const t = useT();
  const p = usePort();
  const d = useImporter();
  const [keys, setKeys] = useState([]);
  const [ain, setAin] = useState('');
  const [q, setQ] = useState('');
  useEffect(() => {
    if (!open) return;
    setKeys(initial);
    setAin(presetAin);
    setQ('');
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  const units = r.units.filter((u) => !unitRules(r, u).locked);
  // Agencies the importer already works with come first.
  const used = new Set(d.rows.flatMap((x) => x.agencies));
  const key = (x) => String(x).toLowerCase();
  const agencies = [...p.parties.agencies]
    .filter((a) => !q || key(a.name).includes(key(q)) || a.ain.includes(q.trim()))
    .sort((a, b) => Number(used.has(b.ain)) - Number(used.has(a.ain)));
  const losing = ain ? units.filter((u) => keys.includes(u.key) && u.agency && u.agency !== ain) : [];
  const atPort = Boolean(r.v?.gateIn);
  const why = !keys.length ? 'Choose a Bill of Entry.' : !ain ? 'Choose a C&F agency.' : '';
  const toggle = (k) => setKeys((ks) => (ks.includes(k) ? ks.filter((x) => x !== k) : [...ks, k]));
  return (
    <Sheet
      open={open} onClose={onClose} title={losing.length ? 'Change the C&F agent' : 'Assign a C&F agent'} subtitle="The agent clears the Bills of Entry you choose."
      why={why} action={keys.length ? `${tr('Assign to')} ${keys.length} ${tr(keys.length === 1 ? 'Bill of Entry' : 'Bills of Entry')}` : 'Assign'}
      onSave={() => onSave(keys, ain)}
    >
      <Box>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 0.75 }}>{t('Apply to')}</Typography>
        <Stack spacing={0.75}>
          {units.map((u) => {
            const on = keys.includes(u.key);
            return (
              <ButtonBase key={u.key} onClick={() => toggle(u.key)} aria-pressed={on} sx={{ display: 'flex', justifyContent: 'flex-start', gap: 1, textAlign: 'left', px: 1, py: 0.75, borderRadius: '12px', border: 1, borderColor: on ? 'primary.main' : 'divider' }}>
                <Checkbox checked={on} tabIndex={-1} size="small" sx={{ p: 0.5 }} />
                <Box sx={{ minWidth: 0 }}>
                  <Typography variant="body2" sx={{ fontWeight: 600 }} noWrap>{unitTitle(u)} · {u.lines.map((l) => l.goods).join(', ')}</Typography>
                  <Typography variant="caption" color="text.secondary">{u.agency ? `${t('Now')}: ${agencyName(u.agency)}` : t('No agent yet')}</Typography>
                </Box>
              </ButtonBase>
            );
          })}
        </Stack>
      </Box>
      <Box>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 0.75 }}>{t('C&F agency')}</Typography>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, px: 1.5, height: 44, mb: 1, borderRadius: 2, border: 1, borderColor: 'divider', bgcolor: 'background.neutral' }}>
          <SearchRoundedIcon fontSize="small" sx={{ color: 'text.secondary' }} />
          <InputBase value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('Name or AIN')} inputProps={{ 'aria-label': t('Search agencies') }} sx={{ flex: 1, fontSize: 16 }} />
        </Box>
        <Stack spacing={0.75}>
          {agencies.length === 0 && <Typography variant="body2" color="text.secondary" sx={{ py: 1 }}>{t('No agency matches.')}</Typography>}
          {agencies.map((a) => {
            const problem = p.licenceProblem(a.ain);
            const on = ain === a.ain;
            return (
              <ButtonBase key={a.ain} disabled={Boolean(problem)} onClick={() => setAin(a.ain)} sx={{ display: 'flex', justifyContent: 'flex-start', gap: 1.25, textAlign: 'left', px: 1.25, py: 1, borderRadius: '12px', border: on ? 2 : 1, borderColor: on ? 'primary.main' : 'divider', opacity: problem ? 0.55 : 1 }}>
                <AgencyAvatar ain={a.ain} size={32} />
                <Box sx={{ minWidth: 0, flex: 1 }}>
                  <Typography variant="body2" sx={{ fontWeight: 600 }} noWrap>{a.name}</Typography>
                  <Typography variant="caption" color={problem ? 'error.main' : 'text.secondary'} component="div" noWrap>
                    AIN {a.ain} · {problem ? t('Licence not valid, cannot assign') : used.has(a.ain) ? t('You work with this agent') : t('Licence valid')}
                  </Typography>
                </Box>
                <Radio checked={on} tabIndex={-1} size="small" sx={{ p: 0.5 }} />
              </ButtonBase>
            );
          })}
        </Stack>
      </Box>
      {losing.length > 0 && ain && (
        <Alert severity="warning">
          {[...new Set(losing.map((u) => agencyName(u.agency)))].join(', ')} {t('loses access to')} {losing.map(unitTitle).join(', ')} {t('at once.')}
          {atPort ? ` ${t('The goods are already at the port; the new agent takes over from here.')}` : ''}
        </Alert>
      )}
    </Sheet>
  );
}

function ActionRow({ Icon, title, sub, onClick, danger, disabled }) {
  return (
    <ButtonBase onClick={onClick} disabled={disabled} sx={{ display: 'flex', justifyContent: 'flex-start', gap: 1.5, width: '100%', textAlign: 'left', px: 1, py: 1.5, borderRadius: '12px', opacity: disabled ? 0.5 : 1, color: danger ? 'error.main' : 'text.primary' }}>
      <Box sx={{ width: 36, height: 36, borderRadius: '10px', flexShrink: 0, display: 'grid', placeItems: 'center', bgcolor: danger ? 'error.lighter' : (th) => alpha(th.palette.primary.main, 0.1), color: danger ? 'error.main' : 'primary.main' }}><Icon sx={{ fontSize: 20 }} /></Box>
      <Box sx={{ minWidth: 0 }}>
        <Typography variant="body2" sx={{ fontWeight: 700 }}>{tr(title)}</Typography>
        <Typography variant="caption" color={danger ? 'error.main' : 'text.secondary'} component="div">{tr(sub)}</Typography>
      </Box>
    </ButtonBase>
  );
}

function BottomDrawer({ open, onClose, children }) {
  const { frame } = useShell();
  return (
    <Drawer
      anchor="bottom" open={open} onClose={onClose} container={frame}
      sx={{ position: 'absolute', '& .MuiBackdrop-root': { position: 'absolute' } }}
      PaperProps={{ sx: { position: 'absolute', borderRadius: '20px 20px 0 0', px: 2, pt: 1.5, pb: 'calc(20px + env(safe-area-inset-bottom))' } }}
      ModalProps={{ container: frame, style: { position: 'absolute' } }}
    >
      <Box sx={{ width: 36, height: 4, borderRadius: 2, bgcolor: 'divider', mx: 'auto', mb: 1.5 }} />
      {children}
    </Drawer>
  );
}

function ManageSheet({ u, r, onClose, onChange, onApplyMore, onRemove }) {
  const t = useT();
  const rules = u ? unitRules(r, u) : {};
  const more = u ? r.units.filter((x) => x.agency !== u.agency && !unitRules(r, x).locked).length : 0;
  return (
    <BottomDrawer open={Boolean(u)} onClose={onClose}>
      {u && (
        <>
          <Stack direction="row" spacing={1.25} alignItems="center" sx={{ px: 1, pb: 1 }}>
            <AgencyAvatar ain={u.agency} />
            <Box sx={{ minWidth: 0 }}>
              <Typography variant="subtitle1" sx={{ fontWeight: 700 }} noWrap>{agencyName(u.agency)}</Typography>
              <Typography variant="caption" color="text.secondary">{unitTitle(u)} · {u.lines.map((l) => l.goods).join(', ')}</Typography>
            </Box>
          </Stack>
          <ActionRow Icon={SyncAltRoundedIcon} title="Change agent" sub="Pick another agency for this Bill of Entry" onClick={onChange} />
          {more > 0 && <ActionRow Icon={PeopleAltRoundedIcon} title="Apply to other Bills of Entry" sub="Give this agent more of your Bills of Entry" onClick={onApplyMore} />}
          <ActionRow Icon={CancelRoundedIcon} danger title="Remove agent" sub={rules.canRemove ? 'The Bill of Entry goes back to no agent' : rules.removeWhy} onClick={onRemove} disabled={!rules.canRemove} />
          <Button fullWidth color="inherit" onClick={onClose} sx={{ mt: 1 }}>{t('Cancel')}</Button>
        </>
      )}
    </BottomDrawer>
  );
}

function ConfirmSheet({ open, onClose, title, body, action, onConfirm, danger }) {
  const t = useT();
  return (
    <BottomDrawer open={open} onClose={onClose}>
      <Box sx={{ px: 0.5 }}>
        <Typography variant="h6" sx={{ fontSize: 18 }}>{title}</Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mt: 1, mb: 2.5 }}>{body}</Typography>
        <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 1 }}>
          <Button size="large" variant="outlined" color="inherit" onClick={onClose}>{t('Cancel')}</Button>
          <Button size="large" variant="contained" color={danger ? 'error' : 'primary'} onClick={onConfirm}>{t(action)}</Button>
        </Box>
      </Box>
    </BottomDrawer>
  );
}

// ----- Bills -----

export function ImporterBills() {
  const t = useT();
  const p = usePort();
  const navigate = useNavigate();
  const { frame, toast } = useShell();
  const d = useImporter();
  const [tab, setTab] = useState('due');
  const [paying, setPaying] = useState(null);
  const all = d.rows.flatMap((r) => r.bills.map((b) => ({ b, r })));
  const shown = all.filter(({ b }) => tab === 'all' || (tab === 'due' ? b.status === 'Payment due' : b.status !== 'Payment due'));
  const groups = {};
  shown.forEach((x) => { (groups[x.r.m.id] ??= { r: x.r, list: [] }).list.push(x.b); });
  const dueOf = (list) => list.filter((b) => b.status === 'Payment due').reduce((s, b) => s + billTotals(b).total, 0);
  const ordered = Object.values(groups).sort((a, b) => dueOf(b.list) - dueOf(a.list));
  const payTotal = paying ? billTotals(paying).total : 0;
  const manifestsDue = new Set(all.filter(({ b }) => b.status === 'Payment due').map(({ r }) => r.m.id)).size;
  return (
    <>
      <AppBar title={t('Bills')} subtitle={`${d.dueBills.length} ${t('unpaid')} · ${manifestsDue} ${t('manifests')}`} />
      <Page>
        <Segments value={tab} onChange={setTab} options={[['due', 'Due', d.dueBills.length], ['paid', 'Paid', all.length - d.dueBills.length], ['all', 'All', all.length]]} />
        {ordered.length === 0 && <MCard sx={{ mt: 2 }}><Empty>{t(tab === 'due' ? 'Nothing to pay. Every bill is paid.' : 'No bill here yet.')}</Empty></MCard>}
        {ordered.map(({ r, list }) => (
          <Box key={r.m.id} sx={{ mt: 2 }}>
            <ButtonBase onClick={() => openManifest(navigate, r.m.id)} sx={{ width: '100%', display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 1, px: 0.25, mb: 1, borderRadius: 1, textAlign: 'left' }}>
              <Typography variant="caption" color="text.secondary" noWrap sx={{ minWidth: 0 }}>{t('Manifest')} {r.m.id} · {r.m.exporter}</Typography>
              {dueOf(list) > 0 && <Typography variant="caption" sx={{ fontWeight: 600, flexShrink: 0 }}>{formatBDT(dueOf(list))}</Typography>}
            </ButtonBase>
            <Stack spacing={1.25}>
              {list.sort((a, b) => (a.status === b.status ? (a.raisedAt < b.raisedAt ? -1 : 1) : a.status === 'Payment due' ? -1 : 1))
                .map((b) => <ImporterBillCard key={b.id} p={p} b={b} onPay={() => setPaying(b)} />)}
            </Stack>
          </Box>
        ))}
      </Page>
      <PayDialog
        mobile container={frame} bill={paying}
        amount={payTotal} onClose={() => setPaying(null)}
        onPaid={(method) => {
          p.payBill(paying.id, method, importerName(d.bin));
          toast(`${paying.paymentId} ${tr('paid')}: ${formatBDT(payTotal)}`);
          setPaying(null);
        }}
      />
    </>
  );
}

// ----- Alerts -----

export const IMPORTER_ALERT_FILTERS = [['all', 'All'], ['action', 'Action needed'], ['customs', 'Customs'], ['bills', 'Bills'], ['agents', 'Agents']];

export function useImporterAlerts(d) {
  const p = usePort();
  const out = [];
  d.approval.forEach((r) => out.push({
    id: `ag-${r.m.id}-${r.missing}`, cat: 'action', tone: 'yellow', Icon: BusinessCenterRoundedIcon, at: r.m.receivedAt, mid: r.m.id,
    title: r.missing === r.units.length ? 'New manifest needs a C&F agent' : 'A Bill of Entry needs a C&F agent',
    detail: `${r.m.id} · ${r.goods} · ${r.missing} ${tr(r.missing === 1 ? 'Bill of Entry' : 'Bills of Entry')} ${tr('without an agent')}`, actions: ['assign'],
  }));
  d.rows.filter((r) => !r.done).forEach((r) => {
    r.units.filter((u) => u.agency && !u.boe?.release && p.licenceProblem(u.agency)).forEach((u) => out.push({
      id: `lic-${u.key}-${u.agency}`, cat: 'action', sub: 'agents', tone: 'red', Icon: WarningAmberRoundedIcon, at: r.m.receivedAt, mid: r.m.id,
      title: "Your agent's licence is not valid", detail: `${agencyName(u.agency)} · ${unitTitle(u)} · ${tr('choose another agent')}`, actions: ['view'],
    }));
    r.holds.forEach((h) => out.push({
      id: `hold-${h.id}`, cat: 'customs', tone: 'red', Icon: ShieldRoundedIcon, at: h.at, mid: r.m.id,
      title: `${h.body} ${tr('hold on your goods')}`, detail: `${r.m.id} · ${h.reason}`,
    }));
    r.bills.filter((b) => b.status === 'Payment due').forEach((b) => {
      const late = daysDue(b);
      out.push(late >= 1
        ? { id: `od-${b.id}`, cat: 'action', sub: 'bills', tone: 'red', Icon: ReceiptLongRoundedIcon, at: b.raisedAt, bill: b, mid: r.m.id, title: `${tr('Bill overdue')} ${late} ${tr(late === 1 ? 'day' : 'days')}`, detail: `${formatBDT(billTotals(b).total)} · ${r.m.id}`, actions: ['pay'] }
        : { id: `nb-${b.id}`, cat: 'bills', tone: 'yellow', Icon: ReceiptLongRoundedIcon, at: b.raisedAt, bill: b, mid: r.m.id, title: 'New bill to pay', detail: `${formatBDT(billTotals(b).total)} · ${r.m.id}`, actions: ['pay'] });
    });
  });
  d.rows.forEach((r) => {
    r.units.filter((u) => u.boe?.release).forEach((u) => out.push({
      id: `rel-${u.boe.id}`, cat: 'customs', tone: 'blue', Icon: ShieldRoundedIcon, at: u.boe.release.at, mid: r.m.id,
      title: 'Customs released your goods', detail: `${unitTitle(u)} · ${u.lines.map((l) => l.goods).join(', ')} · ${u.boe.release.ref}`,
    }));
    r.units.filter((u) => u.agency).forEach((u) => {
      const at = u.lines.map((l) => r.m.lineTaggedAt?.[l.id]).filter(Boolean).sort().pop();
      if (at) out.push({ id: `as-${u.key}-${u.agency}`, cat: 'agents', tone: 'green', Icon: PeopleAltRoundedIcon, at, mid: r.m.id, title: `${agencyName(u.agency)} ${tr('assigned')}`, detail: `${unitTitle(u)} · ${r.m.id}` });
    });
    r.bills.filter((b) => b.status !== 'Payment due' && b.paidAt).forEach((b) => out.push({
      id: `pd-${b.id}`, cat: 'bills', tone: 'green', Icon: CreditCardRoundedIcon, at: b.paidAt, mid: r.m.id,
      title: 'Payment received', detail: `${formatBDT(billTotals(b).total)} · ${b.paymentId} · ${tr('paid by')} ${b.paidBy ?? agencyName(b.party)}`,
    }));
  });
  return out.filter((a) => a.at).sort((a, b) => (a.cat === 'action') === (b.cat === 'action') ? (a.at < b.at ? 1 : -1) : a.cat === 'action' ? -1 : 1);
}

function AlertItem({ a, unread, onOpen, onAction }) {
  const t = useT();
  const tone = TONES[a.tone];
  const { Icon } = a;
  return (
    <Box sx={{ bgcolor: 'background.paper', borderRadius: '16px', border: 1, borderColor: 'divider', opacity: unread ? 1 : 0.78, position: 'relative' }}>
      <ButtonBase onClick={onOpen} sx={{ display: 'flex', alignItems: 'flex-start', gap: 1.5, width: '100%', textAlign: 'left', p: 1.75, pb: a.actions ? 0 : 1.75, borderRadius: '16px' }}>
        <Box sx={{ width: 36, height: 36, borderRadius: '10px', flexShrink: 0, display: 'grid', placeItems: 'center', bgcolor: tone.bg, color: tone.fg }}><Icon sx={{ fontSize: 20 }} /></Box>
        <Box sx={{ minWidth: 0, flex: 1, pr: 1.5 }}>
          <Typography variant="subtitle2" sx={{ fontWeight: 700, lineHeight: 1.35 }}>{t(a.title)}</Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mt: 0.25, fontSize: 13, lineHeight: 1.45 }}>{a.detail}</Typography>
          <Typography variant="caption" sx={{ color: 'text.disabled', display: 'block', mt: 0.5 }}>{ago(a.at)}</Typography>
        </Box>
      </ButtonBase>
      {a.actions && (
        <Stack direction="row" spacing={1} sx={{ justifyContent: 'flex-end', mx: 1.75, mt: 1.5, py: 1.5, borderTop: '1px dashed', borderColor: 'divider' }}>
          {a.actions.map((k) => (
            <Button key={k} size="small" variant="contained" onClick={() => onAction(k)} sx={ALERT_BUTTON}>{t({ assign: 'Assign agent', view: 'View', pay: 'Pay' }[k])}</Button>
          ))}
        </Stack>
      )}
      {unread && <Box sx={{ position: 'absolute', right: 14, top: 18, width: 8, height: 8, borderRadius: '50%', bgcolor: 'primary.main' }} />}
    </Box>
  );
}

export function ImporterAlerts() {
  const t = useT();
  const p = usePort();
  const navigate = useNavigate();
  const { frame, toast } = useShell();
  const d = useImporter();
  const all = useImporterAlerts(d);
  const [read, setRead] = useStoredState('impAlertsRead', NO_READ);
  const [filter, setFilter] = useState('all');
  const [paying, setPaying] = useState(null);
  const isUnread = (a) => !read[a.id];
  const markRead = (a) => { if (isUnread(a)) setRead((x) => ({ ...x, [a.id]: true })); };
  const shown = all.filter((a) => filter === 'all' || a.cat === filter || a.sub === filter);
  const actionCount = all.filter((a) => a.cat === 'action').length;
  const unreadCount = all.filter(isUnread).length;
  const groups = [];
  const push = (k, a) => { let g = groups.find((x) => x.key === k); if (!g) { g = { key: k, items: [] }; groups.push(g); } g.items.push(a); };
  shown.filter((a) => a.cat === 'action').forEach((a) => push('Action needed', a));
  shown.filter((a) => a.cat !== 'action').forEach((a) => push(dayGroup(a.at), a));
  const open = (a) => { markRead(a); if (a.mid) openManifest(navigate, a.mid); };
  const act = (a, k) => { markRead(a); if (k === 'pay') setPaying(a.bill); else openManifest(navigate, a.mid); };
  return (
    <>
      <AppBar title={t('Alerts')} subtitle={`${unreadCount} ${t('unread')}`} />
      <Page>
        <Stack direction="row" spacing={0.75} sx={{ overflowX: 'auto', mx: -2, px: 2, mb: 1.25, '&::-webkit-scrollbar': { display: 'none' } }}>
          {IMPORTER_ALERT_FILTERS.map(([k, label]) => {
            const on = filter === k;
            return (
              <ButtonBase key={k} onClick={() => setFilter(k)} aria-pressed={on} sx={{
                flexShrink: 0, px: 1.5, py: '7px', borderRadius: 99, fontSize: 13, fontWeight: on ? 600 : 500, border: 1,
                borderColor: on ? 'text.primary' : 'divider', bgcolor: on ? 'text.primary' : 'background.paper', color: on ? 'background.paper' : 'text.secondary',
              }}>
                {t(label)}{k === 'action' && actionCount ? ` ${actionCount}` : ''}
              </ButtonBase>
            );
          })}
        </Stack>
        {unreadCount > 0 && (
          <Stack direction="row" justifyContent="flex-end" sx={{ mb: 0.5 }}>
            <ButtonBase onClick={() => setRead(Object.fromEntries(all.map((a) => [a.id, true])))} sx={{ color: 'primary.main', fontSize: 13, fontWeight: 500, px: 0.5, py: 0.5, borderRadius: 1 }}>{t('Mark all read')}</ButtonBase>
          </Stack>
        )}
        {groups.length === 0 && <MCard><Empty>{t('No alert here.')}</Empty></MCard>}
        {groups.map((g) => (
          <Box key={g.key} sx={{ mb: 1 }}>
            <Typography variant="caption" sx={{ display: 'block', color: 'text.secondary', fontWeight: 600, letterSpacing: 0.4, textTransform: 'uppercase', mx: 0.25, mt: 1.5, mb: 1 }}>{t(g.key)}</Typography>
            <Stack spacing={1}>
              {g.items.map((a) => <AlertItem key={a.id} a={a} unread={isUnread(a)} onOpen={() => open(a)} onAction={(k) => act(a, k)} />)}
            </Stack>
          </Box>
        ))}
      </Page>
      <PayDialog
        mobile container={frame} bill={paying} amount={paying ? billTotals(paying).total : 0}
        onClose={() => setPaying(null)}
        onPaid={(method) => { p.payBill(paying.id, method, importerName(d.bin)); toast(`${paying.paymentId} ${tr('paid')}: ${formatBDT(billTotals(paying).total)}`); setPaying(null); }}
      />
    </>
  );
}

// ----- Profile -----

function ProfileButton({ name }) {
  const navigate = useNavigate();
  const [photo] = useStoredState('impProfilePhoto', null);
  return (
    <ButtonBase aria-label={tr('Profile')} onClick={() => navigate(`${BASE}/profile`)} sx={{ borderRadius: '50%' }}>
      <Avatar src={photo ?? undefined} alt={name} sx={{ width: 40, height: 40, fontSize: 14, fontWeight: 700, bgcolor: 'primary.lighter', color: 'primary.darker' }}>{initials(name)}</Avatar>
    </ButtonBase>
  );
}

export function ImporterProfile() {
  const t = useT();
  const navigate = useNavigate();
  const { lang, setLang } = useLanguage();
  const d = useImporter();
  const [notify, setNotify] = useStoredState('impNotifications', true);
  const [cases] = useStoredState('importerCases', NO_CASES);
  const [photo, setPhoto] = useStoredState('impProfilePhoto', null);
  const { toast } = useShell();
  const file = useRef(null);
  const mine = cases.filter((c) => c.bin === d.bin);
  const agents = {};
  d.rows.filter((r) => !r.done).forEach((r) => r.units.forEach((u) => { if (u.agency) agents[u.agency] = (agents[u.agency] ?? 0) + 1; }));
  const pick = (e) => {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f) return;
    const reader = new FileReader();
    reader.onload = () => { setPhoto(reader.result); toast(tr('Photo updated')); };
    reader.readAsDataURL(f);
  };
  return (
    <>
      <AppBar title={t('Profile')} back={BASE} />
      <Page>
        <Stack alignItems="center" sx={{ pt: 1, pb: 3 }}>
          <ButtonBase onClick={() => file.current?.click()} aria-label={t('Change photo')} sx={{ borderRadius: '50%' }}>
            <Avatar src={photo ?? undefined} sx={{ width: 88, height: 88, fontSize: 30, fontWeight: 700, bgcolor: 'primary.lighter', color: 'primary.darker' }}>{initials(d.session.name)}</Avatar>
          </ButtonBase>
          <input ref={file} type="file" accept="image/*" hidden onChange={pick} />
          <Typography variant="h6" sx={{ mt: 1.5, fontSize: 18 }}>{d.session.name}</Typography>
          <Typography variant="body2" color="text.secondary">{importerName(d.bin)} · {t('Importer')}</Typography>
        </Stack>
        <Section title="Company">
          <MCard>
            <Row label="Company">{importerName(d.bin)}</Row>
            <Row label="BIN">{d.bin}</Row>
            <Row label="Username">{d.session.username}</Row>
          </MCard>
        </Section>
        <Section title="Your C&F agents">
          <MCard sx={{ '& > div': { py: 0.5 } }}>
            {Object.keys(agents).length === 0 && <Empty>{t('No agent is working for you right now.')}</Empty>}
            {Object.entries(agents).map(([ain, n], i) => (
              <Stack key={ain} direction="row" alignItems="center" spacing={1.5} sx={{ py: 1.25, borderTop: i ? 1 : 0, borderColor: 'divider' }}>
                <AgencyAvatar ain={ain} size={32} />
                <Box sx={{ flex: 1, minWidth: 0 }}>
                  <Typography variant="body2" sx={{ fontWeight: 600 }} noWrap>{agencyName(ain)}</Typography>
                  <Typography variant="caption" color="text.secondary">AIN {ain}</Typography>
                </Box>
                <Label>{n} {t(n === 1 ? 'Bill of Entry' : 'Bills of Entry')}</Label>
              </Stack>
            ))}
          </MCard>
        </Section>
        {mine.length > 0 && (
          <Section title="Cases with Customs">
            <MCard sx={{ '& > div': { py: 0.5 } }}>
              {mine.map((c, i) => (
                <Stack key={c.id} direction="row" alignItems="center" spacing={1.5} sx={{ py: 1.25, borderTop: i ? 1 : 0, borderColor: 'divider' }}>
                  <HistoryRoundedIcon sx={{ fontSize: 20, color: 'text.secondary' }} />
                  <Box sx={{ flex: 1, minWidth: 0 }}>
                    <Typography variant="body2" sx={{ fontWeight: 600 }}>{c.id} · {c.mid}</Typography>
                    <Typography variant="caption" color="text.secondary">{t('BIN mismatch')} · {formatDate(c.at)}</Typography>
                  </Box>
                  <Label color="warning">{t(c.status)}</Label>
                </Stack>
              ))}
            </MCard>
          </Section>
        )}
        <Section title="Settings">
          <MCard sx={{ '& > div': { py: 0.5 } }}>
            <Stack direction="row" alignItems="center" spacing={1.5} sx={{ py: 1.25 }}>
              <PhoneRoundedIcon sx={{ fontSize: 20, color: 'text.secondary' }} />
              <Typography variant="body2" sx={{ flex: 1 }}>{t('Phone')}</Typography>
              <Typography variant="body2" sx={{ fontWeight: 600 }}>{d.session.phone ?? '–'}</Typography>
            </Stack>
            <Stack direction="row" alignItems="center" spacing={1.5} sx={{ py: 1, borderTop: 1, borderColor: 'divider' }}>
              <TranslateRoundedIcon sx={{ fontSize: 20, color: 'text.secondary' }} />
              <Typography variant="body2" sx={{ flex: 1 }}>{t('Language')}</Typography>
              <Stack direction="row" sx={{ p: 0.5, borderRadius: 1.5, bgcolor: 'background.neutral' }}>
                {[['en', 'English'], ['bn', 'বাংলা']].map(([v, l]) => (
                  <ButtonBase key={v} onClick={() => setLang(v)} aria-pressed={lang === v} sx={{ px: 1.5, height: 32, borderRadius: 1, fontSize: 14, fontWeight: 600, fontFamily: 'inherit', color: lang === v ? 'text.primary' : 'text.secondary', bgcolor: lang === v ? 'background.paper' : 'transparent', boxShadow: lang === v ? 1 : 0 }}>{l}</ButtonBase>
                ))}
              </Stack>
            </Stack>
            <Stack direction="row" alignItems="center" spacing={1.5} sx={{ py: 0.75, borderTop: 1, borderColor: 'divider' }}>
              <NotificationsNoneRoundedIcon sx={{ fontSize: 20, color: 'text.secondary' }} />
              <Typography variant="body2" sx={{ flex: 1 }}>{t('Notifications')}</Typography>
              <Switch checked={notify} onChange={(e) => setNotify(e.target.checked)} inputProps={{ 'aria-label': t('Notifications') }} />
            </Stack>
          </MCard>
        </Section>
        <Button fullWidth size="large" variant="outlined" color="error" startIcon={<LogoutRoundedIcon />} onClick={() => { setMobileSession(null); navigate('/mobile', { replace: true }); }} sx={{ borderColor: 'error.main', mb: 2 }}>
          {t('Sign out')}
        </Button>
      </Page>
    </>
  );
}

// ----- Sign in: one screen for the C&F agent and the importer (product owner, 2026-12-14) -----
// Test build: choose a role and tap Log in, no username or password (product owner, 2026-12-17).

export function MobileLogin() {
  const t = useT();
  const navigate = useNavigate();
  const [lastRole, setLastRole] = useStoredState('mobileLastRole', 'cf');
  const [role, setRole] = useState(lastRole);
  const [online, setOnline] = useState(navigator.onLine);
  useEffect(() => {
    const on = () => setOnline(navigator.onLine);
    window.addEventListener('online', on); window.addEventListener('offline', on);
    return () => { window.removeEventListener('online', on); window.removeEventListener('offline', on); };
  }, []);
  const acc = ACCOUNTS.find((a) => a.role === role);
  const submit = (e) => {
    e.preventDefault();
    if (!online) return;
    setLastRole(role);
    setMobileSession(acc);
    navigate(role === 'importer' ? BASE : '/cf-mobile', { replace: true });
  };
  const roles = [['cf', 'C&F Agent', 'Clearing and forwarding'], ['importer', 'Importer', 'Trader / consignee']];
  return (
    <Box component="form" noValidate onSubmit={submit} sx={{
      position: 'relative', flex: 1, minHeight: 0, overflowY: 'auto', display: 'flex', flexDirection: 'column',
      px: 2.5, pt: 'calc(64px + env(safe-area-inset-top))', pb: 'calc(24px + env(safe-area-inset-bottom))',
      // The artwork's own sky colours, carried up the whole screen so the illustration can sit small at the bottom.
      background: `linear-gradient(to bottom, ${SKY_TOP}, ${SKY_BOTTOM})`,
    }}>
      <Box aria-hidden sx={{
        position: 'absolute', left: 0, right: 0, bottom: 0, height: 300, pointerEvents: 'none',
        backgroundImage: `url("${portView}")`, backgroundSize: 'cover', backgroundPosition: 'center bottom',
        // Fade the artwork's sky into the screen gradient so there is no seam.
        maskImage: 'linear-gradient(to bottom, transparent, black 45%)', WebkitMaskImage: 'linear-gradient(to bottom, transparent, black 45%)',
      }} />
      <Stack alignItems="center" sx={{ position: 'relative', mb: 5.5, textAlign: 'center' }}>
        <Box component="img" src={blpaLogo} alt={t('Bangladesh Land Port Authority')} sx={{ width: 72, height: 72, mb: 1.5 }} />
        <Typography variant="h6">{t('Land Port Services')}</Typography>
        <Typography variant="body2" color="grey.700">{t('Integrated Border Management System')}</Typography>
        <Stack direction="row" alignItems="center" spacing={1.25} sx={{ mt: 1.5 }}>
          <Typography variant="caption" sx={{ color: 'primary.dark' }}>{t('Developed by')}</Typography>
          <Box component="img" src={seliseLogo} alt="SELISE digital platforms" sx={{ height: 32, width: 'auto', display: 'block' }} />
        </Stack>
      </Stack>
      {/* See-through card with a hairline border, so the sky shows behind it (Figma "Mobile / Sign in", 2026-12-21). */}
      <Box sx={{ position: 'relative', borderRadius: '20px', border: '0.25px solid', borderColor: 'primary.dark', p: 2.5 }}>
        <Typography variant="subtitle2" sx={{ mb: 1 }}>{t('Sign in as')}</Typography>
        <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 1.25, mb: 2 }} role="radiogroup" aria-label={t('Sign in as')}>
          {roles.map(([k, label, sub]) => {
            const on = role === k;
            return (
              <ButtonBase key={k} role="radio" aria-checked={on} onClick={() => setRole(k)} sx={{
                display: 'block', textAlign: 'left', p: 1.5, borderRadius: '14px', border: on ? 2 : 1, minHeight: 84,
                borderColor: on ? 'primary.main' : 'divider', bgcolor: on ? (th) => alpha(th.palette.primary.main, 0.16) : 'background.paper',
              }}>
                <Typography variant="subtitle1" sx={{ fontWeight: 700, color: on ? 'primary.darker' : 'text.primary' }}>{t(label)}</Typography>
                <Typography variant="body2" sx={{ color: on ? 'primary.darker' : 'text.secondary', lineHeight: 1.3 }}>{t(sub)}</Typography>
              </ButtonBase>
            );
          })}
        </Box>
        <Stack direction="row" spacing={1.25} alignItems="center" sx={{ mb: 2, px: 1.5, py: 1.25, borderRadius: '14px', bgcolor: 'grey.50' }}>
          <BadgeRoundedIcon sx={{ fontSize: 20, color: 'text.secondary', flexShrink: 0 }} />
          <Box sx={{ minWidth: 0 }}>
            <Typography variant="caption" color="text.secondary" component="div">{t("You'll sign in as")}</Typography>
            <Typography variant="body2" sx={{ fontWeight: 600 }} noWrap>
              {acc.name} · {role === 'importer' ? importerName(acc.bin) : agencyName(acc.ain)}
            </Typography>
          </Box>
        </Stack>
        {!online && <Alert severity="warning" sx={{ mb: 1.5 }}>{t('No connection. Check your internet, then log in.')}</Alert>}
        <Button type="submit" fullWidth size="large" variant="contained" disabled={!online} sx={{ height: 52, fontSize: 16 }}>{t('Log in')}</Button>
        <Typography variant="caption" color="text.secondary" component="p" sx={{ textAlign: 'center', mt: 2 }}>{t('Bangladesh Land Port Authority · Test build, no password needed')}</Typography>
      </Box>
    </Box>
  );
}

export function MobileLoginApp() {
  return <MobileShell base="/mobile" tabs={[]} bare />;
}
