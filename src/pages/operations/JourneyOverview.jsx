import { Box, ButtonBase, Card, Stack, Typography } from '@mui/material';
import { useTheme } from '@mui/material/styles';
import { useWall } from '../../components/WallDensity';
import { ChevronRightRoundedIcon } from '../../components/icons';
import { formatBDT, formatBDTWhole, formatCount, formatMinutes } from '../../demo/format';
import { useT } from '../../i18n/LanguageContext';
import BandTitle from './BandTitle';
import { changeText, fill, JOURNEYS, PERIODS } from './journeys';

// How many minutes over usual count as slow (amber), and how many under as faster.
const SLOW_MIN = 5;

// Band 2, "Every journey": one row per journey with one figure per cell, for the chosen period against the
// comparison named in the header (audit H2, H3, H4). A row opens its journey.
export default function JourneyOverview({ port, period, onOpen }) {
  const wall = useWall();
  const t = useT();
  const p = port.periods[period];
  const money = wall ? formatBDTWhole : formatBDT;
  const released = Math.max(0, p.wagons - (port.live.wagonsInSiding ?? 0) + 2);
  const rows = [
    { id: 'imp', in: [p.fIn + p.lIn, p.prev.fIn + p.prev.lIn], out: [p.fOut + p.lOut, p.prev.fOut + p.prev.lOut], time: [p.importMinutes, port.usual.importMinutes], rev: [p.impRev, p.prev.impRev] },
    { id: 'exp', in: [p.xIn, p.prev.xIn], out: [p.xOut, p.prev.xOut], time: [p.exportMinutes, port.usual.exportMinutes], rev: [p.expRev, p.prev.expRev] },
    port.hasPax && { id: 'pax', sub: port.hasBus ? fill(t('people · {n} buses'), { n: formatCount(p.bus) }) : null, in: [p.paxIn, p.prev.paxIn], out: [p.paxOut, p.prev.paxOut], time: null, rev: [p.paxRev + p.busRev, p.prev.paxRev + p.prev.busRev] },
    port.hasRail && { id: 'rail', in: [p.wagons, p.prev.wagons], out: [released, null], time: null, rev: [p.railRev, p.prev.railRev] },
  ].filter(Boolean);
  const columns = wall ? 'minmax(0, 1.8fr) minmax(0, .8fr) minmax(0, .8fr) minmax(0, 1.3fr) minmax(0, 1.5fr)' : 'minmax(200px, 1.4fr) repeat(2, minmax(100px, 1fr)) minmax(160px, 1.3fr) minmax(220px, 1.5fr)';
  return (
    <Box component="section" aria-labelledby="journeys-title" sx={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
      <BandTitle id="journeys-title" title="Every journey" detail={`${t(PERIODS[period].name)}, ${t(PERIODS[period].comparison)}`} />
      <Card sx={{ flex: 1, overflow: wall ? 'visible' : undefined }}>
        <Box sx={{ minWidth: wall ? 0 : 900 }}>
          <Box aria-hidden sx={{ display: 'grid', gridTemplateColumns: columns, gap: 2, px: wall ? 3 : 2, py: wall ? 1.25 : 1, bgcolor: 'background.neutral', borderRadius: '16px 16px 0 0' }}>
            {['Journey', 'In', 'Out', 'Time in port', 'Revenue, excl. VAT'].map((h) => (
              <Typography key={h} variant={wall ? 'wallBody' : 'subtitle2'} color="text.secondary" noWrap>{t(h)}</Typography>
            ))}
          </Box>
          {rows.map((r) => <JourneyRow key={r.id} row={r} columns={columns} money={money} onOpen={onOpen} />)}
          <TotalRow p={p} columns={columns} money={money} />
        </Box>
      </Card>
    </Box>
  );
}

function JourneyRow({ row, columns, money, onOpen }) {
  const wall = useWall();
  const t = useT();
  const theme = useTheme();
  const j = JOURNEYS[row.id];
  const unit = t(j.unit);
  const over = row.time ? row.time[0] - row.time[1] : 0;
  const slowColour = theme.palette.mode === 'light' ? theme.palette.warning.text : theme.palette.warning.light;
  const timeNote = !row.time ? null
    : over >= SLOW_MIN ? fill(t('{n} min over usual'), { n: over })
      : over <= -SLOW_MIN ? fill(t('{n} min faster than usual'), { n: -over })
        : fill(t('about usual ({usual})'), { usual: formatMinutes(row.time[1]) });
  const spoken = [
    `${t(j.short ?? j.label)}:`,
    `${formatCount(row.in[0])} ${unit} ${t('in')},`,
    `${formatCount(row.out[0])} ${t('out')},`,
    row.time ? `${formatMinutes(row.time[0])} ${t('through the port')}, ${timeNote},` : `${t('not timed')},`,
    `${t('revenue')} ${money(row.rev[0])}.`,
  ].join(' ');
  return (
    <ButtonBase
      data-return-id={`row-${row.id}`}
      onClick={() => onOpen(row.id, `row-${row.id}`)}
      aria-label={spoken}
      sx={{ display: 'grid', width: '100%', gridTemplateColumns: columns, gap: 2, alignItems: 'center', textAlign: 'left', px: wall ? 3 : 2, py: wall ? 0.5 : 1.5, borderBottom: (th) => `1px dashed ${th.palette.divider}`, '&:hover': { bgcolor: 'action.hover' } }}
    >
      <Stack direction="row" alignItems="center" gap={wall ? 1.5 : 1} sx={{ minWidth: 0 }}>
        <j.Icon sx={{ color: 'text.secondary', fontSize: wall ? 32 : 24 }} />
        <Box sx={{ minWidth: 0 }}>
          <Typography variant={wall ? 'wallLabel' : 'subtitle1'} component="p" noWrap>{t(j.short ?? j.label)}</Typography>
          <Typography variant={wall ? 'wallBody' : 'body2'} color="text.secondary" noWrap>{row.sub ?? unit}</Typography>
        </Box>
      </Stack>
      <Cell value={formatCount(row.in[0])} note={changeText(row.in[0], row.in[1])} />
      <Cell value={formatCount(row.out[0])} note={changeText(row.out[0], row.out[1])} />
      {row.time
        ? <Cell value={formatMinutes(row.time[0])} note={timeNote} noteColour={over >= SLOW_MIN ? slowColour : undefined} />
        : <Cell value="–" note={t('not timed')} muted />}
      <Stack direction="row" alignItems="center" justifyContent="space-between" gap={1} sx={{ minWidth: 0 }}>
        <Cell value={money(row.rev[0])} note={changeText(row.rev[0], row.rev[1])} />
        <ChevronRightRoundedIcon sx={{ color: 'text.secondary', flexShrink: 0 }} fontSize={wall ? 'large' : 'medium'} />
      </Stack>
    </ButtonBase>
  );
}

function TotalRow({ p, columns, money }) {
  const wall = useWall();
  const t = useT();
  return (
    <Box sx={{ display: 'grid', gridTemplateColumns: columns, gap: 2, alignItems: 'center', px: wall ? 3 : 2, py: wall ? 1 : 1.5 }}>
      <Box>
        <Typography variant={wall ? 'wallLabel' : 'subtitle1'} component="p">{t('Port')}</Typography>
        <Typography variant={wall ? 'wallBody' : 'body2'} color="text.secondary">{t('trucks, all journeys')}</Typography>
      </Box>
      <Cell value={formatCount(p.E)} note={changeText(p.E, p.prev.E)} />
      <Cell value={formatCount(p.L)} note={changeText(p.L, p.prev.L)} />
      <Box />
      <Cell value={money(p.rev)} note={fill(t('+ {vat} VAT for govt'), { vat: money(p.vat) })} />
    </Box>
  );
}

// One figure and the line under it; the figure never wraps (Annex 24.6).
function Cell({ value, note, noteColour, muted }) {
  const wall = useWall();
  const t = useT();
  return (
    <Box sx={{ minWidth: 0 }}>
      <Typography variant={wall ? 'wallLabel' : 'h6'} component="p" noWrap color={muted ? 'text.disabled' : 'text.primary'} sx={{ fontWeight: 700, fontVariantNumeric: 'tabular-nums' }}>{value}</Typography>
      {note && <Typography variant={wall ? 'wallBody' : 'body2'} noWrap sx={{ color: noteColour ?? 'text.secondary', fontWeight: noteColour ? 600 : 400 }}>{t(note)}</Typography>}
    </Box>
  );
}
