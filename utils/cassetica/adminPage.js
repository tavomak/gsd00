import { getSiteConfig } from '@/config/sites';
import { getAdmin } from '@/utils/cassetica/session';
import { localePrefix } from '@/utils/cassetica/helpers';

// Only /admin/... paths, so a login link can't send anyone off-site.
export const ADMIN_PATH = /^\/admin(\/[\w/-]*)?(\?[\w=&%.-]*)?$/;

// getServerSideProps for /admin pages. No session → login, coming back here afterwards;
// store staff on a super-only page → their home. load(ctx, admin) returns the page's props
// (or { notFound: true }); a failed load renders the page shell with an error instead of a 500.
export const adminPage =
  (load, { superOnly = false } = {}) =>
  async (ctx) => {
    const { req, res, params, locale, resolvedUrl } = ctx;
    res.setHeader('Cache-Control', 'private, no-store');
    const prefix = localePrefix(locale);
    const siteKey = getSiteConfig(params.site).key;
    let admin;
    try {
      admin = await getAdmin(req);
    } catch (error) {
      console.error('Admin session failed', error);
      return { props: { siteKey, admin: null, loadError: true } };
    }
    if (!admin) {
      // resolvedUrl is the rewritten page path (/83s/admin/...): back to the public one.
      const path = resolvedUrl.replace(new RegExp(`^/${params.site}(?=/)`), '');
      const next = ADMIN_PATH.test(path)
        ? `?next=${encodeURIComponent(path)}`
        : '';
      return {
        redirect: { destination: `${prefix}/admin${next}`, permanent: false },
      };
    }
    if (superOnly && admin.role !== 'super')
      return { redirect: { destination: `${prefix}/admin`, permanent: false } };
    try {
      const data = (await load?.(ctx, admin)) || {};
      if (data.notFound) return { notFound: true };
      // JSON round-trip turns Dates into strings for Next's props serializer.
      return { props: JSON.parse(JSON.stringify({ siteKey, admin, ...data })) };
    } catch (error) {
      console.error('Admin page failed', error);
      return { props: { siteKey, admin, loadError: true } };
    }
  };

// Where each role starts.
export const adminHome = (admin) =>
  admin.role === 'super' ? '/admin/cassetica' : '/admin/cassetica/canjear';
