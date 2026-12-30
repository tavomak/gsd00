import { useRouter } from 'next/router';
import PropTypes from 'prop-types';
import useTranslation from 'next-translate/useTranslation';
import { adminPage } from '@/utils/cassetica/adminPage';
import {
  allBenefits,
  allStores,
  codesByUser,
  userById,
} from '@/utils/cassetica/adminData';
import AdminLayout from '@/components/Templates/AdminLayout';
import AdminDetail from '@/components/Molecules/AdminDetail';
import { CARD } from '@/components/Atoms/AdminUi';

// One person (super only): their current code in full, earlier cycles below.
export const getServerSideProps = adminPage(
  async ({ params }) => {
    const id = Number(params.id);
    if (!Number.isInteger(id)) return { notFound: true };
    const [[user], codes, stores, benefits] = await Promise.all([
      userById(id),
      codesByUser(id),
      allStores(),
      allBenefits(),
    ]);
    return user ? { user, codes, stores, benefits } : { notFound: true };
  },
  { superOnly: true }
);

const Registration = ({
  admin,
  loadError,
  user,
  codes = [],
  stores,
  benefits,
}) => {
  const { t, lang } = useTranslation('admin');
  const router = useRouter();
  const [current, ...earlier] = codes;
  const reload = () =>
    router.replace(router.asPath, undefined, { scroll: false });
  const date = (v) => new Date(v).toLocaleString(lang);

  return (
    <AdminLayout
      admin={admin}
      title={user?.name || t('nav_registrations')}
      back={['/admin/cassetica/registros', t('nav_registrations')]}
      loadError={loadError}
    >
      {user && (
        <>
          <p className="mb-4 text-sm text-white/70">
            {t('registered_at', { date: date(user.created_at) })}
            {user.qr_ref && ` · ${t('origin')}: ${user.qr_ref}`}
          </p>
          {current ? (
            <AdminDetail
              detail={current}
              onChanged={reload}
              stores={stores}
              benefits={benefits}
              isSuper
            />
          ) : (
            <p className={`${CARD} max-w-2xl text-white/70`}>{t('no_code')}</p>
          )}
          {earlier.length > 0 && (
            <section className="max-w-2xl mt-6" aria-labelledby="earlier-title">
              <h3
                id="earlier-title"
                className="mb-3 text-sm font-bold uppercase text-primary-color"
              >
                {t('earlier_cycles')}
              </h3>
              <ul className={`${CARD} !p-0 divide-y divide-white/10`}>
                {earlier.map((c) => (
                  <li
                    key={c.code}
                    className="flex flex-wrap justify-between gap-2 px-5 py-3 text-sm"
                  >
                    <span>
                      <span className="font-bold">{c.code}</span> ·{' '}
                      {c.benefit_name}
                    </span>
                    <span className="text-xs text-white/70">
                      {date(c.used_at)} · {c.store}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </>
      )}
    </AdminLayout>
  );
};

Registration.propTypes = {
  admin: PropTypes.shape({}),
  loadError: PropTypes.bool,
  user: PropTypes.shape({
    name: PropTypes.string,
    created_at: PropTypes.string,
    qr_ref: PropTypes.string,
  }),
  codes: PropTypes.arrayOf(PropTypes.shape({})),
  stores: PropTypes.arrayOf(PropTypes.shape({})),
  benefits: PropTypes.arrayOf(PropTypes.shape({})),
};

export default Registration;
