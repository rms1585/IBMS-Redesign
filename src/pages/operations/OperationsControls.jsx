import { ToggleButton, ToggleButtonGroup } from '@mui/material';
import { useWall } from '../../components/WallDensity';
import { PILOT_PORTS } from '../../data/portOperations';
import { useT } from '../../i18n/LanguageContext';
import { JOURNEYS, PERIODS } from './journeys';

// Large buttons rather than a dropdown or tabs: TV browsers draw native dropdowns badly, and the remote's
// arrow keys reach every button (audit I1).
function Picker({ label, value, options, onChange }) {
  const wall = useWall();
  const t = useT();
  return (
    <ToggleButtonGroup
      exclusive
      value={value}
      onChange={(_, v) => v && onChange(v)}
      aria-label={t(label)}
      data-picker={label}
      sx={{
        flexWrap: 'wrap',
        gap: wall ? 2 : 0,
        ...(wall && {
          '& .MuiToggleButtonGroup-grouped': { border: 0, borderRadius: '12px !important', m: 0 },
        }),
      }}
    >
      {options.map(([key, text, Icon]) => (
        <ToggleButton
          key={key}
          value={key}
          sx={{
            gap: 1,
            ...(wall
              ? { typography: 'wallLabel', minHeight: (th) => th.wall.target, px: 3, bgcolor: 'background.paper', boxShadow: (th) => th.customShadows.card, '&.Mui-selected': { bgcolor: 'text.primary', color: 'background.paper', '&:hover': { bgcolor: 'text.primary' } } }
              : { typography: 'subtitle2', minHeight: 40, px: 2 }),
          }}
        >
          {Icon && <Icon sx={wall ? { fontSize: 32 } : undefined} />}
          {t(text)}
        </ToggleButton>
      ))}
    </ToggleButtonGroup>
  );
}

export function JourneyPicker({ value, journeys, onChange }) {
  return <Picker label="Journey" value={value} onChange={onChange} options={journeys.map((j) => [j, JOURNEYS[j].label, JOURNEYS[j].Icon])} />;
}

export function PeriodPicker({ value, onChange }) {
  return <Picker label="Period" value={value} onChange={onChange} options={Object.entries(PERIODS).map(([k, p]) => [k, p.label])} />;
}

export function PortPicker({ value, onChange }) {
  return <Picker label="Port" value={value} onChange={onChange} options={PILOT_PORTS.map((p) => [p.code, p.name])} />;
}
