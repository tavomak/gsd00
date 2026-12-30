import { useEffect, useRef } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/router';
import PropTypes from 'prop-types';
import useTranslation from 'next-translate/useTranslation';
import {
  FaArrowLeft,
  FaArrowUpRightFromSquare,
  FaBars,
  FaChartSimple,
  FaGift,
  FaQrcode,
  FaRightFromBracket,
  FaStore,
  FaUserShield,
  FaUsers,
  FaXmark,
} from 'react-icons/fa6';
import Layout from '@/components/Templates/Layout';
import { LINK_BTN } from '@/components/Atoms/AdminUi';

// Panel sections, grouped by project. Next project (e.g. En todas las canchas) = new group.
const NAV = [
  [
    'project_cassetica',
    [
      ['/admin/cassetica', 'nav_summary', FaChartSimple],
      ['/admin/cassetica/canjear', 'nav_redeem', FaQrcode],
      ['/admin/cassetica/registros', 'nav_registrations', FaUsers],
      ['/admin/cassetica/beneficios', 'nav_benefits', FaGift],
    ],
  ],
  [
    'nav_settings',
    [
      ['/admin/accesos', 'nav_access', FaUserShield],
      ['/admin/tiendas', 'nav_stores', FaStore],
    ],
  ],
];

// Panel is shared across 83s / GSD00 projects, so it carries both brands.
export const Brands = ({ className = '', compact = false }) => {
  const { t } = useTranslation('admin');
  return (
    <div
      role="img"
      aria-label={t('brands_alt')}
      className={`flex items-center gap-4 ${className}`}
    >
      <Image
        src="/isotipoweb-83s.svg"
        alt=""
        width={221}
        height={106}
        className={`w-auto ${compact ? 'h-7' : 'h-10'}`}
        priority
      />
      <span
        aria-hidden="true"
        className={`w-px bg-white/20 ${compact ? 'h-5' : 'h-8'}`}
      />
      <Image
        src="/horizontal-logo.png"
        alt=""
        width={220}
        height={60}
        className={`w-auto invert ${compact ? 'h-4' : 'h-6'}`}
        priority
      />
    </div>
  );
};

Brands.propTypes = { className: PropTypes.string, compact: PropTypes.bool };

const Logout = ({ className = '' }) => {
  const { t, lang } = useTranslation('admin');
  return (
    <form
      method="post"
      action={`/api/cassetica/admin/login?logout=1&l=${lang}`}
    >
      <button
        type="submit"
        className={`inline-flex items-center gap-2 px-4 text-xs uppercase border rounded-full min-h-11 border-white/30 hover:border-primary-color hover:text-primary-color ${className}`}
      >
        <FaRightFromBracket aria-hidden="true" />
        {t('logout')}
      </button>
    </form>
  );
};

Logout.propTypes = { className: PropTypes.string };

const Nav = ({ admin }) => {
  const { t } = useTranslation('admin');
  const router = useRouter();
  const path = router.asPath.split('?')[0];
  const active = (href) =>
    href === '/admin/cassetica'
      ? path === href
      : path === href || path.startsWith(`${href}/`);
  return (
    <nav aria-label={t('menu')} className="flex flex-col h-full">
      <Link href="/admin" className="px-5 py-6">
        <Brands compact />
      </Link>
      <div className="flex-1 px-3 space-y-6 overflow-y-auto">
        {NAV.map(([group, items]) => (
          <div key={group} role="group" aria-labelledby={`nav-${group}`}>
            <p
              id={`nav-${group}`}
              className="px-3 mb-2 text-xs font-bold uppercase text-white/60"
            >
              {t(group)}
            </p>
            <ul className="space-y-1">
              {items.map(([href, label, Icon]) => (
                <li key={href}>
                  <Link
                    href={href}
                    aria-current={active(href) ? 'page' : undefined}
                    className={`flex items-center gap-3 px-3 text-sm rounded-lg min-h-11 ${
                      active(href)
                        ? 'bg-primary-color text-black font-bold'
                        : 'hover:bg-white/10'
                    }`}
                  >
                    <Icon aria-hidden="true" className="shrink-0" />
                    {t(label)}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <div className="p-4 space-y-3 border-t border-white/15">
        <a
          href="/"
          target="_blank"
          rel="noreferrer"
          className={`${LINK_BTN} gap-2`}
        >
          <FaArrowUpRightFromSquare aria-hidden="true" />
          {t('view_site')}
        </a>
        <p className="text-xs truncate text-white/60" title={admin.email}>
          {admin.email} · {t('role_super')}
        </p>
        <Logout className="w-full justify-center" />
      </div>
    </nav>
  );
};

Nav.propTypes = {
  admin: PropTypes.shape({ email: PropTypes.string }).isRequired,
};

// Shell of every /admin page. Super admins get the sidebar (a drawer on mobile); store staff
// only use "Canjear", so they get a plain header instead.
// back: [href, label] for a detail page; actions: buttons next to the title.
const AdminLayout = ({ admin, title, back, actions, loadError, children }) => {
  const { t } = useTranslation('admin');
  const router = useRouter();
  const drawer = useRef(null);
  const isSuper = admin?.role === 'super';

  // Close the mobile drawer once a link in it navigates.
  useEffect(() => {
    drawer.current?.close();
  }, [router.asPath]);

  return (
    <Layout title={title} noindex noChrome>
      <div className="flex w-full admin min-h-dvh">
        {isSuper && (
          <aside className="sticky top-0 hidden w-64 h-dvh border-r shrink-0 md:block border-white/15">
            <Nav admin={admin} />
          </aside>
        )}
        <div className="flex-1 min-w-0">
          <header className="sticky top-0 z-10 flex items-center gap-3 px-4 border-b min-h-16 bg-[#0d0d0d]/95 backdrop-blur border-white/15">
            {isSuper && (
              <button
                type="button"
                aria-label={t('menu')}
                onClick={() => drawer.current?.showModal()}
                className="grid border rounded-full w-11 h-11 place-items-center border-white/30 md:hidden"
              >
                <FaBars aria-hidden="true" />
              </button>
            )}
            {(!isSuper || !back) && (
              <Link href="/admin" className={isSuper ? 'md:hidden' : ''}>
                <Brands compact />
              </Link>
            )}
            {back && (
              <Link href={back[0]} className={`${LINK_BTN} gap-2`}>
                <FaArrowLeft aria-hidden="true" />
                {back[1]}
              </Link>
            )}
            {!isSuper && admin && (
              <div className="flex items-center gap-3 ml-auto">
                <span className="hidden text-xs sm:inline text-white/70">
                  {admin.store_name}
                </span>
                <Logout />
              </div>
            )}
          </header>
          <div className="w-full max-w-6xl px-4 py-6 mx-auto md:px-8 md:py-10">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
              <h2 className="text-2xl font-bold uppercase md:text-4xl [overflow-wrap:anywhere]">
                {title}
              </h2>
              {actions}
            </div>
            {loadError ? (
              <p role="alert" className="text-red-300">
                {t('error_server')}
              </p>
            ) : (
              children
            )}
          </div>
        </div>
      </div>
      {isSuper && (
        // eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-noninteractive-element-interactions
        <dialog
          ref={drawer}
          aria-label={t('menu')}
          onClick={(e) => e.target === drawer.current && drawer.current.close()}
          className="admin m-0 h-dvh max-h-dvh w-72 max-w-[85vw] p-0 text-white border-r bg-[#0d0d0d] border-white/15 backdrop:bg-black/70"
        >
          <button
            type="button"
            aria-label={t('close')}
            onClick={() => drawer.current?.close()}
            className="absolute grid border rounded-full right-3 top-5 w-11 h-11 place-items-center border-white/30"
          >
            <FaXmark aria-hidden="true" />
          </button>
          <Nav admin={admin} />
        </dialog>
      )}
    </Layout>
  );
};

AdminLayout.propTypes = {
  admin: PropTypes.shape({
    email: PropTypes.string,
    role: PropTypes.string,
    store_name: PropTypes.string,
  }),
  title: PropTypes.string.isRequired,
  back: PropTypes.arrayOf(PropTypes.string),
  actions: PropTypes.node,
  loadError: PropTypes.bool,
  children: PropTypes.node,
};

export default AdminLayout;
