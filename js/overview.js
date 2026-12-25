import { COUNTRIES, REGIONS } from './countries.js';
import { PARIS_YEAR, WHO_24H, latest } from './sources.js';
import { CHANGE_LABEL, INDICATORS, changeText, classesFor, hasChange, indicatorByKey, reading, sourceOf } from './indicators.js';
import { date, downloadCsv, esc, number, signed } from './format.js';

const options = (items, chosen) => items.map(([value, label]) => `<option value="${esc(value)}"${value === chosen ? ' selected' : ''}>${esc(label)}</option>`).join('');

const groupedIndicators = (chosen) =>
  [...new Set(INDICATORS.map((indicator) => indicator.group))].map((group) =>
    `<optgroup label="${group}">${options(INDICATORS.filter((indicator) => indicator.group === group).map(({ key, label }) => [key, label]), chosen)}</optgroup>`).join('');

/* ---------- The three figures at the top ---------- */

function headline(store) {
  const recent = COUNTRIES.filter(({ code }) => store.pledges[code]?.submitted >= '2025').length;
  const series = Object.values(store.worldBank.series.ghg);
  const { year } = latest(series[0]);
  const total = (when) => series.reduce((sum, values) => sum + (values[when] ?? 0), 0);
  const growth = ((total(year) - total(PARIS_YEAR)) / total(PARIS_YEAR)) * 100;
  const air = store.air && Object.values(store.air.byCountry).filter(({ pm25 }) => pm25 > WHO_24H.pm25).length;
  const airText = air !== null ? `${air} of ${COUNTRIES.length}` : store.status.air === 'failed' ? 'Unavailable' : 'Checking…';
  return `
    <div><dt>countries have submitted a climate pledge since the start of 2025</dt><dd>${recent} of ${COUNTRIES.length}</dd></div>
    <div><dt>change in greenhouse gas emissions between ${PARIS_YEAR} and ${year}, to ${number(total(year))} Mt CO₂e</dt><dd>${signed(growth, 0)}%</dd></div>
    <div><dt>capitals were above the WHO guideline for fine particles over the last 24 hours</dt><dd>${airText}</dd></div>`;
}

function dataStatus({ status, worldBank, saved, air }) {
  const bank = {
    checking: `Checking for a newer release than ${date(worldBank.updated)}`,
    live: `Up to date with the release of ${date(worldBank.updated)}`,
    saved: `Not reachable. Showing the release of ${date(worldBank.updated)}`,
  }[status.worldBank];
  const sky = air
    ? `Live, to ${air.until.slice(11)} UTC on ${date(air.until)}`
    : status.air === 'failed' ? 'Not reachable. Try again later' : 'Fetching the last 24 hours';
  return `
    <div><dt>World Bank</dt><dd data-state="${status.worldBank}">${bank}</dd></div>
    <div><dt>Air quality</dt><dd data-state="${status.air}">${sky}</dd></div>
    <div><dt>Climate Watch</dt><dd data-state="saved">Copy of ${date(saved)}. Country pages check live</dd></div>`;
}

/* ---------- Map ---------- */

function mapSvg({ map }, shadeOf) {
  const shape = (code, tag) => `<a href="#/country/${code}" tabindex="-1" data-code="${code}" data-shade="${shadeOf(code)}">${tag}</a>`;
  return `
    <svg viewBox="-6 -6 ${map.width + 12} ${map.height + 12}" aria-hidden="true">
      ${map.others.map(({ d }) => `<path class="outside" d="${d}"/>`).join('')}
      ${Object.entries(map.countries).map(([code, d]) => shape(code, `<path d="${d}"/>`)).join('')}
      ${Object.entries(map.dots).map(([code, [x, y]]) => shape(code, `<circle class="target" cx="${x}" cy="${y}" r="22"/><circle cx="${x}" cy="${y}" r="8"/>`)).join('')}
    </svg>`;
}

/* ---------- View ---------- */

export function renderOverview({ main, store: first, params, onUpdate }) {
  let store = first;
  let indicator = indicatorByKey[params.get('show')] ?? indicatorByKey.ghg;
  let region = REGIONS.includes(params.get('region')) ? params.get('region') : '';
  let sort = { by: 'value', down: true };

  document.title = 'Climate pledges and emissions in Africa | GeoNDC Monitor';
  main.innerHTML = `
    <div class="intro">
      <h1 tabindex="-1">Climate pledges and emissions in Africa</h1>
      <p class="lead">Compare 54 countries on their Paris Agreement pledges, emissions, energy, forests and air quality. Select a country for its full profile.</p>
    </div>
    <dl class="headline"></dl>
    <form class="controls">
      <label>Indicator<select name="show">${groupedIndicators(indicator.key)}</select></label>
      <label>African Union region<select name="region">${options([['', 'All regions'], ...REGIONS.map((name) => [name, name])], region)}</select></label>
      <button type="button" class="button" data-download>Download table (CSV)</button>
    </form>
    <section class="compare" aria-labelledby="shown">
      <div class="map-side">
        <h2 id="shown"></h2>
        <p class="note"></p>
        <div class="map"><div class="canvas"></div><div class="tip" hidden></div></div>
        <ul class="legend"></ul>
      </div>
      <div class="table-side" role="region" aria-label="Countries, ranked" tabindex="0"><table></table></div>
    </section>
    <section>
      <h2>Data status</h2>
      <dl class="status" aria-live="polite"></dl>
    </section>`;

  const $ = (selector) => main.querySelector(selector);
  let rows = [];

  const drawTable = () => {
    const key = { name: (row) => row.name, region: (row) => row.region, value: (row) => row.now?.date ?? row.now?.value, change: (row) => row.now?.change }[sort.by];
    const order = (a, b) => {
      const [x, y] = [key(a), key(b)];
      // Countries without a figure stay at the end either way
      if (x === undefined || y === undefined) return (x === undefined) - (y === undefined);
      return (typeof x === 'string' ? x.localeCompare(y) : x - y) * (sort.down ? -1 : 1);
    };
    const heading = (by, label, numeric) => `<th scope="col"${numeric ? ' class="numeric"' : ''}${sort.by === by ? ` aria-sort="${sort.down ? 'descending' : 'ascending'}"` : ''}><button type="button" data-sort="${by}">${label}</button></th>`;
    const show = ({ now }) => (!now ? 'No data' : now.date ? date(now.date) : number(now.value));
    const withChange = hasChange(indicator);
    $('table').innerHTML = `
      <caption class="hidden">${esc(indicator.label)}${region ? `, ${region} region` : ''}</caption>
      <thead><tr>${heading('name', 'Country')}${heading('region', 'Region')}${heading('value', indicator.kind === 'pledge' ? 'Submitted' : `${indicator.unit}`, true)}${withChange ? heading('change', CHANGE_LABEL, true) : ''}</tr></thead>
      <tbody>${rows.toSorted(order).map((row) => `
        <tr data-code="${row.code}"><th scope="row"><a href="#/country/${row.code}">${esc(row.name)}</a></th><td>${row.region}</td>
        <td class="numeric">${show(row)}</td>${withChange ? `<td class="numeric">${row.now ? changeText(indicator, row.now) : '–'}</td>` : ''}</tr>`).join('')}</tbody>`;
  };

  const drawStatus = () => {
    $('.headline').innerHTML = headline(store);
    $('.status').innerHTML = dataStatus(store);
  };

  const draw = () => {
    const all = COUNTRIES.map((country) => ({ ...country, now: reading(store, indicator, country.code) }));
    rows = region ? all.filter((row) => row.region === region) : all;
    const values = all.flatMap((row) => row.now?.value ?? []);
    const isWaiting = indicator.kind === 'air' && !values.length;
    const classes = isWaiting ? [] : classesFor(indicator, values);
    const shades = Object.fromEntries(all.map(({ code, now, region: home }) =>
      [code, region && home !== region ? 'off' : now ? classes.find(({ holds }) => holds(now.value)).shade : 'none']));
    const years = [...new Set(all.flatMap((row) => row.now?.year ?? []))].sort();

    $('#shown').textContent = indicator.label;
    $('.note').textContent = `${indicator.note} ${years.length ? `Latest year: ${years.at(-1)}. ` : ''}Source: ${sourceOf(indicator)}.`;
    $('.canvas').innerHTML = mapSvg(store, (code) => shades[code]);
    $('.legend').innerHTML = isWaiting
      ? `<li>${store.status.air === 'failed' ? 'Live air quality is not reachable right now.' : 'Fetching live air quality…'}</li>`
      : `${classes.map(({ shade, label }) => `<li><i data-shade="${shade}"></i>${label}</li>`).join('')}<li><i data-shade="none"></i>No data</li>`;
    drawTable();
  };

  const remember = () => {
    const query = new URLSearchParams({ show: indicator.key, ...(region && { region }) });
    history.replaceState(null, '', `#/?${query}`);
  };

  $('.controls').addEventListener('change', ({ target }) => {
    if (target.name === 'show') { indicator = indicatorByKey[target.value]; sort = { by: 'value', down: true }; }
    else region = target.value;
    remember();
    draw();
  });
  $('.controls').addEventListener('submit', (event) => event.preventDefault());

  $('table').addEventListener('click', ({ target }) => {
    const by = target.closest('[data-sort]')?.dataset.sort;
    if (!by) return;
    sort = { by, down: sort.by === by ? !sort.down : by === 'value' || by === 'change' };
    drawTable();
    $(`[data-sort="${by}"]`).focus();
  });

  $('[data-download]').addEventListener('click', () => {
    const unit = indicator.unit ? ` (${indicator.unit})` : '';
    downloadCsv(`geondc-${indicator.key}.csv`, [
      ['Country', 'Code', 'African Union region', `${indicator.label}${unit}`, 'Year', ...(hasChange(indicator) ? [CHANGE_LABEL] : []), 'Source'],
      ...rows.map(({ name, code, region: home, now }) => [
        name, code, home, now?.date ?? now?.value, now?.year ?? now?.date?.slice(0, 4) ?? store.air?.until,
        ...(hasChange(indicator) ? [now ? changeText(indicator, now) : ''] : []), sourceOf(indicator),
      ]),
    ]);
  });

  /* Pointing at a country names it, and marks its row and shape together */
  const map = $('.map');
  const tip = map.querySelector('.tip');
  const mark = (code) => {
    main.querySelectorAll('.is-marked').forEach((element) => element.classList.remove('is-marked'));
    if (code) main.querySelectorAll(`[data-code="${code}"]`).forEach((element) => element.classList.add('is-marked'));
  };
  $('.compare').addEventListener('pointerover', ({ target, clientX, clientY }) => {
    const code = target.closest('[data-code]')?.dataset.code;
    mark(code);
    const row = rows.find((item) => item.code === code);
    tip.hidden = !row || !map.contains(target);
    if (tip.hidden) return;
    const value = !row.now ? 'No data' : row.now.date ? `Submitted ${date(row.now.date)}` : `${number(row.now.value)} ${indicator.unit}`;
    tip.innerHTML = `<strong>${esc(row.name)}</strong><br>${esc(value)}`;
    const box = map.getBoundingClientRect();
    tip.style.left = `${Math.min(Math.max(clientX - box.left, tip.offsetWidth / 2), box.width - tip.offsetWidth / 2)}px`;
    tip.style.top = `${clientY - box.top}px`;
  });
  $('.compare').addEventListener('pointerleave', () => { mark(); tip.hidden = true; });

  onUpdate((next) => {
    // Redraw the table only when its figures change, so that keyboard focus stays in place
    const isShown = indicator.kind === 'air' || next.worldBank !== store.worldBank;
    store = next;
    drawStatus();
    if (isShown) draw();
  });
  drawStatus();
  draw();
}
