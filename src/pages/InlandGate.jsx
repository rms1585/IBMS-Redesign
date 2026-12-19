import { useCallback, useState } from 'react';
import { Box, Stack, Typography } from '@mui/material';
import { PageHeader } from '../components/common';
import Label from '../components/Label';
import { BlankCapture, CaptureButtons, CaptureCamera, ManualEntry, plateValid, samePlate } from '../demo/capture';
import { agencyName, importerName, usePort } from '../demo/PortStore';
import { useTransferRequests } from '../demo/transfers';
import { usePortRules } from '../demo/portRules';
import { fitnessCheck } from '../demo/fitness';
import { dayKey, formatBoe, formatKg } from '../demo/format';
import { ActionFoot, Bench, Confirmation, DetailCard, Plate, useKeyAction } from '../demo/ui';
import { useT, tr } from '../i18n/LanguageContext';
import { fill } from './operations/journeys';

// M-10: local trucks enter on an Entry Pass against a paid Delivery Request slot. Same flow as the Border gate (product
// owner, 2026-12-19): the record starts empty, "Capture vehicle plate" reads the truck at the camera and fills it, and
// "Add manually" is for an outage or a plate that cannot be read. Unlike the Border gate, a plate nobody registered is
// refused, since this gate only admits trucks on a paid request.

const MANUAL_REASONS = ['System or camera is down', 'Plate cannot be read'];

function EntryBench({ onDone }) {
  const p = usePort();
  const t = useT();
  const { fromPortal, admit: admitReceiving } = useTransferRequests();
  const [rules] = usePortRules();
  // Local trucks on a Delivery Request slot, and receiving trucks keyed on a transfer request (M-10).
  const expected = [
    ...p.state.deliveryRequests.flatMap((d) => d.slots.map((sl, i) => ({ d, i, sl, plate: sl.plate, id: `${d.id}-${i}` }))).filter((x) => x.plate && !x.sl.enteredAt),
    ...fromPortal.flatMap((r) => r.plates.filter((plate) => !r.admitted[plate]).map((plate) => ({ r, plate, id: `${r.id}-${plate}` }))),
  ];
  // The captured truck, or the manual form while the officer fills it in. A typed plate that is expected fills the record.
  const [sel, setSel] = useState(null);
  const [manual, setManual] = useState(null);
  const [tried, setTried] = useState(false);
  const item = (manual ? expected.find((x) => samePlate(x.plate, manual.plate)) : expected.find((x) => x.id === sel)) ?? null;

  // An extra truck above the ceiling enters only on its own paid top-up bill (EXC-16).
  const billOf = (x) => p.bill(x.sl.extraBill ?? x.d.bill);
  const checksOf = (x) => {
    if (x.r) {
      const foreignVisit = p.state.visits.find((v) => v.plate === x.r.foreign && v.stage !== 'Exited');
      const holds = p.holdsOnPlate(x.r.foreign);
      return [
        { label: 'Foreign truck inside the port', state: foreignVisit ? 'pass' : 'fail', text: `${x.r.foreign} is not inside the port, so there is nothing to transfer from.` },
        { label: 'No hold on the foreign truck', state: holds.length ? 'fail' : 'pass', text: holds.length ? `${holds[0].body} hold: ${holds[0].reason}` : 'None open.' },
      ];
    }
    const bill = billOf(x);
    return [
      { label: x.sl.extraBill ? 'Top-up bill for the extra truck paid' : 'Delivery Request paid', state: bill?.status === 'Paid' ? 'pass' : 'fail', text: `Bill ${bill?.paymentId ?? ''} is unpaid. The truck waits until the agency pays.` },
      ...(x.d.closed ? [{ label: 'Delivery Request open', state: 'fail', text: `${x.d.id} was closed for the day.` }] : []),
      { label: 'Delivery day', state: dayKey(x.d.day) === dayKey() ? 'pass' : 'fail', text: `The request is for ${dayKey(x.d.day)}.` },
    ];
  };
  const checks = item ? checksOf(item) : [];
  // The check's name says what should be true, so beside its failure text it would contradict it.
  const stop = checks.find((c) => c.state === 'fail');
  const unknown = Boolean(manual && tried && plateValid(manual.plate) && !item);
  const ready = Boolean(item || manual) && !stop && !unknown;

  const clear = () => { setSel(null); setManual(null); setTried(false); };
  // Demo: a capture reads a truck that can be admitted. Once none is left it reads the others in turn, so the record
  // shows what stops them, such as an unpaid bill.
  const capture = () => {
    const stopped = expected.filter((x) => checksOf(x).some((c) => c.state === 'fail'));
    const next = expected.find((x) => !stopped.includes(x)) ?? stopped[(stopped.findIndex((x) => x.id === sel) + 1) % stopped.length];
    if (!next) { onDone(tr('Plate read. No expected truck has that plate')); return; }
    setManual(null);
    setTried(false);
    setSel(next.id);
  };
  const startManual = () => { setSel(null); setTried(false); setManual({ plate: '', reason: '', note: '' }); };
  const changeManual = (form) => { if (form.plate !== manual.plate) setTried(false); setManual(form); };
  const admit = useCallback(() => {
    if (!ready) return;
    let typedReason;
    if (manual) {
      setTried(true);
      if (!item || !manual.reason) return;
      typedReason = manual.note.trim() ? `${manual.reason}: ${manual.note.trim()}` : manual.reason;
    }
    if (item.r) admitReceiving(item.r.id, item.plate, { typedReason });
    else p.admitLocal(item.plate, { typedReason });
    onDone(fill(tr('Admitted {plate}. Entry Pass issued'), { plate: item.plate }));
    clear();
  }, [ready, manual, item, p, admitReceiving, onDone]);
  useKeyAction('a', admit, ready);

  const details = () => {
    if (item.r) {
      return [
        ['Transfer request', [
          { label: 'Transfer request', value: item.r.id, id: true },
          { label: 'Foreign truck', value: item.r.foreign, id: true },
        ]],
        ['Shipment details', [
          { label: 'Manifest', value: item.r.manifest, id: true },
          { label: 'C&F agency', value: item.r.agency },
          { label: 'Importer', value: item.r.importer },
          { label: 'Cargo', value: item.r.line },
        ]],
      ];
    }
    const boe = p.boe(item.d.boe);
    const lines = boe ? (p.manifest(boe.manifest)?.lines ?? []).filter((l) => boe.lines.includes(l.id)) : [];
    const paid = billOf(item)?.status === 'Paid';
    return [
      ['Delivery Request', [
        { label: 'Delivery Request', value: item.d.id, id: true },
        { label: 'Payment', value: <Label color={paid ? 'success' : 'error'}>{tr(paid ? 'Paid' : 'Unpaid')}</Label> },
        { label: 'Delivery day', value: dayKey(item.d.day) === dayKey() ? tr('Today') : dayKey(item.d.day) },
        { label: 'Quantity', value: formatKg(item.d.kg) },
        { label: 'Trucks entered', value: `${item.d.slots.filter((s) => s.enteredAt).length} ${tr('of')} ${item.d.ceiling}` },
      ]],
      ['Shipment details', [
        { label: 'Bill of Entry', value: boe && formatBoe(boe), id: true },
        { label: 'Manifest', value: boe?.manifest, id: true },
        { label: 'C&F agency', value: agencyName(item.d.agency) },
        { label: 'Importer', value: boe && importerName(boe.importer) },
        { label: 'Cargo', value: lines.map((l) => l.goods).join(', ') },
      ]],
    ];
  };
  // For information only: an expired fitness never stops a truck (Annex 24.5).
  const fitness = item && rules.brtaLink ? fitnessCheck(item.plate) : null;

  const center = item ? (
    <Stack spacing={2.5}>
      <Box>
        <Plate size="hero">{item.plate}</Plate>
        <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" useFlexGap sx={{ mt: 0.5 }}>
          <Typography variant="body2" color="text.secondary">{tr(item.r ? 'Receiving truck' : 'Bangladeshi truck')}</Typography>
          {fitness && <Label color={fitness.state === 'warn' ? 'warning' : 'default'}>{tr(fitness.label)}</Label>}
        </Stack>
        {fitness?.state === 'warn' && <Typography variant="caption" color="text.secondary" component="div" sx={{ mt: 0.5 }}>{fitness.text}</Typography>}
      </Box>
      {/* Two cards side by side where the record card is wide enough, stacked otherwise. */}
      <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: 'minmax(0,1fr)', '@container (min-width: 620px)': { gridTemplateColumns: 'repeat(2, minmax(0,1fr))' } }}>
        {details().map(([title, rows]) => <DetailCard key={title} title={title} rows={rows} />)}
      </Box>
    </Stack>
  ) : <BlankCapture title="No vehicle detected yet" text="When a truck stops at the lane camera, capture its plate to see the details here." />;

  return (
    <Bench
      fill
      center={center}
      right={(
        <>
          <CaptureCamera lane="Lane 1">
            {manual ? (
              <ManualEntry form={manual} onChange={changeManual} tried={tried} reasons={MANUAL_REASONS} />
            ) : (
              <CaptureButtons onCapture={capture} onManual={startManual} />
            )}
          </CaptureCamera>
          <Box sx={{ mt: 'auto' }}>
            <ActionFoot
              label={t('Admit truck')}
              onClick={admit}
              disabled={!item && !manual}
              extraBlocker={unknown ? { label: tr('Not admitted'), text: tr('This plate is not on a paid Delivery Request. The C&F agency adds it in its portal first.') } : stop && { label: tr('Not yet'), text: stop.text }}
              secondary={item || manual ? { label: tr('Cancel'), onClick: clear } : undefined}
            />
          </Box>
        </>
      )}
    />
  );
}

// Entry only (product owner, 2026-11-30). The exit lanes, other exits, Exit Pass register and export views were
// removed knowingly; DESIGN_NOTES lists the M2 functions this leaves out.
export default function InlandGate() {
  const t = useT();
  const [msg, setMsg] = useState('');
  const close = useCallback(() => setMsg(''), []);
  return (
    <>
      <PageHeader title={t('Inland gate')} />
      <EntryBench onDone={setMsg} />
      <Confirmation text={msg} onClose={close} />
    </>
  );
}
