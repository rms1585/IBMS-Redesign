import { useMemo } from 'react';
import { Link as RouterLink, useNavigate } from 'react-router-dom';
import { Alert, Box, Button, Divider, Grid2 as Grid, MenuItem, Stack, Tab, Tabs, TextField, ToggleButton, ToggleButtonGroup } from '@mui/material';
import { useTheme } from '@mui/material/styles';
import { PageHeader } from '../components/common';
import { LogoutRoundedIcon, TvRoundedIcon } from '../components/icons';
import { clockLabel, PILOT_PORTS, portOperations } from '../data/portOperations';
import { useT } from '../i18n/LanguageContext';
import ExportView from './operations/ExportView';
import HqView from './operations/HqView';
import ImportView from './operations/ImportView';
import PaxView from './operations/PaxView';
import RailView from './operations/RailView';
import InOutChart from './operations/InOutChart';
import { fill, JOURNEYS, journeysOf, PERIODS } from './operations/journeys';
import JourneyTable from './operations/JourneyTable';
import SpaceUsed from './operations/SpaceUsed';
import useFreshness from './operations/useFreshness';
import useOperationsState, { ALL_PORTS } from './operations/useOperationsState';

const JOURNEY_VIEWS = { imp: ImportView, exp: ExportView, pax: PaxView, rail: RailView };

// Port operations (M-11, 2026-12-10), from the port-operations wireframe and the UI/UX audit's review:
// every journey against usual, the hour-by-hour trend and the space used. Demo figures.
// The TV display (/operations/tv) shows this same page on one screen (`tv`): the journey table beside the
// charts and space used, and an Exit button in place of the TV button (product owner, 2026-12-13).
export default function PortOperations({ tv = false }) {
  const t = useT();
  const navigate = useNavigate();
  const state = useOperationsState();
  const { updatedAt, now, state: freshness } = useFreshness();
  const minute = clockLabel(now);
  // The figures follow the time of day, so they are worked out again each minute.
  const port = useMemo(() => portOperations(state.port, now), [state.port, minute]);
  const JourneyView = JOURNEY_VIEWS[state.journey];
  const span = state.period === 'today' ? fill(t('today 00:00 to {now}'), { now: minute }) : t(PERIODS[state.period].name);

  return (
    <>
      <PageHeader
        title="Dashboard"
        // The TV has the width to keep the summary on one line (product owner, 2026-12-13).
        subtitleSx={tv ? { maxWidth: 'none', whiteSpace: 'nowrap' } : undefined}
        sx={tv ? { mb: 2 } : undefined}
        subtitle={`${state.allPorts ? fill(t('All ports ({n})'), { n: PILOT_PORTS.length }) : port.name}, ${span}, ${t(PERIODS[state.period].comparison)}. ${fill(t('Updated {at}'), { at: clockLabel(updatedAt) })}. ${t('Demonstration figures.')}`}
        action={(
          <Stack direction="row" spacing={1.5} flexWrap="wrap" useFlexGap>
            {state.canPickPort && (
              <TextField select size="small" label={t('Port')} value={state.allPorts ? ALL_PORTS : state.port} onChange={(e) => state.setPort(e.target.value)} sx={{ minWidth: 180 }}>
                <MenuItem value={ALL_PORTS}>{fill(t('All ports ({n})'), { n: PILOT_PORTS.length })}</MenuItem>
                <Divider />
                {PILOT_PORTS.map((pp) => <MenuItem key={pp.code} value={pp.code}>{pp.name}</MenuItem>)}
              </TextField>
            )}
            <ToggleButtonGroup size="small" exclusive value={state.period} onChange={(_, v) => v && state.setPeriod(v)} aria-label={t('Period')}>
              {Object.entries(PERIODS).map(([key, pd]) => <ToggleButton key={key} value={key}>{t(pd.label)}</ToggleButton>)}
            </ToggleButtonGroup>
            {tv ? (
              <Button variant="outlined" color="inherit" startIcon={<LogoutRoundedIcon />} onClick={() => navigate(`/operations?${state.search}`)} aria-label={t('Exit TV display')}>
                {t('Exit TV')}
              </Button>
            ) : (
              <Button variant="outlined" color="inherit" startIcon={<TvRoundedIcon />} component={RouterLink} to={`/operations/tv?${state.search}`} aria-label={t('TV display')}>
                {t('TV')}
              </Button>
            )}
          </Stack>
        )}
      />
      {freshness !== 'live' && (
        <Alert severity={freshness === 'offline' ? 'error' : 'warning'} sx={{ mb: 3 }} role="status">
          {fill(t(freshness === 'offline' ? 'Connection lost. The figures are from {at}.' : 'Not updated since {at}. The figures may be out of date.'), { at: clockLabel(updatedAt) })}
        </Alert>
      )}
      {state.allPorts ? <HqView period={state.period} now={now} onOpenPort={state.setPort} /> : (
        <>
          <Tabs
            value={state.journey} onChange={(_, v) => state.setJourney(v)} variant="scrollable" allowScrollButtonsMobile
            // The TV canvas is scaled, and the sliding indicator measures the scaled tab, so it lands short and
            // off-centre; there the selected tab draws its own underline instead.
            sx={{ mb: tv ? 2 : 3, ...(tv && { '& .MuiTabs-indicator': { display: 'none' }, '& .MuiTab-root.Mui-selected': { boxShadow: (th) => `inset 0 -2px 0 ${th.palette.mode === 'light' ? th.palette.grey[800] : th.palette.common.white}` } }) }}
          >
            {journeysOf(port).map((j) => {
              const Icon = JOURNEYS[j].Icon;
              return <Tab key={j} value={j} label={t(JOURNEYS[j].label)} icon={Icon ? <Icon fontSize="small" /> : undefined} iconPosition="start" sx={{ minHeight: 48 }} />;
            })}
          </Tabs>
          {JourneyView
            ? <JourneyView port={port} period={state.period} />
            : <Overview port={port} period={state.period} onOpen={state.setJourney} tv={tv} />}
        </>
      )}
    </>
  );
}

// Every journey at once: the journey table, the in-and-out charts and the space used. The Needs attention strip
// (AttentionStrip) is off for now (product owner, 2026-12-13); the TV screen still shows it.
function Overview({ port, period, onOpen, tv }) {
  const t = useT();
  const theme = useTheme();
  const p = port.periods[period];
  const by = t(period === 'week' ? 'day by day' : 'hour by hour');
  if (tv) {
    // One screen: the table at its full width on the left, the charts and space used stacked on the right.
    const chartHeight = port.hasPax ? 102 : 264;
    return (
      <Box sx={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) 520px', gap: 3, alignItems: 'stretch' }}>
        <JourneyTable port={port} period={period} onOpen={onOpen} fill />
        {/* Cards keep their own height here; the charts share whatever the table leaves over. */}
        <Stack gap={2} sx={{ '& > .MuiCard-root': { height: 'auto' }, '& > .MuiCard-root:not(:last-of-type)': { flex: 1 } }}>
          <InOutChart
            title={fill(t('Trucks in and out, {by}'), { by })} chartHeight={chartHeight}
            series={p.series} inKey="in" outKey="out" inLabel="In" outLabel="Out"
            inColour={theme.palette.primary.main} outColour={theme.palette.info.main} period={period}
          />
          {port.hasPax && (
            <InOutChart
              title={fill(t('Passengers, {by}'), { by })} chartHeight={chartHeight}
              series={p.series} inKey="paxIn" outKey="paxOut" inLabel="Arrived" outLabel="Departed"
              inColour={theme.palette.warning.main} outColour={theme.palette.warning.text} period={period}
            />
          )}
          <SpaceUsed live={port.live} />
        </Stack>
      </Box>
    );
  }
  return (
    <>
      <Box sx={{ mb: 3 }}>
        <JourneyTable port={port} period={period} onOpen={onOpen} />
      </Box>
      <Grid container spacing={3}>
        <Grid size={{ xs: 12, md: 6, xl: 4 }}>
          <InOutChart
            title={fill(t('Trucks in and out, {by}'), { by })}
            series={p.series} inKey="in" outKey="out" inLabel="In" outLabel="Out"
            inColour={theme.palette.primary.main} outColour={theme.palette.info.main} period={period}
          />
        </Grid>
        {port.hasPax && (
          <Grid size={{ xs: 12, md: 6, xl: 4 }}>
            <InOutChart
              title={fill(t('Passengers, {by}'), { by })}
              series={p.series} inKey="paxIn" outKey="paxOut" inLabel="Arrived" outLabel="Departed"
              inColour={theme.palette.warning.main} outColour={theme.palette.warning.text} period={period}
            />
          </Grid>
        )}
        <Grid size={{ xs: 12, md: port.hasPax ? 12 : 6, xl: 4 }}>
          <SpaceUsed live={port.live} />
        </Grid>
      </Grid>
    </>
  );
}
