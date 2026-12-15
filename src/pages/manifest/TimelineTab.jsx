import { useState } from 'react';
import { Box, Card, Stack, ToggleButton, ToggleButtonGroup, Typography } from '@mui/material';
import Label from '../../components/Label';
import { formatDate, formatDateTime } from '../../demo/format';
import { SourceMarker } from '../../demo/ui';
import { tr } from '../../i18n/LanguageContext';
import { TIMELINE_FILTERS } from './model';

// Timeline: every event on the manifest, its Delivery Requests and Exit Passes, by day, with filters.

const clock = (iso) => formatDateTime(iso).split(' ').pop();

export default function TimelineTab({ view }) {
  const [filter, setFilter] = useState('all');
  const shown = view.events.filter((e) => filter === 'all' || (filter === 'key' ? e.key : e.kind === filter));
  const days = [...new Set(shown.map((e) => formatDate(e.at)))];
  const startDay = view.firstEventAt ? new Date(formatDate(view.firstEventAt)) : null;
  const dayNo = (day) => (startDay ? Math.round((new Date(day) - startDay) / 86400000) + 1 : null);
  return (
    <Card sx={{ p: { xs: 2, sm: 3 } }}>
      <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 2 }}>
        <Typography variant="h6">{tr('Timeline')}</Typography>
        <Label>{view.events.length}</Label>
      </Stack>
      <ToggleButtonGroup exclusive size="small" value={filter} onChange={(_, v) => v && setFilter(v)} aria-label={tr('Show')} sx={{ mb: 3, flexWrap: 'wrap' }} className="no-print">
        {TIMELINE_FILTERS.map((f) => <ToggleButton key={f.id} value={f.id}>{tr(f.label)}</ToggleButton>)}
      </ToggleButtonGroup>
      {shown.length === 0 && <Typography variant="body2" color="text.secondary">{tr('Nothing recorded under this filter.')}</Typography>}
      <Stack spacing={3}>
        {days.map((day) => (
          <Box key={day}>
            <Typography variant="overline" color="text.secondary">{tr('Day')} {dayNo(day)} · {day}</Typography>
            <Stack component="ol" sx={{ listStyle: 'none', m: 0, p: 0, mt: 1, borderLeft: 2, borderColor: 'divider' }}>
              {shown.filter((e) => formatDate(e.at) === day).map((e) => (
                <Stack component="li" key={e.id} direction="row" spacing={2} sx={{ pl: 2, py: 1, position: 'relative' }}>
                  <Box sx={{ position: 'absolute', left: -6, top: 14, width: 10, height: 10, borderRadius: '50%', bgcolor: e.key ? 'primary.main' : 'background.paper', border: 2, borderColor: e.key ? 'primary.main' : 'text.disabled' }} />
                  <Typography variant="body2" color="text.secondary" sx={{ minWidth: 44, fontVariantNumeric: 'tabular-nums' }}>{clock(e.at)}</Typography>
                  <Box sx={{ minWidth: 0 }}>
                    <Typography variant="body2" sx={{ fontWeight: e.key ? 600 : 400 }}>{e.text}</Typography>
                    {e.detail && <Typography variant="body2" color="text.secondary">{e.detail}</Typography>}
                    <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" useFlexGap>
                      <Typography variant="caption" color="text.secondary">{e.by}{e.role ? ` · ${e.role}` : ''}</Typography>
                      <SourceMarker source={e.source} />
                    </Stack>
                  </Box>
                </Stack>
              ))}
            </Stack>
          </Box>
        ))}
      </Stack>
    </Card>
  );
}
