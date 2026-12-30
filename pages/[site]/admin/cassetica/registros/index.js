import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/router';
import PropTypes from 'prop-types';
import useTranslation from 'next-translate/useTranslation';
import sql from '@/utils/cassetica/db';
import { adminPage } from '@/utils/cassetica/adminPage';
import { formatDiscount } from '@/utils/cassetica/helpers';
import AdminLayout from '@/components/Templates/AdminLayout';
import {
  Badge,
  CARD,
  REG_STATES,
  SearchBox,
  matches,
} from '@/components/Atoms/AdminUi';

// Everyone who registered (super only). ?estado= filters (chips), the search box narrows further.
export const getServerSideProps = adminPage(
  async () => ({
    rows: await sql`
      select u.id, u.name, u.email, u.phone, u.verified_at, u.marketing_consent_at,
             u.created_at, c.code, c.discount_value, c.discount_unit, c.used_at,
             s.name as store
      from users u
      left join codes c on c.user_id = u.id
      left join stores s on s.id = c.used_store_id
      order by u.created_at desc, u.id desc`,
  }),
  { superOnly: true }
);

const href = (id) => `/admin/cassetica/registros/${id}`;

const Registrations = ({ admin, loadError, rows = [] }) => {
  const { t, lang } = useTranslation('admin');
  const router = useRouter();
  const [query, setQuery] = useState('');
  const state = REG_STATES[router.query.estado] ? router.query.estado : '';
  const inState = state ? rows.filter(REG_STATES[state]) : rows;
  const visible = inState.filter((r) => matches(r, query));
  const yes = (v) => (v ? t('yes') : t('no'));
  const date = (v) => (v ? new Date(v).toLocaleDateString(lang) : '—');

  return (
    <AdminLayout
      admin={admin}
      title={t('nav_registrations')}
      loadError={loadError}
      actions={
        // File download from an API route, not a page: <Link> would client-navigate.
        // eslint-disable-next-line @next/next/no-html-link-for-pages
        <a href="/api/cassetica/admin/export" className="btn btn-primary">
          {t('export')}
        </a>
      }
    >
      <nav aria-label={t('filters')} className="flex flex-wrap gap-2 mb-6">
        {['', ...Object.keys(REG_STATES)].map((k) => {
          const n = k ? rows.filter(REG_STATES[k]).length : rows.length;
          return (
            <Link
              key={k || 'all'}
              href={
                k
                  ? `/admin/cassetica/registros?estado=${k}`
                  : '/admin/cassetica/registros'
              }
              scroll={false}
              aria-current={state === k ? 'page' : undefined}
              className={`inline-flex items-center gap-2 px-4 text-xs font-bold uppercase border rounded-full min-h-11 ${
                state === k
                  ? 'bg-primary-color border-primary-color text-black'
                  : 'border-white/30 hover:border-primary-color hover:text-primary-color'
              }`}
            >
              {t(k ? `state_${k}` : 'state_all')}
              <span className="tabular-nums">{n}</span>
            </Link>
          );
        })}
      </nav>

      <SearchBox
        id="registrations-q"
        label={t('search_label_super')}
        value={query}
        onChange={setQuery}
      />

      <p className="mb-3 text-sm text-white/70" role="status">
        {visible.length === rows.length
          ? t('results_count', { n: rows.length })
          : t('filtered_count', { n: visible.length, total: rows.length })}
      </p>

      {visible.length === 0 && (
        <p className={`${CARD} text-sm text-center text-white/70`}>
          {t('no_results_filter')}
        </p>
      )}

      {/* Mobile: cards */}
      <ul className="space-y-2 md:hidden">
        {visible.map((r) => (
          <li key={r.id}>
            <Link
              href={href(r.id)}
              className={`${CARD} !p-4 block hover:border-primary-color/60`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-bold [overflow-wrap:anywhere]">{r.name}</p>
                  <p className="text-xs text-white/70 [overflow-wrap:anywhere]">
                    {r.email}
                  </p>
                </div>
                <div className="text-right shrink-0">
                  <p
                    className={`font-bold ${r.code ? 'text-primary-color' : 'text-white/60'}`}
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
                {r.marketing_consent_at && (
                  <Badge on>{t('col_marketing')}</Badge>
                )}
                {r.used_at && (
                  <Badge on>{t('badge_used', { date: date(r.used_at) })}</Badge>
                )}
              </div>
            </Link>
          </li>
        ))}
      </ul>

      {/* Desktop: table. The name is the link; the whole row is clickable with the mouse. */}
      {visible.length > 0 && (
        <div className={`hidden md:block overflow-x-auto ${CARD} !p-0`}>
          <table className="w-full text-sm text-left whitespace-nowrap">
            <thead>
              <tr className="border-b border-primary-color">
                {[
                  'name',
                  'email',
                  'registered',
                  'verified',
                  'marketing',
                  'code',
                  'value',
                  'used',
                ].map((k) => (
                  <th
                    key={k}
                    scope="col"
                    className="px-4 py-3 text-xs font-bold uppercase text-primary-color"
                  >
                    {t(`col_${k}`)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {visible.map((r) => (
                // eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-noninteractive-element-interactions
                <tr
                  key={r.id}
                  onClick={() => router.push(href(r.id))}
                  className="border-b cursor-pointer border-white/10 last:border-0 hover:bg-white/5"
                >
                  <td className="px-4 py-1">
                    <Link
                      href={href(r.id)}
                      onClick={(e) => e.stopPropagation()}
                      className="inline-flex items-center font-bold min-h-11 hover:underline underline-offset-4"
                    >
                      {r.name}
                    </Link>
                  </td>
                  <td className="px-4 py-3">{r.email}</td>
                  <td className="px-4 py-3 tabular-nums">
                    {date(r.created_at)}
                  </td>
                  <td className="px-4 py-3">{yes(r.verified_at)}</td>
                  <td className="px-4 py-3">{yes(r.marketing_consent_at)}</td>
                  <td
                    className={`px-4 py-3 font-bold ${r.code ? 'text-primary-color' : 'text-white/60'}`}
                  >
                    {r.code || '—'}
                  </td>
                  <td className="px-4 py-3">
                    {r.code
                      ? formatDiscount(r.discount_value, r.discount_unit, lang)
                      : '—'}
                  </td>
                  <td className="px-4 py-3 tabular-nums">
                    {r.used_at ? `${date(r.used_at)} · ${r.store}` : '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </AdminLayout>
  );
};

Registrations.propTypes = {
  admin: PropTypes.shape({}),
  loadError: PropTypes.bool,
  rows: PropTypes.arrayOf(PropTypes.shape({})),
};

export default Registrations;
