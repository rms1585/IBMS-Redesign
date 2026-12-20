import { useRef, useState } from 'react';
import { Avatar, Box, Button, ButtonBase, Card, MenuItem, Stack, Switch, Tab, Tabs, TextField, Typography } from '@mui/material';
import { Link as RouterLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { EmptyState, PageHeader, SearchField } from '../../components/common';
import { CreditCardRoundedIcon, DescriptionRoundedIcon, HomeRoundedIcon, LogoutRoundedIcon, NotificationsNoneRoundedIcon, RvHookupRoundedIcon } from '../../components/icons';
import Label from '../../components/Label';
import PayDialog from '../../components/PayDialog';
import { billTotals, usePort, useStoredState } from '../../demo/PortStore';
import { formatBDT, formatDateTime, searchKey } from '../../demo/format';
import { Confirmation, Id, QueueViewCaption, QueueViewMenu, ResponsiveTable } from '../../demo/ui';
import { useLanguage, useT } from '../../i18n/LanguageContext';
import { Shell, TONES, ago, dayGroup, daysDue, initials, useShell } from '../../mobile/CfMobile';
import { useSession } from '../../SessionContext';

// Pieces the C&F portal and the Importer portal share. Both follow the phone apps screen for screen (product owner,
// 2026-12-20): the same tabs, lists, rules and words, laid out for a desktop.

const TAB_ICONS = {
  '': HomeRoundedIcon, manifests: DescriptionRoundedIcon, trucks: RvHookupRoundedIcon, bills: CreditCardRoundedIcon, alerts: NotificationsNoneRoundedIcon,
};

// Around every page of a portal: the confirmation message, and the flag that opens the phone apps' forms in a side drawer.
export function PortalShell({ base }) {
  const [msg, setMsg] = useState('');
  return (
    <Shell.Provider value={{ desktop: true, base, toast: setMsg }}>
      <Outlet />
      <Confirmation text={msg} onClose={() => setMsg('')} />
    </Shell.Provider>
  );
}

// The portal's main pages: one title, the profile on the right, and the phone app's bottom tabs along the top.
export function PortalTabs({ title, tabs, badges = {}, person, company, photoKey }) {
  const t = useT();
  const { base } = useShell();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const [photo] = useStoredState(photoKey, null);
  const current = pathname.slice(base.length).split('/')[1] ?? '';
  return (
    <>
      <PageHeader
        title={t(title)}
        action={(
          <ButtonBase aria-label={`${t('Profile')}: ${person}`} onClick={() => navigate(`${base}/profile`)} sx={{ gap: 1.25, px: 1, height: 40, borderRadius: 1, textAlign: 'left', bgcolor: current === 'profile' ? 'action.selected' : 'transparent', '&:hover': { bgcolor: 'action.hover' } }}>
            <PersonAvatar name={person} photo={photo} size={32} />
            <Box>
              <Typography variant="subtitle2" sx={{ lineHeight: 1.3 }}>{person}</Typography>
              <Typography variant="caption" color="text.secondary" component="div" sx={{ lineHeight: 1.3 }}>{company}</Typography>
            </Box>
          </ButtonBase>
        )}
      />
      <Tabs value={tabs.some(([path]) => path === current) ? current : false} aria-label={t(title)} variant="scrollable" allowScrollButtonsMobile sx={{ mb: 3 }}>
        {tabs.map(([path, label]) => {
          const Icon = TAB_ICONS[path];
          const count = badges[path] ?? 0;
          return (
            <Tab
              key={path} value={path} component={RouterLink} to={path ? `${base}/${path}` : base} iconPosition="start"
              icon={<Icon fontSize="small" />}
              label={<Stack direction="row" spacing={0.75} alignItems="center"><span>{t(label)}</span>{count > 0 && <Label color="error" variant="filled" sx={{ height: 20, minWidth: 20 }}>{count}</Label>}</Stack>}
            />
          );
        })}
      </Tabs>
      <Outlet />
    </>
  );
}

export function PersonAvatar({ name, photo, size }) {
  return (
    <Avatar src={photo ?? undefined} alt={name} sx={{ width: size, height: size, typography: size > 40 ? 'h5' : 'subtitle2', bgcolor: 'primary.lighter', color: 'primary.darker' }}>
      {initials(name)}
    </Avatar>
  );
}

// A card with its title on the left and its link or button on the right.
export function PortalCard({ title, action, children, sx }) {
  const t = useT();
  return (
    <Card sx={{ p: { xs: 2, sm: 3 }, minWidth: 0, ...sx }}>
      <Stack direction="row" alignItems="center" justifyContent="space-between" flexWrap="wrap" gap={1.5} sx={{ mb: 2, minHeight: 36 }}>
        <Typography variant="h6" component="h2">{t(title)}</Typography>
        {action}
      </Stack>
      {children}
    </Card>
  );
}

export function CardLink({ to, children }) {
  const t = useT();
  return <Button size="small" component={RouterLink} to={to}>{t(children)}</Button>;
}

// Buttons inside a row that opens something: pressing one must not open the row too.
export function RowActions({ children }) {
  const stop = (e) => e.stopPropagation();
  return <Stack direction="row" spacing={1} justifyContent="flex-end" onClick={stop} onKeyDown={stop}>{children}</Stack>;
}

export function FilterSelect({ label, value, options, onChange, width = 180 }) {
  const t = useT();
  return (
    <TextField select size="small" label={t(label)} value={value} onChange={(e) => onChange(e.target.value)} sx={{ width }}>
      {options.map((o) => <MenuItem key={o.value} value={o.value}>{t(o.label)}</MenuItem>)}
    </TextField>
  );
}

// One row on every list page: search, any dropdowns, then the views behind the filter icon, with the open view and its
// count below (product owner, 2026-12-20). `count` is what is on screen, after the search.
export function FilterBar({ query, onQuery, placeholder, view, views, onView, count, children, action }) {
  return (
    <Box>
      <Stack direction="row" gap={1.5} flexWrap="wrap" alignItems="center">
        <SearchField value={query} onChange={onQuery} placeholder={placeholder} sx={{ flex: '1 1 200px' }} />
        {children}
        <QueueViewMenu title="Show" value={view} onChange={onView} options={views} />
        {action}
      </Stack>
      <QueueViewCaption label={views.find((v) => v.value === view).label} count={count} />
    </Box>
  );
}

export function RouteTags({ routes }) {
  const t = useT();
  return routes.length ? routes.map((x) => <Label key={x} color={x === 'Transshipment' ? 'success' : 'default'}>{t(x)}</Label>) : '–';
}

// ----- Bills -----

// The payment window for one bill at a time. `paidBy` names the importer when the importer pays.
export function usePay(paidBy) {
  const t = useT();
  const p = usePort();
  const { toast } = useShell();
  const [paying, setPaying] = useState(null);
  const amount = paying ? billTotals(paying).total : 0;
  const dialog = (
    <PayDialog
      bill={paying} amount={amount} onClose={() => setPaying(null)}
      onPaid={(method) => {
        p.payBill(paying.id, method, paidBy);
        toast(`${paying.paymentId} ${t('paid')}: ${formatBDT(amount)}`);
        setPaying(null);
      }}
    />
  );
  return [setPaying, dialog];
}

const isDue = (b) => b.status === 'Payment due';
const dueOf = (bills) => bills.filter(isDue).reduce((sum, b) => sum + billTotals(b).total, 0);
// Unpaid first, the oldest at the top.
const billOrder = (a, b) => (a.status === b.status ? (a.raisedAt < b.raisedAt ? -1 : 1) : isDue(a) ? -1 : 1);

function BillStatus({ bill }) {
  const t = useT();
  if (!isDue(bill)) return <Label color="success">{t('Paid')}</Label>;
  const late = daysDue(bill);
  return late >= 1 ? <Label color="error">{t('Due')} {late} {t(late === 1 ? 'day' : 'days')}</Label> : <Label color="warning">{t('Payment due')}</Label>;
}

// One line per bill. `subjectOf(bill)` says what it is for; `noteOf(bill)` gives the small line under the payment ID.
export function BillRows({ bills, subjectOf, noteOf, onPay }) {
  const t = useT();
  return (
    <Box>
      {[...bills].sort(billOrder).map((b, i) => {
        const subject = subjectOf(b);
        return (
          <Box
            key={b.id}
            sx={{
              display: 'grid', alignItems: 'center', columnGap: 2, rowGap: 1, py: 1.75, borderTop: i ? '1px dashed' : 0, borderColor: 'divider',
              gridTemplateColumns: { xs: 'minmax(0, 1fr) auto', md: 'minmax(0, 1fr) 230px 120px 140px 72px' },
              gridTemplateAreas: { xs: '"subject amount" "ids status" "pay pay"', md: '"subject ids status amount pay"' },
            }}
          >
            <Box sx={{ gridArea: 'subject', minWidth: 0 }}>
              <Typography variant="caption" color="text.secondary" component="div">{t(subject.k)}</Typography>
              <Typography variant="subtitle2">{subject.v}</Typography>
              {subject.sub && <Typography variant="body2" color="text.secondary">{subject.sub}</Typography>}
            </Box>
            <Box sx={{ gridArea: 'ids', minWidth: 0 }}>
              <Typography variant="body2"><Id>{b.paymentId}</Id></Typography>
              <Typography variant="caption" color="text.secondary">{noteOf(b)}</Typography>
            </Box>
            <Box sx={{ gridArea: 'status', justifySelf: { xs: 'end', md: 'start' } }}><BillStatus bill={b} /></Box>
            <Typography variant="subtitle1" sx={{ gridArea: 'amount', textAlign: 'right', whiteSpace: 'nowrap' }}>{formatBDT(billTotals(b).total)}</Typography>
            <Box sx={{ gridArea: 'pay', textAlign: 'right', display: { xs: isDue(b) ? 'block' : 'none', md: 'block' } }}>
              {isDue(b) && <Button size="small" variant="contained" onClick={() => onPay(b)}>{t('Pay')}</Button>}
            </Box>
          </Box>
        );
      })}
    </Box>
  );
}

export const billTime = (b) => formatDateTime(isDue(b) ? b.raisedAt : b.paidAt ?? b.raisedAt);

// A manifest's own bills, on its detail page.
export function BillingCard({ bills, subjectOf, noteOf, paidBy }) {
  const t = useT();
  const [pay, dialog] = usePay(paidBy);
  const owed = dueOf(bills);
  return (
    <PortalCard title="Billing" action={owed > 0 && <Typography variant="body2">{t('Owed')}: <b>{formatBDT(owed)}</b></Typography>}>
      {bills.length ? <BillRows bills={bills} subjectOf={subjectOf} noteOf={noteOf} onPay={pay} /> : <Nothing>No bill for this manifest yet.</Nothing>}
      {dialog}
    </PortalCard>
  );
}

// The Bills tab: filter, then one card per manifest with what it still owes; the most owed first.
// `groups` = [{ id, exporter, bills }]; `views` is the order of the three filters, the first one open.
export function BillsPage({ groups, views, subjectOf, noteOf, paidBy, emptyDue }) {
  const t = useT();
  const { base } = useShell();
  const [view, setView] = useState(views[0]);
  const [q, setQ] = useState('');
  const k = searchKey(q);
  const [pay, dialog] = usePay(paidBy);
  const inView = (b, v = view) => v === 'all' || (v === 'due') === isDue(b);
  const all = groups.flatMap((g) => g.bills);
  const matches = (g, b) => {
    const subject = subjectOf(b);
    return !k || [g.id, g.exporter, b.paymentId, subject.v, subject.sub].some((x) => x && searchKey(x).includes(k));
  };
  const shown = groups
    .map((g) => ({ ...g, bills: g.bills.filter((b) => inView(b) && matches(g, b)) }))
    .filter((g) => g.bills.length)
    .sort((a, b) => dueOf(b.bills) - dueOf(a.bills));
  return (
    <Stack spacing={2.5}>
      <FilterBar
        query={q} onQuery={setQ} placeholder="Manifest, payment ID, Bill of Entry or plate"
        view={view} onView={setView} count={shown.flatMap((g) => g.bills).length}
        views={views.map((v) => ({ value: v, label: { all: 'All', due: 'Due', paid: 'Paid' }[v], count: all.filter((b) => inView(b, v)).length }))}
      />
      {shown.length === 0 && <Card><EmptyState title={k ? 'Nothing matches your search.' : view === 'due' ? emptyDue : 'No bill here yet.'} /></Card>}
      {shown.map((g) => (
        <Card key={g.id} sx={{ px: { xs: 2, sm: 3 }, pt: 2, pb: 0.5 }}>
          <Stack direction="row" alignItems="baseline" justifyContent="space-between" gap={2} sx={{ pb: 1.5, borderBottom: 1, borderColor: 'divider' }}>
            <Typography variant="body2" color="text.secondary">
              {t('Manifest')} <Box component={RouterLink} to={`${base}/manifests/${encodeURIComponent(g.id)}`} sx={{ color: 'text.primary', typography: 'subtitle2', textDecoration: 'none', '&:hover': { textDecoration: 'underline' } }}>{g.id}</Box>
              {g.exporter ? ` · ${g.exporter}` : ''}
            </Typography>
            {dueOf(g.bills) > 0 && <Typography variant="subtitle2" sx={{ whiteSpace: 'nowrap' }}>{formatBDT(dueOf(g.bills))}</Typography>}
          </Stack>
          <BillRows bills={g.bills} subjectOf={subjectOf} noteOf={noteOf} onPay={pay} />
        </Card>
      ))}
      {dialog}
    </Stack>
  );
}

export function Nothing({ children }) {
  const t = useT();
  return <Typography variant="body2" color="text.secondary" sx={{ py: 3, textAlign: 'center' }}>{t(children)}</Typography>;
}

// ----- Alerts -----

const ACTION_LABELS = { approve: 'Approve', view: 'View', pay: 'Pay', doc: 'Open document', assign: 'Assign agent' };

// The same card as in the phone apps (product owner, 2026-12-20): the time above a dashed divider, then the buttons on
// the right with the main one last.
function AlertCard({ a, unread, onOpen, onAction }) {
  const t = useT();
  const tone = TONES[a.tone];
  const { Icon } = a;
  return (
    <Card sx={{ position: 'relative', display: 'flex', flexDirection: 'column', opacity: unread ? 1 : 0.78 }}>
      <ButtonBase onClick={onOpen} sx={{ flex: 1, display: 'flex', alignItems: 'flex-start', gap: 1.5, textAlign: 'left', p: 2, borderRadius: 'inherit', '&:hover': { bgcolor: 'action.hover' } }}>
        <Box sx={{ width: 36, height: 36, borderRadius: 1.25, flexShrink: 0, display: 'grid', placeItems: 'center', bgcolor: tone.bg, color: tone.fg }}><Icon fontSize="small" /></Box>
        <Box sx={{ minWidth: 0, flex: 1, pr: 2 }}>
          <Typography variant="subtitle2">{t(a.title)}</Typography>
          <Typography variant="body2" color="text.secondary">{a.detail}</Typography>
          <Typography variant="caption" color="text.secondary" component="div" sx={{ mt: 0.5 }}>{ago(a.at)}</Typography>
        </Box>
      </ButtonBase>
      {a.actions && (
        <Stack direction="row" spacing={1} justifyContent="flex-end" sx={{ mx: 2, py: 1.5, borderTop: '1px dashed', borderColor: 'divider' }}>
          {[...a.actions].reverse().map((k) => (
            <Button key={k} size="small" variant={k === a.actions[0] && k !== 'doc' ? 'contained' : 'outlined'} onClick={() => onAction(k)}>{t(ACTION_LABELS[k])}</Button>
          ))}
        </Stack>
      )}
      {unread && <Box role="img" aria-label={t('Unread')} sx={{ position: 'absolute', right: 16, top: 20, width: 8, height: 8, borderRadius: '50%', bgcolor: 'primary.main' }} />}
    </Card>
  );
}

const NO_READ = {};
export function useReadAlerts(key, alerts) {
  const [read, setRead] = useStoredState(key, NO_READ);
  return {
    isUnread: (a) => !read[a.id],
    unread: alerts.filter((a) => !read[a.id]).length,
    markRead: (a) => setRead((r) => (r[a.id] ? r : { ...r, [a.id]: true })),
    markAll: () => setRead(Object.fromEntries(alerts.map((a) => [a.id, true]))),
  };
}

// `onOpen(alert)` and `onAction(alert, action)` say what a portal does; both mark the alert read first.
export function AlertsPage({ alerts, readKey, filters, onOpen, onAction }) {
  const t = useT();
  const { isUnread, unread, markRead, markAll } = useReadAlerts(readKey, alerts);
  const [filter, setFilter] = useState('all');
  const [q, setQ] = useState('');
  const k = searchKey(q);
  const inFilter = (a, f) => f === 'all' || a.cat === f || a.sub === f;
  const shown = alerts.filter((a) => inFilter(a, filter) && (!k || [t(a.title), a.detail].some((x) => searchKey(x).includes(k))));
  const groups = ['Action needed', 'Today', 'Yesterday', 'Earlier']
    .map((name) => ({ name, items: shown.filter((a) => (a.cat === 'action' ? 'Action needed' : dayGroup(a.at)) === name) }))
    .filter((g) => g.items.length);
  return (
    <Stack spacing={2.5}>
      <FilterBar
        query={q} onQuery={setQ} placeholder="Search alerts" view={filter} onView={setFilter} count={shown.length}
        views={filters.map(([value, label]) => ({ value, label, count: alerts.filter((a) => inFilter(a, value)).length }))}
        // Always there, so the row does not move when the last alert is read.
        action={<Button size="small" disabled={!unread} onClick={markAll}>{t('Mark all read')}</Button>}
      />
      {groups.length === 0 && <Card><EmptyState title={k ? 'Nothing matches your search.' : 'No alert here.'} /></Card>}
      {groups.map((g) => (
        <Box key={g.name} component="section">
          <Typography variant="subtitle2" component="h2" color="text.secondary" sx={{ mb: 1 }}>{t(g.name)} · {g.items.length}</Typography>
          <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: 'minmax(0, 1fr)', lg: 'repeat(2, minmax(0, 1fr))' } }}>
            {g.items.map((a) => <AlertCard key={a.id} a={a} unread={isUnread(a)} onOpen={() => { markRead(a); onOpen(a); }} onAction={(k) => { markRead(a); onAction(a, k); }} />)}
          </Box>
        </Box>
      ))}
    </Stack>
  );
}

// ----- Profile -----

export function ProfileRow({ label, icon, children, first }) {
  const t = useT();
  return (
    <Stack direction="row" alignItems="center" spacing={1.5} sx={{ py: 1.25, minHeight: 52, borderTop: first ? 0 : 1, borderColor: 'divider' }}>
      {icon && <Box sx={{ display: 'flex', color: 'text.secondary' }}>{icon}</Box>}
      <Typography variant="body2" color="text.secondary" sx={{ flex: 1 }}>{t(label)}</Typography>
      <Box sx={{ typography: 'subtitle2', textAlign: 'right' }}>{children}</Box>
    </Stack>
  );
}

// Who is signed in, with a photo kept on this device, the settings and Sign out; `children` are the portal's own cards.
export function ProfilePage({ name, role, phone, photoKey, notifyKey, children }) {
  const t = useT();
  const { lang, setLang } = useLanguage();
  const { toast } = useShell();
  const { signOut } = useSession();
  const navigate = useNavigate();
  const [photo, setPhoto] = useStoredState(photoKey, null);
  const [notify, setNotify] = useStoredState(notifyKey, true);
  const file = useRef(null);
  const pick = (e) => {
    const chosen = e.target.files?.[0];
    e.target.value = '';
    if (!chosen) return;
    const reader = new FileReader();
    reader.onload = () => { setPhoto(reader.result); toast(t('Photo updated')); };
    reader.readAsDataURL(chosen);
  };
  return (
    <Box sx={{ display: 'grid', gap: 3, alignItems: 'start', gridTemplateColumns: { xs: 'minmax(0, 1fr)', md: '320px minmax(0, 1fr)' } }}>
      <Card sx={{ p: 3, textAlign: 'center' }}>
        <Stack alignItems="center">
          <PersonAvatar name={name} photo={photo} size={88} />
          <Typography variant="h6" component="h2" sx={{ mt: 2 }}>{name}</Typography>
          <Typography variant="body2" color="text.secondary">{role}</Typography>
          <Button size="small" variant="outlined" color="inherit" onClick={() => file.current?.click()} sx={{ mt: 2 }}>{t('Change photo')}</Button>
          <input ref={file} type="file" accept="image/*" hidden onChange={pick} />
          <Button fullWidth variant="outlined" color="error" startIcon={<LogoutRoundedIcon />} onClick={() => { navigate('/'); signOut(); }} sx={{ mt: 3 }}>{t('Sign out')}</Button>
        </Stack>
      </Card>
      <Stack spacing={3}>
        {children}
        <PortalCard title="Settings">
          <ProfileRow first label="Phone">{phone ?? '–'}</ProfileRow>
          <ProfileRow label="Language">
            <FilterSelect label="Language" value={lang} onChange={setLang} width={140} options={[{ value: 'en', label: 'English' }, { value: 'bn', label: 'বাংলা' }]} />
          </ProfileRow>
          <ProfileRow label="Notifications">
            <Switch edge="end" checked={notify} onChange={(e) => setNotify(e.target.checked)} inputProps={{ 'aria-label': t('Notifications') }} />
          </ProfileRow>
        </PortalCard>
      </Stack>
    </Box>
  );
}

// ----- Documents -----

export function DocumentsCard({ docs, action, empty, note }) {
  const t = useT();
  return (
    <PortalCard title={`${t('Documents')} · ${docs.length}`} action={action}>
      <ResponsiveTable
        rowKey={(d) => d.id} rows={docs} empty={t(empty)}
        columns={[
          { label: 'Document', render: (d) => <><Typography variant="subtitle2" component="div">{t(d.type)}</Typography><Typography variant="caption" color="text.secondary">{d.name}</Typography></> },
          { label: 'Size', render: (d) => d.size ?? '–', nowrap: true },
          { label: 'Uploaded', render: (d) => formatDateTime(d.at), sortValue: (d) => d.at, nowrap: true },
          { label: 'Check', render: (d) => (d.differences.length ? <Label color="warning">{t('Differs')}: {d.differences.map((x) => t(x)).join(', ')}</Label> : <Label color="success">{t('Matches the record')}</Label>) },
        ]}
      />
      {note && docs.length > 0 && <Typography variant="caption" color="text.secondary" component="div" sx={{ mt: 2 }}>{t(note)}</Typography>}
    </PortalCard>
  );
}
