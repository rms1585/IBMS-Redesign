import { Box, Card, Stack, Typography } from '@mui/material';
import { useTheme } from '@mui/material/styles';
import { BarChart } from '@mui/x-charts/BarChart';
import { formatCount } from '../../demo/format';
import { useT } from '../../i18n/LanguageContext';
import BandTitle from './BandTitle';
import { fill } from './journeys';

const reduceMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

// Band 3, "Trend": trucks in and out over the period, hour by hour or day by day, with a sentence that says
// what the chart shows. Passengers are in the journey table, so the screen keeps one chart.
export default function TrendBand({ port, period }) {
  const t = useT();
  const byDay = period === 'week';
  return (
    <Box component="section" aria-labelledby="trend-title" sx={{ display: 'flex', flexDirection: 'column', minHeight: 0 }}>
      <BandTitle id="trend-title" title="Trend" detail={t(byDay ? 'day by day' : 'hour by hour')} />
      <TrendChart series={port.periods[period].series} byDay={byDay} period={period} />
    </Box>
  );
}

function TrendChart({ series, byDay, period }) {
  const t = useT();
  const theme = useTheme();
  // In is the brand green and out the brand blue, as on the Dashboard's charts (product owner, 2026-12-10).
  const inColour = theme.palette.primary.main;
  const outColour = theme.palette.info.main;
  const ins = series.in;
  const busiest = Math.max(...ins.filter((v) => v != null));
  const at = series.labels[ins.indexOf(busiest)];
  const total = (a) => a.reduce((sum, v) => sum + (v ?? 0), 0);
  const inWord = t('In').toLowerCase();
  const words = byDay
    ? fill(t('Busiest day: {day}, {n} {in}. {total} {in} and {out} {outWord} over the 7 days.'), { day: at, n: formatCount(busiest), in: inWord, total: formatCount(total(ins)), out: formatCount(total(series.out)), outWord: t('Out').toLowerCase() })
    : fill(t(period === 'today' ? 'Busiest hour so far: {hour}:00, {n} {in}. Hours after now are still to come.' : 'Busiest hour: {hour}:00, {n} {in}.'), { hour: at, n: formatCount(busiest), in: inWord });
  return (
    <Card sx={{ flex: 1, display: 'flex', flexDirection: 'column', px: 2.5, pt: 2, pb: 1.5, minHeight: 0 }}>
      <Stack direction="row" alignItems="baseline" justifyContent="space-between" gap={2}>
        <Typography variant="wallLabel" component="h3" noWrap>
          {fill(t('{what}, in and out'), { what: t('Trucks') })}
        </Typography>
        <Stack direction="row" gap={2} aria-hidden>
          {[['In', inColour], ['Out', outColour]].map(([label, colour]) => (
            <Stack key={label} direction="row" alignItems="center" gap={0.75}>
              <Box sx={{ width: 20, height: 20, borderRadius: '4px', bgcolor: colour }} />
              <Typography variant="wallBody" color="text.secondary">{t(label)}</Typography>
            </Stack>
          ))}
        </Stack>
      </Stack>
      <Box sx={{ flex: 1, minHeight: 0 }} aria-hidden>
        <BarChart
          skipAnimation={reduceMotion()}
          borderRadius={4}
          grid={{ horizontal: true }}
          xAxis={[{
            scaleType: 'band', data: series.labels, categoryGapRatio: 0.3, barGapRatio: 0.1,
            // Every third hour is labelled, so the labels stay readable at 24px.
            tickLabelInterval: byDay ? () => true : (_, i) => i % 3 === 0,
            tickLabelStyle: { fontSize: 24, fill: theme.palette.text.secondary },
            // Day ticks show the weekday only; the sentence below gives the dates.
            valueFormatter: (v, ctx) => (byDay && ctx.location === 'tick' ? v.slice(6) : v),
            disableLine: true, disableTicks: true,
          }]}
          yAxis={[{ tickLabelStyle: { fontSize: 24, fill: theme.palette.text.secondary }, tickNumber: 3, disableLine: true, disableTicks: true }]}
          series={[
            { data: series.in, label: t('In'), color: inColour },
            { data: series.out, label: t('Out'), color: outColour },
          ]}
          slotProps={{ legend: { hidden: true } }}
          margin={{ top: 16, right: 8, left: 56, bottom: 36 }}
          sx={{ '& .MuiChartsGrid-line': { strokeDasharray: '4 4', stroke: theme.palette.divider } }}
        />
      </Box>
      <Typography variant="wallBody" color="text.secondary">{words}</Typography>
    </Card>
  );
}
