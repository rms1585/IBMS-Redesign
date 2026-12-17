import { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { Avatar, Badge, Box, Button, ButtonBase, Chip, ClickAwayListener, Drawer, IconButton, InputBase, Paper, Stack, Switch, TextField, Typography } from '@mui/material';
import { alpha } from '@mui/material/styles';
import { Navigate, Outlet, useLocation, useNavigate, useParams } from 'react-router-dom';
import {
  AddRoundedIcon, ChevronLeftRoundedIcon, ChevronRightRoundedIcon, CloseRoundedIcon, SearchRoundedIcon, TuneRoundedIcon, CreditCardRoundedIcon, DescriptionRoundedIcon, HomeRoundedIcon,
  NotificationsNoneRoundedIcon, RvHookupRoundedIcon, WarningAmberRoundedIcon, NorthEastRoundedIcon, CheckRoundedIcon, KeyboardArrowDownRoundedIcon, AccessTimeRoundedIcon, SignpostRoundedIcon, ScaleRoundedIcon,
  WarehouseRoundedIcon, CheckCircleRoundedIcon, LocalShippingRoundedIcon, UploadFileRoundedIcon, ReceiptLongRoundedIcon, ShieldRoundedIcon,
  AdminPanelSettingsRoundedIcon, TranslateRoundedIcon, PhotoCameraRoundedIcon, LogoutRoundedIcon, BadgeRoundedIcon, PhoneRoundedIcon,
} from '../components/icons';
import { DOC_TYPES, withSeedDocs } from '../pages/CfExtras';
import Label from '../components/Label';
import PayDialog from '../components/PayDialog';
import { agencyOf, assignedAtFor, billTotals, importerName, lineAgency, usePort, useStoredState } from '../demo/PortStore';
import { formatBDT, formatBoe, formatDate, formatDateTime, formatDuration, formatKg, tons } from '../demo/format';
import { StatusPill } from '../demo/ui';
import { tr, useLanguage, useT } from '../i18n/LanguageContext';
import { setMobileSession, useMobileSession } from './session';
import { useCfManifests } from '../pages/CfPortal';
import { billForOf, manifestBills } from '../pages/CfManifest';
import { BD_CLASSES, INDIAN_CLASSES, INITIAL_BD, LiveStatus, bdSteps, indianSteps, routeOf } from '../pages/CfTrucks';
import { useFreshForm } from '../components/FormDrawer';
import { dayKey } from '../demo/format';

// The C&F portal as a phone app (product owner, 2026-12-09): its own shell with an app bar and a five-tab bottom
// navigation, not the web portal made responsive. On a desktop it shows inside a phone-sized frame.

const BASE = '/cf-mobile';
const TABS = [
  { path: '', label: 'Home', Icon: HomeRoundedIcon },
  { path: 'manifests', label: 'Manifests', Icon: DescriptionRoundedIcon },
  { path: 'trucks', label: 'Trucks', Icon: RvHookupRoundedIcon },
  { path: 'bills', label: 'Bills', Icon: CreditCardRoundedIcon },
  { path: 'alerts', label: 'Alerts', Icon: NotificationsNoneRoundedIcon },
];

const Shell = createContext({ frame: null, toast: () => {} });
export const useShell = () => useContext(Shell);

function useIsPhone() {
  const query = '(max-width: 600px)';
  const [phone, setPhone] = useState(() => window.matchMedia(query).matches);
  useEffect(() => {
    const mq = window.matchMedia(query);
    const on = () => setPhone(mq.matches);
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);
  return phone;
}

function BottomNav({ base, tabs, badges = {} }) {
  const t = useT();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const current = pathname.replace(base, '').split('/')[1] ?? '';
  return (
    <Box component="nav" aria-label={t('Main')} sx={{ display: 'flex', borderTop: 1, borderColor: 'divider', bgcolor: 'background.paper', px: 0.5, pt: 1, pb: 'calc(8px + env(safe-area-inset-bottom))' }}>
      {tabs.map(({ path, label, Icon }) => {
        const on = current === path;
        return (
          <ButtonBase
            key={label}
            onClick={() => navigate(path ? `${base}/${path}` : base)}
            aria-current={on ? 'page' : undefined}
            sx={{ flex: 1, flexDirection: 'column', gap: 0.5, py: 0.5, borderRadius: 2, color: on ? 'primary.main' : 'text.secondary' }}
          >
            <Box sx={{ px: 2, py: 0.5, borderRadius: 99, bgcolor: on ? (th) => alpha(th.palette.primary.main, 0.1) : 'transparent', display: 'flex', transition: 'background-color .2s' }}>
              <Badge badgeContent={badges[path] ?? 0} color="error" max={99}><Icon fontSize="small" /></Badge>
            </Box>
            <Typography variant="caption" sx={{ fontWeight: on ? 700 : 600, lineHeight: 1 }}>{t(label)}</Typography>
          </ButtonBase>
        );
      })}
    </Box>
  );
}

export function AppBar({ title, subtitle, back, right }) {
  const navigate = useNavigate();
  return (
    <Stack direction="row" alignItems="center" spacing={1} sx={{ px: back ? 1 : 2.5, pt: 'calc(12px + env(safe-area-inset-top))', pb: 1.5, bgcolor: 'background.paper', borderBottom: 1, borderColor: 'divider', minHeight: 64 }}>
      {back && <IconButton aria-label={tr('Back')} onClick={() => navigate(back)}><ChevronLeftRoundedIcon /></IconButton>}
      <Box sx={{ minWidth: 0 }}>
        <Typography variant="h6" noWrap sx={{ fontSize: 18, lineHeight: 1.3 }}>{title}</Typography>
        {subtitle && <Typography variant="caption" color="text.secondary" noWrap component="div">{subtitle}</Typography>}
      </Box>
      {right && <Box sx={{ ml: 'auto !important', flexShrink: 0 }}>{right}</Box>}
    </Stack>
  );
}

function Toast({ text, onClose }) {
  useEffect(() => {
    if (!text) return undefined;
    const id = setTimeout(onClose, 3200);
    return () => clearTimeout(id);
  }, [text, onClose]);
  if (!text) return null;
  return (
    <Box role="status" sx={{ position: 'absolute', left: 16, right: 16, bottom: 92, zIndex: 20, px: 2, py: 1.5, borderRadius: 2, bgcolor: 'grey.900', color: 'common.white', boxShadow: 6 }}>
      <Typography variant="body2">{text}</Typography>
    </Box>
  );
}

// The layout route: frame, page area and (on top-level tabs) the bottom navigation.
// Only a signed-in C&F agent gets in; anyone else starts at the sign-in screen (product owner, 2026-12-17).
export default function CfMobileApp() {
  const session = useMobileSession();
  if (session?.role !== 'cf') return <Navigate to="/mobile" replace />;
  return <MobileShell base={BASE} tabs={TABS} />;
}

// The phone frame both apps share (product owner, 2026-12-14): the C&F app and the importer app look the same.
export function MobileShell({ base, tabs, badges, bare = false }) {
  const phone = useIsPhone();
  const { pathname } = useLocation();
  const frame = useRef(null);
  const [frameEl, setFrameEl] = useState(null);
  const [msg, setMsg] = useState('');
  const nested = bare || pathname.replace(base, '').split('/').filter(Boolean).length > 1;
  useEffect(() => setFrameEl(frame.current), []);
  const app = (
    <Box ref={frame} sx={{ position: 'relative', display: 'flex', flexDirection: 'column', height: '100%', overflow: 'hidden', bgcolor: 'background.neutral', transform: 'translateZ(0)' }}>
      <Shell.Provider value={{ frame: frameEl, toast: setMsg }}>
        <Box sx={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column' }}>
          <Outlet />
        </Box>
        {!nested && <BottomNav base={base} tabs={tabs} badges={badges} />}
        <Toast text={msg} onClose={() => setMsg('')} />
      </Shell.Provider>
    </Box>
  );
  if (phone) return <Box sx={{ height: '100dvh' }}>{app}</Box>;
  return (
    <Box sx={{ minHeight: '100vh', display: 'grid', placeItems: 'center', bgcolor: 'grey.200', py: 3 }}>
      <Box sx={{ width: 390, height: 'min(844px, calc(100vh - 48px))', borderRadius: '44px', border: '10px solid', borderColor: 'grey.900', overflow: 'hidden', boxShadow: 12, bgcolor: 'background.paper' }}>
        {app}
      </Box>
    </Box>
  );
}

// ----- Shared pieces -----

export function Page({ children }) {
  return <Box sx={{ flex: 1, minHeight: 0, overflowY: 'auto', WebkitOverflowScrolling: 'touch', px: 2, py: 2 }}>{children}</Box>;
}

export function MCard({ children, onClick, sx }) {
  const content = <Box sx={{ p: 2, width: '100%', textAlign: 'left' }}>{children}</Box>;
  return (
    <Box sx={{ bgcolor: 'background.paper', borderRadius: '16px', border: 1, borderColor: 'divider', overflow: 'hidden', ...sx }}>
      {onClick ? <ButtonBase onClick={onClick} sx={{ width: '100%', display: 'block' }}>{content}</ButtonBase> : content}
    </Box>
  );
}

export function Section({ title, extra, children }) {
  return (
    <Box sx={{ mb: 3 }}>
      <Stack direction="row" alignItems="center" justifyContent="space-between" sx={{ mb: 1.25, px: 0.5, minHeight: 32 }}>
        <Typography variant="subtitle1" component="h2" sx={{ fontWeight: 700 }}>{tr(title)}</Typography>
        {extra}
      </Stack>
      {children}
    </Box>
  );
}

export function Row({ label, children }) {
  return (
    <Stack direction="row" justifyContent="space-between" spacing={2} sx={{ py: 0.5 }}>
      <Typography variant="body2" color="text.secondary" sx={{ flexShrink: 0 }}>{tr(label)}</Typography>
      <Typography variant="body2" sx={{ fontWeight: 600, textAlign: 'right', minWidth: 0, overflowWrap: 'anywhere' }}>{children}</Typography>
    </Stack>
  );
}

const RouteTags = ({ routes }) => routes.map((x) => <Label key={x} color={x === 'Transshipment' ? 'success' : 'default'}>{tr(x)}</Label>);

export function Empty({ children }) {
  return <Typography variant="body2" color="text.secondary" sx={{ textAlign: 'center', py: 6, px: 3 }}>{children}</Typography>;
}

// ----- Home: the officer's dashboard (product owner, 2026-12-09) -----
// Top to bottom by urgency: what blocks work, what waits on the officer, where the trucks are, what is owed, what
// happened. Every figure opens the list behind it.

const HOUR = 3600000;
const lastStep = (steps) => steps.reduce((last, x) => (x.at ? x : last), steps[0]);

function useDashboard() {
  const p = usePort();
  const { ain, agency, needApproval, listed, approve, reject } = useCfManifests();
  const [bdAll] = useStoredState('cfBangladeshiTrucks', INITIAL_BD);
  const mine = listed.filter((r) => r.kind === 'Import' && r.open).map((r) => ({ r, m: p.manifest(r.id) })).filter((x) => x.m);
  const ids = new Set(mine.map((x) => x.m.id));
  const myLines = (m) => m.lines.filter((l) => lineAgency(m, l) === ain);

  // Alerts: anything that stops work outright.
  const alerts = [];
  const lp = p.licenceProblem(ain);
  if (lp) alerts.push(lp);
  else {
    const to = agency.licence?.validTo;
    const days = to ? Math.ceil((new Date(to) - Date.now()) / 86400000) : null;
    if (days !== null && days <= 30) alerts.push(`${tr('Licence renews in')} ${days} ${tr('days')}`);
  }
  if (p.state.bnswDown) alerts.push(tr('BNSW is down. Bills of Entry are keyed by hand.'));
  mine.forEach(({ m }) => p.holdsOnManifest(m.id).forEach((h) => alerts.push(`${h.body} ${tr('hold on')} ${m.id}: ${h.reason}`)));

  // Trucks inside the port now: foreign trucks past the gate, inland trucks past the inland gate, longest wait first.
  const trucks = [];
  mine.forEach(({ m }) => {
    p.state.visits.filter((v) => v.manifests.includes(m.id) && v.kind !== 'inland' && v.gateIn && !v.exitAt)
      .forEach((v) => { const x = lastStep(indianSteps(v)); trucks.push({ id: v.id, plate: v.plate, mid: m.id, kind: 'Foreign', now: x.now, at: x.at }); });
    (bdAll[m.id] ?? []).filter((b) => b.gateAt && !b.exitAt)
      .forEach((b) => { const x = lastStep(bdSteps(b)); trucks.push({ id: b.id, plate: b.plate, mid: m.id, kind: 'Inland', now: x.now, at: x.at }); });
  });
  trucks.sort((x, y) => (x.at < y.at ? -1 : 1));
  const longWait = trucks.filter((x) => Date.now() - new Date(x.at) > 2 * HOUR).length;

  const awaiting = mine.reduce((n, { m }) => n + myLines(m).filter((l) => { const b = p.boeOfLine(l.id); return b && !b.release; }).length, 0);

  // Money owed, by how long the bill has waited.
  const due = p.state.bills.filter((b) => b.party === ain && b.status === 'Payment due');
  const age = (b) => (Date.now() - new Date(b.raisedAt)) / 86400000;
  const sum = (list) => list.reduce((n, b) => n + billTotals(b).total, 0);
  const buckets = [
    { label: 'Today', amount: sum(due.filter((b) => age(b) < 1)), color: 'success.main' },
    { label: '1 to 3 days', amount: sum(due.filter((b) => age(b) >= 1 && age(b) <= 3)), color: 'warning.main' },
    { label: 'Over 3 days', amount: sum(due.filter((b) => age(b) > 3)), color: 'error.main' },
  ];
  const owed = sum(due);

  return { agency, needApproval, approve, reject, alerts, trucks, longWait, awaiting, buckets, owed, dueCount: due.length, open: mine.length };
}

// Staggered tiles (product owner, 2026-12-09): a tall and a short tile per column, title top left, a round arrow top
// right, the figure and its note bottom left. The first tile is the brand green, the rest white with a green arrow.
export function Tile({ label, value, unit, note, tall, brand, arrow, onClick }) {
  return (
    <ButtonBase onClick={onClick} sx={{
      position: 'relative', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', alignItems: 'stretch',
      textAlign: 'left', height: tall ? 200 : 128, p: 1.75, borderRadius: '16px', border: 1,
      bgcolor: brand ? 'primary.main' : 'background.paper', borderColor: brand ? 'primary.main' : 'divider',
    }}>
      <Typography variant="body2" sx={{ pr: arrow ? 4.5 : 0, lineHeight: 1.3, fontWeight: 500, color: brand ? 'primary.lighter' : 'text.secondary' }}>{tr(label)}</Typography>
      {arrow && <Box sx={{ position: 'absolute', top: 10, right: 10, width: 30, height: 30, borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', bgcolor: brand ? 'common.white' : 'grey.200', color: 'text.primary' }}>
        <NorthEastRoundedIcon sx={{ fontSize: 16 }} />
      </Box>}
      <Box sx={{ minWidth: 0 }}>
        {unit && <Typography variant="caption" sx={{ fontWeight: 600, color: brand ? 'primary.lighter' : 'text.secondary' }}>{unit}</Typography>}
        <Typography sx={{ fontSize: 30, fontWeight: 700, lineHeight: 1.1, color: brand ? 'common.white' : 'text.primary' }}>{value}</Typography>
        <Typography variant="caption" component="div" noWrap sx={{ mt: 0.25, color: brand ? 'primary.lighter' : 'text.secondary' }}>{note}</Typography>
      </Box>
    </ButtonBase>
  );
}

// Need approval as compact rows, loaded a page at a time as the officer scrolls: an agency may have 20 to 200 waiting.
const PAGE = 15;
function ApprovalList({ rows, onOpen, onApprove, onReject }) {
  const t = useT();
  const [count, setCount] = useState(PAGE);
  const end = useRef(null);
  const more = count < rows.length;
  useEffect(() => {
    if (!more || !end.current) return undefined;
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) setCount((c) => c + PAGE); }, { rootMargin: '200px' });
    io.observe(end.current);
    return () => io.disconnect();
  }, [more, count]);
  if (rows.length === 0) return <MCard><Empty>{t('Nothing waiting for your approval.')}</Empty></MCard>;
  return (
    <Stack spacing={1.25}>
      {rows.slice(0, count).map((r) => (
        <MCard key={r.key}>
          <ButtonBase onClick={() => onOpen(r.id)} sx={{ display: 'block', width: '100%', textAlign: 'left', borderRadius: 1 }}>
            <Stack direction="row" justifyContent="space-between" alignItems="flex-start" spacing={1}>
              <Typography variant="subtitle1" sx={{ fontWeight: 700, lineHeight: 1.3, minWidth: 0 }} noWrap>{r.id}</Typography>
              <Stack direction="row" spacing={0.5} useFlexGap flexWrap="wrap" justifyContent="flex-end" sx={{ flexShrink: 0, rowGap: 0.5 }}>
                <Label color={r.kind === 'Export' ? 'warning' : 'info'}>{t(r.kind)}</Label>
                <RouteTags routes={r.routes} />
              </Stack>
            </Stack>
            <Typography variant="body2" color="text.secondary" noWrap>{r.client ?? r.party}</Typography>
            <Box sx={{ display: 'grid', gridTemplateColumns: 'minmax(0,1fr) minmax(0,1fr)', columnGap: 1.5, mt: 1.5, pt: 1.5, borderTop: '1px dashed', borderColor: 'divider' }}>
              <Box sx={{ minWidth: 0 }}>
                <Typography variant="caption" color="text.secondary" component="div">{t('Bill of Entry')}</Typography>
                <Typography variant="body2" sx={{ fontWeight: 600 }} noWrap>
                  {r.boes.length ? r.boes[0].replace(/\s\d{4}-\d{2}-\d{2}$/, '') : '–'}
                </Typography>
              </Box>
              <Box sx={{ minWidth: 0 }}>
                <Typography variant="caption" color="text.secondary" component="div">{t('Assigned date')}</Typography>
                <Typography variant="body2" sx={{ fontWeight: 600 }} noWrap>{formatDate(r.assigned)}</Typography>
              </Box>
            </Box>
          </ButtonBase>
          <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 1, mt: 1.5 }}>
            <Button variant="outlined" color="error" size="large" onClick={() => onReject(r)} sx={{ borderColor: 'error.main' }}>{t('Reject')}</Button>
            <Button variant="contained" size="large" onClick={() => onApprove(r)}>{t('Approve')}</Button>
          </Box>
        </MCard>
      ))}
      {more && <Box ref={end} sx={{ py: 1.5, textAlign: 'center' }}><Typography variant="caption" color="text.secondary">{t('Loading more')}</Typography></Box>}
    </Stack>
  );
}

export function MobileHome() {
  const t = useT();
  const navigate = useNavigate();
  const { toast } = useShell();
  const d = useDashboard();
  const approvals = useRef(null);
  const open = (id) => navigate(`${BASE}/manifests/${encodeURIComponent(id)}`);
  return (
    <>
      <AppBar title={d.agency.name} subtitle={`AIN ${d.agency.ain}`} right={<ProfileButton agency={d.agency} />} />
      <Page>
        {d.alerts.length > 0 && (
          <Stack spacing={1} sx={{ mb: 2 }}>
            {d.alerts.map((a) => (
              <Stack key={a} direction="row" spacing={1} alignItems="flex-start" sx={{ px: 1.5, py: 1.25, borderRadius: '16px', bgcolor: 'warning.lighter', color: 'warning.darker' }}>
                <WarningAmberRoundedIcon fontSize="small" />
                <Typography variant="body2" sx={{ fontWeight: 600 }}>{a}</Typography>
              </Stack>
            ))}
          </Stack>
        )}

        <Box sx={{ display: 'grid', gridTemplateColumns: 'minmax(0,1fr) minmax(0,1fr)', gap: 1.25, mb: 3 }}>
          <Stack spacing={1.25}>
            <Tile tall brand label="Need approval" value={d.needApproval.length} note={d.needApproval.length ? t('Manifests to review') : t('All clear')} onClick={() => approvals.current?.scrollIntoView({ behavior: 'smooth' })} />
            <Tile label="Awaiting Customs" value={d.awaiting} note={t('Lines without release')} onClick={() => navigate(`${BASE}/manifests`)} />
          </Stack>
          <Stack spacing={1.25}>
            <Tile label="Trucks at the port" value={d.trucks.length} note={d.longWait ? `${d.longWait} ${t('waiting over 2 h')}` : t('None waiting long')} onClick={() => navigate(`${BASE}/trucks`)} />
            <Tile tall arrow label="Bills due" unit="BDT" value={Math.round(d.owed).toLocaleString('en-US')} note={d.dueCount ? `${d.dueCount} ${t(d.dueCount === 1 ? 'bill unpaid' : 'bills unpaid')}` : t('All paid')} onClick={() => navigate(`${BASE}/bills`)} />
          </Stack>
        </Box>


        <Box ref={approvals} sx={{ scrollMarginTop: 8 }}>
          <Section title="Need approval" extra={d.needApproval.length > 3 && <ButtonBase onClick={() => navigate(`${BASE}/home/approvals`)} sx={{ color: 'primary.main', fontWeight: 600, fontSize: 14 }}>{t('View all')}</ButtonBase>}>
            <ApprovalList rows={d.needApproval.slice(0, 3)} onOpen={open} onApprove={(r) => { d.approve(r); toast(`${r.id} ${tr('approved')}`); }} onReject={(r) => { d.reject(r); toast(`${r.id} ${tr('rejected')}`); }} />
          </Section>
        </Box>

        <Section title="Trucks right now" extra={<ButtonBase onClick={() => navigate(`${BASE}/trucks`)} sx={{ color: 'primary.main', fontWeight: 600, fontSize: 14 }}>{t('All trucks')}</ButtonBase>}>
          <MCard sx={{ '& > div': { py: 0.5 } }}>
            {d.trucks.length === 0 && <Empty>{t('No truck of yours is inside the port.')}</Empty>}
            {d.trucks.slice(0, 4).map((x, i) => (
              <ButtonBase key={x.id} onClick={() => open(x.mid)} sx={{ display: 'flex', width: '100%', justifyContent: 'space-between', alignItems: 'center', textAlign: 'left', py: 1.25, gap: 1.5, borderTop: i ? '1px dashed' : 0, borderColor: 'divider' }}>
                <Box sx={{ minWidth: 0 }}>
                  <Typography variant="subtitle2" sx={{ fontWeight: 700 }} noWrap>{x.plate}</Typography>
                  <Typography variant="caption" color="text.secondary">{t(x.kind)} · {x.mid}</Typography>
                </Box>
                <Box sx={{ textAlign: 'right', flexShrink: 0, maxWidth: '52%' }}>
                  <Typography variant="body2" sx={{ fontWeight: 600 }} noWrap>{t(x.now)}</Typography>
                  <Typography variant="caption" sx={{ color: Date.now() - new Date(x.at) > 2 * HOUR ? 'warning.dark' : 'text.secondary', fontWeight: 600 }}>{formatDuration(x.at)}</Typography>
                </Box>
              </ButtonBase>
            ))}
          </MCard>
        </Section>

        <Section title="Bills by age" extra={<ButtonBase onClick={() => navigate(`${BASE}/bills`)} sx={{ color: 'primary.main', fontWeight: 600, fontSize: 14 }}>{t('Bills')}</ButtonBase>}>
          <MCard>
            <Stack direction="row" sx={{ height: 10, borderRadius: 5, overflow: 'hidden', bgcolor: 'background.neutral', mb: 1.5 }}>
              {d.owed > 0 && d.buckets.map((b) => <Box key={b.label} sx={{ width: `${(b.amount / d.owed) * 100}%`, bgcolor: b.color }} />)}
            </Stack>
            {d.buckets.map((b) => (
              <Stack key={b.label} direction="row" justifyContent="space-between" alignItems="center" sx={{ py: 0.5 }}>
                <Stack direction="row" spacing={1} alignItems="center"><Box sx={{ width: 8, height: 8, borderRadius: '50%', bgcolor: b.color }} /><Typography variant="body2" color="text.secondary">{t(b.label)}</Typography></Stack>
                <Typography variant="body2" sx={{ fontWeight: 600 }}>{formatBDT(b.amount)}</Typography>
              </Stack>
            ))}
          </MCard>
        </Section>

      </Page>
    </>
  );
}

// ----- Manifests: the approved list, one card per manifest -----

const TYPES = [['all', 'All'], ['import', 'Import'], ['export', 'Export']];
const ROUTES = [['all', 'All'], ['Transshipment', 'Transshipment'], ['Warehousing', 'Warehousing']];
const NO_FILTER = { type: 'all', route: 'all' };

function ChipGroup({ title, name, options, draft, setDraft }) {
  const t = useT();
  return (
    <Box sx={{ mb: 2.5 }}>
      <Typography variant="subtitle2" sx={{ mb: 1 }}>{t(title)}</Typography>
      <Stack direction="row" spacing={1} useFlexGap flexWrap="wrap">
        {options.map(([v, l]) => {
          const on = draft[name] === v;
          return <Chip key={v} label={t(l)} onClick={() => setDraft((d) => ({ ...d, [name]: v }))} color={on ? 'primary' : 'default'} variant={on ? 'filled' : 'outlined'} sx={{ fontWeight: 600, height: 36, px: 0.5 }} />;
        })}
      </Stack>
    </Box>
  );
}

// Filters in a bottom sheet inside the app frame: choose, then Show results (product owner, 2026-12-09, layout B).
function FilterSheet({ open, value, onClose, onApply }) {
  const t = useT();
  const { frame } = useShell();
  const [draft, setDraft] = useState(value);
  useEffect(() => { if (open) setDraft(value); }, [open, value]);
  return (
    <Drawer
      anchor="bottom" open={open} onClose={onClose} container={frame}
      sx={{ position: 'absolute', '& .MuiBackdrop-root': { position: 'absolute' } }}
      PaperProps={{ sx: { position: 'absolute', borderRadius: '20px 20px 0 0', px: 2.5, pt: 1.5, pb: 'calc(20px + env(safe-area-inset-bottom))' } }}
      ModalProps={{ container: frame, style: { position: 'absolute' } }}
    >
      <Box sx={{ width: 36, height: 4, borderRadius: 2, bgcolor: 'divider', mx: 'auto', mb: 2 }} />
      <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 2 }}>
        <Typography variant="h6" sx={{ fontSize: 18 }}>{t('Filter')}</Typography>
        <Button color="inherit" onClick={() => setDraft(NO_FILTER)}>{t('Reset')}</Button>
      </Stack>
      <ChipGroup title="Type" name="type" options={TYPES} draft={draft} setDraft={setDraft} />
      <ChipGroup title="Delivery route" name="route" options={ROUTES} draft={draft} setDraft={setDraft} />
      <Button fullWidth size="large" variant="contained" onClick={() => onApply(draft)}>{t('Show results')}</Button>
    </Drawer>
  );
}

export function MobileManifests() {
  const t = useT();
  const p = usePort();
  const navigate = useNavigate();
  const { listed } = useCfManifests();
  const [bdAll] = useStoredState('cfBangladeshiTrucks', INITIAL_BD);
  const [q, setQ] = useState('');
  const [filter, setFilter] = useState(NO_FILTER);
  const [sheet, setSheet] = useState(false);
  // Search covers the manifest number, client, Bill of Entry and the plates of its trucks.
  const plates = (id) => [...p.state.visits.filter((v) => v.manifests.includes(id)).map((v) => v.plate), ...(bdAll[id] ?? []).map((b) => b.plate)];
  const key = (x) => String(x ?? '').replace(/[\s\-/.]/g, '').toLowerCase();
  const k = key(q);
  const shown = listed
    .filter((r) => filter.type === 'all' || r.kind.toLowerCase() === filter.type)
    .filter((r) => filter.route === 'all' || r.routes.includes(filter.route))
    .filter((r) => !k || [r.id, r.party, ...r.boes, ...plates(r.id)].some((x) => key(x).includes(k)));
  const active = [
    filter.type !== 'all' && { name: 'type', label: TYPES.find(([v]) => v === filter.type)[1] },
    filter.route !== 'all' && { name: 'route', label: filter.route },
  ].filter(Boolean);
  return (
    <>
      <AppBar title={t('Manifests')} subtitle={`${shown.length} ${t(shown.length === 1 ? 'manifest' : 'manifests')}`} />
      <Box sx={{ px: 2, pt: 1.25, pb: active.length ? 1 : 1.25, bgcolor: 'background.paper', borderBottom: 1, borderColor: 'divider' }}>
        <Stack direction="row" spacing={1} alignItems="center">
          <Box sx={{ flex: 1, display: 'flex', alignItems: 'center', gap: 1, px: 1.5, height: 44, borderRadius: 2, border: 1, borderColor: 'divider', bgcolor: 'background.neutral' }}>
            <SearchRoundedIcon fontSize="small" sx={{ color: 'text.secondary' }} />
            <InputBase value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('Manifest, client or plate')} inputProps={{ 'aria-label': t('Search manifests'), enterKeyHint: 'search' }} sx={{ flex: 1, fontSize: 16 }} />
            {q && <IconButton size="small" aria-label={t('Clear')} onClick={() => setQ('')}><CloseRoundedIcon fontSize="small" /></IconButton>}
          </Box>
          <IconButton aria-label={t('Filter')} onClick={() => setSheet(true)} sx={{ width: 44, height: 44, borderRadius: 2, border: 1, borderColor: active.length ? 'primary.main' : 'divider', color: active.length ? 'primary.main' : 'text.primary' }}>
            <Badge badgeContent={active.length} color="primary"><TuneRoundedIcon fontSize="small" /></Badge>
          </IconButton>
        </Stack>
        {active.length > 0 && (
          <Stack direction="row" spacing={1} sx={{ mt: 1 }}>
            {active.map((f) => <Chip key={f.name} size="small" color="primary" variant="outlined" label={t(f.label)} onDelete={() => setFilter((x) => ({ ...x, [f.name]: 'all' }))} sx={{ fontWeight: 600 }} />)}
          </Stack>
        )}
      </Box>
      <Page>
        {shown.length === 0 && <Empty>{t('Nothing matches this filter.')}</Empty>}
        <Stack spacing={1.5}>
          {shown.map((r) => (
            <MCard key={r.key} onClick={r.kind === 'Import' ? () => navigate(`${BASE}/manifests/${encodeURIComponent(r.id)}`) : undefined}>
              <Stack direction="row" justifyContent="space-between" alignItems="flex-start" spacing={1}>
                <Box sx={{ minWidth: 0 }}>
                  <Typography variant="subtitle1" sx={{ fontWeight: 700, overflowWrap: 'anywhere' }}>{r.id}</Typography>
                  <Typography variant="body2" color="text.secondary">{r.party}</Typography>
                </Box>
                {r.kind === 'Import' && <ChevronRightRoundedIcon fontSize="small" sx={{ color: 'text.disabled', mt: 0.5 }} />}
              </Stack>
              <Stack direction="row" spacing={0.75} useFlexGap flexWrap="wrap" sx={{ mt: 1.25 }}>
                <Label color={r.kind === 'Import' ? 'info' : 'warning'}>{t(r.kind)}</Label>
                <RouteTags routes={r.routes} />
              </Stack>
              <Stack direction="row" justifyContent="space-between" sx={{ mt: 1.5, pt: 1.25, borderTop: '1px dashed', borderColor: 'divider' }}>
                <Typography variant="caption" color="text.secondary">{t('Assigned date')} {formatDate(r.assigned)}</Typography>
                {r.owed > 0 && <Typography variant="caption" sx={{ fontWeight: 700, color: 'warning.dark' }}>{t('Owed')} {formatBDT(r.owed)}</Typography>}
              </Stack>
            </MCard>
          ))}
        </Stack>
      </Page>
      <FilterSheet open={sheet} value={filter} onClose={() => setSheet(false)} onApply={(f) => { setFilter(f); setSheet(false); }} />
    </>
  );
}

// ----- Add a truck from the phone (product owner, 2026-12-09): the same fields as the web drawers, in a bottom sheet -----

const EMPTY_FOREIGN_M = { plate: '', cls: '10-wheel truck', driverName: '', driverId: '', carPass: '' };
const EMPTY_INLAND_M = { plate: '', cls: '6-wheel truck', capacity: '', driver: '', mobile: '', boe: '', day: '' };

export function Sheet({ open, onClose, title, subtitle, why, action, onSave, children }) {
  const t = useT();
  const { frame } = useShell();
  return (
    <Drawer
      anchor="bottom" open={open} onClose={onClose} container={frame}
      sx={{ position: 'absolute', '& .MuiBackdrop-root': { position: 'absolute' } }}
      PaperProps={{ sx: { position: 'absolute', maxHeight: '92%', borderRadius: '20px 20px 0 0', display: 'flex', flexDirection: 'column' } }}
      ModalProps={{ container: frame, style: { position: 'absolute' } }}
    >
      <Box sx={{ px: 2.5, pt: 1.5 }}>
        <Box sx={{ width: 36, height: 4, borderRadius: 2, bgcolor: 'divider', mx: 'auto', mb: 2 }} />
        <Stack direction="row" justifyContent="space-between" alignItems="flex-start">
          <Box>
            <Typography variant="h6" sx={{ fontSize: 18 }}>{t(title)}</Typography>
            <Typography variant="body2" color="text.secondary">{t(subtitle)}</Typography>
          </Box>
          <IconButton aria-label={t('Close')} onClick={onClose} sx={{ mt: -0.5, mr: -1 }}><CloseRoundedIcon /></IconButton>
        </Stack>
      </Box>
      <Box sx={{ px: 2.5, pt: 2.5, pb: 1, overflowY: 'auto', flex: 1 }}><Stack spacing={2}>{children}</Stack></Box>
      <Box sx={{ px: 2.5, pt: 1.5, pb: 'calc(20px + env(safe-area-inset-bottom))', borderTop: 1, borderColor: 'divider' }}>
        {why && <Typography variant="caption" color="text.secondary" component="div" sx={{ mb: 1, textAlign: 'center' }}>{t(why)}</Typography>}
        <Button fullWidth size="large" variant="contained" disabled={Boolean(why)} onClick={onSave}>{t(action)}</Button>
      </Box>
    </Drawer>
  );
}

function AddForeignSheet({ open, onClose, mid, ain, onDone }) {
  const p = usePort();
  const t = useT();
  const [f, set] = useFreshForm(open, EMPTY_FOREIGN_M);
  const why = p.licenceProblem(ain) || (!f.plate.trim() ? 'Enter the plate.' : !f.driverName.trim() ? "Enter the driver's name." : !f.driverId.trim() ? "Enter the driver's identity number." : !f.carPass.trim() ? 'Enter the Car Pass number.' : '');
  const save = () => {
    const plate = f.plate.trim().toUpperCase();
    p.enterTruck({ plate, vehicleClass: f.cls, axles: INDIAN_CLASSES.find((c) => c[0] === f.cls)[1], driverName: f.driverName.trim(), driverId: f.driverId.trim(), carPass: f.carPass.trim(), mid, ain });
    onDone(`${tr('Truck')} ${plate} ${tr('added')}`);
    onClose();
  };
  return (
    <Sheet open={open} onClose={onClose} title="Add foreign truck" subtitle="As written on the Car Pass" why={why} action="Add truck" onSave={save}>
      <TextField required label={t('Plate')} placeholder="WB 23 D 1187" value={f.plate} onChange={set('plate')} />
      <TextField select SelectProps={{ native: true }} label={t('Vehicle class')} value={f.cls} onChange={set('cls')}>
        {INDIAN_CLASSES.map(([c, a]) => <option key={c} value={c}>{t(c)} ({a} {t('axles')})</option>)}
      </TextField>
      <TextField required label={t("Driver's name")} value={f.driverName} onChange={set('driverName')} />
      <TextField required label={t("Driver's identity number on the Car Pass")} value={f.driverId} onChange={set('driverId')} />
      <TextField required label={t('Car Pass number')} value={f.carPass} onChange={set('carPass')} />
    </Sheet>
  );
}

function AddInlandSheet({ open, onClose, boes, onSave }) {
  const t = useT();
  const [f, set] = useFreshForm(open, EMPTY_INLAND_M);
  const capacity = Number(f.capacity);
  const why = !f.plate.trim() ? 'Enter the plate.' : !(capacity > 0) ? 'Enter the capacity in tons.' : !f.driver.trim() ? "Enter the driver's name." : !/^01\d{3}-?\d{6}$/.test(f.mobile.trim()) ? "Enter the driver's mobile number, for example 01711-402218." : '';
  const save = () => {
    onSave({ plate: f.plate.trim(), cls: f.cls, capacityT: capacity, driver: f.driver.trim(), mobile: f.mobile.trim(), boe: f.boe || null, day: f.day || dayKey() });
    onClose();
  };
  return (
    <Sheet open={open} onClose={onClose} title="Assign inland truck" subtitle="The truck that takes the goods on" why={why} action="Assign truck" onSave={save}>
      <TextField required label={t('Plate')} placeholder="Jessore-TA 11-4418" value={f.plate} onChange={set('plate')} />
      <Box sx={{ display: 'grid', gap: 1.5, gridTemplateColumns: 'minmax(0, 1fr) 110px' }}>
        <TextField select SelectProps={{ native: true }} label={t('Vehicle class')} value={f.cls} onChange={set('cls')}>
          {BD_CLASSES.map((c) => <option key={c} value={c}>{t(c)}</option>)}
        </TextField>
        <TextField required label={t('Tons')} inputMode="decimal" value={f.capacity} onChange={(e) => set('capacity')({ target: { value: e.target.value.replace(/[^\d.]/g, '') } })} />
      </Box>
      <TextField required label={t("Driver's name")} value={f.driver} onChange={set('driver')} />
      <TextField required label={t("Driver's mobile number")} placeholder="01711-402218" inputProps={{ inputMode: 'tel' }} value={f.mobile} onChange={set('mobile')} />
      <TextField select SelectProps={{ native: true }} label={t('Bill of Entry')} value={f.boe} onChange={set('boe')} InputLabelProps={{ shrink: true }}>
        <option value="">{t('Not recorded yet')}</option>
        {boes.map((b) => <option key={b.id} value={b.id}>{formatBoe(b)}</option>)}
      </TextField>
      <TextField label={t('Delivery day')} type="date" value={f.day || dayKey()} onChange={set('day')} InputLabelProps={{ shrink: true }} />
    </Sheet>
  );
}

export function AddButton({ label, onClick, disabled, icon: Icon = AddRoundedIcon }) {
  const t = useT();
  return (
    <Button
      size="small" disableElevation startIcon={<Icon sx={{ fontSize: '16px !important' }} />} disabled={disabled} onClick={onClick}
      sx={{
        height: 'auto', minHeight: 0, minWidth: 0, '@media (max-width:599.95px)': { minHeight: 0 }, py: '6px', px: 1.5, borderRadius: 99, fontSize: 13, fontWeight: 500, lineHeight: '18px',
        color: 'primary.main', bgcolor: (th) => alpha(th.palette.primary.main, 0.1), border: 0,
        '&:hover': { bgcolor: (th) => alpha(th.palette.primary.main, 0.16) },
        '& .MuiButton-startIcon': { mr: 0.5, ml: 0, '& svg': { fontSize: 16 } },
      }}
    >
      {t(label)}
    </Button>
  );
}

// Upload a document from the phone: choose its kind, pick a PDF or photo, and IBMS reads it against the record (M-01).
// The reading is simulated, as on the web.
function UploadDocSheet({ open, onClose, m, lines, onKeep }) {
  const t = useT();
  const p = usePort();
  const [type, setType] = useState(DOC_TYPES[0]);
  const [reading, setReading] = useState(null);
  useEffect(() => { if (open) { setType(DOC_TYPES[0]); setReading(null); } }, [open]);
  const read = (file) => {
    const declared = lines.reduce((sum, l) => sum + l.declaredKg, 0);
    const boe = p.boeOfLine(lines[0]?.id);
    const fields = [
      { field: 'Manifest number', read: m.id, record: m.id },
      { field: 'Importer', read: importerName(lines[0]?.importer), record: importerName(lines[0]?.importer) },
      { field: 'Bill of Entry', read: boe ? formatBoe(boe) : 'Not recorded', record: boe ? formatBoe(boe) : 'Not recorded' },
      { field: 'Gross weight', read: formatKg(declared + 120), record: formatKg(declared) },
    ];
    const kb = file.size / 1024;
    setReading({ name: file.name, size: kb > 1024 ? `${(kb / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(kb))} KB`, fields });
  };
  const diffs = reading ? reading.fields.filter((f) => f.read !== f.record).map((f) => f.field) : [];
  return (
    <Sheet
      open={open} onClose={onClose} title="Upload document" subtitle="PDF or photo. IBMS reads it against the record."
      why={reading ? '' : 'Choose a file to read.'} action="Keep the document"
      onSave={() => { onKeep({ name: reading.name, size: reading.size, type, differences: diffs }); onClose(); }}
    >
      <Box>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>{t('Document')}</Typography>
        <Stack direction="row" spacing={1} useFlexGap flexWrap="wrap">
          {DOC_TYPES.map((d) => (
            <Chip key={d} label={t(d)} onClick={() => setType(d)} color={type === d ? 'primary' : 'default'} variant={type === d ? 'filled' : 'outlined'} sx={{ height: 34, borderRadius: 99, fontWeight: 500 }} />
          ))}
        </Stack>
      </Box>
      <ButtonBase component="label" sx={{ display: 'block', width: '100%', borderRadius: '12px', border: '1.5px dashed', borderColor: reading ? 'primary.main' : 'divider', bgcolor: reading ? (th) => alpha(th.palette.primary.main, 0.06) : 'transparent', p: 2.5, textAlign: 'center' }}>
        <UploadFileRoundedIcon sx={{ fontSize: 28, color: 'primary.main' }} />
        <Typography variant="subtitle2" sx={{ fontWeight: 600, mt: 0.5 }} noWrap>{reading ? reading.name : t('Choose a file or take a photo')}</Typography>
        <Typography variant="caption" color="text.secondary">{reading ? `${reading.size} · ${t('Tap to choose another')}` : t('PDF, JPG or PNG')}</Typography>
        <input hidden type="file" accept=".pdf,.jpg,.jpeg,.png,image/*" onChange={(e) => { if (e.target.files?.[0]) read(e.target.files[0]); e.target.value = ''; }} />
      </ButtonBase>
      {reading && (
        <Box>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 0.5 }}>{t('Read from the document')}</Typography>
          {reading.fields.map((f) => (
            <Stack key={f.field} direction="row" justifyContent="space-between" alignItems="center" spacing={1} sx={{ py: 0.75, borderBottom: 1, borderColor: 'divider' }}>
              <Box sx={{ minWidth: 0 }}>
                <Typography variant="caption" color="text.secondary" component="div">{t(f.field)}</Typography>
                <Typography variant="body2" sx={{ fontWeight: 600 }} noWrap>{f.read}</Typography>
                {f.read !== f.record && <Typography variant="caption" color="text.secondary" component="div">{t('In IBMS')}: {f.record}</Typography>}
              </Box>
              {f.read === f.record ? <Label color="success">{t('Same')}</Label> : <Label color="warning">{t('Differs')}</Label>}
            </Stack>
          ))}
          {diffs.length > 0 && (
            <Typography variant="caption" color="text.secondary" component="div" sx={{ mt: 1 }}>
              {t('A field differs from the record. The record does not change; raise a correction if the document is right.')}
            </Typography>
          )}
        </Box>
      )}
    </Sheet>
  );
}

// ----- Manifest details -----

export function MobileManifest() {
  const t = useT();
  const p = usePort();
  const { manifestId } = useParams();
  const { frame, toast } = useShell();
  const { ain } = useCfManifests();
  const [bdAll, setBdAll] = useStoredState('cfBangladeshiTrucks', INITIAL_BD);
  const [adding, setAdding] = useState(null);
  const [docs, setDocs] = useStoredState('cfDocuments', NO_DOCS);
  const [uploading, setUploading] = useState(false);
  const [paying, setPaying] = useState(null);
  const m = p.manifest(decodeURIComponent(manifestId));
  if (!m || !m.lines.some((l) => lineAgency(m, l) === ain)) {
    return (<><AppBar title={t('Consignment')} back={`${BASE}/manifests`} /><Page><Empty>{t('This consignment is not tagged to your agency.')}</Empty></Page></>);
  }
  const lines = m.lines.filter((l) => lineAgency(m, l) === ain);
  const visits = p.state.visits.filter((v) => v.manifests.includes(m.id));
  const foreign = visits.filter((v) => v.kind !== 'inland');
  const visitOfLine = visits.find((v) => v.posting) ?? visits[0];
  // One route per consignment, never both: any line to a shed makes it Warehousing (product owner, 2026-12-10).
  const routes = [...new Set(lines.map((l) => routeOf(l, visitOfLine)))].sort().reverse().slice(0, 1);
  const assigned = assignedAtFor(m, ain);
  const inland = bdAll[m.id] ?? [];
  const bills = manifestBills(p, m, ain).sort((x, y) => (x.line && y.line ? (x.line < y.line ? -1 : 1) : x.line ? -1 : y.line ? 1 : 0));
  const owed = bills.filter((b) => b.status === 'Payment due').reduce((s, b) => s + billTotals(b).total, 0);
  const myDocs = withSeedDocs(docs).filter((d) => d.mid === m.id).sort((a, b) => (a.at < b.at ? 1 : -1));
  return (
    <>
      <AppBar title={m.id} subtitle={`${m.alias} · ${m.exporter}`} back={`${BASE}/manifests`} />
      <Page>
        <Section title="Manifest and Bill of Entry">
          <MCard>
            <Stack direction="row" spacing={0.75} useFlexGap flexWrap="wrap" sx={{ mb: 1.5 }}>
              <Label color="info">{t('Import')}</Label>
              <RouteTags routes={routes} />
            </Stack>
            <Row label="Received from BNSW">{formatDate(m.receivedAt)}</Row>
            <Row label="Assigned date">{formatDate(assigned)}</Row>
            <Row label="Importer">{[...new Set(lines.map((l) => importerName(l.importer)))].join(', ')}</Row>
            <Row label="Declared weight">{formatKg(lines.reduce((s, l) => s + l.declaredKg, 0))}</Row>
          </MCard>
          <Stack spacing={1.25} sx={{ mt: 1.25 }}>
            {lines.map((l) => {
              const b = p.boeOfLine(l.id);
              const r = routeOf(l, visitOfLine);
              return (
                <MCard key={l.id}>
                  <Stack direction="row" justifyContent="space-between" alignItems="flex-start" spacing={1}>
                    <Box>
                      <Typography variant="caption" color="text.secondary">{t('Line')} {l.no}</Typography>
                      <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>{l.goods}</Typography>
                    </Box>
                    <StatusPill word={!b ? 'Open' : b.release ? 'Released' : 'Awaiting Customs'} />
                  </Stack>
                  <Box sx={{ mt: 1 }}>
                    <Row label="Declared weight">{formatKg(l.declaredKg)}</Row>
                    <Row label="Bill of Entry">{b ? formatBoe(b) : '–'}</Row>
                    <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ py: 0.5 }}>
                      <Typography variant="body2" color="text.secondary">{t('Delivery route')}</Typography>
                      <Label color={r === 'Transshipment' ? 'success' : 'default'}>{t(r)}</Label>
                    </Stack>
                  </Box>
                </MCard>
              );
            })}
          </Stack>
        </Section>

        <Section title={`${t('Foreign trucks')} · ${foreign.length}`} extra={<AddButton label="Add" disabled={Boolean(p.licenceProblem(ain))} onClick={() => setAdding('foreign')} />}>
          {foreign.length === 0 ? <MCard><Empty>{t('No foreign truck added yet.')}</Empty></MCard> : (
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

        {routes.includes('Warehousing') && (
          <Section title={`${t('Inland trucks')} · ${inland.length}`} extra={<AddButton label="Add" disabled={Boolean(p.licenceProblem(ain))} onClick={() => setAdding('inland')} />}>
            {inland.length === 0 ? <MCard><Empty>{t('No inland truck assigned yet.')}</Empty></MCard> : (
              <Stack spacing={1.25}>
                {inland.map((b) => (
                  <MCard key={b.id}>
                    <Stack direction="row" justifyContent="space-between" spacing={1}>
                      <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>{b.plate}</Typography>
                      <Typography variant="caption" color="text.secondary" sx={{ mt: 0.5 }}>{b.cls} · {tons(b.capacityT)}</Typography>
                    </Stack>
                    <Row label="Driver">{b.driver}</Row>
                    <Row label="Mobile">{b.mobile}</Row>
                    <Box sx={{ mt: 1, pt: 1.25, borderTop: '1px dashed', borderColor: 'divider' }}><LiveStatus steps={bdSteps(b)} /></Box>
                  </MCard>
                ))}
              </Stack>
            )}
          </Section>
        )}

        <AddForeignSheet open={adding === 'foreign'} onClose={() => setAdding(null)} mid={m.id} ain={ain} onDone={toast} />
        <AddInlandSheet
          open={adding === 'inland'} onClose={() => setAdding(null)}
          boes={p.state.boes.filter((b) => b.manifest === m.id && b.agency === ain)}
          onSave={(truck) => {
            setBdAll((a) => ({ ...a, [m.id]: [...(a[m.id] ?? []), { ...truck, id: `BD-${Date.now()}`, shed: null, addedAt: new Date().toISOString(), gateAt: null, loadedAt: null, exitAt: null }] }));
            toast(`${truck.plate} ${tr('assigned')}`);
          }}
        />

        <Section title="Billing" extra={owed > 0 ? <Typography variant="body2">{t('Owed')}: <b>{formatBDT(owed)}</b></Typography> : null}>
          {bills.length === 0 ? <MCard><Empty>{t('No bill for this manifest yet.')}</Empty></MCard> : (
            <Stack spacing={1.25}>
              {bills.map((b) => (
                <MCard key={b.id}>
                  <Stack direction="row" justifyContent="space-between" alignItems="flex-start" spacing={1}>
                    <Box sx={{ minWidth: 0 }}>
                      {b.line && p.boeOfLine(b.line) && (
                        <Typography variant="caption" color="text.secondary" component="div">{t('Bill of Entry')}</Typography>
                      )}
                      <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
                        {b.line && p.boeOfLine(b.line) ? formatBoe(p.boeOfLine(b.line)).replace(/\s\d{4}-\d{2}-\d{2}$/, '') : b.lines.map((l) => tr(l.what)).join(', ')}
                      </Typography>
                      <Typography variant="caption" color="text.secondary" component="div">
                        {b.line ? `${b.lines[0].note ?? ''} · ${b.lines.map((l) => tr(l.what)).join(', ')}` : billForOf(p, b)}
                      </Typography>
                    </Box>
                    <StatusPill word={b.status} />
                  </Stack>
                  <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mt: 1.5, pt: 1.25, borderTop: '1px dashed', borderColor: 'divider' }}>
                    <Box>
                      <Typography variant="h6" sx={{ fontSize: 18 }}>{formatBDT(billTotals(b).total)}</Typography>
                      <Typography variant="caption" color="text.secondary">{b.paymentId} · {formatDateTime(b.raisedAt)}</Typography>
                    </Box>
                    {b.status === 'Payment due' && <Button variant="contained" onClick={() => setPaying(b)}>{t('Pay')}</Button>}
                  </Stack>
                </MCard>
              ))}
            </Stack>
          )}
        </Section>

        <Section title={`${t('Documents')} · ${myDocs.length}`} extra={<AddButton label="Upload" icon={UploadFileRoundedIcon} onClick={() => setUploading(true)} />}>
          {myDocs.length === 0 ? <MCard><Empty>{t('No document uploaded yet.')}</Empty></MCard> : (
            <Stack spacing={1.25}>
              {myDocs.map((d) => (
                <MCard key={d.id}>
                  <Stack direction="row" spacing={1.5} alignItems="flex-start">
                    <Box sx={{ width: 40, height: 40, borderRadius: '10px', flexShrink: 0, display: 'grid', placeItems: 'center', bgcolor: (th) => alpha(th.palette.primary.main, 0.1), color: 'primary.main' }}>
                      <DescriptionRoundedIcon sx={{ fontSize: 22 }} />
                    </Box>
                    <Box sx={{ minWidth: 0, flex: 1 }}>
                      <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>{t(d.type)}</Typography>
                      <Typography variant="body2" color="text.secondary" noWrap>{d.name}</Typography>
                      <Typography variant="caption" color="text.secondary" component="div">{[d.size, formatDateTime(d.at)].filter(Boolean).join(' · ')}</Typography>
                    </Box>
                  </Stack>
                  <Box sx={{ mt: 1.25, pt: 1.25, borderTop: '1px dashed', borderColor: 'divider' }}>
                    {d.differences.length
                      ? <Label color="warning">{t('Differs')}: {d.differences.map((x) => t(x)).join(', ')}</Label>
                      : <Label color="success">{t('Matches the record')}</Label>}
                  </Box>
                </MCard>
              ))}
            </Stack>
          )}
        </Section>
        <UploadDocSheet
          open={uploading} onClose={() => setUploading(false)} m={m} lines={lines}
          onKeep={(doc) => { setDocs((all) => [...all, { ...doc, id: `DOC-${Date.now()}`, mid: m.id, at: new Date().toISOString() }]); toast(`${tr(doc.type)} ${tr('uploaded')}`); }}
        />
      </Page>
      <PayDialog
        mobile
        container={frame}
        bill={paying}
        amount={paying ? billTotals(paying).total : 0}
        onClose={() => setPaying(null)}
        onPaid={(method) => {
          p.payBill(paying.id, method);
          toast(`${paying.paymentId} ${tr('paid')}: ${formatBDT(billTotals(paying).total)}`);
          setPaying(null);
        }}
      />
    </>
  );
}
const NO_DOCS = [];

// ----- Tabs still to design -----

// A dropdown whose list opens over the content below it (product owner, 2026-12-09), not pushing it down.
function OverlaySelect({ label, value, options, open, onToggle, onPick }) {
  const t = useT();
  const active = value !== 'all';
  return (
    <Box sx={{ position: 'relative', flex: 1, minWidth: 0 }}>
      <ButtonBase onClick={onToggle} aria-expanded={open} sx={{
        width: '100%', height: 52, px: 1.5, borderRadius: '12px', justifyContent: 'space-between', textAlign: 'left',
        bgcolor: 'background.paper', border: active ? 2 : 1, borderColor: active ? 'primary.main' : 'divider',
      }}>
        <Box sx={{ minWidth: 0 }}>
          <Typography variant="caption" color="text.secondary" component="div" sx={{ lineHeight: 1.2 }}>{t(label)}</Typography>
          <Typography variant="body2" sx={{ fontWeight: 600 }} noWrap>{t(options.find((o) => o.value === value).label)}</Typography>
        </Box>
        <KeyboardArrowDownRoundedIcon sx={{ fontSize: 18, color: 'text.secondary', transform: open ? 'rotate(180deg)' : 'none', transition: 'transform .2s' }} />
      </ButtonBase>
      {open && (
        <Paper elevation={8} role="listbox" sx={{ position: 'absolute', top: 58, left: 0, right: 0, zIndex: 10, borderRadius: '12px', overflow: 'hidden', border: 1, borderColor: 'divider' }}>
          {options.map((o) => {
            const on = o.value === value;
            return (
              <ButtonBase key={o.value} role="option" aria-selected={on} onClick={() => onPick(o.value)} sx={{
                width: '100%', justifyContent: 'space-between', px: 1.5, py: 1.25, fontSize: 14,
                bgcolor: on ? 'grey.200' : 'transparent', color: 'text.primary', fontWeight: on ? 600 : 400,
              }}>
                {t(o.label)}{on && <CheckRoundedIcon sx={{ fontSize: 16 }} />}
              </ButtonBase>
            );
          })}
        </Paper>
      )}
    </Box>
  );
}

const TYPE_OPTIONS = [{ value: 'all', label: 'All' }, { value: 'Import', label: 'Import' }, { value: 'Export', label: 'Export' }];
const ROUTE_OPTIONS = [{ value: 'all', label: 'All' }, { value: 'Warehousing', label: 'Warehousing' }, { value: 'Transshipment', label: 'Transshipment' }];

// The whole Need approval list, opened from View all on Home: filter by type and delivery route, and it loads more
// cards as the officer scrolls.
export function MobileApprovals() {
  const t = useT();
  const navigate = useNavigate();
  const { toast } = useShell();
  const { needApproval, approve, reject } = useCfManifests();
  const [type, setType] = useState('all');
  const [route, setRoute] = useState('all');
  const [open, setOpen] = useState(null);
  const rows = needApproval.filter((r) => (type === 'all' || r.kind === type) && (route === 'all' || r.routes.includes(route)));
  const toggle = (k) => setOpen((o) => (o === k ? null : k));
  return (
    <>
      <AppBar title={t('Need approval')} subtitle={`${needApproval.length} ${t('waiting')}`} back={BASE} />
      <Page>
        <ClickAwayListener onClickAway={() => setOpen(null)}>
          <Stack direction="row" spacing={1}>
            <OverlaySelect label="Type" value={type} options={TYPE_OPTIONS} open={open === 'type'} onToggle={() => toggle('type')} onPick={(v) => { setType(v); setOpen(null); }} />
            <OverlaySelect label="Delivery route" value={route} options={ROUTE_OPTIONS} open={open === 'route'} onToggle={() => toggle('route')} onPick={(v) => { setRoute(v); setOpen(null); }} />
          </Stack>
        </ClickAwayListener>
        <Typography variant="caption" color="text.secondary" component="div" sx={{ mt: 1.25, mb: 1, mx: 0.25 }}>
          {`${t('Showing')} ${rows.length} ${t('of')} ${needApproval.length}`}
        </Typography>
        <ApprovalList key={`${type}-${route}`} rows={rows} onOpen={(id) => navigate(`${BASE}/manifests/${encodeURIComponent(id)}`)} onApprove={(r) => { approve(r); toast(`${r.id} ${tr('approved')}`); }} onReject={(r) => { reject(r); toast(`${r.id} ${tr('rejected')}`); }} />
      </Page>
    </>
  );
}

// ----- Trucks: every foreign and inland truck the agency has put on its manifests (product owner, 2026-12-09) -----
// One card per truck: plate, where it comes from, its manifest, and a single chip naming the last step it passed.

const STATUS_OPTIONS = [
  { value: 'all', label: 'All statuses' }, { value: 'expected', label: 'Expected' },
  { value: 'port', label: 'At the port' }, { value: 'left', label: 'Left the port' },
];
const lastIndex = (steps) => steps.reduce((n, x, i) => (x.at ? i : n), 0);
function foreignChip(v, i) {
  const shed = v.posting?.shed;
  return [
    { label: 'Expected at the border', Icon: AccessTimeRoundedIcon },
    { label: 'Crossed border gate', Icon: SignpostRoundedIcon },
    v.holding ? { label: 'In the holding area', Icon: WarningAmberRoundedIcon } : { label: 'Crossed weighbridge', Icon: ScaleRoundedIcon },
    { label: shed ? `${tr('Posted to')} ${shed}` : 'Posted to a shed', Icon: WarehouseRoundedIcon },
    { label: 'Unloaded', Icon: CheckCircleRoundedIcon },
    { label: 'Left the port', Icon: LocalShippingRoundedIcon },
  ][i];
}
function inlandChip(b, i) {
  return [
    { label: 'Expected at the inland gate', Icon: AccessTimeRoundedIcon },
    { label: 'Crossed inland gate', Icon: SignpostRoundedIcon },
    { label: b.shed ? `${tr('Loaded at')} ${b.shed}` : 'Loaded', Icon: WarehouseRoundedIcon },
    { label: 'Left the port', Icon: LocalShippingRoundedIcon },
  ][i];
}

function useTrucks() {
  const p = usePort();
  const { ain, listed, needApproval } = useCfManifests();
  const [bdAll] = useStoredState('cfBangladeshiTrucks', INITIAL_BD);
  const out = [];
  [...needApproval, ...listed].filter((r) => r.kind === 'Import').forEach((r) => {
    const m = p.manifest(r.id);
    if (!m) return;
    const mine = m.lines.filter((l) => lineAgency(m, l) === ain);
    const boes = [...new Set(mine.map((l) => p.boeOfLine(l.id)).filter(Boolean).map((b) => formatBoe(b).replace(/\s\d{4}-\d{2}-\d{2}$/, '')))];
    p.state.visits.filter((v) => v.manifests.includes(m.id) && v.kind !== 'inland').forEach((v) => {
      const steps = indianSteps(v);
      const i = lastIndex(steps);
      out.push({
        key: v.id, kind: 'Foreign', plate: v.plate, mid: m.id, chip: foreignChip(v, i), at: steps[i].at,
        stage: i === 0 ? 'expected' : v.exitAt ? 'left' : 'port', driver: v.driver?.name ?? '', boes,
        facts: [
          ['Car Pass', v.carPass ?? '–'],
          v.weigh ? ['Weight', formatKg(v.weigh.kg)] : ['Goods', mine.map((l) => l.goods).filter(Boolean)[0] ?? '–'],
          ['Delivery route', [...new Set(mine.map((l) => routeOf(l, v)))].map((x) => tr(x)).join(', ')],
        ],
      });
    });
    (bdAll[m.id] ?? []).forEach((b) => {
      const steps = bdSteps(b);
      const i = lastIndex(steps);
      const boe = b.boe && p.state.boes.find((x) => x.id === b.boe);
      out.push({
        key: b.id, kind: 'Inland', plate: b.plate, mid: m.id, chip: inlandChip(b, i), at: steps[i].at,
        stage: i === 0 ? 'expected' : b.exitAt ? 'left' : 'port', driver: b.driver ?? '', vehicle: `${b.cls} · ${b.capacityT} t`,
        boes: boe ? [formatBoe(boe).replace(/\s\d{4}-\d{2}-\d{2}$/, '')] : boes,
        facts: [['Loading day', b.day ?? '–'], ['Driver', b.driver || '–'], ['Mobile', b.mobile || '–', b.mobile ? `tel:${b.mobile.replace(/\D/g, '')}` : null]],
      });
    });
  });
  // Trucks still at the port first, the one waiting longest at the top; then the expected ones, then those gone.
  const order = { port: 0, expected: 1, left: 2 };
  return out.sort((a, b) => order[a.stage] - order[b.stage] || (a.at < b.at ? -1 : 1));
}

function TruckCard({ x, onOpen }) {
  const t = useT();
  const { Icon } = x.chip;
  return (
    <MCard>
      <ButtonBase onClick={onOpen} sx={{ display: 'block', width: '100%', textAlign: 'left', borderRadius: 1 }}>
        <Stack direction="row" justifyContent="space-between" alignItems="flex-start" spacing={1}>
          <Box sx={{ minWidth: 0 }}>
            <Typography variant="subtitle1" sx={{ fontWeight: 700, lineHeight: 1.3 }} noWrap>{x.plate}</Typography>
            <Typography variant="body2" color="text.secondary" noWrap>{t('Manifest')} {x.mid}</Typography>
            {x.vehicle && <Typography variant="caption" color="text.secondary" component="div" noWrap>{x.vehicle}</Typography>}
          </Box>
          <Label color={x.kind === 'Foreign' ? 'info' : 'success'} sx={{ flexShrink: 0 }}>{x.kind === 'Foreign' ? t('Foreign · India') : t('Inland · BD')}</Label>
        </Stack>
        <Label startIcon={<Icon sx={{ fontSize: 16 }} />} sx={{ mt: 1.5 }}>{t(x.chip.label)}</Label>
      </ButtonBase>
      <Box sx={{ display: 'grid', gridTemplateColumns: 'minmax(0,1fr) minmax(0,1fr)', gap: 1.25, columnGap: 1.5, mt: 1.5, pt: 1.5, borderTop: '1px dashed', borderColor: 'divider' }}>
        {[['Bill of Entry', x.boes.length ? `${x.boes[0]}${x.boes.length > 1 ? ` +${x.boes.length - 1}` : ''}` : '–'], ...x.facts].map(([k, v, href]) => (
          <Box key={k} sx={{ minWidth: 0 }}>
            <Typography variant="caption" color="text.secondary" component="div">{t(k)}</Typography>
            {href
              ? <Typography component="a" href={href} variant="body2" sx={{ fontWeight: 600, color: 'primary.main', textDecoration: 'none' }} noWrap>{v}</Typography>
              : <Typography variant="body2" sx={{ fontWeight: 600 }} noWrap>{v}</Typography>}
          </Box>
        ))}
      </Box>
    </MCard>
  );
}

export function MobileTrucks() {
  const t = useT();
  const navigate = useNavigate();
  const all = useTrucks();
  const [kind, setKind] = useState('all');
  const [status, setStatus] = useState('all');
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const needle = q.trim().toLowerCase();
  const rows = all.filter((x) => (kind === 'all' || x.kind === kind) && (status === 'all' || x.stage === status)
    && (!needle || [x.plate, x.mid, x.driver].some((s) => s.toLowerCase().includes(needle))));
  const count = (k) => all.filter((x) => k === 'all' || x.kind === k).length;
  const atPort = all.filter((x) => x.stage === 'port').length;
  const expected = all.filter((x) => x.stage === 'expected').length;
  return (
    <>
      <AppBar title={t('Trucks')} subtitle={`${atPort} ${t('at the port')} · ${expected} ${t('expected')}`} />
      <Page>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, px: 1.5, height: 48, borderRadius: '12px', border: 1, borderColor: 'divider', bgcolor: 'background.paper' }}>
          <SearchRoundedIcon sx={{ fontSize: 20, color: 'text.secondary' }} />
          <InputBase value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('Plate, manifest or driver')} sx={{ flex: 1, fontSize: 15 }} inputProps={{ 'aria-label': t('Search trucks') }} />
          {q && <IconButton size="small" aria-label={t('Clear')} onClick={() => setQ('')}><CloseRoundedIcon sx={{ fontSize: 18 }} /></IconButton>}
        </Box>
        <Stack direction="row" sx={{ mt: 1.25, p: '3px', borderRadius: '12px', bgcolor: 'grey.200' }}>
          {['all', 'Foreign', 'Inland'].map((k) => {
            const on = kind === k;
            return (
              <ButtonBase key={k} onClick={() => setKind(k)} aria-pressed={on} sx={{
                flex: 1, py: 1, borderRadius: '10px', fontSize: 14, fontWeight: on ? 600 : 500,
                color: on ? 'text.primary' : 'text.secondary', bgcolor: on ? 'background.paper' : 'transparent', boxShadow: on ? 1 : 0,
              }}>
                {t(k === 'all' ? 'All' : k)} {count(k)}
              </ButtonBase>
            );
          })}
        </Stack>
        <ClickAwayListener onClickAway={() => setOpen(false)}>
          <Stack direction="row" sx={{ mt: 1.25 }}>
            <OverlaySelect label="Status" value={status} options={STATUS_OPTIONS} open={open} onToggle={() => setOpen((o) => !o)} onPick={(v) => { setStatus(v); setOpen(false); }} />
          </Stack>
        </ClickAwayListener>
        <Typography variant="caption" color="text.secondary" component="div" sx={{ mt: 1.25, mb: 1, mx: 0.25 }}>
          {`${t('Showing')} ${rows.length} ${t('of')} ${all.length}`}
        </Typography>
        {rows.length === 0 && <MCard><Empty>{t('No truck matches these filters.')}</Empty></MCard>}
        <Stack spacing={1.25}>
          {rows.map((x) => <TruckCard key={x.key} x={x} onOpen={() => navigate(`${BASE}/manifests/${encodeURIComponent(x.mid)}`)} />)}
        </Stack>
      </Page>
    </>
  );
}

// ----- Bills: every bill raised to the agency, grouped by manifest (product owner, 2026-12-09) -----
// Amount, status and Pay lead each card; what the bill is for comes second; payment ID and time last.

export const stripDate = (txt) => txt.replace(/\s\d{4}-\d{2}-\d{2}$/, '');
export function billSubject(p, b) {
  const whats = b.lines.map((l) => tr(l.what)).join(', ');
  if (b.line && p.boeOfLine(b.line)) return { k: 'Bill of Entry', v: stripDate(formatBoe(p.boeOfLine(b.line))), sub: [b.lines[0].note, whats].filter(Boolean).join(' · ') };
  if (b.for.kind === 'visit' || p.state.visits.some((v) => v.id === b.for.id)) {
    const v = p.state.visits.find((x) => x.id === b.for.id);
    return { k: 'Truck', v: v?.plate ?? b.for.id, sub: whats };
  }
  if (b.for.kind === 'dr') {
    const boe = p.boe(p.dr(b.for.id)?.boe);
    return boe ? { k: 'Bill of Entry', v: stripDate(formatBoe(boe)), sub: `${tr('Delivery request')} ${b.for.id} · ${whats}` } : { k: 'Delivery request', v: b.for.id, sub: whats };
  }
  const notes = b.lines.map((l) => l.note).filter(Boolean).join(' · ');
  const boes = p.state.boes.filter((x) => x.manifest === b.for.id && x.agency === b.party);
  if (boes.length === 1) return { k: 'Bill of Entry', v: stripDate(formatBoe(boes[0])), sub: [notes, whats].filter(Boolean).join(' · ') };
  return { k: 'Charges', v: whats, sub: notes };
}
export function billManifest(p, b) {
  if (b.for.kind === 'manifest') return b.for.id;
  if (b.for.kind === 'dr') return p.boe(p.dr(b.for.id)?.boe)?.manifest ?? null;
  return p.state.visits.find((v) => v.id === b.for.id)?.manifests?.[0] ?? null;
}
export const daysDue = (b) => Math.floor((Date.now() - new Date(b.raisedAt).getTime()) / 86400000);

function BillCard({ p, b, onPay }) {
  const t = useT();
  const subj = billSubject(p, b);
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
        <Typography variant="caption" color="text.secondary" component="div">{t(subj.k)}</Typography>
        <Typography variant="body1" sx={{ fontWeight: 600 }} noWrap>{subj.v}</Typography>
        {subj.sub && <Typography variant="body2" color="text.secondary" noWrap>{subj.sub}</Typography>}
      </Box>
      <Stack direction="row" justifyContent="space-between" alignItems="center" spacing={1} sx={{ mt: 1.5, pt: 1.25, borderTop: '1px dashed', borderColor: 'divider', minHeight: 44 }}>
        <Typography variant="caption" color="text.secondary" noWrap sx={{ minWidth: 0 }}>
          {b.paymentId} · {formatDateTime(due ? b.raisedAt : b.paidAt ?? b.raisedAt)}
        </Typography>
        {due && <Button variant="contained" onClick={onPay} sx={{ flexShrink: 0, px: 2.5 }}>{t('Pay')}</Button>}
      </Stack>
    </MCard>
  );
}

export function MobileBills() {
  const t = useT();
  const p = usePort();
  const navigate = useNavigate();
  const { frame, toast } = useShell();
  const { ain } = useCfManifests();
  const [tab, setTab] = useState('all');
  const [paying, setPaying] = useState(null);
  const mine = p.state.bills.filter((b) => b.party === ain);
  const dueBills = mine.filter((b) => b.status === 'Payment due');
  const owed = dueBills.reduce((s, b) => s + billTotals(b).total, 0);
  const shown = mine.filter((b) => tab === 'all' || (tab === 'due' ? b.status === 'Payment due' : b.status !== 'Payment due'));
  const groups = {};
  shown.forEach((b) => { const mid = billManifest(p, b) ?? '–'; (groups[mid] ??= []).push(b); });
  const dueOf = (list) => list.filter((b) => b.status === 'Payment due').reduce((s, b) => s + billTotals(b).total, 0);
  const ordered = Object.entries(groups).sort(([, a], [, b]) => dueOf(b) - dueOf(a));
  const manifestsDue = new Set(dueBills.map((b) => billManifest(p, b))).size;
  const all = paying === 'all';
  const payTotal = all ? owed : paying ? billTotals(paying).total : 0;
  const allBill = useMemo(() => ({ id: `${dueBills.length} ${tr('bills')}`, paymentId: tr('All due bills') }), [dueBills.length]);
  return (
    <>
      <AppBar title={t('Bills')} subtitle={`${dueBills.length} ${t('unpaid')} · ${manifestsDue} ${t('manifests')}`} />
      <Page>
        <Box sx={{ bgcolor: 'primary.main', color: 'common.white', borderRadius: '16px', px: 2, py: 1.75, display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', gap: 1 }}>
          <Box>
            <Typography variant="caption" sx={{ color: 'primary.lighter' }} component="div">{t('Total owed')}</Typography>
            <Typography sx={{ fontSize: 24, fontWeight: 700, lineHeight: 1.25 }}>{formatBDT(owed)}</Typography>
          </Box>
          {dueBills.length > 0 && (
            <Button onClick={() => setPaying('all')} sx={{ bgcolor: 'common.white', color: 'primary.main', fontWeight: 600, px: 2, flexShrink: 0, '&:hover': { bgcolor: 'primary.lighter' } }}>{t('Pay all')}</Button>
          )}
        </Box>
        <Stack direction="row" sx={{ mt: 1.5, p: '3px', borderRadius: '12px', bgcolor: 'grey.200' }}>
          {[['all', 'All', mine.length], ['due', 'Due', dueBills.length], ['paid', 'Paid', mine.length - dueBills.length]].map(([k, label, n]) => {
            const on = tab === k;
            return (
              <ButtonBase key={k} onClick={() => setTab(k)} aria-pressed={on} sx={{ flex: 1, py: 1, borderRadius: '10px', fontSize: 14, fontWeight: on ? 600 : 500, color: on ? 'text.primary' : 'text.secondary', bgcolor: on ? 'background.paper' : 'transparent', boxShadow: on ? 1 : 0 }}>
                {t(label)} {n}
              </ButtonBase>
            );
          })}
        </Stack>
        {ordered.length === 0 && <MCard sx={{ mt: 2 }}><Empty>{t(tab === 'due' ? 'All paid' : 'No bill here yet.')}</Empty></MCard>}
        {ordered.map(([mid, list]) => {
          const m = p.manifest(mid);
          const groupDue = dueOf(list);
          return (
            <Box key={mid} sx={{ mt: 2 }}>
              <ButtonBase onClick={() => m && navigate(`${BASE}/manifests/${encodeURIComponent(mid)}`)} sx={{ width: '100%', display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 1, px: 0.25, mb: 1, borderRadius: 1, textAlign: 'left' }}>
                <Typography variant="caption" color="text.secondary" noWrap sx={{ minWidth: 0 }}>
                  {t('Manifest')} {mid}{m?.exporter ? ` · ${m.exporter}` : ''}
                </Typography>
                {groupDue > 0 && <Typography variant="caption" sx={{ fontWeight: 600, flexShrink: 0 }}>{formatBDT(groupDue)}</Typography>}
              </ButtonBase>
              <Stack spacing={1.25}>
                {list.sort((a, b) => (a.status === b.status ? (a.raisedAt < b.raisedAt ? -1 : 1) : a.status === 'Payment due' ? -1 : 1))
                  .map((b) => <BillCard key={b.id} p={p} b={b} onPay={() => setPaying(b)} />)}
              </Stack>
            </Box>
          );
        })}
      </Page>
      <PayDialog
        mobile container={frame}
        bill={all ? allBill : paying}
        note={all ? `${t('BDT for')} ${dueBills.length} ${t('due bills, paid together')}` : undefined}
        amount={payTotal}
        onClose={() => setPaying(null)}
        onPaid={(method) => {
          const list = all ? dueBills : [paying];
          list.forEach((b) => p.payBill(b.id, method));
          toast(all ? `${list.length} ${tr('bills')} ${tr('paid')}: ${formatBDT(payTotal)}` : `${paying.paymentId} ${tr('paid')}: ${formatBDT(payTotal)}`);
          setPaying(null);
        }}
      />
    </>
  );
}

// ----- Alerts: what happened on the agency's manifests, the ones that need the officer first (product owner, 2026-12-09) -----

export const TONES = {
  green: { bg: (th) => alpha(th.palette.primary.main, 0.1), fg: 'primary.main' },
  yellow: { bg: 'warning.lighter', fg: 'warning.dark' },
  red: { bg: 'error.lighter', fg: 'error.dark' },
  blue: { bg: 'info.lighter', fg: 'info.dark' },
};
const ALERT_FILTERS = [['all', 'All'], ['action', 'Action needed'], ['trucks', 'Trucks'], ['bills', 'Bills'], ['customs', 'Customs']];
export function ago(at) {
  const min = Math.max(0, Math.round((Date.now() - new Date(at).getTime()) / 60000));
  if (min < 60) return `${min} ${tr('min ago')}`;
  if (min < 24 * 60) return `${Math.floor(min / 60)} ${tr('h ago')}`;
  return formatDateTime(at);
}
export const dayGroup = (at) => {
  const d = new Date(at); const today = new Date(); const y = new Date(); y.setDate(today.getDate() - 1);
  return d.toDateString() === today.toDateString() ? 'Today' : d.toDateString() === y.toDateString() ? 'Yesterday' : 'Earlier';
};

function useAlerts() {
  const p = usePort();
  const { ain, needApproval, listed } = useCfManifests();
  const [bdAll] = useStoredState('cfBangladeshiTrucks', INITIAL_BD);
  const [docs] = useStoredState('cfDocuments', NO_DOCS);
  const out = [];
  needApproval.forEach((r) => out.push({
    id: `ap-${r.id}`, cat: 'action', tone: 'green', Icon: DescriptionRoundedIcon, at: r.assigned, row: r,
    title: 'New manifest needs approval', detail: `${r.id} · ${r.party}${r.boes.length ? ` · ${r.boes.length} ${tr(r.boes.length === 1 ? 'Bill of Entry' : 'Bills of Entry')}` : ''}`, mid: r.id, actions: ['approve', 'view'],
  }));
  const bills = p.state.bills.filter((b) => b.party === ain);
  bills.filter((b) => b.status === 'Payment due').forEach((b) => {
    const subj = billSubject(p, b);
    const late = daysDue(b);
    out.push(late >= 1
      ? { id: `od-${b.id}`, cat: 'action', sub: 'bills', tone: 'red', Icon: ReceiptLongRoundedIcon, at: b.raisedAt, bill: b, title: `${tr('Bill overdue')} ${late} ${tr(late === 1 ? 'day' : 'days')}`, detail: `${formatBDT(billTotals(b).total)} · ${tr(subj.k)} ${subj.v}`, actions: ['pay'] }
      : { id: `nb-${b.id}`, cat: 'bills', tone: 'yellow', Icon: ReceiptLongRoundedIcon, at: b.raisedAt, title: 'New bill raised', detail: `${formatBDT(billTotals(b).total)} · ${tr(subj.k)} ${subj.v}`, mid: billManifest(p, b) });
  });
  withSeedDocs(docs).filter((d) => d.differences?.length).forEach((d) => out.push({
    id: `doc-${d.id}`, cat: 'action', tone: 'yellow', Icon: WarningAmberRoundedIcon, at: d.at, mid: d.mid,
    title: 'Document differs from the record', detail: `${tr(d.type)} · ${d.mid} · ${d.differences.map((x) => tr(x)).join(', ')}`, actions: ['doc'],
  }));
  p.state.boes.filter((b) => b.agency === ain && b.release).forEach((b) => out.push({
    id: `rel-${b.id}`, cat: 'customs', tone: 'blue', Icon: ShieldRoundedIcon, at: b.release.at, mid: b.manifest,
    title: 'Customs released the goods', detail: `${tr('Bill of Entry')} ${stripDate(formatBoe(b))} · ${b.release.ref}`,
  }));
  const mids = new Set([...needApproval, ...listed].filter((r) => r.kind === 'Import').map((r) => r.id));
  p.state.visits.filter((v) => v.kind !== 'inland' && v.manifests.some((id) => mids.has(id))).forEach((v) => {
    const steps = indianSteps(v);
    const i = lastIndex(steps);
    if (i === 0) return;
    const chip = foreignChip(v, i);
    out.push({ id: `tr-${v.id}-${i}`, cat: 'trucks', tone: 'green', Icon: chip.Icon, at: steps[i].at, mid: v.manifests[0], title: `${v.plate} · ${tr(chip.label)}`, detail: `${tr('Manifest')} ${v.manifests[0]}${v.weigh && i === 2 ? ` · ${formatKg(v.weigh.kg)}` : ''}` });
  });
  Object.entries(bdAll).forEach(([mid, list]) => list.forEach((b) => {
    const steps = bdSteps(b);
    const i = lastIndex(steps);
    if (i === 0) return;
    const chip = inlandChip(b, i);
    out.push({ id: `bd-${b.id}-${i}`, cat: 'trucks', tone: 'green', Icon: chip.Icon, at: steps[i].at, mid, title: `${b.plate} · ${tr(chip.label)}`, detail: `${tr('Inland truck')} · ${tr('Manifest')} ${mid}` });
  }));
  const lic = agencyOf(ain)?.licence;
  if (lic) {
    const left = Math.ceil((new Date(lic.validTo).getTime() - Date.now()) / 86400000);
    if (left <= 210) {
      const at = new Date(); at.setHours(9, 0, 0, 0);
      out.push({ id: `lic-${lic.validTo}`, cat: 'other', tone: left <= 30 ? 'red' : 'yellow', Icon: AdminPanelSettingsRoundedIcon, at: at.toISOString(), title: `${tr('Licence expires in')} ${left} ${tr('days')}`, detail: `${agencyOf(ain).name} · ${lic.number} · ${tr('renew before')} ${lic.validTo}` });
    }
  }
  return out.filter((a) => a.at).sort((a, b) => (a.at < b.at ? 1 : -1));
}

function AlertCard({ a, unread, onOpen, onAction }) {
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
          {!a.actions && <Typography variant="caption" sx={{ color: 'text.disabled', display: 'block', mt: 0.75 }}>{ago(a.at)}</Typography>}
        </Box>
      </ButtonBase>
      {a.actions && (
        <Box sx={{ pl: 'calc(14px + 36px + 12px)', pr: 1.75, pb: 1.75 }}>
          <Stack direction="row" spacing={0.75} sx={{ mt: 1.25 }}>
            {a.actions.map((k, i) => {
              const label = { approve: 'Approve', view: 'View', pay: 'Pay', doc: 'Open document' }[k];
              const primary = i === 0 && k !== 'doc';
              return (
                <Button key={k} size="small" disableElevation onClick={() => onAction(k)} sx={{
                  height: 'auto', minHeight: 0, minWidth: 0, '@media (max-width:599.95px)': { minHeight: 0 }, py: '6px', px: 1.5, borderRadius: 99, fontSize: 13, fontWeight: 500, lineHeight: '18px',
                  ...(primary ? { bgcolor: 'primary.main', color: 'common.white', '&:hover': { bgcolor: 'primary.dark' } } : { bgcolor: (th) => alpha(th.palette.primary.main, 0.1), color: 'primary.main' }),
                }}>{t(label)}</Button>
              );
            })}
          </Stack>
          <Typography variant="caption" sx={{ color: 'text.disabled', display: 'block', mt: 0.75 }}>{ago(a.at)}</Typography>
        </Box>
      )}
      {unread && <Box sx={{ position: 'absolute', right: 14, top: 18, width: 8, height: 8, borderRadius: '50%', bgcolor: 'primary.main' }} />}
    </Box>
  );
}

export function MobileAlerts() {
  const t = useT();
  const p = usePort();
  const navigate = useNavigate();
  const { frame, toast } = useShell();
  const { approve } = useCfManifests();
  const all = useAlerts();
  const [read, setRead] = useStoredState('cfAlertsRead', NO_READ);
  const [filter, setFilter] = useState('all');
  const [paying, setPaying] = useState(null);
  const isUnread = (a) => !read[a.id];
  const markRead = (a) => { if (isUnread(a)) setRead((r) => ({ ...r, [a.id]: true })); };
  const shown = all.filter((a) => filter === 'all' || a.cat === filter || a.sub === filter);
  const actionCount = all.filter((a) => a.cat === 'action').length;
  const unreadCount = all.filter(isUnread).length;
  const groups = [];
  const push = (key, a) => { let g = groups.find((x) => x.key === key); if (!g) { g = { key, items: [] }; groups.push(g); } g.items.push(a); };
  shown.filter((a) => a.cat === 'action').forEach((a) => push('Action needed', a));
  shown.filter((a) => a.cat !== 'action').forEach((a) => push(dayGroup(a.at), a));
  const open = (a) => { markRead(a); if (a.mid && p.manifest(a.mid)) navigate(`${BASE}/manifests/${encodeURIComponent(a.mid)}`); else if (a.bill) setPaying(a.bill); };
  const act = (a, k) => {
    markRead(a);
    if (k === 'approve') { approve(a.row); toast(`${a.row.id} ${tr('approved')}`); }
    if (k === 'view' || k === 'doc') navigate(`${BASE}/manifests/${encodeURIComponent(a.mid)}`);
    if (k === 'pay') setPaying(a.bill);
  };
  return (
    <>
      <AppBar title={t('Alerts')} subtitle={`${unreadCount} ${t('unread')}`} />
      <Page>
        <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 1.25 }}>
          <Stack direction="row" spacing={0.75} sx={{ overflowX: 'auto', mx: -2, px: 2, '&::-webkit-scrollbar': { display: 'none' }, flex: 1 }}>
            {ALERT_FILTERS.map(([k, label]) => {
              const on = filter === k;
              return (
                <ButtonBase key={k} onClick={() => setFilter(k)} aria-pressed={on} sx={{
                  flexShrink: 0, px: 1.5, py: '7px', borderRadius: 99, fontSize: 13, fontWeight: on ? 600 : 500, border: 1,
                  borderColor: on ? 'text.primary' : 'divider', bgcolor: on ? 'text.primary' : 'background.paper', color: on ? 'common.white' : 'text.secondary',
                }}>
                  {t(label)}{k === 'action' && actionCount ? ` ${actionCount}` : ''}
                </ButtonBase>
              );
            })}
          </Stack>
        </Stack>
        {unreadCount > 0 && (
          <Stack direction="row" justifyContent="flex-end" sx={{ mb: 0.5 }}>
            <ButtonBase onClick={() => setRead(Object.fromEntries(all.map((a) => [a.id, true])))} sx={{ color: 'primary.main', fontSize: 13, fontWeight: 500, px: 0.5, py: 0.5, borderRadius: 1 }}>{t('Mark all read')}</ButtonBase>
          </Stack>
        )}
        {groups.length === 0 && <MCard><Empty>{t('No alert here.')}</Empty></MCard>}
        {groups.map((g) => (
          <Box key={g.key} sx={{ mb: 1 }}>
            <Typography variant="caption" sx={{ display: 'block', color: 'text.secondary', fontWeight: 600, letterSpacing: 0.4, textTransform: 'uppercase', mx: 0.25, mt: 1.5, mb: 1 }}>
              {t(g.key)}
            </Typography>
            <Stack spacing={1}>
              {g.items.map((a) => <AlertCard key={a.id} a={a} unread={isUnread(a)} onOpen={() => open(a)} onAction={(k) => act(a, k)} />)}
            </Stack>
          </Box>
        ))}
      </Page>
      <PayDialog
        mobile container={frame} bill={paying} amount={paying ? billTotals(paying).total : 0}
        onClose={() => setPaying(null)}
        onPaid={(method) => { p.payBill(paying.id, method); toast(`${paying.paymentId} ${tr('paid')}: ${formatBDT(billTotals(paying).total)}`); setPaying(null); }}
      />
    </>
  );
}
const NO_READ = {};

// The signer's photo, kept on this device (product owner, 2026-12-10). Without one, the initials show.
export const initials = (name = '') => name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join('').toUpperCase();

function ProfileAvatar({ agency, size }) {
  const [photo] = useStoredState('cfProfilePhoto', null);
  return (
    <Avatar src={photo ?? undefined} alt={agency.signer} sx={{ width: size, height: size, fontSize: size * 0.36, fontWeight: 700, bgcolor: 'primary.lighter', color: 'primary.darker' }}>
      {initials(agency.signer)}
    </Avatar>
  );
}

// A round picture at the right of the Home app bar opens the profile (product owner, 2026-12-10).
function ProfileButton({ agency }) {
  const navigate = useNavigate();
  return (
    <ButtonBase aria-label={tr('Profile')} onClick={() => navigate(`${BASE}/profile`)} sx={{ borderRadius: '50%' }}>
      <ProfileAvatar agency={agency} size={40} />
    </ButtonBase>
  );
}

// One page with the agency, its licence, the papers given with the C&F application, a few settings and sign out
// (product owner, 2026-12-10). The papers are shown, not changed here.
export function MobileProfile() {
  const t = useT();
  const navigate = useNavigate();
  const { lang, setLang } = useLanguage();
  const { agency } = useCfManifests();
  const [, setPhoto] = useStoredState('cfProfilePhoto', null);
  const [notify, setNotify] = useStoredState('cfNotifications', true);
  const file = useRef(null);
  const { toast } = useShell();
  const prof = agency.profile ?? { docs: [] };
  const lic = agency.licence ?? {};
  const pick = (e) => {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f) return;
    const reader = new FileReader();
    reader.onload = () => { setPhoto(reader.result); toast(tr('Photo updated')); };
    reader.readAsDataURL(f);
  };
  const verified = lic.status === 'Verified';
  return (
    <>
      <AppBar title={t('Profile')} back={BASE} />
      <Page>
        <Stack alignItems="center" sx={{ pt: 1, pb: 3 }}>
          <Box sx={{ position: 'relative' }}>
            <ProfileAvatar agency={agency} size={88} />
            <IconButton aria-label={t('Change photo')} onClick={() => file.current?.click()} sx={{ position: 'absolute', right: -4, bottom: -4, width: 32, height: 32, borderRadius: '50%', bgcolor: 'background.paper', border: 1, borderColor: 'divider', '&:hover': { bgcolor: 'background.paper' } }}>
              <PhotoCameraRoundedIcon sx={{ fontSize: 16 }} />
            </IconButton>
            <input ref={file} type="file" accept="image/*" hidden onChange={pick} />
          </Box>
          <Typography variant="h6" sx={{ mt: 1.5, fontSize: 18 }}>{agency.signer}</Typography>
          <Typography variant="body2" color="text.secondary">{agency.name} · {t('Authorised signer')}</Typography>
        </Stack>
        <Section title="Agency">
          <MCard>
            <Row label="AIN">{agency.ain}</Row>
            <Row label="C&F licence">{lic.number ?? '–'}</Row>
            <Row label="Issued by">{lic.issuer ?? '–'}</Row>
            <Stack direction="row" justifyContent="space-between" alignItems="center" spacing={2} sx={{ py: 0.5 }}>
              <Typography variant="body2" color="text.secondary">{t('Valid to')}</Typography>
              <Stack direction="row" spacing={1} alignItems="center">
                <Typography variant="body2" sx={{ fontWeight: 600 }}>{lic.validTo ? formatDate(lic.validTo) : '–'}</Typography>
                {lic.status && <Label color={verified ? 'success' : 'error'}>{t(lic.status)}</Label>}
              </Stack>
            </Stack>
          </MCard>
        </Section>
        <Section title="Documents">
          <MCard sx={{ '& > div': { py: 0.5 } }}>
            {prof.docs.length === 0 && <Empty>{t('No document on file.')}</Empty>}
            {prof.docs.map((d, i) => (
              <Stack key={d} direction="row" alignItems="center" spacing={1.5} sx={{ py: 1.25, borderTop: i ? 1 : 0, borderColor: 'divider' }}>
                {d === 'NID' ? <BadgeRoundedIcon sx={{ fontSize: 20, color: 'text.secondary' }} /> : <DescriptionRoundedIcon sx={{ fontSize: 20, color: 'text.secondary' }} />}
                <Box sx={{ flex: 1, minWidth: 0 }}>
                  <Typography variant="body2" sx={{ fontWeight: 600 }} noWrap>{t(d)}</Typography>
                  {d === 'NID' && prof.nid && <Typography variant="caption" color="text.secondary">•••• {prof.nid.slice(-4)}</Typography>}
                </Box>
                <Label color="success">{t('Verified')}</Label>
              </Stack>
            ))}
          </MCard>
        </Section>
        <Section title="Settings">
          <MCard sx={{ '& > div': { py: 0.5 } }}>
            <Stack direction="row" alignItems="center" spacing={1.5} sx={{ py: 1.25 }}>
              <PhoneRoundedIcon sx={{ fontSize: 20, color: 'text.secondary' }} />
              <Typography variant="body2" sx={{ flex: 1 }}>{t('Phone')}</Typography>
              <Typography variant="body2" sx={{ fontWeight: 600 }}>{prof.phone ?? '–'}</Typography>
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

export function MobileSoon({ title }) {
  const t = useT();
  return (
    <>
      <AppBar title={t(title)} />
      <Page><Empty>{t('This screen comes next.')}</Empty></Page>
    </>
  );
}
