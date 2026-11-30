import { useState } from 'react';
import { Box, Button, Stack, Typography, Tooltip, useMediaQuery } from '@mui/material';
import { alpha, useTheme } from '@mui/material/styles';
import { bayState } from '../data/mock';
import { tr } from '../i18n/LanguageContext';

export const bayLegend = [
  ['empty', 'Empty'],
  ['occupied', 'Occupied'],
  ['same', 'Same manifest'],
  ['blocked', 'Blocked'],
  ['disallowed', 'Not allowed by rule'],
  ['selected', 'Selected'],
];

export function useBayColors() {
  const t = useTheme();
  return {
    empty: { bg: t.palette.background.paper, border: alpha(t.palette.grey[500], 0.32), color: t.palette.text.secondary },
    occupied: { bg: alpha(t.palette.grey[500], 0.24), border: 'transparent', color: t.palette.text.secondary },
    same: { bg: alpha(t.palette.info.main, 0.2), border: t.palette.info.main, color: t.palette.info.text },
    blocked: { bg: `repeating-linear-gradient(45deg, ${alpha(t.palette.error.main, 0.12)} 0 4px, transparent 4px 8px)`, border: alpha(t.palette.error.main, 0.4), color: t.palette.error.main },
    disallowed: { bg: alpha(t.palette.warning.main, 0.16), border: alpha(t.palette.warning.main, 0.5), color: t.palette.warning.text },
    selected: { bg: t.palette.primary.main, border: t.palette.primary.main, color: t.palette.primary.contrastText },
  };
}

export function BayLegend() {
  const c = useBayColors();
  return (
    <Stack direction="row" flexWrap="wrap" gap={2}>
      {bayLegend.map(([k, l]) => (
        <Stack key={k} direction="row" spacing={0.75} alignItems="center">
          <Box sx={{ width: 14, height: 14, borderRadius: '4px', background: c[k].bg, border: `1px solid ${c[k].border}` }} />
          <Typography variant="caption" color="text.secondary">{l}</Typography>
        </Stack>
      ))}
    </Stack>
  );
}

// `isDisallowed(code, state)` lets the caller apply storage-separation rules for the cargo being placed.
// Every bay can be clicked or reached by keyboard to show what it holds in the line under the grid, so nothing
// is told only in a tooltip (M2 Annex 24.8). Nothing scrolls sideways (Annex 24.8): on wider screens the bays share
// the card's width; on a phone the map shows one row at a time as wrapping 48px bays, picked with the row buttons.
export function BayGrid({ zone, selected, onSelect, isDisallowed, size = 44 }) {
  const theme = useTheme();
  const phone = useMediaQuery(theme.breakpoints.down('sm'));
  const c = useBayColors();
  const [inspected, setInspected] = useState(null);
  const [phoneRow, setPhoneRow] = useState(0);
  const rows = Array.from({ length: zone.rows }, (_, r) => r);
  const cols = Array.from({ length: zone.cols }, (_, i) => i);
  const row = Math.min(phoneRow, zone.rows - 1);

  const bay = (r, i, showCode) => {
    const code = `${zone.code}-R${r + 1}-C${String(i + 1).padStart(2, '0')}`;
    const s = bayState(zone.code, r, i);
    let state = s.state;
    if (state === 'empty' && isDisallowed?.(code, zone, r, i)) state = 'disallowed';
    if (code === selected) state = 'selected';
    const clickable = onSelect && (s.state === 'empty' || s.state === 'same') && state !== 'disallowed';
    const tip = s.state === 'blocked' ? `Blocked: ${s.reason}` : s.product ? `${s.product}${s.manifest ? ` · ${s.manifest}` : ''}` : state === 'disallowed' ? 'Not allowed: separation rule' : 'Empty';
    const pick = () => { setInspected(`${code} · ${tip}`); if (clickable) onSelect(code); };
    return (
      <Tooltip key={code} title={<><b>{code}</b><br />{tip}</>} arrow disableInteractive>
        <Box
          role="button"
          tabIndex={0}
          aria-label={`${code}: ${tip}`}
          aria-disabled={!clickable}
          onClick={pick}
          onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(); } }}
          sx={{
            '&:focus-visible': { outline: `2px solid ${c.selected.border}`, outlineOffset: 1 },
            height: showCode ? 48 : size * 0.72, minWidth: 0, borderRadius: '6px', background: c[state].bg, border: `1px solid ${c[state].border}`,
            display: 'grid', placeItems: 'center', ...theme.typography.caption, color: c[state].color,
            cursor: clickable ? 'pointer' : 'default',
            ...(clickable && { '&:hover': { borderColor: c.selected.border } }),
          }}
        >
          {showCode && `C${String(i + 1).padStart(2, '0')}`}
        </Box>
      </Tooltip>
    );
  };

  return (
    <Stack spacing={1.5} sx={{ minWidth: 0 }}>
      {phone ? (
        <>
          <Stack direction="row" flexWrap="wrap" useFlexGap gap={0.75} role="group" aria-label={tr('Row of bays')}>
            {rows.map((r) => (
              <Button key={r} size="small" variant={r === row ? 'contained' : 'outlined'} color={r === row ? 'primary' : 'inherit'} aria-pressed={r === row} onClick={() => setPhoneRow(r)} sx={{ minWidth: 48, minHeight: 48 }}>
                R{r + 1}
              </Button>
            ))}
          </Stack>
          <Typography variant="caption" color="text.secondary">{tr('Row')} R{row + 1} · {zone.cols} {tr('bays')}</Typography>
          <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(48px, 1fr))', gap: 0.75 }}>
            {cols.map((i) => bay(row, i, true))}
          </Box>
        </>
      ) : (
        <Box sx={{ display: 'grid', gridTemplateColumns: `24px repeat(${zone.cols}, minmax(0, ${size}px))`, gap: 0.75 }}>
          <Box />
          {cols.map((i) => (
            <Typography key={i} variant="caption" color="text.secondary" align="center" sx={{ minWidth: 0, overflow: 'hidden' }}>C{String(i + 1).padStart(2, '0')}</Typography>
          ))}
          {rows.map((r) => (
            <Box key={r} sx={{ display: 'contents' }}>
              <Typography variant="caption" color="text.secondary" sx={{ alignSelf: 'center' }}>R{r + 1}</Typography>
              {cols.map((i) => bay(r, i, false))}
            </Box>
          ))}
        </Box>
      )}
      <Typography variant="body2" color={inspected ? 'text.primary' : 'text.secondary'} role="status">{inspected ?? tr('Select a bay to see what it holds.')}</Typography>
    </Stack>
  );
}
