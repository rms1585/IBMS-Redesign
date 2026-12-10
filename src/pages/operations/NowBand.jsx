import { Box } from '@mui/material';
import { KpiCard } from '../../components/common';
import { LocalShippingRoundedIcon, PublicRoundedIcon, SignpostRoundedIcon, WarehouseRoundedIcon, GridViewRoundedIcon } from '../../components/icons';
import { formatCount } from '../../demo/format';
import { useT } from '../../i18n/LanguageContext';
import BandTitle, { BandLayout } from './BandTitle';
import { fill, JOURNEYS } from './journeys';

// Band 1, "Now": what is in the port at this moment. It doesn't follow the period buttons (audit H2, T3).
// Icon tiles take the journey's colour: green for import, blue for export; amber when the area is full.
export default function NowBand({ live, onOpen }) {
  const t = useT();
  const shedPct = Math.round((live.shedT / live.shedCap) * 100);
  const full = live.holding >= live.holdCap;
  const cards = [
    { id: 'in-port', title: 'Trucks in port', value: formatCount(live.inPort), caption: fill(t('{imp} import · {exp} export'), { imp: live.inPortImport, exp: live.inPortExport }), journey: 'imp', icon: <LocalShippingRoundedIcon />, color: 'primary' },
    { id: 'border-gate', title: 'At border gate', value: formatCount(live.atBorderGate), caption: t('foreign trucks waiting'), journey: 'imp', icon: <SignpostRoundedIcon />, color: 'primary' },
    { id: 'holding', title: 'Holding area', value: `${live.holding} / ${live.holdCap}`, caption: t('spaces in use'), status: full ? 'Full' : null, journey: 'imp', icon: <GridViewRoundedIcon />, color: full ? 'warning' : 'primary' },
    { id: 'release', title: 'Export release', value: formatCount(live.exportForRelease), caption: t('trucks at payment'), journey: 'exp', icon: <PublicRoundedIcon />, color: 'info' },
    { id: 'sheds', title: 'Shed space', value: `${shedPct}%`, caption: fill(t('used: {used} of {cap} tons'), { used: formatCount(live.shedT), cap: formatCount(live.shedCap) }), journey: 'imp', icon: <WarehouseRoundedIcon />, color: shedPct >= 80 ? 'warning' : 'primary' },
  ];
  return (
    <Box component="section" aria-labelledby="now-title">
      <BandLayout title={<BandTitle id="now-title" title="Now" live beside />}>
        <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: 'repeat(5, minmax(0, 1fr))' }}>
          {cards.map((c) => (
            <Box key={c.id} data-return-id={`now-${c.id}`}>
              <KpiCard
                title={c.title}
                value={c.value}
                caption={c.caption}
                status={c.status}
                icon={c.icon}
                color={c.color}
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
