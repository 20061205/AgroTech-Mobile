/** Money in major units, e.g. formatMoney(1250.5) → "LKR 1,250.50". */
export function formatMoney(amount: number, currency = 'LKR') {
  const fractionDigits = Number.isInteger(amount) ? 0 : 2;
  return currency + ' ' + amount.toLocaleString('en-US', { minimumFractionDigits: fractionDigits, maximumFractionDigits: 2 });
}

/** Money stored as integer minor units (cents), as the API returns for orders. */
export const formatMinor = (minor: number, currency = 'LKR') => formatMoney(minor / 100, currency);

/** Quantity without trailing zeros, e.g. 2.50 → "2.5". */
export const formatQuantity = (value: number) => String(Math.round(value * 100) / 100);

/** Short relative age, e.g. "Today", "Yesterday", "5 days ago", or a date for older items. */
export function timeAgo(value?: string | null, now = new Date()) {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  const days = Math.floor((now.getTime() - date.getTime()) / 86_400_000);
  if (days <= 0) return 'Today';
  if (days === 1) return 'Yesterday';
  if (days < 30) return days + ' days ago';
  return date.toLocaleDateString();
}
