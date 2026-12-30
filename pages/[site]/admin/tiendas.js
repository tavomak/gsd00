import PropTypes from 'prop-types';
import useTranslation from 'next-translate/useTranslation';
import { adminPage } from '@/utils/cassetica/adminPage';
import { allStores } from '@/utils/cassetica/adminData';
import AdminLayout from '@/components/Templates/AdminLayout';
import AdminAccess from '@/components/Molecules/AdminAccess';

// Participating stores (super only).
export const getServerSideProps = adminPage(
  async () => ({ stores: await allStores() }),
  { superOnly: true }
);

const Stores = ({ admin, loadError, stores }) => {
  const { t } = useTranslation('admin');
  return (
    <AdminLayout admin={admin} title={t('nav_stores')} loadError={loadError}>
      {stores && <AdminAccess part="stores" stores={stores} />}
    </AdminLayout>
  );
};

Stores.propTypes = {
  admin: PropTypes.shape({}),
  loadError: PropTypes.bool,
  stores: PropTypes.arrayOf(PropTypes.shape({})),
};

export default Stores;
