import { useState } from 'react';
import { Alert, Box, Button, Card, Stack, Typography } from '@mui/material';
import { useNavigate } from 'react-router-dom';
import { KpiCard } from '../../components/common';
import { DescriptionRoundedIcon, HistoryRoundedIcon, PaymentsRoundedIcon } from '../../components/icons';
import Label from '../../components/Label';
import { agencyName, importerName, usePort, useStoredState } from '../../demo/PortStore';
import { formatBDT, formatBoe, formatDate, formatDateTime, searchKey } from '../../demo/format';
import { Id, QueueViewMenu, ResponsiveTable } from '../../demo/ui';
import { tr, useT } from '../../i18n/LanguageContext';
import { useShell } from '../../mobile/CfMobile';
import { AgencyAvatar, FindSheet, IMPORTER_ALERT_FILTERS, importerBillSubject, nowOf, useImporter, useImporterAlerts } from '../../mobile/ImporterMobile';
import { AlertsPage, BillsPage, CardLink, FilterBar, Nothing, PortalCard, PortalTabs, ProfilePage, ProfileRow, usePay, useReadAlerts } from './shared';

// The Importer portal on a desktop: the phone app's four tabs and profile, reading the same records through the same hooks.

const TABS = [['', 'Home'], ['manifests', 'Manifests'], ['bills', 'Bills'], ['alerts', 'Alerts']];
const NO_CASES = [];

const useOpenManifest = () => {
  const navigate = useNavigate();
  const { base } = useShell();
  return (id) => navigate(`${base}/manifests/${encodeURIComponent(id)}`);
};

export const importerBillNote = (b) => (b.status === 'Payment due' ? formatDateTime(b.raisedAt) : `${tr('Paid by')} ${b.paidBy ?? agencyName(b.party)}`);

export default function ImporterPortal() {
  const d = useImporter();
  const { unread } = useReadAlerts('impAlertsRead', useImporterAlerts(d));
  return <PortalTabs title="Importer portal" tabs={TABS} badges={{ alerts: unread }} person={d.session.name} company={`${importerName(d.bin)} · BIN ${d.bin}`} photoKey="impProfilePhoto" />;
}

// ----- Home and Manifests -----

const toneOf = (r) => (r.done ? 'default' : r.holds.length ? 'error' : r.missing ? 'warning' : r.released ? 'success' : 'info');

function ManifestTable({ rows, empty }) {
  const t = useT();
  const open = useOpenManifest();
  return (
    <ResponsiveTable
      rowKey={(r) => r.m.id} rows={rows} onRowClick={(r) => open(r.m.id)} empty={t(empty)}
      columns={[
        { label: 'Manifest', render: (r) => <><Id>{r.m.id}</Id><Typography variant="caption" color="text.secondary" component="div">{r.goods}</Typography></> },
        { label: 'Status', render: (r) => <Label color={toneOf(r)}>{t(nowOf(r).label)}</Label> },
        { label: 'Bills of Entry', render: (r) => r.units.length },
        { label: 'C&F agent', render: (r) => (r.agencies.length ? r.agencies.map(agencyName).join(', ') : '–') },
        { label: 'Exporter', priority: 'low', render: (r) => r.m.exporter },
        { label: 'Received', nowrap: true, sortValue: (r) => r.m.receivedAt, render: (r) => formatDate(r.m.receivedAt) },
        { label: 'Owed', align: 'right', sortValue: (r) => r.owed, render: (r) => (r.owed > 0 ? formatBDT(r.owed) : '–') },
      ]}
    />
  );
}

export function ImporterHome() {
  const t = useT();
  const navigate = useNavigate();
  const { base } = useShell();
  const open = useOpenManifest();
  const d = useImporter();
  const [tab, setTab] = useState(d.approval.length ? 'approval' : 'active');
  const views = [{ value: 'approval', label: 'Need approval', count: d.approval.length }, { value: 'active', label: 'Active manifests', count: d.active.length }];
  const holds = d.rows.filter((r) => !r.done && r.holds.length);
  return (
    <Stack spacing={3}>
      {holds.length > 0 && (
        <Stack spacing={1}>
          {holds.map((r) => (
            <Alert key={r.m.id} severity="error" action={<Button size="small" color="inherit" onClick={() => open(r.m.id)}>{t('View')}</Button>}>
              {r.holds[0].body} {t('hold on')} {r.m.id}: {r.holds[0].reason}
            </Alert>
          ))}
        </Stack>
      )}
      <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: 'repeat(2, minmax(0, 1fr))' }}>
        <KpiCard title="Total manifests" value={d.approval.length + d.active.length} caption={d.approval.length ? `${d.approval.length} ${t('need a C&F agent')}` : 'All have an agent'} icon={<DescriptionRoundedIcon />} onClick={() => navigate(`${base}/manifests`)} />
        <KpiCard title="Payment due" value={`BDT ${Math.round(d.owed).toLocaleString('en-US')}`} caption={d.dueBills.length ? `${d.dueBills.length} ${t(d.dueBills.length === 1 ? 'bill unpaid' : 'bills unpaid')}` : 'All paid'} icon={<PaymentsRoundedIcon />} color="error" onClick={() => navigate(`${base}/bills`)} />
      </Box>
      <PortalCard
        title={views.find((v) => v.value === tab).label}
        action={(
          <Stack direction="row" spacing={1} alignItems="center">
            <CardLink to={`${base}/manifests`}>View all</CardLink>
            <QueueViewMenu title="Show" value={tab} onChange={setTab} options={views} />
          </Stack>
        )}
      >
        <ManifestTable rows={tab === 'approval' ? d.approval : d.active} empty={tab === 'approval' ? 'Every manifest has a C&F agent.' : 'No manifest is being cleared right now.'} />
      </PortalCard>
    </Stack>
  );
}

export function ImporterManifests() {
  const t = useT();
  const p = usePort();
  const d = useImporter();
  const [tab, setTab] = useState('current');
  const [q, setQ] = useState('');
  const [finding, setFinding] = useState(false);
  const k = searchKey(q);
  const plates = (id) => p.state.visits.filter((v) => v.manifests.includes(id)).map((v) => v.plate);
  const match = (r) => !k || [r.m.id, r.m.alias, r.m.exporter, r.goods, ...r.units.map((u) => u.boe && formatBoe(u.boe)), ...plates(r.m.id)].some((x) => x && searchKey(x).includes(k));
  const rows = { current: [...d.approval, ...d.active].filter(match), history: d.history.filter(match) };
  const empty = q ? 'Nothing matches your search.' : tab === 'current' ? 'No current manifest.' : 'No finished manifest yet.';
  return (
    <Card sx={{ p: { xs: 2, sm: 3 } }}>
      <Box sx={{ mb: 2 }}>
        <FilterBar
          query={q} onQuery={setQ} placeholder="Manifest, Bill of Entry or plate" view={tab} onView={setTab} count={rows[tab].length}
          views={[{ value: 'current', label: 'Current', count: d.approval.length + d.active.length }, { value: 'history', label: 'History', count: d.history.length }]}
          action={<Button size="small" onClick={() => setFinding(true)}>{t("Can't find your manifest?")}</Button>}
        />
      </Box>
      <ManifestTable rows={rows[tab]} empty={empty} />
      <FindSheet open={finding} onClose={() => setFinding(false)} bin={d.bin} />
    </Card>
  );
}

// ----- Bills, alerts, profile -----

export function ImporterBills() {
  const p = usePort();
  const d = useImporter();
  return (
    <BillsPage
      views={['due', 'paid', 'all']} emptyDue="Nothing to pay. Every bill is paid." paidBy={importerName(d.bin)}
      subjectOf={(b) => importerBillSubject(p, b)} noteOf={importerBillNote}
      groups={d.rows.map((r) => ({ id: r.m.id, exporter: r.m.exporter, bills: r.bills }))}
    />
  );
}

export function ImporterAlerts() {
  const open = useOpenManifest();
  const d = useImporter();
  const alerts = useImporterAlerts(d);
  const [pay, dialog] = usePay(importerName(d.bin));
  return (
    <>
      <AlertsPage
        alerts={alerts} readKey="impAlertsRead" filters={IMPORTER_ALERT_FILTERS}
        onOpen={(a) => a.mid && open(a.mid)} onAction={(a, k) => (k === 'pay' ? pay(a.bill) : open(a.mid))}
      />
      {dialog}
    </>
  );
}

export function ImporterProfile() {
  const t = useT();
  const d = useImporter();
  const [cases] = useStoredState('importerCases', NO_CASES);
  const mine = cases.filter((c) => c.bin === d.bin);
  const agents = {};
  d.rows.filter((r) => !r.done).forEach((r) => r.units.forEach((u) => { if (u.agency) agents[u.agency] = (agents[u.agency] ?? 0) + 1; }));
  return (
    <ProfilePage name={d.session.name} role={`${importerName(d.bin)} · ${t('Importer')}`} phone={d.session.phone} photoKey="impProfilePhoto" notifyKey="impNotifications">
      <PortalCard title="Company">
        <ProfileRow first label="Company">{importerName(d.bin)}</ProfileRow>
        <ProfileRow label="BIN">{d.bin}</ProfileRow>
        <ProfileRow label="Username">{d.session.username}</ProfileRow>
      </PortalCard>
      <PortalCard title="Your C&F agents">
        {Object.keys(agents).length === 0 && <Nothing>No agent is working for you right now.</Nothing>}
        {Object.entries(agents).map(([ain, n], i) => (
          <ProfileRow key={ain} first={!i} label={`${agencyName(ain)} · AIN ${ain}`} icon={<AgencyAvatar ain={ain} size={32} />}>
            <Label>{n} {t(n === 1 ? 'Bill of Entry' : 'Bills of Entry')}</Label>
          </ProfileRow>
        ))}
      </PortalCard>
      {mine.length > 0 && (
        <PortalCard title="Cases with Customs">
          {mine.map((c, i) => (
            <ProfileRow key={c.id} first={!i} label={`${c.id} · ${c.mid} · ${t('BIN mismatch')} · ${formatDate(c.at)}`} icon={<HistoryRoundedIcon fontSize="small" />}>
              <Label color="warning">{t(c.status)}</Label>
            </ProfileRow>
          ))}
        </PortalCard>
      )}
    </ProfilePage>
  );
}
