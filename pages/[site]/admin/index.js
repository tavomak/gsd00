import { useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import { FaRegEnvelope, FaXmark } from 'react-icons/fa6';
import { useRouter } from 'next/router';
import PropTypes from 'prop-types';
import useTranslation from 'next-translate/useTranslation';
import { getSiteConfig } from '@/config/sites';
import sql from '@/utils/cassetica/db';
import { getAdmin } from '@/utils/cassetica/session';
import { formatDiscount } from '@/utils/cassetica/helpers';
import Layout from '@/components/Templates/Layout';
import Button from '@/components/Atoms/Button';
import { Badge, CARD, FIELD } from '@/components/Atoms/AdminUi';
import AdminDetailDialog from '@/components/Molecules/AdminDetailDialog';
import AdminAccess from '@/components/Molecules/AdminAccess';
import AdminCodes from '@/components/Molecules/AdminCodes';
import useNotify from '@/hooks/useNotify';

// Case- and accent-insensitive match on name, email and code (client-side: the pilot has ~50 rows).
// ponytail: plain filter; switch to TanStack Table if sorting/pagination over large lists is needed.
const normalize = (v) =>
  String(v || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
const matches = (row, query) => {
  const needle = normalize(query).trim();
  return (
    !needle ||
    [row.name, row.email, row.code].some((v) => normalize(v).includes(needle))
  );
};

async function loadPanel(admin, q) {
  const [stats] = await sql`
    select count(*)::int as total, count(user_id)::int as assigned, count(used_at)::int as used
    from codes`;
  const [found] = q
    ? await sql`
        select c.code, c.discount_value, c.discount_unit, c.used_at, c.used_store_id,
               s.name as store, u.id as user_id, u.name, u.email, u.phone,
               u.verified_at, u.marketing_consent_at
        from codes c
        left join users u on u.id = c.user_id
        left join stores s on s.id = c.used_store_id
        where c.code = ${q}`
    : [];
  const stores = await sql`select id, name, city from stores order by name`;
  if (admin.role !== 'super')
    return { stats, found, stores, rows: [], admins: [], pool: [] };
  const admins =
    await sql`select email, role, store_id from admins order by role = 'super' desc, email`;

  const rows = await sql`
    select u.id, u.name, u.email, u.phone, u.verified_at, u.marketing_consent_at,
           c.code, c.discount_value, c.discount_unit, c.used_at, c.used_store_id,
           s.name as store
    from users u
    left join codes c on c.user_id = u.id
    left join stores s on s.id = c.used_store_id
    order by u.created_at desc, u.id desc`;
  const pool = await sql`
    select c.code, c.discount_value, c.discount_unit, c.used_at, u.name, u.email
    from codes c left join users u on u.id = c.user_id
    order by c.id`;
  return { stats, found, stores, rows, admins, pool };
}

export async function getServerSideProps({ req, res, params, query }) {
  res.setHeader('Cache-Control', 'private, no-store');
  const siteKey = getSiteConfig(params.site).key;
  const q = String(query.q || '')
    .trim()
    .toUpperCase();
  try {
    const admin = await getAdmin(req);
    if (!admin)
      return {
        props: { siteKey, admin: null, error: query.error || null, q },
      };
    const data = await loadPanel(admin, q);
    // JSON round-trip turns Dates into strings for Next's props serializer.
    return {
      props: JSON.parse(
        JSON.stringify({
          siteKey,
          admin,
          q,
          ...data,
          found: data.found || null,
        })
      ),
    };
  } catch (error) {
    console.error('CASSÉTICA admin failed', error);
    return { props: { siteKey, admin: null, error: 'server' } };
  }
}

// Panel is shared across 83s / GSD00 projects, so it carries both brands.
const Brands = ({ className = '', compact = false }) => {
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
        className={`w-auto ${compact ? 'h-7 md:h-10' : 'h-10'}`}
        priority
      />
      <span
        aria-hidden="true"
        className={`w-px bg-white/20 ${compact ? 'h-5 md:h-8' : 'h-8'}`}
      />
      <Image
        src="/horizontal-logo.png"
        alt=""
        width={220}
        height={60}
        className={`w-auto invert ${compact ? 'h-4 md:h-6' : 'h-6'}`}
        priority
      />
    </div>
  );
};

Brands.propTypes = { className: PropTypes.string, compact: PropTypes.bool };

const Login = ({ error, q }) => {
  const { t, lang } = useTranslation('admin');
  const router = useRouter();
  const [notification] = useNotify();
  const [status, setStatus] = useState('idle'); // idle | sending | sent | verifying
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');

  // Server errors arrive as a prop: show once, clean the URL.
  useEffect(() => {
    if (!error) return;
    notification('error', t('error_server'), { toastId: `login-${error}` });
    router.replace('/admin', undefined, { shallow: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [error]);

  const post = (body) =>
    fetch('/api/cassetica/admin/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, locale: lang, ...body }),
    }).catch(() => null);

  const sendCode = async (e) => {
    e?.preventDefault();
    setStatus('sending');
    const res = await post({});
    setCode('');
    if (res?.ok) {
      setStatus('sent');
      return;
    }
    setStatus('idle');
    notification('error', t('error_server'));
  };

  const verify = async (e) => {
    e.preventDefault();
    setStatus('verifying');
    // q: back to the scanned code after login.
    const res = await post({ action: 'verify', code, q });
    const data = res ? await res.json().catch(() => ({})) : {};
    if (res?.ok) {
      window.location.assign(data.redirect); // full load: the page reads the new session cookie
      return;
    }
    setStatus('sent');
    notification(
      'error',
      t(
        ['code_invalid', 'code_expired'].includes(data.error)
          ? `err_${data.error}`
          : 'error_server'
      )
    );
  };

  const codeStep = status === 'sent' || status === 'verifying';

  return (
    <div className="flex flex-col items-center justify-center w-full min-h-screen px-6 py-12">
      <div className={`w-full max-w-sm text-center ${CARD}`}>
        <Brands className="justify-center mb-8" />
        {codeStep ? (
          <form onSubmit={verify} aria-live="polite">
            <FaRegEnvelope
              aria-hidden="true"
              className="mx-auto mb-4 text-4xl text-primary-color"
            />
            <h2 className="mb-3 text-2xl font-bold uppercase">
              {t('sent_title')}
            </h2>
            <p className="mb-2 text-sm text-white/80">
              {t('link_sent', { email })}
            </p>
            <p className="mb-6 text-xs text-white/50">{t('link_expires')}</p>
            <label htmlFor="admin-code" className="block mb-4 text-left">
              <span className="block mb-2 ml-5 text-xs font-bold uppercase text-primary-color">
                {t('code_label')}
              </span>
              <input
                id="admin-code"
                required
                autoComplete="one-time-code"
                inputMode="numeric"
                pattern="[0-9]{6}"
                maxLength={6}
                value={code}
                onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
                className={`w-full text-center text-2xl tracking-[0.5em] ${FIELD}`}
              />
            </label>
            <Button
              submit
              loading={status === 'verifying'}
              disabled={code.length !== 6}
              className="justify-center w-full mb-3 btn btn-primary active"
            >
              {t('verify_button')}
            </Button>
            <div className="flex justify-between gap-4 text-xs uppercase">
              <button
                type="button"
                onClick={() => sendCode()}
                className="underline hover:text-primary-color"
              >
                {t('resend_code')}
              </button>
              <button
                type="button"
                onClick={() => setStatus('idle')}
                className="underline hover:text-primary-color"
              >
                {t('use_other_email')}
              </button>
            </div>
          </form>
        ) : (
          <form onSubmit={sendCode}>
            <h2 className="mb-2 text-2xl font-bold uppercase">{t('title')}</h2>
            <p className="mb-6 text-sm text-white/70">{t('login_intro')}</p>
            <label htmlFor="admin-email" className="block mb-4 text-left">
              <span className="block mb-2 ml-5 text-xs font-bold uppercase text-primary-color">
                {t('email')}
              </span>
              <input
                id="admin-email"
                name="email"
                type="email"
                required
                autoComplete="email"
                inputMode="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className={`w-full ${FIELD}`}
              />
            </label>
            <Button
              submit
              loading={status === 'sending'}
              className="justify-center w-full btn btn-primary"
            >
              {status === 'sending' ? t('sending') : t('send_link')}
            </Button>
          </form>
        )}
      </div>
    </div>
  );
};

Login.propTypes = { error: PropTypes.string, q: PropTypes.string };

const Search = ({ q, found, query, onQueryChange, isSuper }) => {
  const { t } = useTranslation('admin');
  const inputRef = useRef(null);
  return (
    <section className={`${CARD} mb-8`}>
      <h2 className="mb-4 text-sm font-bold uppercase text-primary-color">
        {t('redeem_title')}
      </h2>
      <form method="get" className="flex gap-2">
        <label htmlFor="admin-q" className="sr-only">
          {t('search_label')}
        </label>
        <div className="relative flex-1 min-w-0">
          <input
            ref={inputRef}
            id="admin-q"
            name="q"
            value={query}
            onChange={(e) => onQueryChange(e.target.value)}
            placeholder={isSuper ? t('search_placeholder') : 'CASS-XXXXXX'}
            autoCapitalize={isSuper ? 'off' : 'characters'}
            autoComplete="off"
            className={`w-full pr-12 ${isSuper ? '' : 'uppercase'} ${FIELD}`}
          />
          {query && (
            <button
              type="button"
              aria-label={t('clear')}
              onClick={() => {
                onQueryChange('');
                inputRef.current?.focus();
              }}
              className="absolute grid w-8 h-8 -translate-y-1/2 rounded-full right-2 top-1/2 place-items-center text-white/60 hover:text-primary-color"
            >
              <FaXmark aria-hidden="true" />
            </button>
          )}
        </div>
        <Button submit className="btn btn-primary">
          {t('search_button')}
        </Button>
      </form>
      {q && !found && !isSuper && (
        <p role="alert" className="mt-4">
          {t('not_found')}
        </p>
      )}
    </section>
  );
};

Search.propTypes = {
  q: PropTypes.string,
  found: PropTypes.shape({}),
  query: PropTypes.string.isRequired,
  onQueryChange: PropTypes.func.isRequired,
  isSuper: PropTypes.bool.isRequired,
};

const Registrations = ({ rows, query, onOpen }) => {
  const { t, lang } = useTranslation('admin');
  const visible = rows.filter((r) => matches(r, query));
  // Whole row/card opens the detail dialog (keyboard: Enter / Space).
  const openProps = (r) => ({
    role: 'button',
    tabIndex: 0,
    'aria-label': t('open_detail', { name: r.name }),
    onClick: () => onOpen(r),
    onKeyDown: (e) => {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      e.preventDefault();
      onOpen(r);
    },
  });
  const yes = (v) => (v ? t('yes') : t('no'));
  return (
    <section>
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-sm font-bold uppercase text-primary-color">
          {t('registrations')} (
          {visible.length === rows.length
            ? rows.length
            : t('filtered_count', { n: visible.length, total: rows.length })}
          )
        </h2>
        {/* File download from an API route, not a page: <Link> would client-navigate. */}
        {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
        <a href="/api/cassetica/admin/export" className="btn btn-primary">
          {t('export')}
        </a>
      </div>
      {visible.length === 0 && (
        <p className={`${CARD} text-sm text-center text-white/60`}>
          {t('no_results', { query })}
        </p>
      )}
      <ul className="space-y-2 md:hidden">
        {visible.map((r) => (
          <li
            key={r.id}
            {...openProps(r)}
            className={`${CARD} !p-4 cursor-pointer hover:border-primary-color/60 focus:outline-none focus-visible:border-primary-color`}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="font-bold truncate">{r.name}</p>
                <p className="text-xs truncate text-white/60">{r.email}</p>
                <p className="text-xs text-white/60">{r.phone}</p>
              </div>
              <div className="text-right shrink-0">
                <p
                  className={`font-bold ${r.code ? 'text-primary-color' : 'text-white/40'}`}
                >
                  {r.code || '—'}
                </p>
                {r.code && (
                  <p className="text-xs">
                    {formatDiscount(r.discount_value, r.discount_unit, lang)}
                  </p>
                )}
              </div>
            </div>
            <div className="flex flex-wrap gap-1.5 mt-3">
              <Badge on={Boolean(r.verified_at)}>
                {t(r.verified_at ? 'badge_verified' : 'badge_unverified')}
              </Badge>
              {r.marketing_consent_at && <Badge on>{t('col_marketing')}</Badge>}
              {r.used_at && (
                <Badge on>
                  {t('badge_used', {
                    date: new Date(r.used_at).toLocaleDateString(lang),
                  })}
                </Badge>
              )}
            </div>
          </li>
        ))}
      </ul>
      <div
        className={`${visible.length ? 'md:block' : ''} hidden overflow-x-auto ${CARD} !p-0`}
      >
        <table className="w-full text-sm text-left whitespace-nowrap">
          <thead>
            <tr className="border-b border-primary-color">
              {[
                'name',
                'email',
                'phone',
                'verified',
                'marketing',
                'code',
                'value',
                'used',
              ].map((k) => (
                <th
                  key={k}
                  className="px-4 py-3 text-xs font-bold uppercase text-primary-color whitespace-nowrap"
                >
                  {t(`col_${k}`)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {visible.map((r) => (
              <tr
                key={r.id}
                {...openProps(r)}
                className="border-b cursor-pointer border-white/10 last:border-0 hover:bg-white/5 focus:outline-none focus-visible:bg-white/10"
              >
                <td className="px-4 py-3">{r.name}</td>
                <td className="px-4 py-3">{r.email}</td>
                <td className="px-4 py-3 whitespace-nowrap">{r.phone}</td>
                <td className="px-4 py-3">{yes(r.verified_at)}</td>
                <td className="px-4 py-3">{yes(r.marketing_consent_at)}</td>
                <td
                  className={`px-4 py-3 font-bold ${r.code ? 'text-primary-color' : 'text-white/40'}`}
                >
                  {r.code || '—'}
                </td>
                <td className="px-4 py-3">
                  {r.code
                    ? formatDiscount(r.discount_value, r.discount_unit, lang)
                    : '—'}
                </td>
                <td className="px-4 py-3">
                  {r.used_at
                    ? new Date(r.used_at).toLocaleDateString(lang)
                    : '—'}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
};

Registrations.propTypes = {
  rows: PropTypes.arrayOf(PropTypes.shape({})).isRequired,
  query: PropTypes.string.isRequired,
  onOpen: PropTypes.func.isRequired,
};

// Panel tabs: one per project + panel-wide access. Next project (e.g. En todas las canchas) = new entry.
const TABS = [
  { key: 'cassetica', label: 'project_cassetica' },
  { key: 'access', label: 'tab_access', superOnly: true },
];

const Admin = ({
  admin,
  error,
  stats,
  found,
  q,
  stores,
  rows,
  admins,
  pool,
}) => {
  const { t, lang } = useTranslation('admin');
  const isSuper = admin?.role === 'super';
  const router = useRouter();
  const [query, setQuery] = useState(q || ''); // live table filter; kept while the dialog opens/closes
  const [detail, setDetail] = useState(null);
  const tab = router.query.tab === 'access' && isSuper ? 'access' : 'cassetica';
  const setTab = (key) =>
    router.push(
      {
        pathname: router.pathname,
        query: {
          site: router.query.site,
          ...(key === 'access' ? { tab: key } : {}),
        },
      },
      key === 'access' ? '/admin?tab=access' : '/admin',
      { shallow: true, scroll: false }
    );

  // A code lookup (?q=CODE) comes back from the server as `found`: fresh status, open it.
  useEffect(() => {
    if (found)
      setDetail({ ...rows?.find((r) => r.code === found.code), ...found });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [found]);

  // Open instantly with the row's data (it already has everything the dialog shows). The URL
  // gets ?q=CODE shallowly (no server round trip) so it stays shareable. Fresh server data is
  // only fetched after an action (onChanged); redeem is atomic, so stale rows can't double-redeem.
  const openRow = (row) => {
    setDetail(row);
    if (!row.code) return;
    router.push(
      {
        pathname: router.pathname,
        query: { site: router.query.site, q: row.code },
      },
      `/admin?q=${encodeURIComponent(row.code)}`,
      { shallow: true, scroll: false }
    );
  };

  // After an edit: reload server data; with a code, reopen through ?q=CODE for a fresh status.
  const onChanged = (nextCode, userPatch) => {
    if (userPatch) setDetail((d) => ({ ...d, ...userPatch }));
    // Regenerated code: a filter on the old code would now match nothing.
    if (nextCode && detail?.code && normalize(query) === normalize(detail.code))
      setQuery(nextCode);
    const params = {
      site: router.query.site,
      ...(nextCode ? { q: nextCode } : {}),
    };
    const as = nextCode ? `/admin?q=${encodeURIComponent(nextCode)}` : '/admin';
    router.replace({ pathname: router.pathname, query: params }, as, {
      scroll: false,
    });
  };

  // Runs for the buttons and for the <dialog> `close` event (Esc, backdrop): guard the second call.
  const closeDetail = () => {
    if (!detail) return;
    setDetail(null);
    if (!router.query.q) return;
    // Multi-site rewrite: give the real page (/[site]/admin) as href and the public URL as `as`.
    router.replace(
      { pathname: router.pathname, query: { site: router.query.site } },
      '/admin',
      { shallow: true, scroll: false }
    );
  };

  return (
    <Layout title={t('title')} noindex noChrome>
      {!admin && <Login error={error} q={q} />}
      {admin && (
        <div className="w-full min-h-screen max-w-6xl px-4 py-6 mx-auto md:py-10">
          <header className="pb-4 mb-6 border-b border-white/15">
            <div className="flex items-center justify-between gap-4">
              <Brands compact />
              <a
                href={`/api/cassetica/admin/login?logout=1&l=${lang}`}
                className="px-4 py-1.5 text-xs uppercase border rounded-full border-white/30 hover:border-primary-color hover:text-primary-color"
              >
                {t('logout')}
              </a>
            </div>
            <p className="mt-3 text-xs truncate text-white/60">
              {admin.email} · {isSuper ? t('role_super') : admin.store_name}
            </p>
          </header>
          <nav
            aria-label={t('tabs_label')}
            className="flex gap-2 pb-1 mb-6 overflow-x-auto"
          >
            {TABS.filter((tb) => isSuper || !tb.superOnly).map((tb) => (
              <button
                key={tb.key}
                type="button"
                aria-current={tab === tb.key ? 'page' : undefined}
                onClick={() => setTab(tb.key)}
                className={`px-4 py-2 text-xs font-bold uppercase border rounded-full whitespace-nowrap ${
                  tab === tb.key
                    ? 'bg-primary-color border-primary-color text-black'
                    : 'border-white/30 hover:border-primary-color hover:text-primary-color'
                }`}
              >
                {t(tb.label)}
              </button>
            ))}
          </nav>
          {tab === 'access' && isSuper && (
            <AdminAccess
              admins={admins}
              stores={stores}
              currentEmail={admin.email}
            />
          )}
          {tab === 'cassetica' && (
            <>
              <h2 className="mb-6 text-2xl font-bold uppercase md:text-4xl">
                {t('project_cassetica')}
              </h2>
              <dl className="grid grid-cols-3 gap-2 mb-8 text-center md:gap-4">
                {[
                  ['available', stats.total - stats.assigned],
                  ['assigned', stats.assigned],
                  ['used', stats.used],
                ].map(([k, n]) => (
                  <div key={k} className={`flex flex-col-reverse ${CARD}`}>
                    <dt className="mt-1 text-[10px] font-bold uppercase md:text-xs text-white/70">
                      {t(`stats_${k}`)}
                    </dt>
                    <dd className="text-3xl font-bold md:text-5xl text-primary-color">
                      {n}
                    </dd>
                  </div>
                ))}
              </dl>
              <Search
                q={q}
                found={found}
                query={query}
                onQueryChange={setQuery}
                isSuper={isSuper}
              />
              {isSuper && (
                <Registrations rows={rows} query={query} onOpen={openRow} />
              )}
              {isSuper && (
                <AdminCodes codes={pool} query={query} matches={matches} />
              )}
            </>
          )}
          <AdminDetailDialog
            detail={detail}
            onClose={closeDetail}
            onChanged={onChanged}
            stores={stores}
            isSuper={isSuper}
          />
        </div>
      )}
    </Layout>
  );
};

Admin.propTypes = {
  admin: PropTypes.shape({
    email: PropTypes.string,
    role: PropTypes.string,
    store_name: PropTypes.string,
  }),
  error: PropTypes.string,
  stats: PropTypes.shape({
    total: PropTypes.number,
    assigned: PropTypes.number,
    used: PropTypes.number,
  }),
  found: PropTypes.shape({}),
  q: PropTypes.string,
  stores: PropTypes.arrayOf(PropTypes.shape({})),
  rows: PropTypes.arrayOf(PropTypes.shape({})),
  admins: PropTypes.arrayOf(PropTypes.shape({})),
  pool: PropTypes.arrayOf(PropTypes.shape({})),
};

export default Admin;
