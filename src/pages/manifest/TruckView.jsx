import { Drawer } from '@mui/material';
import { day, dayTime, hm, kg, shortDayTime } from './journey';
import { Icon, Plate } from './parts';

// One truck's own view, opened from any plate on the manifest page: every manifest aboard (with a link to each),
// its steps, its driver and weights, and what happened to it.

export default function TruckView({ visit, here, onClose, onOpenManifest }) {
  return (
    <Drawer anchor="right" open={Boolean(visit)} onClose={onClose} PaperProps={{ className: 'mv-drawer', role: 'dialog', 'aria-label': visit ? `Truck ${visit.plate}` : 'Truck' }}>
      {visit && <TruckViewBody visit={visit} here={here} onClose={onClose} onOpenManifest={onOpenManifest} />}
    </Drawer>
  );
}

function TruckViewBody({ visit: V, here, onClose, onOpenManifest }) {
  const facts = [['Driver', V.driver], ['Licence', V.licence], ['Car Pass', V.carPass], ['Vehicle', V.vehicleClass], ['Where', V.location], ['Port', V.port]].filter((x) => x[1]);
  if (V.weights?.loadedKg) {
    facts.push(['Weighed loaded', kg(V.weights.loadedKg)], ['Empty', V.weights.emptyKg ? kg(V.weights.emptyKg) : V.weights.tareKg ? `${kg(V.weights.tareKg)} (stored)` : '—']);
  }
  return (
    <>
      <div className={`mv-drawer-h ${V.group}`}>
        <div>
          <Plate truck={V} big />
          <div style={{ marginTop: 8, fontWeight: 700 }}>{V.role}</div>
          <div className="mv-muted" style={{ fontSize: 13 }}>{V.why}</div>
        </div>
        <button type="button" className="mv-x" onClick={onClose} aria-label="Close" autoFocus><Icon name="x" /></button>
      </div>
      <div className="mv-drawer-b">
        <div className="mv-small-title">{V.manifests.length > 1 ? `This truck carries ${V.manifests.length} manifests` : 'Manifest on this truck'}</div>
        {V.manifests.map((m) => {
          const isHere = m.number === here;
          return (
            <div key={m.number} className={`mv-mcard${isHere ? ' here' : ''}`}>
              <div className="top">
                <span className="no">{m.number}</span>
                {isHere
                  ? <span className="mv-tag ok">You are here</span>
                  : m.visible
                    ? <button type="button" className="mv-btn sm" onClick={() => onOpenManifest(m.number)}>Open manifest <Icon name="arrow" size={14} /></button>
                    : <span className="mv-tag">Not yours to open</span>}
              </div>
              <div className="mv-muted" style={{ fontSize: 13 }}>
                <Icon name="user" size={12} /> {m.importer || '—'}{m.agency && <> · <Icon name="users" size={12} /> {m.agency}</>}
              </div>
              {m.cargo.length > 0 && (
                <div style={{ fontSize: 13 }}>
                  {m.cargo.map((c, i) => <span key={`${c.lineId}-${i}`}>{i > 0 && ' · '}{c.lineId} {c.product} <b>{kg(c.kg)}</b></span>)}
                </div>
              )}
            </div>
          );
        })}

        <div className="mv-small-title" style={{ marginTop: 8 }}>Its visit</div>
        <div className="mv-card" style={{ padding: 0 }}>
          <div className="mv-mini" style={{ borderTop: 0 }}>
            {V.steps.map((s) => <div key={s.id ?? s.label} className={s.state}><i /><b>{s.label}</b><small>{shortDayTime(s.at)}</small></div>)}
          </div>
        </div>
        <div className="mv-card" style={{ padding: '12px 14px' }}>
          <div className="mv-kv" style={{ padding: 0 }}>
            {facts.map(([k, v]) => <div key={k}><div className="k">{k}</div><div className="v">{v}</div></div>)}
          </div>
        </div>

        <div className="mv-small-title" style={{ marginTop: 8 }}>What happened to the truck</div>
        <div className="mv-card" style={{ padding: 14 }}>
          {V.timeline.length ? (
            <ol className="mv-tl">
              {V.timeline.map((x, i) => (
                <li key={`${x.at}-${i}`}>
                  <time dateTime={x.at}>{hm(x.at)}</time>
                  <span className="b"><Icon name="clock" size={14} /></span>
                  <div><div className="tt" style={{ fontSize: 13 }}>{x.text}</div><div className="by">{day(x.at)}{x.by ? ` · ${x.by}` : ''}</div></div>
                </li>
              ))}
            </ol>
          ) : <div className="mv-muted">No step recorded yet.</div>}
        </div>

        {V.otherVisits.length > 0 && (
          <>
            <div className="mv-small-title" style={{ marginTop: 8 }}>Earlier visits of {V.plate} at this port</div>
            {V.otherVisits.map((x) => (
              <div key={x.at} className="mv-mcard"><div className="top"><span>{dayTime(x.at)}</span><span className="mv-muted">{x.manifest || ''}</span></div></div>
            ))}
          </>
        )}
      </div>
    </>
  );
}
