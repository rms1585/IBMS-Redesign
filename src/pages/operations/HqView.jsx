import { useMemo } from 'react';
import { Box, Grid2 as Grid, Stack, Typography } from '@mui/material';
import { alpha, useTheme } from '@mui/material/styles';
import { BarChart } from '@mui/x-charts/BarChart';
import { SectionCard } from '../../components/common';
import { clockLabel, PILOT_PORTS, portOperations } from '../../data/portOperations';
import { formatBDT, formatCount, formatMinutes } from '../../demo/format';
import { useT } from '../../i18n/LanguageContext';
import { fill } from './journeys';
import StatCard from './StatCard';
import UsualBar from './UsualBar';
import { StatRow, useAgainstUsual, useCompare } from './viewParts';

const VAT = 0.15;
const reduceMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
const sum = (rows, pick) => rows.reduce((s, r) => s + pick(r), 0);

// HQ management, across every pilot port: the headline figures added up, each port ranked on revenue, trucks,
// passengers and time in port (selecting a port opens it), and the last 7 days plus today as trends.
export default function HqView({ period, now, onOpenPort }) {
  const t = useT();
  const theme = useTheme();
  const compare = useCompare();
  const againstUsual = useAgainstUsual();
  // Like the single-port view, the figures are worked out again each minute, not on every tick of the clock.
  const minute = clockLabel(now);
  const ports = useMemo(() => PILOT_PORTS.map((pp) => portOperations(pp.code, now)), [minute]);
  const rows = ports.map((port) => ({ port, p: port.periods[period] }));
  const cur = (pick) => sum(rows, (r) => pick(r.p));
  const prev = (pick) => sum(rows, (r) => pick(r.p.prev));
  const green = theme.palette.primary.main;
  const blue = theme.palette.info.main;
  const orange = theme.palette.warning.main;
  const grey = theme.palette.grey[400];
  const railGrey = theme.palette.grey[600];

  // Time in port across the ports is weighted by each port's foreign trucks, so a quiet port does not skew it.
  const trucks = cur((p) => p.fIn) || 1;
  const minutes = Math.round(sum(rows, (r) => r.p.importMinutes * r.p.fIn) / trucks);
  const usualMinutes = Math.round(sum(rows, (r) => r.port.usual.importMinutes * r.p.fIn) / trucks);
  const slowest = rows.reduce((a, b) => (b.p.importP90 > a.p.importP90 ? b : a));
  const pax = (p) => p.paxIn + p.paxOut;
  const paxPorts = ports.filter((port) => port.hasPax).length;

  return (
    <>
      <StatRow>
        {[
          <StatCard key="imp" title="Import trucks in" value={formatCount(cur((p) => p.fIn))} compare={compare(cur((p) => p.fIn), prev((p) => p.fIn))}
            parts={[{ label: 'sheds', value: cur((p) => p.unloaded), color: green }, { label: 'transship', value: cur((p) => p.transshipped), color: grey }]} />,
          <StatCard key="exp" title="Export trucks across" value={formatCount(cur((p) => p.xOut))} compare={compare(cur((p) => p.xOut), prev((p) => p.xOut))}
            parts={[{ label: 'out', value: cur((p) => p.xOut), color: blue }, { label: 'back empty', value: cur((p) => p.xDone), color: grey }]} />,
          <StatCard key="pax" title="Passengers" value={formatCount(cur(pax))} compare={compare(cur(pax), prev(pax))}
            parts={[{ label: 'in', value: cur((p) => p.paxIn), color: orange }, { label: 'out', value: cur((p) => p.paxOut), color: grey }]} />,
          <StatCard key="bus" title="Buses and rail" value={fill(t('{n} buses'), { n: formatCount(cur((p) => p.bus)) })} compare={fill(t('{n} rail wagons'), { n: formatCount(cur((p) => p.wagons)) })}
            parts={[{ label: 'buses', value: cur((p) => p.bus), color: orange }, { label: 'wagons', value: cur((p) => p.wagons), color: railGrey }]} />,
          <StatCard key="time" title="Time in port, foreign truck" value={formatMinutes(minutes)} compare={againstUsual(minutes, usualMinutes)}
            footer={fill(t('1 in 10 over {t} at {port}'), { t: formatMinutes(slowest.p.importP90), port: slowest.port.name })}>
            <UsualBar mins={minutes} usual={usualMinutes} />
          </StatCard>,
          <StatCard key="rev" title="Port revenue" value={formatBDT(cur((p) => p.rev))} compare={compare(cur((p) => p.rev), prev((p) => p.rev))}
            parts={[
              { label: '', value: cur((p) => p.impRev), color: green },
              { label: '', value: cur((p) => p.expRev), color: blue },
              { label: '', value: cur((p) => p.paxRev + p.busRev), color: orange },
              { label: '', value: cur((p) => p.railRev), color: railGrey },
              { label: 'VAT for govt, on top', value: Math.round(cur((p) => p.rev) * VAT), display: formatBDT(Math.round(cur((p) => p.rev) * VAT)), color: grey },
            ]} />,
        ]}
      </StatRow>

      <Grid container spacing={3} sx={{ mb: 3 }}>
        <Grid size={{ xs: 12, md: 6, xl: 3 }}>
          <Ranking title="Port revenue" subheader="Excl. VAT" onOpen={onOpenPort} rows={rows.map(({ port, p }) => ({
            code: port.code, name: port.name, value: p.rev, colour: green,
            display: formatBDT(p.rev), note: `${Math.round((p.rev / (cur((q) => q.rev) || 1)) * 100)}%`,
          }))} />
        </Grid>
        <Grid size={{ xs: 12, md: 6, xl: 3 }}>
          <Ranking title="Trucks" subheader="Import in plus export across" onOpen={onOpenPort}
            legend={[['import in', green], ['export across', blue]]}
            rows={rows.map(({ port, p }) => ({ code: port.code, name: port.name, value: p.fIn + p.xOut, parts: [[p.fIn, green], [p.xOut, blue]], display: formatCount(p.fIn + p.xOut) }))} />
        </Grid>
        <Grid size={{ xs: 12, md: 6, xl: 3 }}>
          <Ranking title="Passengers" subheader={fill(t('Arrived plus departed, {n} ports'), { n: paxPorts })} onOpen={onOpenPort}
            rows={rows.filter(({ port }) => port.hasPax).map(({ port, p }) => ({ code: port.code, name: port.name, value: pax(p), colour: orange, display: formatCount(pax(p)) }))}
            footnote={ports.length > paxPorts ? fill(t('{n} other ports: no passenger crossing'), { n: ports.length - paxPorts }) : null} />
        </Grid>
        <Grid size={{ xs: 12, md: 6, xl: 3 }}>
          <Ranking title="Time in port" subheader="Foreign truck, slowest first. The tick is usual." onOpen={onOpenPort}
            rows={rows.map(({ port, p }) => {
              const over = p.importMinutes - port.usual.importMinutes;
              return {
                code: port.code, name: port.name, value: p.importMinutes, usual: port.usual.importMinutes,
                colour: over >= 10 ? orange : green, display: formatMinutes(p.importMinutes),
                note: over === 0 ? '±0' : `${over > 0 ? '+' : '−'}${Math.abs(over)}`, noteWarn: over >= 10,
              };
            })} />
        </Grid>
      </Grid>

      <Grid container spacing={3}>
        <Grid size={{ xs: 12, md: 6, xl: 4 }}>
          <Trend title="Trucks a day" ports={ports} period={period} legend={[['import in', green], ['export across', blue]]}
            series={[{ pick: (d) => d.fIn, colour: green, label: t('import in') }, { pick: (d) => d.xOut, colour: blue, label: t('export across') }]} />
        </Grid>
        <Grid size={{ xs: 12, md: 6, xl: 4 }}>
          <Trend title="Passengers a day" ports={ports} period={period} series={[{ pick: pax, colour: orange, label: t('Passengers') }]} />
        </Grid>
        <Grid size={{ xs: 12, xl: 4 }}>
          <Trend title="Port revenue a day" subheader="Excl. VAT" ports={ports} period={period} money series={[{ pick: (d) => d.rev, colour: green, label: t('Revenue') }]} />
        </Grid>
      </Grid>
    </>
  );
}

// Ports ranked on one figure, highest first, on a shared scale. Selecting a row opens that port.
function Ranking({ title, subheader, rows, legend, footnote, onOpen }) {
  const t = useT();
  const sorted = [...rows].sort((a, b) => b.value - a.value);
  const max = Math.max(...sorted.map((r) => Math.max(r.value, r.usual ?? 0)), 1) * 1.05;
  return (
    <SectionCard title={title} subheader={t(subheader)} sx={{ height: '100%' }} contentSx={{ px: 1.5, pb: 2 }}
      action={legend && <Legend items={legend} />}>
      <Stack gap={0.25}>
        {sorted.map((r) => (
          <Box
            key={r.code} component="button" type="button" onClick={() => onOpen(r.code)}
            aria-label={fill(t('Open {port}'), { port: r.name })}
            sx={{
              all: 'unset', boxSizing: 'border-box', cursor: 'pointer', borderRadius: 1.5, px: 1.5, py: 1,
              display: 'grid', gridTemplateColumns: '84px minmax(0, 1fr) auto', alignItems: 'center', gap: 1.5,
              '&:hover': { bgcolor: 'action.hover' },
              '&:focus-visible': { outline: (th) => `2px solid ${th.palette.primary.main}`, outlineOffset: 1 },
            }}
          >
            <Typography variant="body2" noWrap>{r.name}</Typography>
            <Box aria-hidden sx={{ position: 'relative', height: 10, borderRadius: 1, bgcolor: 'background.neutral', display: 'flex', overflow: 'visible' }}>
              {(r.parts ?? [[r.value, r.colour]]).map(([v, c], i) => (
                <Box key={i} sx={{ width: `${(v / max) * 100}%`, height: '100%', bgcolor: c, '&:first-of-type': { borderTopLeftRadius: 4, borderBottomLeftRadius: 4 }, '&:last-of-type': { borderTopRightRadius: 4, borderBottomRightRadius: 4 } }} />
              ))}
              {r.usual != null && <Box sx={{ position: 'absolute', top: -3, bottom: -3, left: `${(r.usual / max) * 100}%`, width: 2, bgcolor: 'text.primary' }} />}
            </Box>
            <Typography variant="subtitle2" sx={{ fontVariantNumeric: 'tabular-nums', textAlign: 'right', whiteSpace: 'nowrap' }}>
              {r.display}
              {r.note && <Typography component="span" variant="caption" sx={{ ml: 0.75, color: r.noteWarn ? 'warning.text' : 'text.secondary', fontWeight: r.noteWarn ? 600 : 400 }}>{r.note}</Typography>}
            </Typography>
          </Box>
        ))}
      </Stack>
      {footnote && <Typography variant="caption" color="text.secondary" sx={{ display: 'block', px: 1.5, mt: 1 }}>{footnote}</Typography>}
    </SectionCard>
  );
}

// The last 7 days and today so far, added up across the ports. The period on screen is drawn at full strength.
function Trend({ title, subheader, ports, series, legend, period, money }) {
  const t = useT();
  const theme = useTheme();
  const labels = [...ports[0].daily.map((d) => d.label.slice(6)), t('Today')];
  const values = series.map((s) => [
    ...ports[0].daily.map((_, j) => sum(ports, (port) => s.pick(port.daily[j]))),
    sum(ports, (port) => s.pick(port.periods.today)),
  ]);
  const totals = labels.map((_, j) => sum(values, (v) => v[j]));
  const inPeriod = (j) => (period === 'week' ? j < 7 : period === 'yesterday' ? j === 6 : j === 7);
  const show = (v) => (money ? formatBDT(v) : formatCount(v));
  const weekTotal = sum(totals.slice(0, 7), (v) => v);
  const words = {
    today: fill(t('Today so far: {today}. A day over the last 7 days: {average} on average.'), { today: show(totals[7]), average: show(Math.round(weekTotal / 7)) }),
    yesterday: fill(t('Yesterday: {value}. Today so far: {today}.'), { value: show(totals[6]), today: show(totals[7]) }),
    week: fill(t('Last 7 days: {value}, {average} a day on average.'), { value: show(weekTotal), average: show(Math.round(weekTotal / 7)) }),
  }[period];
  // Each series is drawn twice, full strength in the chosen period and faint outside it, so the period stands out.
  const drawn = series.flatMap((s, i) => [
    { data: values[i].map((v, j) => (inPeriod(j) ? v : null)), label: s.label, color: s.colour, stack: 'total' },
    { data: values[i].map((v, j) => (inPeriod(j) ? null : v)), label: s.label, color: alpha(s.colour, 0.3), stack: 'total' },
  ]);
  return (
    <SectionCard title={title} subheader={subheader && t(subheader)} action={legend && <Legend items={legend} />} sx={{ height: '100%' }} contentSx={{ px: 3, pb: 3 }}>
      <Box aria-hidden sx={{ mx: -1 }}>
        <BarChart
          height={200}
          skipAnimation={reduceMotion()}
          borderRadius={3}
          grid={{ horizontal: true }}
          xAxis={[{
            scaleType: 'band', data: labels, categoryGapRatio: 0.35, disableTicks: true,
          }]}
          yAxis={[{ tickNumber: 4, disableLine: true, disableTicks: true, valueFormatter: money ? (v) => `${Math.round(v / 100000)} L` : undefined }]}
          series={drawn}
          slotProps={{ legend: { hidden: true } }}
          margin={{ top: 12, right: 8, left: 44, bottom: 28 }}
          sx={{
            '& .MuiChartsGrid-line': { strokeDasharray: '4 4' },
            '& .MuiChartsAxis-tickLabel': { fill: theme.palette.text.secondary },
          }}
        />
      </Box>
      <Typography variant="body2" color="text.secondary">{words}</Typography>
    </SectionCard>
  );
}

function Legend({ items }) {
  const t = useT();
  return (
    <Stack direction="row" gap={1.5} aria-hidden>
      {items.map(([label, colour]) => (
        <Stack key={label} direction="row" alignItems="center" gap={0.75}>
          <Box sx={{ width: 10, height: 10, borderRadius: '3px', bgcolor: colour }} />
          <Typography variant="body2" color="text.secondary" sx={{ whiteSpace: 'nowrap' }}>{t(label)}</Typography>
        </Stack>
      ))}
    </Stack>
  );
}
