import PropTypes from 'prop-types';
import useTranslation from 'next-translate/useTranslation';
import sql from '@/utils/cassetica/db';
import { adminPage } from '@/utils/cassetica/adminPage';
import AdminLayout from '@/components/Templates/AdminLayout';
import AdminCodes from '@/components/Molecules/AdminCodes';

// Pool of discount codes (super only).
export const getServerSideProps = adminPage(
  async () => ({
    pool: await sql`
      select c.code, c.discount_value, c.discount_unit, c.used_at, u.name, u.email
      from codes c left join users u on u.id = c.user_id
      order by c.id`,
  }),
  { superOnly: true }
);

const Codes = ({ admin, loadError, pool }) => {
  const { t } = useTranslation('admin');
  return (
    <AdminLayout admin={admin} title={t('nav_codes')} loadError={loadError}>
      {pool && <AdminCodes codes={pool} />}
    </AdminLayout>
  );
};

Codes.propTypes = {
  admin: PropTypes.shape({}),
  loadError: PropTypes.bool,
  pool: PropTypes.arrayOf(PropTypes.shape({})),
};

export default Codes;
