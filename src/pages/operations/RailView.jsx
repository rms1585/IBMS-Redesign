import { Box, Divider, Typography } from '@mui/material';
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
import { FlowCard, LaneLabel, LowRow, periodWord, StatRow, useCompare } from './viewParts';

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
