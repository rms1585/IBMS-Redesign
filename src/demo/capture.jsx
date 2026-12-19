import { Box, Button, FormControlLabel, Radio, RadioGroup, Stack, TextField, Typography } from '@mui/material';
import { alpha, useTheme } from '@mui/material/styles';
import { VideocamOutlinedIcon } from '../components/icons';
import DeckCamera from './DeckCamera';
import { BENCH_PHONE } from './ui';
import { tr } from '../i18n/LanguageContext';

// The camera-first pattern shared by the Border gate, the Weighbridge (product owner, 2026-11-30) and the
// Inland gate (2026-12-19): no queue and no
// checks list. The record starts empty; "Capture vehicle plate" reads the truck at the camera and fills it; "Add
// manually" is for an outage, a truck not in the system or a plate that cannot be read, and leaves the record empty.

export const samePlate = (a, b) => a.replace(/\s/g, '').toUpperCase() === b.replace(/\s/g, '').toUpperCase();

// A CCTV camera watching an empty lane (option B). A fixed aspect ratio keeps it from looking squashed on wide
// screens; it scales with the card up to 200px.
function WaitingIllustration() {
  const theme = useTheme();
  const line = theme.palette.text.disabled;
  const accent = theme.palette.primary.main;
  const stroke = { fill: 'none', stroke: line, strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round' };
  return (
    <Box component="svg" viewBox="0 0 180 130" aria-hidden="true" sx={{ width: 'clamp(150px, 30cqi, 200px)', aspectRatio: '180 / 130', height: 'auto', display: 'block' }}>
      <path d="M30 22v24" {...stroke} />
      <rect x="22" y="14" width="40" height="18" rx="4" transform="rotate(14 42 23)" {...stroke} />
      <circle cx="58" cy="30" r="3" fill={accent} />
      <path d="M60 32L150 100H90Z" fill={accent} opacity="0.12" />
      <path d="M60 32L150 100M60 32L90 100" {...stroke} stroke={accent} strokeWidth="1.5" strokeDasharray="4 5" />
      <rect x="20" y="100" width="150" height="16" rx="4" fill={alpha(theme.palette.grey[500], 0.12)} />
    </Box>
  );
}

// The record before anything is captured.
export function BlankCapture({ title, text }) {
  return (
    <Stack spacing={1.5} alignItems="center" justifyContent="center" textAlign="center" sx={{ height: '100%', minHeight: 320, px: 2 }}>
      <WaitingIllustration />
      <Typography variant="h6" component="h2">{tr(title)}</Typography>
      <Typography variant="body2" color="text.secondary" sx={{ maxWidth: 360 }}>{tr(text)}</Typography>
    </Stack>
  );
}

// The camera still alone (no credit line, no play button), with what goes under it.
export function CaptureCamera({ lane, title = 'Lane camera', children }) {
  return (
    // On a phone the camera drops below the action, so the action stays near the record.
    <Box sx={{ mb: 2, [BENCH_PHONE]: { order: 1, mb: 0, mt: 2 } }}>
      <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 1 }}>
        <VideocamOutlinedIcon fontSize="small" />
        <Typography variant="subtitle2" sx={{ flex: 1 }}>{tr(title)}</Typography>
        <Typography variant="caption" color="text.secondary">{lane}</Typography>
      </Stack>
      <DeckCamera lane={lane} bare />
      {children}
    </Box>
  );
}

// The two ways in: read the plate, or type it.
export function CaptureButtons({ onCapture, onManual }) {
  return (
    <Stack spacing={1} sx={{ mt: 2 }}>
      <Button variant="outlined" onClick={onCapture}>{tr('Capture vehicle plate')}</Button>
      <Button color="inherit" variant="outlined" sx={{ borderStyle: 'dashed' }} onClick={onManual}>{tr('Add manually')}</Button>
    </Stack>
  );
}

export const plateValid = (plate) => plate.replace(/\s/g, '').length >= 4;

// Manual entry: the plate, optionally a typed weight, and why it was typed. The main action below submits it.
export function ManualEntry({ form, onChange, tried, reasons, weight = false }) {
  const plateErr = tried && !plateValid(form.plate);
  const kgErr = weight && tried && !(Number(form.kg) > 0);
  return (
    <Stack spacing={1.5} sx={{ mt: 2 }}>
      <Typography variant="subtitle2">{tr('Add manually')}</Typography>
      <TextField
        size="small"
        label={tr('Number plate')}
        required
        value={form.plate}
        onChange={(e) => onChange({ ...form, plate: e.target.value })}
        error={plateErr}
        helperText={plateErr ? tr('Enter the number plate.') : undefined}
      />
      {weight && (
        <TextField
          size="small"
          label={tr('Weight (kg)')}
          required
          inputMode="numeric"
          value={form.kg}
          onChange={(e) => onChange({ ...form, kg: e.target.value.replace(/\D/g, '') })}
          error={kgErr}
          helperText={kgErr ? tr('Enter the weight from the scale display.') : undefined}
        />
      )}
      <Box>
        <Typography variant="caption" color={tried && !form.reason ? 'error.text' : 'text.secondary'}>{tr('Reason')} *</Typography>
        <RadioGroup value={form.reason} onChange={(e) => onChange({ ...form, reason: e.target.value })}>
          {reasons.map((r) => <FormControlLabel key={r} value={r} control={<Radio size="small" sx={{ p: '5px' }} />} label={<Typography variant="body2">{tr(r)}</Typography>} />)}
        </RadioGroup>
        {tried && !form.reason && <Typography variant="caption" color="error.text">{tr('Pick a reason.')}</Typography>}
      </Box>
      {/* A filled field, not outlined, so it does not read as a third button next to the two actions (2026-11-30). */}
      <TextField
        size="small"
        placeholder={tr('Note (optional)')}
        inputProps={{ 'aria-label': tr('Note (optional)') }}
        value={form.note}
        onChange={(e) => onChange({ ...form, note: e.target.value })}
        multiline
        minRows={2}
        sx={{
          '& .MuiOutlinedInput-root': {
            bgcolor: (th) => alpha(th.palette.grey[500], 0.08),
            transition: 'background-color 150ms',
            '& fieldset': { borderColor: 'transparent' },
            '&:hover': { bgcolor: (th) => alpha(th.palette.grey[500], 0.16) },
            '&:hover fieldset': { borderColor: 'transparent' },
            '&.Mui-focused': { bgcolor: 'background.paper' },
            '&.Mui-focused fieldset': { borderColor: 'primary.main', borderWidth: 2 },
          },
        }}
      />
    </Stack>
  );
}
