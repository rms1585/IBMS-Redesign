import { JOURNEY_CSV } from '../../demo/manifestJourneys';
import { journeyReportHtml } from './journeyReport';

// The page's two downloads, both made in the browser: nothing is sent anywhere.

function saveFile(name, mime, text) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type: mime }));
  a.download = name;
  document.body.appendChild(a);
  a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
}

const STAGE_LABEL = {
  igm: 'IGM arrival', agency: 'C&F appointment', truck: 'Trucks added', entry: 'Entry', weighbridge: 'Weighbridge', routing: 'Routing',
  posting: 'Posting', unloading: 'Unloading and receipt', transfer: 'Transshipment transfer', exit: 'Exit', delivery: 'Delivery',
  pass: 'Exit pass', customs: 'Customs', bill: 'BLPA bill', payment: 'Payment', shift: 'Shift in the port', document: 'Document',
  attention: 'Attention', closure: 'Closure',
};
const cell = (v) => {
  const s = v == null ? '' : String(v);
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

// The manifest's record as CSV: one row per event, the same columns as the reference's download.
function recordCsv(J) {
  const head = ['Manifest', 'Port', 'Direction', 'Importer / exporter', 'C&F agency', 'Stage', 'When', 'What happened', 'Detail', 'Vehicle', 'Reference', 'Amount BDT', 'Recorded by'];
  const who = J.importers.map((i) => i.name).join('; ');
  const agency = J.agencies.join('; ');
  const rows = J.events.map((e) => [J.number, J.port, J.direction, who, agency, STAGE_LABEL[e.stage] ?? e.stage, e.at, e.title, e.detail, e.plate, e.ref, e.amount, e.by]);
  return [head, ...rows].map((r) => r.map(cell).join(',')).join('\r\n');
}

// Returns what to tell the user.
export function downloadRecordCsv(J) {
  const known = JOURNEY_CSV[J.number];
  const fileName = known?.fileName ?? `manifest-record-${J.number.replace(/\W+/g, '-').toLowerCase()}.csv`;
  saveFile(fileName, 'text/csv;charset=utf-8', known?.csv ?? recordCsv(J));
  return `Downloaded ${fileName}.`;
}

// Opens the A4 report in its own window and its print dialog; if the browser blocks the window, saves it instead.
export function openRecordPdf(J) {
  const html = journeyReportHtml(J);
  const w = window.open('', '_blank', 'width=1000,height=760');
  if (w?.document) {
    w.document.write(html);
    w.document.close();
    setTimeout(() => w.print(), 300);
    return `Opening the journey report of ${J.number}. Choose "Save as PDF" in the print window.`;
  }
  saveFile(`Manifest ${J.number} journey.html`, 'text/html', html);
  return `Your browser blocked the report window, so the report was saved as a file. Open it and print it as a PDF.`;
}
