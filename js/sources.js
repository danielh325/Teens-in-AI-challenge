// The three public data services. None needs a key, and all allow browser requests.
// The page and scripts/build-data.mjs share this file, so the saved copy and live data match.
export const FIRST_YEAR = 2000;
export const PARIS_YEAR = 2015;

// 24-hour means from the WHO global air quality guidelines (2021), in µg/m³
export const WHO_24H = { pm25: 15, no2: 25 };

export const WORLD_BANK = {
  ghg: 'EN.GHG.ALL.MT.CE.AR5',
  ghgPerPerson: 'EN.GHG.ALL.PC.CE.AR5',
  power: 'EN.GHG.CO2.PI.MT.CE.AR5',
  transport: 'EN.GHG.CO2.TR.MT.CE.AR5',
  fugitive: 'EN.GHG.CH4.FE.MT.CE.AR5',
  landUse: 'EN.GHG.CO2.LU.MT.CE.AR5',
  forest: 'AG.LND.FRST.ZS',
  renewable: 'EG.ELC.RNEW.ZS',
  electricity: 'EG.ELC.ACCS.ZS',
  pm25: 'EN.ATM.PM25.MC.M3',
};

const NDC_FIELDS = {
  target: 'ghg_target',
  targetType: 'ghg_target_type',
  targetYear: 'time_target_year',
  conditionality: 'conditionality',
  ratified: 'pa_ratified_date',
  document: 'submission',
  submitted: 'submission_date',
};

async function getJson(url, timeout) {
  const response = await fetch(url, { signal: AbortSignal.timeout(timeout) });
  if (!response.ok) throw new Error(`${new URL(url).hostname} answered ${response.status}`);
  return response.json();
}

/* ---------- World Bank ---------- */

const worldBankUrl = (codes, ids, query) =>
  `https://api.worldbank.org/v2/country/${codes.join(';')}/indicator/${ids.join(';')}?source=2&format=json&${query}`;

// { ghg: { KEN: { 2000: 12.3, ... } } }
export function parseWorldBank([meta, rows]) {
  if (!Array.isArray(rows)) throw new Error('World Bank sent no data');
  if (meta.pages > 1) throw new Error('World Bank split the answer into pages');
  const keys = Object.fromEntries(Object.entries(WORLD_BANK).map(([key, id]) => [id, key]));
  const series = Object.fromEntries(Object.keys(WORLD_BANK).map((key) => [key, {}]));
  for (const { indicator, countryiso3code: code, date, value } of rows) {
    if (value === null) continue;
    (series[keys[indicator.id]][code] ??= {})[date] = Number(value.toPrecision(5));
  }
  return { updated: meta.lastupdated, series };
}

export async function fetchWorldBank(codes, timeout = 60_000) {
  const range = `date=${FIRST_YEAR}:${new Date().getFullYear()}&per_page=30000`;
  return parseWorldBank(await getJson(worldBankUrl(codes, Object.values(WORLD_BANK), range), timeout));
}

// The release date alone is a tiny request, so the page can check it on every visit.
export async function fetchWorldBankRelease() {
  const [meta] = await getJson(worldBankUrl(['KEN'], [WORLD_BANK.ghg], 'per_page=1'), 20_000);
  return meta.lastupdated;
}

/* ---------- Climate Watch: national climate pledges (NDCs) ---------- */

const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: '’', nbsp: ' ', '#39': '’' };

export const plainText = (html) =>
  html
    .replace(/<\/?(p|br|li|ul|ol|div)[^>]*>/gi, ' ')
    .replace(/<[^>]+>/g, '')
    .replace(/&(#?\w+);/g, (match, name) => ENTITIES[name] ?? match)
    .replace(/\s+/g, ' ')
    .trim();

// Climate Watch writes dates as month/day/year
const isoDate = (text) => {
  const [, month, day, year] = text.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/) ?? [];
  return year ? `${year}-${month.padStart(2, '0')}-${day.padStart(2, '0')}` : null;
};

// { KEN: { target, targetYear, submitted, ... } }. Each field lists the newest document first.
export function parsePledges({ indicators }, codes) {
  const bySlug = Object.fromEntries(indicators.map((indicator) => [indicator.slug, indicator.locations]));
  return Object.fromEntries(codes.map((code) => {
    const read = (slug) => {
      const text = plainText(bySlug[slug]?.[code]?.[0]?.value ?? '');
      return /^(|not applicable|not specified)$/i.test(text) ? null : text;
    };
    const pledge = Object.fromEntries(Object.entries(NDC_FIELDS).map(([key, slug]) => [key, read(slug)]));
    return [code, {
      ...pledge,
      ratified: pledge.ratified && isoDate(pledge.ratified),
      submitted: pledge.submitted && isoDate(pledge.submitted),
      // Climate Watch files Libya's pledge as "Only First NDC"
      document: pledge.document?.replace(/^Only /, '') ?? null,
    }];
  }));
}

export async function fetchPledges(codes, timeout = 60_000) {
  const place = codes.length === 1 ? `&location=${codes[0]}` : '';
  const url = `https://www.climatewatchdata.org/api/v1/ndcs?indicators=${Object.values(NDC_FIELDS).join(',')}${place}`;
  return parsePledges(await getJson(url, timeout), codes);
}

/* ---------- Open-Meteo: modelled air quality from Copernicus (CAMS) ---------- */

const airUrl = (countries, query) =>
  'https://air-quality-api.open-meteo.com/v1/air-quality'
  + `?latitude=${countries.map((c) => c.lat)}&longitude=${countries.map((c) => c.lon)}`
  + `&hourly=pm2_5,nitrogen_dioxide&timezone=UTC&${query}`;

export const mean = (values) => {
  const known = values.filter((value) => value !== null && value !== undefined);
  return known.length ? known.reduce((sum, value) => sum + value, 0) / known.length : null;
};

// The last 24 hours at every capital: { KEN: { pm25, no2 } }
export async function fetchAirNow(countries) {
  const answer = await getJson(airUrl(countries, 'past_hours=24&forecast_hours=0'), 30_000);
  const places = [answer].flat();
  return {
    until: places[0].hourly.time.at(-1),
    byCountry: Object.fromEntries(places.map(({ hourly }, i) => [
      countries[i].code,
      { pm25: mean(hourly.pm2_5), no2: mean(hourly.nitrogen_dioxide) },
    ])),
  };
}

// Daily means at one capital for the last 30 full days
export async function fetchAirMonth(country) {
  const { hourly } = await getJson(airUrl([country], 'past_days=30&forecast_days=0'), 30_000);
  const days = Map.groupBy
    ? Map.groupBy(hourly.time.keys(), (i) => hourly.time[i].slice(0, 10))
    : hourly.time.reduce((map, time, i) => map.set(time.slice(0, 10), [...(map.get(time.slice(0, 10)) ?? []), i]), new Map());
  return [...days].map(([date, hours]) => ({
    date,
    pm25: mean([...hours].map((i) => hourly.pm2_5[i])),
    no2: mean([...hours].map((i) => hourly.nitrogen_dioxide[i])),
  }));
}

/* ---------- Reading a series ---------- */

export const latest = (values = {}) => {
  const year = Object.keys(values).at(-1);
  return year ? { year: Number(year), value: values[year] } : null;
};

export const changeSince = (values = {}, year = PARIS_YEAR) => {
  const now = latest(values);
  const then = values[year];
  return now && now.year > year && then !== undefined ? { from: then, to: now.value, year: now.year } : null;
};
