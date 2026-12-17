import { Box, Stack, Typography } from '@mui/material';
import { alpha, useTheme } from '@mui/material/styles';
import { SectionCard } from '../../components/common';
import { PeopleAltRoundedIcon } from '../../components/icons';
import Label from '../../components/Label';
import { formatBDT, formatCount, formatMinutes } from '../../demo/format';
import { ResponsiveTable, StatusPill } from '../../demo/ui';
import { useT } from '../../i18n/LanguageContext';
import { changeText, fill, JOURNEYS, PERIODS } from './journeys';

const SLOW_MIN = 5;

// "Every journey", as in the wireframe: one row per journey with in, out, in port now, time through the port
// and revenue, against the comparison named once in the subheader (audit H3, H4).
// A row opens its journey; the port's totals sit under the table.
// `fill` (TV screen): the card takes its grid cell's height and the rows share it, so it lines up with the charts.
export default function JourneyTable({ port, period, onOpen, fill: fillHeight = false }) {
  const t = useT();
  const rows = journeyRows(port, period, t);
  const p = port.periods[period];
  const columns = [
    { label: 'Journey', minWidth: 120, render: (r) => <JourneyName journey={r.journey} Icon={r.Icon} label={r.label} unit={r.unit} /> },
    { label: 'In', align: 'right', nowrap: false, minWidth: 110, render: (r) => <Figure value={r.in} change={r.inChange} /> },
    { label: 'Out', align: 'right', nowrap: false, minWidth: 110, render: (r) => <Figure value={r.out} change={r.outChange} /> },
    { label: 'In port now', align: 'right', nowrap: false, minWidth: 100, render: (r) => <Figure value={r.now} /> },
    { label: 'Time through the port', minWidth: 190, render: (r) => <TimeCell time={r.time} /> },
    { label: 'Revenue, excl. VAT', align: 'right', minWidth: 180, render: (r) => <RevenueCell rev={r.rev} prev={r.revPrev} total={p.rev} /> },
  ];
  return (
    <SectionCard
      title="Every journey"
      subheader={`${t(PERIODS[period].name)}, ${t(PERIODS[period].comparison)}. ${t('Select a row to open that journey.')}`}
      action={<StatusPill word="Live" />}
      sx={fillHeight ? { height: '100%', display: 'flex', flexDirection: 'column' } : undefined}
      contentSx={{ px: 3, pb: 3, ...(fillHeight && { flex: 1, display: 'flex', flexDirection: 'column' }) }}
    >
      {/* Below about 1,100px the table keeps its columns and scrolls sideways rather than being
          squeezed (the app's rule for wide tables, product owner 2026-12-01). */}
      {/* The table is not the card's last item (the port totals follow), so it drops the negative bottom margin it
          takes when it closes a card; otherwise the totals strip covers the last row. */}
      <Box sx={{ '& > div': { overflowX: 'auto' }, '& > div:last-child': { mb: 0 }, '& table': { minWidth: 1040 }, ...(fillHeight && { flex: 1, display: 'flex', flexDirection: 'column', '& > div': { overflowX: 'auto', flex: 1 }, '& table': { minWidth: 1040, height: '100%' } }) }}>
        <ResponsiveTable columns={columns} rows={rows} rowKey={(r) => r.id} onRowClick={(r) => onOpen(r.journey)} />
      </Box>
      <PortTotals port={port} p={p} />
    </SectionCard>
  );
}

function journeyRows(port, period, t) {
  const p = port.periods[period];
  const { live, usual } = port;
  const rows = [
    {
      id: 'imp', journey: 'imp', label: 'Import', unit: 'trucks',
      in: p.fIn + p.lIn, inChange: changeText(p.fIn + p.lIn, p.prev.fIn + p.prev.lIn),
      out: p.fOut + p.lOut, outChange: changeText(p.fOut + p.lOut, p.prev.fOut + p.prev.lOut),
      now: live.inPortImport,
      time: { mins: p.importMinutes, usual: usual.importMinutes },
      rev: p.impRev, revPrev: p.prev.impRev,
    },
    {
      id: 'exp', journey: 'exp', label: 'Export', unit: 'trucks',
      in: p.xIn, inChange: changeText(p.xIn, p.prev.xIn),
      out: p.xOut, outChange: changeText(p.xOut, p.prev.xOut),
      now: live.inPortExport,
      time: { mins: p.exportMinutes, usual: usual.exportMinutes },
      rev: p.expRev, revPrev: p.prev.expRev,
    },
  ];
  if (port.hasPax) {
    rows.push({
      id: 'pax', journey: 'pax', label: 'Passengers', unit: 'people', Icon: PeopleAltRoundedIcon,
      in: p.paxIn, inChange: changeText(p.paxIn, p.prev.paxIn),
      out: p.paxOut, outChange: changeText(p.paxOut, p.prev.paxOut),
      now: null,
      rev: p.paxRev, revPrev: p.prev.paxRev,
    });
  }
  if (port.hasBus) {
    const busOut = Math.max(0, p.bus - live.busesInTerminal);
    rows.push({
      id: 'bus', journey: 'pax', label: 'Buses', unit: 'vehicles',
      in: p.bus, inChange: changeText(p.bus, p.prev.bus),
      out: busOut,
      now: live.busesInTerminal,
      rev: p.busRev, revPrev: p.prev.busRev,
    });
  }
  if (port.hasRail) {
    rows.push({
      id: 'rail', journey: 'rail', label: 'Rail', unit: 'wagons',
      in: p.wagons, inChange: changeText(p.wagons, p.prev.wagons),
      out: Math.max(0, p.wagons - live.wagonsInSiding + 2),
      now: live.wagonsInSiding,
      rev: p.railRev, revPrev: p.prev.railRev,
    });
  }
  return rows;
}

// Passengers and buses share a journey; the passenger row has its own icon, the bus row the journey's.
function JourneyName({ journey, Icon, label, unit }) {
  const t = useT();
  const theme = useTheme();
  const j = JOURNEYS[journey];
  const RowIcon = Icon ?? j.Icon;
  const tone = j.color === 'grey' ? { main: theme.palette.grey[500], dark: theme.palette.text.secondary } : theme.palette[j.color];
  return (
    <Stack direction="row" alignItems="center" gap={1.5}>
      <Box sx={{ width: 36, height: 36, borderRadius: 1.25, display: 'grid', placeItems: 'center', flexShrink: 0, bgcolor: alpha(tone.main, 0.12), color: theme.palette.mode === 'light' ? tone.dark : tone.light ?? tone.main }}>
        <RowIcon fontSize="small" />
      </Box>
      <Box>
        <Typography variant="subtitle2">{t(label)}</Typography>
        <Typography variant="caption" color="text.secondary">{t(unit)}</Typography>
      </Box>
    </Stack>
  );
}

// A figure with its change against the comparison.
function Figure({ value, change }) {
  const t = useT();
  return (
    <Stack direction="row" alignItems="baseline" justifyContent="flex-end" gap={0.75} sx={{ whiteSpace: 'nowrap' }}>
      <Typography variant="subtitle1" component="span" sx={{ fontWeight: 600, fontVariantNumeric: 'tabular-nums' }}>{value == null ? '–' : formatCount(value)}</Typography>
      {change && <Typography variant="caption" color="text.secondary">{t(change)}</Typography>}
    </Stack>
  );
}

// Time through the port, with a bar against usual (the tick marks the usual time).
function TimeCell({ time }) {
  const t = useT();
  const theme = useTheme();
  if (!time) return <Typography variant="body2" color="text.secondary">{t('not timed')}</Typography>;
  const over = time.mins - time.usual;
  const late = over >= SLOW_MIN;
  const scale = time.usual * 1.5;
  return (
    <Box>
      <Stack direction="row" alignItems="center" gap={1} sx={{ whiteSpace: 'nowrap' }}>
        <Typography variant="subtitle1" component="span" sx={{ fontWeight: 600 }}>{formatMinutes(time.mins)}</Typography>
        {late && <Label color="warning">{fill(t('+{n} min'), { n: over })}</Label>}
      </Stack>
      <Box aria-hidden sx={{ position: 'relative', height: 6, my: 0.75, borderRadius: 3, bgcolor: 'background.neutral' }}>
        <Box sx={{ width: `${Math.min(100, (time.mins / scale) * 100)}%`, height: '100%', borderRadius: 3, bgcolor: late ? 'warning.main' : 'primary.main' }} />
        <Box sx={{ position: 'absolute', top: -3, bottom: -3, left: `${(time.usual / scale) * 100}%`, width: 2, bgcolor: theme.palette.text.primary }} />
      </Box>
    </Box>
  );
}

function RevenueCell({ rev, prev, total }) {
  const t = useT();
  const share = total ? Math.round((rev / total) * 100) : 0;
  const change = changeText(rev, prev);
  return (
    <Box>
      <Stack direction="row" alignItems="baseline" justifyContent="flex-end" gap={0.75} sx={{ whiteSpace: 'nowrap' }}>
        <Typography variant="subtitle2" component="span" sx={{ fontVariantNumeric: 'tabular-nums' }}>{formatBDT(rev)}</Typography>
        {change && <Typography variant="caption" color="text.secondary">{t(change)}</Typography>}
      </Stack>
      <Box aria-hidden sx={{ height: 4, my: 0.75, ml: 'auto', width: 120, borderRadius: 2, bgcolor: 'background.neutral' }}>
        <Box sx={{ width: `${share}%`, height: '100%', borderRadius: 2, bgcolor: 'primary.main' }} />
      </Box>
      <Typography variant="caption" color="text.secondary">{fill(t('{n}% of port revenue'), { n: share })}</Typography>
    </Box>
  );
}

// The port's totals for the period, under the table.
function PortTotals({ port, p }) {
  const t = useT();
  const items = [
    [formatCount(p.E), t('trucks in'), changeText(p.E, p.prev.E)],
    [formatCount(p.L), t('trucks out'), changeText(p.L, p.prev.L)],
    [formatCount(port.live.inPort), t('trucks in port now')],
  ];
  return (
    <Stack direction="row" alignItems="center" flexWrap="wrap" columnGap={4} rowGap={1.5} sx={{ mx: -3, mb: -3, px: 3, py: 2, bgcolor: 'background.neutral', borderRadius: '0 0 16px 16px' }}>
      <Box sx={{ mr: 'auto' }}>
        <Typography variant="subtitle2">{t('Port')}</Typography>
        <Typography variant="caption" color="text.secondary">{t('all journeys')}</Typography>
      </Box>
      {items.map(([value, label, change]) => (
        <Stack key={label} direction="row" alignItems="baseline" gap={0.75}>
          <Typography variant="h6" component="span">{value}</Typography>
          <Typography variant="body2" color="text.secondary">{label}{change ? ` · ${t(change)}` : ''}</Typography>
        </Stack>
      ))}
      <Box sx={{ textAlign: 'right' }}>
        <Stack direction="row" alignItems="baseline" gap={0.75} justifyContent="flex-end">
          <Typography variant="h6" component="span">{formatBDT(p.rev)}</Typography>
          <Typography variant="body2" color="text.secondary">{t(changeText(p.rev, p.prev.rev) ?? '')}</Typography>
        </Stack>
        <Typography variant="caption" color="text.secondary">{fill(t('+ {vat} VAT for govt'), { vat: formatBDT(p.vat) })}</Typography>
      </Box>
    </Stack>
  );
}
