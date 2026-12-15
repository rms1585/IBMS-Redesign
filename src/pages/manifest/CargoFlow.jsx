import { Box, ButtonBase, Card, Stack, Typography } from '@mui/material';
import Label from '../../components/Label';
import { CheckCircleRoundedIcon, ChevronRightRoundedIcon } from '../../components/icons';
import { formatDateTime, formatKg } from '../../demo/format';
import { tr } from '../../i18n/LanguageContext';

// Cargo flow: each line from the truck it came on, through the shed or straight onto another truck, to Customs and
// out on the trucks it left on. Five columns on a wide screen; each line stacks its steps on a narrow one.

const COLUMNS = ['Cargo line', 'Came on', 'In the port', 'Customs', 'Left on'];
const GRID = { display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr', lg: 'minmax(180px,1.1fr) minmax(150px,0.9fr) minmax(180px,1.2fr) minmax(160px,1fr) minmax(190px,1.1fr)' } };

// A truck plate as a small button that opens the truck; the border colour says foreign (red) or Bangladeshi (green).
export function TruckChip({ plate, kg, foreign, onClick }) {
  return (
    <ButtonBase
      onClick={() => onClick(plate)}
      sx={{
        // Plates are never cut (Annex 24.6), so the weight goes under the plate rather than beside it.
        display: 'flex', flexDirection: 'column', alignItems: 'flex-start', width: 'fit-content', maxWidth: '100%', px: 1.25, py: 0.75, borderRadius: 1, border: 1.5,
        borderColor: foreign ? 'warning.main' : 'success.main', typography: 'body2', textAlign: 'left',
        '&:hover': { bgcolor: 'action.hover' }, '&:focus-visible': { outline: 2, outlineStyle: 'solid', outlineColor: 'primary.main', outlineOffset: 2 },
      }}
      aria-label={`${tr('Open truck')} ${plate}`}
    >
      <Box component="span" sx={{ fontWeight: 700, whiteSpace: 'nowrap' }}>{plate}</Box>
      {kg != null && <Box component="span" sx={{ color: 'text.secondary', typography: 'caption', whiteSpace: 'nowrap' }}>{formatKg(kg)}</Box>}
    </ButtonBase>
  );
}

// The column heading, shown above the row on a narrow screen where the header row is hidden.
function Cell({ label, children }) {
  return (
    <Box sx={{ minWidth: 0 }}>
      <Typography variant="caption" color="text.secondary" sx={{ display: { xs: 'block', lg: 'none' }, mb: 0.5 }}>{tr(label)}</Typography>
      {children}
    </Box>
  );
}

function FlowRow({ row, onTruck }) {
  const { line, inPort, boe, left, outcome } = row;
  return (
    <Card variant="outlined" sx={{ p: 2, ...GRID, alignItems: 'start' }}>
      <Cell label="Cargo line">
        <Typography variant="subtitle2">{tr('Line')} {line.no} · {line.goods}</Typography>
        <Typography variant="body2" color="text.secondary">{formatKg(line.declaredKg)} · {line.packages} {tr('packages')}</Typography>
        <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.5 }}>{row.importer} · {row.agency}</Typography>
      </Cell>
      <Cell label="Came on">
        {row.cameOn ? <TruckChip plate={row.cameOn.plate} kg={row.cameOn.kg} foreign onClick={onTruck} /> : <Typography variant="body2" color="text.secondary">{tr('No truck yet')}</Typography>}
      </Cell>
      <Cell label="In the port">
        <Typography variant="subtitle2">{tr(inPort.title)}</Typography>
        <Typography variant="body2" color="text.secondary">{inPort.text}</Typography>
        {inPort.at && <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>{tr(inPort.kind === 'transfer' ? 'Moved' : 'Received')} {formatDateTime(inPort.at)}</Typography>}
        {inPort.moved && <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.5 }}>{tr('Moved')} {formatDateTime(inPort.moved.at)} {tr('by')} {inPort.moved.by}: {inPort.moved.why}</Typography>}
      </Cell>
      <Cell label="Customs">
        {boe ? (
          <>
            <Typography variant="body2" sx={{ fontWeight: 600, whiteSpace: 'nowrap' }}>{boe.label}</Typography>
            <Box sx={{ mt: 0.5 }}>{boe.released ? <Label color="success" startIcon={<CheckCircleRoundedIcon />}>{tr('Released')}</Label> : <Label color="warning">{tr('Awaiting Customs')}</Label>}</Box>
            {boe.released && <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.25 }}>{formatDateTime(boe.released)}</Typography>}
          </>
        ) : <Typography variant="body2" color="text.secondary">{tr('No Bill of Entry yet')}</Typography>}
      </Cell>
      <Cell label="Left on">
        <Stack spacing={0.75}>
          {left.map((x) => <TruckChip key={x.plate} plate={x.plate} kg={x.kg} onClick={onTruck} />)}
          {outcome.done
            ? <Typography variant="caption" color="success.text">{tr('All out, last')} {formatDateTime(outcome.lastOut)}</Typography>
            : <Typography variant="caption" color="text.secondary">{formatKg(outcome.kg)} {tr('still in the port')}</Typography>}
        </Stack>
      </Cell>
    </Card>
  );
}

export default function CargoFlow({ view, onTruck }) {
  return (
    <Card sx={{ p: { xs: 2, sm: 3 } }}>
      <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 1 }}>
        <Typography variant="h6">{tr('Cargo flow')}</Typography>
        <Label>{view.cargo.length} {tr(view.cargo.length === 1 ? 'line' : 'lines')}</Label>
      </Stack>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 2, maxWidth: 900 }}>
        {tr('Each line from the truck it came on, to the shed or another truck, to the truck it left on. The Bill of Entry that claimed the line links it to the clearance side.')}
      </Typography>
      <Stack direction="row" spacing={2} flexWrap="wrap" useFlexGap sx={{ mb: 2 }}>
        <Typography variant="caption" color="text.secondary"><Box component="span" sx={{ display: 'inline-block', width: 12, height: 12, border: 1.5, borderColor: 'warning.main', borderRadius: 0.5, mr: 0.75, verticalAlign: 'middle' }} />{tr('Foreign truck (crossed the border)')}</Typography>
        <Typography variant="caption" color="text.secondary"><Box component="span" sx={{ display: 'inline-block', width: 12, height: 12, border: 1.5, borderColor: 'success.main', borderRadius: 0.5, mr: 0.75, verticalAlign: 'middle' }} />{tr('Bangladeshi truck')}</Typography>
        <Typography variant="caption" color="text.secondary"><ChevronRightRoundedIcon sx={{ fontSize: 14, verticalAlign: 'middle' }} />{tr('Select a truck to open it')}</Typography>
      </Stack>
      <Box sx={{ ...GRID, display: { xs: 'none', lg: 'grid' }, px: 2, pb: 1 }}>
        {COLUMNS.map((c) => <Typography key={c} variant="subtitle2" color="text.secondary">{tr(c)}</Typography>)}
      </Box>
      <Stack spacing={1.5}>
        {view.cargo.map((row) => <FlowRow key={row.line.id} row={row} onTruck={onTruck} />)}
      </Stack>
    </Card>
  );
}
