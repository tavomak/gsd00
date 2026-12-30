import Link from 'next/link';
import PropTypes from 'prop-types';
import useTranslation from 'next-translate/useTranslation';
import { FaArrowRight, FaTriangleExclamation } from 'react-icons/fa6';
import sql from '@/utils/cassetica/db';
import { adminPage } from '@/utils/cassetica/adminPage';
import AdminLayout from '@/components/Templates/AdminLayout';
import { CARD } from '@/components/Atoms/AdminUi';

// Warn when the pool is about to run out (new registrations would get no code).
const LOW_POOL = 5;
const REG = '/admin/cassetica/registros';

// CASSÉTICA summary (super only): what needs attention, the pilot funnel, stores, last redemptions.
export const getServerSideProps = adminPage(
  async () => {
    const [[people], [codes], stores, recent] = await Promise.all([
      sql`
        select count(*)::int as registered,
               count(u.verified_at)::int as verified,
               count(*) filter (where u.verified_at is null
                                  and u.created_at < now() - interval '24 hours')::int as stale,
               count(*) filter (where u.verified_at is not null and c.id is null)::int as no_code
        from users u left join codes c on c.user_id = u.id`,
      sql`
        select count(*)::int as total, count(user_id)::int as assigned,
               count(used_at)::int as used
        from codes`,
      sql`
        select s.id, s.name, s.city,
               (select count(*) from codes c where c.used_store_id = s.id)::int as used,
               (select count(*) from admins a where a.store_id = s.id)::int as staff
        from stores s order by used desc, s.name`,
      sql`
        select c.code, c.used_at, s.name as store, u.id as user_id, u.name
        from codes c join users u on u.id = c.user_id
        left join stores s on s.id = c.used_store_id
        where c.used_at is not null order by c.used_at desc limit 5`,
    ]);
    return { people, codes, stores, recent };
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

const Summary = ({ admin, loadError, people, codes, stores, recent }) => {
  const { t, lang } = useTranslation('admin');
  if (loadError || !people)
    return <AdminLayout admin={admin} title={t('nav_summary')} loadError />;

  const free = codes.total - codes.assigned;
  const pending = [];
  if (free === 0)
    pending.push([t('pending_soldout'), '/admin/cassetica/codigos']);
  else if (free < LOW_POOL)
    pending.push([t('pending_low', { n: free }), '/admin/cassetica/codigos']);
  if (people.stale)
    pending.push([
      t('pending_unverified', { n: people.stale }),
      `${REG}?estado=sin_verificar`,
    ]);
  if (people.no_code)
    pending.push([
      t('pending_no_code', { n: people.no_code }),
      `${REG}?estado=sin_codigo`,
    ]);
  stores
    .filter((s) => !s.staff)
    .forEach((s) =>
      pending.push([
        t('pending_store_no_staff', { name: s.name }),
        '/admin/accesos',
      ])
    );

  const cards = [
    ['card_free', free, 'card_free_help', '/admin/cassetica/codigos'],
    [
      'card_pending',
      codes.assigned - codes.used,
      'card_pending_help',
      `${REG}?estado=pendiente`,
    ],
    ['card_used', codes.used, 'card_used_help', `${REG}?estado=canjeado`],
  ];
  const funnel = [
    ['funnel_registered', people.registered, REG],
    ['funnel_verified', people.verified, `${REG}?estado=verificado`],
    ['funnel_with_code', codes.assigned, `${REG}?estado=con_codigo`],
    ['funnel_redeemed', codes.used, `${REG}?estado=canjeado`],
  ];
  const maxStore = Math.max(1, ...stores.map((s) => s.used));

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
          <section className={CARD} aria-labelledby="funnel-title">
            <h3 id="funnel-title" className={H3}>
              {t('funnel_title')}
            </h3>
            <p className="mb-4 text-xs text-white/70">{t('funnel_help')}</p>
            <ul className="space-y-1">
              {funnel.map(([label, n, href]) => (
                <li key={label}>
                  <Link
                    href={href}
                    className="grid items-center gap-3 px-2 -mx-2 text-sm rounded-md grid-cols-[8.5rem_1fr_3rem] min-h-11 hover:bg-white/5"
                  >
                    <span>{t(label)}</span>
                    <Bar n={n} of={people.registered} />
                    <span className="text-right tabular-nums">{n}</span>
                  </Link>
                </li>
              ))}
            </ul>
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
                      <span className="text-white/70"> · {r.code}</span>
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
  people: PropTypes.shape({
    registered: PropTypes.number,
    verified: PropTypes.number,
    stale: PropTypes.number,
    no_code: PropTypes.number,
  }),
  codes: PropTypes.shape({
    total: PropTypes.number,
    assigned: PropTypes.number,
    used: PropTypes.number,
  }),
  stores: PropTypes.arrayOf(PropTypes.shape({})),
  recent: PropTypes.arrayOf(PropTypes.shape({})),
};

export default Summary;
