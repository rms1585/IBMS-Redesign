import { Box, Stack, Typography } from '@mui/material';
import { alpha, useTheme } from '@mui/material/styles';
import { SectionCard } from '../../components/common';
import { PeopleAltRoundedIcon } from '../../components/icons';
import Label from '../../components/Label';
import { EXPORT_STAGES, IMPORT_STAGES } from '../../data/portOperations';
import { formatBDT, formatCount, formatMinutes } from '../../demo/format';
import { ResponsiveTable, StatusPill } from '../../demo/ui';
import { useT } from '../../i18n/LanguageContext';
import { changeText, fill, JOURNEYS, PERIODS, slowestStage } from './journeys';

const SLOW_MIN = 5;

// "Every journey", as in the wireframe: one row per journey with in, out, in port now, time through the port
// with its slowest stage, and revenue, against the comparison named once in the subheader (audit H3, H4).
// A row opens its journey; the port's totals sit under the table.
// `fill` (TV screen): the card takes its grid cell's height and the rows share it, so it lines up with the charts.
export default function JourneyTable({ port, period, onOpen, fill: fillHeight = false }) {
  const t = useT();
  const rows = journeyRows(port, period, t);
  const p = port.periods[period];
  const columns = [
    { label: 'Journey', minWidth: 120, render: (r) => <JourneyName journey={r.journey} Icon={r.Icon} label={r.label} unit={r.unit} /> },
    { label: 'In', align: 'right', nowrap: false, minWidth: 110, render: (r) => <Figure value={r.in} change={r.inChange} note={r.inNote} /> },
    { label: 'Out', align: 'right', nowrap: false, minWidth: 110, render: (r) => <Figure value={r.out} change={r.outChange} note={r.outNote} /> },
    { label: 'In port now', align: 'right', nowrap: false, minWidth: 100, render: (r) => <Figure value={r.now} note={r.nowNote} /> },
    { label: 'Time through the port', minWidth: 190, render: (r) => <TimeCell time={r.time} slow={r.slow} /> },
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
      {/* Below about 1,100px the table keeps its columns and scrolls sideways rather than squeezing each note
          onto three lines (the app's rule for wide tables, product owner 2026-12-01). */}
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
      in: p.fIn + p.lIn, inChange: changeText(p.fIn + p.lIn, p.prev.fIn + p.prev.lIn), inNote: fill(t('{f} foreign · {l} local'), { f: formatCount(p.fIn), l: formatCount(p.lIn) }),
      out: p.fOut + p.lOut, outChange: changeText(p.fOut + p.lOut, p.prev.fOut + p.prev.lOut), outNote: fill(t('{f} foreign · {l} local'), { f: formatCount(p.fOut), l: formatCount(p.lOut) }),
      now: live.inPortImport, nowNote: fill(t('{n} queued at gate, holding'), { n: live.queuedGateAndHolding }),
      time: { mins: p.importMinutes, usual: usual.importMinutes, note: 'entry to exit, usual {usual}' },
      slow: slowestStage(p.importStages, IMPORT_STAGES, usual.importStages),
      rev: p.impRev, revPrev: p.prev.impRev,
    },
    {
      id: 'exp', journey: 'exp', label: 'Export', unit: 'trucks',
      in: p.xIn, inChange: changeText(p.xIn, p.prev.xIn), inNote: t('loaded, at the inland gate'),
      out: p.xOut, outChange: changeText(p.xOut, p.prev.xOut), outNote: fill(t('across · {n} back empty'), { n: formatCount(p.xDone) }),
      now: live.inPortExport, nowNote: fill(t('{n} more across the border'), { n: live.exportAcross }),
      time: { mins: p.exportMinutes, usual: usual.exportMinutes, note: 'gate to across, usual {usual}' },
      slow: slowestStage(p.exportStages, EXPORT_STAGES, usual.exportStages),
      rev: p.expRev, revPrev: p.prev.expRev,
    },
  ];
  if (port.hasPax) {
    const online = Math.round(p.paxOut * (port.paxOnline ?? 0));
    rows.push({
      id: 'pax', journey: 'pax', label: 'Passengers', unit: 'people', Icon: PeopleAltRoundedIcon,
      in: p.paxIn, inChange: changeText(p.paxIn, p.prev.paxIn), inNote: t('checked at BLPA point'),
      out: p.paxOut, outChange: changeText(p.paxOut, p.prev.paxOut), outNote: online ? fill(t('{n} bought online'), { n: formatCount(online) }) : t('all paid at the counter'),
      now: null, nowNote: t('not counted'),
      rev: p.paxRev, revPrev: p.prev.paxRev,
    });
  }
  if (port.hasBus) {
    const busOut = Math.max(0, p.bus - live.busesInTerminal);
    rows.push({
      id: 'bus', journey: 'pax', label: 'Buses', unit: 'vehicles',
      in: p.bus, inChange: changeText(p.bus, p.prev.bus), inNote: t('at the bus terminal'),
      out: busOut, outNote: t('paid and left'),
      now: live.busesInTerminal, nowNote: fill(t('{n} not yet paid'), { n: live.busesUnpaid }),
      rev: p.busRev, revPrev: p.prev.busRev,
    });
  }
  if (port.hasRail) {
    rows.push({
      id: 'rail', journey: 'rail', label: 'Rail', unit: 'wagons',
      in: p.wagons, inChange: changeText(p.wagons, p.prev.wagons), inNote: fill(t(p.wagons > 25 ? '{n} trains' : '{n} train'), { n: Math.max(1, Math.round(p.wagons / 25)) }),
      out: Math.max(0, p.wagons - live.wagonsInSiding + 2), outNote: t('empty, handed back'),
      now: live.wagonsInSiding, nowNote: fill(t('{n} vehicles waiting'), { n: live.railVehiclesWaiting }),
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

// A figure with its change against the comparison, and a line under it.
function Figure({ value, change, note }) {
  const t = useT();
  return (
    <Box>
      <Stack direction="row" alignItems="baseline" justifyContent="flex-end" gap={0.75} sx={{ whiteSpace: 'nowrap' }}>
        <Typography variant="subtitle1" component="span" sx={{ fontWeight: 600, fontVariantNumeric: 'tabular-nums' }}>{value == null ? '–' : formatCount(value)}</Typography>
        {change && <Typography variant="caption" color="text.secondary">{t(change)}</Typography>}
      </Stack>
      {note && <Typography variant="caption" color="text.secondary" component="p">{note}</Typography>}
    </Box>
  );
}

// Time through the port, with a bar against usual (the tick marks the usual time), and the stage running
// furthest over usual (the wireframe's "Slowest stage").
function TimeCell({ time, slow }) {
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
      <Typography variant="caption" color="text.secondary" component="p">{fill(t(time.note), { usual: formatMinutes(time.usual) })}</Typography>
      <Typography variant="caption" color="text.secondary" component="p">
        {slow
          ? <>{t('Slowest:')} <Box component="span" sx={{ color: 'text.primary', fontWeight: 600 }}>{t(slow.name)}</Box>, {fill(t('{mins} min, +{over} over usual'), { mins: slow.mins, over: slow.over })}</>
          : t('Every stage about usual')}
      </Typography>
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
