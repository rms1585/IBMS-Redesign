import { Box, Stack, Typography } from '@mui/material';
import { useTheme } from '@mui/material/styles';
import { BarChart } from '@mui/x-charts/BarChart';
import { SectionCard } from '../../components/common';
import { formatCount } from '../../demo/format';
import { useT } from '../../i18n/LanguageContext';
import { fill } from './journeys';

const reduceMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

// In and out over the period, hour by hour or day by day, with a sentence that says what the chart shows
// (charts follow the Dashboard's, with a text equivalent). Hours after now are left empty.
export default function InOutChart({ title, series, inKey, outKey, inLabel, outLabel, inColour, outColour, period, chartHeight = 220 }) {
  const t = useT();
  const theme = useTheme();
  // Axis labels are 12px, plus the TV's bump on the wall screen.
  const tickLabelStyle = { fontSize: 12 + (theme.tvFontBump ?? 0) };
  const byDay = period === 'week';
  const ins = series[inKey];
  const busiest = Math.max(...ins.filter((v) => v != null));
  const at = series.labels[ins.indexOf(busiest)];
  const total = (a) => a.reduce((sum, v) => sum + (v ?? 0), 0);
  const inWord = t(inLabel).toLowerCase();
  const words = byDay
    ? fill(t('Busiest day: {day}, {n} {in}. {total} {in} and {out} {outWord} over the 7 days.'), { day: at, n: formatCount(busiest), in: inWord, total: formatCount(total(ins)), out: formatCount(total(series[outKey])), outWord: t(outLabel).toLowerCase() })
    : fill(t(period === 'today' ? 'Busiest hour so far: {hour}:00, {n} {in}. Hours after now are still to come.' : 'Busiest hour: {hour}:00, {n} {in}.'), { hour: at, n: formatCount(busiest), in: inWord });
  return (
    <SectionCard
      title={title}
      sx={{ height: '100%', display: 'flex', flexDirection: 'column' }}
      contentSx={{ px: 3, pb: 3, flex: 1, display: 'flex', flexDirection: 'column' }}
      action={(
        <Stack direction="row" gap={2} aria-hidden>
          {[[inLabel, inColour], [outLabel, outColour]].map(([label, colour]) => (
            <Stack key={label} direction="row" alignItems="center" gap={0.75}>
              <Box sx={{ width: 10, height: 10, borderRadius: '3px', bgcolor: colour }} />
              <Typography variant="body2" color="text.secondary">{t(label)}</Typography>
            </Stack>
          ))}
        </Stack>
      )}
    >
      <Box sx={{ flex: 1, mx: -1 }} aria-hidden>
        <BarChart
          height={chartHeight}
          skipAnimation={reduceMotion()}
          borderRadius={4}
          grid={{ horizontal: true }}
          xAxis={[{
            scaleType: 'band', data: series.labels, categoryGapRatio: 0.3, barGapRatio: 0.1,
            tickLabelInterval: byDay ? () => true : (_, i) => i % 3 === 0,
            valueFormatter: (v, ctx) => (byDay && ctx.location === 'tick' ? v.slice(6) : v),
            disableTicks: true, tickLabelStyle,
          }]}
          // A short chart (the TV) keeps fewer values on its axis so they never overlap.
          yAxis={[{ tickNumber: chartHeight < 150 ? 2 : 4, disableLine: true, disableTicks: true, tickLabelStyle }]}
          series={[
            { data: series[inKey], label: t(inLabel), color: inColour },
            { data: series[outKey], label: t(outLabel), color: outColour },
          ]}
          slotProps={{ legend: { hidden: true } }}
          margin={{ top: 12, right: 8, left: 40, bottom: 28 }}
          sx={{ '& .MuiChartsGrid-line': { strokeDasharray: '4 4' } }}
        />
      </Box>
      <Typography variant="body2" color="text.secondary">{words}</Typography>
    </SectionCard>
  );
}
