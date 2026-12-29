/* Könnyű földrajzi segédmodul: közös távolságszámítás és az 19 megye neve
   a nehéz térképgeometria külön csomagban tartásához. */

export const COUNTY_NAMES = [
  'Baranya',
  'Bács-Kiskun',
  'Békés',
  'Borsod-Abaúj-Zemplén',
  'Csongrád-Csanád',
  'Fejér',
  'Győr-Moson-Sopron',
  'Hajdú-Bihar',
  'Heves',
  'Jász-Nagykun-Szolnok',
  'Komárom-Esztergom',
  'Nógrád',
  'Pest',
  'Somogy',
  'Szabolcs-Szatmár-Bereg',
  'Tolna',
  'Vas',
  'Veszprém',
  'Zala',
].sort((a, b) => a.localeCompare(b, 'hu-HU'));

export const ANATOMY_MENU = [
  ['csontvaz', 'Csontváz'],
  ['izomzat', 'Izomzat'],
  ['agy', 'Agy'],
  ['emeszto', 'Emésztőrendszer'],
  ['sziv', 'Szív'],
  ['legzo', 'Légzőrendszer'],
  ['vese', 'Vese'],
  ['fog', 'Fog'],
  ['sejt', 'Állati sejt'],
  ['kez', 'Kéz csontjai'],
  ['idegsejt', 'Idegsejt'],
  ['szem', 'Szem'],
  ['ful', 'Fül'],
  ['bor', 'Bőr'],
];

export const ANATOMY_IDS = ANATOMY_MENU.map((x) => x[0]);

export function haversineKm(lat1, lon1, lat2, lon2) {
  const R = 6371;
  const toRad = (d) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a = Math.sin(dLat / 2) ** 2
    + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}
