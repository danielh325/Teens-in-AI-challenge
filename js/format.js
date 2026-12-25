const entities = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const esc = (text) => String(text).replace(/[&<>"']/g, (character) => entities[character]);

// About three figures, with the zeros kept so that a column lines up
export const number = (value) => {
  const size = Math.abs(value);
  if (value > 0 && value < 0.005) return '<0.01';
  const digits = size >= 100 ? 0 : size >= 10 ? 1 : 2;
  return value.toLocaleString('en-GB', { minimumFractionDigits: digits, maximumFractionDigits: digits, signDisplay: 'negative' }).replace('-', '−');
};

export const plain = (value) => value.toLocaleString('en-GB').replace('-', '−');

export const signed = (value, digits = 1) =>
  value.toLocaleString('en-GB', { maximumFractionDigits: digits, signDisplay: 'exceptZero' }).replace('-', '−');

export const date = (iso) =>
  new Date(`${iso.slice(0, 10)}T00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });

export function downloadCsv(name, rows) {
  // Spreadsheets read only a plain hyphen as a minus sign
  const cell = (value) => `"${String(value ?? '').replaceAll('−', '-').replaceAll('"', '""')}"`;
  // The leading mark tells Excel the file is UTF-8
  const text = `\uFEFF${rows.map((row) => row.map(cell).join(',')).join('\r\n')}\r\n`;
  const link = Object.assign(document.createElement('a'), { href: URL.createObjectURL(new Blob([text], { type: 'text/csv' })), download: name });
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}
