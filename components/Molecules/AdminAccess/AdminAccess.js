import { useState } from 'react';
import { useRouter } from 'next/router';
import PropTypes from 'prop-types';
import useTranslation from 'next-translate/useTranslation';
import Button from '@/components/Atoms/Button';
import {
  Badge,
  CARD,
  ErrorNote,
  FIELD,
  StoreSelect,
  useAdminAction,
  useConfirm,
} from '@/components/Atoms/AdminUi';

const H2 = 'text-sm font-bold uppercase text-primary-color';
const SELECT = `${FIELD} [&>option]:bg-[#0d0d0d]`;
const ERRORS = ['email', 'store', 'self', 'store_name', 'store_in_use'];

// Panel-wide access (super only). part 'admins': who can log in to /admin (/admin/accesos);
// part 'stores': the stores staff belong to (/admin/tiendas).
const AdminAccess = ({ part, admins = [], stores, currentEmail = '' }) => {
  const { t } = useTranslation('admin');
  const router = useRouter();
  const { run, busy, error } = useAdminAction(ERRORS, 'access_err_');
  const [confirm, confirmDialog] = useConfirm();
  const [draft, setDraft] = useState({ email: '', role: 'store', storeId: '' });
  const [store, setStore] = useState({ name: '', city: '' });

  const call = (key, body, success, done) =>
    run(key, '/api/admin/access', body, success, () => {
      done?.();
      router.replace(router.asPath, undefined, { scroll: false }); // refresh lists
    });

  // Saved on change; promoting to super (full access) asks first.
  const saveAdmin = async (a) => {
    if (
      a.role === 'super' &&
      !(await confirm(
        t('access_confirm_super', { email: a.email }),
        t('role_super')
      ))
    )
      return;
    call(`save-${a.email}`, { action: 'save_admin', ...a }, 'access_saved');
  };
  const addAdmin = async (e) => {
    e.preventDefault();
    if (
      draft.role === 'super' &&
      !(await confirm(
        t('access_confirm_super', { email: draft.email }),
        t('role_super')
      ))
    )
      return;
    call('add-admin', { action: 'save_admin', ...draft }, 'access_saved', () =>
      setDraft({ email: '', role: 'store', storeId: '' })
    );
  };
  const removeAdmin = async (email) =>
    (await confirm(
      t('access_confirm_remove', { email }),
      t('access_remove')
    )) &&
    call(`rm-${email}`, { action: 'remove_admin', email }, 'access_removed');
  const addStore = (e) => {
    e.preventDefault();
    call(
      'add-store',
      { action: 'add_store', ...store },
      'access_store_added',
      () => setStore({ name: '', city: '' })
    );
  };
  const removeStore = async (s) =>
    (await confirm(
      t('access_confirm_remove_store', { name: s.name }),
      t('access_remove')
    )) &&
    call(
      `rm-store-${s.id}`,
      { action: 'remove_store', id: s.id },
      'access_store_removed'
    );

  return (
    <div className="space-y-8">
      {confirmDialog}
      {part === 'admins' && (
        <section>
          <h3 className={`mb-4 ${H2}`}>
            {t('access_admins')} ({admins.length})
          </h3>
          <ul className="mb-4 space-y-2">
            {admins.map((a) => {
              const self = a.email === currentEmail;
              return (
                <li key={a.email} className={`${CARD} !p-4`}>
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                    <p className="font-bold [overflow-wrap:anywhere]">
                      {a.email}
                    </p>
                    <div className="flex gap-1.5">
                      <Badge on={a.role === 'super'}>
                        {a.role === 'super'
                          ? t('role_super')
                          : t('access_role_store')}
                      </Badge>
                      {self && <Badge>{t('access_you')}</Badge>}
                    </div>
                  </div>
                  {/* Role/store edit in place; your own access can't be demoted or removed. */}
                  {!self && (
                    <div className="flex flex-col gap-2 sm:flex-row">
                      <select
                        aria-label={t('access_role')}
                        value={a.role}
                        onChange={(e) =>
                          saveAdmin({
                            email: a.email,
                            role: e.target.value,
                            storeId:
                              e.target.value === 'store'
                                ? a.store_id || stores[0]?.id
                                : null,
                          })
                        }
                        className={`sm:w-48 ${SELECT}`}
                      >
                        <option value="super">{t('role_super')}</option>
                        <option value="store">{t('access_role_store')}</option>
                      </select>
                      {a.role === 'store' && (
                        <StoreSelect
                          label={t('store_select')}
                          value={a.store_id || ''}
                          onChange={(storeId) =>
                            saveAdmin({
                              email: a.email,
                              role: 'store',
                              storeId,
                            })
                          }
                          stores={stores}
                          className="flex-1"
                        />
                      )}
                      <Button
                        loading={busy === `rm-${a.email}`}
                        onClick={() => removeAdmin(a.email)}
                        className="justify-center btn btn-danger"
                      >
                        {t('access_remove')}
                      </Button>
                    </div>
                  )}
                  <ErrorNote
                    error={error}
                    ids={[`save-${a.email}`, `rm-${a.email}`]}
                  />
                </li>
              );
            })}
          </ul>

          <form onSubmit={addAdmin} className={`${CARD} space-y-3`}>
            <p className={H2}>{t('access_add_admin')}</p>
            <input
              type="email"
              required
              autoComplete="off"
              aria-label={t('email')}
              placeholder={t('email')}
              value={draft.email}
              onChange={(e) =>
                setDraft((d) => ({ ...d, email: e.target.value }))
              }
              className={`w-full ${FIELD}`}
            />
            <div className="flex flex-col gap-2 sm:flex-row">
              <select
                aria-label={t('access_role')}
                value={draft.role}
                onChange={(e) =>
                  setDraft((d) => ({ ...d, role: e.target.value }))
                }
                className={`sm:w-48 ${SELECT}`}
              >
                <option value="store">{t('access_role_store')}</option>
                <option value="super">{t('role_super')}</option>
              </select>
              {draft.role === 'store' && (
                <StoreSelect
                  label={t('store_select')}
                  required
                  value={draft.storeId}
                  onChange={(storeId) => setDraft((d) => ({ ...d, storeId }))}
                  stores={stores}
                  className="flex-1"
                />
              )}
            </div>
            <Button
              submit
              loading={busy === 'add-admin'}
              className="justify-center w-full btn btn-primary active"
            >
              {t('access_add')}
            </Button>
            <ErrorNote error={error} ids={['add-admin']} />
            <p className="text-xs text-white/60">{t('access_add_hint')}</p>
          </form>
        </section>
      )}

      {part === 'stores' && (
        <section>
          <h3 className={`mb-4 ${H2}`}>
            {t('access_stores')} ({stores.length})
          </h3>
          <ul className="mb-4 space-y-2">
            {stores.map((s) => (
              <li key={s.id} className={`${CARD} !p-4`}>
                <div className="flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-bold [overflow-wrap:anywhere]">
                      {s.name}
                    </p>
                    {s.city && (
                      <p className="text-xs text-white/60">{s.city}</p>
                    )}
                  </div>
                  <Button
                    loading={busy === `rm-store-${s.id}`}
                    onClick={() => removeStore(s)}
                    className="justify-center btn btn-danger shrink-0"
                  >
                    {t('access_remove')}
                  </Button>
                </div>
                <ErrorNote error={error} ids={[`rm-store-${s.id}`]} />
              </li>
            ))}
          </ul>
          <form onSubmit={addStore} className={`${CARD} space-y-3`}>
            <p className={H2}>{t('access_add_store')}</p>
            <div className="flex flex-col gap-2 sm:flex-row">
              <input
                required
                aria-label={t('access_store_name')}
                placeholder={t('access_store_name')}
                value={store.name}
                onChange={(e) =>
                  setStore((s) => ({ ...s, name: e.target.value }))
                }
                className={`flex-1 ${FIELD}`}
              />
              <input
                aria-label={t('access_store_city')}
                placeholder={t('access_store_city')}
                value={store.city}
                onChange={(e) =>
                  setStore((s) => ({ ...s, city: e.target.value }))
                }
                className={`sm:w-56 ${FIELD}`}
              />
            </div>
            <Button
              submit
              loading={busy === 'add-store'}
              className="justify-center w-full btn btn-primary active"
            >
              {t('access_add')}
            </Button>
            <ErrorNote error={error} ids={['add-store']} />
          </form>
        </section>
      )}
    </div>
  );
};

AdminAccess.propTypes = {
  part: PropTypes.oneOf(['admins', 'stores']).isRequired,
  admins: PropTypes.arrayOf(
    PropTypes.shape({
      email: PropTypes.string,
      role: PropTypes.string,
      store_id: PropTypes.number,
    })
  ),
  stores: PropTypes.arrayOf(PropTypes.shape({})).isRequired,
  currentEmail: PropTypes.string,
};

export default AdminAccess;
