// The live map's sentences. Each is a message, [key, vars], so it can be kept with a truck's history and shown in
// either language later; text in the vars is translated too.
import { formatMinutes } from '../demo/format';
import { fill } from '../pages/operations/journeys';
import { hhmm, now } from './clock';
import { isOutsideX } from './site';
import { DESTINATION, isQueued, positionOf, taka } from './trucks';

export const say = (t, message) => {
  if (!message) return '';
  const [key, vars = {}] = message;
  return fill(t(key), Object.fromEntries(Object.entries(vars).map(([k, v]) => [k, typeof v === 'string' ? t(v) : v])));
};
export const duration = (seconds) => formatMinutes(Math.max(0, Math.round(seconds / 60)));

export const STATUS = { moving: 'Moving', handling: 'Being weighed, loaded or unloaded', waiting: 'Waiting', over: 'Waiting too long', blocked: 'Held up' };
export const KIND = { imp: 'Import', exp: 'Export', stone: 'Stone' };

// Why trucks wait, as a short line for a list of places.
export const REASON = {
  gate: 'Getting a GPS device', inland: 'Getting a GPS device', weigh: 'Being weighed', xWeigh: 'Being weighed', weighOut: 'Being weighed', toPost: 'Waiting to be posted to a shed',
  posted: 'Posted, waiting to be called', shedFull: 'Waiting for shed space', unloading: 'Unloading', noLabour: 'Waiting for a labour group', loading: 'Loading', call: 'Waiting to be called to a shed',
  release: 'Waiting for Customs release', tsWait: 'Waiting for a local truck', tsMove: 'Moving cargo to a local truck', tsLoad: 'Taking cargo from a foreign truck', unpaid: 'Truck charges unpaid',
  bgb: 'Waiting for BGB clearance', returning: 'Returning the GPS device', passUnpaid: 'Exit Pass waiting for payment', cleared: 'Cleared to leave', xHold: 'Waiting for the rest of the consignment',
  exportUnpaid: 'Released, export bill unpaid', held: 'Held by Customs for examination', xCross: 'Waiting to cross the border', xUnload: 'Unloading across the border', dump: 'Dumping stone',
};

const shedRange = ([a, b]) => (a === b ? ['shed {n}', { n: a }] : ['sheds {a}–{b}', { a, b }]);

// What a truck is doing now: a headline and a line of detail.
export function explain(truck, t) {
  const line = (title, detail) => ({ title: say(t, title), detail: say(t, detail) });
  const { site } = truck.port;
  if (truck.done) return line(['Left by the {gate} at {at}', { gate: truck.exit, at: hhmm(truck.done) }], ['GPS device {device} returned. The journey took {time}.', { device: truck.device.id, time: duration(truck.done - truck.entered) }]);
  if (isQueued(truck)) return line([truck.foreign ? 'Waiting outside the border gate' : 'Waiting outside the inland gate'], ['No GPS device yet: tracking starts at the gate']);
  if (truck.moving) {
    const p = positionOf(truck);
    const left = truck.length - p.d;
    const vars = { distance: left >= 1000 ? `${(left / 1000).toFixed(1)} km` : `${Math.round(left)} m`, time: duration(Math.max(60, left / truck.speed)) };
    return line(
      truck.next === 'gone' ? ['Driving to the {gate} to leave', { gate: truck.exit }] : truck.heading.shed ? ['Driving to shed {n}', { n: truck.heading.shed }] : ['Driving to {place}', { place: DESTINATION[truck.next] }],
      [isOutsideX(site, p.x) ? '{distance} to go, about {time}. Outside the port, still tracked.' : '{distance} to go, about {time}', vars],
    );
  }
  const progress = Math.min(97, Math.max(3, Math.round(((now() - truck.since) / (truck.until - truck.since)) * 100)));
  const { shed, device, space } = truck;
  const first = truck.manifests[0];
  switch (truck.why) {
    case 'gate': return line(['At the border gate'], ['Car Pass checked, GPS device {device} switched on', { device: device.id }]);
    case 'inland': return line(['At the inland gate'], ['Plate read, GPS device {device} switched on', { device: device.id }]);
    case 'weigh':
      return site.weighbridgeDown
        ? line(['Weighbridge down since {at}', { at: site.weighbridgeDownSince }], ['Waiting to be weighed'])
        : line(['Being weighed at weighbridge {n}', { n: space.weighbridge }], [truck.kind === 'stone' ? 'Then out to the stone yard' : 'The weight goes to the posting officer']);
    case 'shedFull': return line(['Waiting for shed space'], ['The sheds for {cargo} are full: {sheds}', { cargo: first.cargo, sheds: say(t, shedRange(truck.sheds)) }]);
    case 'toPost': return line(['Weighed, waiting to be posted'], ['The posting officer assigns one of {sheds}', { sheds: say(t, shedRange(truck.sheds)) }]);
    case 'posted': return line(['Posted to shed {n}', { n: shed }], ['Waiting to be called forward']);
    case 'noLabour': return line(['At shed {n}, waiting for a labour group', { n: shed }], ['The labour contractor has not accepted yet']);
    case 'unloading': return line(['Unloading at shed {n}', { n: shed }], ['Labour group {group}, {n}% done', { group: truck.labour, n: progress }]);
    case 'loading': return line(['Loading at shed {n}', { n: shed }], ['Labour group {group}, {n}% done', { group: truck.labour, n: progress }]);
    case 'release': return line(['Waiting for Customs release'], [truck.kind === 'exp' ? 'The release comes through BNSW' : 'It cannot be called to the shed before the release']);
    case 'call': return line(['Waiting to be called to shed {n}', { n: shed }], ['For {manifest}, released by Customs', { manifest: first.no }]);
    case 'weighOut': return line(['Weighed loaded at weighbridge {n}', { n: space.weighbridge }], ['Then to the inland gate']);
    case 'tsWait': return line(['Waiting for a local truck'], ['The C&F agent has not added the vehicle number yet']);
    case 'tsMove': return line(['Cargo moving to a local truck'], ['Transshipment yard']);
    case 'tsLoad': return line(['Taking cargo from a foreign truck'], ['Transshipment yard']);
    case 'unpaid': return line(['Held at the border gate, truck charges unpaid'], ['{amount} is due before the gate opens', { amount: taka(truck.charge) }]);
    case 'bgb': return line(['At the border gate, waiting for BGB'], ['BGB clearance is the last step out']);
    case 'returning': return line(['At the border gate, returning the GPS device'], ['Device {device} goes back to the desk', { device: device.id }]);
    case 'passUnpaid': return line(['At the inland gate, Exit Pass not clear'], ['Payment is outstanding on {manifest}', { manifest: first.no }]);
    case 'cleared': return line([truck.kind === 'exp' ? 'Back from across the border, leaving' : 'Cleared to leave'], ['Returns GPS device {device} at the inland gate', { device: device.id }]);
    case 'xHold': return line(['Waiting for the rest of the consignment'], ['{n} of {of} trucks are in', { n: truck.consignment.in, of: truck.consignment.of }]);
    case 'xWeigh': return line(['Being weighed at weighbridge {n}', { n: space.weighbridge }], ['Export cargo']);
    case 'exportUnpaid': return line(['Released, export bill unpaid'], ['To be paid before the border gate']);
    case 'held': return line(['Held by Customs for examination'], ['Customs decides; IBMS shows the status']);
    case 'xCross': return line(['Released, waiting to cross the border'], ['The GPS device stays on across the border']);
    case 'xUnload': return line(['Unloading across the border'], ['About 2 km past the zero line, still tracked']);
    case 'dump': return line(['Dumping stone at the stone yard'], ['About 4 km outside the port, still tracked']);
    default: return line(['Waiting'], null);
  }
}

// ---------- the journey so far ----------
export function stopName(stop) {
  switch (stop.stop) {
    case 'gate': case 'exitB': case 'xCross': return ['Border gate'];
    case 'inland': case 'exitI': return ['Inland gate'];
    case 'weigh': case 'weighOut': case 'xWeigh': return ['Weighbridge {n}', { n: stop.weighbridge }];
    case 'unload': case 'load': return ['Shed {n}', { n: stop.shed }];
    case 'hold': return ['Holding area'];
    case 'ts': return ['Transshipment yard'];
    case 'call': return ['Empty truck terminal'];
    case 'xRelease': return [stop.held ? 'Customs examination' : 'Export holding area'];
    case 'xHold': return ['Export holding area'];
    case 'xUnload': return ['Unloading yard across the border'];
    default: return ['Stone yard'];
  }
}
export function stopDone(truck, stop) {
  const [{ cargo }] = truck.manifests;
  switch (stop.stop) {
    case 'gate': return ['Car Pass checked'];
    case 'inland': return ['Plate read'];
    case 'weigh': case 'xWeigh': return ['Weighed {t} t', { t: truck.load.toFixed(1) }];
    case 'weighOut': return ['Weighed loaded'];
    case 'hold': return ['Waited for a shed'];
    case 'unload': case 'xUnload': return ['Unloaded {cargo}', { cargo }];
    case 'load': return ['Loaded {cargo}', { cargo }];
    case 'ts': return [truck.foreign ? 'Cargo moved to a local truck' : 'Took cargo from a foreign truck'];
    case 'call': return ['Waited to be called to a shed'];
    case 'exitB': case 'exitI': return ['Cleared to leave'];
    case 'xHold': return ['Waited for the rest of the consignment'];
    case 'xRelease': return ['Customs release and payment'];
    case 'xCross': return ['Waited to cross'];
    default: return ['Stone dumped'];
  }
}
export const NEXT = {
  gate: 'border gate', inland: 'inland gate', weigh: 'weighbridge', hold: 'holding area', unload: 'shed', exitB: 'out by the border gate', ts: 'transshipment yard', call: 'empty truck terminal', load: 'shed',
  weighOut: 'weighbridge', exitI: 'out by the inland gate', xHold: 'export holding area', xWeigh: 'weighbridge', xRelease: 'Customs release', xCross: 'across the border', xUnload: 'unloading', dump: 'stone yard',
};
