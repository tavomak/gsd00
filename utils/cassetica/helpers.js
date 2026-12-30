import { siteFromHost, getSiteConfig } from '@/config/sites';

// Shape of a discount code (CASS-XXXXXX, PRUEBA-01…), for anything taken from a URL/body.
export const CODE_RE = /^[A-Z0-9-]{4,20}$/;

// discount_unit is '%' or an ISO currency code (open question in the spec).
export function formatDiscount(value, unit, locale = 'es') {
  const amount = Number(value);
  if (unit === '%') return `${amount}%`;
  return new Intl.NumberFormat(locale, {
    style: 'currency',
    currency: unit,
  }).format(amount);
}

// Path prefix for a locale on a site whose default locale has no prefix.
export const localePrefix = (locale) =>
  locale && locale !== 'es' ? `/${locale}` : '';

// Origin for links in emails. Production only trusts configured domains (no Host-header
// injection into magic links); local and preview use the request host.
export function siteOrigin(req) {
  const host = req.headers.host || '';
  if (process.env.VERCEL_ENV === 'production')
    return `https://${getSiteConfig(siteFromHost(host)).domain}`;
  const proto = req.headers['x-forwarded-proto'] || 'http';
  return `${proto}://${host}`;
}
