import { Alert, Box, Button, Stack, Typography } from '@mui/material';
import Label from '../../../components/Label';
import { DetailRow } from '../../../components/common';
import { formatCount } from '../../../demo/format';
import { Plate } from '../../../demo/ui';
import { useT } from '../../../i18n/LanguageContext';
import { hhmm, now } from '../../../live/clock';
import { countTrucks, isOutside, lastStop, needsAttention, queueAt, statusOf, taka, trucksAt, world } from '../../../live/trucks';
import { duration, explain, KIND, NEXT, say, stopDone, stopName } from '../../../live/wording';
import CameraFeed from './CameraFeed';
import { Figures, OnDuty, placeName, Section, StatusLabel, TruckRows } from './parts';

const CAMERA_AT = { bgate: 'border', wbI: 'weighbridge', igate: 'inland' };
const GRACE_MINUTES = 15;

// ---------- a truck ----------
export function TruckDetail({ truck, follow, onFollow, onJourney, onReplay }) {
  const t = useT();
  const at = now();
  const status = statusOf(truck, at);
  const { title, detail } = explain(truck, t);
  const { device } = truck;
  const waiting = !truck.moving && !truck.done;
  return (
    <>
      <Stack direction="row" flexWrap="wrap" gap={0.75} sx={{ mb: 1.5 }}>
        <StatusLabel status={status} word={truck.done ? 'Journey complete' : undefined} />
        <Label>{t(KIND[truck.kind])}</Label>
        <Label>{t(truck.foreign ? 'Foreign truck' : 'Local truck')}</Label>
        {!truck.done && isOutside(truck) && <Label>{t('Outside the port')}</Label>}
      </Stack>
      <Typography variant="subtitle1" component="p">{title}</Typography>
      <Typography variant="body2" color="text.secondary">{detail}</Typography>
      {waiting && <HereSince truck={truck} at={at} />}
      <Stack direction="row" flexWrap="wrap" gap={1} sx={{ my: 2 }}>
        <Button size="small" variant="outlined" color="inherit" onClick={onJourney}>{t('Whole journey')}</Button>
        <Button size="small" variant="outlined" color="inherit" onClick={onReplay}>{t('Replay')}</Button>
        {!truck.done && <Button size="small" variant={follow ? 'contained' : 'outlined'} color={follow ? 'primary' : 'inherit'} aria-pressed={follow} onClick={onFollow}>{t('Follow')}</Button>}
      </Stack>
      <Section title="Journey so far" note={duration((truck.done ?? at) - truck.entered)}><Journey truck={truck} at={at} /></Section>
      <Section title="Cargo and documents">
        <Stack gap={2}>
          {truck.manifests.map((m) => (
            <Box key={m.no}>
              <Typography variant="subtitle2">{m.no}</Typography>
              <DetailRow label={t('Cargo')}><Box component="span" sx={{ display: 'inline-block', '&::first-letter': { textTransform: 'uppercase' } }}>{t(m.cargo)}, {m.tonnes.toFixed(1)} t</Box></DetailRow>
              <DetailRow label={t({ exp: 'Exporter', stone: 'Buyer', imp: 'Importer' }[truck.kind])}>{m.owner}</DetailRow>
              <DetailRow label={t('C&F agent')}>{m.agent}</DetailRow>
              <DetailRow label={t('Customs')}>{t(m.customs)}</DetailRow>
            </Box>
          ))}
        </Stack>
      </Section>
      <Section title="Driver and GPS device">
        <DetailRow label={t('Driver')}>{truck.driver}</DetailRow>
        <DetailRow label={t('Licence')}>{truck.licence}</DetailRow>
        <DetailRow label={t('Phone')}>{truck.phone}</DetailRow>
        <DetailRow label={t('Device')}>{device.id}</DetailRow>
        <DetailRow label={t('Switched on')}>{say(t, [device.gate === 'bgate' ? 'Border gate, {at}' : 'Inland gate, {at}', { at: hhmm(device.on) }])}</DetailRow>
        {!truck.done && (
          <>
            <DetailRow label={t('Battery')}><Box component="span" sx={{ color: device.battery < 20 ? 'error.text' : undefined }}>{device.battery}%</Box></DetailRow>
            <DetailRow label={t('Position')}>
              {device.lostAt
                ? <Box component="span" sx={{ color: 'error.text' }}>{say(t, ['No signal for {time}, last known position shown', { time: duration(at - device.lostAt) }])}</Box>
                : say(t, ['{n} s ago', { n: Math.floor((at + device.offset) % 15) }])}
            </DetailRow>
          </>
        )}
      </Section>
      {truck.foreign && (
        <Section title="Truck charges">
          <DetailRow label={taka(truck.charge)}>
            <Box component="span" sx={{ color: truck.paid ? 'success.text' : 'error.text' }}>{t(truck.paid ? 'Paid in the app' : 'Unpaid. The border gate opens once it is paid.')}</Box>
          </DetailRow>
        </Section>
      )}
    </>
  );
}

// How long the truck has stood here against the usual time (the tick).
function HereSince({ truck, at }) {
  const t = useT();
  const here = at - truck.since;
  const over = here - truck.usual;
  const full = Math.max(here, truck.usual) * 1.12 || 1;
  const colour = { blocked: 'error.main', over: 'warning.main' }[statusOf(truck, at)] ?? 'grey.600';
  return (
    <Box sx={{ mt: 1.5 }}>
      <Box aria-hidden sx={{ position: 'relative', height: 8, borderRadius: 1, bgcolor: 'background.neutral' }}>
        <Box sx={{ height: '100%', width: `${(here / full) * 100}%`, borderRadius: 1, bgcolor: colour }} />
        <Box sx={{ position: 'absolute', top: -3, bottom: -3, left: `${(truck.usual / full) * 100}%`, width: 2, bgcolor: 'text.primary' }} />
      </Box>
      <Typography variant="body2" sx={{ mt: 0.75 }}>
        {say(t, ['Here {time}, usually {usual}', { time: duration(here), usual: duration(truck.usual) }])}
        {over > GRACE_MINUTES * 60 && <Box component="span" sx={{ color: 'warning.text', fontWeight: 600 }}> {say(t, ['({time} over)', { time: duration(over) }])}</Box>}
      </Typography>
    </Box>
  );
}

// Every stop in order with how long it took, the gate crossings between them, and what comes next.
function Journey({ truck, at }) {
  const t = useT();
  const current = truck.moving || truck.done ? null : lastStop(truck);
  let stops = 0;
  const rows = truck.history.filter((h) => h.at <= at).sort((a, b) => a.at - b.at).map((h) => {
    if (h.event) return { at: h.at, text: say(t, h.event) };
    stops += 1;
    return {
      at: h.at, n: stops, title: say(t, stopName(h)), live: h === current,
      text: h === current ? explain(truck, t).title : say(t, stopDone(truck, h)),
      time: h === current ? say(t, ['{time} so far', { time: duration(at - h.at) }]) : duration((h.until ?? at) - h.at),
    };
  });
  if (truck.moving) rows.push({ at: truck.departed, title: t('On the road'), text: explain(truck, t).title, live: true });
  const rest = truck.done ? [] : truck.plan.slice(truck.moving ? truck.step : truck.step + 1);
  return (
    <>
      <Stack component="ol" gap={1.25} sx={{ listStyle: 'none', p: 0, m: 0 }}>
        {rows.map((r, i) => (
          <Stack key={i} component="li" direction="row" gap={1.5} aria-current={r.live ? 'step' : undefined}>
            <Typography variant="body2" color="text.secondary" component="time" sx={{ fontVariantNumeric: 'tabular-nums' }}>{hhmm(r.at)}</Typography>
            <Box sx={{ minWidth: 0 }}>
              {r.title && <Typography variant="subtitle2">{r.n ? `${r.n}. ` : ''}{r.title}</Typography>}
              <Typography variant="body2" color="text.secondary">{r.text}{r.time && <>, {r.time}</>}</Typography>
            </Box>
          </Stack>
        ))}
      </Stack>
      {rest.length > 0 && <Typography variant="body2" sx={{ mt: 1.5 }}>{say(t, ['Next: {places}', { places: rest.map((s) => t(NEXT[s])).join(', ') }])}</Typography>}
    </>
  );
}

// ---------- a place: the trucks there and who is on duty ----------
export function PlaceDetail({ port, place, onOpen }) {
  const t = useT();
  const { site } = port;
  const at = now();
  const onRoad = place === 'road';
  const trucks = onRoad ? port.trucks.filter((k) => k.moving && !isOutside(k)) : trucksAt(port, place);
  const statuses = trucks.map((k) => statusOf(k, at));
  const cameraId = CAMERA_AT[place];
  const camera = site.cameras.find((c) => c.id === cameraId);
  const spaces = { hold: 1, ts: 1, ett: 1, xhold: 1, customs: 1, fy: 1, stone: 1 }[place] && site.pools[place].length;
  const queue = { bgate: 'queueB', igate: 'queueI' }[place];
  return (
    <>
      {place === 'wbI' && site.weighbridgeDown && <Alert severity="error" sx={{ mb: 2 }}>{say(t, ['Weighbridge down since {at}', { at: site.weighbridgeDownSince }])}</Alert>}
      <Figures items={[
        { label: spaces ? 'trucks, of the spaces there' : 'trucks here', value: spaces ? `${trucks.length} / ${spaces}` : trucks.length },
        { label: 'waiting too long or held up', value: statuses.filter(needsAttention).length, late: statuses.some(needsAttention) },
        { label: 'longest stay', value: trucks.length && !onRoad ? duration(Math.max(...trucks.map((k) => at - k.since))) : '–' },
      ]} />
      <Stack direction="row" flexWrap="wrap" gap={1} sx={{ my: 2 }}>
        {camera && <Button size="small" variant="outlined" color="inherit" onClick={() => onOpen({ type: 'camera', camera: camera.id })}>{t('Watch the camera')}</Button>}
        {queue && <Button size="small" variant="outlined" color="inherit" onClick={() => onOpen({ type: 'queue', stage: queue })}>{say(t, ['{n} queued outside', { n: queueAt(port, queue).length }])}</Button>}
      </Stack>
      <OnDuty port={port} place={place} />
      {place === 'sheds' && <Section title="Sheds" note={t('How full each one is')}><ShedGrid sheds={site.sheds} onOpen={onOpen} /></Section>}
      <Section title="Trucks here"><TruckRows trucks={trucks} onOpen={(truck) => onOpen({ type: 'truck', truck })} /></Section>
    </>
  );
}

function ShedGrid({ sheds, onOpen }) {
  const t = useT();
  return (
    <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(64px, 1fr))', gap: 0.75 }}>
      {sheds.map((s) => (
        <Button
          key={s.n} size="small" variant="outlined" color={s.full >= 0.95 ? 'warning' : 'inherit'} onClick={() => onOpen({ type: 'shed', shed: s.n })}
          aria-label={say(t, ['Shed {n}, {p}% full', { n: s.n, p: Math.round(s.full * 100) }])}
          sx={{ minWidth: 0, flexDirection: 'column', lineHeight: 1.4, py: 0.5, color: 'text.primary' }}
        >
          <span>{s.n}</span>
          <Typography variant="caption" sx={{ color: s.full >= 0.95 ? 'warning.text' : 'text.secondary' }}>{Math.round(s.full * 100)}%</Typography>
        </Button>
      ))}
    </Box>
  );
}

export function ShedDetail({ port, shed, onOpen }) {
  const t = useT();
  const { full, capacity } = port.site.sheds[shed - 1];
  const here = trucksAt(port, 'sheds').filter((k) => k.space.shed === shed);
  const coming = port.trucks.filter((k) => k.shed === shed && !here.includes(k) && ['posted', 'call'].includes(k.why) || (k.moving && k.heading?.shed === shed)).length;
  return (
    <>
      <Figures items={[
        { label: full >= 0.95 ? 'full, {cap} t' : 'stored, of {cap} t', value: `${Math.round(full * 100)}%`, late: full >= 0.95 },
        { label: 'at its doors now', value: here.length },
        { label: 'posted here, not there yet', value: coming },
      ].map((f) => ({ ...f, label: say(t, [f.label, { cap: formatCount(capacity) }]) }))} />
      <Box sx={{ mt: 2 }}><OnDuty port={port} place="sheds" shed={shed} /></Box>
      <Section title="Trucks here"><TruckRows trucks={here} onOpen={(truck) => onOpen({ type: 'truck', truck })} /></Section>
    </>
  );
}

export function QueueDetail({ port, stage }) {
  const t = useT();
  const queue = queueAt(port, stage);
  const longest = Math.max(0, ...queue.map((k) => now() - k.since));
  const border = stage === 'queueB';
  const usual = (border ? port.importTimes : port.exportTimes).usual[0];
  return (
    <>
      <Figures items={[
        { label: 'trucks waiting', value: queue.length },
        { label: 'longest wait', value: duration(longest), late: longest > (usual + GRACE_MINUTES) * 60 },
        { label: 'usual wait', value: duration(usual * 60) },
      ]} />
      <Typography variant="body2" color="text.secondary" sx={{ my: 2 }}>{t('These trucks have no GPS device yet. Each gets one at the gate, and only from then is it shown on the map.')}</Typography>
      <OnDuty port={port} place={border ? 'bgate' : 'igate'} />
    </>
  );
}

export function PortDetail({ code, today, onOpenPort }) {
  const t = useT();
  const port = world.ports[code];
  const count = countTrucks(port.trucks);
  return (
    <>
      <Figures items={[
        { label: 'in port now', value: formatCount(count.inPort) },
        { label: 'outside, tracked', value: count.outside },
        { label: 'waiting too long or held up', value: count.over + count.blocked, late: count.over + count.blocked > 0 },
        { label: 'in today', value: formatCount(today.E) },
        { label: 'out today', value: formatCount(today.L) },
        { label: 'GPS devices in trucks', value: count.tracked },
      ]} />
      {port.site.weighbridgeDown && <Alert severity="error" sx={{ mt: 2 }}>{say(t, ['Weighbridge down since {at}', { at: port.site.weighbridgeDownSince }])}</Alert>}
      <Button variant="contained" fullWidth onClick={() => onOpenPort(code)} sx={{ mt: 2 }}>{say(t, ['Open the live map of {port}', { port: port.name }])}</Button>
    </>
  );
}

// The title of whatever is picked, for the panel's header.
export function titleOf(pick, port, t) {
  switch (pick.type) {
    case 'truck': return <Plate size="hero">{pick.truck.plate}</Plate>;
    case 'shed': return say(t, ['Shed {n}', { n: pick.shed }]);
    case 'queue': return t(pick.stage === 'queueB' ? 'Outside the border gate' : 'Outside the inland gate');
    case 'camera': return t('Camera');
    case 'port': return t(world.ports[pick.port].name);
    default: return say(t, placeName(port, pick.place));
  }
}

export function Detail({ pick, port, today, onOpen, onOpenPort, onShowCamera, truckActions }) {
  switch (pick.type) {
    case 'truck': return <TruckDetail truck={pick.truck} {...truckActions} />;
    case 'shed': return <ShedDetail port={port} shed={pick.shed} onOpen={onOpen} />;
    case 'queue': return <QueueDetail port={port} stage={pick.stage} />;
    case 'camera': { const camera = port.site.cameras.find((c) => c.id === pick.camera); return <CameraFeed camera={camera} onShow={() => onShowCamera(camera)} />; }
    case 'port': return <PortDetail code={pick.port} today={today[pick.port]} onOpenPort={onOpenPort} />;
    default: return <PlaceDetail port={port} place={pick.place} onOpen={onOpen} />;
  }
}
