import { useCallback, useEffect, useMemo, useRef } from 'react';
import { Link as RouterLink } from 'react-router-dom';
import { Box, Button } from '@mui/material';
import { PageHeader } from '../components/common';
import { TvRoundedIcon } from '../components/icons';
import { clockLabel, portOperations } from '../data/portOperations';
import { useT } from '../i18n/LanguageContext';
import FreshnessStrip from './operations/FreshnessStrip';
import OperationsBands from './operations/OperationsBands';
import OperationsHeader from './operations/OperationsHeader';
import useFreshness from './operations/useFreshness';
import useOperationsState from './operations/useOperationsState';

// Port operations (M-11, 2026-12-10): what needs attention, what is in the port now, each journey against
// usual, and the trend. The same page opens full screen on a wall display (PortOperationsWall). Demo figures.
export default function PortOperations() {
  const t = useT();
  const state = useOperationsState();
  const { updatedAt, now, state: freshness } = useFreshness();
  const minute = clockLabel(now);
  // The figures follow the time of day, so they are worked out again each minute.
  const port = useMemo(() => portOperations(state.port, now), [state.port, minute]);
  const returnTo = useReturnFocus(state.journey);
  const onOpen = useCallback((journey, from) => { returnTo.current = from; state.setJourney(journey); }, [state, returnTo]);

  return (
    <>
      <PageHeader
        title="Port operations"
        subtitle="What needs attention, what is in the port now, and each journey against usual. Demonstration figures."
        action={<Button variant="outlined" color="inherit" startIcon={<TvRoundedIcon />} component={RouterLink} to={`/operations/wall?${state.search}`}>{t('Wall display')}</Button>}
      />
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
        <FreshnessStrip state={freshness} updatedAt={updatedAt} />
        <OperationsHeader port={port} state={state} updatedAt={updatedAt} now={now} />
        <OperationsBands port={port} period={state.period} journey={state.journey} onOpen={onOpen} />
      </Box>
    </>
  );
}

// After going back to the overview, focus returns to the row or card that was opened (audit I1).
export function useReturnFocus(journey) {
  const returnTo = useRef(null);
  useEffect(() => {
    if (journey !== 'all' || !returnTo.current) return;
    const el = document.querySelector(`[data-return-id="${returnTo.current}"]`);
    const target = el?.matches('button') ? el : el?.querySelector('button');
    target?.focus();
    returnTo.current = null;
  }, [journey]);
  return returnTo;
}
