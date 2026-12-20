import { useState } from 'react';
import { Alert, AlertTitle, Box, Button, Card, Dialog, DialogActions, DialogContent, DialogContentText, DialogTitle, IconButton, ListItemIcon, ListItemText, Menu, MenuItem, Stack, Typography } from '@mui/material';
import { useParams } from 'react-router-dom';
import { PageHeader } from '../../components/common';
import { CancelRoundedIcon, LockOutlinedIcon, MoreVertRoundedIcon, PeopleAltRoundedIcon, PhoneRoundedIcon, SyncAltRoundedIcon } from '../../components/icons';
import Label from '../../components/Label';
import { agencyName, agencyOf, importerName, usePort, useStoredState } from '../../demo/PortStore';
import { formatDate, formatDateTime, formatKg } from '../../demo/format';
import { Fact, Facts } from '../../demo/ui';
import { tr, useT } from '../../i18n/LanguageContext';
import { useShell } from '../../mobile/CfMobile';
import { AgencyAvatar, AssignSheet, importerBillSubject, unitLines, unitRules, unitStatus, unitTitle, useImporter } from '../../mobile/ImporterMobile';
import { downloadRecord, withSeedDocs } from '../CfExtras';
import { BangladeshiTrucks, INITIAL_BD, IndianTrucks, routeOf } from '../CfTrucks';
import { importerBillNote } from './ImporterPortal';
import { BillingCard, DocumentsCard, RouteTags } from './shared';

const NO_DOCS = [];

// One Bill of Entry with the C&F agent in charge of it.
function UnitCard({ r, u, onAssign, onManage }) {
  const t = useT();
  const p = usePort();
  const rules = unitRules(r, u);
  const licence = u.agency && p.licenceProblem(u.agency);
  const phone = agencyOf(u.agency)?.profile?.phone;
  return (
    <Box sx={{ border: 1, borderRadius: 1.5, p: 2, display: 'flex', flexDirection: 'column', borderColor: licence && !rules.locked ? 'error.main' : 'divider' }}>
      <Stack direction="row" justifyContent="space-between" alignItems="flex-start" spacing={1}>
        <Box sx={{ minWidth: 0 }}>
          <Typography variant="caption" color="text.secondary" component="div">{unitTitle(u)} · {unitLines(u)}</Typography>
          <Typography variant="subtitle2">{u.lines.map((l) => l.goods).join(', ')}</Typography>
        </Box>
        {unitStatus(p, r, u)}
      </Stack>
      <Box sx={{ mt: 2, mb: 2, flex: 1 }}>
        <Facts cols={2}>
          <Fact label="Declared weight">{formatKg(u.kg)}</Fact>
          <Fact label="Packages">{u.lines.reduce((sum, l) => sum + l.packages, 0).toLocaleString('en-US')}</Fact>
        </Facts>
      </Box>
      <Stack direction="row" spacing={1.25} alignItems="center" sx={{ pt: 1.5, minHeight: 53, borderTop: '1px dashed', borderColor: 'divider' }}>
        {u.agency ? (
          <>
            <AgencyAvatar ain={u.agency} />
            <Box sx={{ minWidth: 0, flex: 1 }}>
              <Typography variant="subtitle2" noWrap>{agencyName(u.agency)}</Typography>
              <Typography variant="caption" color={licence ? 'error.main' : 'text.secondary'} component="div">{licence ? t('Licence problem. Choose another agent.') : `AIN ${u.agency}${phone ? ` · ${phone}` : ''}`}</Typography>
            </Box>
            {phone && <IconButton component="a" href={`tel:${phone.replace(/[^\d+]/g, '')}`} aria-label={t('Call the agent')} color="primary"><PhoneRoundedIcon fontSize="small" /></IconButton>}
            {!rules.locked && <IconButton aria-label={t('Manage the agent')} aria-haspopup="menu" onClick={(e) => onManage(u, e.currentTarget)}><MoreVertRoundedIcon fontSize="small" /></IconButton>}
          </>
        ) : (
          <>
            <Typography variant="body2" color="text.secondary" sx={{ flex: 1 }}>{t('No C&F agent yet')}</Typography>
            <Button size="small" variant="contained" onClick={onAssign}>{t('Assign agent')}</Button>
          </>
        )}
      </Stack>
    </Box>
  );
}

// What the importer may do with an agent it assigned; a choice that is not allowed stays in the list and says why.
function ManageMenu({ r, target, onClose, onChange, onApplyMore, onRemove }) {
  const t = useT();
  const { u, anchor } = target ?? {};
  const rules = u ? unitRules(r, u) : {};
  const more = u && r.units.some((x) => x.agency !== u.agency && !unitRules(r, x).locked);
  const items = [
    { key: 'change', Icon: SyncAltRoundedIcon, title: 'Change agent', sub: 'Pick another agency for this Bill of Entry', run: onChange },
    more && { key: 'more', Icon: PeopleAltRoundedIcon, title: 'Apply to other Bills of Entry', sub: 'Give this agent more of your Bills of Entry', run: onApplyMore },
    { key: 'remove', Icon: CancelRoundedIcon, title: 'Remove agent', sub: rules.canRemove ? 'The Bill of Entry goes back to no agent' : rules.removeWhy, run: onRemove, disabled: !rules.canRemove, color: 'error.main' },
  ].filter(Boolean);
  return (
    <Menu anchorEl={anchor} open={Boolean(u)} onClose={onClose} anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }} transformOrigin={{ vertical: 'top', horizontal: 'right' }}>
      {u && items.map(({ key, Icon, title, sub, run, disabled, color }) => (
        <MenuItem key={key} disabled={disabled} onClick={() => { run(u); onClose(); }} sx={{ maxWidth: 360, whiteSpace: 'normal', color }}>
          <ListItemIcon sx={{ color: 'inherit' }}><Icon fontSize="small" /></ListItemIcon>
          <ListItemText primary={t(title)} secondary={t(sub)} />
        </MenuItem>
      ))}
    </Menu>
  );
}

// One manifest for the importer, in the phone app's order. It assigns the C&F agent and pays; everything else is to read.
export default function ImporterManifest() {
  const t = useT();
  const p = usePort();
  const { manifestId } = useParams();
  const { toast } = useShell();
  const d = useImporter();
  const [bdAll] = useStoredState('cfBangladeshiTrucks', INITIAL_BD);
  const [docs] = useStoredState('cfDocuments', NO_DOCS);
  const [assign, setAssign] = useState(null);
  const [managing, setManaging] = useState(null);
  const [removing, setRemoving] = useState(null);
  const id = decodeURIComponent(manifestId);
  const r = d.rows.find((x) => x.m.id === id);
  const trail = [{ name: 'Importer portal', href: '/trader-portal' }, { name: 'Manifests', href: '/trader-portal/manifests' }, { name: id }];
  if (!r) {
    return (
      <>
        <PageHeader title={t('Manifest')} links={trail} />
        <Alert severity="info">{t('This manifest is not yours, or it is no longer in IBMS.')}</Alert>
      </>
    );
  }
  const { m, units } = r;
  const assigned = units.some((u) => u.agency);
  const changeable = units.filter((u) => !unitRules(r, u).locked);
  const sharesTruck = m.lines.some((l) => l.importer !== d.bin);
  const myLines = units.flatMap((u) => u.lines);
  const routes = [...new Set(myLines.map((l) => routeOf(l, r.v)))].sort().reverse().slice(0, 1);
  const myDocs = withSeedDocs(docs).filter((x) => x.mid === m.id).sort((a, b) => (a.at < b.at ? 1 : -1));
  const viewOnly = !r.missing || r.done;
  const hold = !r.done && r.holds[0];
  const download = () => downloadRecord(m, myLines, p.state.visits.filter((v) => v.manifests.includes(m.id)), p.state.boes.filter((b) => b.manifest === m.id && b.importer === d.bin), p.state.events.filter((e) => e.record === m.id));
  return (
    <>
      <PageHeader
        title={m.id} links={trail}
        action={(
          <Stack direction="row" spacing={1.5} alignItems="center">
            {viewOnly && <Label startIcon={<LockOutlinedIcon sx={{ fontSize: 16 }} />}>{t('View only')}</Label>}
            <Button variant="outlined" color="inherit" onClick={download}>{t('Download the record')}</Button>
          </Stack>
        )}
      />
      <Stack spacing={3}>
        {r.missing > 0 && !r.done && (
          <Alert severity="warning">
            <AlertTitle>{r.missing === units.length ? t('No C&F agent yet') : `${units.length - r.missing} ${t('of')} ${units.length} ${t('Bills of Entry have a C&F agent')}`}</AlertTitle>
            {t('Port work starts on each Bill of Entry once it has an agent.')}
          </Alert>
        )}
        {hold && (
          <Alert severity="error">
            <AlertTitle>{hold.body} {t('hold')}: {hold.reason}</AlertTitle>
            {t('Ask your C&F agent or Customs. BLPA cannot lift it.')}
          </Alert>
        )}

        <Card sx={{ p: 3 }}>
          <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" useFlexGap sx={{ mb: 2 }}>
            <Typography variant="h6" component="h2" sx={{ mr: 1 }}>{t('Manifest')}</Typography>
            <Label color="info">{t('Import')}</Label>
            {assigned && <RouteTags routes={routes} />}
            {r.done && <Label>{t('Completed')}</Label>}
          </Stack>
          <Facts cols={3}>
            <Fact label="Received from BNSW">{formatDateTime(m.receivedAt)}</Fact>
            <Fact label="Exporter">{m.exporter}</Fact>
            <Fact label="Alias">{m.alias}</Fact>
            <Fact label="Land port">{t('Benapole')}</Fact>
            <Fact label="Your declared weight">{formatKg(r.kg)}</Fact>
            {r.done && <Fact label="Completed">{formatDate(m.closedAt ?? r.v?.exitAt)}</Fact>}
          </Facts>
          {sharesTruck && <Typography variant="caption" color="text.secondary" component="div" sx={{ mt: 2 }}>{t("This manifest also carries other importers' goods. You see only your own.")}</Typography>}
        </Card>

        <Card sx={{ p: 3 }}>
          <Stack direction="row" alignItems="center" justifyContent="space-between" spacing={2} sx={{ mb: 2, minHeight: 36 }}>
            <Typography variant="h6" component="h2">{t('Bills of Entry')} · {units.length}</Typography>
            {changeable.length > 1 && <Button variant="outlined" onClick={() => setAssign({ keys: changeable.map((u) => u.key) })}>{t('Assign all to one')}</Button>}
          </Stack>
          <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: 'minmax(0, 1fr)', md: 'repeat(2, minmax(0, 1fr))' } }}>
            {units.map((u) => <UnitCard key={u.key} r={r} u={u} onAssign={() => setAssign({ keys: [u.key] })} onManage={(unit, anchor) => setManaging({ u: unit, anchor })} />)}
          </Box>
        </Card>

        {/* The port work shows once an agent has been assigned. */}
        {assigned && (
          <>
            <IndianTrucks m={m} readOnly />
            {(bdAll[m.id] ?? []).length > 0 && <BangladeshiTrucks m={m} readOnly />}
            <BillingCard bills={r.bills} subjectOf={(b) => importerBillSubject(p, b)} noteOf={importerBillNote} paidBy={importerName(d.bin)} />
            <DocumentsCard docs={myDocs} empty="Your C&F agent has not uploaded a document yet." note="Your C&F agent uploads the documents. You can view them here." />
          </>
        )}
      </Stack>

      <ManageMenu
        r={r} target={managing} onClose={() => setManaging(null)}
        onChange={(u) => setAssign({ keys: [u.key] })}
        onApplyMore={(u) => setAssign({ keys: changeable.map((x) => x.key), ain: u.agency })}
        onRemove={setRemoving}
      />
      <AssignSheet
        open={Boolean(assign)} onClose={() => setAssign(null)} r={r} initial={assign?.keys ?? []} presetAin={assign?.ain ?? ''}
        onSave={(keys, ain) => {
          p.assignLines(m.id, units.filter((u) => keys.includes(u.key)).flatMap((u) => u.lines.map((l) => l.id)), ain);
          toast(`${agencyName(ain)} ${tr('assigned to')} ${keys.length} ${tr(keys.length === 1 ? 'Bill of Entry' : 'Bills of Entry')}`);
          setAssign(null);
        }}
      />
      <Dialog open={Boolean(removing)} onClose={() => setRemoving(null)} maxWidth="xs" fullWidth>
        {removing && (
          <>
            <DialogTitle>{t('Remove')} {agencyName(removing.agency)}?</DialogTitle>
            <DialogContent>
              <DialogContentText variant="body2">
                {agencyName(removing.agency)} {t('loses access to')} {unitTitle(removing)} {t('at once, and the Bill of Entry it filed is withdrawn. Assign another agent so the work can go on.')}
              </DialogContentText>
            </DialogContent>
            <DialogActions>
              <Button variant="outlined" color="inherit" onClick={() => setRemoving(null)}>{t('Cancel')}</Button>
              <Button
                variant="contained" color="error"
                onClick={() => {
                  p.unassignLines(m.id, removing.lines.map((l) => l.id));
                  toast(`${agencyName(removing.agency)} ${tr('removed from')} ${unitTitle(removing)}`);
                  setRemoving(null);
                }}
              >
                {t('Remove agent')}
              </Button>
            </DialogActions>
          </>
        )}
      </Dialog>
    </>
  );
}
