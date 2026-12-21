import { Box, Divider, Stack, Typography } from '@mui/material';
import { useTheme } from '@mui/material/styles';
import { BarChart } from '@mui/x-charts/BarChart';
import { SectionCard } from '../../components/common';
import { formatBDT, formatCount } from '../../demo/format';
import { useT } from '../../i18n/LanguageContext';
import BarList from './BarList';
import ChargeHeads from './ChargeHeads';
import { Lane } from './ImportView';
import { fill, PERIODS } from './journeys';
import StageCard, { B, FlowArrow } from './StageCard';
import StatCard from './StatCard';
import { FlowCard, LaneLabel, LowRow, periodWord, StatRow, useCompare, useGap } from './viewParts';

const VAT = 0.15;
const reduceMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

// Rail import: a train comes into the port siding, its seals are checked, and each wagon is unloaded into a
// shed or yard, moved onto a road truck, driven out (self-driven vehicles) or passes through. Nothing on rail
// is weighed unless BLPA decides how.
export default function RailView({ port, period }) {
  const t = useT();
  const theme = useTheme();
  const { tv } = theme;
  const compare = useCompare();
  const p = port.periods[period];
  const v = p.prev;
  const { live } = port;
  const when = periodWord(t, period);
  const grey = theme.palette.grey[400];
  const rail = theme.palette.violet.main;
  const siding = live.wagonsInSiding ?? 0;
  const handled = live.railUnloading + live.railToRoad;
  const released = Math.max(0, p.wagons - p.wagonsPassThrough - siding);

  return (
    <>
      <StatRow>
        {[
          <StatCard key="trains" title="Trains in" value={formatCount(p.trains)} compare={compare(p.trains, v.trains)}
            parts={[{ label: 'into the port siding', value: p.trains, color: rail }]} />,
          <StatCard key="wagons" title="Wagons in" value={formatCount(p.wagons)} compare={compare(p.wagons, v.wagons)}
            parts={[{ label: 'cargo', value: p.wagonsUnloaded + p.wagonsToRoad, color: rail }, { label: 'other', value: p.wagonsSelfDriven + p.wagonsPassThrough, color: grey }]} />,
          <StatCard key="siding" title="Wagons in siding now" live value={formatCount(siding)} compare={t('at the port siding')}
            parts={[{ label: 'being handled', value: handled, color: rail }, { label: 'waiting', value: Math.max(0, siding - handled), color: grey }]} />,
          <StatCard key="vehicles" title="Vehicles waiting" live value={formatCount(live.railVehiclesWaiting)} compare={t('in the waiting area')}
            parts={[{ label: 'tractors and other vehicles', value: live.railVehiclesWaiting, color: grey }]} />,
          <StatCard key="released" title="Empty wagons released" value={formatCount(released)} compare={t('handed back to the railway')}
            parts={[{ label: '', value: released, color: rail }]} />,
          <StatCard key="rev" title="Rail revenue" value={formatBDT(p.railRev)} compare={compare(p.railRev, v.railRev)}
            parts={[{ label: '', value: p.railRev, color: rail }, { label: 'VAT for govt, on top', value: Math.round(p.railRev * VAT), display: formatBDT(Math.round(p.railRev * VAT)), color: grey }]} />,
        ]}
      </StatRow>

      <SidingWagons unloading={live.railUnloading} toRoad={live.railToRoad} waiting={Math.max(0, siding - handled)} />

      <FlowCard
        title="Rail import journey"
        subheader={fill(t('Big number: wagons there now. Last line: done {when}. Nothing on rail is weighed unless BLPA decides how.'), { when })}
      >
        {/* On the TV the cargo and other lanes sit side by side, so the flow is half as tall. */}
        <Box sx={{ display: 'grid', gridTemplateColumns: tv ? '1fr 16px 1fr 16px 5fr 16px 1fr' : '1fr 16px 1fr 16px 2.6fr 16px 1fr', alignItems: 'stretch' }}>
          <StageCard accent="violet" number={1} name="Train into the siding" now={siding} nowText={t('wagons now')}
            done={<><B>{formatCount(p.trains)}</B> {t(p.trains === 1 ? 'train' : 'trains')} · <B>{formatCount(p.wagons)}</B> {t('wagons')}</>} />
          <FlowArrow />
          <StageCard accent="violet" number={2} name="Seal and condition check" done={t('rake record from the train manifest')} />
          <FlowArrow />
          <Box sx={{ display: 'grid', gap: 1.5, gridTemplateColumns: tv ? '1fr 1fr' : '1fr' }}>
            <Lane label={<LaneLabel title="Cargo" text="unloaded here or moved to a road truck" />}>
              <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 1.5 }}>
                <StageCard accent="violet" name="Unload into shed or yard" now={live.railUnloading} nowText={t('wagons now')} done={<><B>{formatCount(p.wagonsUnloaded)}</B> {t('wagons')} {when}</>} />
                <StageCard accent="violet" name="Wagon to road truck" now={live.railToRoad} nowText={t('wagons now')} done={<><B>{formatCount(p.wagonsToRoad)}</B> {t('wagons · local truck at the inland gate')}</>} />
              </Box>
            </Lane>
            <Lane label={<LaneLabel title="Other" text="vehicles and wagons passing through" />}>
              <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 1.5 }}>
                <StageCard accent="violet" name="Self-driven vehicles" now={live.railVehiclesWaiting} nowText={t('waiting')} done={<><B>{formatCount(p.wagonsSelfDriven)}</B> {t('wagons · drive out on own pass')}</>} />
                <StageCard accent="violet" name="Pass-through wagons" now={0} nowText={t('now')} done={<><B>{formatCount(p.wagonsPassThrough)}</B> {t('recorded in and out')}</>} />
              </Box>
            </Lane>
          </Box>
          <FlowArrow />
          <StageCard accent="violet" number={3} name="Empty wagons released" done={<><B>{formatCount(released)}</B> {t('handed back')}</>} />
        </Box>
      </FlowCard>

      <LowRow>
        {[
          <WagonsByDay key="days" days={port.railByDay ?? []} colour={rail} />,
          <SectionCard key="handling" title="Wagons by handling" subheader={t(PERIODS[period].name)} sx={{ height: '100%' }} contentSx={{ px: 3, pb: 3 }}>
            <BarList labelWidth={150} rows={[
              { label: 'Unload to shed, yard', value: p.wagonsUnloaded, color: rail },
              { label: 'Wagon to road truck', value: p.wagonsToRoad, color: rail },
              { label: 'Self-driven vehicles', value: p.wagonsSelfDriven, color: rail },
              { label: 'Pass-through', value: p.wagonsPassThrough, color: rail },
            ]} />
            <Divider sx={{ my: 1.5, borderStyle: 'dashed' }} />
            <Typography variant="caption" color="text.secondary">{t('Rail export: no traffic recorded at this port.')}</Typography>
          </SectionCard>,
          <ChargeHeads key="heads" title="Rail charges" heads={['Wagon charges']} values={[p.railRev]} period={period} color={rail} />,
        ]}
      </LowRow>
    </>
  );
}

// Wagons day by day over the last 7 days; a day with no train is named, not left as an empty gap.
function WagonsByDay({ days, colour }) {
  const t = useT();
  const none = days.filter((d) => !d.wagons).map((d) => d.label.slice(6));
  return (
    <SectionCard title="Wagons, day by day" subheader={t('Last 7 days')} sx={{ height: '100%' }} contentSx={{ px: 3, pb: 3 }}>
      <Box aria-hidden sx={{ mx: -1 }}>
        <BarChart
          height={200}
          skipAnimation={reduceMotion()}
          borderRadius={4}
          grid={{ horizontal: true }}
          xAxis={[{ scaleType: 'band', data: days.map((d) => d.label.slice(6)), categoryGapRatio: 0.35, disableTicks: true }]}
          yAxis={[{ tickNumber: 4, disableLine: true, disableTicks: true }]}
          series={[{ data: days.map((d) => d.wagons), label: t('Wagons'), color: colour }]}
          slotProps={{ legend: { hidden: true } }}
          margin={{ top: 12, right: 8, left: 36, bottom: 28 }}
          sx={{ '& .MuiChartsGrid-line': { strokeDasharray: '4 4' } }}
        />
      </Box>
      <Typography variant="body2" color="text.secondary">
        {fill(t('{n} wagons over the 7 days.'), { n: formatCount(days.reduce((s, d) => s + d.wagons, 0)) })}
        {none.length > 0 && ` ${fill(t('No train on {days}.'), { days: none.join(', ') })}`}
      </Typography>
    </SectionCard>
  );
}

// The wagons in the siding right now, one block each, coupled like a train: filled for being unloaded, light for
// going onto road trucks, outlined for waiting (product owner, 2026-12-21, from the second mock-up).
function SidingWagons({ unloading, toRoad, waiting }) {
  const t = useT();
  const gap = useGap();
  const kinds = [
    { key: 'unloading', n: unloading, fill: 'violet.main', label: 'unloading into shed or yard' },
    { key: 'road', n: toRoad, fill: 'violet.light', label: 'onto road trucks' },
    { key: 'waiting', n: waiting, fill: null, label: 'waiting' },
  ];
  const wagons = kinds.flatMap((k) => Array.from({ length: k.n }, (_, i) => ({ id: `${k.key}-${i}`, fill: k.fill })));
  const swatch = (fill) => ({
    width: 10, height: 10, borderRadius: '2px', flexShrink: 0,
    ...(fill ? { bgcolor: fill } : { bgcolor: 'background.paper', boxShadow: (th) => `inset 0 0 0 1.5px ${th.palette.grey[400]}` }),
  });
  return (
    <SectionCard title="Wagons in the siding now" sx={{ mb: gap }} contentSx={{ px: 3, pb: 3 }}>
      {wagons.length === 0 ? (
        <Typography variant="body2" color="text.secondary">{t('No wagons in the siding.')}</Typography>
      ) : (
        <Stack direction="row" flexWrap="wrap" columnGap="6px" rowGap={2} role="img"
          aria-label={fill(t('{u} unloading, {r} onto road trucks, {w} waiting'), { u: unloading, r: toRoad, w: waiting })}
          sx={{ pt: 0.5, pb: 1.5, mb: 1.5, borderBottom: 2, borderColor: 'divider' }}>
          {wagons.map((w, i) => (
            <Box key={w.id} sx={{
              position: 'relative', width: 46, height: 24, borderRadius: 1,
              ...(w.fill ? { bgcolor: w.fill } : { bgcolor: 'background.paper', boxShadow: (th) => `inset 0 0 0 1.5px ${th.palette.grey[400]}` }),
              // The coupling to the wagon before, then two wheels under each wagon.
              ...(i > 0 && { '&::before': { content: '""', position: 'absolute', left: -6, top: 11, width: 6, height: 2, bgcolor: 'grey.400' } }),
              '&::after': {
                content: '""', position: 'absolute', left: 6, right: 6, bottom: -5, height: 6,
                background: (th) => `radial-gradient(circle at 3px 3px, ${th.palette.grey[500]} 2.6px, transparent 3px) left / 6px 6px no-repeat, radial-gradient(circle at 3px 3px, ${th.palette.grey[500]} 2.6px, transparent 3px) right / 6px 6px no-repeat`,
              },
            }} />
          ))}
        </Stack>
      )}
      <Stack direction="row" flexWrap="wrap" columnGap={2.5} rowGap={0.5}>
        {kinds.map((k) => (
          <Stack key={k.key} direction="row" alignItems="center" gap={1}>
            <Box sx={swatch(k.fill)} />
            <Typography variant="body2" color="text.secondary"><B>{formatCount(k.n)}</B> {t(k.label)}</Typography>
          </Stack>
        ))}
      </Stack>
    </SectionCard>
  );
}
