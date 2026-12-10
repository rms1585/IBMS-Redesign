import { Box } from '@mui/material';
import { KpiCard } from '../../components/common';
import { useWall } from '../../components/WallDensity';
import { formatCount } from '../../demo/format';
import { useT } from '../../i18n/LanguageContext';
import BandTitle, { BandLayout } from './BandTitle';
import { fill, JOURNEYS } from './journeys';

// Band 1, "Now": what is in the port at this moment. It doesn't follow the period picker (audit H2, T3).
export default function NowBand({ live, onOpen }) {
  const wall = useWall();
  const t = useT();
  const shedPct = Math.round((live.shedT / live.shedCap) * 100);
  const full = live.holding >= live.holdCap;
  const cards = [
    { id: 'in-port', title: 'Trucks in port', value: formatCount(live.inPort), caption: fill(t('{imp} import · {exp} export'), { imp: live.inPortImport, exp: live.inPortExport }), journey: 'imp' },
    { id: 'border-gate', title: 'At the border gate', value: formatCount(live.atBorderGate), caption: t('foreign trucks waiting'), journey: 'imp' },
    { id: 'holding', title: 'Import holding area', value: `${live.holding} / ${live.holdCap}`, caption: t('spaces in use'), status: full ? 'Full' : null, journey: 'imp' },
    { id: 'release', title: 'Export for release', value: formatCount(live.exportForRelease), caption: t('release and payment'), journey: 'exp' },
    { id: 'sheds', title: 'Shed space used', value: `${shedPct}%`, caption: fill(t('{used} of {cap} tons'), { used: formatCount(live.shedT), cap: formatCount(live.shedCap) }), journey: 'imp' },
  ];
  return (
    <Box component="section" aria-labelledby="now-title">
      <BandLayout title={<BandTitle id="now-title" title="Now" live beside={wall} />}>
      <Box sx={{ display: 'grid', gap: wall ? 2 : 1.5, gridTemplateColumns: wall ? 'repeat(5, minmax(0, 1fr))' : 'repeat(auto-fit, minmax(200px, 1fr))' }}>
        {cards.map((c) => (
          <Box key={c.id} data-return-id={`now-${c.id}`}>
          <KpiCard
            title={c.title}
            value={c.value}
            caption={c.caption}
            status={c.status}
            onClick={() => onOpen(c.journey, `now-${c.id}`)}
            ariaLabel={`${t(c.title)}: ${c.value}, ${c.caption}${c.status ? `, ${t(c.status)}` : ''}. ${fill(t('Open {journey}'), { journey: t(JOURNEYS[c.journey].label) })}.`}
          />
          </Box>
        ))}
      </Box>
      </BandLayout>
    </Box>
  );
}
