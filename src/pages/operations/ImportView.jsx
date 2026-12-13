import { Box } from '@mui/material';
import { useTheme } from '@mui/material/styles';
import { IMPORT_HEADS } from '../../data/portOperations';
import { formatBDT, formatCount, formatMinutes } from '../../demo/format';
import { useT } from '../../i18n/LanguageContext';
import ChargeHeads from './ChargeHeads';
import InOutChart from './InOutChart';
import { fill } from './journeys';
import SpaceUsed from './SpaceUsed';
import StageCard, { B, FlowArrow } from './StageCard';
import StatCard from './StatCard';
import UsualBar from './UsualBar';
import { FlowCard, LaneLabel, LowRow, periodWord, StatRow, useAgainstUsual, useCompare } from './viewParts';

const [GATE, WB, HOLD, UNL, LOAD, TS, EXIT] = [0, 1, 2, 3, 4, 5, 6];
const VAT = 0.15;

// Import: foreign trucks in through the border gate, weighed, held, then either unloaded into a shed (and the
// cargo leaves later on a local truck) or transshipped straight onto a local truck, and out through the gates.
export default function ImportView({ port, period }) {
  const t = useT();
  const theme = useTheme();
  const { tv } = theme;
  const compare = useCompare();
  const againstUsual = useAgainstUsual();
  const p = port.periods[period];
  const v = p.prev;
  const { live, usual } = port;
  const q = live.queues;
  const m = p.importStages;
  const u = usual.importStages;
  const when = periodWord(t, period);
  const green = theme.palette.primary.main;
  const grey = theme.palette.grey[400];

  return (
    <>
      <StatRow>
        {[
          <StatCard key="in" title="Trucks in" value={formatCount(p.fIn + p.lIn)} compare={compare(p.fIn + p.lIn, v.fIn + v.lIn)}
            parts={[{ label: 'foreign', value: p.fIn, color: green }, { label: 'local', value: p.lIn, color: grey }]} />,
          <StatCard key="out" title="Trucks out" value={formatCount(p.fOut + p.lOut)} compare={compare(p.fOut + p.lOut, v.fOut + v.lOut)}
            parts={[{ label: 'local', value: p.lOut, color: green }, { label: 'foreign', value: p.fOut, color: grey }]} />,
          <StatCard key="now" title="In port now" live value={formatCount(live.inPortImport)} compare={t('import trucks')}
            parts={[{ label: 'being handled', value: q[WB] + q[UNL] + q[LOAD] + q[TS] + q[EXIT], color: green }, { label: 'queued', value: q[GATE] + q[HOLD], color: grey }]} />,
          <StatCard key="time" title="Time in port, foreign truck" value={formatMinutes(p.importMinutes)} compare={againstUsual(p.importMinutes, usual.importMinutes)}
            footer={fill(t('1 in 10 took over {t}'), { t: formatMinutes(p.importP90) })}>
            <UsualBar mins={p.importMinutes} usual={usual.importMinutes} />
          </StatCard>,
          <StatCard key="cargo" title="Import cargo" value={`${formatCount(p.importT)} t`} compare={fill(t('weighed, {n} foreign trucks'), { n: formatCount(p.fIn) })}
            parts={[{ label: 'sheds', value: p.unloadedT, display: `${formatCount(p.unloadedT)} t`, color: green }, { label: 'transship', value: p.transshippedT, display: `${formatCount(p.transshippedT)} t`, color: grey }]} />,
          <StatCard key="rev" title="Import revenue" value={formatBDT(p.impRev)} compare={compare(p.impRev, v.impRev)}
            parts={[{ label: '', value: p.impRev, color: green }, { label: 'VAT for govt, on top', value: Math.round(p.impRev * VAT), display: formatBDT(Math.round(p.impRev * VAT)), color: grey }]} />,
        ]}
      </StatRow>

      <FlowCard
        title="Import truck journey"
        subheader={fill(t('Big number: trucks there now. Bar: minutes per truck {when}, the tick is usual. Last line: done {when}.'), { when })}
      >
        {/* On the TV the warehouse and transshipment lanes sit side by side, so the flow is half as tall. */}
        <Box sx={{ display: 'grid', gridTemplateColumns: tv ? '1fr 16px 1fr 16px 1.1fr 16px 4.2fr 16px 1fr' : '1fr 16px 1fr 16px 1.1fr 16px 2.9fr 16px 1fr', alignItems: 'stretch' }}>
          <StageCard number={1} name="Border gate" now={q[GATE]} nowText={t('waiting')} mins={m[GATE]} usual={u[GATE]}
            done={<>{t('in:')} <B>{formatCount(p.fIn)}</B> {t('foreign, loaded')}</>} />
          <FlowArrow />
          <StageCard number={2} name="Weighbridge" status={live.weighbridgeDown ? 'Down' : 'Working'} now={q[WB]} nowText={t('waiting')} mins={m[WB]} usual={u[WB]}
            done={<><B>{formatCount(p.weighed)}</B> {t('weighed')} · <B>{p.overWeight}</B> {t('over')}</>} />
          <FlowArrow />
          <StageCard number={3} name="Holding area" status={q[HOLD] >= live.holdCap ? 'Full' : null} now={q[HOLD]} nowText={fill(t('of {n} spaces'), { n: live.holdCap })} mins={m[HOLD]} usual={u[HOLD]}
            done={t('waiting for a shed posting')} />
          <FlowArrow />
          <Box sx={{ display: 'grid', gap: 1.5, gridTemplateColumns: tv ? '2fr 1fr' : '1fr' }}>
            <Lane label={<LaneLabel title="Warehouse" text="into a shed, out later on a local truck" />}>
              <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 1.5 }}>
                <StageCard name="Unloading" now={q[UNL]} nowText={t('foreign trucks')} mins={m[UNL]} usual={u[UNL]}
                  done={<><B>{formatCount(p.unloaded)}</B> {t('unloaded')} · <B>{formatCount(p.unloadedT)}</B> t</>} />
                <StageCard name="Loading" now={q[LOAD]} nowText={t('local trucks')} mins={m[LOAD]} usual={u[LOAD]}
                  done={<><B>{formatCount(p.loaded)}</B> {t('loaded')} · <B>{formatCount(p.loadedT)}</B> t</>} />
              </Box>
            </Lane>
            <Lane label={<LaneLabel title="Transshipment" text="straight onto a local truck, no shed" />}>
              <StageCard name="Foreign truck to local truck" status={q[TS] >= live.yardCap ? 'Full' : null} now={q[TS]} nowText={fill(t('of {n} bays in use'), { n: live.yardCap })} mins={m[TS]} usual={u[TS]}
                done={<><B>{formatCount(p.transshipped)}</B> {t('transshipped')} · <B>{formatCount(p.transshippedT)}</B> t</>} />
            </Lane>
          </Box>
          <FlowArrow />
          <StageCard number={4} name="Gates out" now={q[EXIT]} nowText={t('waiting')} mins={m[EXIT]} usual={u[EXIT]}
            done={<>{t('out:')} <B>{formatCount(p.fOut)}</B> {t('foreign')} · <B>{formatCount(p.lOut)}</B> {t('local')}</>} />
        </Box>
      </FlowCard>

      <LowRow>
        {[
          <InOutChart key="chart" title={fill(t('Import trucks in and out, {by}'), { by: t(period === 'week' ? 'day by day' : 'hour by hour') })}
            series={p.series} inKey="impIn" outKey="impOut" inLabel="In" outLabel="Out" inColour={green} outColour={theme.palette.grey[500]} period={period} />,
          <SpaceUsed key="space" live={live} />,
          <ChargeHeads key="heads" title="Import charges" heads={IMPORT_HEADS} values={p.importHeads} period={period} />,
        ]}
      </LowRow>
    </>
  );
}

// A branch of the journey: its label on top and its stages under it, on a light tint.
export function Lane({ label, children }) {
  return (
    <Box sx={{ p: 1.5, borderRadius: 2, bgcolor: 'background.neutral', display: 'flex', flexDirection: 'column' }}>
      <Box sx={{ mb: 1 }}>{label}</Box>
      {/* The stages fill what is left under the label, so they never spill out of the lane. */}
      <Box sx={{ flex: 1, display: 'grid' }}>{children}</Box>
    </Box>
  );
}
