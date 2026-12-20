import { useEffect, useState } from 'react';
import { Box, ButtonBase, Link, Stack, Typography } from '@mui/material';
import Label from '../../../components/Label';
import { ChevronRightRoundedIcon, PhoneRoundedIcon } from '../../../components/icons';
import { Plate } from '../../../demo/ui';
import { useT } from '../../../i18n/LanguageContext';
import { now } from '../../../live/clock';
import { onDuty } from '../../../live/samples';
import { needsAttention, statusOf } from '../../../live/trucks';
import { duration, explain, say, STATUS } from '../../../live/wording';

// Draws the component again every second: the trucks move whether or not anything was clicked.
export function useEverySecond() {
  const [, redraw] = useState(0);
  useEffect(() => {
    const timer = setInterval(() => redraw((n) => n + 1), 1000);
    return () => clearInterval(timer);
  }, []);
}

export const placeName = (port, place) => port.site.clusters[place]?.name ?? ['On the road'];
export const toneOf = (status) => ({ over: 'warning', blocked: 'error' }[status] ?? 'default');

export function StatusLabel({ status, word }) {
  const t = useT();
  return <Label color={toneOf(status)}>{t(word ?? STATUS[status])}</Label>;
}

export function Section({ title, note, children }) {
  const t = useT();
  return (
    <Box component="section" sx={{ py: 2, '& + &': { borderTop: 1, borderColor: 'divider' } }}>
      <Stack direction="row" justifyContent="space-between" alignItems="baseline" gap={1} sx={{ mb: 1 }}>
        <Typography variant="subtitle1" component="h3">{t(title)}</Typography>
        {note && <Typography variant="caption" color="text.secondary" textAlign="right">{note}</Typography>}
      </Stack>
      {children}
    </Box>
  );
}

// A row that opens something, edge to edge in the panel.
export function RowButton({ onClick, children, sx }) {
  return (
    <ButtonBase
      onClick={onClick}
      sx={{
        display: 'flex', gap: 1.5, width: 'calc(100% + 16px)', mx: -1, px: 1, py: 1, borderRadius: 1, textAlign: 'left', justifyContent: 'flex-start',
        '&:hover': { bgcolor: 'action.hover' }, '&.Mui-focusVisible': { outline: 2, outlineColor: 'primary.main', outlineOffset: -2 }, ...sx,
      }}
    >
      {children}
    </ButtonBase>
  );
}
export const RowArrow = () => <ChevronRightRoundedIcon fontSize="small" sx={{ color: 'text.secondary', flexShrink: 0 }} />;

export function Figures({ items }) {
  const t = useT();
  return (
    <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 1.5 }}>
      {items.map(({ label, value, late }) => (
        <Box key={label}>
          <Typography variant="h6" component="p" sx={{ fontVariantNumeric: 'tabular-nums', color: late ? 'warning.text' : 'text.primary' }}>{value}</Typography>
          <Typography variant="caption" color="text.secondary" component="p">{t(label)}</Typography>
        </Box>
      ))}
    </Box>
  );
}

export function OnDuty({ port, place, shed }) {
  const t = useT();
  const officer = onDuty(port.code, place, shed);
  if (!officer) return null;
  return (
    <Section title="On duty now" note={say(t, ['Shift {hours}', { hours: officer.shift }])}>
      <Stack direction="row" justifyContent="space-between" alignItems="center" gap={1}>
        <Box sx={{ minWidth: 0 }}>
          <Typography variant="subtitle2">{officer.name}</Typography>
          <Typography variant="body2" color="text.secondary">{t(officer.role)}</Typography>
        </Box>
        <Link href={`tel:${officer.phone.replace(/\D/g, '')}`} variant="body2" sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.5, whiteSpace: 'nowrap', py: 1 }} aria-label={say(t, ['Call {name}', { name: officer.name }])}>
          <PhoneRoundedIcon fontSize="small" />
          {officer.phone}
        </Link>
      </Stack>
    </Section>
  );
}

const RANK = { blocked: 0, over: 1, waiting: 2, handling: 3, moving: 4 };

// The trucks at a place, the ones that need attention first.
export function TruckRows({ trucks, onOpen }) {
  const t = useT();
  const at = now();
  const rows = trucks.map((truck) => ({ truck, status: statusOf(truck, at) })).sort((a, b) => RANK[a.status] - RANK[b.status] || a.truck.since - b.truck.since);
  if (!rows.length) return <Typography variant="body2" color="text.secondary">{t('No trucks here now.')}</Typography>;
  return rows.map(({ truck, status }) => (
    <RowButton key={truck.id} onClick={() => onOpen(truck)}>
      <Box sx={{ flex: 1, minWidth: 0 }}>
        <Plate>{truck.plate}</Plate>
        <Typography variant="body2" color="text.secondary">{explain(truck, t).title}</Typography>
        {needsAttention(status) && <Box sx={{ mt: 0.5 }}><StatusLabel status={status} /></Box>}
      </Box>
      {!truck.moving && <Typography variant="body2" sx={{ whiteSpace: 'nowrap' }}>{duration(at - truck.since)}</Typography>}
      <RowArrow />
    </RowButton>
  ));
}
