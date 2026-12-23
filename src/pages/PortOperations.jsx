import { lazy, Suspense, useMemo } from 'react';
import { Link as RouterLink, useNavigate } from 'react-router-dom';
import { Alert, Box, Button, Grid2 as Grid, MenuItem, Stack, Tab, Tabs, TextField, ToggleButton, ToggleButtonGroup } from '@mui/material';
import { useTheme } from '@mui/material/styles';
import InTopBar from '../components/InTopBar';
import { LogoutRoundedIcon, TvRoundedIcon } from '../components/icons';
import { clockLabel, PILOT_PORTS, portOperations } from '../data/portOperations';
import { useT } from '../i18n/LanguageContext';
import ExportView from './operations/ExportView';
import HqView from './operations/HqView';
import LiveClock from './operations/LiveClock';
import ImportView from './operations/ImportView';
import PaxView from './operations/PaxView';
import RailView from './operations/RailView';
import InOutChart from './operations/InOutChart';
import { DEFAULT_JOURNEY, fill, JOURNEYS, journeysOf, PERIODS } from './operations/journeys';
import JourneyTable from './operations/JourneyTable';
import SpaceUsed from './operations/SpaceUsed';
import TvFit from './operations/TvFit';
import useFreshness from './operations/useFreshness';
import useOperationsState, { ALL_PORTS } from './operations/useOperationsState';

// Its own file in the build, so the map's pictures and code load only when the map is opened.
const LiveMapView = lazy(() => import('./operations/live/LiveMapView'));

// Below these widths of the page (not the window) the tab row first shows icons for all but the open tab, then puts
// the controls on a line of their own. All ports has two tabs, which keep their names down to the second width.
const COMPACT_BELOW = 1240;
const STACK_BELOW = 900;
// In px, not theme units: sx reads width: 1 as 100% and margin: -1 as -8px.
const visuallyHidden = { position: 'absolute', width: '1px', height: '1px', margin: '-1px', overflow: 'hidden', clip: 'rect(0 0 0 0)', whiteSpace: 'nowrap' };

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
  const isLive = state.journey === 'live';
  // All ports have a summary and the live map; one port has a tab for each of its journeys as well.
  const tabs = state.allPorts ? ['live', 'all'] : journeysOf(port);
  // One port, or every port as head office sees it (product owner, 2026-12-20). A port in-charge has only their own.
  const viewSwitch = state.canPickPort && (
    <ToggleButtonGroup size="small" exclusive value={state.allPorts ? 'hq' : 'port'} onChange={(_, v) => v && state.setAllPorts(v === 'hq')} aria-label={t('View as')}>
      <ToggleButton value="port" sx={{ whiteSpace: 'nowrap' }}>{t('Port in-charge')}</ToggleButton>
      <ToggleButton value="hq" sx={{ whiteSpace: 'nowrap' }}>{t('HQ management')}</ToggleButton>
    </ToggleButtonGroup>
  );

  return (
    <>
      {/* The page's one h1, for screen readers: the title row gave way so the top takes two rows (product owner,
          2026-12-21). The side menu already says where you are. */}
      <Box component="h1" sx={visuallyHidden}>{t('Dashboard')}</Box>
      {/* The view switch sits in the top bar, as in the mock-up; on phones and on the TV (no top bar) it stays on the page. */}
      {viewSwitch && !tv && (
        <>
          <InTopBar><Box sx={{ display: { xs: 'none', md: 'flex' } }}>{viewSwitch}</Box></InTopBar>
          <Box sx={{ display: { md: 'none' }, mb: 2 }}>{viewSwitch}</Box>
        </>
      )}
      {freshness !== 'live' && (
        <Alert severity={freshness === 'offline' ? 'error' : 'warning'} sx={{ mb: 2 }} role="status">
          {fill(t(freshness === 'offline' ? 'Connection lost. The figures are from {at}.' : 'Not updated since {at}. The figures may be out of date.'), { at: clockLabel(updatedAt) })}
        </Alert>
      )}
      {/* One row: the tabs, then the clock and the page's controls (from the mock-up). It follows the room the page
          has, not the window: with less room the tabs other than the open one show only their icon (the name stays for
          screen readers and on hover), and with less still the controls take a line of their own above the tabs. */}
      <Box sx={{ containerType: 'inline-size', mb: tv ? 2 : 3 }}>
        <Stack
          direction="row" alignItems="center" flexWrap="wrap" columnGap={2}
          sx={{
            boxShadow: (th) => `inset 0 -1px 0 ${th.palette.divider}`,
            [`@container (max-width: ${(tabs.length > 2 ? COMPACT_BELOW : STACK_BELOW) - 1}px)`]: {
              '& .MuiTabs-flexContainer': { gap: 2 },
              '& .MuiTab-root': { minWidth: 32 },
              '& .MuiTab-root:not(.Mui-selected) .tab-label': visuallyHidden,
              '& .MuiTab-root:not(.Mui-selected) .MuiTab-icon': { mr: 0 },
              '& .tv-label': visuallyHidden,
              '& .MuiButton-startIcon': { mx: 0 }, '& .page-controls .MuiButton-root': { px: 1 },
            },
            [`@container (max-width: ${STACK_BELOW - 1}px)`]: {
              '& .page-controls': { order: -1, width: '100%', pb: 1, flexWrap: 'wrap' },
            },
          }}
        >
          {tv && viewSwitch}
          <Tabs
            value={tabs.includes(state.journey) ? state.journey : DEFAULT_JOURNEY} onChange={(_, v) => state.setJourney(v)} variant="scrollable" allowScrollButtonsMobile
            // The TV canvas is scaled, and the sliding indicator measures the scaled tab, so it lands short and
            // off-centre; there the selected tab draws its own underline instead.
            sx={{ flex: '1 1 0', minWidth: 160, boxShadow: 'none', ...(tv && { '& .MuiTabs-indicator': { display: 'none' }, '& .MuiTab-root.Mui-selected': { boxShadow: (th) => `inset 0 -2px 0 ${th.palette.primary.main}` } }) }}
          >
            {tabs.map((j) => {
              const Icon = JOURNEYS[j].Icon;
              const label = t(state.allPorts && j === 'all' ? 'Summary' : JOURNEYS[j].label);
              return (
                <Tab
                  key={j} value={j} aria-label={label} title={label} label={<span className="tab-label">{label}</span>}
                  icon={Icon ? <Icon fontSize="small" /> : undefined} iconPosition="start" sx={{ minHeight: 48 }}
                />
              );
            })}
          </Tabs>
          <Stack className="page-controls" direction="row" alignItems="center" gap={1.5} sx={{ flexShrink: 0, py: 0.75 }}>
            <LiveClock />
            {state.canPickPort && (
              <TextField
                select size="small" label={t('Port')} disabled={state.allPorts} value={state.allPorts ? ALL_PORTS : state.port} onChange={(e) => state.setPort(e.target.value)}
                sx={{ width: 150 }}
              >
                {state.allPorts && <MenuItem value={ALL_PORTS}>{fill(t('All ports ({n})'), { n: PILOT_PORTS.length })}</MenuItem>}
                {PILOT_PORTS.map((pp) => <MenuItem key={pp.code} value={pp.code}>{pp.name}</MenuItem>)}
              </TextField>
            )}
            {/* The live map has no period: it is always now. The controls are right-aligned, so leaving it out
                moves nothing on the left: tabs and content stay put. */}
            {!isLive && (
              <ToggleButtonGroup size="small" exclusive value={state.period} onChange={(_, v) => v && state.setPeriod(v)} aria-label={t('Period')}>
                {Object.entries(PERIODS).map(([key, pd]) => <ToggleButton key={key} value={key} sx={{ whiteSpace: 'nowrap' }}>{t(pd.label)}</ToggleButton>)}
              </ToggleButtonGroup>
            )}
            {tv ? (
              <Button variant="outlined" color="inherit" startIcon={<LogoutRoundedIcon />} onClick={() => navigate(`/operations?${state.search}`)} aria-label={t('Exit TV display')} sx={{ minWidth: 40, whiteSpace: 'nowrap' }}>
                <span className="tv-label">{t('Exit TV')}</span>
              </Button>
            ) : (
              <Button variant="outlined" color="inherit" startIcon={<TvRoundedIcon />} component={RouterLink} to={`/operations/tv?${state.search}`} aria-label={t('TV display')} sx={{ minWidth: 40 }}>
                <span className="tv-label">{t('TV')}</span>
              </Button>
            )}
          </Stack>
        </Stack>
      </Box>
      <TvBody tv={tv} viewKey={state.search}>
        {isLive && (
          <Suspense fallback={<Box role="status" sx={{ py: 6, textAlign: 'center', color: 'text.secondary' }}>{t('Loading the map…')}</Box>}>
            <LiveMapView code={state.allPorts ? null : state.port} tv={tv} onOpenPort={state.setPort} />
          </Suspense>
        )}
        {!isLive && state.allPorts && <HqView period={state.period} now={now} onOpenPort={state.setPort} />}
        {!isLive && !state.allPorts && (JourneyView
          ? <JourneyView port={port} period={state.period} />
          : <Overview port={port} period={state.period} onOpen={state.setJourney} tv={tv} />)}
      </TvBody>
    </>
  );
}

// On the TV the view under the tab row shrinks to fit the screen; on a desk it is the page as it is.
function TvBody({ tv, viewKey, children }) {
  return tv ? <TvFit viewKey={viewKey}>{children}</TvFit> : children;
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
