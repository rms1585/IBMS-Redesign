import { dateTime, day, dayTime, duration as dur, hm, iconSvg as ic, kg, money, num, tonnes, truckById } from './journey';

// The manifest as a printable A4 report: the same content as the page, self-contained (no stylesheet, script or
// file from outside), ported from the 2026-12-08 reference's own report. It opens in its own window for the
// browser's "Save as PDF". Fixed colours are deliberate: the report leaves the app and its theme behind.

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const FOREIGN = { main: '#FFA70F', bg: '#FFF6E7' };

export function journeyReportHtml(J) {
  var f = J.figures, imp = J.direction === "import";
  var C = { brand: "#005a29", brand5: "#008f40", ink: "#212b36", mute: "#637381", line: "#dfe3e8", soft: "#f4f6f8", fr: FOREIGN.main, frbg: FOREIGN.bg, lo: "#0f6b45", lobg: "#e4f4ec", info: "#2c47cf", infobg: "#ecf0fe", warn: "#7a6400", warnbg: "#fff6de" };
  function pl(tk, k) {
    var g = tk.group || "local", col = g === "foreign" ? C.fr : g === "wagon" ? "#6d28d9" : C.lo, bg = g === "foreign" ? C.frbg : g === "wagon" ? "#f3edff" : C.lobg;
    return '<span class="pl" style="border-color:' + col + ";background:" + bg + '">' + esc(tk.plate) + (k != null ? " <em>" + esc(kg(k)) + "</em>" : "") + "</span>";
  }
  var css = "@page{size:A4;margin:14mm 12mm 16mm}*{box-sizing:border-box;-webkit-print-color-adjust:exact;print-color-adjust:exact}" +
    "body{font:10.5px/1.45 'Segoe UI',system-ui,Arial,sans-serif;color:" + C.ink + ";margin:0}" +
    ".band{background:" + C.brand + ";color:#fff;border-radius:10px;padding:16px 18px;display:flex;justify-content:space-between;align-items:flex-end;gap:12px}" +
    ".band .o{font-size:9.5px;letter-spacing:.12em;text-transform:uppercase;opacity:.85;font-weight:700}.band h1{font-size:24px;margin:2px 0 4px;letter-spacing:-.01em}" +
    ".band .tg{display:inline-block;border:1px solid rgba(255,255,255,.45);border-radius:20px;padding:1px 8px;margin-right:4px;font-size:9.5px;font-weight:600}" +
    ".band .r{text-align:right;font-size:9.5px;opacity:.9}" +
    ".grid4{display:grid;grid-template-columns:repeat(4,1fr);border:1px solid " + C.line + ";border-radius:8px;margin-top:10px}" +
    ".grid4>div{padding:8px 10px;border-right:1px solid " + C.line + "}.grid4>div:last-child{border-right:0}.k{font-size:8.5px;text-transform:uppercase;letter-spacing:.06em;color:" + C.mute + ";font-weight:700}.v{font-weight:700;font-size:11px}" +
    "h2{font-size:13px;margin:18px 0 8px;display:flex;align-items:center;gap:7px;color:" + C.brand + ";break-after:avoid}h2 svg{color:" + C.brand5 + "}" +
    ".figs{display:grid;grid-template-columns:repeat(6,1fr);gap:6px;margin-top:10px}.fg{background:" + C.soft + ";border-radius:7px;padding:7px 9px}.fg .v{font-size:14px}.fg small{color:" + C.mute + ";font-size:8.5px}" +
    "table{width:100%;border-collapse:collapse}th{font-size:8.5px;text-transform:uppercase;letter-spacing:.05em;color:" + C.mute + ";text-align:left;padding:5px 6px;border-bottom:1.5px solid " + C.line + "}" +
    "td{padding:6px;border-bottom:1px solid " + C.line + ";vertical-align:top}tr{break-inside:avoid}.num{text-align:right;font-variant-numeric:tabular-nums}" +
    ".pl{display:inline-flex;align-items:center;gap:4px;border:1.5px solid;border-radius:4px;font-weight:800;font-size:9px;padding:1px 6px;margin:1px 3px 1px 0;white-space:nowrap;color:" + C.ink + "}.pl em{font-style:normal;color:" + C.mute + ";font-weight:600}" +
    ".ok{color:" + C.lo + ";font-weight:700}.wait{color:" + C.warn + ";font-weight:700}.m{color:" + C.mute + "}" +
    ".tgh{display:flex;align-items:center;gap:6px;font-weight:700;font-size:11px;padding:5px 9px;border-radius:6px;margin:10px 0 4px}" +
    ".ch{display:grid;grid-template-columns:80px 1fr;gap:8px;padding:5px 0;border-bottom:1px solid " + C.line + "}.ch .w{color:" + C.mute + "}" +
    ".day{font-weight:800;font-size:10.5px;margin:10px 0 2px;color:" + C.brand + "}.ev td{padding:4px 6px}.ev td:first-child{width:42px;color:" + C.mute + ";font-variant-numeric:tabular-nums}" +
    ".leg{display:flex;gap:14px;font-size:9px;color:" + C.mute + ";margin:-2px 0 6px}.leg i{display:inline-block;width:9px;height:9px;border-radius:2px;margin-right:4px;vertical-align:-1px}" +
    ".foot{margin-top:16px;padding-top:8px;border-top:1px solid " + C.line + ";font-size:8.5px;color:" + C.mute + ";display:flex;justify-content:space-between}" +
    ".avoid{break-inside:avoid}";
  var role = imp ? "Importer" : "Exporter";
  var head = '<div class="band"><div><div class="o">Bangladesh Land Port Authority · ' + (imp ? "Import manifest" : "Export declaration") + " journey</div><h1>" + esc(J.number) + "</h1>" +
    '<span class="tg">' + esc(J.port) + '</span><span class="tg">' + (J.mode === "rail" ? "Rail" : "Road") + '</span><span class="tg">Version ' + J.version + (J.version > 1 ? " (amended)" : "") + '</span><span class="tg">' + (J.status === "closed" ? "Closed" : "Open") + "</span></div>" +
    '<div class="r">Produced ' + esc(dateTime(J.generatedAt)) + "<br>IBMS prototype · dummy data</div></div>" +
    '<div class="grid4"><div><div class="k">' + role + (J.importers.length > 1 ? "s" : "") + '</div><div class="v">' + J.importers.map(function (i) { return esc(i.name) + (i.bin ? '<br><span class="m" style="font-weight:500">BIN ' + esc(i.bin) + "</span>" : ""); }).join("<br>") + "</div></div>" +
    '<div><div class="k">C&amp;F agency</div><div class="v">' + (J.agencies.map(function (a) { return esc(a) + (J.agencyAins && J.agencyAins[a] ? '<br><span class="m" style="font-weight:500">AIN ' + esc(J.agencyAins[a]) + "</span>" : ""); }).join("<br>") || "—") + "</div></div>" +
    '<div><div class="k">Received</div><div class="v">' + esc(dayTime(f.receivedAt)) + "</div></div>" +
    '<div><div class="k">' + (J.status === "closed" ? "Closed · time in port" : "In port for") + '</div><div class="v">' + (J.status === "closed" ? esc(dayTime(f.closedAt)) + " · " : "") + esc(dur(f.hours)) + "</div></div></div>";
  var figs = '<div class="figs">' + [["Declared", tonnes(f.declaredKg)], ["Gone out", tonnes(f.outKg)], ["Still in port", tonnes(f.openKg)], ["Trucks", f.foreign + " foreign · " + f.local + " Bangladeshi"], ["Bills of Entry", String(J.boes.length)], ["BLPA billed", money(f.billed), f.due > 0 ? money(f.due) + " still due" : "all paid"]]
    .map(function (x) { return '<div class="fg"><small>' + esc(x[0]) + '</small><div class="v">' + esc(x[1]) + "</div>" + (x[2] ? "<small>" + esc(x[2]) + "</small>" : "") + "</div>"; }).join("") + "</div>";
  var leg = '<div class="leg"><span><i style="background:' + C.fr + '"></i>Foreign truck</span><span><i style="background:' + C.lo + '"></i>Bangladeshi truck</span><span><i style="background:#6d28d9"></i>Rail wagon</span></div>';
  var flowT = '<table><thead><tr><th>Cargo line</th><th>Came on</th><th>In the port</th><th>Customs</th><th>' + (imp ? "Left on" : "Crossed out on") + "</th></tr></thead><tbody>" + J.lines.map(function (l) {
    var inP = l.bays.length ? "Shed " + l.bays.map(function (b) { return [b.bay].concat(b.moves.map(function (mv) { return mv.to; })).map(esc).join(" → "); }).join(", ") + '<br><span class="m">' + esc(dayTime(l.bays[0].at)) + "</span>" +
        l.bays.map(function (b) { return b.moves.map(function (mv) { return '<br><span class="m">Moved ' + esc(dayTime(mv.at)) + " by " + esc(mv.by || "") + (mv.reason ? ": " + esc(mv.reason) : "") + "</span>"; }).join(""); }).join("") : l.transfers.length ? "Truck to truck<br><span class=\"m\">" + esc(dayTime(l.transfers[0].at)) + "</span>" : l.branch === "stone" ? "Stone route" : imp ? '<span class="m">Not handled yet</span>' : "Stays on the truck";
    var cu = l.boe ? esc(l.boe.number) + "<br>" + (l.boe.released ? '<span class="ok">Released ' + esc(day(l.boe.releasedAt)) + "</span>" : '<span class="wait">Waiting</span>') : '<span class="m">' + (imp ? "No Bill of Entry" : "Declaration") + "</span>";
    var legs = l.transfers.concat(l.loads);
    var out = imp ? (legs.map(function (x) { return pl({ plate: x.plate, group: "local" }, x.kg); }).join("") || '<span class="m">—</span>') + (l.balanceKg > 0.001 ? '<br><span class="wait">' + esc(kg(l.balanceKg)) + " in port</span>" : "")
      : l.exportOut.map(function (x) { return pl({ plate: x.plate, group: "local" }); }).join("") || '<span class="m">Not crossed yet</span>';
    return "<tr><td><b>" + esc(l.lineId) + " · " + esc(l.product) + "</b><br>" + esc(kg(l.declaredKg)) + (l.packages ? " · " + esc(num(l.packages)) + " " + esc(l.packageType || "") : "") + '<br><span class="m">' + esc(l.importer || "") + (l.agency ? " · " + esc(l.agency) : "") + "</span></td>" +
      "<td>" + (l.carriers.map(function (c) { return pl({ plate: c.plate, group: c.group }, c.kg); }).join("") || '<span class="m">—</span>') + "</td><td>" + inP + "</td><td>" + cu + "</td><td>" + out + "</td></tr>";
  }).join("") + "</tbody></table>";
  function truckTable(list, title, col, bg) {
    if (!list.length) return "";
    return '<div class="avoid"><div class="tgh" style="background:' + bg + ";color:" + col + '">' + ic("truck", 13) + " " + esc(title) + " (" + list.length + ")</div>" +
      "<table><thead><tr><th>Vehicle</th><th>Role · driver</th><th>Steps</th><th>Cargo of this manifest</th></tr></thead><tbody>" + list.map(function (tk) {
        return "<tr><td>" + pl(tk) + (tk.others.length ? '<br><span class="m">Also carries ' + esc(tk.others.map(function (o) { return o.number; }).join(", ")) + "</span>" : "") + "</td>" +
          "<td><b>" + esc(tk.role) + "</b><br>" + esc(tk.driver || "—") + (tk.licence ? ' <span class="m">' + esc(tk.licence) + "</span>" : "") + (tk.carPass ? '<br><span class="m">Car Pass ' + esc(tk.carPass) + "</span>" : tk.drNumber ? '<br><span class="m">' + esc(tk.drNumber) + "</span>" : "") + "</td>" +
          "<td>" + tk.steps.map(function (s) { return (s.at ? '<span class="ok">✓</span> ' : '<span class="m">○</span> ') + esc(s.label) + ' <span class="m">' + esc(s.at ? day(s.at) + " " + hm(s.at) : "") + "</span>"; }).join("<br>") + "</td>" +
          "<td>" + (tk.cargo.map(function (c) { return esc(c.lineId) + " " + esc(c.product) + " <b>" + esc(kg(c.kg)) + "</b>"; }).join("<br>") || '<span class="m">—</span>') + (tk.fromForeign ? '<br><span class="m">From ' + esc(tk.fromForeign) + "</span>" : "") +
          (tk.chargedOn && tk.chargedOn.length ? '<br><span class="m">Truck charges: ' + esc(tk.chargedOn.map(function (c) { return (c.payer || "") + " on " + c.bill + " " + money(c.amount); }).join("; ")) + "</span>" : "") + "</td></tr>";
      }).join("") + "</tbody></table></div>";
  }
  var trucksT = truckTable(J.trucks.filter(function (x) { return x.group === "foreign"; }), "Foreign trucks", C.fr, C.frbg) +
    truckTable(J.trucks.filter(function (x) { return x.group === "local"; }), "Bangladeshi trucks", C.lo, C.lobg) +
    (J.wagons.length ? '<div class="tgh" style="background:#f3edff;color:#6d28d9">Rail wagons (' + J.wagons.length + ")</div><table><tbody>" + J.wagons.map(function (w) { return "<tr><td><b>Wagon " + esc(w.no) + "</b> " + esc(w.rake) + "</td><td>" + w.cargo.map(function (c) { return esc(c.lineId) + " " + esc(c.product) + " " + esc(kg(c.kg)); }).join(", ") + "</td></tr>"; }).join("") + "</tbody></table>" : "");
  var boeT = imp && J.boes.length ? "<table><thead><tr><th>Bill of Entry</th><th>Lines</th><th>Release</th><th>Delivery Requests, bills and trucks</th></tr></thead><tbody>" + J.boes.map(function (b) {
    return "<tr><td><b>" + esc(b.number) + "</b><br>" + esc(b.importer || "") + (b.importerBin ? ' <span class="m">BIN ' + esc(b.importerBin) + "</span>" : "") + '<br><span class="m">' + esc(b.agency || "") + (b.agencyAin ? " AIN " + esc(b.agencyAin) : "") + (b.declarant ? " · declarant " + esc(b.declarant) : "") + "</span></td>" +
      "<td>" + b.claims.map(function (c) { return esc(c.lineId) + " " + esc(c.product) + " " + esc(kg(c.kg)); }).join("<br>") + "</td>" +
      "<td>" + (b.release.state === "released" ? '<span class="ok">Released</span><br>' + esc(dayTime(b.release.at)) + (b.release.ref ? '<br><span class="m">' + esc(b.release.ref) + "</span>" : "") : '<span class="wait">Not released</span>') + "</td>" +
      "<td>" + (b.drs.map(function (d) { var sp = d.bill && d.bill.split; return "<b>" + esc(d.number) + "</b> " + esc(kg(d.qtyKg)) + (d.bill ? " · bill " + esc(d.bill.number) + " " + esc(money(d.bill.total)) + " " + (d.bill.status === "paid" ? '<span class="ok">paid</span>' : '<span class="wait">unpaid</span>') : "") +
"" + "<br>" + d.trucks.map(function (x) { return pl({ plate: x.plate, group: "local" }); }).join(""); }).join("<br>") || '<span class="m">None yet</span>') + "</td></tr>";
  }).join("") + "</tbody></table>" : "";
  var CH = J.charges, chargeT = "";
  if (CH && (CH.bills.length || CH.charged)) {
    var G = CH.groups, m2 = function (n) { return num(n || 0, 2); };
    var rowsOf = function (items) { return items.map(function (r) { return '<tr><td style="padding-left:18px">' + (r.trucks ? esc(r.label) + (r.context ? ' <span class="m">' + esc(r.context) + "</span>" : "") + " " + r.trucks.map(function (x) { return pl({ plate: x.plate, group: "local" }); }).join("") : esc(r.desc || r.label)) + '</td><td class="m">' + (r.rate != null && r.qty != null ? esc(num(r.qty) + " " + (r.unit || "") + " × " + m2(r.rate)) : "") + '</td><td class="m">' + esc(r.bill || "") + '</td><td class="num">' + esc(m2(r.amount)) + "</td></tr>"; }).join(""); };
    var grp = function (label, col, note, amt) { return '<tr><td colspan="3" style="background:' + C.soft + ";border-left:3px solid " + col + '"><b>' + esc(label) + '</b> <span class="m">' + esc(note || "") + '</span></td><td class="num" style="background:' + C.soft + '"><b>' + esc(m2(amt)) + "</b></td></tr>"; };
    var body = "";
    if (G.foreign.trucks.length) { body += grp("Foreign trucks", C.fr, "measured on each truck's visit; each importer on a truck pays once", G.foreign.subtotal);
      G.foreign.trucks.forEach(function (f) { body += '<tr><td colspan="3">' + pl(truckById(J, f.journeyId)) + (f.otherManifests.length ? ' <span class="m">also carried ' + esc(f.otherManifests.join(", ")) + "</span>" : "") + '</td><td class="num">' + esc(m2(f.subtotal)) + "</td></tr>" + rowsOf(f.items); }); }
    if (G.local.items.length) body += grp("Bangladeshi trucks", C.lo, "entrance of the local trucks", G.local.subtotal) + rowsOf(G.local.items);
    if (G.cargo.lines.length) { body += grp("Cargo", C.info, "storage and handling, measured on each line", G.cargo.subtotal);
      G.cargo.lines.forEach(function (c) { body += '<tr><td colspan="3"><b>' + esc(c.lineId + " · " + c.product) + '</b> <span class="m">storage ' + esc(m2(c.storage)) + " · handling " + esc(m2(c.handling)) + '</span></td><td class="num">' + esc(m2(c.subtotal)) + "</td></tr>" + rowsOf(c.items); }); }
    if (G.other.items.length) body += grp("Other", C.mute, "", G.other.subtotal) + rowsOf(G.other.items);
    var foot = [["Charges", CH.charged]].concat(Math.abs(CH.rounding) > 0.004 ? [["Rounding on the bills", CH.rounding]] : []).concat([["VAT", CH.vat], ["Total billed", CH.total], ["Paid", CH.paid], ["Balance due", CH.due]])
      .map(function (x) { var big = /Total|Balance/.test(x[0]); return '<tr><td colspan="3" style="text-align:right;border:0' + (big ? ";font-weight:800" : "") + '">' + esc(x[0]) + '</td><td class="num" style="border:0' + (big ? ";font-weight:800" : "") + '">' + esc(m2(x[1])) + "</td></tr>"; }).join("");
    var billsT = "<table><thead><tr><th>Bill</th><th>Raised for</th><th>Payer</th><th class=\"num\">Charges</th><th class=\"num\">VAT</th><th class=\"num\">Total</th><th>Paid</th></tr></thead><tbody>" + CH.bills.map(function (b) {
      return "<tr><td><b>" + esc(b.number) + '</b><br><span class="m">' + esc(dayTime(b.raisedAt)) + "</span></td><td>" + esc(b.boe || b.plate || b.kind) + (b.dr ? '<br><span class="m">' + esc(b.dr) + "</span>" : "") + "</td><td>" + esc(b.payer || "") + '</td><td class="num">' + esc(m2(b.subTotal)) + '</td><td class="num">' + esc(m2(b.vat)) + '</td><td class="num"><b>' + esc(m2(b.total)) + "</b></td><td>" +
        (b.status === "paid" ? '<span class="ok">Paid</span>' : b.status === "accruing" ? '<span class="m">Not due yet</span>' : '<span class="wait">' + esc(b.status === "pending" ? "Waiting for the bank" : "Not paid") + "</span>") +
        b.payments.map(function (p) { return '<br><span class="m">' + esc(dayTime(p.at) + " · " + (p.channel || "") + " " + (p.method || "") + (p.ref ? " · " + p.ref : "")) + "</span>"; }).join("") + "</td></tr>";
    }).join("") + "</tbody></table>";
    chargeT = '<div class="figs" style="grid-template-columns:repeat(3,1fr)"><div class="fg"><small>Billed (VAT included)</small><div class="v">' + esc(money(CH.total)) + '</div></div><div class="fg"><small>Paid</small><div class="v" style="color:' + C.lo + '">' + esc(money(CH.paid)) + '</div></div><div class="fg"><small>Balance due</small><div class="v">' + esc(money(CH.due)) + "</div></div></div>" +
      '<table style="margin-top:8px"><thead><tr><th>Charge</th><th>Basis</th><th>Bill</th><th class="num">BDT</th></tr></thead><tbody>' + body + "</tbody><tfoot>" + foot + "</tfoot></table>" +
      '<div class="day" style="margin-top:12px">Bills and payments</div>' + billsT;
  }
  var changes = J.changes.map(function (c) { return '<div class="ch avoid"><div class="w">' + esc(dayTime(c.at)) + "</div><div><b>" + esc(c.title) + "</b>" + (c.detail ? '<br><span class="m">' + esc(c.detail) + "</span>" : "") + "</div></div>"; }).join("");
  var days = [], by = {};
  J.events.forEach(function (e) { var k = day(e.at); if (!by[k]) { by[k] = []; days.push(k); } by[k].push(e); });
  var evT = days.map(function (d, i) { return '<div class="day">Day ' + (i + 1) + " · " + esc(d) + '</div><table class="ev"><tbody>' + by[d].map(function (e) { return "<tr><td>" + esc(hm(e.at)) + "</td><td><b>" + esc(e.title) + "</b>" + (e.amount != null ? " · " + esc(money(e.amount)) : "") + (e.detail ? '<br><span class="m">' + esc(e.detail) + "</span>" : "") + '</td><td class="m" style="width:22%">' + esc(e.by || "") + "</td></tr>"; }).join("") + "</tbody></table>"; }).join("");
  var holds = J.holds.length ? '<div style="margin-top:10px;padding:8px 10px;border-radius:7px;background:#ffecea;color:#c9231c"><b>Active holds:</b> ' + J.holds.map(function (h) { return esc(h.body + " " + (h.ref || "") + (h.plate ? " on " + h.plate : "") + (h.reason ? ": " + h.reason : "")); }).join("; ") + "</div>" : "";
  return "<!doctype html><html><head><meta charset=\"utf-8\"><title>Manifest " + esc(J.number) + " journey</title><style>" + css + "</style></head><body>" +
    head + figs + holds +
    "<h2>" + ic("flow", 15) + " Cargo flow</h2>" + (imp ? '<p class="m" style="margin:-4px 0 6px">Physical side, keyed on the manifest line and the truck plate. The Bill of Entry claims lines and carries the release, the Delivery Requests and the bills.</p>' : "") + leg + flowT +
    "<h2>" + ic("truck", 15) + " Trucks</h2>" + trucksT +
    (boeT ? "<h2>" + ic("file", 15) + " Bills of Entry</h2>" + boeT : "") +
    (chargeT ? "<h2>" + ic("money", 15) + " Charges and payments</h2>" + chargeT : "") +
    "<h2>" + ic("users", 15) + " Parties and changes</h2>" + changes +
    "<h2>" + ic("list", 15) + " Everything that happened</h2>" + evT +
    '<div class="foot"><span>' + esc(J.number) + " · " + esc(J.port) + " · produced by IBMS from the port's own records</span><span>Prototype with dummy data · not an official document</span></div>" +
    "</body></html>";
}
