import { describe, expect, it } from 'vitest';
import { ADMIN_PATH } from './adminPage';

// `next` after login: only panel pages, never another site.
describe('ADMIN_PATH', () => {
  it.each([
    '/admin',
    '/admin/cassetica',
    '/admin/cassetica/canjear?q=CASS-AB12CD',
    '/admin/cassetica/registros?estado=canjeado',
    '/admin/cassetica/registros/12',
  ])('accepts %s', (path) => {
    expect(ADMIN_PATH.test(path)).toBe(true);
  });

  it.each([
    'https://evil.com',
    '//evil.com',
    '/evil',
    '/administrator',
    '/admin@evil.com',
    '/admin\\@evil.com',
    'javascript:alert(1)',
    '',
  ])('rejects %s', (path) => {
    expect(ADMIN_PATH.test(path)).toBe(false);
  });
});
