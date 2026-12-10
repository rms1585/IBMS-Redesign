import { Divider, Stack, Typography } from '@mui/material';
import { SectionCard } from '../../components/common';
import { formatBDT } from '../../demo/format';
import { useT } from '../../i18n/LanguageContext';
import BarList from './BarList';
import { fill, PERIODS } from './journeys';

const VAT = 0.15;

// A journey's charges by head for the period, VAT for the government on top, and the total collected.
export default function ChargeHeads({ title, heads, values, period, color = 'primary.main' }) {
  const t = useT();
  const net = values.reduce((a, b) => a + b, 0);
  const vat = Math.round(net * VAT);
  const rows = [
    ...heads.map((h, i) => ({ label: h, value: values[i], display: formatBDT(values[i]), color })),
    { label: 'VAT 15% (govt)', value: vat, display: formatBDT(vat), color: 'grey.400' },
  ];
  return (
    <SectionCard title={title} subheader={fill(t('Excl. VAT, {period}'), { period: t(PERIODS[period].name) })} sx={{ height: '100%' }} contentSx={{ px: 3, pb: 3 }}>
      <BarList rows={rows} labelWidth={130} />
      <Divider sx={{ my: 1.5, borderStyle: 'dashed' }} />
      <Stack direction="row" justifyContent="space-between" alignItems="baseline">
        <Typography variant="body2" color="text.secondary">{t('Total collected, incl. VAT')}</Typography>
        <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>{formatBDT(net + vat)}</Typography>
      </Stack>
    </SectionCard>
  );
}
