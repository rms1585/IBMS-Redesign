import { useEffect, useMemo, useState } from 'react';
import { Box, ButtonBase, Stack, Tooltip, Typography } from '@mui/material';
import { formatCount } from '../../../demo/format';
import { Plate } from '../../../demo/ui';
import { useT } from '../../../i18n/LanguageContext';
import { hhmm, now } from '../../../live/clock';
import { attentionPlaces, countTrucks, findTruck, lastHour, PORT_CODES, world } from '../../../live/trucks';
import { duration, REASON, say, STATUS } from '../../../live/wording';
import CameraFeed from './CameraFeed';
import { placeName, RowArrow, RowButton } from './parts';

const AT_MOST = 3;
const FEW_SHEDS = 8;

// The band under the map (product owner's mock-up, 2026-12-21): a few small panels side by side, each one short look.
// A port has four: what needs attention, how full the sheds are, the last hour and what has just happened. All
// ports drop the sheds. On narrow screens the panels wrap; the hairlines between them are the band's own colour
// showing through a 1px gap, so they stay right however the panels wrap.
export function LiveBand({ port, onOpen }) {
  const codes = port ? [port.code] : PORT_CODES;
  return (
    <Box
      sx={{
        gridArea: 'band', minWidth: 0, minHeight: 0, display: 'grid', gap: '1px', bgcolor: 'divider', borderRadius: 2, overflow: 'hidden', boxShadow: (th) => th.customShadows?.card,
        gridTemplateColumns: 'minmax(0, 1fr)',
        '@container (min-width: 480px)': { gridTemplateColumns: 'repeat(2, minmax(0, 1fr))' },
        // Beside the map the band keeps one row. Each panel has a floor width, so where the map is narrow the band
        // scrolls sideways rather than squeezing its panels (product owner, 2026-12-21).
        '@container (min-width: 720px)': {
          gridTemplateColumns: port
            ? 'minmax(200px, 1.45fr) minmax(150px, 1.05fr) minmax(170px, 1.2fr) minmax(190px, 1.3fr)'
            : 'minmax(220px, 1.3fr) minmax(170px, 1fr) minmax(260px, 1.7fr)',
          gridTemplateRows: 'minmax(0, 1fr)', overflowX: 'auto', overflowY: 'hidden', scrollbarWidth: 'thin',
        },
      }}
    >
      {port ? <PlacesAttention port={port} onOpen={onOpen} /> : <PortsAttention onOpen={onOpen} />}
      {port && <Storage port={port} onOpen={onOpen} />}
      <LastHour codes={codes} port={port} />
      <Activity code={port?.code ?? null} onOpen={onOpen} />
    </Box>
  );
}

// Every text in the band is the theme's dense size, micro (11px), so the short band shows more; weight, not size,
// tells the title, the names and the notes apart (product owner, 2026-12-21).
function Column({ title, note, children, footer }) {
  const t = useT();
  return (
    <Box component="section" sx={{ minWidth: 0, minHeight: 0, display: 'flex', flexDirection: 'column', bgcolor: 'background.paper', px: 1.5, pt: 0.75, pb: 1 }}>
      {/* The note has a line of its own, kept even when empty, so every panel's content starts at the same height. */}
      <Box sx={{ mb: 0.25, minWidth: 0, flexShrink: 0 }}>
        <Typography variant="micro" component="h3" noWrap sx={{ display: 'block', fontWeight: 700 }}>{t(title)}</Typography>
        <Typography variant="micro" color="text.secondary" noWrap component="div" sx={{ display: 'block', minHeight: (th) => `${th.typography.micro.lineHeight}em` }}>{note}</Typography>
      </Box>
      {/* The band is short, so what does not fit scrolls inside the panel; the page does not. 8px each side is room
          for the rows' hover background, which reaches past the text; 240px caps a panel where the layout is stacked. */}
      <Box sx={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', maxHeight: 240, overflowY: 'auto', overflowX: 'hidden', mx: -1, px: 1, scrollbarWidth: 'thin' }}>{children}</Box>
      {footer && <Typography variant="micro" color="text.secondary" noWrap component="p" title={typeof footer === 'string' ? footer : undefined} sx={{ mt: 'auto', pt: 0.75, borderTop: 1, borderColor: 'divider', flexShrink: 0 }}>{footer}</Typography>}
    </Box>
  );
}

// "47 trucks, 2 held up": how many are late, red only for the held-up part.
function lateNote(t, count) {
  const late = count.over + count.blocked;
  if (!late) return null;
  return (
    <>
      {say(t, [late === 1 ? '1 truck' : '{n} trucks', { n: formatCount(late) }])}
      {count.blocked > 0 && <>, <Box component="span" sx={{ color: 'error.text', fontWeight: 600 }}>{say(t, ['{n} held up', { n: count.blocked }])}</Box></>}
    </>
  );
}

function AttentionRow({ held, name, why, count, note, onClick }) {
  return (
    <RowButton onClick={onClick} sx={{ py: 0.25, gap: 1, alignItems: 'center' }}>
      <Box aria-hidden sx={{ width: 3, alignSelf: 'stretch', borderRadius: 1, bgcolor: held ? 'error.main' : 'warning.main', flexShrink: 0 }} />
      {/* Name and count on the first line, why and how long on the second, so the name has the row's whole width. */}
      <Box sx={{ flex: 1, minWidth: 0 }}>
        <Stack direction="row" alignItems="baseline" gap={1}>
          <Typography variant="micro" fontWeight={600} noWrap sx={{ flex: 1 }}>{name}</Typography>
          <Typography variant="micro" sx={{ fontWeight: 700, fontVariantNumeric: 'tabular-nums' }}>{count}</Typography>
        </Stack>
        <Stack direction="row" alignItems="baseline" gap={1}>
          <Typography variant="micro" color="text.secondary" noWrap component="p" title={why} sx={{ flex: 1 }}>{why}</Typography>
          <Typography variant="micro" color="text.secondary" component="p" sx={{ whiteSpace: 'nowrap' }}>{note}</Typography>
        </Stack>
      </Box>
    </RowButton>
  );
}

const Calm = () => { const t = useT(); return <Typography variant="micro" component="p" color="text.secondary" sx={{ mt: 1 }}>{t('No truck has waited longer than usual.')}</Typography>; };

function PlacesAttention({ port, onOpen }) {
  const t = useT();
  const places = attentionPlaces(port);
  return (
    <Column title="Needs attention" note={lateNote(t, countTrucks(port.trucks))}>
      {!places.length && <Calm />}
      {places.slice(0, AT_MOST).map((p) => (
        <AttentionRow
          key={p.place} held={p.held > 0} name={say(t, placeName(port, p.place))} why={t(REASON[p.why])} count={p.count}
          note={say(t, ['longest {time}', { time: duration(p.longest) }])} onClick={() => onOpen({ type: 'place', place: p.place })}
        />
      ))}
    </Column>
  );
}

// All ports: the ports with the most trucks waiting too long, held up first.
function PortsAttention({ onOpen }) {
  const t = useT();
  const rows = PORT_CODES.map((code) => ({ port: world.ports[code], count: countTrucks(world.ports[code].trucks) }))
    .filter(({ count }) => count.over + count.blocked)
    .sort((a, b) => (b.count.blocked > 0) - (a.count.blocked > 0) || (b.count.over + b.count.blocked) - (a.count.over + a.count.blocked));
  return (
    <Column title="Needs attention" note={lateNote(t, countTrucks(PORT_CODES.flatMap((code) => world.ports[code].trucks)))}>
      {!rows.length && <Calm />}
      {rows.slice(0, AT_MOST).map(({ port, count }) => (
        <AttentionRow
          key={port.code} held={count.blocked > 0} name={t(port.name)} why={count.blocked ? say(t, ['{n} held up', { n: count.blocked }]) : t('Waiting too long')}
          count={count.over + count.blocked} note={say(t, ['of {n} in port', { n: formatCount(count.inPort) }])} onClick={() => onOpen({ type: 'port', port: port.code })}
        />
      ))}
    </Column>
  );
}

// One column per shed, as tall as the shed is full; amber when it is full, as on the map. A port with a few sheds
// names each one and its level; a big port (Benapole has 42) shows them all as thin columns, so the band still
// shows which part of the port is full, and each opens on hover and click like the rest.
function Storage({ port, onOpen }) {
  const t = useT();
  const { sheds } = port.site;
  const stored = sheds.reduce((s, shed) => s + shed.full * shed.capacity, 0);
  const capacity = sheds.reduce((s, shed) => s + shed.capacity, 0);
  const full = sheds.filter((shed) => shed.full >= 0.95).length;
  const few = sheds.length <= FEW_SHEDS;
  return (
    <Column
      title="Storage" note={say(t, ['{used} of {cap} t', { used: formatCount(Math.round(stored)), cap: formatCount(capacity) }])}
      footer={few ? null : say(t, [full === 1 ? '1 of {of} sheds full' : '{n} of {of} sheds full', { n: full, of: sheds.length }])}
    >
      <Stack direction="row" gap={few ? 0.75 : '2px'} sx={{ flex: 1, minHeight: 48, mt: 0.5 }}>
        {sheds.map((shed) => {
          const percent = Math.round(shed.full * 100);
          const label = say(t, ['Shed {n}, {p}% full', { n: shed.n, p: percent }]);
          return (
            <Tooltip key={shed.n} title={few ? '' : label} disableInteractive>
              <ButtonBase
                onClick={() => onOpen({ type: 'shed', shed: shed.n })} aria-label={label}
                sx={{
                  flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 0.25, borderRadius: 0.5,
                  '&:hover .shed-name': { color: 'text.primary', textDecoration: 'underline' }, '&:hover .shed-level': { opacity: 0.8 },
                  '&.Mui-focusVisible': { outline: 2, outlineColor: 'primary.main' },
                }}
              >
                {few && <Typography variant="micro" fontWeight={600} aria-hidden sx={{ fontVariantNumeric: 'tabular-nums' }}>{percent}%</Typography>}
                <Box aria-hidden sx={{ flex: 1, width: '100%', maxWidth: 36, display: 'flex', alignItems: 'flex-end', bgcolor: 'background.neutral', borderRadius: '2px 2px 0 0', overflow: 'hidden' }}>
                  <Box className="shed-level" sx={{ width: '100%', height: `${Math.min(100, percent)}%`, bgcolor: shed.full >= 0.95 ? 'warning.main' : 'grey.500' }} />
                </Box>
                {few && <Typography className="shed-name" variant="micro" color="text.secondary" aria-hidden noWrap>{shed.n === 1 ? say(t, ['Shed {n}', { n: 1 }]) : shed.n}</Typography>}
              </ButtonBase>
            </Tooltip>
          );
        })}
      </Stack>
      {!few && (
        <Stack direction="row" justifyContent="space-between" aria-hidden sx={{ mt: 0.25, flexShrink: 0 }}>
          {[1, sheds.length].map((n) => <Typography key={n} variant="micro" color="text.secondary">{say(t, ['Shed {n}', { n }])}</Typography>)}
        </Stack>
      )}
    </Column>
  );
}

// Trucks in and out over the last hour, in five-minute steps. A port adds how many GPS devices are out in trucks.
function LastHour({ codes, port }) {
  const t = useT();
  const minute = hhmm(now());
  const steps = useMemo(() => lastHour(codes), [codes.join(), minute]);
  const highest = Math.max(2, ...steps.flatMap((s) => [s.in, s.out]));
  const total = (key) => steps.reduce((s, step) => s + step[key], 0);
  const count = port && countTrucks(port.trucks);
  const devices = port && say(t, ['{n} of {of} GPS devices in trucks', { n: formatCount(count.tracked), of: formatCount(Math.max(port.devices, count.tracked)) }]);
  const lost = port && (count.noSignal || count.lowBattery) ? say(t, ['{lost} without a signal, {low} with a low battery', { lost: count.noSignal, low: count.lowBattery }]) : '';
  const key = (word, colour, n) => (
    <Stack component="span" direction="row" alignItems="center" gap={0.5}>
      <Box component="span" sx={{ width: 8, height: 8, borderRadius: '2px', bgcolor: colour }} />
      {n} {t(word)}
    </Stack>
  );
  return (
    <Column
      title="Last hour"
      note={<Stack component="span" direction="row" gap={1.25}>{key('in', 'text.primary', total('in'))}{key('out', 'grey.400', total('out'))}</Stack>}
      footer={devices && <Box component="span" title={lost ? `${devices}. ${lost}` : devices}>{devices}</Box>}
    >
      <Stack direction="row" alignItems="flex-end" gap={0.5} aria-label={say(t, ['{in} in, {out} out', { in: total('in'), out: total('out') }])} role="img" sx={{ flex: 1, minHeight: 40, mt: 0.5 }}>
        {steps.map((s, i) => (
          <Stack key={i} direction="row" alignItems="flex-end" gap="1px" sx={{ flex: 1, height: '100%' }}>
            {[[s.in, 'text.primary'], [s.out, 'grey.400']].map(([v, colour]) => <Box key={colour} sx={{ flex: 1, minHeight: 2, height: `${(v / highest) * 100}%`, bgcolor: colour, borderRadius: '2px 2px 0 0' }} />)}
          </Stack>
        ))}
      </Stack>
      <Stack direction="row" justifyContent="space-between" aria-hidden sx={{ mt: 0.25, flexShrink: 0 }}>
        {[hhmm(now() - 3600), hhmm(now() - 1800), t('now')].map((x) => <Typography key={x} variant="micro" color="text.secondary">{x}</Typography>)}
      </Stack>
    </Column>
  );
}

// Movements as they happen, newest first, one line each; the list scrolls for the earlier ones. `code` limits it to
// one port. A truck still in the port opens from its row.
function Activity({ code, onOpen }) {
  const t = useT();
  const rows = world.feed.filter((f) => !code || f.port === code).slice(0, 30);
  return (
    <Column title="Activity">
      {!rows.length && <Typography variant="micro" component="p" color="text.secondary" sx={{ mt: 1 }}>{t('Movements appear here as they happen.')}</Typography>}
      <>
        {rows.map((f) => {
          const truck = code && findTruck(f.truck);
          const body = (
            <>
              <Typography variant="micro" color="text.secondary" component="time" sx={{ fontVariantNumeric: 'tabular-nums', flexShrink: 0, width: 36 }}>{hhmm(f.at)}</Typography>
              <Typography variant="micro" component="span" noWrap sx={{ minWidth: 0, flex: 1 }}>
                {!code && <Box component="b" sx={{ fontWeight: 600 }}>{t(f.portName)} </Box>}
                <Plate sx={{ fontSize: 'inherit', lineHeight: 'inherit' }}>{f.plate}</Plate>{' '}
                <Box component="span" sx={{ color: f.kind === 'held' ? 'error.text' : 'text.secondary' }}>{say(t, f.text)}</Box>
              </Typography>
            </>
          );
          const key = `${f.truck}-${f.at}-${f.text[0]}`;
          return truck
            ? <RowButton key={key} onClick={() => onOpen({ type: 'truck', truck })} sx={{ py: 0.5, gap: 1, alignItems: 'center' }}>{body}</RowButton>
            : <Stack key={key} direction="row" alignItems="center" gap={1} sx={{ py: 0.5 }}>{body}</Stack>;
        })}
      </>
    </Column>
  );
}

export function CamerasPanel({ port }) {
  // One column filling the panel's height, as in the mock-up (product owner, 2026-12-21); two across where the layout
  // is stacked and the panel is wide. All four always show: a short window makes the pictures smaller, never scrolls.
  return (
    <Box
      sx={{
        py: 1.25, display: 'grid', gap: 1.25, gridTemplateColumns: { xs: 'minmax(0, 1fr)', sm: 'repeat(2, minmax(0, 1fr))' },
        '@container (min-width: 720px)': { height: '100%', gridTemplateColumns: 'minmax(0, 1fr)', gridAutoRows: 'minmax(0, 1fr)' },
      }}
    >
      {cameraPlaces(port).map((cameras, i) => <CameraTile key={cameras[0].id} cameras={cameras} order={i} />)}
    </Box>
  );
}

// The panel header: all cameras when each has its own tile, otherwise how many of them are on screen.
export const cameraCount = (t, port) => {
  const total = port.site.cameras.length;
  const shown = cameraPlaces(port).length;
  return say(t, shown < total ? ['{n} of {of} on screen', { n: shown, of: total }] : ['{n} live', { n: total }]);
};

// The cameras of a port grouped by the place they watch: border gate, weighbridges, inland weighbridges, inland gate.
export const cameraPlaces = (port) => {
  const { cameras } = port.site;
  return [...new Set(cameras.map((c) => c.at))].map((at) => cameras.filter((c) => c.at === at));
};

// The pictures come over the internet, so the panel plays one stream per place. Each tile has a view switcher, and a
// place with more than one camera also steps to its next view every ten seconds, the tiles one after another rather
// than all at once. Stepping by hand restarts the wait, and a tile under the pointer stays on its view.
const CAMERA_EVERY = 10000;
function CameraTile({ cameras, order }) {
  const [shown, setShown] = useState(0);
  const [stepped, setStepped] = useState(false);
  const [held, setHeld] = useState(false);
  const count = cameras.length;
  const step = (by) => { setStepped(true); setShown((i) => (i + by + count) % count); };
  useEffect(() => {
    if (count < 2 || held) return undefined;
    const timer = setTimeout(() => step(1), CAMERA_EVERY + (stepped ? 0 : (order * CAMERA_EVERY) / 4));
    return () => clearTimeout(timer);
  }, [shown, held, count, order, stepped]);
  const camera = cameras[shown % count];
  return (
    <Box onPointerEnter={() => setHeld(true)} onPointerLeave={() => setHeld(false)} onFocus={() => setHeld(true)} onBlur={() => setHeld(false)} sx={{ minHeight: 0, display: 'flex', flexDirection: 'column', '& > figure': { flex: 1 } }}>
      <CameraFeed camera={camera} fill views={{ index: shown % count, count, onStep: step }} />
    </Box>
  );
}

// All ports, busiest first. Opening one shows its card. The panel's own header names the list.
export function PortsPanel({ onOpen }) {
  const t = useT();
  const rows = PORT_CODES.map((code) => ({ port: world.ports[code], count: countTrucks(world.ports[code].trucks) })).sort((a, b) => b.count.inPort - a.count.inPort);
  return (
    <Box sx={{ py: 1 }}>
      {rows.map(({ port, count }) => {
        const late = count.over + count.blocked;
        return (
          <RowButton key={port.code} onClick={() => onOpen({ type: 'port', port: port.code })}>
            <Box sx={{ flex: 1, minWidth: 0 }}>
              <Stack direction="row" justifyContent="space-between" gap={1}>
                <Typography variant="subtitle2">{t(port.name)}</Typography>
                <Typography variant="subtitle2">{say(t, ['{n} in port', { n: count.inPort }])}</Typography>
              </Stack>
              <Typography variant="body2" color="text.secondary">{say(t, ['{moving} moving, {queued} at the gates, {outside} outside, tracked', count])}</Typography>
              <StatusBar count={count} />
              {late > 0 && <Typography variant="body2" sx={{ color: 'warning.text' }}>{say(t, ['{n} waiting too long or held up', { n: late }])}</Typography>}
              {port.site.weighbridgeDown && <Typography variant="body2" sx={{ color: 'error.text' }}>{say(t, ['Weighbridge down since {at}', { at: port.site.weighbridgeDownSince }])}</Typography>}
            </Box>
            <RowArrow />
          </RowButton>
        );
      })}
    </Box>
  );
}

export const STATUS_COLOUR = { moving: 'text.primary', handling: 'grey.600', waiting: 'grey.400', over: 'warning.main', blocked: 'error.main' };

function StatusBar({ count }) {
  return (
    <Stack direction="row" gap="2px" aria-hidden sx={{ height: 6, my: 0.75, borderRadius: 1, overflow: 'hidden' }}>
      {Object.keys(STATUS).filter((s) => count[s]).map((s) => <Box key={s} sx={{ flex: count[s], bgcolor: STATUS_COLOUR[s] }} />)}
    </Stack>
  );
}
