import PropTypes from 'prop-types';
import useTranslation from 'next-translate/useTranslation';
import sql from '@/utils/cassetica/db';
import { adminPage } from '@/utils/cassetica/adminPage';
import { allStores } from '@/utils/cassetica/adminData';
import AdminLayout from '@/components/Templates/AdminLayout';
import AdminAccess from '@/components/Molecules/AdminAccess';

// Who can log in to the panel (super only, all projects).
export const getServerSideProps = adminPage(
  async () => {
    const [admins, stores] = await Promise.all([
      sql`select email, role, store_id from admins order by role = 'super' desc, email`,
      allStores(),
    ]);
    return { admins, stores };
  },
  { superOnly: true }
);

const Access = ({ admin, loadError, admins, stores }) => {
  const { t } = useTranslation('admin');
  return (
    <AdminLayout admin={admin} title={t('nav_access')} loadError={loadError}>
      {admins && (
        <AdminAccess
          part="admins"
          admins={admins}
          stores={stores}
          currentEmail={admin.email}
        />
      )}
    </AdminLayout>
  );
};

Access.propTypes = {
  admin: PropTypes.shape({ email: PropTypes.string }),
  loadError: PropTypes.bool,
  admins: PropTypes.arrayOf(PropTypes.shape({})),
  stores: PropTypes.arrayOf(PropTypes.shape({})),
};

export default Access;
