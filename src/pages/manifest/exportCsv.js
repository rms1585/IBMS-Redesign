import { formatDateTime } from '../../demo/format';

// The manifest's cargo flow and charges as a CSV file, built in the browser: nothing is sent anywhere.

const cell = (v) => {
  const text = v == null ? '' : String(v);
  return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
};
const row = (values) => values.map(cell).join(',');

export function downloadManifestCsv(view) {
  const lines = [
    row(['Manifest', view.manifest.id, 'Status', view.closed ? 'Closed' : 'Open']),
    '',
    row(['Line', 'Goods', 'Declared kg', 'Came on', 'In the port', 'Bill of Entry', 'Released', 'Left on', 'Out kg']),
    ...view.cargo.map((c) => row([
      c.line.no, c.line.goods, c.line.declaredKg, c.cameOn?.plate, `${c.inPort.title}: ${c.inPort.text}`,
      c.boe?.label, c.boe?.released ? formatDateTime(c.boe.released) : '',
      c.left.map((x) => `${x.plate} ${x.kg} kg`).join('; '), c.left.filter((x) => x.out).reduce((s, x) => s + x.kg, 0),
    ])),
    '',
    row(['Charge group', 'Charge', 'Basis', 'Bill', 'Amount BDT']),
    ...view.charges.groups.flatMap((g) => g.items.map((c) => row([g.label, c.what, c.basis, c.bill, c.amount.toFixed(2)]))),
    row(['', 'VAT', '', '', view.charges.vat.toFixed(2)]),
    row(['', 'Total billed', '', '', view.charges.billed.toFixed(2)]),
    row(['', 'Paid', '', '', view.charges.paid.toFixed(2)]),
  ];
  const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `manifest-${view.manifest.id.replace(/\//g, '-')}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}
