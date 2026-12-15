import { dayTime, hm, kg, money } from './journey';
import { Icon, Plate, Section } from './parts';

// The clearance and money side: each Bill of Entry, what it claimed, its release, and the Delivery Requests the
// goods left on, each with its own bill.

function chainOf(b) {
  const released = b.release.state === 'released';
  const chain = [
    { state: 'ok', icon: 'file', text: `Lodged ${dayTime(b.recordedAt)}`, small: `by ${b.recordedBy}${b.declarant ? ` · declarant ${b.declarant}` : ''}` },
    {
      state: released ? 'ok' : 'wait',
      icon: 'shield',
      text: released ? `Released ${dayTime(b.release.at)}` : 'Waiting for the Customs release',
      small: released ? `${b.release.keyed ? 'Keyed from the paper release order' : 'Single Window'}${b.release.ref ? ` · ${b.release.ref}` : ''}` : '',
    },
    ...b.drs.map((d) => {
      const paid = d.bill?.status === 'paid';
      return {
        state: paid ? 'ok' : 'wait',
        icon: 'money',
        text: `Delivery Request ${d.number} · ${kg(d.qtyKg)}`,
        small: d.bill ? `Bill ${d.bill.number} ${money(d.bill.total)}${paid ? ` paid ${dayTime(d.bill.paidAt)}` : ' not paid'} · see Charges and payments` : '',
        trucks: d.trucks,
      };
    }),
  ];
  if (b.closedAt) chain.push({ state: 'ok', icon: 'check', text: `Closed ${dayTime(b.closedAt)}`, small: b.shortfall ? 'Shortfall confirmed' : 'Every claimed kilogram out' });
  return chain;
}

function BoeCard({ b, onOpenTruck }) {
  const released = b.release.state === 'released';
  return (
    <article className="mv-boe">
      <div className="mv-boe-h">
        <div>
          <div className="no">{b.number}</div>
          <div className="who">
            <Icon name="user" size={12} /> {b.importer || '—'}{b.importerBin ? ` (BIN ${b.importerBin})` : ''} · <Icon name="users" size={12} /> {b.agency || '—'}{b.agencyAin ? ` (AIN ${b.agencyAin})` : ''}
          </div>
        </div>
        {released ? <span className="mv-tag ok"><Icon name="check" size={12} stroke={3} /> Released</span> : <span className="mv-tag warn">Not released</span>}
      </div>
      <div className="mv-boe-b">
        <div className="mv-chiprow">
          {b.claims.map((c) => <span key={c.lineId} className="mv-pill">{c.lineId} {c.product} · {kg(c.kg)}</span>)}
          {b.otherManifests.length > 0 && <span className="mv-pill">+ lines of {b.otherManifests.join(', ')}</span>}
        </div>
        <div className="mv-chain">
          {chainOf(b).map((c) => (
            <div key={c.text}>
              <span className={`b ${c.state}`}><Icon name={c.state === 'ok' ? 'check' : c.icon} size={12} stroke={3} /></span>
              <div className="x">
                {c.text}
                {c.small && <small>{c.small}</small>}
                {c.trucks && (
                  <div className="mv-chiprow" style={{ marginTop: 6 }}>
                    {c.trucks.map((x) => (
                      <span key={x.journeyId ?? x.plate} style={{ display: 'contents' }}>
                        <Plate truck={{ ...x, group: 'local' }} onOpen={onOpenTruck} />
                        {x.left && <span className="mv-muted" style={{ fontSize: 11, alignSelf: 'center' }}>out {hm(x.left)}</span>}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    </article>
  );
}

export default function BoesSection({ J, onOpenTruck }) {
  if (J.direction !== 'import') return null;
  return (
    <Section
      id="mv-boe"
      title="Bills of Entry"
      count={J.boes.length}
      sub="The clearance and money side, keyed on the Bill of Entry: it claims manifest lines, Customs releases it, and goods leave on its Delivery Requests. Each Delivery Request has its own BLPA bill, to the importer on the Bill of Entry; what each bill charged is under Charges and payments."
    >
      {J.boes.length
        ? <div className="mv-boes">{J.boes.map((b) => <BoeCard key={b.number} b={b} onOpenTruck={onOpenTruck} />)}</div>
        : <div className="mv-muted">No Bill of Entry has been lodged on this manifest yet.</div>}
    </Section>
  );
}
