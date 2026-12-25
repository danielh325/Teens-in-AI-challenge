import { INDICATORS, hasChange } from './indicators.js';
import { WHO_24H, WORLD_BANK } from './sources.js';
import { date } from './format.js';

export function renderMethods({ main, store }) {
  document.title = 'Data and methods | GeoNDC Monitor';
  main.innerHTML = `
    <div class="intro">
      <h1 tabindex="-1">Data and methods</h1>
      <p class="lead">Every figure on this site comes from a public source and is shown as published. The site does not score countries or estimate missing values.</p>
    </div>
    <section class="prose">
      <h2>Where the data comes from</h2>
      <h3>World Bank</h3>
      <p>Yearly figures on emissions, energy, forests and air. The site keeps a copy of the release of ${date(store.worldBank.updated)} and checks for a newer one on each visit. Country pages ask the World Bank directly.</p>
      <h3>Climate Watch</h3>
      <p>Nationally Determined Contributions (NDCs), the climate pledges that countries make under the Paris Agreement. The overview uses a copy from ${date(store.saved)}. Country pages ask Climate Watch directly. For legal use, check the original in the <a href="https://unfccc.int/NDCREG">UN registry of pledges</a>.</p>
      <h3>Copernicus Atmosphere Monitoring Service, through Open-Meteo</h3>
      <p>Hourly air quality at each capital, fetched live. The values come from a computer model with grid squares about 45 km wide, so they can miss local hot spots and do not replace a monitoring station.</p>
    </section>
    <section>
      <h2>World Bank indicators</h2>
      <div class="scroll" role="region" aria-label="World Bank indicators" tabindex="0"><table>
        <thead><tr><th scope="col">Indicator</th><th scope="col">Unit</th><th scope="col">What it covers</th><th scope="col">Code</th></tr></thead>
        <tbody>${INDICATORS.filter(hasChange).map(({ key, label, unit, note }) => `<tr><th scope="row">${label}</th><td>${unit}</td><td>${note}</td><td><a href="https://data.worldbank.org/indicator/${WORLD_BANK[key]}">${WORLD_BANK[key]}</a></td></tr>`).join('')}</tbody>
      </table></div>
    </section>
    <section class="prose">
      <h2>How to read the figures</h2>
      <ul>
        <li>Mt CO₂e means million tonnes of greenhouse gases, converted to the amount of CO₂ with the same warming effect.</li>
        <li>Map shades split countries into five groups of about the same size. Live air quality uses fixed steps instead.</li>
        <li>Changes are measured from 2015, the year of the Paris Agreement. They are left blank where the 2015 figure was close to zero or below it.</li>
        <li>The WHO guidelines for a 24-hour mean are ${WHO_24H.pm25} µg/m³ for fine particles and ${WHO_24H.no2} µg/m³ for nitrogen dioxide (2021).</li>
        <li>The World Bank publishes no separate emissions for South Sudan.</li>
      </ul>
      <h2>Regions and borders</h2>
      <p>Countries follow the five African Union regions. Borders come from Natural Earth and do not express a position on the status of any territory. Western Sahara is drawn without figures because none of the sources reports it.</p>
      <h2>About this project</h2>
      <p>GeoNDC Monitor began as an entry for the Teens in AI challenge. Earlier versions showed simulated scores, which have been removed. A separate <a href="https://github.com/danielh325/Teens-in-AI-challenge/blob/main/train_anomaly_model.py">experiment with flagging unusual pollution</a> is in the source code and does not feed this site.</p>
    </section>`;
}
