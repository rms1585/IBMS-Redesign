import { day, dayTime, kg, num, plural } from './journey';
import { Icon, Plate, Section } from './parts';

// The physical side: each cargo line from the truck it came on, to the shed or another truck, to the truck it
// left on. The Bill of Entry that claimed the line is the bridge to the clearance side.

const latest = (times) => times.filter(Boolean).sort().pop() ?? null;

function Legend() {
  return (
    <div className="mv-legend">
      <span><i className="mv-sw foreign" />Foreign truck (crossed the border)</span>
      <span><i className="mv-sw local" />Bangladeshi truck</span>
      <span><i className="mv-sw wagon" />Rail wagon</span>
      <span>Click a truck to open it</span>
    </div>
  );
}

function InPort({ line, imp }) {
  if (line.bays.length) {
    return (
      <>
        <div className="tt"><Icon name="shed" size={15} /> Shed</div>
        <div className="mv-chiprow">
          {line.bays.map((b) => <span key={b.bay} className="mv-pill">Bay {[b.bay, ...b.moves.map((mv) => mv.to)].join(' → ')} · {kg(b.kg)}</span>)}
        </div>
        <div className="mm">Received {dayTime(line.bays[0].at)}</div>
        {line.bays.flatMap((b) => b.moves.map((mv) => (
          <div key={`${b.bay}-${mv.at}`} className="mm mv-moved"><Icon name="swap" size={12} /> Moved {dayTime(mv.at)} by {mv.by || '—'}{mv.reason ? `: ${mv.reason}` : ''}</div>
        )))}
      </>
    );
  }
  if (line.transfers.length) {
    return (
      <>
        <div className="tt"><Icon name="swap" size={15} /> Truck to truck</div>
        <div className="mm">Perishable: moved straight onto {plural(line.transfers.length, 'Bangladeshi truck')}, {dayTime(line.transfers[0].at)}</div>
      </>
    );
  }
  if (line.branch === 'stone') return <><div className="tt"><Icon name="truck" size={15} /> Stone route</div><div className="mm">Billed up front; leaves on the same truck</div></>;
  if (!imp) return <><div className="tt"><Icon name="truck" size={15} /> Stays on the truck</div><div className="mm">Export goods cross on the truck that brought them</div></>;
  return <div className="mm">{line.carriers.some((c) => c.status === 'on_truck') ? 'Still on the truck' : 'Not handled yet'}</div>;
}

function Customs({ line, J, imp }) {
  if (line.boe) {
    return (
      <>
        <div className="tt">{line.boe.number}</div>
        <div className="mv-chiprow">
          {line.boe.released
            ? <span className="mv-pill ok"><Icon name="check" size={12} stroke={3} /> Released {day(line.boe.releasedAt)}</span>
            : <span className="mv-pill wait"><Icon name="clock" size={12} /> Waiting for release</span>}
        </div>
      </>
    );
  }
  if (imp) return <div className="mm">No Bill of Entry yet</div>;
  const released = J.manifest?.customs?.release?.state === 'released';
  return <><div className="mm">Declaration {J.number}</div><span className={`mv-pill ${released ? 'ok' : 'wait'}`}>{released ? 'Released' : 'Not released'}</span></>;
}

function LeftOn({ line, imp, onOpen }) {
  if (!imp) {
    return line.exportOut.length
      ? <div className="mv-chiprow">{line.exportOut.map((x) => <Plate key={x.journeyId ?? x.plate} truck={{ ...x, group: 'local' }} onOpen={onOpen} />)}</div>
      : <div className="mm">Not crossed yet</div>;
  }
  const legs = [...line.transfers, ...line.loads];
  if (!legs.length) return <div className="mm">{line.balanceKg > 0.001 ? `${kg(line.balanceKg)} in port` : '—'}</div>;
  return (
    <>
      <div className="mv-chiprow">{legs.map((x) => <Plate key={`${x.journeyId ?? x.plate}-${x.kg}`} truck={{ ...x, group: 'local' }} kgOn={x.kg} onOpen={onOpen} />)}</div>
      <div className="mv-progress">
        {line.balanceKg > 0.001 ? `${kg(line.balanceKg)} still in port` : <><Icon name="check" size={12} stroke={3} /> All out, last {dayTime(latest(legs.map((x) => x.left)))}</>}
      </div>
    </>
  );
}

const Arrow = () => <div className="mv-arrow"><Icon name="arrow" /></div>;

export default function CargoFlow({ J, onOpenTruck }) {
  const imp = J.direction === 'import';
  const outLabel = imp ? 'Left on' : 'Crossed out on';
  return (
    <Section
      id="mv-flow"
      title="Cargo flow"
      count={plural(J.lines.length, 'line')}
      sub={imp
        ? 'The physical side, keyed on the manifest line and the truck plate: each line from the truck it came on, to the shed or another truck, to the truck it left on. The Bill of Entry that claimed the line is the bridge to the clearance side.'
        : 'Each line of the declaration from the truck that brought it to the border.'}
    >
      <Legend />
      <div className="mv-flowhead">
        <div>Cargo line</div><div /><div>Came on</div><div /><div>In the port</div><div /><div>Customs</div><div /><div>{outLabel}</div>
      </div>
      {J.lines.map((l) => (
        <div key={l.lineId} className="mv-lane">
          <div className="mv-cell line">
            <div className="tt">{l.lineId} · {l.product}</div>
            <div className="mm"><b className="mv-fig">{kg(l.declaredKg)}</b>{l.packages ? ` · ${num(l.packages)} ${l.packageType || 'packages'}` : ''}</div>
            <div className="mm">
              <Icon name="user" size={12} /> {l.importer || '—'}
              {l.agency && <><br /><Icon name="users" size={12} /> {l.agency}</>}
            </div>
          </div>
          <Arrow />
          <div className="mv-cell" data-k="Came on">
            {l.carriers.length
              ? <div className="mv-chiprow">{l.carriers.map((c) => <Plate key={c.journeyId ?? c.plate} truck={c} kgOn={c.kg} onOpen={onOpenTruck} />)}</div>
              : <div className="mm">No truck yet</div>}
          </div>
          <Arrow />
          <div className="mv-cell" data-k="In the port"><InPort line={l} imp={imp} /></div>
          <Arrow />
          <div className="mv-cell" data-k="Customs"><Customs line={l} J={J} imp={imp} /></div>
          <Arrow />
          <div className="mv-cell" data-k={outLabel}><LeftOn line={l} imp={imp} onOpen={onOpenTruck} /></div>
        </div>
      ))}
      {!J.lines.length && <div className="mv-muted">No cargo line on this manifest.</div>}
    </Section>
  );
}
