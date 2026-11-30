import { useCallback, useState } from 'react';
import { Stack, TextField, Typography } from '@mui/material';
import { PageHeader } from '../components/common';
import { agencyName, usePort } from '../demo/PortStore';
import { useTransferRequests } from '../demo/transfers';
import { usePortRules } from '../demo/portRules';
import { fitnessCheck } from '../demo/fitness';
import { dayKey, formatBoe, formatKg, searchKey } from '../demo/format';
import { ActionFoot, Bench, CameraStill, Checklist, Confirmation, Fact, Facts, Id, Plate, QueueList, Refusal, useKeyAction } from '../demo/ui';
import { useT } from '../i18n/LanguageContext';

// M-10: local trucks enter on an Entry Pass against a paid Delivery Request slot and leave on one automated check.

function EntryBench({ onDone }) {
  const p = usePort();
  const t = useT();
  const { fromPortal, admit: admitReceiving } = useTransferRequests();
  const [rules] = usePortRules();
  // Local trucks on a paid Delivery Request slot, and receiving trucks keyed on a transfer request (M-10).
  const slots = [
    ...p.state.deliveryRequests.flatMap((d) => d.slots.map((sl, i) => ({ d, sl, i, id: `${d.id}-${i}` }))).filter((x) => x.sl.plate && !x.sl.enteredAt),
    ...fromPortal.flatMap((r) => r.plates.filter((pl) => !r.admitted[pl]).map((pl) => ({ r, sl: { plate: pl }, id: `${r.id}-${pl}` }))),
  ];
  const [sel, setSel] = useState(slots[0]?.id);
  const [typed, setTyped] = useState('');
  const item = slots.find((x) => x.id === sel) ?? slots[0];
  const typedMatch = typed && slots.find((x) => searchKey(x.sl.plate) === searchKey(typed));
  // An extra truck above the ceiling enters only on its own paid top-up bill (EXC-16).
  const bill = item?.d && p.bill(item.sl.extraBill ?? item.d.bill);
  const foreignVisit = item?.r && p.state.visits.find((v) => v.plate === item.r.foreign && v.stage !== 'Exited');
  const foreignHolds = item?.r ? p.holdsOnPlate(item.r.foreign) : [];
  const checks = item?.r ? [
    { label: 'Plate on a transfer request', state: 'pass', text: `${item.r.id}, ${item.r.agency}` },
    { label: 'Foreign truck inside the port', state: foreignVisit ? 'pass' : 'fail', text: foreignVisit ? `${item.r.foreign} is inside (${foreignVisit.stage}).` : `${item.r.foreign} is not inside the port, so there is nothing to transfer from.` },
    { label: 'No hold on the foreign truck', state: foreignHolds.length ? 'fail' : 'pass', text: foreignHolds.length ? `${foreignHolds[0].body} hold: ${foreignHolds[0].reason}` : 'None open.' },
  ] : item ? [
    { label: 'Plate bound to an open slot', state: 'pass', text: `Slot ${item.i + 1} of ${item.d.id}` },
    { label: item.sl.extraBill ? 'Top-up bill for the extra truck paid' : 'Delivery Request paid', state: bill.status === 'Paid' ? 'pass' : 'fail', text: bill.status === 'Paid' ? `${bill.paymentId}, provider confirmed` : `Bill ${bill.paymentId} is unpaid. The truck waits until the agency pays.` },
    ...(item.d.closed ? [{ label: 'Delivery Request open', state: 'fail', text: `${item.d.id} was closed for the day.` }] : []),
    { label: 'Delivery day', state: dayKey(item.d.day) === dayKey() ? 'pass' : 'fail', text: dayKey(item.d.day) === dayKey() ? 'Today' : `The request is for ${dayKey(item.d.day)}.` },
  ] : [];
  if (item && rules.brtaLink) checks.push(fitnessCheck(item.sl.plate));
  const admit = useCallback(() => {
    if (!item || checks.some((c) => c.state === 'fail')) return;
    if (item.r) {
      const pass = admitReceiving(item.r.id, item.sl.plate);
      onDone(`Admitted ${item.sl.plate} for ${item.r.id}. Entry Pass ${pass} issued`);
      return;
    }
    p.admitLocal(item.sl.plate);
    onDone(`Admitted ${item.sl.plate}. Entry Pass issued`);
  }, [item, checks, p, onDone, admitReceiving]);
  useKeyAction('a', admit, Boolean(item));
  return (
    <Bench fill
      context={[{ label: 'Port', value: 'Benapole' }, { label: 'Gate', value: 'Inland gate 1' }, { label: 'Lane', value: 'Lane 1 (entry)' }, { label: 'Expected local trucks', value: slots.length }]}
      queue={
        <Stack spacing={2}>
          <TextField size="small" label="Plate at the lane" value={typed} onChange={(e) => setTyped(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && typedMatch) setSel(typedMatch.id); }} helperText="Type a plate and press Enter" />
          {typed && !typedMatch && <Refusal title="Not admitted" items={[`${typed} is not bound to an open slot of a paid Delivery Request. The agency keys the plate in its portal first.`]} />}
          <QueueList title="Expected local trucks" items={slots} selected={item?.id} onSelect={setSel} empty="No local truck expected. Plates appear once an agency keys them against a paid Delivery Request." render={(x) => <><Plate>{x.sl.plate}</Plate><Typography variant="caption" color="text.secondary" component="div">{x.d ? x.d.id : `Receiving truck · ${x.r.id}`}</Typography></>} />
        </Stack>
      }
      center={item ? (
        <Stack spacing={2}>
          <Plate size="hero">{item.sl.plate}</Plate>
          {item.r ? (
            <Facts cols={2}>
              <Fact label="Transfer request">{item.r.id}</Fact>
              <Fact label="Foreign truck"><Plate>{item.r.foreign}</Plate></Fact>
              <Fact label="C&F agency">{item.r.agency}</Fact>
              <Fact label="Line">{item.r.line}</Fact>
            </Facts>
          ) : (
          <Facts cols={2}>
            <Fact label="Delivery Request">{item.d.id}</Fact>
            <Fact label="Bill of Entry"><Id>{formatBoe(p.boe(item.d.boe))}</Id></Fact>
            <Fact label="C&F agency">{agencyName(item.d.agency)}</Fact>
            <Fact label="Quantity">{formatKg(item.d.kg)}</Fact>
            <Fact label="Trucks">{item.d.slots.filter((s) => s.enteredAt).length} of {item.d.ceiling} entered</Fact>
          </Facts>
          )}
        </Stack>
      ) : <Typography variant="body2" color="text.secondary">No truck selected.</Typography>}
      right={item ? (<><CameraStill lane="Lane 1" read={item.sl.plate} expected={item.sl.plate} /><Checklist checks={checks} /><ActionFoot checks={checks} label={t('Admit truck')} keyHint="A" onClick={admit} /></>) : null}
    />
  );
}

// Entry only (product owner, 2026-11-30). The exit lanes, other exits, Exit Pass register and export views were
// removed knowingly; DESIGN_NOTES lists the M2 functions this leaves out.
export default function InlandGate() {
  const t = useT();
  const [msg, setMsg] = useState('');
  return (
    <>
      <PageHeader title={t('Inland gate')} />
      <EntryBench onDone={setMsg} />
      <Confirmation text={msg} onClose={() => setMsg('')} />
    </>
  );
}
