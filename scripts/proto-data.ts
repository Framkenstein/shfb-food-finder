// Emits the prototype's site array from the mapped mock feed, so the demo and the real data layer agree.
import sample from '../src/core/mock/accessfood-sample.json';
import { mapResponse } from '../src/core/accessfood/mapper';
const { feed } = mapResponse(sample as any);
const R: Record<string,string> = { no_id:'noid', bring_bags:'bags', drive_through:'drive', walk_up:'walk', age_60_plus:'age', kids_under_18:'kids', county_resident:'county', spanish_spoken:'es', seated_meal:'seat', diapers_available:'dia', proof_of_address:'addr', appointment_needed:'appt' };
const M = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
const out = feed.sites.map(s => ({
  n: s.name, type: s.type, sv: s.services, a: `${s.address.line1}, ${s.address.city}`, lat: s.lat, lon: s.lon, ph: s.phone,
  h: s.sessions.map(x => [x.days, x.start, x.end, x.weeksOfMonth ?? 0, x.validFrom ?? 0, x.validTo ?? 0]),
  ex: s.exceptions.map(e => [e.date, e.closed ? 1 : 0, e.start ?? 0, e.end ?? 0, e.note?.en ?? '', e.note?.es ?? '']),
  r: s.requirements.map(k => R[k]), note: s.note ? [s.note.en ?? '', s.note.es ?? ''] : 0,
  v: s.verifiedAt ? `${M[+s.verifiedAt.slice(5,7)-1]} ${+s.verifiedAt.slice(8,10)}` : '',
  dia: s.services.includes('diapers') ? 1 : 0,
}));
console.log('const S2=' + JSON.stringify(out) + ';');
