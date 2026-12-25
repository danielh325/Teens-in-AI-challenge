import { esc, number, plain } from './format.js';

const HEIGHT = 220;
const PAD = { top: 14, right: 14, bottom: 26, left: 48 };

function ticksFor(low, high) {
  const rough = (high - low) / 4 || 1;
  const power = 10 ** Math.floor(Math.log10(rough));
  const step = [1, 2, 2.5, 5, 10].map((n) => n * power).find((n) => n >= rough);
  const ticks = [];
  for (let tick = Math.floor(low / step) * step; tick < high + step; tick += step) ticks.push(Number(tick.toPrecision(12)));
  return ticks;
}

// One series over time: points are [{ label, value }], with an optional guideline { value, label }.
export function lineChart(host, { points, unit, name, guideline }) {
  const known = points.map((point, i) => ({ ...point, i })).filter((point) => point.value !== null);
  if (known.length < 2) {
    host.innerHTML = '<p class="empty">No figures published for this country.</p>';
    return;
  }
  const values = known.map((point) => point.value).concat(guideline?.value ?? []);
  const ticks = ticksFor(Math.min(0, ...values), Math.max(...values));
  const [low, high] = [ticks[0], ticks.at(-1)];
  host.innerHTML = `${guideline ? `<p class="key">${esc(guideline.label)}</p>` : ''}<div class="plot"><div class="canvas"></div><div class="tip" hidden></div></div>`;
  const plot = host.querySelector('.canvas');
  const tip = host.querySelector('.tip');

  const draw = () => {
    const width = plot.clientWidth;
    if (!width) return;
    const x = (i) => PAD.left + (i / (points.length - 1)) * (width - PAD.left - PAD.right);
    const y = (value) => PAD.top + (1 - (value - low) / (high - low)) * (HEIGHT - PAD.top - PAD.bottom);
    const every = Math.ceil(points.length / Math.max(2, Math.floor((width - PAD.left) / 72)));
    const line = known.map((point, n) => `${n && known[n - 1].i === point.i - 1 ? 'L' : 'M'}${x(point.i).toFixed(1)} ${y(point.value).toFixed(1)}`).join('');
    const end = known.at(-1);
    plot.innerHTML = `
      <svg viewBox="0 0 ${width} ${HEIGHT}" width="${width}" height="${HEIGHT}" role="img" aria-label="${esc(`${name}: ${number(known[0].value)} ${unit} in ${known[0].label}, ${number(end.value)} ${unit} in ${end.label}`)}">
        ${ticks.map((tick) => `<line class="${tick === 0 ? 'axis' : 'grid'}" x1="${PAD.left}" x2="${width - PAD.right}" y1="${y(tick)}" y2="${y(tick)}"/><text x="${PAD.left - 8}" y="${y(tick) + 4}" text-anchor="end">${plain(tick)}</text>`).join('')}
        ${points.map((point, i) => ((points.length - 1 - i) % every ? '' : `<text x="${x(i)}" y="${HEIGHT - 6}" text-anchor="${i ? (i === points.length - 1 ? 'end' : 'middle') : 'start'}">${esc(point.label)}</text>`)).join('')}
        ${guideline ? `<line class="guideline" x1="${PAD.left}" x2="${width - PAD.right}" y1="${y(guideline.value)}" y2="${y(guideline.value)}"/>` : ''}
        <path class="series" d="${line}"/>
        <circle class="end" cx="${x(end.i)}" cy="${y(end.value)}" r="4.5"/>
        <g class="cursor" hidden=""><line y1="${PAD.top}" y2="${HEIGHT - PAD.bottom}"/><circle r="4.5"/></g>
      </svg>`;
    const cursor = plot.querySelector('.cursor');
    const hide = () => { cursor.setAttribute('hidden', ''); tip.hidden = true; };
    plot.onpointerleave = hide;
    plot.onpointermove = (event) => {
      const at = event.clientX - plot.getBoundingClientRect().left;
      const near = known.reduce((best, point) => (Math.abs(x(point.i) - at) < Math.abs(x(best.i) - at) ? point : best));
      cursor.removeAttribute('hidden');
      cursor.firstElementChild.setAttribute('transform', `translate(${x(near.i)})`);
      cursor.lastElementChild.setAttribute('transform', `translate(${x(near.i)} ${y(near.value)})`);
      tip.hidden = false;
      tip.innerHTML = `<strong>${number(near.value)}</strong> ${esc(unit)}<br>${esc(near.label)}`;
      tip.style.left = `${Math.min(Math.max(x(near.i), tip.offsetWidth / 2), width - tip.offsetWidth / 2)}px`;
      tip.style.top = `${y(near.value)}px`;
    };
  };
  new ResizeObserver(draw).observe(plot);
}
