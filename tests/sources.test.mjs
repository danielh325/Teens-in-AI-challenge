import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { COUNTRIES } from '../js/countries.js';
import { number, signed } from '../js/format.js';
import { INDICATORS, classesFor, hasChange, reading } from '../js/indicators.js';
import { WORLD_BANK, changeSince, latest, parsePledges, parseWorldBank } from '../js/sources.js';

const row = (id, code, date, value) => ({ indicator: { id }, countryiso3code: code, date, value });

test('World Bank rows become series, and gaps are left out rather than set to zero', () => {
  const { updated, series } = parseWorldBank([
    { pages: 1, lastupdated: '2026-12-16' },
    [row(WORLD_BANK.ghg, 'KEN', '2024', 110), row(WORLD_BANK.ghg, 'KEN', '2023', null), row(WORLD_BANK.ghg, 'KEN', '2015', 100)],
  ]);
  assert.equal(updated, '2026-12-16');
  assert.deepEqual(series.ghg.KEN, { 2015: 100, 2024: 110 });
  assert.deepEqual(latest(series.ghg.KEN), { year: 2024, value: 110 });
  assert.deepEqual(changeSince(series.ghg.KEN), { from: 100, to: 110, year: 2024 });
  assert.throws(() => parseWorldBank([{ message: 'error' }]));
});

test('pledges use the newest document, as plain text with ISO dates', () => {
  const field = (slug, ...values) => ({ slug, locations: { KEN: values.map((value) => ({ value })) } });
  const { KEN } = parsePledges({ indicators: [field('ghg_target', '<p>Cut 35% &amp; adapt</p>', 'Older'), field('submission_date', '4/30/2025'), field('time_target_year', 'Not Applicable')] }, ['KEN']);
  assert.equal(KEN.target, 'Cut 35% & adapt');
  assert.equal(KEN.submitted, '2025-04-30');
  assert.equal(KEN.targetYear, null);
});

test('the saved copy covers every country, and every figure falls in exactly one map class', async () => {
  const store = JSON.parse(await readFile(new URL('../data/snapshot.json', import.meta.url)));
  const map = JSON.parse(await readFile(new URL('../data/map.json', import.meta.url)));
  assert.equal(COUNTRIES.length, 54);
  assert.ok(COUNTRIES.every(({ code }) => store.pledges[code] && map.countries[code]));
  for (const indicator of INDICATORS.filter((item) => hasChange(item) || item.kind === 'pledge')) {
    const values = COUNTRIES.flatMap(({ code }) => reading(store, indicator, code)?.value ?? []);
    assert.ok(values.length >= 50, `${indicator.key} has ${values.length}`);
    const classes = classesFor(indicator, values);
    assert.ok(values.every((value) => classes.filter(({ holds }) => holds(value)).length === 1), indicator.key);
  }
});

test('small figures are never shown as zero, and rounding to zero drops the sign', () => {
  assert.deepEqual([0.004, 0, -0.001, 48, -2.822].map(number), ['<0.01', '0.00', '0.00', '48.0', '−2.82']);
  assert.deepEqual([signed(-0.3, 0), signed(3.4, 0)], ['0', '+3']);
});
