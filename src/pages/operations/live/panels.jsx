import { useMemo } from 'react';
import { Box, Stack, Typography } from '@mui/material';
import { bangladeshClock, dayLabel } from '../../../data/portOperations';
import { formatCount } from '../../../demo/format';
import { Plate } from '../../../demo/ui';
import { useT } from '../../../i18n/LanguageContext';
import { dateNow, hhmm, now } from '../../../live/clock';
import { attentionPlaces, countTrucks, findTruck, lastHour, PORT_CODES, queueAt, trucksAt, world } from '../../../live/trucks';
import { duration, REASON, say, STATUS } from '../../../live/wording';
import CameraFeed from './CameraFeed';
import { placeName, RowArrow, RowButton, Section } from './parts';

const AT_MOST = 4;

// The side panel when nothing is picked: what needs attention, how full the port is, how it is flowing.
export function NowPanel({ port, onOpen }) {
  const t = useT();
  const places = attentionPlaces(port);
  const count = countTrucks(port.trucks);
  const { site } = port;
  const stored = site.sheds.reduce((s, shed) => s + shed.full * shed.capacity, 0);
  const capacity = site.sheds.reduce((s, shed) => s + shed.capacity, 0);
  const fullSheds = site.sheds.filter((s) => s.full >= 0.95).length;
  const openPlace = (place) => onOpen({ type: 'place', place });
  return (
    <>
      <Section title="Needs attention" note={places.length > AT_MOST ? say(t, ['worst {n} of {of} places', { n: AT_MOST, of: places.length }]) : null}>
        {!places.length && <Typography variant="body2" color="text.secondary">{t('No truck has waited longer than usual.')}</Typography>}
        {places.slice(0, AT_MOST).map((p) => (
          <RowButton key={p.place} onClick={() => openPlace(p.place)}>
            <Box aria-hidden sx={{ width: 4, alignSelf: 'stretch', borderRadius: 1, bgcolor: p.held ? 'error.main' : 'warning.main' }} />
            <Box sx={{ flex: 1, minWidth: 0 }}>
              <Typography variant="subtitle2">{say(t, placeName(port, p.place))}</Typography>
              <Typography variant="body2" color="text.secondary">{t(REASON[p.why])}</Typography>
            </Box>
            <Box sx={{ textAlign: 'right' }}>
              <Typography variant="subtitle2">{p.count}</Typography>
              <Typography variant="caption" color="text.secondary" sx={{ whiteSpace: 'nowrap' }}>{say(t, ['longest {time}', { time: duration(p.longest) }])}</Typography>
            </Box>
            <RowArrow />
          </RowButton>
        ))}
      </Section>
      <Section title="Storage" note={say(t, ['{used} of {cap} t in the sheds', { used: formatCount(stored), cap: formatCount(capacity) }])}>
        <Level name={say(t, site.clusters.sheds.name)} part={stored / capacity} value={`${Math.round((stored / capacity) * 100)}%`} note={fullSheds ? say(t, [fullSheds === 1 ? '1 shed is full' : '{n} sheds are full', { n: fullSheds }]) : null} onClick={() => openPlace('sheds')} />
        {['hold', 'xhold', 'ett', 'ts'].map((place) => {
          const used = trucksAt(port, place).length;
          const spaces = site.pools[place].length;
          return <Level key={place} name={say(t, placeName(port, place))} part={used / spaces} value={say(t, ['{n} of {of}', { n: used, of: spaces }])} onClick={() => openPlace(place)} />;
        })}
      </Section>
      <Section title="Gates and weighbridges">
        {[['bgate', 'queueB'], ['wbI'], ['wbX'], ['igate', 'queueI']].map(([place, queue]) => (
          <RowButton key={place} onClick={() => openPlace(place)}>
            <Typography variant="body2" sx={{ flex: 1 }}>{say(t, placeName(port, place))}</Typography>
            <Typography variant="body2" color="text.secondary">
              {say(t, queue ? ['{n} here, {q} queued outside', { n: trucksAt(port, place).length, q: queueAt(port, queue).length }] : ['{n} here', { n: trucksAt(port, place).length }])}
            </Typography>
            <RowArrow />
          </RowButton>
        ))}
      </Section>
      <LastHour codes={[port.code]} />
      <Section title="GPS devices" note={say(t, ['{n} of {of} in trucks', { n: count.tracked, of: Math.max(port.devices, count.tracked) }])}>
        <Typography variant="body2" color="text.secondary">
          {say(t, ['{lost} without a signal, {low} with a low battery', { lost: count.noSignal, low: count.lowBattery }])}
        </Typography>
      </Section>
    </>
  );
}

function Level({ name, part, value, note, onClick }) {
  return (
    <RowButton onClick={onClick}>
      <Box sx={{ flex: 1, minWidth: 0 }}>
        <Stack direction="row" justifyContent="space-between" gap={1}>
          <Typography variant="body2">{name}</Typography>
          <Typography variant="subtitle2" sx={{ whiteSpace: 'nowrap' }}>{value}</Typography>
        </Stack>
        <Box aria-hidden sx={{ height: 6, mt: 0.5, borderRadius: 1, bgcolor: 'background.neutral', overflow: 'hidden' }}>
          <Box sx={{ height: '100%', width: `${Math.min(100, part * 100)}%`, bgcolor: part >= 0.9 ? 'warning.main' : 'grey.600' }} />
        </Box>
        {note && <Typography variant="caption" sx={{ color: 'warning.text' }}>{note}</Typography>}
      </Box>
      <RowArrow />
    </RowButton>
  );
}

// Trucks in and out over the last hour, in five-minute steps.
function LastHour({ codes }) {
  const t = useT();
  const minute = hhmm(now());
  const steps = useMemo(() => lastHour(codes), [codes.join(), minute]);
  const highest = Math.max(2, ...steps.flatMap((s) => [s.in, s.out]));
  const total = (key) => steps.reduce((s, step) => s + step[key], 0);
  const words = say(t, ['{in} in, {out} out', { in: total('in'), out: total('out') }]);
  return (
    <Section title="Last hour" note={words}>
      <Stack direction="row" alignItems="flex-end" gap={0.75} aria-hidden sx={{ height: 56 }}>
        {steps.map((s, i) => (
          <Stack key={i} direction="row" alignItems="flex-end" gap="2px" sx={{ flex: 1, height: '100%' }}>
            {[[s.in, 'text.primary'], [s.out, 'grey.400']].map(([v, colour]) => <Box key={colour} sx={{ flex: 1, minHeight: 2, height: `${(v / highest) * 100}%`, bgcolor: colour, borderRadius: '2px 2px 0 0' }} />)}
          </Stack>
        ))}
      </Stack>
      <Stack direction="row" justifyContent="space-between" aria-hidden sx={{ mt: 0.5 }}>
        {[hhmm(now() - 3600), hhmm(now() - 1800), t('now')].map((x) => <Typography key={x} variant="caption" color="text.secondary">{x}</Typography>)}
      </Stack>
      <Stack direction="row" gap={2} aria-hidden sx={{ mt: 0.5 }}>
        {[['In', 'text.primary'], ['Out', 'grey.400']].map(([word, colour]) => (
          <Stack key={word} direction="row" alignItems="center" gap={0.75}>
            <Box sx={{ width: 8, height: 8, borderRadius: '2px', bgcolor: colour }} />
            <Typography variant="caption" color="text.secondary">{t(word)}</Typography>
          </Stack>
        ))}
      </Stack>
    </Section>
  );
}

// Movements as they happen, newest first. `code` limits it to one port.
export function ActivityPanel({ code, onOpen }) {
  const t = useT();
  const rows = world.feed.filter((f) => !code || f.port === code).slice(0, 40);
  return (
    <>
      {!code && <LastHour codes={PORT_CODES} />}
      <Section title="Movements">
        {!rows.length && <Typography variant="body2" color="text.secondary">{t('Movements appear here as they happen.')}</Typography>}
        {rows.map((f) => {
          const truck = findTruck(f.truck);
          const body = (
            <>
              <Typography variant="body2" color="text.secondary" component="time" sx={{ fontVariantNumeric: 'tabular-nums' }}>{hhmm(f.at)}</Typography>
              <Typography variant="body2" component="span" sx={{ minWidth: 0 }}>
                <Plate>{f.plate}</Plate> {!code && <>({t(f.portName)}) </>}
                <Box component="span" sx={{ color: f.kind === 'held' ? 'error.text' : 'text.secondary' }}>{say(t, f.text)}</Box>
              </Typography>
            </>
          );
          const key = `${f.truck}-${f.at}-${f.text[0]}`;
          // A truck that has left cannot be opened any more.
          return truck && code
            ? <RowButton key={key} onClick={() => onOpen({ type: 'truck', truck })} sx={{ alignItems: 'flex-start' }}>{body}</RowButton>
            : <Stack key={key} direction="row" gap={1.5} sx={{ py: 1 }}>{body}</Stack>;
        })}
      </Section>
    </>
  );
}

export function CamerasPanel({ port, onShow }) {
  // Two by two, filling the panel (product owner, 2026-12-21); one column on phones.
  return (
    <Box sx={{ py: 1.5, height: { md: '100%' }, display: 'grid', gap: 1.5, gridTemplateColumns: { xs: 'minmax(0, 1fr)', sm: 'repeat(2, minmax(0, 1fr))' }, gridAutoRows: { md: 'minmax(0, 1fr)' } }}>
      {port.site.cameras.map((camera) => <CameraFeed key={camera.id} camera={camera} onShow={() => onShow(camera)} fill />)}
    </Box>
  );
}

// All ports, busiest first. Opening one shows its card.
export function PortsPanel({ onOpen }) {
  const t = useT();
  const rows = PORT_CODES.map((code) => ({ port: world.ports[code], count: countTrucks(world.ports[code].trucks) })).sort((a, b) => b.count.inPort - a.count.inPort);
  return (
    <Section title="Ports" note={`${dayLabel(bangladeshClock(dateNow()).date)} ${hhmm(now())}`}>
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
    </Section>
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
