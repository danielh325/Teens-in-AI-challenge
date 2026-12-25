import { COUNTRIES } from './countries.js';
import { WHO_24H, fetchAirMonth, fetchPledges, fetchWorldBank } from './sources.js';
import { CHANGE_LABEL, INDICATORS, changeText, hasChange, indicatorByKey, reading, sourceOf } from './indicators.js';
import { lineChart } from './charts.js';
import { date, downloadCsv, esc, number } from './format.js';

const CHARTS = [
  { title: 'Emissions', keys: ['ghg', 'ghgPerPerson'] },
  { title: 'Power and transport', keys: ['power', 'transport', 'renewable', 'electricity'] },
  { title: 'Land use and forestry', keys: ['forest', 'landUse'] },
  { title: 'Oil and gas', keys: ['fugitive'] },
];

const yearly = INDICATORS.filter(hasChange);

function pledgeList({ document: name, submitted, target, targetType, targetYear, conditionality, ratified }) {
  const items = [
    ['Latest pledge', name && `${name}${submitted ? `, submitted ${date(submitted)}` : ''}`],
    ['Target', target],
    ['Type of target', targetType],
    ['Target year', targetYear],
    ['Conditions', conditionality],
    ['Paris Agreement', ratified && `Ratified ${date(ratified)}`],
  ];
  return items.map(([term, text]) => `<div><dt>${term}</dt><dd>${text ? esc(text) : 'Not recorded by Climate Watch'}</dd></div>`).join('');
}

function figures(store, code) {
  return yearly.map((indicator) => {
    const now = reading(store, indicator, code);
    const ranked = COUNTRIES.flatMap((country) => reading(store, indicator, country.code)?.value ?? []);
    const rank = now && `${ranked.filter((value) => value > now.value).length + 1} of ${ranked.length}`;
    return `
      <tr><th scope="row">${indicator.label}</th>
      <td class="numeric">${now ? `${number(now.value)} <span class="unit">${indicator.unit}</span>` : 'No data'}</td>
      <td class="numeric">${now?.year ?? '–'}</td>
      <td class="numeric">${now ? changeText(indicator, now) : '–'}</td>
      <td class="numeric">${rank ?? '–'}</td></tr>`;
  }).join('');
}

const pointsOf = (values = {}) => {
  const years = Object.keys(values).map(Number);
  if (!years.length) return [];
  return Array.from({ length: years.at(-1) - years[0] + 1 }, (_, i) => ({ label: String(years[0] + i), value: values[years[0] + i] ?? null }));
};

const figure = (id, title, unit) => `<figure><figcaption>${title}<span class="unit">${unit}</span></figcaption><div class="chart" data-chart="${id}"></div></figure>`;

export function renderCountry({ main, store: first, country }) {
  let store = first;
  const { code, name, capital, region } = country;
  document.title = `${name} | GeoNDC Monitor`;
  main.innerHTML = `
    <nav class="crumbs" aria-label="Breadcrumb"><a href="#/">Overview</a><span aria-hidden="true">/</span><span aria-current="page">${esc(name)}</span></nav>
    <div class="intro">
      <h1 tabindex="-1">${esc(name)}</h1>
      <p class="lead">${esc(region)} Africa. Capital: ${esc(capital)}.</p>
    </div>
    <div class="controls">
      <label>Change country<select>${COUNTRIES.map((item) => `<option value="${item.code}"${item.code === code ? ' selected' : ''}>${esc(item.name)}</option>`).join('')}</select></label>
      <button type="button" class="button" data-print>Print or save as PDF</button>
      <button type="button" class="button button-plain" data-download>Download figures (CSV)</button>
    </div>
    <section>
      <h2>Climate pledge</h2>
      <p class="note" data-note="pledge"></p>
      <dl class="summary"></dl>
    </section>
    <section>
      <h2>Key figures</h2>
      <p class="note" data-note="figures"></p>
      <div class="scroll" role="region" aria-label="Key figures" tabindex="0"><table class="figures">
        <thead><tr><th scope="col">Indicator</th><th scope="col" class="numeric">Latest figure</th><th scope="col" class="numeric">Year</th><th scope="col" class="numeric">${CHANGE_LABEL}</th><th scope="col" class="numeric">Rank, highest first</th></tr></thead>
        <tbody></tbody></table></div>
    </section>
    <section>
      <h2>Air quality in ${esc(capital)}</h2>
      <p class="note" data-note="air">Fetching the last 30 days…</p>
      <div class="charts" data-air hidden>${figure('airPm25', 'Fine particles (PM2.5), daily mean', 'µg/m³')}${figure('airNo2', 'Nitrogen dioxide (NO₂), daily mean', 'µg/m³')}</div>
    </section>
    ${CHARTS.map(({ title, keys }) => `<section><h2>${title}</h2><div class="charts">${keys.map((key) => figure(key, indicatorByKey[key].label, indicatorByKey[key].unit)).join('')}</div></section>`).join('')}`;

  const $ = (selector) => main.querySelector(selector);
  const isOpen = () => location.hash === `#/country/${code}`;

  const drawPledge = (pledge, note) => {
    $('.summary').innerHTML = pledgeList(pledge);
    $('[data-note="pledge"]').innerHTML = `${note} Source: <a href="https://www.climatewatchdata.org/ndcs/country/${code}">Climate Watch</a>.`;
  };

  const drawFigures = (note) => {
    $('.figures tbody').innerHTML = figures(store, code);
    $('[data-note="figures"]').textContent = `${note} Source: World Bank, release of ${date(store.worldBank.updated)}.`;
    for (const key of CHARTS.flatMap((chart) => chart.keys)) {
      const { label, unit } = indicatorByKey[key];
      lineChart($(`[data-chart="${key}"]`), { points: pointsOf(store.worldBank.series[key][code]), unit, name: label });
    }
  };

  /* Saved figures show at once, then the live answer for this one country replaces them */
  drawPledge(store.pledges[code], `Copy of ${date(store.saved)}. Checking for changes…`);
  drawFigures('Checking for changes…');

  fetchPledges([code], 30_000)
    .then((live) => isOpen() && drawPledge(live[code], 'Live.'))
    .catch((error) => { console.warn('Climate Watch:', error); if (isOpen()) drawPledge(store.pledges[code], `Climate Watch is not reachable. Copy of ${date(store.saved)}.`); });

  fetchWorldBank([code], 30_000)
    .then((live) => {
      if (!isOpen()) return;
      const series = Object.fromEntries(Object.entries(store.worldBank.series).map(([key, values]) => [key, { ...values, ...live.series[key] }]));
      store = { ...store, worldBank: { updated: live.updated, series } };
      drawFigures('Live.');
    })
    .catch((error) => { console.warn('World Bank:', error); if (isOpen()) drawFigures('The World Bank did not answer in time, so this is the saved copy.'); });

  fetchAirMonth(country)
    .then((days) => {
      if (!isOpen()) return;
      $('[data-air]').hidden = false;
      const over = days.filter((day) => day.pm25 > WHO_24H.pm25).length;
      $('[data-note="air"]').textContent = `Live. Fine particles were above the WHO guideline on ${over} of the last ${days.length} days. These are modelled values, not readings from a monitoring station. Source: ${sourceOf(indicatorByKey.airPm25)}.`;
      for (const [id, field] of [['airPm25', 'pm25'], ['airNo2', 'no2']]) {
        lineChart($(`[data-chart="${id}"]`), {
          points: days.map((day) => ({ label: new Date(day.date).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' }), value: day[field] })),
          unit: 'µg/m³', name: indicatorByKey[id].label,
          guideline: { value: WHO_24H[field], label: `WHO guideline for 24 hours: ${WHO_24H[field]}` },
        });
      }
    })
    .catch((error) => { console.warn('Air quality:', error); if (isOpen()) $('[data-note="air"]').textContent = 'Live air quality is not reachable right now. Try again later.'; });

  $('select').addEventListener('change', ({ target }) => { location.hash = `#/country/${target.value}`; });
  $('[data-print]').addEventListener('click', () => print());
  $('[data-download]').addEventListener('click', () => {
    downloadCsv(`geondc-${code}.csv`, [
      ['Country', 'Code', 'Indicator', 'Unit', 'Year', 'Value', 'Source'],
      ...yearly.flatMap((indicator) => Object.entries(store.worldBank.series[indicator.key][code] ?? {})
        .map(([year, value]) => [name, code, indicator.label, indicator.unit, year, value, sourceOf(indicator)])),
    ]);
  });
}
