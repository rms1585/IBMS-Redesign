import { Fragment } from 'react';
import { useTheme } from '@mui/material';
import { dayTime, money, money2, num, plural, truckById } from './journey';
import { Icon, Plate, Section } from './parts';

// Everything BLPA charged on the manifest, grouped by what it was charged on, then the bills and their payments.

const PAYMENT_STATUS = { paid: ['ok', 'Paid'], pending: ['warn', 'Waiting for the bank'], unpaid: ['bad', 'Not paid'], accruing: ['', 'Not due yet'] };
const basis = (r) => (r.rate != null && r.qty != null ? `${num(r.qty)} ${r.unit || ''} × ${money2(r.rate)}` : '');

function ChargeRows({ items, onOpenTruck }) {
  return items.map((r, i) => (
    <tr key={`${r.bill}-${r.desc ?? r.label}-${i}`}>
      <td>
        {r.trucks ? (
          <>
            {r.label}
            {r.context && <span className="mv-muted"> {r.context}</span>}
            {r.trucks.length > 0 && <span className="mv-inplates">{r.trucks.map((x) => <Plate key={x.journeyId ?? x.plate} truck={{ ...x, group: 'local' }} onOpen={onOpenTruck} />)}</span>}
          </>
        ) : (r.desc || r.label)}
      </td>
      <td className="mv-muted">{basis(r)}</td>
      <td className="mv-muted">{r.bill || '—'}</td>
      <td className="num">{money2(r.amount)}</td>
    </tr>
  ));
}

function GroupHead({ kind, label, note, amount }) {
  return (
    <tr className={`mv-cg ${kind}`}>
      <td colSpan={3}><Icon name={kind === 'cargo' ? 'box' : 'truck'} size={15} /> <b>{label}</b>{note && <span className="mv-muted"> {note}</span>}</td>
      <td className="num"><b>{money2(amount)}</b></td>
    </tr>
  );
}

function SplitBar({ parts }) {
  const whole = parts.reduce((a, x) => a + x.amount, 0) || 1;
  return (
    <>
      <div className="mv-cbar">{parts.map((x) => <i key={x.id} style={{ width: `${(100 * x.amount) / whole}%`, background: x.color }} title={x.label} />)}</div>
      <div className="mv-clegend">
        {parts.map((x) => <span key={x.id}><i style={{ background: x.color }} />{x.label} <b>{money(x.amount)}</b> <em>{Math.round((100 * x.amount) / whole)}%</em></span>)}
      </div>
    </>
  );
}

export default function ChargesSection({ J, onOpenTruck }) {
  const { palette } = useTheme();
  const C = J.charges;
  if (!C) return null;
  if (!C.bills.length && !C.charged) {
    return <Section id="mv-money" title="Charges and payments"><div className="mv-muted">No charge has been billed on this manifest yet.</div></Section>;
  }
  const g = C.groups;
  const parts = [
    { id: 'foreign', label: 'Foreign trucks', amount: g.foreign.subtotal, color: palette.warning.main },
    { id: 'local', label: 'Bangladeshi trucks', amount: g.local.subtotal, color: palette.success.text },
    { id: 'storage', label: 'Storage', amount: g.cargo.storage, color: palette.grey[700] },
    { id: 'handling', label: 'Handling', amount: g.cargo.handling, color: palette.info.main },
    { id: 'vat', label: 'VAT', amount: C.vat, color: palette.grey[500] },
  ].filter((x) => x.amount > 0.004);
  const due = C.due > 0.004;

  return (
    <Section
      id="mv-money"
      title="Charges and payments"
      count={money(C.total)}
      sub="Everything BLPA charged on this manifest, by what it was charged on: each foreign truck, the Bangladeshi trucks, and each cargo line. Then the bills that carried the charges and how each was paid. Amounts in BDT."
    >
      <div className="mv-ctiles">
        <div><span>Billed</span><b>{money(C.total)}</b><small>{plural(C.bills.length, 'bill')}, VAT included</small></div>
        <div><span>Paid</span><b className="ok">{money(C.paid)}</b><small>{plural(C.payments.length, 'payment')}</small></div>
        <div><span>Balance due</span><b className={due ? 'due' : ''}>{money(C.due)}</b><small>{due ? 'To pay before the goods leave' : 'Nothing owed'}</small></div>
      </div>
      <SplitBar parts={parts} />

      <div className="mv-small-title" style={{ marginTop: 18 }}>What was charged</div>
      <div className="mv-tscroll">
        <table className="mv-ctable">
          <thead><tr><th>Charge</th><th>Basis</th><th>Bill</th><th className="num">Amount</th></tr></thead>
          <tbody>
            {g.foreign.trucks.length > 0 && (
              <>
                <GroupHead kind="foreign" label={g.foreign.label} note={g.foreign.note} amount={g.foreign.subtotal} />
                {g.foreign.trucks.map((f) => (
                  <Fragment key={f.journeyId}>
                    <tr className="mv-csub">
                      <td colSpan={3}>
                        <Plate truck={truckById(J, f.journeyId)} onOpen={onOpenTruck} />
                        {f.otherManifests.length > 0 && <span className="mv-muted"> also carried {f.otherManifests.join(', ')}; that importer pays its own share once</span>}
                      </td>
                      <td className="num">{money2(f.subtotal)}</td>
                    </tr>
                    <ChargeRows items={f.items} onOpenTruck={onOpenTruck} />
                  </Fragment>
                ))}
              </>
            )}
            {g.local.items.length > 0 && (
              <>
                <GroupHead kind="local" label={g.local.label} note={g.local.note} amount={g.local.subtotal} />
                <ChargeRows items={g.local.items} onOpenTruck={onOpenTruck} />
              </>
            )}
            {g.cargo.lines.length > 0 && (
              <>
                <GroupHead kind="cargo" label={g.cargo.label} note={g.cargo.note} amount={g.cargo.subtotal} />
                {g.cargo.lines.map((c) => (
                  <Fragment key={c.lineId}>
                    <tr className="mv-csub">
                      <td colSpan={3}><b>{c.lineId} · {c.product}</b> <span className="mv-muted">storage {money2(c.storage)} · handling {money2(c.handling)}</span></td>
                      <td className="num">{money2(c.subtotal)}</td>
                    </tr>
                    <ChargeRows items={c.items} onOpenTruck={onOpenTruck} />
                  </Fragment>
                ))}
              </>
            )}
            {g.other.items.length > 0 && (
              <>
                <GroupHead kind="other" label={g.other.label} amount={g.other.subtotal} />
                <ChargeRows items={g.other.items} onOpenTruck={onOpenTruck} />
              </>
            )}
          </tbody>
          <tfoot>
            <tr className="mv-ct"><td colSpan={3}>Charges</td><td className="num">{money2(C.charged)}</td></tr>
            {Math.abs(C.rounding) > 0.004 && <tr className="mv-ct"><td colSpan={3} className="mv-muted">Rounding on the bills (each bill is rounded to the taka)</td><td className="num mv-muted">{money2(C.rounding)}</td></tr>}
            <tr className="mv-ct"><td colSpan={3}>VAT</td><td className="num">{money2(C.vat)}</td></tr>
            <tr className="mv-ct big"><td colSpan={3}>Total billed</td><td className="num">{money2(C.total)}</td></tr>
            <tr className="mv-ct"><td colSpan={3}>Paid</td><td className="num ok">{money2(C.paid)}</td></tr>
            <tr className="mv-ct big"><td colSpan={3}>Balance due</td><td className={`num ${due ? 'due' : ''}`}>{money2(C.due)}</td></tr>
          </tfoot>
        </table>
      </div>

      <div className="mv-small-title" style={{ marginTop: 18 }}>Bills and payments</div>
      <div className="mv-tscroll">
        <table className="mv-ctable mv-bills">
          <thead><tr><th>Bill</th><th>Raised for</th><th>Payer</th><th className="num">Charges</th><th className="num">VAT</th><th className="num">Total</th><th>Paid</th></tr></thead>
          <tbody>
            {C.bills.map((b) => {
              const [cls, word] = PAYMENT_STATUS[b.status] ?? ['', b.status];
              return (
                <tr key={b.number}>
                  <td><b>{b.number}</b><div className="mv-muted">{dayTime(b.raisedAt)}</div></td>
                  <td>{b.boe ? <>{b.boe}{b.dr && <div className="mv-muted">{b.dr}</div>}</> : (b.plate || b.kind)}</td>
                  <td>{b.payer || '—'}</td>
                  <td className="num">{money2(b.subTotal)}</td>
                  <td className="num">{money2(b.vat)}</td>
                  <td className="num"><b>{money2(b.total)}</b></td>
                  <td>
                    <span className={`mv-tag ${cls}`}>{word}</span>
                    {b.payments.length > 0 && (
                      <div className="mv-muted" style={{ marginTop: 4, fontSize: 12 }}>
                        {b.payments.map((pm) => (
                          <div key={`${pm.at}-${pm.ref}`}>
                            {dayTime(pm.at)} · {pm.channel === 'online' ? 'online, ' : pm.channel === 'booth' ? 'bank booth, ' : ''}{pm.method || ''}{pm.ref && <span className="mv-muted"> {pm.ref}</span>}
                          </div>
                        ))}
                      </div>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </Section>
  );
}

