import { Avatar, Box, Card, Stack, Typography } from '@mui/material';
import { formatDateTime } from '../../demo/format';
import { tr } from '../../i18n/LanguageContext';

// Parties and changes: who the goods belong to, who clears them now, and every change in order.

const initials = (name) => name.split(/\s+/).slice(0, 2).map((w) => w[0]).join('').toUpperCase();

export default function PartiesTab({ view }) {
  return (
    <Card sx={{ p: { xs: 2, sm: 3 } }}>
      <Typography variant="h6" sx={{ mb: 2 }}>{tr('Parties and changes')}</Typography>
      <Stack spacing={1.5} sx={{ mb: 3 }}>
        {view.importers.map((i) => (
          <Card key={i.bin} variant="outlined" sx={{ p: 2 }}>
            <Stack direction="row" spacing={1.5} alignItems="center">
              <Avatar sx={{ bgcolor: 'background.neutral', color: 'text.primary', typography: 'subtitle2' }}>{initials(i.name)}</Avatar>
              <Box sx={{ minWidth: 0 }}>
                <Typography variant="subtitle2">{i.name}</Typography>
                <Typography variant="body2" color="text.secondary">{tr('Importer')} · BIN {i.bin} · {tr(i.lines.length === 1 ? 'line' : 'lines')} {i.lines.join(', ')}</Typography>
                <Typography variant="body2">{i.agency ? `${tr('Clears through')} ${i.agency}` : tr('Has not appointed a C&F agency yet')}</Typography>
              </Box>
            </Stack>
          </Card>
        ))}
      </Stack>
      <Typography variant="subtitle1">{tr('Every change, in order')}</Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5 }}>{tr('The importer is matched by BIN; the only link made by hand is the importer naming its agency.')}</Typography>
      <Stack component="ol" spacing={1.5} sx={{ listStyle: 'none', m: 0, p: 0 }}>
        {view.changes.map((c) => (
          <Stack component="li" key={`${c.at}-${c.text}`} direction={{ xs: 'column', sm: 'row' }} spacing={{ xs: 0.25, sm: 2 }}>
            <Typography variant="body2" color="text.secondary" sx={{ minWidth: 140, whiteSpace: 'nowrap' }}>{formatDateTime(c.at)}</Typography>
            <Box>
              <Typography variant="body2">{c.text}</Typography>
              {c.detail && <Typography variant="caption" color="text.secondary">{c.detail}</Typography>}
            </Box>
          </Stack>
        ))}
      </Stack>
    </Card>
  );
}
