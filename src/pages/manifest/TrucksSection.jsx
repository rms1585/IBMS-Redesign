import { day, dayTime, kg, money, shortDayTime } from './journey';
import { Icon, Plate, Section } from './parts';

// Every truck on the manifest, foreign trucks first, each with its driver, its own steps and what it carried.

function Steps({ steps }) {
  return (
    <div className="mv-mini">
      {steps.map((s) => (
        <div key={s.id ?? s.label} className={s.state}><i /><b>{s.label}</b><small>{shortDayTime(s.at)}</small></div>
      ))}
    </div>
  );
}

function StatusTag({ truck }) {
  if (truck.held) return <span className="mv-tag bad">Held</span>;
  if (truck.leftAt) return <span className="mv-tag ok"><Icon name="check" size={12} stroke={3} /> Left {day(truck.leftAt)}</span>;
  if (truck.admittedAt) return <span className="mv-tag warn">In the port</span>;
  return <span className="mv-tag">Expected</span>;
}

function TruckCard({ truck, onOpenTruck, onOpenManifest }) {
  const third = truck.carPass ? ['Car Pass', truck.carPass] : truck.drNumber ? ['Delivery Request', truck.drNumber] : ['Transfer', truck.transferNo || '—'];
  const facts = [['Driver', truck.driver || '—'], ['Licence', truck.licence || '—'], third];
  return (
    <article className={`mv-truck ${truck.group}`}>
      <div className="mv-truck-h">
        <div>
          <Plate truck={truck} big onOpen={onOpenTruck} />
          <div className="r">{truck.role}</div>
        </div>
        <StatusTag truck={truck} />
      </div>
      <div className="mv-kv">
        {facts.map(([k, v]) => <div key={k}><div className="k">{k}</div><div className="v">{v}</div></div>)}
      </div>
      <Steps steps={truck.steps} />
      <div className="mv-truck-f">
        <div className="cg">
          {truck.cargo.length
            ? truck.cargo.map((c, i) => (
              <span key={`${c.lineId}-${i}`}>
                {i > 0 && ' · '}{c.lineId} {c.product} <b>{kg(c.kg)}</b>{c.how && c.how !== 'carried' && <span className="mv-muted"> ({c.how})</span>}
              </span>
            ))
            : <span className="mv-muted">No cargo of this manifest recorded on it yet</span>}
        </div>
        {truck.fromForeign && <div className="mv-muted" style={{ fontSize: 12 }}><Icon name="swap" size={12} /> Loaded straight from foreign truck {truck.fromForeign}</div>}
        {truck.group === 'foreign' && (
          <div className="mv-muted" style={{ fontSize: 12 }}>
            <Icon name="money" size={12} /> Truck charges (entry, weighbridge, nights):{' '}
            {truck.chargedOn?.length
              ? `${truck.chargedOn.map((c) => `${c.payer || '—'} on ${c.bill} ${money(c.amount)}`).join('; ')}, once per importer`
              : 'billed once to each importer on its first bill after the truck leaves'}
          </div>
        )}
        {truck.others.length > 0 && (
          <div className="mv-also">
            <Icon name="link" size={14} /> Also carries{' '}
            {truck.others.map((o, i) => (
              <span key={o.number}>
                {i > 0 && ', '}
                <button type="button" className="mv-link" onClick={() => onOpenManifest(o.number)}>{o.number}</button>
                {o.importer ? ` (${o.importer})` : ''}
              </span>
            ))}
          </div>
        )}
        <div><button type="button" className="mv-link dark" onClick={() => onOpenTruck(truck.journeyId)}>Open the truck view →</button></div>
      </div>
    </article>
  );
}

function Group({ kind, title, note, children }) {
  return (
    <div>
      <div className={`mv-tgh ${kind}`}>{title}<span className="d">{note}</span></div>
      <div className="mv-tgrid">{children}</div>
    </div>
  );
}

export default function TrucksSection({ J, onOpenTruck, onOpenManifest }) {
  const foreign = J.trucks.filter((x) => x.group === 'foreign');
  const local = J.trucks.filter((x) => x.group === 'local');
  const card = (x) => <TruckCard key={x.journeyId} truck={x} onOpenTruck={onOpenTruck} onOpenManifest={onOpenManifest} />;
  return (
    <Section id="mv-trucks" title={J.mode === 'rail' ? 'Wagons and trucks' : 'Trucks'} count={J.trucks.length + J.wagons.length}>
      <div className="mv-tgroups">
        {J.wagons.length > 0 && (
          <Group kind="wagon" title={`Rail wagons (${J.wagons.length})`} note={J.rakes.map((r) => `Train ${r.trainNo} · ${dayTime(r.arrivedAt)}`).join(', ')}>
            {J.wagons.map((w) => (
              <article key={w.no} className="mv-truck wagon">
                <div className="mv-truck-h">
                  <div><Plate truck={{ plate: `Wagon ${w.no}`, group: 'wagon' }} big /><div className="r">{w.rake}</div></div>
                  {w.releasedEmptyAt ? <span className="mv-tag ok">Released empty</span> : <span className="mv-tag warn">At the siding</span>}
                </div>
                <div className="mv-truck-f"><div className="cg">{w.cargo.map((c) => `${c.lineId} ${c.product} ${kg(c.kg)}`).join(' · ')}</div></div>
              </article>
            ))}
          </Group>
        )}
        {foreign.length > 0 && <Group kind="foreign" title={`Foreign trucks (${foreign.length})`} note="Brought the goods across the border">{foreign.map(card)}</Group>}
        {local.length > 0 && <Group kind="local" title={`Bangladeshi trucks (${local.length})`} note={J.direction === 'import' ? 'Took the goods out of the port' : 'Carried the goods to the border'}>{local.map(card)}</Group>}
        {!J.trucks.length && !J.wagons.length && <div className="mv-muted">No truck has been named on this manifest yet.</div>}
      </div>
    </Section>
  );
}
