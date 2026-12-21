import { useEffect, useRef, useState } from 'react';
import {
  Autocomplete, Box, Button, Divider, IconButton, InputAdornment, Menu, MenuItem, Paper, Popover, Stack, TextField, ToggleButton, ToggleButtonGroup, Tooltip, Typography,
} from '@mui/material';
import { AddRoundedIcon, FullscreenRoundedIcon, KeyboardArrowDownRoundedIcon, LayersRoundedIcon, RemoveRoundedIcon, SearchRoundedIcon } from '../../../components/icons';
import { QueueViewMenu } from '../../../demo/ui';
import { useT } from '../../../i18n/LanguageContext';
import MapView, { FILTERS, hasPicture } from '../../../live/MapView';
import { speed } from '../../../live/clock';
import { countTrucks, isQueued, queueAt, trucksAt, world } from '../../../live/trucks';
import { explain, KIND, say, STATUS } from '../../../live/wording';
import { STATUS_COLOUR } from './panels';
import { placeName } from './parts';

// The journeys a presenter can follow, and how fast the clock runs for each.
const JOURNEYS = [
  { type: 'F', speed: 10, name: 'Import', text: 'A foreign truck comes in loaded, unloads at a shed and leaves empty' },
  { type: 'FS', speed: 30, name: 'Stone', text: 'A foreign truck is weighed, drives out to the stone yard, dumps, comes back and leaves' },
  { type: 'X', speed: 30, name: 'Export', text: 'A local truck comes in loaded, crosses the border, unloads, comes back and leaves' },
  { type: 'L', speed: 10, name: 'Local truck', text: 'It comes in empty, loads import cargo at a shed and leaves loaded' },
  { type: 'FT', speed: 10, name: 'Transshipment', text: 'A foreign truck hands its cargo to a local truck in the yard and leaves empty' },
];
const SPEEDS = [[1, 'Real time'], [10, '×10'], [30, '×30']];
const control = { bgcolor: 'background.paper', borderRadius: 1, boxShadow: 2 };
const PAN = 60;

// The map with everything that floats over it. `view` is the settings the map draws from (see live/MapView.js);
// `mapRef` gives the screen the map itself, to fly to a place or replay a journey.
export default function MapStage({ port, view, mapRef, options, onOptions, onPick, onLetGo, onSearch, onSpeed, onJourney, tv }) {
  const t = useT();
  const canvas = useRef(null);
  const [tip, setTip] = useState(null);
  const latest = useRef();
  latest.current = { onPick, onLetGo };

  useEffect(() => {
    const map = new MapView(canvas.current, view, {
      pick: (thing) => latest.current.onPick(thing),
      hover: (thing, x, y) => setTip(thing && { thing, x, y }),
      letGo: () => latest.current.onLetGo(),
    });
    mapRef.current = map;
    return () => { map.destroy(); mapRef.current = null; };
  }, []);
  if (mapRef.current) mapRef.current.settings = view;
  // Another port, or all ports: start from its opening view.
  useEffect(() => { setTip(null); mapRef.current?.home(true); }, [view.port]);

  const keys = (e) => {
    const map = mapRef.current;
    const run = {
      ArrowLeft: () => map.pan(PAN, 0), ArrowRight: () => map.pan(-PAN, 0), ArrowUp: () => map.pan(0, PAN), ArrowDown: () => map.pan(0, -PAN),
      '+': () => map.zoom(1.6), '=': () => map.zoom(1.6), '-': () => map.zoom(1 / 1.6), 0: () => map.home(),
    }[e.key];
    if (!run || e.metaKey || e.ctrlKey) return;
    e.preventDefault();
    run();
  };
  const credit = !options.picture || (port && !hasPicture(port.code))
    ? 'Site plan drawn for the demo, not surveyed'
    : 'Imagery © Esri, Maxar, Earthstar Geographics. Places drawn for the demo, not surveyed.';

  return (
    <Box sx={{ position: 'absolute', inset: 0, overflow: 'hidden', bgcolor: 'background.neutral' }}>
      <Box
        ref={canvas} component="canvas" role="img" tabIndex={tv ? -1 : 0} onKeyDown={keys}
        aria-label={say(t, [port ? 'Live map of {port}. Arrow keys move it, plus and minus zoom. Every place and truck can also be opened from the panel and the search.' : 'Live map of all ports. Arrow keys move it, plus and minus zoom. Every port can also be opened from the panel.', { port: port?.name }])}
        sx={{ display: 'block', width: '100%', height: '100%', touchAction: 'none', cursor: 'grab', '&:focus-visible': { outline: 2, outlineColor: 'primary.main', outlineOffset: -2 } }}
      />
      {tip && <Tip {...tip} port={port} width={canvas.current.clientWidth} />}

      <Stack direction="row" alignItems="flex-start" justifyContent="space-between" gap={1} sx={{ position: 'absolute', top: 12, left: 12, right: 12, pointerEvents: 'none', '& > *': { pointerEvents: 'auto' } }}>
        <Stack direction="row" gap={1} data-map-overlay sx={{ flex: '0 1 auto', minWidth: 0 }}>
          {port && <TruckSearch port={port} onSearch={onSearch} />}
          {port && (
            <Box sx={{ ...control, '& .MuiIconButton-root': { bgcolor: 'background.paper' } }}>
              <QueueViewMenu title="Show" value={options.filter} options={FILTERS} onChange={(filter) => onOptions({ filter })} />
            </Box>
          )}
          {!tv && <DemoMenu port={port} onSpeed={onSpeed} onJourney={onJourney} />}
        </Stack>
        <Paper data-map-overlay sx={{ ...control, display: 'flex', flexDirection: 'column', flexShrink: 0 }}>
          <MapButton label="Zoom in" Icon={AddRoundedIcon} onClick={() => mapRef.current.zoom(1.6)} />
          <MapButton label="Zoom out" Icon={RemoveRoundedIcon} onClick={() => mapRef.current.zoom(1 / 1.6)} />
          <MapButton label={port ? 'Show the whole port' : 'Show the whole country'} Icon={FullscreenRoundedIcon} onClick={() => { onLetGo(); mapRef.current.home(); }} />
          <Divider />
          <LayersMenu port={port} options={options} onOptions={onOptions} />
        </Paper>
      </Stack>

      <Stack direction="row" alignItems="flex-end" justifyContent="space-between" flexWrap="wrap" gap={1} sx={{ position: 'absolute', bottom: 8, left: 12, right: 12, pointerEvents: 'none' }}>
        <Legend port={port} gps={options.gps} />
        <Typography data-map-overlay variant="caption" sx={{ px: 1, borderRadius: 0.5, bgcolor: 'background.paper', color: 'text.secondary', display: { xs: 'none', sm: 'block' } }}>{t(credit)}</Typography>
      </Stack>
      <Typography variant="caption" sx={{ position: 'absolute', bottom: 0, right: 0, px: 0.5, bgcolor: 'background.paper', color: 'text.secondary', display: { sm: 'none' } }}>{options.picture && (!port || hasPicture(port.code)) ? '© Esri, Maxar, Earthstar Geographics' : t('Not surveyed')}</Typography>
    </Box>
  );
}

function MapButton({ label, Icon, ...rest }) {
  const t = useT();
  return (
    <Tooltip title={t(label)} placement="left">
      <IconButton aria-label={t(label)} {...rest} sx={{ borderRadius: 1, width: 40, height: 40 }}><Icon fontSize="small" /></IconButton>
    </Tooltip>
  );
}

// Any truck with a GPS device can be found by its number, or part of it.
function TruckSearch({ port, onSearch }) {
  const t = useT();
  const [text, setText] = useState('');
  const plates = port.trucks.filter((k) => !isQueued(k)).map((k) => k.plate);
  return (
    <Autocomplete
      freeSolo disableClearable size="small" options={plates} value="" inputValue={text}
      onInputChange={(_, value, reason) => { if (reason !== 'reset') setText(value); }}
      onChange={(_, value) => { if (value?.trim()) { onSearch(value); setText(''); } }}
      filterOptions={(all, { inputValue }) => { const key = plain(inputValue); return key ? all.filter((p) => plain(p).includes(key)).slice(0, 8) : []; }}
      sx={{ ...control, width: 220, minWidth: 0, flexShrink: 1 }}
      renderInput={(params) => (
        <TextField
          {...params} placeholder={t('Vehicle number')}
          slotProps={{
            htmlInput: { ...params.inputProps, 'aria-label': t('Vehicle number') },
            input: { ...params.InputProps, startAdornment: <InputAdornment position="start"><SearchRoundedIcon fontSize="small" sx={{ color: 'text.secondary' }} aria-hidden /></InputAdornment> },
          }}
        />
      )}
    />
  );
}
export const plain = (plate) => plate.replace(/[\s-]/g, '').toUpperCase();

// Demo aid: run the clock faster, or follow one truck through its whole journey.
function DemoMenu({ port, onSpeed, onJourney }) {
  const t = useT();
  const [anchor, setAnchor] = useState(null);
  const close = () => setAnchor(null);
  return (
    <>
      <Button variant="outlined" color="inherit" endIcon={<KeyboardArrowDownRoundedIcon />} aria-haspopup="menu" aria-expanded={Boolean(anchor)} onClick={(e) => setAnchor(e.currentTarget)} sx={{ ...control, height: 40, flexShrink: 0, '&:hover': { bgcolor: 'grey.100' } }}>{t('Demo')}</Button>
      <Popover open={Boolean(anchor)} anchorEl={anchor} onClose={close} anchorOrigin={{ vertical: 'bottom', horizontal: 'left' }} slotProps={{ paper: { sx: { width: 320, maxWidth: 'calc(100vw - 32px)', p: 2, mt: 0.5 } } }}>
        <Typography variant="subtitle2" sx={{ mb: 1 }}>{t('Speed')}</Typography>
        <ToggleButtonGroup size="small" fullWidth exclusive value={speed()} onChange={(_, v) => { if (v) { onSpeed(v); close(); } }} aria-label={t('Speed')}>
          {SPEEDS.map(([v, label]) => <ToggleButton key={v} value={v}>{t(label)}</ToggleButton>)}
        </ToggleButtonGroup>
        {port && (
          <>
            <Typography variant="subtitle2" sx={{ mt: 2 }}>{t('Follow a journey')}</Typography>
            <Typography variant="caption" color="text.secondary" component="p" sx={{ mb: 0.5 }}>{t('Waits are shortened, so a whole journey plays in a few minutes.')}</Typography>
            {JOURNEYS.map((j) => (
              <MenuItem key={j.type} onClick={() => { onJourney(j.type, j.speed); close(); }} sx={{ display: 'block', whiteSpace: 'normal', mx: -1, px: 1 }}>
                <Typography variant="subtitle2">{t(j.name)}</Typography>
                <Typography variant="caption" color="text.secondary" component="p">{t(j.text)}</Typography>
              </MenuItem>
            ))}
          </>
        )}
      </Popover>
    </>
  );
}

function LayersMenu({ port, options, onOptions }) {
  const t = useT();
  const [anchor, setAnchor] = useState(null);
  const choice = (title, value, items, onChange) => (
    <Box>
      <Typography variant="subtitle2" sx={{ mb: 1 }}>{t(title)}</Typography>
      <ToggleButtonGroup size="small" fullWidth exclusive value={value} onChange={(_, v) => v !== null && onChange(v)} aria-label={t(title)}>
        {items.map(([v, label]) => <ToggleButton key={label} value={v}>{t(label)}</ToggleButton>)}
      </ToggleButtonGroup>
    </Box>
  );
  return (
    <>
      <MapButton label="Map layers" Icon={LayersRoundedIcon} aria-haspopup="dialog" aria-expanded={Boolean(anchor)} onClick={(e) => setAnchor(e.currentTarget)} />
      <Menu open={Boolean(anchor)} anchorEl={anchor} onClose={() => setAnchor(null)} anchorOrigin={{ vertical: 'top', horizontal: 'left' }} transformOrigin={{ vertical: 'top', horizontal: 'right' }} slotProps={{ paper: { sx: { width: 280, ml: -1 } } }}>
        <Stack gap={2} sx={{ p: 2 }}>
          {(!port || hasPicture(port.code)) && choice('Ground', options.picture, [[true, 'Satellite'], [false, 'Plan']], (picture) => onOptions({ picture }))}
          {port && choice('Trucks', options.gps, [[true, 'GPS'], [false, 'Scans only']], (gps) => onOptions({ gps }))}
          {port && <Typography variant="caption" color="text.secondary">{t('Scans only shows what the map can tell without GPS devices: a count at the last place each truck was scanned.')}</Typography>}
        </Stack>
      </Menu>
    </>
  );
}

// What the colours mean. On a port blue and green say whose truck it is, amber and red that it needs attention.
function Legend({ port, gps }) {
  const t = useT();
  const items = port
    ? [['Foreign truck', { bgcolor: 'info.main' }], ['Local truck', { bgcolor: 'primary.main' }], ['Waiting too long', { border: 2, borderColor: 'warning.main' }], ['Held up', { border: 2, borderColor: 'error.main' }]]
    : Object.entries(STATUS).map(([status, word]) => [word, { bgcolor: STATUS_COLOUR[status] }]);
  return (
    <Paper data-map-overlay sx={{ ...control, px: 1.5, py: 0.75, display: 'flex', flexWrap: 'wrap', columnGap: 1.5, rowGap: 0.25, mb: { xs: 2, sm: 0 } }}>
      {items.map(([word, mark]) => (
        <Stack key={word} direction="row" alignItems="center" gap={0.75}>
          <Box aria-hidden sx={{ width: 12, height: 12, borderRadius: '3px', ...mark }} />
          <Typography variant="caption">{t(word)}</Typography>
        </Stack>
      ))}
      {port && !gps && <Typography variant="caption" sx={{ fontWeight: 600 }}>{t('Scans only: counted at the last scan')}</Typography>}
    </Paper>
  );
}

function tipText(thing, port, t) {
  const trucks = (n) => say(t, [n === 1 ? '1 truck' : '{n} trucks', { n }]);
  if (thing.place === 'newZone') return [t('New zone'), t('Port extension, under development'), t('Its places are added to the map when it opens')];
  switch (thing.type) {
    case 'truck': { const { title, detail } = explain(thing.truck, t); return [`${thing.truck.plate} · ${t(KIND[thing.truck.kind])}`, title, detail]; }
    case 'shed': { const s = port.site.sheds[thing.shed - 1]; return [say(t, ['Shed {n}', { n: s.n }]), say(t, ['{p}% full', { p: Math.round(s.full * 100) }])]; }
    case 'camera': {
      const { at } = port.site.cameras.find((c) => c.id === thing.camera);
      const n = port.site.cameras.filter((c) => c.at === at).length;
      return [say(t, [n > 1 ? '{place}, {n} cameras' : '{place} camera', { place: say(t, placeName(port, at)), n }]), t('Click to watch')];
    }
    case 'queue': return [t(thing.stage === 'queueB' ? 'Outside the border gate' : 'Outside the inland gate'), trucks(queueAt(port, thing.stage).length), t('No GPS device yet: counted, not tracked')];
    case 'port': { const c = countTrucks(world.ports[thing.port].trucks); return [t(world.ports[thing.port].name), say(t, ['{n} in port', { n: c.inPort }]), say(t, ['{n} waiting too long or held up', { n: c.over + c.blocked }])]; }
    default: return [say(t, placeName(port, thing.place)), ...(thing.place === 'road' ? [] : [trucks(trucksAt(port, thing.place).length)])];
  }
}

const TIP_WIDTH = 260;
function Tip({ thing, x, y, port, width }) {
  const t = useT();
  const [first, ...rest] = tipText(thing, port, t);
  return (
    <Paper
      role="tooltip"
      sx={{ position: 'absolute', zIndex: 1, pointerEvents: 'none', boxShadow: 4, px: 1.5, py: 1, maxWidth: TIP_WIDTH, left: Math.max(4, Math.min(x + 14, width - TIP_WIDTH)), ...(y > 110 ? { top: y - 10, transform: 'translateY(-100%)' } : { top: y + 18 }) }}
    >
      <Typography variant="subtitle2">{first}</Typography>
      {rest.filter(Boolean).map((line) => <Typography key={line} variant="caption" color="text.secondary" component="p">{line}</Typography>)}
    </Paper>
  );
}
