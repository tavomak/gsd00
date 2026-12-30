import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/router';
import PropTypes from 'prop-types';
import useTranslation from 'next-translate/useTranslation';
import { FaXmark } from 'react-icons/fa6';
import { adminPage } from '@/utils/cassetica/adminPage';
import {
  allBenefits,
  allStores,
  detailByCode,
} from '@/utils/cassetica/adminData';
import { CODE_RE } from '@/utils/cassetica/helpers';
import AdminLayout from '@/components/Templates/AdminLayout';
import AdminDetail from '@/components/Molecules/AdminDetail';
import Button from '@/components/Atoms/Button';
import { CARD, FIELD } from '@/components/Atoms/AdminUi';

// Store staff's only screen (super admins use it too): find a code, take the cassette back and
// hand over a benefit. The QR in the code email opens it with ?q=CODE.
export const getServerSideProps = adminPage(async ({ query }) => {
  const q = String(query.q || '')
    .trim()
    .toUpperCase();
  const [[found], stores, benefits] = await Promise.all([
    CODE_RE.test(q) ? detailByCode(q) : [],
    allStores(),
    allBenefits(),
  ]);
  return { q, found: found || null, stores, benefits };
});

const Redeem = ({ admin, loadError, q, found, stores, benefits }) => {
  const { t } = useTranslation('admin');
  const router = useRouter();
  const input = useRef(null);
  const [value, setValue] = useState(q || '');
  const isSuper = admin?.role === 'super';

  useEffect(() => setValue(q || ''), [q]);

  const reload = (code) =>
    router.replace(
      `/admin/cassetica/canjear?q=${encodeURIComponent(code || q)}`,
      undefined,
      { scroll: false }
    );

  return (
    <AdminLayout admin={admin} title={t('nav_redeem')} loadError={loadError}>
      <section className={`${CARD} mb-6 max-w-2xl`}>
        <form method="get">
          <label
            htmlFor="redeem-q"
            className="block mb-2 ml-5 text-xs font-bold uppercase text-white/70"
          >
            {t('search_label')}
          </label>
          <div className="flex gap-2">
            <div className="relative flex-1 min-w-0">
              <input
                ref={input}
                id="redeem-q"
                name="q"
                value={value}
                onChange={(e) => setValue(e.target.value)}
                placeholder="CASS-XXXXXX"
                autoCapitalize="characters"
                autoComplete="off"
                // Store staff land here to type a code: focus it (not after a lookup).
                // eslint-disable-next-line jsx-a11y/no-autofocus
                autoFocus={!q}
                className={`w-full pr-12 uppercase ${FIELD}`}
              />
              {value && (
                <button
                  type="button"
                  aria-label={t('clear')}
                  onClick={() => {
                    setValue('');
                    input.current?.focus();
                  }}
                  className="absolute grid -translate-y-1/2 rounded-full w-11 h-11 right-1 top-1/2 place-items-center text-white/70 hover:text-primary-color"
                >
                  <FaXmark aria-hidden="true" />
                </button>
              )}
            </div>
            <Button submit className="btn btn-primary active">
              {t('search_button')}
            </Button>
          </div>
          <p className="mt-3 ml-5 text-xs text-white/60">{t('redeem_hint')}</p>
        </form>
        {q && !found && (
          <p role="alert" className="mt-4 text-red-300">
            {t('not_found')}
          </p>
        )}
      </section>

      {found && (
        <>
          <AdminDetail
            detail={found}
            onChanged={reload}
            stores={stores}
            benefits={benefits}
            isSuper={isSuper}
            ownStoreId={isSuper ? null : admin.store_id}
          />
          <Link
            href="/admin/cassetica/canjear"
            className="justify-center w-full max-w-2xl mt-4 btn btn-primary"
          >
            {t('redeem_another')}
          </Link>
        </>
      )}
    </AdminLayout>
  );
};

Redeem.propTypes = {
  admin: PropTypes.shape({
    role: PropTypes.string,
    store_id: PropTypes.number,
  }),
  loadError: PropTypes.bool,
  q: PropTypes.string,
  found: PropTypes.shape({}),
  stores: PropTypes.arrayOf(PropTypes.shape({})),
  benefits: PropTypes.arrayOf(PropTypes.shape({})),
};

export default Redeem;
