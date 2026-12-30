import Link from 'next/link';
import PropTypes from 'prop-types';
import useTranslation from 'next-translate/useTranslation';
import { FaArrowRight, FaTriangleExclamation } from 'react-icons/fa6';
import sql from '@/utils/cassetica/db';
import { adminPage } from '@/utils/cassetica/adminPage';
import AdminLayout from '@/components/Templates/AdminLayout';
import { CARD } from '@/components/Atoms/AdminUi';

const REG = '/admin/cassetica/registros';
const BENEFITS = '/admin/cassetica/beneficios';

// CASSÉTICA summary (super only): what needs attention, codes, redemptions by store and by
// benefit, last redemptions.
export const getServerSideProps = adminPage(
  async () => {
    const [[totals], stores, byBenefit, recent] = await Promise.all([
      sql`
        select (select count(*) from users)::int as people,
               (select count(*) from users u where exists
                  (select 1 from codes c where c.user_id = u.id and c.used_at is not null)
               )::int as returning_people,
               (select count(*) from codes where used_at is null)::int as pending,
               (select count(*) from codes where used_at is not null)::int as used,
               (select count(*) from benefits where active)::int as active_benefits`,
      sql`
        select s.id, s.name, s.city,
               (select count(*) from codes c where c.used_store_id = s.id)::int as used,
               (select count(*) from admins a where a.store_id = s.id)::int as staff
        from stores s order by used desc, s.name`,
      sql`
        select benefit_name as name, count(*)::int as used from codes
        where used_at is not null group by benefit_name order by used desc, name`,
      sql`
        select c.code, c.used_at, c.benefit_name, s.name as store, u.id as user_id, u.name
        from codes c join users u on u.id = c.user_id
        left join stores s on s.id = c.used_store_id
        where c.used_at is not null order by c.used_at desc limit 5`,
    ]);
    return { totals, stores, byBenefit, recent };
  },
  { superOnly: true }
);

const Bar = ({ n, of }) => (
  <span className="h-2 overflow-hidden rounded-full bg-white/10">
    <span
      className="block h-full rounded-full bg-primary-color"
      style={{ width: `${of ? (n / of) * 100 : 0}%` }}
    />
  </span>
);

Bar.propTypes = {
  n: PropTypes.number.isRequired,
  of: PropTypes.number.isRequired,
};

const H3 = 'text-sm font-bold uppercase text-primary-color';

const Summary = ({ admin, loadError, totals, stores, byBenefit, recent }) => {
  const { t, lang } = useTranslation('admin');
  if (loadError || !totals)
    return <AdminLayout admin={admin} title={t('nav_summary')} loadError />;

  const pending = [];
  if (!totals.active_benefits)
    pending.push([t('pending_no_benefits'), BENEFITS]);
  if (!stores.length) pending.push([t('no_stores'), '/admin/tiendas']);
  stores
    .filter((s) => !s.staff)
    .forEach((s) =>
      pending.push([
        t('pending_store_no_staff', { name: s.name }),
        '/admin/accesos',
      ])
    );

  const cards = [
    ['card_people', totals.people, 'card_people_help', REG],
    [
      'card_pending',
      totals.pending,
      'card_pending_help',
      `${REG}?estado=pendiente`,
    ],
    ['card_used', totals.used, 'card_used_help', `${REG}?estado=canjeado`],
  ];
  const maxStore = Math.max(1, ...stores.map((s) => s.used));
  const maxBenefit = Math.max(1, ...byBenefit.map((b) => b.used));

  return (
    <AdminLayout admin={admin} title={t('nav_summary')}>
      <div className="space-y-6">
        {pending.length > 0 && (
          <section
            aria-labelledby="pending-title"
            className="p-5 border rounded-lg border-primary-color bg-primary-color/10"
          >
            <h3
              id="pending-title"
              className="flex items-center gap-2 mb-3 text-sm font-bold uppercase text-primary-color"
            >
              <FaTriangleExclamation aria-hidden="true" />
              {t('summary_pending')}
            </h3>
            <ul className="space-y-1 text-sm list-disc list-inside">
              {pending.map(([text, href]) => (
                <li key={text}>
                  <Link
                    href={href}
                    className="underline underline-offset-4 hover:text-primary-color"
                  >
                    {text}
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}

        <section
          aria-label={t('summary_attention')}
          className="grid gap-3 sm:grid-cols-3"
        >
          {cards.map(([label, n, help, href]) => (
            <Link
              key={label}
              href={href}
              className={`${CARD} flex flex-col gap-1 hover:border-primary-color/60`}
            >
              <span className="flex items-center justify-between text-xs font-bold uppercase text-white/70">
                {t(label)}
                <FaArrowRight aria-hidden="true" />
              </span>
              <span className="text-4xl font-bold tabular-nums text-primary-color">
                {n}
              </span>
              <span className="text-xs text-white/70">{t(help)}</span>
            </Link>
          ))}
        </section>

        <div className="grid gap-6 lg:grid-cols-2">
          <section className={CARD} aria-labelledby="benefits-title">
            <h3 id="benefits-title" className={`${H3} mb-4`}>
              {t('by_benefit_title')}
            </h3>
            {byBenefit.length === 0 ? (
              <p className="text-sm text-white/70">{t('no_redemptions')}</p>
            ) : (
              <ul className="space-y-1">
                {byBenefit.map((b) => (
                  <li
                    key={b.name}
                    className="grid items-center gap-3 text-sm grid-cols-[8.5rem_1fr_3rem] min-h-11"
                  >
                    <span className="truncate" title={b.name}>
                      {b.name}
                    </span>
                    <Bar n={b.used} of={maxBenefit} />
                    <span className="text-right tabular-nums">{b.used}</span>
                  </li>
                ))}
              </ul>
            )}
            <p className="mt-3 text-xs text-white/70">
              {t('returning_people', {
                n: totals.returning_people,
                total: totals.people,
              })}
            </p>
          </section>

          <section className={CARD} aria-labelledby="stores-title">
            <h3 id="stores-title" className={`${H3} mb-4`}>
              {t('by_store_title')}
            </h3>
            {stores.length === 0 ? (
              <p className="text-sm text-white/70">
                <Link
                  href="/admin/tiendas"
                  className="underline underline-offset-4"
                >
                  {t('no_stores')}
                </Link>
              </p>
            ) : (
              <ul className="space-y-1">
                {stores.map((s) => (
                  <li
                    key={s.id}
                    className="grid items-center gap-3 text-sm grid-cols-[8.5rem_1fr_3rem] min-h-11"
                  >
                    <span className="truncate" title={s.name}>
                      {s.name}
                    </span>
                    <Bar n={s.used} of={maxStore} />
                    <span className="text-right tabular-nums">{s.used}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        <section aria-labelledby="recent-title">
          <div className="flex items-center justify-between mb-3">
            <h3 id="recent-title" className={H3}>
              {t('recent_title')}
            </h3>
            <Link
              href={`${REG}?estado=canjeado`}
              className="inline-flex items-center gap-2 text-xs uppercase underline min-h-11 hover:text-primary-color"
            >
              {t('see_all')}
              <FaArrowRight aria-hidden="true" />
            </Link>
          </div>
          {recent.length === 0 ? (
            <p className={`${CARD} text-sm text-center text-white/70`}>
              {t('no_redemptions')}
            </p>
          ) : (
            <ul className={`${CARD} !p-0 divide-y divide-white/10`}>
              {recent.map((r) => (
                <li key={r.code}>
                  <Link
                    href={`${REG}/${r.user_id}`}
                    className="flex flex-wrap items-center justify-between gap-2 px-5 py-3 text-sm hover:bg-white/5"
                  >
                    <span className="min-w-0">
                      <span className="font-bold">{r.name}</span>
                      <span className="text-white/70"> · {r.benefit_name}</span>
                    </span>
                    <span className="text-xs text-white/70 tabular-nums">
                      {new Date(r.used_at).toLocaleString(lang)} · {r.store}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </AdminLayout>
  );
};

Summary.propTypes = {
  admin: PropTypes.shape({}),
  loadError: PropTypes.bool,
  totals: PropTypes.shape({
    people: PropTypes.number,
    returning_people: PropTypes.number,
    pending: PropTypes.number,
    used: PropTypes.number,
    active_benefits: PropTypes.number,
  }),
  stores: PropTypes.arrayOf(PropTypes.shape({})),
  byBenefit: PropTypes.arrayOf(PropTypes.shape({})),
  recent: PropTypes.arrayOf(PropTypes.shape({})),
};

export default Summary;
