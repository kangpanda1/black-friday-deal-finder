// Formatters. Money keeps cents only when a price has them, times are the UTC clock the price was read at, and every
// string that came out of the catalogue is escaped here before it is joined into markup.

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

const ENTITIES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

/** "$1,297.99", "$89" — a whole-dollar price is printed without ".00". */
export function money(value) {
  const amount = Math.round(value * 100) / 100;
  return Number.isInteger(amount) ? `$${amount.toLocaleString('en-US')}` : `$${amount.toFixed(2)}`;
}

/** A discount as a whole percent: 55%. */
export function pct(value) {
  return `${Math.round(value)}%`;
}

/** "16:04 UTC" from "2026-11-28T16:04:31Z". */
export function clock(iso) {
  return `${iso.slice(11, 16)} UTC`;
}

/** "28 Nov" from "2026-11-28T16:04:31Z". */
export function dayLabel(iso) {
  return `${Number(iso.slice(8, 10))} ${MONTHS[Number(iso.slice(5, 7)) - 1]}`;
}

/** "28 Nov 2026, 16:04 UTC". */
export function stamp(iso) {
  return `${dayLabel(iso)} ${iso.slice(0, 4)}, ${clock(iso)}`;
}

/** The only way catalogue text reaches innerHTML. */
export function esc(value) {
  return String(value).replace(/[&<>"']/g, (ch) => ENTITIES[ch]);
}

/** 1 -> "1st", 2 -> "2nd", 13 -> "13th", 22 -> "22nd". */
export function ordinal(n) {
  const rest = n % 100;
  if (rest >= 11 && rest <= 13) return `${n}th`;
  return `${n}${{ 1: 'st', 2: 'nd', 3: 'rd' }[n % 10] || 'th'}`;
}

/** 1 -> "1 deal", 3 -> "3 deals". */
export function deals(n) {
  return `${n} ${n === 1 ? 'deal' : 'deals'}`;
}
