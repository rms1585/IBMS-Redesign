import { useState } from 'react';
import { Alert, Box, Button, Card, Link, Stack, Typography } from '@mui/material';
import { useNavigate } from 'react-router-dom';
import { KpiCard, PageHeader, SearchField } from '../../components/common';
import { DescriptionRoundedIcon, LocalShippingRoundedIcon, PaymentsRoundedIcon, ShieldRoundedIcon } from '../../components/icons';
import Label from '../../components/Label';
import { usePort, useStoredState } from '../../demo/PortStore';
import { formatBDT, formatDate, formatDuration, searchKey } from '../../demo/format';
import { Id, Plate, ResponsiveTable } from '../../demo/ui';
import { tr, useT } from '../../i18n/LanguageContext';
import { ALERT_FILTERS, HOUR, STATUS_OPTIONS, billManifest, billSubject, stripDate, useAlerts, useDashboard, useShell, useTrucks } from '../../mobile/CfMobile';
import { INITIAL_BD } from '../CfTrucks';
import { useCfManifests } from './cfData';
import { AlertsPage, BillsPage, CardLink, FilterBar, FilterSelect, Nothing, PortalCard, PortalTabs, ProfilePage, ProfileRow, RouteTags, RowActions, billTime, usePay, useReadAlerts } from './shared';

// The C&F portal on a desktop: the phone app's five tabs and profile, reading the same records through the same hooks.

const TABS = [['', 'Home'], ['manifests', 'Manifests'], ['trucks', 'Trucks'], ['bills', 'Bills'], ['alerts', 'Alerts']];
const TYPES = [{ value: 'all', label: 'All' }, { value: 'Import', label: 'Import' }, { value: 'Export', label: 'Export' }];
const ROUTES = [{ value: 'all', label: 'All' }, { value: 'Transshipment', label: 'Transshipment' }, { value: 'Warehousing', label: 'Warehousing' }];

const useOpenManifest = () => {
  const navigate = useNavigate();
  const { base } = useShell();
  return (id) => navigate(`${base}/manifests/${encodeURIComponent(id)}`);
};

export default function CfPortal() {
  const { agency } = useCfManifests();
  const { unread } = useReadAlerts('cfAlertsRead', useAlerts());
  return <PortalTabs title="C&F portal" tabs={TABS} badges={{ alerts: unread }} person={agency.signer} company={`${agency.name} · AIN ${agency.ain}`} photoKey="cfProfilePhoto" />;
}

// ----- Need approval -----

function ApprovalTable({ rows }) {
  const t = useT();
  const { toast } = useShell();
  const { approve, reject } = useCfManifests();
  const open = useOpenManifest();
  return (
    <ResponsiveTable
      rowKey={(r) => r.key} rows={rows} onRowClick={(r) => open(r.id)} empty={t('Nothing waiting for your approval.')}
      columns={[
        { label: 'Manifest', render: (r) => <Id>{r.id}</Id> },
        { label: 'Client', render: (r) => r.client ?? r.party },
        { label: 'Type', render: (r) => <Label color={r.kind === 'Export' ? 'warning' : 'info'}>{t(r.kind)}</Label> },
        { label: 'Delivery route', render: (r) => <RouteTags routes={r.routes} /> },
        { label: 'Bill of Entry', nowrap: true, render: (r) => (r.boes.length ? <Id>{stripDate(r.boes[0])}</Id> : '–') },
        { label: 'Assigned date', nowrap: true, sortValue: (r) => r.assigned, render: (r) => formatDate(r.assigned) },
        {
          label: '', align: 'right',
          render: (r) => (
            <RowActions>
              <Button size="small" variant="outlined" color="error" onClick={() => { reject(r); toast(`${r.id} ${tr('rejected')}`); }}>{t('Reject')}</Button>
              <Button size="small" variant="contained" onClick={() => { approve(r); toast(`${r.id} ${tr('approved')}`); }}>{t('Approve')}</Button>
            </RowActions>
          ),
        },
      ]}
    />
  );
}

export function CfApprovals() {
  const t = useT();
  const { needApproval } = useCfManifests();
  const [type, setType] = useState('all');
  const [route, setRoute] = useState('all');
  const rows = needApproval.filter((r) => (type === 'all' || r.kind === type) && (route === 'all' || r.routes.includes(route)));
  return (
    <>
      <PageHeader title={t('Need approval')} links={[{ name: 'C&F portal', href: '/cf-portal' }, { name: 'Need approval' }]} />
      <Card sx={{ p: { xs: 2, sm: 3 } }}>
        <Stack direction="row" spacing={1.5} alignItems="center" flexWrap="wrap" useFlexGap sx={{ mb: 2 }}>
          <FilterSelect label="Type" value={type} options={TYPES} onChange={setType} />
          <FilterSelect label="Delivery route" value={route} options={ROUTES} onChange={setRoute} />
          <Typography variant="body2" color="text.secondary">{`${t('Showing')} ${rows.length} ${t('of')} ${needApproval.length}`}</Typography>
        </Stack>
        <ApprovalTable rows={rows} />
      </Card>
    </>
  );
}

// ----- Home -----

export function CfHome() {
  const t = useT();
  const navigate = useNavigate();
  const { base } = useShell();
  const open = useOpenManifest();
  const d = useDashboard();
  return (
    <Stack spacing={3}>
      {d.alerts.length > 0 && <Stack spacing={1}>{d.alerts.map((a) => <Alert key={a} severity="warning">{a}</Alert>)}</Stack>}

      <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: 'repeat(2, minmax(0, 1fr))', md: 'repeat(4, minmax(0, 1fr))' } }}>
        <KpiCard title="Need approval" value={d.needApproval.length} caption={d.needApproval.length ? 'Manifests to review' : 'All clear'} icon={<DescriptionRoundedIcon />} onClick={() => navigate(`${base}/approvals`)} />
        <KpiCard title="Trucks at the port" value={d.trucks.length} caption={d.longWait ? `${d.longWait} ${t('waiting over 2 h')}` : 'None waiting long'} icon={<LocalShippingRoundedIcon />} color="info" onClick={() => navigate(`${base}/trucks`)} />
        <KpiCard title="Awaiting Customs" value={d.awaiting} caption="Lines without release" icon={<ShieldRoundedIcon />} color="warning" onClick={() => navigate(`${base}/manifests`)} />
        <KpiCard title="Bills due" value={`BDT ${Math.round(d.owed).toLocaleString('en-US')}`} caption={d.dueCount ? `${d.dueCount} ${t(d.dueCount === 1 ? 'bill unpaid' : 'bills unpaid')}` : 'All paid'} icon={<PaymentsRoundedIcon />} color="error" onClick={() => navigate(`${base}/bills`)} />
      </Box>

      <PortalCard title="Need approval" action={d.needApproval.length > 3 && <CardLink to={`${base}/approvals`}>View all</CardLink>}>
        <ApprovalTable rows={d.needApproval.slice(0, 3)} />
      </PortalCard>

      <Box sx={{ display: 'grid', gap: 3, alignItems: 'start', gridTemplateColumns: { xs: 'minmax(0, 1fr)', lg: 'minmax(0, 3fr) minmax(0, 2fr)' } }}>
        <PortalCard title="Trucks right now" action={<CardLink to={`${base}/trucks`}>All trucks</CardLink>}>
          <ResponsiveTable
            rowKey={(x) => x.id} rows={d.trucks.slice(0, 4)} onRowClick={(x) => open(x.mid)} empty={t('No truck of yours is inside the port.')}
            columns={[
              { label: 'Truck', render: (x) => <><Plate>{x.plate}</Plate><Typography variant="caption" color="text.secondary" component="div">{t(x.kind)} · {x.mid}</Typography></> },
              { label: 'Now', render: (x) => t(x.now) },
              { label: 'For how long', align: 'right', render: (x) => <Box component="span" sx={{ typography: 'subtitle2', color: Date.now() - new Date(x.at) > 2 * HOUR ? 'warning.dark' : 'text.secondary' }}>{formatDuration(x.at)}</Box> },
            ]}
          />
        </PortalCard>
        <PortalCard title="Bills by age" action={<CardLink to={`${base}/bills`}>Bills</CardLink>}>
          <Stack direction="row" sx={{ height: 10, borderRadius: 5, overflow: 'hidden', bgcolor: 'background.neutral', mb: 1.5 }}>
            {d.owed > 0 && d.buckets.map((b) => <Box key={b.label} sx={{ width: `${(b.amount / d.owed) * 100}%`, bgcolor: b.color }} />)}
          </Stack>
          {d.buckets.map((b) => (
            <Stack key={b.label} direction="row" justifyContent="space-between" alignItems="center" sx={{ py: 1 }}>
              <Stack direction="row" spacing={1} alignItems="center">
                <Box sx={{ width: 8, height: 8, borderRadius: '50%', bgcolor: b.color }} />
                <Typography variant="body2" color="text.secondary">{t(b.label)}</Typography>
              </Stack>
              <Typography variant="subtitle2">{formatBDT(b.amount)}</Typography>
            </Stack>
          ))}
        </PortalCard>
      </Box>
    </Stack>
  );
}

// ----- Manifests -----

export function CfManifests() {
  const t = useT();
  const p = usePort();
  const open = useOpenManifest();
  const { listed } = useCfManifests();
  const [bdAll] = useStoredState('cfBangladeshiTrucks', INITIAL_BD);
  const [q, setQ] = useState('');
  const [type, setType] = useState('all');
  const [route, setRoute] = useState('all');
  const k = searchKey(q);
  const plates = (id) => [...p.state.visits.filter((v) => v.manifests.includes(id)).map((v) => v.plate), ...(bdAll[id] ?? []).map((b) => b.plate)];
  const rows = listed.filter((r) => (type === 'all' || r.kind === type) && (route === 'all' || r.routes.includes(route))
    && (!k || [r.id, r.party, ...r.boes, ...plates(r.id)].some((x) => searchKey(x).includes(k))));
  return (
    <Card sx={{ p: { xs: 2, sm: 3 } }}>
      <Stack direction="row" gap={1.5} flexWrap="wrap" sx={{ mb: 3 }}>
        <SearchField value={q} onChange={setQ} placeholder="Manifest, client, Bill of Entry or plate" sx={{ flex: '1 1 280px' }} />
        <FilterSelect label="Type" value={type} options={TYPES} onChange={setType} width={140} />
        <FilterSelect label="Delivery route" value={route} options={ROUTES} onChange={setRoute} />
      </Stack>
      {/* An export has no page of its own yet, so only imports open. */}
      <ResponsiveTable
        rowKey={(r) => r.key} rows={rows} onRowClick={(r) => open(r.id)} canOpen={(r) => r.kind === 'Import'} empty={t('Nothing matches this filter.')}
        columns={[
          { label: 'Manifest', render: (r) => <Id>{r.id}</Id> },
          { label: 'Client', render: (r) => r.party },
          { label: 'Type', render: (r) => <Label color={r.kind === 'Export' ? 'warning' : 'info'}>{t(r.kind)}</Label> },
          { label: 'Delivery route', render: (r) => <RouteTags routes={r.routes} /> },
          { label: 'Assigned date', nowrap: true, sortValue: (r) => r.assigned, render: (r) => formatDate(r.assigned) },
          { label: 'Owed', align: 'right', sortValue: (r) => r.owed, render: (r) => (r.owed ? formatBDT(r.owed) : '–') },
        ]}
      />
    </Card>
  );
}

// ----- Trucks -----

const STAGE_LABEL = Object.fromEntries(STATUS_OPTIONS.map((o) => [o.value, o.label]));
const STAGE_ORDER = { expected: 0, port: 1, left: 2 };
// Amber while the truck is inside, green once it has left; blue and green on their own would echo the Foreign and Inland tags.
const STAGE_COLOR = { expected: 'default', port: 'warning', left: 'success' };

export function CfTrucksPage() {
  const t = useT();
  const open = useOpenManifest();
  const all = useTrucks();
  const [q, setQ] = useState('');
  const [kind, setKind] = useState('all');
  const [status, setStatus] = useState('all');
  const k = searchKey(q);
  const rows = all.filter((x) => (kind === 'all' || x.kind === kind) && (status === 'all' || x.stage === status)
    && (!k || [x.plate, x.mid, x.driver].some((s) => searchKey(s).includes(k))));
  return (
    <Card sx={{ p: { xs: 2, sm: 3 } }}>
      <Box sx={{ mb: 2 }}>
        <FilterBar
          query={q} onQuery={setQ} placeholder="Plate, manifest or driver" view={kind} onView={setKind} count={rows.length}
          views={[['all', 'All trucks'], ['Foreign', 'Foreign'], ['Inland', 'Inland']].map(([value, label]) => ({ value, label, count: all.filter((x) => value === 'all' || x.kind === value).length }))}
        >
          <FilterSelect label="Status" value={status} options={STATUS_OPTIONS} onChange={setStatus} />
        </FilterBar>
      </Box>
      <ResponsiveTable
        rowKey={(x) => x.key} rows={rows} onRowClick={(x) => open(x.mid)} empty={t('No truck matches these filters.')}
        columns={[
          {
            label: 'Truck', minWidth: 190,
            render: (x) => (
              <>
                <Plate>{x.plate}</Plate>
                <Stack direction="row" spacing={1} alignItems="center" sx={{ mt: 0.5 }}>
                  <Label color={x.kind === 'Foreign' ? 'info' : 'success'}>{t(x.kind === 'Foreign' ? 'Foreign · India' : 'Inland · BD')}</Label>
                  {x.vehicle && <Typography variant="caption" color="text.secondary">{x.vehicle}</Typography>}
                </Stack>
              </>
            ),
          },
          {
            label: 'Manifest', nowrap: true,
            render: (x) => <><Id>{x.mid}</Id>{x.boes.length > 0 && <Typography variant="caption" color="text.secondary" component="div">{x.boes[0]}{x.boes.length > 1 ? ` +${x.boes.length - 1}` : ''}</Typography>}</>,
          },
          // The same three stages the Status filter offers, so a filtered list explains itself (product owner, 2026-12-22).
          { label: 'Status', nowrap: true, sortValue: (x) => STAGE_ORDER[x.stage], render: (x) => <Label color={STAGE_COLOR[x.stage]}>{t(STAGE_LABEL[x.stage])}</Label> },
          { label: 'Last step', render: (x) => { const { Icon } = x.chip; return <Label startIcon={<Icon sx={{ fontSize: 16 }} />}>{t(x.chip.label)}</Label>; } },
          {
            label: 'Details', sortable: false,
            render: (x) => (
              <Box sx={{ display: 'grid', gridTemplateColumns: '1.5fr 1fr 1.15fr', columnGap: 1.5, minWidth: 294 }}>
                {x.facts.map(([label, value, href]) => (
                  <Box key={label} sx={{ minWidth: 0 }}>
                    <Typography variant="caption" color="text.secondary" component="div">{t(label)}</Typography>
                    {href ? <Link href={href} variant="body2" underline="hover" onClick={(e) => e.stopPropagation()} onKeyDown={(e) => e.stopPropagation()}>{value}</Link> : <Typography variant="body2">{value}</Typography>}
                  </Box>
                ))}
              </Box>
            ),
          },
        ]}
      />
    </Card>
  );
}

// ----- Bills, alerts, profile -----

export function CfBills() {
  const p = usePort();
  const { ain } = useCfManifests();
  const groups = {};
  p.state.bills.filter((b) => b.party === ain).forEach((b) => { (groups[billManifest(p, b) ?? '–'] ??= []).push(b); });
  return (
    <BillsPage
      views={['all', 'due', 'paid']} emptyDue="All paid" subjectOf={(b) => billSubject(p, b)} noteOf={billTime}
      groups={Object.entries(groups).map(([id, bills]) => ({ id, exporter: p.manifest(id)?.exporter, bills }))}
    />
  );
}

export function CfAlerts() {
  const p = usePort();
  const open = useOpenManifest();
  const { toast } = useShell();
  const { approve } = useCfManifests();
  const [pay, dialog] = usePay();
  const alerts = useAlerts();
  return (
    <>
      <AlertsPage
        alerts={alerts} readKey="cfAlertsRead" filters={ALERT_FILTERS}
        onOpen={(a) => { if (a.mid && p.manifest(a.mid)) open(a.mid); else if (a.bill) pay(a.bill); }}
        onAction={(a, k) => {
          if (k === 'approve') { approve(a.row); toast(`${a.row.id} ${tr('approved')}`); } else if (k === 'pay') pay(a.bill); else open(a.mid);
        }}
      />
      {dialog}
    </>
  );
}

export function CfProfile() {
  const t = useT();
  const { agency } = useCfManifests();
  const profile = agency.profile ?? { docs: [] };
  const licence = agency.licence ?? {};
  return (
    <ProfilePage name={agency.signer} role={`${agency.name} · ${t('Authorised signer')}`} phone={profile.phone} photoKey="cfProfilePhoto" notifyKey="cfNotifications">
      <PortalCard title="Agency">
        <ProfileRow first label="AIN">{agency.ain}</ProfileRow>
        <ProfileRow label="C&F licence">{licence.number ?? '–'}</ProfileRow>
        <ProfileRow label="Issued by">{licence.issuer ?? '–'}</ProfileRow>
        <ProfileRow label="Valid to">
          <Stack direction="row" spacing={1} alignItems="center" justifyContent="flex-end">
            <span>{licence.validTo ? formatDate(licence.validTo) : '–'}</span>
            {licence.status && <Label color={licence.status === 'Verified' ? 'success' : 'error'}>{t(licence.status)}</Label>}
          </Stack>
        </ProfileRow>
      </PortalCard>
      <PortalCard title="Documents">
        {profile.docs.length === 0 && <Nothing>No document on file.</Nothing>}
        {profile.docs.map((name, i) => (
          <ProfileRow key={name} first={!i} label={name === 'NID' && profile.nid ? `${t(name)} •••• ${profile.nid.slice(-4)}` : name} icon={<DescriptionRoundedIcon fontSize="small" />}>
            <Label color="success">{t('Verified')}</Label>
          </ProfileRow>
        ))}
      </PortalCard>
    </ProfilePage>
  );
}
