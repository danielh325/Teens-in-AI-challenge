// Saves a copy of the World Bank and Climate Watch data so the page has figures at once,
// and still has them when a service is down. Run: node scripts/build-data.mjs
import { writeFile } from 'node:fs/promises';
import { COUNTRIES } from '../js/countries.js';
import { fetchPledges, fetchWorldBank } from '../js/sources.js';

const codes = COUNTRIES.map((country) => country.code);
const [worldBank, pledges] = await Promise.all([fetchWorldBank(codes, 120_000), fetchPledges(codes, 120_000)]);
const saved = new Date().toISOString().slice(0, 10);
await writeFile(new URL('../data/snapshot.json', import.meta.url), `${JSON.stringify({ saved, worldBank, pledges })}\n`);
for (const [key, series] of Object.entries(worldBank.series)) console.log(key, Object.keys(series).length, 'countries');
console.log('pledges', Object.values(pledges).filter((pledge) => pledge.document).length);
