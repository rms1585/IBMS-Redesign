import { Box, Button, Card, Link, Stack, Typography } from '@mui/material';
import { Link as RouterLink } from 'react-router-dom';
import Label from '../../components/Label';
import FormDrawer from '../../components/FormDrawer';
import { formatBDT, formatDate, formatDateTime } from '../../demo/format';
import { tr } from '../../i18n/LanguageContext';

// Trucks: the foreign trucks that brought the goods across and the Bangladeshi trucks that took them out, as cards.
// Selecting a truck anywhere on the page opens the same card in a side panel.

function TruckBody({ truck }) {
  return (
    <Stack spacing={2}>
      {/* Identifiers are never cut, so the facts wrap as whole items rather than shrinking into columns. */}
      <Stack direction="row" flexWrap="wrap" columnGap={4} rowGap={1.5}>
        {truck.facts.map(([label, value]) => (
          <Box key={label}>
            <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>{tr(label)}</Typography>
            <Typography variant="body2" sx={{ fontWeight: 600, whiteSpace: 'nowrap' }}>{value ?? '–'}</Typography>
          </Box>
        ))}
      </Stack>
      <Box component="ol" sx={{ listStyle: 'none', m: 0, p: 0, display: 'grid', gap: 1, gridTemplateColumns: 'repeat(auto-fill, minmax(120px, 1fr))' }}>
        {truck.steps.map(([label, at]) => (
          <Box component="li" key={label} sx={{ pl: 1.25, borderLeft: 3, borderColor: at ? 'primary.main' : 'divider' }}>
            <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>{tr(label)}</Typography>
            <Typography variant="body2" sx={{ fontWeight: 600 }} color={at ? 'text.primary' : 'text.disabled'}>{at ? formatDateTime(at) : tr('Not yet')}</Typography>
          </Box>
        ))}
      </Box>
      <Box>
        <Typography variant="body2">{truck.carried}</Typography>
        {truck.note && <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>{truck.note}</Typography>}
        {truck.chargeTotal != null && (
          <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>
            {tr('Truck charges')}: {formatBDT(truck.chargeTotal)} {tr('on')} {truck.chargeBills.join(', ')}
          </Typography>
        )}
      </Box>
      {truck.alsoCarries.length > 0 && (
        <Typography variant="body2">
          {tr('Also carries')}{' '}
          {truck.alsoCarries.map((id, i) => (
            <span key={id}>{i > 0 && ', '}<Link component={RouterLink} to={`/manifests/${encodeURIComponent(id)}`}>{id}</Link></span>
          ))}
        </Typography>
      )}
    </Stack>
  );
}

function TruckLabels({ truck }) {
  return (
    <>
      <Label color={truck.kind === 'foreign' ? 'warning' : 'success'}>{tr(truck.type)}</Label>
      <Label color={truck.status.word === 'Left' ? 'default' : 'info'}>{tr(truck.status.word)}{truck.status.at ? ` ${formatDate(truck.status.at)}` : ''}</Label>
    </>
  );
}

function TruckHead({ truck }) {
  return (
    <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" useFlexGap>
      <Typography variant="h6" sx={{ whiteSpace: 'nowrap' }}>{truck.plate}</Typography>
      <TruckLabels truck={truck} />
    </Stack>
  );
}

function TruckCard({ truck, onTruck }) {
  return (
    <Card variant="outlined" sx={{ p: 2.5 }}>
      <Stack spacing={2}>
        <TruckHead truck={truck} />
        <TruckBody truck={truck} />
        <Box><Button size="small" color="inherit" onClick={() => onTruck(truck.plate)} className="no-print">{tr('Open the truck view')}</Button></Box>
      </Stack>
    </Card>
  );
}

function TruckGroup({ title, note, trucks, onTruck, empty }) {
  return (
    <Box>
      <Stack direction="row" spacing={1} alignItems="center"><Typography variant="subtitle1">{tr(title)}</Typography><Label>{trucks.length}</Label></Stack>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5 }}>{tr(note)}</Typography>
      {trucks.length === 0 ? <Typography variant="body2" color="text.secondary">{tr(empty)}</Typography> : (
        <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr', lg: '1fr 1fr' } }}>
          {trucks.map((x) => <TruckCard key={x.key} truck={x} onTruck={onTruck} />)}
        </Box>
      )}
    </Box>
  );
}

export default function TrucksTab({ view, onTruck }) {
  return (
    <Card sx={{ p: { xs: 2, sm: 3 } }}>
      <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 2 }}>
        <Typography variant="h6">{tr('Trucks')}</Typography>
        <Label>{view.foreign.length + view.local.length}</Label>
      </Stack>
      <Stack spacing={4}>
        <TruckGroup title="Foreign trucks" note="Brought the goods across the border" trucks={view.foreign} onTruck={onTruck} empty="No foreign truck yet." />
        <TruckGroup title="Bangladeshi trucks" note="Took the goods out of the port" trucks={view.local} onTruck={onTruck} empty="No Bangladeshi truck has loaded yet." />
      </Stack>
    </Card>
  );
}

// The truck view: the same truck card in the app's standard side panel.
export function TruckDrawer({ truck, onClose }) {
  return (
    <FormDrawer
      open={Boolean(truck)}
      onClose={onClose}
      title={truck?.plate ?? ''}
      tag={truck && <TruckLabels truck={truck} />}
      actions={<Button variant="outlined" color="inherit" onClick={onClose}>{tr('Close')}</Button>}
    >
      {truck && <TruckBody truck={truck} />}
    </FormDrawer>
  );
}
