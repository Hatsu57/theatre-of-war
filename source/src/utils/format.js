// Dates are stored as ISO strings ("0378-08-09"). Years are always AD in this dataset;
// negative years ("-0044-03-15") would be formatted as BC by the same helpers.
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

export function parseISO(iso) {
  if (!iso) return null;
  const neg = iso.startsWith('-');
  const [y, m = '1', d = '1'] = (neg ? iso.slice(1) : iso).split('-');
  return { year: (neg ? -1 : 1) * parseInt(y, 10), month: parseInt(m, 10), day: parseInt(d, 10) };
}
export function fracYear(iso) {
  const p = parseISO(iso);
  if (!p) return null;
  return p.year + ((p.month - 1) * 30.4 + (p.day - 1)) / 365;
}
function yearLabel(y) {
  if (y < 0) return `${-y} BC`;
  return y < 1000 ? `${y} AD` : `${y}`;
}
export function formatDate(iso, precision = 'day') {
  const p = parseISO(iso);
  if (!p) return '';
  if (precision === 'year') return yearLabel(p.year);
  if (precision === 'month') return `${MONTHS[p.month - 1]} ${yearLabel(p.year)}`;
  return `${p.day} ${MONTHS[p.month - 1]} ${yearLabel(p.year)}`;
}
export function formatRange(start, end, precision = 'day') {
  if (!end || end === start) return formatDate(start, precision);
  const a = parseISO(start), b = parseISO(end);
  if (precision === 'year') return a.year === b.year ? yearLabel(a.year) : `${yearLabel(a.year)}–${yearLabel(b.year)}`;
  if (a.year === b.year && a.month === b.month && precision === 'day') return `${a.day}–${b.day} ${MONTHS[a.month - 1]} ${yearLabel(a.year)}`;
  if (a.year === b.year) return `${formatDate(start, precision).replace(' ' + yearLabel(a.year), '')} – ${formatDate(end, precision)}`;
  return `${formatDate(start, precision)} – ${formatDate(end, precision)}`;
}
export function fmtNum(n) {
  if (n == null) return '?';
  if (n >= 1e6) return `${(n / 1e6).toFixed(n % 1e6 === 0 ? 0 : 1)}M`;
  if (n >= 1e4) return `${Math.round(n / 1e3)}k`;
  return n.toLocaleString('en-US');
}
export function fmtRange(r) {
  if (!r) return 'Unknown';
  const [a, b] = r;
  if (a == null && b == null) return 'Unknown';
  if (a === b || b == null) return fmtNum(a);
  return `${fmtNum(a)}–${fmtNum(b)}`;
}
export function mid(r) {
  if (!r) return 0;
  const [a, b] = r;
  if (a == null) return b || 0;
  if (b == null) return a;
  return (a + b) / 2;
}
