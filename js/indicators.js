import { PARIS_YEAR, WHO_24H, WORLD_BANK, changeSince, latest } from './sources.js';
import { number, signed } from './format.js';

const EMISSIONS = 'Mt CO₂e';

// kind: amount and share come from the World Bank, air is live, pledge is from Climate Watch
export const INDICATORS = [
  { key: 'ghg', group: 'Emissions', kind: 'amount', label: 'Total greenhouse gas emissions', unit: EMISSIONS, note: 'All greenhouse gases, without land use and forestry.' },
  { key: 'ghgPerPerson', group: 'Emissions', kind: 'amount', label: 'Emissions per person', unit: 't CO₂e', note: 'All greenhouse gases, without land use and forestry, divided by population.' },
  { key: 'pledge', group: 'Climate pledges', kind: 'pledge', label: 'Latest climate pledge', unit: '', note: 'When each country last submitted a Nationally Determined Contribution (NDC) under the Paris Agreement.' },
  { key: 'power', group: 'Power and transport', kind: 'amount', label: 'CO₂ from power generation', unit: EMISSIONS, note: 'Carbon dioxide from the power industry.' },
  { key: 'transport', group: 'Power and transport', kind: 'amount', label: 'CO₂ from transport', unit: EMISSIONS, note: 'Carbon dioxide from road, rail, air and water transport.' },
  { key: 'renewable', group: 'Power and transport', kind: 'share', label: 'Renewable electricity', unit: '% of output', note: 'Share of electricity generated from renewable sources, including hydropower.' },
  { key: 'electricity', group: 'Power and transport', kind: 'share', label: 'Access to electricity', unit: '% of people', note: 'Share of the population with access to electricity.' },
  { key: 'forest', group: 'Land use and forestry', kind: 'share', label: 'Forest area', unit: '% of land', note: 'Share of land area under forest.' },
  { key: 'landUse', group: 'Land use and forestry', kind: 'amount', label: 'Net CO₂ from land use', unit: EMISSIONS, note: 'Below zero, land and forests absorb more CO₂ than they release.' },
  { key: 'fugitive', group: 'Oil and gas', kind: 'amount', label: 'Methane leaks from energy', unit: EMISSIONS, note: 'Fugitive methane from oil, gas and coal operations, including venting and flaring.' },
  { key: 'airPm25', group: 'Air quality', kind: 'air', field: 'pm25', label: 'Fine particles (PM2.5), last 24 hours', unit: 'µg/m³', limit: WHO_24H.pm25, note: `Modelled mean at the capital. The WHO guideline for 24 hours is ${WHO_24H.pm25} µg/m³.` },
  { key: 'airNo2', group: 'Air quality', kind: 'air', field: 'no2', label: 'Nitrogen dioxide (NO₂), last 24 hours', unit: 'µg/m³', limit: WHO_24H.no2, note: `Modelled mean at the capital. The WHO guideline for 24 hours is ${WHO_24H.no2} µg/m³.` },
  { key: 'pm25', group: 'Air quality', kind: 'amount', label: 'Fine particles (PM2.5), yearly', unit: 'µg/m³', note: 'Average exposure across the whole population over a year.' },
];

export const indicatorByKey = Object.fromEntries(INDICATORS.map((indicator) => [indicator.key, indicator]));

export const sourceOf = ({ key, kind }) =>
  kind === 'air' ? 'Copernicus CAMS, through Open-Meteo'
    : kind === 'pledge' ? 'Climate Watch'
      : `World Bank, ${WORLD_BANK[key]}`;

// { value, year, change } or null. `value` is always a number, so it can be ranked and shaded.
export function reading(store, { key, kind, field }, code) {
  if (kind === 'air') {
    const value = store.air?.byCountry[code]?.[field] ?? null;
    return value === null ? null : { value };
  }
  if (kind === 'pledge') {
    const { submitted } = store.pledges[code] ?? {};
    return submitted ? { value: Number(submitted.slice(0, 4)), date: submitted } : null;
  }
  const values = store.worldBank.series[key][code];
  const now = latest(values);
  if (!now) return null;
  const change = changeSince(values);
  if (!change) return now;
  // A percentage of a near-zero or negative start would mislead, so those stay blank
  if (kind === 'share') return { ...now, change: change.to - change.from };
  return change.from >= 0.05 ? { ...now, change: ((change.to - change.from) / change.from) * 100 } : now;
}

export const changeText = ({ kind }, { change }) =>
  change === undefined ? '–' : kind === 'share' ? `${signed(change)} points` : `${signed(change, 0)}%`;

export const hasChange = ({ kind }) => kind === 'amount' || kind === 'share';
export const CHANGE_LABEL = `Change since ${PARIS_YEAR}`;

/* ---------- Shades for the map ---------- */

// WHO guideline first, then its interim targets on the way to it
const AIR_STEPS = { pm25: [15, 25, 37.5, 50], no2: [5, 10, 25, 50] };

// Classes from light to dark: [{ label, holds(value) }]
export function classesFor(indicator, values) {
  if (indicator.kind === 'pledge') {
    return [
      { shade: 2, label: '2020 to 2024', holds: (year) => year < 2025 },
      { shade: 5, label: '2025 or later', holds: (year) => year >= 2025 },
    ];
  }
  const sorted = values.toSorted((a, b) => a - b);
  const steps = indicator.kind === 'air'
    ? AIR_STEPS[indicator.field]
    : [1, 2, 3, 4].map((fifth) => sorted[Math.floor((fifth * sorted.length) / 5)]);
  return [...steps, Infinity].map((top, i) => {
    const from = i ? steps[i - 1] : -Infinity;
    const label = i === 0 ? `Under ${number(top)}` : top === Infinity ? `${number(from)} or more` : `${number(from)} to ${number(top)}`;
    return { shade: i + 1, label, holds: (value) => value >= from && value < top };
  });
}
