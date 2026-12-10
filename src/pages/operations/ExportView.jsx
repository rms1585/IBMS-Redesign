import { Box, Divider, Stack, Typography } from '@mui/material';
import { useTheme } from '@mui/material/styles';
import { SectionCard } from '../../components/common';
import { EXPORT_HEADS } from '../../data/portOperations';
import { formatBDT, formatCount, formatMinutes } from '../../demo/format';
import { StatusPill } from '../../demo/ui';
import { useT } from '../../i18n/LanguageContext';
import BarList from './BarList';
import ChargeHeads from './ChargeHeads';
import InOutChart from './InOutChart';
import { fill } from './journeys';
import StageCard, { B, FlowArrow } from './StageCard';
import StatCard from './StatCard';
import UsualBar from './UsualBar';
import { FlowCard, LaneLabel, LowRow, periodWord, StatRow, useAgainstUsual, useCompare } from './viewParts';

const [X_GATE, X_HOLD, X_WB, X_REL, X_BORDER, X_ACROSS, X_BACK] = [0, 1, 2, 3, 4, 5, 6];
const VAT = 0.15;
const WAIT_BANDS = ['under 1 hour', '1 to 3 hours', '3 to 6 hours', 'over 6 hours'];

// Export: a local truck comes in loaded through the inland gate, is held until the lot is complete, weighed,
// released and paid for, goes across the border, and comes back empty. Returns and re-export sit underneath.
export default function ExportView({ port, period }) {
  const t = useT();
  const theme = useTheme();
  const compare = useCompare();
  const againstUsual = useAgainstUsual();
  const p = port.periods[period];
  const v = p.prev;
  const { live, usual } = port;
  const eq = live.exportQueues;
  const m = p.exportStages;
  const u = usual.exportStages;
  const when = periodWord(t, period);
  const blue = theme.palette.info.main;
  const grey = theme.palette.grey[400];

  return (
    <>
      <StatRow>
        {[
          <StatCard key="in" title="Export trucks in" value={formatCount(p.xIn)} compare={compare(p.xIn, v.xIn)}
            parts={[{ label: 'loaded, at the inland gate', value: p.xIn, color: blue }]} />,
          <StatCard key="out" title="Sent across the border" value={formatCount(p.xOut)} compare={compare(p.xOut, v.xOut)}
            parts={[{ label: 'out', value: p.xOut, color: blue }, { label: 'back empty', value: p.xDone, color: grey }]} />,
          <StatCard key="now" title="Waiting in port now" live value={formatCount(live.inPortExport)} compare={fill(t('{n} more across the border'), { n: eq[X_ACROSS] })}
            parts={[{ label: 'for release', value: eq[X_REL], color: blue }, { label: 'elsewhere', value: live.inPortExport - eq[X_REL], color: grey }]} />,
          <StatCard key="time" title="Time to send across" value={formatMinutes(p.exportMinutes)} compare={againstUsual(p.exportMinutes, usual.exportMinutes)}
            footer={fill(t('1 in 10 took over {t}'), { t: formatMinutes(p.exportP90) })}>
            <UsualBar mins={p.exportMinutes} usual={usual.exportMinutes} />
          </StatCard>,
          <StatCard key="cargo" title="Export cargo" value={`${formatCount(p.exportT)} t`} compare={fill(t('weighed, {n} export trucks'), { n: formatCount(p.xIn) })}
            parts={[{ label: '', value: p.exportT, color: blue }]} />,
          <StatCard key="rev" title="Export revenue" value={formatBDT(p.expRev)} compare={compare(p.expRev, v.expRev)}
            parts={[{ label: '', value: p.expRev, color: blue }, { label: 'VAT for govt, on top', value: Math.round(p.expRev * VAT), display: formatBDT(Math.round(p.expRev * VAT)), color: grey }]} />,
        ]}
      </StatRow>

      <FlowCard
        title="Export truck journey"
        subheader={fill(t('The same local truck goes out loaded and comes back empty. Big number: trucks there now. Bar: minutes per truck {when}, the tick is usual.'), { when })}
      >
        <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(6, minmax(0, 1fr) 16px) minmax(0, 1fr)' }}>
          <StageCard number={1} name="Inland gate" now={eq[X_GATE]} nowText={t('waiting')} mins={m[0]} usual={u[0]} done={<>{t('in:')} <B>{formatCount(p.xIn)}</B> {t('loaded')}</>} />
          <FlowArrow />
          <StageCard number={2} name="Holding area" now={eq[X_HOLD]} nowText={t('loaded')} mins={m[1]} usual={u[1]} done={t('until the lot is complete')} />
          <FlowArrow />
          <StageCard number={3} name="Weighbridge" status={live.weighbridgeDown ? 'Down' : null} now={eq[X_WB]} nowText={t('waiting')} mins={m[2]} usual={u[2]} done={<><B>{formatCount(p.xIn)}</B> {t('weighed')}</>} />
          <FlowArrow />
          <StageCard number={4} name="Release and payment" now={eq[X_REL]} nowText={t('waiting')} mins={m[3]} usual={u[3]} done={t('release, bill, pass')} />
          <FlowArrow />
          <StageCard number={5} name="Border gate out" now={eq[X_BORDER]} nowText={t('waiting')} mins={m[4]} usual={u[4]} done={<>{t('out:')} <B>{formatCount(p.xOut)}</B> {t('loaded')}</>} />
          <FlowArrow />
          <StageCard name="Across the border" kind="outside" now={eq[X_ACROSS]} nowText={t('trucks, journey open')} done={t('unloading on the other side; not timed here')} />
          <FlowArrow />
          <StageCard number={6} name="Back empty" now={eq[X_BACK]} nowText={t('in port')} mins={m[5]} usual={u[5]} done={<>{t('back')} <B>{formatCount(p.xDone)}</B> · {t('out')} <B>{formatCount(p.xDone)}</B></>} />
        </Box>
        <Box sx={{ display: 'grid', gridTemplateColumns: '180px repeat(3, minmax(0, 1fr))', gap: 1.5, mt: 1.5, alignItems: 'stretch' }}>
          <Box sx={{ pl: 1.5, borderLeft: (th) => `3px solid ${th.palette.info.main}`, alignSelf: 'center' }}>
            <LaneLabel title="Exceptions" text="returns and re-export" />
          </Box>
          <StageCard name="Returned loaded" kind="other" now={p.refused} nowText={t('refused across the border')} done={t('back in through the border gate, out on a return pass')} />
          <StageCard name="Cancelled by Customs" kind="other" now={p.cancelled} nowText={t('trucks')} done={t('the truck leaves inland on a return pass')} />
          <StageCard name="Re-export lots in custody" kind="other" status={live.reExport.dueSoon ? 'Due soon' : null} now={live.reExport.lots} nowText={t('lots')}
            done={<><B>{live.reExport.dueSoon}</B> {t('with the permitted period ending within 7 days')}</>} />
        </Box>
      </FlowCard>

      <LowRow>
        {[
          <InOutChart key="chart" title={fill(t('Export trucks, {by}'), { by: t(period === 'week' ? 'day by day' : 'hour by hour') })}
            series={p.series} inKey="expIn" outKey="expOut" inLabel="In" outLabel="Across" inColour={blue} outColour={theme.palette.grey[500]} period={period} />,
          <WaitingForRelease key="wait" waiting={eq[X_REL]} />,
          <ChargeHeads key="heads" title="Export charges" heads={EXPORT_HEADS} values={p.exportHeads} period={period} color="info.main" />,
        ]}
      </LowRow>
    </>
  );
}

// How long the export trucks now waiting for release and payment have waited. Over 6 hours shows amber.
function WaitingForRelease({ waiting }) {
  const t = useT();
  const bands = [Math.round(waiting * 0.45), Math.round(waiting * 0.3), Math.round(waiting * 0.15)];
  bands.push(waiting - bands[0] - bands[1] - bands[2]);
  return (
    <SectionCard title="Waiting for release and payment" action={<StatusPill word="Live" />} sx={{ height: '100%' }} contentSx={{ px: 3, pb: 3 }}>
      <BarList rows={WAIT_BANDS.map((label, i) => ({ label, value: bands[i], color: i === 3 && bands[i] ? 'warning.main' : 'info.main' }))} labelWidth={110} />
      <Divider sx={{ my: 1.5, borderStyle: 'dashed' }} />
      <Stack direction="row" justifyContent="space-between" alignItems="baseline">
        <Typography variant="body2" color="text.secondary">{t('Trucks waiting')}</Typography>
        <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>{waiting}</Typography>
      </Stack>
      <Typography variant="caption" color="text.secondary">{t('Customs decides; the port tracks the wait.')}</Typography>
    </SectionCard>
  );
}
