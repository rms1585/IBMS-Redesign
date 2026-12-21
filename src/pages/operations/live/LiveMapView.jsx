import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Alert, Box, Button, Card, IconButton, Stack, Tab, Tabs, Tooltip, Typography } from '@mui/material';
import { useTheme } from '@mui/material/styles';
import { ChevronLeftRoundedIcon, CloseRoundedIcon } from '../../../components/icons';
import { portOperations } from '../../../data/portOperations';
import { formatCount } from '../../../demo/format';
import { Confirmation } from '../../../demo/ui';
import { useT } from '../../../i18n/LanguageContext';
import { dateNow, hhmm, hhmmss, now, speed } from '../../../live/clock';
import mapColours from '../../../live/mapColours';
import { countTrucks, isQueued, PORT_CODES, setSpeed, start, startJourney, world } from '../../../live/trucks';
import { say } from '../../../live/wording';
import { Detail, titleOf } from './details';
import MapStage, { plain } from './MapStage';
import { ActivityPanel, CamerasPanel, NowPanel, PortsPanel } from './panels';
import { useEverySecond } from './parts';

// Cameras come first (product owner, 2026-12-21): the live pictures are what the desk watches most.
const PORT_TABS = [{ value: 'cameras', label: 'Cameras' }, { value: 'now', label: 'Now' }, { value: 'activity', label: 'Activity' }];
const COUNTRY_TABS = [{ value: 'now', label: 'Ports' }, { value: 'activity', label: 'Activity' }];
const TV_HEIGHT = 780;

// The Live map (from the product owner's mock-up, 2026-12-20): every truck with a GPS device on the port's site plan,
// or, with no `code`, every port on the country. What is picked on the map opens in the side panel, so nothing covers
// the map and the same information is there by keyboard. Demonstration: the trucks are simulated (live/trucks.js).
export default function LiveMapView({ code = null, tv = false, onOpenPort, statusSlot = null }) {
  const t = useT();
  const theme = useTheme();
  // The trucks exist before the first draw and run while the map is on screen.
  const [ready, setReady] = useState(false);
  useLayoutEffect(() => { const stop = start(); setReady(true); return stop; }, []);
  return ready ? <Screen key={code ?? 'all'} code={code} tv={tv} t={t} theme={theme} onOpenPort={onOpenPort} statusSlot={statusSlot} /> : null;
}

function Screen({ code, tv, t, theme, onOpenPort, statusSlot }) {
  useEverySecond();
  const mapRef = useRef(null);
  const panelRef = useRef(null);
  const gridRef = useRef(null);
  const fitHeight = useFitToScreen(gridRef, !tv);
  // A port's map opens on the drawn plan with scan counts (product owner, 2026-12-21): that is what the port can show
  // today, before GPS devices are fitted. Satellite and GPS are one tap away in Map layers. The all-ports map keeps
  // its satellite picture, which is what makes the country readable.
  const [options, setOptions] = useState({ filter: 'all', picture: !code, gps: !code });
  const [tab, setTab] = useState((code ? PORT_TABS : COUNTRY_TABS)[0].value);
  // What is open in the panel, with the way back: a place, then a truck in it.
  const [trail, setTrail] = useState([]);
  const [follow, setFollow] = useState(false);
  const [highlight, setHighlight] = useState(null);
  const [message, setMessage] = useState(null);
  const [run, setRun] = useState(world.id);
  // The trucks were built afresh (back to live, midnight): anything open belongs to the old run.
  if (run !== world.id) { setRun(world.id); setTrail([]); setFollow(false); }

  const port = code ? world.ports[code] : null;
  const pick = trail[trail.length - 1];
  const truck = pick?.type === 'truck' ? pick.truck : null;
  const minute = hhmm(now());
  const today = useMemo(() => Object.fromEntries(PORT_CODES.map((c) => [c, portOperations(c, dateNow()).periods.today])), [minute]);
  const colours = useMemo(() => mapColours(theme), [theme]);
  const view = { port: code, colours, ...options, truck, follow, highlight, unit: tv ? 1.3 : 1, still: tv };

  useEffect(() => {
    if (!highlight) return undefined;
    const timer = setTimeout(() => setHighlight(null), 6000);
    return () => clearTimeout(timer);
  }, [highlight]);
  // On a narrow screen the panel is under the map, so what was picked comes into view.
  useEffect(() => {
    const panel = panelRef.current;
    if (pick && !tv && window.matchMedia(theme.breakpoints.down('md').replace('@media ', '')).matches) panel?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    panel?.querySelector('[data-panel-body]')?.scrollTo(0, 0);
  }, [pick]);

  const open = (next, { fly = true, fresh = false } = {}) => {
    mapRef.current?.stopReplay();
    setTrail((old) => [...(fresh ? [] : old), next]);
    setFollow(next.type === 'truck' && next.truck.moving);
    if (!fly) return;
    if (next.type === 'truck') { if (!options.gps) setOptions((o) => ({ ...o, gps: true })); mapRef.current.showTruck(next.truck); }
    if (next.type === 'place') { mapRef.current.showPlace(next.place); setHighlight(next.place); }
  };
  const pickOnMap = (thing) => {
    if (thing.type === 'edge') { mapRef.current.showPlace(thing.place); return; }
    // A place or a shed was clicked where it is, so the map stays put.
    open(thing, { fly: thing.type === 'truck', fresh: true });
  };
  const back = () => { mapRef.current?.stopReplay(); setTrail((old) => old.slice(0, -1)); setFollow(false); };
  const close = () => { mapRef.current?.stopReplay(); setTrail([]); setFollow(false); };
  const letGo = useCallback(() => setFollow(false), []);

  const search = (text) => {
    const key = plain(text);
    const found = port.trucks.find((k) => plain(k.plate) === key) ?? port.trucks.find((k) => plain(k.plate).includes(key));
    if (!found) setMessage(say(t, ['No truck with that number is in {port} now.', { port: port.name }]));
    else if (isQueued(found)) setMessage(say(t, ['{plate} is waiting outside the gate. It is tracked once it gets its GPS device.', { plate: found.plate }]));
    else open({ type: 'truck', truck: found }, { fresh: true });
  };
  const followJourney = (type, atSpeed) => {
    const started = startJourney(code, type, atSpeed);
    setRun(world.id);
    setOptions((o) => ({ ...o, filter: 'all', gps: true }));
    open({ type: 'truck', truck: started }, { fresh: true });
    setFollow(true);
  };
  const showCamera = (camera) => { letGo(); mapRef.current.show(camera.look); };
  const truckActions = truck && {
    follow,
    onFollow: () => { mapRef.current.stopReplay(); setFollow(!follow); },
    onJourney: () => { setFollow(false); mapRef.current.showJourney(truck); },
    onReplay: () => { setFollow(false); if (!mapRef.current.replay(truck)) setMessage(t('Nothing to replay yet: the truck has only just come in.')); },
  };

  return (
    <>
      {statusSlot && createPortal(<LiveStatus port={port} gps={options.gps} />, statusSlot)}
      <Strip ports={port ? [port] : PORT_CODES.map((c) => world.ports[c])} today={today} />
      <Box
        ref={gridRef}
        sx={{
          display: 'grid', gap: 2, gridTemplateColumns: { xs: 'minmax(0, 1fr)', md: `minmax(0, 1fr) ${tv ? 460 : 380}px` },
          ...(tv ? { height: TV_HEIGHT } : { height: { md: fitHeight ?? 540 } }),
        }}
      >
        <Card sx={{ position: 'relative', height: { xs: 420, md: 'auto' }, minHeight: 0 }}>
          <MapStage
            port={port} view={view} mapRef={mapRef} options={options} onOptions={(change) => { if (change.gps === false) close(); setOptions((o) => ({ ...o, ...change })); }}
            onPick={pickOnMap} onLetGo={letGo} onSearch={search} onSpeed={setSpeed} onJourney={followJourney} tv={tv}
          />
          {speed() > 1 && (
            <Alert
              severity="info" data-map-overlay
              action={<Button size="small" color="inherit" onClick={() => setSpeed(1)}>{t('Back to live')}</Button>}
              sx={{ position: 'absolute', top: 64, left: 12, boxShadow: 4, py: 0, alignItems: 'center' }}
            >
              {say(t, ['Demo speed ×{n}: {at} in the port', { n: speed(), at: hhmm(now()) }])}
            </Alert>
          )}
        </Card>
        <Card ref={panelRef} component="section" aria-label={t('Live map details')} sx={{ display: 'flex', flexDirection: 'column', minHeight: 0, scrollMarginTop: 80 }}>
          {/* One fixed height for the tabs and for the Back bar, so opening a place does not move the panel's content. */}
          <Stack direction="row" alignItems={pick ? 'center' : 'flex-end'} gap={1} sx={{ px: 2, height: 56, flexShrink: 0, borderBottom: 1, borderColor: 'divider' }}>
            {pick ? (
              <>
                <Tooltip title={t('Back')}><IconButton edge="start" size="small" aria-label={t('Back')} onClick={back}><ChevronLeftRoundedIcon /></IconButton></Tooltip>
                <Typography variant="h6" component="h2" sx={{ flex: 1, minWidth: 0 }}>{titleOf(pick, port, t)}</Typography>
                <Tooltip title={t('Close')}><IconButton edge="end" size="small" aria-label={t('Close')} onClick={close}><CloseRoundedIcon /></IconButton></Tooltip>
              </>
            ) : (
              <Tabs value={tab} onChange={(_, v) => setTab(v)} aria-label={t('Live map details')} variant="scrollable" sx={{ minHeight: 48, boxShadow: 'none' }}>
                {(port ? PORT_TABS : COUNTRY_TABS).map((o) => <Tab key={o.value} value={o.value} label={t(o.label)} sx={{ minHeight: 48 }} />)}
              </Tabs>
            )}
          </Stack>
          {/* The cameras share the panel's height instead of scrolling; every other view scrolls inside the panel. */}
          <Box data-panel-body sx={{ flex: 1, minHeight: 0, overflowY: { md: !pick && tab === 'cameras' ? 'hidden' : 'auto' }, px: 2, ...(pick && { py: 2 }) }}>
            {pick && <Detail pick={pick} port={port} today={today} onOpen={open} onOpenPort={onOpenPort} onShowCamera={showCamera} truckActions={truckActions} />}
            {!pick && tab === 'now' && (port ? <NowPanel port={port} onOpen={open} /> : <PortsPanel onOpen={open} />)}
            {!pick && tab === 'activity' && <ActivityPanel code={code} onOpen={open} />}
            {!pick && tab === 'cameras' && <CamerasPanel port={port} onShow={showCamera} />}
          </Box>
        </Card>
      </Box>
      <Confirmation text={message} severity="info" onClose={() => setMessage(null)} />
    </>
  );
}

// The clock at the end of the tab row (from the product owner's mock-up): the map's time to the second, and what the
// trucks on it are drawn from. A still dot, not a pulse: the TV must not pulse (Annex 24.8) and the desk does not need to.
function LiveStatus({ port, gps }) {
  const t = useT();
  const demo = speed() > 1;
  return (
    // Phones need the whole row for the tabs, so the clock is left off there.
    <Stack direction="row" alignItems="center" gap={1} sx={{ display: { xs: 'none', sm: 'flex' }, whiteSpace: 'nowrap', color: 'text.secondary' }}>
      <Box aria-hidden sx={{ width: 8, height: 8, borderRadius: '50%', bgcolor: demo ? 'warning.main' : 'success.main' }} />
      <Typography variant="body2" component="span" sx={{ color: 'text.primary', fontWeight: 600 }}>{t(demo ? 'Demo time' : 'Live')}</Typography>
      <Typography variant="body2" component="span" sx={{ fontVariantNumeric: 'tabular-nums' }}>{hhmmss(now())}</Typography>
      {port && <Typography variant="body2" component="span">· {t(gps ? 'GPS' : 'Scans only')}</Typography>}
    </Stack>
  );
}

// The headline figures in one strip. Trucks in and out come from the dashboard, the rest from the map itself.
function Strip({ ports, today }) {
  const t = useT();
  const count = countTrucks(ports.flatMap((p) => p.trucks));
  const sum = (pick) => ports.reduce((s, p) => s + pick(today[p.code]), 0);
  const against = (value, before) => {
    const d = value - before;
    // Signed, so the direction reads at a glance: "+5 vs yesterday", compared at this same time of day.
    return d ? say(t, [d > 0 ? '+{n} vs yesterday' : '−{n} vs yesterday', { n: formatCount(Math.abs(d)) }]) : t('Same as yesterday');
  };
  const [trucksIn, trucksOut] = [sum((p) => p.E), sum((p) => p.L)];
  const figures = [
    ['In port now', count.inPort, say(t, ['{n} inside', { n: formatCount(count.inside) }])],
    ['Trucks in today', trucksIn, against(trucksIn, sum((p) => p.prev.E))],
    ['Trucks out today', trucksOut, against(trucksOut, sum((p) => p.prev.L))],
    ['Outside the port, tracked', count.outside, say(t, ['{n} across the border', { n: count.across }])],
    ['Waiting too long', count.over + count.blocked, say(t, ['{n} held up', { n: count.blocked }])],
  ];
  return (
    <Card sx={{ mb: 2, display: 'grid', gridTemplateColumns: { xs: 'repeat(2, minmax(0, 1fr))', md: 'repeat(5, minmax(0, 1fr))' } }}>
      {figures.map(([label, value, note], i) => (
        // Two lines: the label, then the figure with its short note beside it. A note too long for its column
        // (narrow windows, Bangla) is cut with "…" and shown whole on hover, so the strip never grows a third line.
        <Box key={label} sx={{ px: 2, py: 1, minWidth: 0, borderLeft: { md: i ? 1 : 0 }, borderColor: { md: 'divider' } }}>
          <Typography variant="caption" color="text.secondary" component="p" noWrap>{t(label)}</Typography>
          <Stack direction="row" alignItems="baseline" gap={1} sx={{ minWidth: 0 }}>
            <Typography variant="h6" component="p" sx={{ fontVariantNumeric: 'tabular-nums', lineHeight: 1.3, flexShrink: 0 }}>{formatCount(value)}</Typography>
            <Typography variant="caption" color="text.secondary" component="p" noWrap title={note}>{note}</Typography>
          </Stack>
        </Box>
      ))}
    </Card>
  );
}

// The map and its panel take the height left on screen, so the page itself never scrolls. What sits above and below
// them (title, tabs, figures, page padding) is measured rather than assumed, because it wraps on narrow windows and in
// Bangla. Below MIN_FIT the map would be too small to use, so a very short window scrolls instead.
const MIN_FIT = 360;
function useFitToScreen(ref, on) {
  const [height, setHeight] = useState(null);
  useLayoutEffect(() => {
    if (!on) return undefined;
    const fit = () => {
      const el = ref.current;
      if (!el) return;
      const above = el.getBoundingClientRect().top + window.scrollY;
      // Below the map: anything placed after it, then the padding of the boxes it sits in.
      let below = 0;
      for (let node = el; node && node !== document.body; node = node.parentElement) {
        for (let next = node.nextElementSibling; next; next = next.nextElementSibling) {
          const style = getComputedStyle(next);
          if (style.position === 'fixed' || style.position === 'absolute') continue;
          below += next.getBoundingClientRect().height + parseFloat(style.marginTop) + parseFloat(style.marginBottom);
        }
        if (node !== el) {
          const style = getComputedStyle(node);
          below += parseFloat(style.paddingBottom) + parseFloat(style.borderBottomWidth) + parseFloat(style.marginBottom);
        }
      }
      setHeight(Math.max(MIN_FIT, Math.floor(window.innerHeight - above - below)));
    };
    fit();
    // Anything above the map changing height (a notice, a wrapped title) moves it down, so watch the whole page.
    const observer = new ResizeObserver(fit);
    observer.observe(document.body);
    window.addEventListener('resize', fit);
    return () => { observer.disconnect(); window.removeEventListener('resize', fit); };
  }, [ref, on]);
  return height;
}
