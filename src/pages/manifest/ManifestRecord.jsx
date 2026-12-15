import { useMemo, useState } from 'react';
import { Link as RouterLink, useNavigate } from 'react-router-dom';
import { Alert, Card, GlobalStyles, Snackbar } from '@mui/material';
import { usePort } from '../../demo/PortStore';
import { day, dayTime, duration, money, plural, tonnes } from './journey';
import { journeyStyles } from './journeyStyles';
import { buildJourney, truckVisit } from './model';
import { downloadRecordCsv, openRecordPdf } from './downloads';
import { Icon } from './parts';
import CargoFlow from './CargoFlow';
import TrucksSection from './TrucksSection';
import BoesSection from './BoesSection';
import ChargesSection from './ChargesSection';
import PartiesSection from './PartiesSection';
import TimelineSection from './TimelineSection';
import TruckView from './TruckView';

// Manifest tracking, one manifest end to end, built to the 2026-12-08 reference (product owner, 2026-12-15:
// "replicate the page following exactly everything"): the title and its downloads, the facts card, what stops it
// closing, six figures, a switcher that jumps to each section, then every section on one page. The reference's
// "The journey" strip is left out (product owner). Read-only: it performs nothing (Annex 7.2).

function Head({ J, onPdf, onCsv }) {
  const kind = J.direction === 'export' ? 'Export declaration' : J.direction === 'reexport' ? 'Re-export declaration' : 'Import manifest';
  return (
    <div className="mv-head">
      <div>
        <h1 className="mv-title">{J.number}</h1>
        <div className="mv-crumb">
          <RouterLink to="/manifests">Manifest tracking</RouterLink><span>·</span>{kind}<span>·</span>{J.port}<span>·</span>{J.mode === 'rail' ? 'Rail' : 'Road'}
        </div>
        <div className="mv-tags">
          {J.status === 'closed'
            ? <span className="mv-tag ok"><Icon name="check" size={13} stroke={3} /> Closed {day(J.figures.closedAt)}</span>
            : J.holds.length
              ? <span className="mv-tag bad"><Icon name="alert" size={13} /> On hold</span>
              : <span className="mv-tag warn"><Icon name="clock" size={13} /> Open · in progress</span>}
          {J.version > 1 ? <span className="mv-tag info"><Icon name="edit" size={13} /> Version {J.version} · amended</span> : <span className="mv-tag">Version 1</span>}
        </div>
      </div>
      <div className="mv-actions">
        <button type="button" className="mv-btn primary" onClick={onPdf}><Icon name="download" /> Download PDF</button>
        <button type="button" className="mv-btn" onClick={onCsv}><Icon name="csv" /> CSV</button>
      </div>
    </div>
  );
}

function Facts({ J }) {
  const role = J.direction === 'import' ? 'Importer' : 'Exporter';
  const handed = J.changes.filter((c) => c.kind === 'amend' && c.changes?.[0]?.field === 'importer').pop();
  const first = J.importers[0];
  const importerSub = J.importers.length > 1
    ? `${J.importers.length} importers on one manifest`
    : `${first?.bin ? `BIN ${first.bin}` : ''}${handed ? ` · taken over from ${handed.changes[0].from} in IBMS` : ''}`;
  const ains = J.agencies.map((a) => J.agencyAins?.[a]).filter(Boolean);
  const agencySub = `${ains.length ? `AIN ${ains.join(', ')} · ` : ''}${J.changes.some((c) => c.kind === 'retag') ? 'changed during clearance' : `tagged by the ${role.toLowerCase()}`}`;
  const closed = J.status === 'closed';
  const facts = [
    [J.importers.length > 1 ? `${role}s` : role, J.importers.length ? J.importers.map((i) => i.name) : ['Not named'], importerSub],
    ['C&F agency', J.agencies.length ? J.agencies : ['Not appointed yet'], agencySub],
    ['Received', [dayTime(J.figures.receivedAt)], 'From the Single Window'],
    [closed ? 'Time in port' : 'In port for', [duration(J.figures.hours)], closed ? 'IGM to the last truck out' : `Last event ${dayTime(J.figures.lastEventAt)}`],
  ];
  return (
    <section className="mv-card mv-hero" aria-label="Manifest facts">
      <div className="mv-parties">
        {facts.map(([k, values, s]) => (
          <div key={k} className="mv-party">
            <div className="k">{k}</div>
            <div className="v">{values.map((v, i) => <div key={i}>{v}</div>)}</div>
            <div className="s">{s}</div>
          </div>
        ))}
      </div>
    </section>
  );
}

function Attention({ J }) {
  return (
    <>
      {J.holds.length > 0 && (
        <div className="mv-alert" role="alert">
          <Icon name="alert" size={20} />
          <div>
            <b>{plural(J.holds.length, 'active hold')}</b>
            <ul>{J.holds.map((h, i) => <li key={i}>{h.body} {h.ref}{h.plate ? ` on ${h.plate}` : ', whole manifest'}{h.reason ? `: ${h.reason}` : ''}</li>)}</ul>
          </div>
        </div>
      )}
      {J.status !== 'closed' && J.blockers.length > 0 && (
        <div className="mv-alert info">
          <Icon name="clock" size={20} />
          <div><b>Before it can close</b><ul>{J.blockers.map((b) => <li key={b}>{b}</li>)}</ul></div>
        </div>
      )}
    </>
  );
}

function Figures({ J }) {
  const f = J.figures;
  const whole = Math.max(1, f.declaredKg);
  const tiles = [
    ['Declared', tonnes(f.declaredKg), plural(J.lines.length, 'cargo line')],
    ['Gone out', tonnes(f.outKg), (
      <>
        {Math.round((100 * f.outKg) / whole)}% of the cargo
        <div className="mv-bar" aria-hidden="true">
          <i className="out" style={{ width: `${(100 * f.outKg) / whole}%` }} />
        </div>
      </>
    )],
    ['Still in port', tonnes(f.openKg), f.openKg > 0 ? 'Waiting to leave' : 'Nothing left'],
    ['Trucks', (
      <>
        <span className="pair"><span className="mv-figure-foreign">{f.foreign}</span><small>foreign</small></span>{' '}
        <span className="pair"><span className="mv-figure-local">{f.local}</span><small>Bangladeshi</small></span>
      </>
    ), f.trucksInPort ? `${f.trucksInPort} in the port now` : 'None in the port now'],
    ['Bills of Entry', String(J.boes.length), `${J.boes.filter((b) => b.release.state === 'released').length} released`],
    f.due > 0
      ? ['BLPA dues', money(f.due), `${money(f.paid)} paid of ${money(f.billed)}`, 'due']
      : ['BLPA bills', money(f.paid), J.charges?.bills.length ? 'All paid' : 'No bill yet'],
  ];
  return (
    <div className="mv-figs">
      {tiles.map(([k, v, s, cls]) => (
        <div key={k} className={`mv-figt${cls ? ` ${cls}` : ''}`}>
          <div className="k">{k}</div>
          <div className="v">{v}</div>
          <div className="s">{s}</div>
        </div>
      ))}
    </div>
  );
}

function SectionNav({ J }) {
  const items = [['mv-flow', 'Cargo flow'], ['mv-trucks', J.mode === 'rail' ? 'Wagons & trucks' : 'Trucks']];
  if (J.direction === 'import') items.push(['mv-boe', 'Bills of Entry']);
  items.push(['mv-money', 'Charges and payments'], ['mv-parties', 'Parties & changes'], ['mv-time', 'Timeline']);
  const jump = (e, id) => {
    // Scroll in the page; the browser's own jump would change the route's hash.
    e.preventDefault();
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };
  return (
    <nav className="mv-nav" aria-label="Sections">
      {items.map(([id, label]) => <a key={id} href={`#${id}`} onClick={(e) => jump(e, id)}>{label}</a>)}
    </nav>
  );
}

export default function ManifestRecord({ id }) {
  const p = usePort();
  const navigate = useNavigate();
  const J = useMemo(() => buildJourney(p, id), [p, id]);
  const [openTruckId, setOpenTruckId] = useState(null);
  const [message, setMessage] = useState('');

  if (!J) {
    return (
      <Card sx={{ p: 3 }}>
        <Alert severity="info">Manifest {id} is not in the port record. Search Manifest tracking for its number, plate or Bill of Entry.</Alert>
      </Card>
    );
  }

  const visit = openTruckId ? truckVisit(p, J, openTruckId) : null;
  const openManifest = (number) => {
    setOpenTruckId(null);
    navigate(`/manifests/${encodeURIComponent(number)}`);
    window.scrollTo({ top: 0 });
  };

  return (
    <>
      <GlobalStyles styles={journeyStyles} />
      <div className="mv">
        <Head J={J} onPdf={() => setMessage(openRecordPdf(J))} onCsv={() => setMessage(downloadRecordCsv(J))} />
        <Facts J={J} />
        <Attention J={J} />
        <Figures J={J} />
        <SectionNav J={J} />
        <CargoFlow J={J} onOpenTruck={setOpenTruckId} />
        <TrucksSection J={J} onOpenTruck={setOpenTruckId} onOpenManifest={openManifest} />
        <BoesSection J={J} onOpenTruck={setOpenTruckId} />
        <ChargesSection J={J} onOpenTruck={setOpenTruckId} />
        <PartiesSection J={J} />
        <TimelineSection key={J.number} J={J} />
      </div>
      <TruckView visit={visit} here={J.number} onClose={() => setOpenTruckId(null)} onOpenManifest={openManifest} />
      <Snackbar open={Boolean(message)} autoHideDuration={4000} onClose={() => setMessage('')} message={message} anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }} />
    </>
  );
}
