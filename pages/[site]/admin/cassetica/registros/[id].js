import { useRouter } from 'next/router';
import PropTypes from 'prop-types';
import useTranslation from 'next-translate/useTranslation';
import { adminPage } from '@/utils/cassetica/adminPage';
import { allStores, detailByUser } from '@/utils/cassetica/adminData';
import AdminLayout from '@/components/Templates/AdminLayout';
import AdminDetail from '@/components/Molecules/AdminDetail';

// One registration (super only): person, code, redemption, history.
export const getServerSideProps = adminPage(
  async ({ params }) => {
    const id = Number(params.id);
    if (!Number.isInteger(id)) return { notFound: true };
    const [[detail], stores] = await Promise.all([
      detailByUser(id),
      allStores(),
    ]);
    return detail ? { detail, stores } : { notFound: true };
  },
  { superOnly: true }
);

const Registration = ({ admin, loadError, detail, stores }) => {
  const { t, lang } = useTranslation('admin');
  const router = useRouter();
  return (
    <AdminLayout
      admin={admin}
      title={detail?.name || t('nav_registrations')}
      back={['/admin/cassetica/registros', t('nav_registrations')]}
      loadError={loadError}
    >
      {detail && (
        <>
          <p className="mb-4 text-sm text-white/70">
            {t('registered_at', {
              date: new Date(detail.created_at).toLocaleString(lang),
            })}
            {detail.qr_ref && ` · ${t('origin')}: ${detail.qr_ref}`}
          </p>
          <AdminDetail
            detail={detail}
            onChanged={() =>
              router.replace(router.asPath, undefined, { scroll: false })
            }
            stores={stores}
            isSuper
          />
        </>
      )}
    </AdminLayout>
  );
};

Registration.propTypes = {
  admin: PropTypes.shape({}),
  loadError: PropTypes.bool,
  detail: PropTypes.shape({
    name: PropTypes.string,
    created_at: PropTypes.string,
    qr_ref: PropTypes.string,
  }),
  stores: PropTypes.arrayOf(PropTypes.shape({})),
};

export default Registration;
