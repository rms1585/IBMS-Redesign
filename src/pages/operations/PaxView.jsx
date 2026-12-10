import { Box, Divider, Stack, Typography } from '@mui/material';
import { useTheme } from '@mui/material/styles';
import { SectionCard } from '../../components/common';
import { formatBDT, formatCount } from '../../demo/format';
import { useT } from '../../i18n/LanguageContext';
import ChargeHeads from './ChargeHeads';
import InOutChart from './InOutChart';
import { fill } from './journeys';
import StageCard, { B, FlowArrow } from './StageCard';
import StatCard from './StatCard';
import { FlowCard, LaneLabel, LowRow, periodWord, StatRow, useCompare } from './viewParts';

const VAT = 0.15;

// Passengers and buses: IBMS counts a passenger at the ticket sale and at the BLPA ticket check, in each
// direction; Immigration is another agency, so the time inside the terminal is not seen. Buses are recorded by vehicle.
export default function PaxView({ port, period }) {
  const t = useT();
  const theme = useTheme();
  const compare = useCompare();
  const p = port.periods[period];
  const v = p.prev;
  const { live } = port;
  const when = periodWord(t, period);
  const orange = theme.palette.warning.main;
  const grey = theme.palette.grey[400];
  const revenue = p.paxRev + p.busRev;
  const prevRevenue = v.paxRev + v.busRev;
  const immigration = <StageCard name="Immigration" kind="other" status="Not in IBMS" done={t('another agency; IBMS does not count it')} />;

  return (
    <>
      <StatRow>
        {[
          <StatCard key="in" title="Passengers arrived" value={formatCount(p.paxIn)} compare={compare(p.paxIn, v.paxIn)}
            parts={[{ label: 'checked in', value: p.paxIn, color: orange }]} />,
          <StatCard key="out" title="Passengers departed" value={formatCount(p.paxOut)} compare={compare(p.paxOut, v.paxOut)}
            parts={[{ label: 'online', value: p.online, color: orange }, { label: 'counter', value: p.counter, color: grey }]} />,
          <StatCard key="sold" title="Tickets sold" value={formatCount(p.sold)} compare={compare(p.sold, v.sold)}
            parts={[{ label: 'online', value: p.online, color: orange }, { label: 'counter', value: p.sold - p.online, color: grey }]} />,
          <StatCard key="unused" title="Tickets not yet used" value={formatCount(p.unused)} compare={t('sold, not checked at departure')}
            parts={[{ label: 'used', value: p.paxOut, color: orange }, { label: 'not yet used', value: p.unused, color: grey }]} />,
          port.hasBus
            ? <StatCard key="bus" title="Buses" value={formatCount(p.bus)} compare={compare(p.bus, v.bus)}
                parts={[{ label: 'at the terminal now', value: live.busesInTerminal, color: orange }, { label: 'not paid', value: live.busesUnpaid, color: grey }]} />
            : <StatCard key="bus" title="Buses" value="—" compare={t('No bus terminal at this port')} />,
          <StatCard key="rev" title="Passenger revenue" value={formatBDT(revenue)} compare={compare(revenue, prevRevenue)}
            parts={[{ label: '', value: revenue, color: orange }, { label: 'VAT for govt, on top', value: Math.round(revenue * VAT), display: formatBDT(Math.round(revenue * VAT)), color: grey }]} />,
        ]}
      </StatRow>

      <FlowCard
        title="Passenger journey"
        subheader={fill(t('Counted at the ticket sale and the BLPA ticket check, in each direction. IBMS sees no queue or time inside the terminal. Figures: {when}.'), { when })}
      >
        <Box sx={{ display: 'grid', gridTemplateColumns: '170px repeat(3, minmax(0, 1fr) 16px) minmax(0, 1fr)', rowGap: 1.5, alignItems: 'stretch' }}>
          <Lane title="Departing" text="leaving the port" />
          <StageCard number={1} name="Ticket bought" now={p.sold} nowText={t('tickets')} done={<><B>{formatCount(p.online)}</B> {t('online')} · <B>{formatCount(p.sold - p.online)}</B> {t('at the counter')}</>} />
          <FlowArrow />
          <StageCard number={2} name="BLPA ticket check" now={p.paxOut} nowText={t('checked')} done={t('ticket marked used')} />
          <FlowArrow />
          {immigration}
          <FlowArrow />
          <StageCard name="Departed" kind="outside" now={p.paxOut} nowText={t('passengers')} done={<><B>{formatCount(p.unused)}</B> {t('tickets not yet used')}</>} />

          <Lane title="Arriving" text="coming into the port" />
          <StageCard name="Arrived at the border" kind="outside" done={t('on foot or off a bus')} />
          <FlowArrow />
          {immigration}
          <FlowArrow />
          <StageCard number={2} name="BLPA ticket check" now={p.paxIn} nowText={t('checked')} done={t('ticket checked on arrival')} />
          <FlowArrow />
          <StageCard name="Left the terminal" kind="other" done={t('not recorded separately')} />

          {port.hasBus && (
            <>
              <Lane title="Buses" text="recorded by vehicle" />
              <StageCard number={1} name="Arrived at bus terminal" now={p.bus} nowText={t('buses')} done={when} />
              <FlowArrow />
              <StageCard number={2} name="Recorded and billed" now={live.busesInTerminal} nowText={t('at the terminal now')} done={t('the terminal desk records each bus')} />
              <FlowArrow />
              <StageCard number={3} name="Paid by the operator" status={live.busesUnpaid ? 'Unpaid' : null} now={live.busesUnpaid} nowText={t('not yet paid')}
                done={<><B>{formatCount(Math.max(0, p.bus - live.busesUnpaid))}</B> {t('paid')}</>} />
              <FlowArrow />
              <StageCard name="Left" kind="outside" done={t('passengers rejoin after the checks')} />
            </>
          )}
        </Box>
      </FlowCard>

      <LowRow>
        {[
          <InOutChart key="chart" title={fill(t('Passengers, {by}'), { by: t(period === 'week' ? 'day by day' : 'hour by hour') })}
            series={p.series} inKey="paxIn" outKey="paxOut" inLabel="Arrived" outLabel="Departed" inColour={orange} outColour={theme.palette.warning.text} period={period} />,
          <Tickets key="tickets" p={p} period={period} />,
          <ChargeHeads key="heads" title="Passenger charges" period={period} color="warning.main"
            heads={port.hasBus ? ['Facilities charge', 'Convenience fee', 'Bus terminal fee'] : ['Facilities charge', 'Convenience fee']}
            values={port.hasBus ? [p.facilityRev, p.convenienceRev, p.busRev] : [p.facilityRev, p.convenienceRev]} />,
        ]}
      </LowRow>
    </>
  );
}

function Lane({ title, text }) {
  return (
    <Box sx={{ pl: 1.5, mr: 1.5, borderLeft: (th) => `3px solid ${th.palette.warning.main}`, alignSelf: 'center' }}>
      <LaneLabel title={title} text={text} />
    </Box>
  );
}

// The day's ticket reconciliation: sold against used at the BLPA check, and how many were bought online.
function Tickets({ p, period }) {
  const t = useT();
  const used = p.sold ? Math.round((p.paxOut / p.sold) * 100) : 0;
  const onlineShare = p.paxOut ? Math.round((p.online / p.paxOut) * 100) : 0;
  const tiles = [[formatCount(p.sold), 'sold'], [`${onlineShare}%`, 'bought online'], [formatCount(p.unused), 'not yet used']];
  return (
    <SectionCard title="Tickets" subheader={fill(t('{when}, daily reconciliation'), { when: t(periodName(period)) })} sx={{ height: '100%' }} contentSx={{ px: 3, pb: 3 }}>
      <Stack direction="row" justifyContent="space-between" alignItems="baseline" sx={{ mb: 0.75 }}>
        <Typography variant="subtitle2">{t('Tickets used')} <Typography component="span" variant="body2" color="text.secondary">{fill(t('{used} of {sold} sold'), { used: formatCount(p.paxOut), sold: formatCount(p.sold) })}</Typography></Typography>
        <Typography variant="subtitle2">{used}%</Typography>
      </Stack>
      <Box aria-hidden sx={{ height: 8, borderRadius: 4, bgcolor: 'background.neutral' }}>
        <Box sx={{ width: `${used}%`, height: '100%', borderRadius: 4, bgcolor: 'warning.main' }} />
      </Box>
      <Box sx={{ display: 'grid', gap: 1.5, gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', mt: 2.5 }}>
        {tiles.map(([value, label]) => (
          <Box key={label} sx={{ p: 1.5, borderRadius: 1.5, bgcolor: 'background.neutral' }}>
            <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>{value}</Typography>
            <Typography variant="caption" color="text.secondary">{t(label)}</Typography>
          </Box>
        ))}
      </Box>
      <Divider sx={{ my: 1.5, borderStyle: 'dashed' }} />
      <Typography variant="caption" color="text.secondary">{t("Immigration's count is not in IBMS.")}</Typography>
    </SectionCard>
  );
}

const periodName = (period) => ({ today: 'Today', yesterday: 'Yesterday', week: 'Last 7 days' })[period];
