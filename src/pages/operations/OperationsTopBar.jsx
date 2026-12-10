import { useNavigate } from 'react-router-dom';
import { Box, IconButton, Stack, Typography } from '@mui/material';
import blpaLogo from '../../assets/blpa-logo.png';
import { WALL_LABEL_SX } from '../../components/common';
import { FullscreenRoundedIcon, LogoutRoundedIcon } from '../../components/icons';
import { bangladeshClock, clockLabel, dayLabel } from '../../data/portOperations';
import { StatusPill } from '../../demo/ui';
import { useT } from '../../i18n/LanguageContext';
import { fill, JOURNEYS, PERIODS } from './journeys';
import { PortPicker } from './OperationsControls';

// The bar across the top: which port and view (with the port buttons), how fresh the figures are, and the time (audit I2, T5).
export default function OperationsTopBar({ port, state, updatedAt, now }) {
  const t = useT();
  const navigate = useNavigate();
  const view = `${t(JOURNEYS[state.journey]?.label ?? '')} · ${t(PERIODS[state.period].name)}`;
  const toggleFullScreen = () => (document.fullscreenElement ? document.exitFullscreen?.() : document.documentElement.requestFullscreen?.());
  return (
    <Stack
      component="header"
      direction="row"
      alignItems="center"
      gap={3}
      sx={{ height: 96, px: 3, flexShrink: 0, bgcolor: 'background.paper', borderBottom: (th) => `1px dashed ${th.palette.divider}` }}
    >
      {/* White disc keeps the logo's dark-green ring legible in dark mode. */}
      <Box component="img" src={blpaLogo} alt="Bangladesh Land Port Authority" sx={{ width: 64, height: 64, borderRadius: '50%', bgcolor: 'common.white', p: '3px', flexShrink: 0 }} />
      <Box sx={{ minWidth: 0, flex: 1 }}>
        <Typography variant="wallTitle" component="h1" noWrap>{fill(t('{port} port operations'), { port: port.name })}</Typography>
        <Typography variant="wallBody" color="text.secondary" noWrap>{view}</Typography>
      </Box>
      {state.canPickPort && <PortPicker value={state.port} onChange={state.setPort} />}
      <Stack alignItems="flex-end" sx={{ flexShrink: 0 }}>
        <Stack direction="row" alignItems="center" gap={1}>
          <StatusPill word="Live" sx={WALL_LABEL_SX} />
          <Typography variant="wallBody" color="text.secondary" noWrap>{fill(t('Updated {at}'), { at: clockLabel(updatedAt) })}</Typography>
        </Stack>
        <Typography variant="wallBody" color="text.secondary" noWrap>{dayLabel(bangladeshClock(now).date)}</Typography>
      </Stack>
      <Typography variant="wallHero" component="p" aria-label={fill(t('Time {at}'), { at: clockLabel(now) })} sx={{ fontVariantNumeric: 'tabular-nums', flexShrink: 0 }}>{clockLabel(now)}</Typography>
      <Stack direction="row" gap={1.5} sx={{ flexShrink: 0 }}>
        <TopBarButton label={t('Full screen')} onClick={toggleFullScreen}><FullscreenRoundedIcon /></TopBarButton>
        <TopBarButton label={t('Exit TV display')} onClick={() => navigate(`/operations?${state.search}`)}><LogoutRoundedIcon /></TopBarButton>
      </Stack>
    </Stack>
  );
}

function TopBarButton({ label, onClick, children }) {
  return (
    <IconButton
      aria-label={label}
      title={label}
      onClick={onClick}
      sx={(th) => ({ width: th.wall.target, height: th.wall.target, borderRadius: '12px', border: `1px solid ${th.palette.divider}`, '& > span': { fontSize: 32 } })}
    >
      {children}
    </IconButton>
  );
}
