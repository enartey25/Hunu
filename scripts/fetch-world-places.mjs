/**
 * Writes src/engine/worldPlaces.json: every city with an airport that sells flights,
 * from Travelpayouts' public data (no key). Run again to refresh:
 *   node scripts/fetch-world-places.mjs
 *
 * Shape: { countries: { GH: "Ghana" }, cities: [["HAN", "Hanoi", "VN", 21.03, 105.83], ...] }
 */
import { writeFileSync } from 'node:fs';

const get = async (url) => {
  const res = await fetch(url, { signal: AbortSignal.timeout(30_000) });
  if (!res.ok) throw new Error(`${url} answered ${res.status}`);
  return res.json();
};

const [cities, countries] = await Promise.all([
  get('https://api.travelpayouts.com/data/en/cities.json'),
  get('https://api.travelpayouts.com/data/en/countries.json')
]);

const rows = cities
  .filter((c) => c.has_flightable_airport && c.name && c.code && c.coordinates)
  .map((c) => [c.code, c.name, c.country_code, Math.round(c.coordinates.lat * 100) / 100, Math.round(c.coordinates.lon * 100) / 100])
  .sort((a, b) => a[0].localeCompare(b[0]));
const used = new Set(rows.map((r) => r[2]));
const names = Object.fromEntries(countries.filter((c) => used.has(c.code)).map((c) => [c.code, c.name]));

writeFileSync(new URL('../src/engine/worldPlaces.json', import.meta.url), JSON.stringify({ countries: names, cities: rows }));
console.log(`${rows.length} cities in ${Object.keys(names).length} countries`);
