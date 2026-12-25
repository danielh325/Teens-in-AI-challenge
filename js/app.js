import { COUNTRIES, byCode } from './countries.js';
import { fetchAirNow, fetchWorldBank, fetchWorldBankRelease } from './sources.js';
import { renderCountry } from './country.js';
import { renderMethods } from './methods.js';
import { renderOverview } from './overview.js';

const main = document.getElementById('main');
const codes = COUNTRIES.map((country) => country.code);

const readJson = async (path) => {
  const response = await fetch(path);
  if (!response.ok) throw new Error(`${path} answered ${response.status}`);
  return response.json();
};

// Views read this object and redraw when a live answer arrives.
// status: 'checking' | 'live' | 'saved'
const listeners = new Set();
let store = null;
const update = (changes) => {
  store = { ...store, ...changes };
  listeners.forEach((listener) => listener(store));
};

async function refreshWorldBank() {
  try {
    const release = await fetchWorldBankRelease();
    const worldBank = release > store.worldBank.updated ? await fetchWorldBank(codes) : store.worldBank;
    update({ worldBank, status: { ...store.status, worldBank: 'live' } });
  } catch (error) {
    console.warn('World Bank:', error);
    update({ status: { ...store.status, worldBank: 'saved' } });
  }
}

// Open-Meteo counts each capital against a per-minute limit, so ask once, and only for the overview
let isAskingAir = false;
async function refreshAir() {
  if (store.air || isAskingAir) return;
  isAskingAir = true;
  try {
    update({ air: await fetchAirNow(COUNTRIES), status: { ...store.status, air: 'live' } });
  } catch (error) {
    console.warn('Air quality:', error);
    update({ status: { ...store.status, air: 'failed' } });
  } finally {
    isAskingAir = false;
  }
}

function route(isFirst) {
  // In-page links such as the skip link are not routes
  if (location.hash && !location.hash.startsWith('#/')) return;
  const [path, query] = location.hash.slice(2).split('?');
  const [page, code] = path.split('/');
  listeners.clear();
  const context = { main, store, params: new URLSearchParams(query), onUpdate: (listener) => listeners.add(listener) };
  let current = '#/';
  if (page === 'country' && byCode[code]) renderCountry({ ...context, country: byCode[code] });
  else if (page === 'methods') { renderMethods(context); current = '#/methods'; }
  else {
    renderOverview(context);
    refreshAir();
  }
  document.querySelectorAll('.masthead nav a').forEach((link) => {
    if (link.getAttribute('href') === current) link.setAttribute('aria-current', page === 'country' ? 'true' : 'page');
    else link.removeAttribute('aria-current');
  });
  if (isFirst) return;
  scrollTo(0, 0);
  main.querySelector('h1').focus({ preventScroll: true });
}

try {
  const [snapshot, map] = await Promise.all([readJson('data/snapshot.json'), readJson('data/map.json')]);
  store = { ...snapshot, map, air: null, status: { worldBank: 'checking', air: 'checking' } };
  route(true);
  addEventListener('hashchange', () => route(false));
  refreshWorldBank();
} catch (error) {
  console.error(error);
  main.innerHTML = '<h1>Figures could not be loaded</h1><p>Check your connection, then <a href="">try again</a>.</p>';
}
