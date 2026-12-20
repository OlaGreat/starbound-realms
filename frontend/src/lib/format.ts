import i18n from '../i18n';

function activeLocale(locale?: string): string {
  return locale || i18n.resolvedLanguage || i18n.language || 'en';
}

/** Formats a number using the active i18n locale (falling back to 'en'). */
export function formatNumber(
  value: number,
  options?: Intl.NumberFormatOptions,
  locale?: string,
): string {
  return new Intl.NumberFormat(activeLocale(locale), options).format(value);
}

/** Formats a date or timestamp using the active i18n locale (falling back to 'en'). */
export function formatDate(
  timestamp: string | Date | number,
  options?: Intl.DateTimeFormatOptions,
  locale?: string,
): string {
  const date = timestamp instanceof Date ? timestamp : new Date(timestamp);
  if (Number.isNaN(date.getTime())) return 'unknown';
  return new Intl.DateTimeFormat(activeLocale(locale), options).format(date);
}

/** Shortens a Stellar address to its first 6 and last 4 characters. */
export function truncateAddress(address: string): string {
  if (address.length <= 10) {
    return address;
  }
  return `${address.slice(0, 6)}...${address.slice(-4)}`;
}

/**
 * Formats a timestamp as a short "time ago" label (e.g. "just now", "5m ago",
 * "3h ago", "2d ago"). Future timestamps — clock skew between the browser and
 * the backend — are treated as "just now".
 */
export function formatTimeAgo(timestamp: string | Date, now: Date = new Date()): string {
  const then = typeof timestamp === 'string' ? new Date(timestamp) : timestamp;
  const seconds = Math.floor((now.getTime() - then.getTime()) / 1000);
  if (Number.isNaN(seconds)) return 'unknown';
  if (seconds < 60) return 'just now';
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  return `${Math.floor(hours / 24)}d ago`;
}
