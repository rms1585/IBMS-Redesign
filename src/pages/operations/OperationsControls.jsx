import { ToggleButton, ToggleButtonGroup } from '@mui/material';
import { PILOT_PORTS } from '../../data/portOperations';
import { useT } from '../../i18n/LanguageContext';
import { JOURNEYS, PERIODS } from './journeys';

// Large buttons rather than a dropdown or tabs: TV browsers draw native dropdowns badly, and the remote's
// arrow keys reach every button (audit I1). The chosen one is filled in the brand green.
function Picker({ label, value, options, onChange }) {
  const t = useT();
  return (
    <ToggleButtonGroup
      exclusive
      value={value}
      onChange={(_, v) => v && onChange(v)}
      aria-label={t(label)}
      data-picker={label}
      sx={{ gap: 2, '& .MuiToggleButtonGroup-grouped': { m: 0, border: (th) => `1px solid ${th.palette.divider}`, borderRadius: '12px !important' } }}
    >
      {options.map(([key, text, Icon]) => (
        <ToggleButton
          key={key}
          value={key}
          sx={{
            typography: 'wallLabel', whiteSpace: 'nowrap', gap: 1, height: 56, px: 2.5, color: 'text.secondary', bgcolor: 'background.paper',
            '&:hover': { bgcolor: 'action.hover' },
            '&.Mui-selected, &.Mui-selected:hover': { bgcolor: 'primary.main', color: 'primary.contrastText', borderColor: 'primary.main' },
          }}
        >
          {Icon && <Icon sx={{ fontSize: 32 }} />}
          {t(text)}
        </ToggleButton>
      ))}
    </ToggleButtonGroup>
  );
}

export function JourneyPicker({ value, journeys, onChange }) {
  return <Picker label="Journey" value={value} onChange={onChange} options={journeys.map((j) => [j, JOURNEYS[j].short ?? JOURNEYS[j].label, JOURNEYS[j].Icon])} />;
}

export function PeriodPicker({ value, onChange }) {
  return <Picker label="Period" value={value} onChange={onChange} options={Object.entries(PERIODS).map(([k, p]) => [k, p.label])} />;
}

export function PortPicker({ value, onChange }) {
  return <Picker label="Port" value={value} onChange={onChange} options={PILOT_PORTS.map((p) => [p.code, p.name])} />;
}
