import { describe, it, expect, afterEach } from 'vitest';
import i18n from '../i18n';
import { formatDate, formatNumber, formatTimeAgo, truncateAddress } from './format';

describe('truncateAddress', () => {
  it('shows the first 6 and last 4 characters, joined by an ellipsis', () => {
    expect(truncateAddress('GABCDEFGHIJKLMNOPQRSTUVWXYZ1234567890ABCDEFGHIJKLMNOPQR'))
      .toBe('GABCDE...OPQR');
  });

  it('returns a short address unchanged rather than mangling it', () => {
    expect(truncateAddress('GSHORT')).toBe('GSHORT');
  });
});

describe('formatTimeAgo', () => {
  const now = new Date('2026-11-20T12:00:00.000Z');

  it('says "just now" for anything under a minute', () => {
    expect(formatTimeAgo('2026-11-20T11:59:30.000Z', now)).toBe('just now');
  });

  it('uses minutes, hours, then days', () => {
    expect(formatTimeAgo('2026-11-20T11:55:00.000Z', now)).toBe('5m ago');
    expect(formatTimeAgo('2026-11-20T09:00:00.000Z', now)).toBe('3h ago');
    expect(formatTimeAgo('2026-11-18T12:00:00.000Z', now)).toBe('2d ago');
  });

  it('treats a timestamp slightly in the future as "just now"', () => {
    expect(formatTimeAgo('2026-11-20T12:00:05.000Z', now)).toBe('just now');
  });

  it('returns "unknown" for an unparseable timestamp', () => {
    expect(formatTimeAgo('not a date', now)).toBe('unknown');
  });
});

describe('locale-aware formatNumber and formatDate', () => {
  afterEach(async () => {
    await i18n.changeLanguage('en');
  });

  it('adapts number formatting when switching between en and es locales', async () => {
    await i18n.changeLanguage('en');
    const enFormatted = formatNumber(1234.56);

    await i18n.changeLanguage('es');
    const esFormatted = formatNumber(1234.56);

    expect(enFormatted).toBe('1,234.56');
    expect(esFormatted).not.toBe(enFormatted);
    expect(esFormatted).toBe(new Intl.NumberFormat('es').format(1234.56));
  });

  it('adapts date formatting when switching between en and es locales', async () => {
    const sample = '2026-11-20T12:00:00.000Z';
    const opts: Intl.DateTimeFormatOptions = { month: 'long', day: 'numeric', timeZone: 'UTC' };

    await i18n.changeLanguage('en');
    const enDate = formatDate(sample, opts);

    await i18n.changeLanguage('es');
    const esDate = formatDate(sample, opts);

    expect(enDate).not.toBe(esDate);
    expect(esDate).toBe(new Intl.DateTimeFormat('es', opts).format(new Date(sample)));
  });

  it('falls back to English when no explicit or i18n locale is set', () => {
    const prevLang = i18n.language;
    const prevResolved = i18n.resolvedLanguage;
    i18n.language = '';
    i18n.resolvedLanguage = undefined;
    try {
      expect(formatNumber(1234.56)).toBe('1,234.56');
    } finally {
      i18n.language = prevLang;
      i18n.resolvedLanguage = prevResolved;
    }
  });
});
