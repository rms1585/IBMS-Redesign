import { Box, Card, Stack, Typography } from '@mui/material';
import { useTheme } from '@mui/material/styles';
import { BarChart } from '@mui/x-charts/BarChart';
import { useWall } from '../../components/WallDensity';
import { formatCount } from '../../demo/format';
import { useT } from '../../i18n/LanguageContext';
import BandTitle from './BandTitle';
import { fill } from './journeys';

const reduceMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

// Band 3, "Trend": in and out over the period, hour by hour or day by day, each with a sentence that says
// what the chart shows (audit H2; charts follow the Dashboard's, with a text equivalent).
export default function TrendBand({ port, period }) {
  const wall = useWall();
  const t = useT();
  const s = port.periods[period].series;
  const byDay = period === 'week';
  return (
    <Box component="section" aria-labelledby="trend-title" sx={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
      <BandTitle id="trend-title" title="Trend" detail={t(byDay ? 'day by day' : 'hour by hour')} />
      <Box sx={{ flex: 1, display: 'grid', gap: 2, gridTemplateColumns: wall ? '1fr' : { xs: '1fr', md: '1fr 1fr' } }}>
        <TrendChart title="Trucks" series={s} inKey="in" outKey="out" inLabel="In" outLabel="Out" unit="trucks" byDay={byDay} period={period} />
        {/* The wall keeps one chart so the page fits one screen; passengers are in the journey table. */}
        {wall ? null : port.hasPax
          ? <TrendChart title="Passengers" series={s} inKey="paxIn" outKey="paxOut" inLabel="Arrived" outLabel="Departed" unit="people" byDay={byDay} period={period} />
          : <Card sx={{ p: 2, flex: 1 }}><Typography variant="body2" color="text.secondary">{t('No passenger crossing at this port.')}</Typography></Card>}
      </Box>
    </Box>
  );
}

function TrendChart({ title, series, inKey, outKey, inLabel, outLabel, unit, byDay, period }) {
  const wall = useWall();
  const t = useT();
  const theme = useTheme();
  // Neutral shades: in and out aren't statuses, so they don't borrow green or blue (audit H5).
  const inColour = theme.palette.mode === 'light' ? theme.palette.grey[700] : theme.palette.grey[300];
  const outColour = theme.palette.grey[500];
  const ins = series[inKey];
  const busiest = Math.max(...ins.filter((v) => v != null));
  const at = series.labels[ins.indexOf(busiest)];
  const total = (a) => a.reduce((sum, v) => sum + (v ?? 0), 0);
  const words = byDay
    ? fill(t('Busiest day: {day}, {n} {in}. {total} {in} and {out} {outWord} over the 7 days.'), { day: at, n: formatCount(busiest), in: t(inLabel).toLowerCase(), total: formatCount(total(ins)), out: formatCount(total(series[outKey])), outWord: t(outLabel).toLowerCase() })
    : fill(t(period === 'today' ? 'Busiest hour so far: {hour}:00, {n} {in}. Hours after now are still to come.' : 'Busiest hour: {hour}:00, {n} {in}.'), { hour: at, n: formatCount(busiest), in: t(inLabel).toLowerCase() });
  const tickSize = wall ? 24 : 12;
  return (
    <Card sx={{ flex: 1, display: 'flex', flexDirection: 'column', p: 2, pb: 1.5 }}>
      <Stack direction="row" alignItems="baseline" justifyContent="space-between" gap={2} flexWrap="wrap">
        <Typography variant={wall ? 'wallLabel' : 'subtitle1'} component="h3">{fill(t('{what}, in and out'), { what: t(title) })} <Box component="span" sx={{ color: 'text.secondary', fontWeight: 400 }}>({t(unit)})</Box></Typography>
        <Stack direction="row" gap={2} aria-hidden>
          {[[inLabel, inColour], [outLabel, outColour]].map(([label, colour]) => (
            <Stack key={label} direction="row" alignItems="center" gap={0.75}>
              <Box sx={{ width: wall ? 20 : 10, height: wall ? 20 : 10, borderRadius: '3px', bgcolor: colour }} />
              <Typography variant={wall ? 'wallBody' : 'body2'} color="text.secondary">{t(label)}</Typography>
            </Stack>
          ))}
        </Stack>
      </Stack>
      <Box sx={{ flex: 1 }} aria-hidden>
        <BarChart
          height={wall ? 300 : 200}
          skipAnimation={reduceMotion()}
          borderRadius={4}
          xAxis={[{
            scaleType: 'band', data: series.labels, categoryGapRatio: 0.3, barGapRatio: 0.1,
            // Every third hour is labelled, so the labels stay readable at wall size.
            tickLabelInterval: byDay ? () => true : (_, i) => i % 3 === 0,
            tickLabelStyle: { fontSize: tickSize },
            // At wall size the day ticks show the weekday only; the sentence below gives the dates.
            valueFormatter: (v, ctx) => (wall && byDay && ctx.location === 'tick' ? v.slice(6) : v),
          }]}
          yAxis={[{ tickLabelStyle: { fontSize: tickSize }, tickNumber: 3 }]}
          series={[
            { data: series[inKey], label: t(inLabel), color: inColour },
            { data: series[outKey], label: t(outLabel), color: outColour },
          ]}
          slotProps={{ legend: { hidden: true } }}
          margin={{ top: 12, right: 8, left: wall ? 64 : 40, bottom: wall ? 36 : 24 }}
        />
      </Box>
      <Typography variant={wall ? 'wallBody' : 'body2'} color="text.secondary">{words}</Typography>
    </Card>
  );
}
