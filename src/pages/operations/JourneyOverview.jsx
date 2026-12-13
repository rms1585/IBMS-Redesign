import { Box, ButtonBase, Card, Stack, Typography } from '@mui/material';
import { alpha, useTheme } from '@mui/material/styles';
import { WALL_LABEL_SX } from '../../components/common';
import { ChevronRightRoundedIcon } from '../../components/icons';
import Label from '../../components/Label';
import { formatBDTWhole, formatCount, formatMinutes } from '../../demo/format';
import { useT } from '../../i18n/LanguageContext';
import BandTitle from './BandTitle';
import { changeText, fill, JOURNEYS, PERIODS } from './journeys';

// How many minutes over usual count as slow (amber), and how many under as faster.
const SLOW_MIN = 5;
const COLUMNS = 'minmax(0, 1.8fr) minmax(0, .8fr) minmax(0, .8fr) minmax(0, 1.35fr) minmax(0, 1.5fr)';

// Band 2, "Every journey": one row per journey with one figure per cell, for the chosen period against the
// comparison named above it (audit H2, H3, H4). A row opens its journey.
export default function JourneyOverview({ port, period, onOpen }) {
  const t = useT();
  const p = port.periods[period];
  const released = Math.max(0, p.wagons - (port.live.wagonsInSiding ?? 0) + 2);
  const rows = [
    { id: 'imp', in: [p.fIn + p.lIn, p.prev.fIn + p.prev.lIn], out: [p.fOut + p.lOut, p.prev.fOut + p.prev.lOut], time: [p.importMinutes, port.usual.importMinutes], rev: [p.impRev, p.prev.impRev] },
    { id: 'exp', in: [p.xIn, p.prev.xIn], out: [p.xOut, p.prev.xOut], time: [p.exportMinutes, port.usual.exportMinutes], rev: [p.expRev, p.prev.expRev] },
    port.hasPax && { id: 'pax', sub: port.hasBus ? fill(t('people · {n} buses'), { n: formatCount(p.bus) }) : null, in: [p.paxIn, p.prev.paxIn], out: [p.paxOut, p.prev.paxOut], time: null, rev: [p.paxRev + p.busRev, p.prev.paxRev + p.prev.busRev] },
    port.hasRail && { id: 'rail', in: [p.wagons, p.prev.wagons], out: [released, null], time: null, rev: [p.railRev, p.prev.railRev] },
  ].filter(Boolean);
  return (
    <Box component="section" aria-labelledby="journeys-title" sx={{ display: 'flex', flexDirection: 'column', minHeight: 0 }}>
      <BandTitle
        id="journeys-title"
        title="Every journey"
        detail={t(PERIODS[period].comparison)}
      />
      {/* Rows share the card's height and never shrink below their content, so they cannot slide under the header. */}
      <Card sx={{ flex: 1, overflow: 'visible', display: 'flex', flexDirection: 'column', '& > *': { flex: '1 0 auto' }, '& > :first-of-type': { flex: 'none' } }}>
        <Box
          aria-hidden
          sx={(th) => ({
            display: 'grid', gridTemplateColumns: COLUMNS, gap: 2, px: 3, py: 0.75, borderRadius: '16px 16px 0 0',
            // The same header as the app's data tables: grey 700 on the neutral band, with a solid rule under it.
            bgcolor: 'background.neutral', borderBottom: `1px solid ${th.palette.divider}`,
            color: th.palette.mode === 'light' ? th.palette.grey[700] : th.palette.text.secondary,
          })}
        >
          {['Journey', 'In', 'Out', 'Time in port', 'Revenue, excl. VAT'].map((h) => (
            <Typography key={h} variant="wallBody" color="inherit" noWrap sx={{ fontWeight: 600 }}>{t(h)}</Typography>
          ))}
        </Box>
        {rows.map((r) => <JourneyRow key={r.id} row={r} onOpen={onOpen} />)}
        <TotalRow p={p} />
      </Card>
    </Box>
  );
}

function JourneyIcon({ journey }) {
  const theme = useTheme();
  const j = JOURNEYS[journey];
  const c = j.color === 'grey' ? { main: theme.palette.grey[500], text: theme.palette.text.secondary } : theme.palette[j.color];
  const ink = theme.palette.mode === 'light' ? c.text ?? c.dark : c.light ?? theme.palette.text.secondary;
  return (
    <Box sx={{ width: 48, height: 48, borderRadius: '12px', display: 'grid', placeItems: 'center', flexShrink: 0, bgcolor: alpha(c.main, 0.14), color: ink }}>
      <j.Icon sx={{ fontSize: 28 }} />
    </Box>
  );
}

function JourneyRow({ row, onOpen }) {
  const t = useT();
  const j = JOURNEYS[row.id];
  const unit = t(j.unit);
  const over = row.time ? row.time[0] - row.time[1] : 0;
  const timeNote = !row.time ? null
    : over >= SLOW_MIN ? fill(t('{n} min over usual'), { n: over })
      : over <= -SLOW_MIN ? fill(t('{n} min faster than usual'), { n: -over })
        : fill(t('about usual ({usual})'), { usual: formatMinutes(row.time[1]) });
  const spoken = [
    `${t(j.short ?? j.label)}:`,
    `${formatCount(row.in[0])} ${unit} ${t('in')},`,
    `${formatCount(row.out[0])} ${t('out')},`,
    row.time ? `${formatMinutes(row.time[0])} ${t('through the port')}, ${timeNote},` : `${t('not timed')},`,
    `${t('revenue')} ${formatBDTWhole(row.rev[0])}.`,
  ].join(' ');
  return (
    <ButtonBase
      data-return-id={`row-${row.id}`}
      onClick={() => onOpen(row.id, `row-${row.id}`)}
      aria-label={spoken}
      sx={{ display: 'grid', width: '100%', gridTemplateColumns: COLUMNS, gap: 2, alignItems: 'center', textAlign: 'left', px: 3, py: 1, borderBottom: (th) => `1px dashed ${th.palette.divider}`, '&:hover': { bgcolor: 'action.hover' } }}
    >
      <Stack direction="row" alignItems="center" gap={1.5} sx={{ minWidth: 0 }}>
        <JourneyIcon journey={row.id} />
        <Box sx={{ minWidth: 0 }}>
          <Typography variant="wallLabel" component="p" noWrap sx={{ fontWeight: 700 }}>{t(j.short ?? j.label)}</Typography>
          <Typography variant="wallBody" color="text.secondary" noWrap>{row.sub ?? unit}</Typography>
        </Box>
      </Stack>
      <Cell value={formatCount(row.in[0])} note={changeText(row.in[0], row.in[1])} />
      <Cell value={formatCount(row.out[0])} note={changeText(row.out[0], row.out[1])} />
      {row.time ? (
        <Box sx={{ minWidth: 0 }}>
          <Figure>{formatMinutes(row.time[0])}</Figure>
          {over >= SLOW_MIN
            ? <Label color="warning" sx={{ ...WALL_LABEL_SX, height: 32 }}>{timeNote}</Label>
            : <Typography variant="wallBody" color="text.secondary" noWrap>{timeNote}</Typography>}
        </Box>
      ) : <Cell value="–" note={t('not timed')} muted />}
      <Stack direction="row" alignItems="center" justifyContent="space-between" gap={1} sx={{ minWidth: 0 }}>
        <Cell value={formatBDTWhole(row.rev[0])} note={changeText(row.rev[0], row.rev[1])} />
        <ChevronRightRoundedIcon sx={{ color: 'text.secondary', flexShrink: 0, fontSize: 32 }} />
      </Stack>
    </ButtonBase>
  );
}

function TotalRow({ p }) {
  const t = useT();
  return (
    <Box sx={{ display: 'grid', gridTemplateColumns: COLUMNS, gap: 2, alignItems: 'center', px: 3, py: 1 }}>
      <Box sx={{ pl: 7.5 }}>
        <Typography variant="wallLabel" component="p" sx={{ fontWeight: 700 }}>{t('Port')}</Typography>
        <Typography variant="wallBody" color="text.secondary" noWrap>{t('trucks, all journeys')}</Typography>
      </Box>
      <Cell value={formatCount(p.E)} note={changeText(p.E, p.prev.E)} />
      <Cell value={formatCount(p.L)} note={changeText(p.L, p.prev.L)} />
      <Box />
      <Cell value={formatBDTWhole(p.rev)} note={fill(t('+ {vat} VAT for govt'), { vat: formatBDTWhole(p.vat) })} />
    </Box>
  );
}

function Figure({ children, muted }) {
  return <Typography variant="wallLabel" component="p" noWrap color={muted ? 'text.disabled' : 'text.primary'} sx={{ fontWeight: 700, fontVariantNumeric: 'tabular-nums' }}>{children}</Typography>;
}

// One figure and the line under it; the figure never wraps (Annex 24.6).
function Cell({ value, note, muted }) {
  const t = useT();
  return (
    <Box sx={{ minWidth: 0 }}>
      <Figure muted={muted}>{value}</Figure>
      {note && <Typography variant="wallBody" color="text.secondary" noWrap>{t(note)}</Typography>}
    </Box>
  );
}
