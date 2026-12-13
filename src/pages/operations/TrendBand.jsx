import { Box, Card, Stack, Typography } from '@mui/material';
import { useTheme } from '@mui/material/styles';
import { BarChart } from '@mui/x-charts/BarChart';
import { formatCount } from '../../demo/format';
import { useT } from '../../i18n/LanguageContext';
import BandTitle from './BandTitle';
import { fill } from './journeys';

const reduceMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

// Band 3, "Trend": trucks in and out, and at ports with passengers, passengers arrived and departed, over the
// period hour by hour or day by day (as in the wireframe). Each chart has a one-line sentence that says what it shows.
export default function TrendBand({ port, period }) {
  const t = useT();
  const theme = useTheme();
  const byDay = period === 'week';
  const series = port.periods[period].series;
  return (
    <Box component="section" aria-labelledby="trend-title" sx={{ display: 'flex', flexDirection: 'column', minHeight: 0 }}>
      <BandTitle id="trend-title" title="Trend" detail={t(byDay ? 'day by day' : 'hour by hour')} />
      <Stack gap={2} sx={{ flex: 1, minHeight: 0 }}>
      {/* In is the brand green and out the brand blue, as on the Dashboard's charts (product owner, 2026-12-10). */}
      <TrendChart
        title={fill(t('{what}, in and out'), { what: t('Trucks') })} series={series} byDay={byDay} period={period}
        inKey="in" outKey="out" inLabel="In" outLabel="Out" inColour={theme.palette.primary.main} outColour={theme.palette.info.main}
      />
      {port.hasPax && (
        <TrendChart
          title={t('Passengers')} series={series} byDay={byDay} period={period}
          inKey="paxIn" outKey="paxOut" inLabel="Arrived" outLabel="Departed" inColour={theme.palette.warning.main} outColour={theme.palette.warning.text}
        />
      )}
      </Stack>
    </Box>
  );
}

function TrendChart({ title, series, byDay, period, inKey, outKey, inLabel, outLabel, inColour, outColour }) {
  const t = useT();
  const theme = useTheme();
  const ins = series[inKey];
  const busiest = Math.max(...ins.filter((v) => v != null));
  const at = series.labels[ins.indexOf(busiest)];
  const inWord = t(inLabel).toLowerCase();
  // One line, so two charts fit the band on a 1080-high screen.
  const words = byDay
    ? fill(t('Busiest day: {day}, {n} {in}.'), { day: at.slice(6), n: formatCount(busiest), in: inWord })
    : fill(t(period === 'today' ? 'Busiest so far: {hour}:00, {n} {in}.' : 'Busiest hour: {hour}:00, {n} {in}.'), { hour: at, n: formatCount(busiest), in: inWord });
  return (
    <Card sx={{ flex: 1, display: 'flex', flexDirection: 'column', px: 2.5, pt: 1.5, pb: 1.25, minHeight: 0 }}>
      <Stack direction="row" alignItems="baseline" justifyContent="space-between" gap={2}>
        <Typography variant="wallLabel" component="h3" noWrap>{title}</Typography>
        <Stack direction="row" gap={2} aria-hidden>
          {[[inLabel, inColour], [outLabel, outColour]].map(([label, colour]) => (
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
          yAxis={[{ tickLabelStyle: { fontSize: 24, fill: theme.palette.text.secondary }, tickNumber: 2, disableLine: true, disableTicks: true }]}
          series={[
            { data: series[inKey], label: t(inLabel), color: inColour },
            { data: series[outKey], label: t(outLabel), color: outColour },
          ]}
          slotProps={{ legend: { hidden: true } }}
          margin={{ top: 12, right: 8, left: 64, bottom: 36 }}
          sx={{ '& .MuiChartsGrid-line': { strokeDasharray: '4 4', stroke: theme.palette.divider } }}
        />
      </Box>
      <Typography variant="wallBody" color="text.secondary" noWrap>{words}</Typography>
    </Card>
  );
}
