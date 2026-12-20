import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { Alert, Box, Button, Card, Checkbox, Collapse, IconButton, InputAdornment, ListItemIcon, ListSubheader, Menu, MenuItem, Radio, Stack, Table, TableBody, TableCell, TableHead, TableRow, TextField, Tooltip, Typography, useMediaQuery } from '@mui/material';
import { alpha, useTheme } from '@mui/material/styles';
import Label from '../components/Label';
import { AccessTimeRoundedIcon, CancelRoundedIcon, CheckCircleRoundedIcon, CheckRoundedIcon, FilterListRoundedIcon, ChevronRightRoundedIcon, InfoOutlinedIcon, KeyboardArrowDownRoundedIcon, WarningAmberRoundedIcon } from '../components/icons';
import { muiColorOf } from './status';
import { formatDateTime } from './format';
import { useT } from '../i18n/LanguageContext';
import DeckCamera from './DeckCamera';
import { SortHeadCell, useTableSort } from '../components/tableSort';

// A clock at the end of a time field, so it reads as a time before anything is typed (product owner, 2026-12-03).
export function ClockAdornment() {
  return <InputAdornment position="end"><AccessTimeRoundedIcon fontSize="small" sx={{ color: 'text.secondary' }} /></InputAdornment>;
}

// A date-and-time field with the clock in place of the browser's own calendar mark; the clock opens the browser's picker.
export function DateTimeField({ label, disabled, slotProps, sx, ...rest }) {
  const input = useRef(null);
  const open = () => { try { input.current?.showPicker(); } catch { input.current?.focus(); } };
  return (
    <TextField
      type="datetime-local"
      label={label}
      disabled={disabled}
      inputRef={input}
      {...rest}
      sx={{ '& input::-webkit-calendar-picker-indicator': { display: 'none' }, ...sx }}
      slotProps={{
        ...slotProps,
        inputLabel: { shrink: true, ...slotProps?.inputLabel },
        input: {
          endAdornment: (
            <InputAdornment position="end">
              <IconButton size="small" edge="end" onClick={open} disabled={disabled} aria-label={`${label}: open picker`}>
                <AccessTimeRoundedIcon fontSize="small" />
              </IconButton>
            </InputAdornment>
          ),
        },
      }}
    />
  );
}

// Equipment picked from a dropdown; each choice sits inside the field as a chip with a cross (product owner, 2026-12-03).
// The menu closes after each pick so the new chip shows; the cross takes a choice out without opening the menu.
// Read vs decide (product owner, 2026-12-15): information that is only there to read sits on a flat light-grey
// surface (a 6% grey tint) with no border and no hover, like a printed label. Anything the officer acts on stays white with a border,
// so the two never look alike. Use `infoSurface` in sx for read-only tiles and cards.
export const infoSurface = {
  // Between grey 50 (too close to white to see) and grey 100 (product owner, 2026-12-15: lighter than 100).
  bgcolor: (th) => alpha(th.palette.grey[500], th.palette.mode === 'light' ? 0.06 : 0.12),
  borderRadius: 1.5,
};

// The part of a record where the officer decides (product owner, 2026-12-15): a divider from the facts above and a
// green "Your decision" label, then the choices; the action button follows it.
export function DecisionSection({ children, title = 'Your decision' }) {
  const t = useT();
  return (
    <Box component="section" aria-label={t(title)} sx={{ borderTop: 1, borderColor: 'divider', pt: 2.5 }}>
      <Typography variant="overline" component="h3" sx={{ display: 'block', color: 'primary.dark', lineHeight: 1.5, mb: 1.5 }}>{t(title)}</Typography>
      <Stack spacing={2.5}>{children}</Stack>
    </Box>
  );
}

// The queue's views behind a filter icon instead of tabs (product owner, 2026-12-15). The icon sits beside the other
// 40px queue buttons; the menu lists every view with its count and a check on the current one.
export function QueueViewMenu({ title, value, options, onChange }) {
  const t = useT();
  const [anchor, setAnchor] = useState(null);
  const current = options.find((o) => o.value === value);
  const label = `${t(title)}: ${t(current?.label ?? '')}`;
  return (
    <>
      <Tooltip title={label}>
        <IconButton
          aria-label={label}
          aria-haspopup="menu"
          aria-expanded={Boolean(anchor)}
          onClick={(e) => setAnchor(e.currentTarget)}
          sx={{ border: 1, borderColor: 'divider', borderRadius: 1, width: 40, height: 40, color: 'text.secondary' }}
        >
          <FilterListRoundedIcon fontSize="small" />
        </IconButton>
      </Tooltip>
      <Menu anchorEl={anchor} open={Boolean(anchor)} onClose={() => setAnchor(null)} anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }} transformOrigin={{ vertical: 'top', horizontal: 'right' }}>
        <ListSubheader sx={{ lineHeight: '32px' }}>{t(title)}</ListSubheader>
        {options.map((o) => (
          <MenuItem key={o.value} selected={o.value === value} onClick={() => { onChange(o.value); setAnchor(null); }} sx={{ minWidth: 220, gap: 2 }}>
            <ListItemIcon>{o.value === value && <CheckRoundedIcon fontSize="small" />}</ListItemIcon>
            <Box component="span" sx={{ flex: 1 }}>{t(o.label)}</Box>
            <Typography component="span" variant="caption" color="text.secondary">{o.count}</Typography>
          </MenuItem>
        ))}
      </Menu>
    </>
  );
}

// Which view the queue shows, under its search row, so the list never reads as "everything".
export function QueueViewCaption({ label, count }) {
  const t = useT();
  return (
    <Typography variant="subtitle2" component="h2" sx={{ mt: 1.5 }}>
      {t(label)} <Box component="span" sx={{ color: 'text.secondary', fontWeight: 400 }}>· {count}</Box>
    </Typography>
  );
}

// Static facts folded away behind a "Show info" link (product owner, 2026-12-15), so the decision is the first thing
// on screen. Closed by default; give it a key per record so it closes again when another truck is opened. `head` sits
// on the left of the link's row, so the link lines up with the record's title on the far right.
export function InfoReveal({ head, children, showLabel = 'Show info', hideLabel = 'Hide info' }) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const id = useId();
  return (
    <Box>
      <Stack direction="row" alignItems="flex-start" justifyContent="space-between" spacing={2}>
        <Box sx={{ minWidth: 0 }}>{head}</Box>
        <Button
          variant="text"
          size="small"
          aria-expanded={open}
          aria-controls={id}
          onClick={() => setOpen((o) => !o)}
          endIcon={<KeyboardArrowDownRoundedIcon sx={{ transition: 'transform 200ms', transform: open ? 'rotate(180deg)' : 'none' }} />}
          sx={{ flexShrink: 0, mr: -1, px: 1, fontWeight: 600, whiteSpace: 'nowrap' }}
        >
          {t(open ? hideLabel : showLabel)}
        </Button>
      </Stack>
      <Collapse in={open} id={id} unmountOnExit>
        <Stack spacing={2.5} sx={{ pt: 1.5 }}>{children}</Stack>
      </Collapse>
    </Box>
  );
}

// Choice blocks (product owner, 2026-12-15): every option is visible as a block and one tap picks it, in place of a
// dropdown. Single choice uses radio buttons, several choices use checkboxes. Every block in a set is the same height,
// row after row (2026-12-15). A block shows a title (with an optional tag beside it), a grey detail line, an optional
// red warning and an optional `footTag` below everything (2026-12-15). The chosen block has a green border with an inset ring (so
// choosing never shifts the layout) and a light green fill. Blocks wrap in a grid, one column on a phone.
export function ChoiceBlocks({ label, ariaLabel, required = false, helper, options, value, onChange, multiple = false, minWidth = 220, sx }) {
  const t = useT();
  const chosen = (v) => (multiple ? value.includes(v) : value === v);
  const pick = (v) => onChange(multiple ? (value.includes(v) ? value.filter((x) => x !== v) : [...value, v]) : v);
  const name = useRef(`choice-${Math.random().toString(36).slice(2)}`).current;
  return (
    <Box component="fieldset" sx={{ border: 0, p: 0, m: 0, minWidth: 0, ...sx }} aria-label={ariaLabel}>
      {label && (
        <Typography component="legend" variant="subtitle2" sx={{ mb: 1, p: 0 }}>
          {t(label)}{required && <Box component="span" sx={{ color: 'error.main' }}> *</Box>}
        </Typography>
      )}
      <Box role={multiple ? 'group' : 'radiogroup'} aria-label={ariaLabel ?? (label ? t(label) : undefined)} sx={{ display: 'grid', gap: 1, gridTemplateColumns: `repeat(auto-fill, minmax(min(${minWidth}px, 100%), 1fr))`, gridAutoRows: '1fr' }}>
        {options.map((o) => {
          const on = chosen(o.value);
          const Control = multiple ? Checkbox : Radio;
          return (
            <Box key={o.value} component="label" sx={{
              display: 'flex', alignItems: 'flex-start', gap: 0.5, pl: 0.5, pr: 1.5, py: 1, borderRadius: 1.5,
              cursor: o.disabled ? 'not-allowed' : 'pointer', opacity: o.disabled ? 0.6 : 1,
              border: 1, borderColor: on ? 'primary.main' : 'divider',
              boxShadow: (th) => (on ? `inset 0 0 0 1px ${th.palette.primary.main}` : 'none'),
              bgcolor: (th) => (on ? alpha(th.palette.primary.main, 0.08) : th.palette.background.paper),
              transition: 'background-color .15s, border-color .15s',
              '&:hover': o.disabled ? {} : { borderColor: on ? 'primary.main' : 'grey.400', bgcolor: (th) => (on ? alpha(th.palette.primary.main, 0.12) : th.palette.grey[100]) },
              '&:has(input:focus-visible)': { outline: 2, outlineStyle: 'solid', outlineColor: 'primary.main', outlineOffset: 2 },
            }}>
              <Control name={name} value={o.value} checked={on} disabled={o.disabled} onChange={() => pick(o.value)} size="small" sx={{ p: 0.5 }} />
              <Box sx={{ minWidth: 0, pt: 0.25 }}>
                <Stack direction="row" alignItems="center" flexWrap="wrap" columnGap={1}>
                  <Typography variant="body2" sx={{ fontWeight: 600, color: on ? 'primary.dark' : 'text.primary' }}>{o.title}</Typography>
                  {o.tag}
                </Stack>
                {o.detail && <Typography variant="caption" color="text.secondary" component="div">{o.detail}</Typography>}
                {o.warning && <Typography variant="caption" color="error.text" component="div">{o.warning}</Typography>}
                {o.footTag && <Box sx={{ mt: 0.5 }}>{o.footTag}</Box>}
              </Box>
            </Box>
          );
        })}
      </Box>
      {helper && <Typography variant="caption" color="text.secondary" component="div" sx={{ mt: 0.75 }}>{t(helper)}</Typography>}
    </Box>
  );
}

// Equipment as checkbox blocks (2026-12-15): any number, or none. An unavailable machine shows why and cannot be picked.
export function EquipmentField({ machines, value, onChange, label = 'Equipment needed', helper = 'Choose any number, or none. Charged at the tariff rate for its unit.' }) {
  const t = useT();
  return (
    <ChoiceBlocks
      multiple
      label={label}
      helper={helper}
      value={value}
      onChange={onChange}
      minWidth={180}
      options={machines.map((m) => ({ value: m.code, title: m.name, detail: `${t('Charged')} ${m.unit.toLowerCase()}`, footTag: m.available ? undefined : <Label color="warning" sx={{ height: 20 }}>{t('Unavailable')}</Label>, disabled: !m.available }))}
    />
  );
}

// A status word in its one tone (Annex 24.5). Never a dot alone.
export function StatusPill({ word, sx }) {
  const t = useT();
  return <Label color={muiColorOf(word)} sx={sx}>{t(word)}</Label>;
}

// How a value was recorded, when it did not come from a device or BNSW (Annex 24.5).
const MARKED = ['Keyed at the gate', 'Keyed by the agency', "Keyed from Customs' reference", 'Typed by hand', 'Declared', 'Back-entered from form', 'Differs from BNSW, case open'];
export function SourceMarker({ source, always = false }) {
  const t = useT();
  if (!source) return null;
  if (MARKED.includes(source)) return <Label color="warning" variant="outlined" sx={{ borderWidth: 1, fontWeight: 600 }}>{t(source)}</Label>;
  if (source === 'Keyed, confirmed by BNSW') return <Label color="success" variant="outlined" sx={{ borderWidth: 1, fontWeight: 600 }}>{t(source)}</Label>;
  if (!always) return null;
  return <Typography component="span" variant="caption" color="text.secondary">{source === 'BNSW' ? t('From BNSW') : source === 'Device' ? t('From the device') : source}</Typography>;
}

// Plates in plain bold, as registered; no plate box (Annex 24.6).
// A hero plate is never wrapped or cut, so it scales with the bench record card: 36px when there is room (product
// owner, 2026-11-30), down to h5 in a narrow card (recorded exception to the fixed type scale).
// The record's title plate is 24px on every screen (product owner, 2026-12-15); it was 36px and crowded the decision.
export function Plate({ children, size = 'body', sx }) {
  const variant = size === 'hero' || size === 'large' ? 'h5' : 'subtitle2';
  return <Typography component="span" variant={variant} sx={{ fontWeight: 700, whiteSpace: 'nowrap', ...sx }}>{children}</Typography>;
}

// Identifiers in the form their issuer prints them: never wrapped or shortened.
export function Id({ children, sx }) {
  return <Typography component="span" variant="body2" sx={{ whiteSpace: 'nowrap', fontWeight: 600, ...sx }}>{children}</Typography>;
}

// Checklist with only three marks: a tick the system made, a cross with its reason, a grey information mark.
export function Checklist({ checks }) {
  const t = useT();
  return (
    <Stack component="ul" spacing={1} sx={{ listStyle: 'none', p: 0, m: 0, mb: 1.5 }}>
      {checks.map((c) => (
        <Stack component="li" key={c.label} direction="row" spacing={1.25} alignItems="flex-start">
          {/* pass, fail (blocks the action), warn (needs attention, stops nothing; Annex 24.5) or information. */}
          <Box sx={{ mt: '2px', color: c.state === 'pass' ? 'success.main' : c.state === 'fail' ? 'error.main' : c.state === 'warn' ? 'warning.main' : 'text.disabled', display: 'flex' }}>
            {c.state === 'pass' ? <CheckCircleRoundedIcon fontSize="small" /> : c.state === 'fail' ? <CancelRoundedIcon fontSize="small" /> : c.state === 'warn' ? <WarningAmberRoundedIcon fontSize="small" /> : <InfoOutlinedIcon fontSize="small" />}
          </Box>
          <Box sx={{ minWidth: 0 }}>
            <Typography variant="subtitle2">
              <Box component="span" sx={{ position: 'absolute', width: '1px', height: '1px', margin: '-1px', overflow: 'hidden', clip: 'rect(0 0 0 0)' }}>{c.state === 'pass' ? `${t('Passed')}: ` : c.state === 'fail' ? `${t('Failed')}: ` : c.state === 'warn' ? `${t('Needs attention')}: ` : `${t('Information')}: `}</Box>
              {t(c.label)}
            </Typography>
            {c.text && <Typography variant="body2" color="text.secondary">{typeof c.text === 'string' ? t(c.text) : c.text}</Typography>}
          </Box>
        </Stack>
      ))}
    </Stack>
  );
}

// The one blocking reason and the one main action, pinned together (Annex 24.3).
// `secondary` puts an outlined button (such as Cancel) to the left of the main action.
export function ActionFoot({ checks = [], label, onClick, keyHint, disabled, extraBlocker, color = 'primary', secondary }) {
  const blocker = extraBlocker ?? checks.find((c) => c.state === 'fail');
  return (
    // Sticks to the bottom of the window while its card runs below it, so the main action is in reach at 1366×768 (M2 B2).
    // In a fixed-height bench the card has no bottom padding (the foot sticks to its edge), so the foot carries the card's
    // 20px itself and the button sits as far from the bottom edge as the content does from the sides (2026-11-30).
    // Outlined rows reach 12px past the content on each side, so the foot's background reaches 16px (as a hard shadow,
    // which leaves its line and buttons where they are); otherwise their red outline shows beside the buttons (2026-12-20).
    <Stack className="action-foot" spacing={1} sx={{ pt: 1.5, pb: 0.5, mt: 'auto', borderTop: 1, borderColor: 'divider', position: 'sticky', bottom: 0, zIndex: 1, bgcolor: 'background.paper', boxShadow: (th) => `${th.spacing(-2)} 0 0 ${th.palette.background.paper}, ${th.spacing(2)} 0 0 ${th.palette.background.paper}` }}>
      {blocker && (
        <Typography variant="body2" color="error.text" role="status">
          <Box component="span" sx={{ fontWeight: 600 }}>{blocker.label ?? 'Blocked'}: </Box>{blocker.text}
        </Typography>
      )}
      {/* Side by side while both labels fit; otherwise the main action goes on top, full width, and Cancel under it
          (wrap-reverse puts the second button's line above the first). */}
      <Stack direction="row" useFlexGap gap={1.5} sx={{ flexWrap: 'wrap-reverse' }}>
        {secondary && <Button size="large" variant="outlined" color="inherit" onClick={secondary.onClick} sx={{ flex: '1 1 0', minWidth: 'max-content', whiteSpace: 'nowrap' }}>{secondary.label}</Button>}
        <Button size="large" variant="contained" color={color} disabled={Boolean(blocker) || disabled} onClick={onClick} sx={{ flex: '1 1 0', minWidth: 'max-content', whiteSpace: 'nowrap' }}>
          {label}{keyHint && <Box component="kbd" sx={{ ml: 1, px: 0.75, borderRadius: 0.5, border: 1, borderColor: 'currentColor', typography: 'caption', fontWeight: 700, fontFamily: 'inherit', opacity: 0.8 }}>{keyHint}</Box>}
        </Button>
      </Stack>
    </Stack>
  );
}

// Bench: context strip, then queue (oldest first, never paginated) | the subject | checks and the action.
// Three columns from tablet width up (product owner, 2026-11-30): the queue and the checks (with the camera view)
// are 340px, or 300px on windows narrower than 1440px such as 1366x768 (2026-11-29). Where the content area cannot
// spare that, the two side columns narrow together so the record in the middle keeps at least 260px. Columns follow
// the content area (the `main` container), so an open navigation counts. On a phone everything stacks, and the
// camera view drops below the checks and the action.
const BENCH_THREE = '@container main (min-width: 600px)';
export const BENCH_PHONE = '@container main (max-width: 599.95px)';
// The right column (checks, camera and action) is 340px on every screen below 1900px, even where the queue narrows to
// 300px, and 520px from 1900px up (product owner, 2026-11-30).
const BENCH_SIDE = {
  '--bench-side': '340px', '--bench-right': '340px',
  '@media (max-width: 1439.95px)': { '--bench-side': '300px' },
  '@media (min-width: 1900px)': { '--bench-right': '520px' },
};
const SIDE_COLUMN = 'min(var(--bench-side), calc((100cqi - 260px - 32px) / 2))';
const RIGHT_COLUMN = 'min(var(--bench-right), calc((100cqi - 260px - 32px) / 2))';
// With `fill`, the three cards take the window height left below them and scroll inside, so the page itself does not
// scroll (product owner, 2026-11-30). Only with three columns, and only where that leaves the cards at least 420px;
// on a phone or a very short window the cards keep their natural height and the page scrolls.
const FILL_MIN = 420;
const FILL_GAP = 24;
const MAIN_BOTTOM_PADDING = 64;

function useFillHeight(on) {
  const ref = useRef(null);
  const [height, setHeight] = useState(null);
  useLayoutEffect(() => {
    const grid = ref.current;
    if (!on || !grid) return undefined;
    const measure = () => {
      const h = Math.floor(window.innerHeight - (grid.getBoundingClientRect().top + window.scrollY) - FILL_GAP);
      setHeight(h >= FILL_MIN ? h : null);
    };
    measure();
    // Strips above the bench (outage, keyed values) come and go and move it down or up.
    const observer = new ResizeObserver(measure);
    if (grid.parentElement) observer.observe(grid.parentElement);
    window.addEventListener('resize', measure);
    return () => { observer.disconnect(); window.removeEventListener('resize', measure); };
  }, [on]);
  return [ref, height];
}

// The head of a queue card that stays put while the trucks scroll under it (product owner, 2026-12-15). It covers the
// card's 16px padding edge to edge, so nothing shows above or beside it. Its parent must space children with gap
// (a Stack with useFlexGap), since margins would cancel the pull into the padding. The browser measures sticky from
// inside the card's padding, so `top` takes that padding back.
export function StickyQueueHead({ children }) {
  return (
    <Box sx={{ position: 'sticky', top: (th) => th.spacing(-2), zIndex: 2, bgcolor: 'background.paper', mt: -2, mx: -2, px: 2, pt: 2, pb: 0.5 }}>
      {children}
    </Box>
  );
}

export function Bench({ context, queue, center, right, fill = false }) {
  const t = useT();
  const [gridRef, height] = useFillHeight(fill);
  const fixed = fill && height != null;
  const scroll = fixed ? { [BENCH_THREE]: { height: '100%', overflowY: 'auto', overscrollBehavior: 'contain' } } : null;
  return (
    // The main area's bottom padding is taken back, so the cards end FILL_GAP above the window's edge.
    <Stack spacing={2} sx={fixed ? { [BENCH_THREE]: { mb: `${FILL_GAP - MAIN_BOTTOM_PADDING}px` } } : null}>
      {context && (
        <Card sx={{ px: 2.5, py: 1.5 }}>
          <Stack direction="row" flexWrap="wrap" columnGap={4} rowGap={1} alignItems="center">
            {context.map((c) => (
              <Box key={c.label}>
                <Typography variant="caption" color="text.secondary" component="div">{t(c.label)}</Typography>
                <Typography variant="subtitle2">{c.value}</Typography>
              </Box>
            ))}
          </Stack>
        </Card>
      )}
      <Box
        ref={gridRef}
        sx={{
          display: 'grid', gap: 2, alignItems: 'start', gridTemplateColumns: 'minmax(0,1fr)', ...BENCH_SIDE,
          [BENCH_THREE]: {
            // Without a queue (Border gate, product owner 2026-11-30) the record and the right column share the width.
            // Without a right column (Posting, product owner 2026-12-01) the queue and the record share the width.
            gridTemplateColumns: [queue && SIDE_COLUMN, 'minmax(0,1fr)', right && RIGHT_COLUMN].filter(Boolean).join(' '),
            ...(fixed && { height, alignItems: 'stretch' }),
          },
        }}
      >
        {queue && <Card sx={{ p: 2, minWidth: 0, ...scroll }}>{queue}</Card>}
        {/* A size container, so the hero plate can scale to the card. */}
        {/* In a fixed-height bench the action foot sticks to the card's very bottom edge and carries the padding itself;
            with the card's own bottom padding, content would show through the strip below the foot (2026-12-06). */}
        <Card sx={{ p: { xs: 2, sm: 3 }, minWidth: 0, containerType: 'inline-size', ...scroll, ...(fixed && { [BENCH_THREE]: { ...scroll[BENCH_THREE], '&:has(.action-foot)': { pb: 0 }, '& .action-foot': { pb: 3 } } }) }}>{center}</Card>
        {right !== undefined && <Card sx={{ p: 2.5, minWidth: 0, overflow: 'visible', display: 'flex', flexDirection: 'column', [BENCH_THREE]: { minHeight: 440, ...(fixed && { minHeight: 0, height: '100%', overflowY: 'auto', overscrollBehavior: 'contain', pb: 0, '& .action-foot': { pb: 2.5 } }) } }}>{right}</Card>}
      </Box>
    </Stack>
  );
}

// `pill` shows the count as a small pill beside the title instead of "· n".
// `noHeader` drops the title and count when the list sits under its own tabs.
// Chip tabs (product owner, 2026-12-15): separate pill chips side by side, 8px apart; the chosen one is green
// (light green fill, green border and count), the rest white with a hairline border. Chips hug their content; when they are wider than the track it scrolls
// sideways (no scrollbar), and the chosen pill slides to the middle with its neighbours partly in view. Arrow keys
// move between tabs.
export function SegmentedTabs({ value, onChange, options, label }) {
  const t = useT();
  const trackRef = useRef(null);
  useEffect(() => {
    const track = trackRef.current;
    const pill = track?.querySelector(`[data-value="${value}"]`);
    if (!pill) return;
    // Scroll the track only, never the page (offsets are from the track, which is positioned). The chosen pill is
    // centred, so its neighbours peek in on both sides and are easy to reach; the first and last pills stop at the
    // track's edge, since the scroll cannot go past either end.
    track.scrollTo({ left: pill.offsetLeft + pill.offsetWidth / 2 - track.clientWidth / 2, behavior: 'smooth' });
  }, [value]);
  const move = (e) => {
    const i = options.findIndex((o) => o.value === value);
    const step = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
    if (!step) return;
    e.preventDefault();
    const next = options[(i + step + options.length) % options.length];
    onChange(next.value);
    e.currentTarget.parentElement.querySelector(`[data-value="${next.value}"]`)?.focus();
  };
  return (
    <Box ref={trackRef} role="tablist" aria-label={t(label)} sx={{ position: 'relative', display: 'flex', gap: 1, p: 0.25, overflowX: 'auto', overscrollBehaviorX: 'contain', scrollbarWidth: 'none', '&::-webkit-scrollbar': { display: 'none' } }}>
      {options.map((o) => {
        const on = o.value === value;
        return (
          <Box
            key={o.value}
            component="button"
            type="button"
            role="tab"
            data-value={o.value}
            aria-selected={on}
            tabIndex={on ? 0 : -1}
            onClick={() => onChange(o.value)}
            onKeyDown={move}
            sx={{
              flex: '0 0 auto', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 0.75,
              px: 1.5, py: 0.75, border: 1, borderRadius: 99, cursor: 'pointer', font: 'inherit', typography: 'body2',
              fontWeight: on ? 600 : 500, whiteSpace: 'nowrap',
              color: on ? 'primary.dark' : 'text.secondary',
              borderColor: on ? 'primary.main' : 'divider',
              bgcolor: on ? 'primary.lighter' : 'background.paper',
              transition: 'background-color .15s, border-color .15s, color .15s',
              '&:hover': on ? {} : { color: 'text.primary', borderColor: 'grey.400', bgcolor: 'grey.100' },
              '&:focus-visible': { outline: 2, outlineColor: 'primary.main', outlineOffset: 1 },
            }}
          >
            {t(o.label)}
            {o.count != null && (
              <Box component="span" sx={{ minWidth: 18, height: 18, px: 0.5, borderRadius: 99, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', typography: 'caption', fontWeight: 700, lineHeight: 1, color: 'common.white', bgcolor: on ? 'primary.main' : 'grey.500' }}>
                {o.count}
              </Box>
            )}
          </Box>
        );
      })}
    </Box>
  );
}

export function QueueList({ title, items, selected, onSelect, render, empty, pill = false, noHeader = false }) {
  const t = useT();
  return (
    <Stack spacing={1}>
      {noHeader ? null : pill ? (
        <Stack direction="row" alignItems="center" justifyContent="space-between" spacing={1}>
          <Typography variant="subtitle2">{t(title)}</Typography>
          <Box component="span" sx={{ px: 1, borderRadius: 99, bgcolor: 'action.selected', typography: 'caption', fontWeight: 600, color: 'text.secondary' }}>{items.length}</Box>
        </Stack>
      ) : <Typography variant="subtitle2">{t(title)} · {items.length}</Typography>}
      {items.length === 0 && <Typography variant="body2" color="text.secondary">{empty}</Typography>}
      <Stack component="ul" role="listbox" aria-label={t(title)} spacing={0.5} sx={{ listStyle: 'none', p: 0, m: 0 }}>
        {items.map((it) => (
          <Box
            component="li"
            role="option"
            aria-selected={selected === it.id}
            tabIndex={0}
            key={it.id}
            onClick={() => onSelect(it.id)}
            onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onSelect(it.id); } }}
            sx={{ p: 1.25, borderRadius: 1, cursor: 'pointer', border: 1, borderColor: selected === it.id ? 'primary.main' : 'divider', bgcolor: selected === it.id ? 'action.selected' : 'transparent', '&:hover': { bgcolor: 'action.hover' }, '&:focus-visible': { outline: 2, outlineColor: 'primary.main', outlineStyle: 'solid' } }}
          >
            {render(it)}
          </Box>
        ))}
      </Stack>
    </Stack>
  );
}

// A queue in labelled groups, each with its count. The selected row carries a bar on its leading edge.
export function QueueGroups({ label, groups, selected, onSelect, render, empty }) {
  const t = useT();
  const total = groups.reduce((n, g) => n + g.items.length, 0);
  if (!total) return <Typography variant="body2" color="text.secondary">{empty}</Typography>;
  return (
    <Stack spacing={2}>
      {groups.filter((g) => g.items.length).map((g) => (
        <Box key={g.title}>
          <Stack direction="row" justifyContent="space-between" sx={{ px: 1, mb: 0.5 }}>
            <Typography variant="caption" color="text.secondary">{t(g.title)}</Typography>
            <Typography variant="caption" color="text.secondary">{g.items.length}</Typography>
          </Stack>
          <Stack component="ul" role="listbox" aria-label={`${t(label)}: ${t(g.title)}`} spacing={0.25} sx={{ listStyle: 'none', p: 0, m: 0 }}>
            {g.items.map((it) => {
              const on = selected === it.id;
              return (
                <Box
                  component="li"
                  role="option"
                  aria-selected={on}
                  tabIndex={0}
                  key={it.id}
                  onClick={() => onSelect(it.id)}
                  onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onSelect(it.id); } }}
                  sx={{
                    py: 1.25, px: 1.5, borderRadius: 1, cursor: 'pointer', borderLeft: 3, borderColor: on ? 'primary.main' : 'transparent',
                    bgcolor: on ? 'action.selected' : 'transparent', '&:hover': { bgcolor: on ? 'action.selected' : 'action.hover' },
                    '&:focus-visible': { outline: 2, outlineColor: 'primary.main', outlineStyle: 'solid', outlineOffset: -2 },
                  }}
                >
                  {render(it)}
                </Box>
              );
            })}
          </Stack>
        </Box>
      ))}
    </Stack>
  );
}

// A titled card of label and value rows. Rows with no value are left out; `id: true` marks an identifier.
export function DetailCard({ title, rows }) {
  const t = useT();
  return (
    <Box sx={{ border: 1, borderColor: 'divider', borderRadius: 1.5, px: 2, pt: 1.5, pb: 0.5, minWidth: 0 }}>
      <Typography variant="subtitle2" sx={{ mb: 0.5 }}>{t(title)}</Typography>
      <Box component="dl" sx={{ m: 0 }}>
        {rows.filter((r) => r.value != null && r.value !== '').map((r, i) => (
          // A value too long for the row drops below its label; identifiers are never broken (Annex 24.6).
          <Stack key={r.label} direction="row" flexWrap="wrap" alignItems="baseline" columnGap={2} sx={{ py: 1.25, borderTop: i ? 1 : 0, borderColor: 'divider' }}>
            <Typography component="dt" variant="caption" color="text.secondary">{t(r.label)}</Typography>
            <Box component="dd" sx={{ m: 0, ml: 'auto', typography: 'body2', fontWeight: 600, textAlign: 'right', minWidth: 0, whiteSpace: r.id ? 'nowrap' : 'normal' }}>{r.value}</Box>
          </Stack>
        ))}
      </Box>
    </Box>
  );
}

// The checks folded to one line while they all pass; anything that fails or needs attention is always shown.
export function CheckSummary({ checks }) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const flagged = checks.filter((c) => c.state === 'fail' || c.state === 'warn');
  const passed = checks.filter((c) => c.state === 'pass').length;
  if (!checks.length) return null;
  return (
    <Box sx={{ mb: 1.5 }}>
      {flagged.length > 0 && <Checklist checks={flagged} />}
      {flagged.length === 0 && (
        <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: open ? 1 : 0 }}>
          <Box sx={{ color: 'success.main', display: 'flex' }}><CheckCircleRoundedIcon fontSize="small" /></Box>
          <Typography variant="subtitle2" sx={{ flex: 1 }}>{passed === 1 ? t('1 check passes') : `${passed} ${t('checks pass')}`}</Typography>
          <Button size="small" color="inherit" aria-expanded={open} onClick={() => setOpen((v) => !v)}>{open ? t('Hide checks') : t('Show checks')}</Button>
        </Stack>
      )}
      {flagged.length === 0 && open && <Checklist checks={checks} />}
    </Box>
  );
}

export function Fact({ label, children }) {
  const t = useT();
  return (
    <Box sx={{ minWidth: 0 }}>
      <Typography variant="caption" color="text.secondary" component="div">{t(label)}</Typography>
      <Box sx={{ typography: 'body2', fontWeight: 600 }}>{children ?? '–'}</Box>
    </Box>
  );
}

// Up to `cols` facts per row, fewer when the card is narrow, so identifiers (never wrapped) always fit.
export function Facts({ children, cols = 3 }) {
  const gap = 16;
  const track = `max(150px, calc((100% - ${(cols - 1) * gap}px) / ${cols}))`;
  return <Box sx={{ display: 'grid', gap: `${gap}px`, gridTemplateColumns: `repeat(auto-fill, minmax(${track}, 1fr))` }}>{children}</Box>;
}

export function SectionTitle({ children, action }) {
  const t = useT();
  return (
    <Stack direction="row" alignItems="center" justifyContent="space-between" sx={{ mb: 1.5, mt: 3, '&:first-of-type': { mt: 0 } }}>
      <Typography variant="subtitle1">{typeof children === 'string' ? t(children) : children}</Typography>
      {action}
    </Stack>
  );
}

// A hold always names its body, person, time and reference (Annex 24.5).
export function HoldRow({ hold, onLift, liftLabel = 'Lift hold' }) {
  return (
    <Alert severity="error" variant="outlined" sx={{ alignItems: 'flex-start' }} action={onLift && <Button color="error" variant="outlined" size="small" onClick={onLift}>{liftLabel}</Button>}>
      <Typography variant="subtitle2">{hold.body === 'BGB' ? 'BGB stop' : `${hold.body} hold`} on {hold.target.label ?? hold.target.id}</Typography>
      <Typography variant="body2">{hold.reason}</Typography>
      <Typography variant="caption" color="text.secondary">{hold.person} · {formatDateTime(hold.at)}{hold.ref ? ` · ${hold.ref}` : ''}{hold.source === 'BNSW' ? ' · Received through BNSW' : ''}</Typography>
    </Alert>
  );
}

// A row that opens something is a keyboard stop too: Tab reaches it, Enter or Space opens it, and a chevron
// shows it leads somewhere (audit M1).
function openable(onOpen, row) {
  if (!onOpen) return {};
  return {
    tabIndex: 0,
    role: 'link',
    onClick: () => onOpen(row),
    onKeyDown: (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        onOpen(row);
      }
    },
  };
}

// Read by screen readers, not shown.
const visuallyHidden = { position: 'absolute', width: '1px', height: '1px', margin: '-1px', overflow: 'hidden', clip: 'rect(0 0 0 0)', whiteSpace: 'nowrap' };

const focusRing = (t) => ({ outline: `2px solid ${t.palette.primary.main}`, outlineOffset: -2 });

// On a phone every table becomes a stack of cards: each column is a label-value line, and columns with no
// label (row actions) sit at the bottom right. Shared by ResponsiveTable and the admin DataTable.
export function RowCards({ columns, rows, rowKey, onRowClick, canOpen = () => true }) {
  const t = useT();
  const fields = columns.filter((c) => c.priority !== 'low' && c.label);
  const actions = columns.filter((c) => !c.label);
  return (
    <Stack spacing={1} component="ul" sx={{ m: 0, p: 0, listStyle: 'none' }}>
      {rows.map((r, i) => (
        <Card
          component="li"
          key={rowKey(r, i)}
          variant="outlined"
          {...openable(canOpen(r) && onRowClick, r)}
          sx={{ p: 1.5, boxShadow: 'none', cursor: onRowClick && canOpen(r) ? 'pointer' : 'default', '&:focus-visible': focusRing }}
        >
          <Stack direction="row" spacing={1} alignItems="center">
            <Stack spacing={0.75} sx={{ flex: 1, minWidth: 0 }}>
              {fields.map((c) => (
                <Stack key={c.label} direction="row" justifyContent="space-between" spacing={2}>
                  <Typography variant="caption" color="text.secondary" sx={{ flexShrink: 0 }}>{t(c.label)}</Typography>
                  <Box sx={{ typography: 'body2', textAlign: 'right', minWidth: 0, overflowWrap: 'anywhere', '& .ibms-label': { whiteSpace: 'normal', height: 'auto', minHeight: 24, py: 0.25, lineHeight: 1.4 } }}>{c.render(r)}</Box>
                </Stack>
              ))}
              {actions.length > 0 && (
                <Stack direction="row" spacing={1} justifyContent="flex-end" flexWrap="wrap" useFlexGap sx={{ pt: 0.5 }}>
                  {actions.map((c, j) => <Box key={j}>{c.render(r)}</Box>)}
                </Stack>
              )}
            </Stack>
            {onRowClick && canOpen(r) && <ChevronRightRoundedIcon fontSize="small" sx={{ color: 'text.secondary' }} aria-hidden />}
          </Stack>
        </Card>
      ))}
    </Stack>
  );
}

// Tables never scroll sideways: low-priority columns drop when narrow; on a phone each row becomes a card.
// Laid out like the administration tables: edge to edge in a card padded 24px, with roomy rows. The negative
// margins assume that padding; when the table is the card's last child it also runs to the card's bottom edge.
// Figures never wrap: right-aligned columns, and any column marked `nowrap`, stay on one line, so the
// description columns take the extra lines instead.
const noWrap = (column) => column.nowrap ?? column.align === 'right';

// `scroll`: keep every column and let the table scroll sideways; each column's `minWidth` keeps its text to about two
// lines, and headers stay on one line (product owner, 2026-12-01).
// Columns render JSX; the sort reads the cell's text (see tableSort).
const renderCell = (column, row) => column.render(row);

// `canOpen(row)`: false for a row that has nothing to open, so it shows no chevron and is not a link.
export function ResponsiveTable({ columns, rows, rowKey, onRowClick, canOpen = () => true, empty = 'Nothing here yet.', scroll = false }) {
  const theme = useTheme();
  const phone = useMediaQuery(theme.breakpoints.down('sm'));
  const narrow = useMediaQuery(theme.breakpoints.down('lg'));
  const t = useT();
  const visible = scroll ? columns : columns.filter((c) => !(narrow && c.priority === 'low'));
  const sorting = useTableSort(rows, columns, renderCell);
  if (!rows.length) return <Typography variant="body2" color="text.secondary" sx={{ py: 3, textAlign: 'center' }}>{empty}</Typography>;
  if (phone && !scroll) return <RowCards columns={columns} rows={rows} rowKey={rowKey} onRowClick={onRowClick} canOpen={canOpen} />;
  return (
    <Box sx={{ mx: -3, '&:last-child': { mb: -3 }, ...(scroll && { overflowX: 'auto' }) }}>
    <Table size="small" sx={{ tableLayout: 'auto', ...(scroll && { minWidth: 'max-content', '& th': { whiteSpace: 'nowrap' } }), '& .MuiTableCell-root': { py: 2 }, '& .MuiTableCell-root:first-of-type': { pl: 3 }, '& .MuiTableCell-root:last-of-type': { pr: 3 } }}>
      <TableHead>
        <TableRow>
          {visible.map((c) => <SortHeadCell key={c.label} sort={sorting.headProps(c)} align={c.align} sx={c.minWidth ? { minWidth: c.minWidth } : undefined}>{t(c.label)}</SortHeadCell>)}
          {onRowClick && <TableCell sx={{ width: 40 }}><Box component="span" sx={visuallyHidden}>Open</Box></TableCell>}
        </TableRow>
      </TableHead>
      <TableBody>
        {sorting.rows.map((r, i) => (
          <TableRow key={rowKey(r, i)} hover={Boolean(onRowClick && canOpen(r))} {...openable(canOpen(r) && onRowClick, r)} sx={{ cursor: onRowClick && canOpen(r) ? 'pointer' : 'default', '&:focus-visible': focusRing }}>
            {visible.map((c) => <TableCell key={c.label} align={c.align} sx={{ ...(noWrap(c) && { whiteSpace: 'nowrap' }), ...(c.minWidth && { minWidth: c.minWidth }) }}>{c.render(r)}</TableCell>)}
            {onRowClick && <TableCell align="right">{canOpen(r) && <ChevronRightRoundedIcon fontSize="small" sx={{ color: 'text.secondary', verticalAlign: 'middle' }} aria-hidden />}</TableCell>}
          </TableRow>
        ))}
      </TableBody>
    </Table>
    </Box>
  );
}

// A reason is mandatory wherever the report asks for one; the box is never pre-filled.
export function ReasonField({ value, onChange, label = 'Reason', helper }) {
  const [touched, setTouched] = useState(false);
  const t = useT();
  const err = touched && !value.trim();
  return (
    <TextField
      label={t(label)}
      required
      value={value}
      onChange={(e) => onChange(e.target.value)}
      onBlur={() => setTouched(true)}
      error={err}
      helperText={err ? t('Give a reason so the record shows why.') : helper}
      multiline
      minRows={2}
      fullWidth
    />
  );
}

// "Locked" with a link to request a correction in place (Annex 24.9).
export function LockedValue({ children, onRequestCorrection }) {
  const t = useT();
  return (
    <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap">
      <Box>{children}</Box>
      <StatusPill word="Locked" />
      {onRequestCorrection && <Button size="small" variant="outlined" color="inherit" onClick={onRequestCorrection}>{t('Request a correction')}</Button>}
    </Stack>
  );
}

// A refusal sits beside the action and lists each blocker (Annex 24.4).
export function Refusal({ title, items }) {
  if (!items?.length) return null;
  return (
    <Alert severity="error" variant="outlined">
      <Typography variant="subtitle2">{title}</Typography>
      <Box component="ul" sx={{ m: 0, pl: 2.5 }}>
        {items.map((i) => <li key={i}><Typography variant="body2">{i}</Typography></li>)}
      </Box>
    </Alert>
  );
}

// Confirms only, in the action's own words, then clears itself (Annex 24.4).
export function Confirmation({ text, onClose, severity = 'success' }) {
  useEffect(() => {
    if (!text) return undefined;
    const timer = setTimeout(onClose, 4000);
    return () => clearTimeout(timer);
  }, [text, onClose]);
  if (!text) return null;
  // The close button stays on the message's row: the theme's wrap rule is for alerts with real buttons, not a toast's ×.
  return (
    <Alert severity={severity} onClose={onClose} role="status" sx={{ position: 'fixed', bottom: 24, left: '50%', transform: 'translateX(-50%)', zIndex: 1400, boxShadow: 6, minWidth: 280, maxWidth: 'calc(100% - 32px)', flexWrap: 'nowrap', alignItems: 'center', '& .MuiAlert-message': { flex: '1 1 auto' }, '& .MuiAlert-action': { alignItems: 'center', pt: 0, ml: 2 } }}>
      {text}
    </Alert>
  );
}

// Signed approval record: name, role, time and device (Annex 24.9).
export function ApprovalRow({ title, approval, action }) {
  const t = useT();
  return (
    <Stack direction="row" spacing={1.5} alignItems="center" justifyContent="space-between" sx={{ py: 1.25, borderBottom: 1, borderColor: 'divider', '&:last-of-type': { borderBottom: 0 } }}>
      <Box sx={{ minWidth: 0 }}>
        <Typography variant="subtitle2">{t(title)}</Typography>
        <Typography variant="body2" color="text.secondary">
          {approval ? `${approval.name} · ${formatDateTime(approval.at)}${approval.device ? ` · ${approval.device}` : ''}` : t('Not signed yet')}
        </Typography>
      </Box>
      {approval ? <StatusPill word="Approved" /> : action ?? <StatusPill word="Waiting approval" />}
    </Stack>
  );
}

// Camera still and plate read for a bench's right column. Grey surface: colour is kept for state.
// Every camera box shows the demo camera feed (16:9, the column's width); `media` can replace it.
export function CameraStill({ lane, read, expected, label = 'Plate read', media }) {
  const match = read && expected ? read === expected : null;
  return (
    // On a phone the camera view drops below the checks and the action, so the action stays near the record.
    <Box sx={{ mb: 2, [BENCH_PHONE]: { order: 1, mb: 0, mt: 2 } }}>
      {media ?? <DeckCamera lane={lane} />}
      <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mt: 1 }}>
        <Typography variant="caption" color="text.secondary">{label}</Typography>
        {read ? <Plate>{read}</Plate> : <Typography variant="body2" color="text.secondary">No read</Typography>}
      </Stack>
      {match === false && <Typography variant="body2" color="error.text">The read does not match the selected truck.</Typography>}
    </Box>
  );
}

// The bench's main action can be pressed with its printed key letter when no field has focus.
export function useKeyAction(letter, run, enabled) {
  useEffect(() => {
    if (!enabled) return undefined;
    const onKey = (e) => {
      const tag = document.activeElement?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key.toLowerCase() === letter.toLowerCase()) { e.preventDefault(); run(); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [letter, run, enabled]);
}
