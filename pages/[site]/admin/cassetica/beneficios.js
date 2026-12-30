import { useState } from 'react';
import { useRouter } from 'next/router';
import PropTypes from 'prop-types';
import useTranslation from 'next-translate/useTranslation';
import sql from '@/utils/cassetica/db';
import { adminPage } from '@/utils/cassetica/adminPage';
import { allStores } from '@/utils/cassetica/adminData';
import AdminLayout from '@/components/Templates/AdminLayout';
import { History } from '@/components/Molecules/AdminDetail';
import Button from '@/components/Atoms/Button';
import {
  Badge,
  CARD,
  ErrorNote,
  FIELD,
  LINK_BTN,
  useAdminAction,
  useConfirm,
} from '@/components/Atoms/AdminUi';

// Benefits catalogue (super only), common to every store: staff pick one at redemption.
export const getServerSideProps = adminPage(
  async () => {
    const [benefits, stores] = await Promise.all([
      sql`
        select b.id, b.name, b.description, b.active,
               (select count(*) from codes c where c.benefit_id = b.id)::int as used
        from benefits b order by b.active desc, b.name`,
      allStores(),
    ]);
    return { benefits, stores };
  },
  { superOnly: true }
);

const API = '/api/cassetica/admin/update';
const ERRORS = ['benefit_name', 'benefit_used'];
const EMPTY = { name: '', description: '', active: true };

const BenefitForm = ({ initial, onSave, onCancel, busy, idPrefix }) => {
  const { t } = useTranslation('admin');
  const [form, setForm] = useState(initial);
  const set = (key) => (e) =>
    setForm((f) => ({
      ...f,
      [key]: e.target.type === 'checkbox' ? e.target.checked : e.target.value,
    }));
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        onSave(form);
      }}
      className="space-y-3"
    >
      <label htmlFor={`${idPrefix}-name`} className="block">
        <span className="block mb-1 ml-5 text-xs font-bold uppercase text-primary-color">
          {t('benefit_name')}
        </span>
        <input
          id={`${idPrefix}-name`}
          value={form.name}
          onChange={set('name')}
          required
          minLength={2}
          maxLength={100}
          placeholder={t('benefit_name_placeholder')}
          autoComplete="off"
          className={`w-full ${FIELD}`}
        />
      </label>
      <label htmlFor={`${idPrefix}-description`} className="block">
        <span className="block mb-1 ml-5 text-xs font-bold uppercase text-primary-color">
          {t('benefit_description')}
        </span>
        <textarea
          id={`${idPrefix}-description`}
          value={form.description}
          onChange={set('description')}
          maxLength={500}
          rows={3}
          placeholder={t('benefit_description_placeholder')}
          className={`w-full !rounded-2xl ${FIELD}`}
        />
      </label>
      <label
        htmlFor={`${idPrefix}-active`}
        className="flex items-center gap-3 text-sm min-h-11"
      >
        <input
          id={`${idPrefix}-active`}
          type="checkbox"
          checked={form.active}
          onChange={set('active')}
          className="accent-[#f8b133]"
        />
        {t('benefit_active_label')}
      </label>
      <div className="flex gap-2">
        <Button
          submit
          loading={busy}
          className="justify-center flex-1 btn btn-primary active"
        >
          {t('save')}
        </Button>
        {onCancel && (
          <Button
            onClick={onCancel}
            className="justify-center flex-1 btn btn-primary"
          >
            {t('cancel')}
          </Button>
        )}
      </div>
    </form>
  );
};

BenefitForm.propTypes = {
  initial: PropTypes.shape({}).isRequired,
  onSave: PropTypes.func.isRequired,
  onCancel: PropTypes.func,
  busy: PropTypes.bool,
  idPrefix: PropTypes.string.isRequired,
};

const Benefits = ({ admin, loadError, benefits = [], stores = [] }) => {
  const { t } = useTranslation('admin');
  const router = useRouter();
  const { run, busy, error } = useAdminAction(ERRORS, 'err_');
  const [confirm, confirmDialog] = useConfirm();
  const [editing, setEditing] = useState(null); // benefit id
  const [formKey, setFormKey] = useState(0); // remount the "new" form after saving
  const reload = () =>
    router.replace(router.asPath, undefined, { scroll: false });

  const save = (key, values, id) =>
    run(key, API, { action: 'save_benefit', id, ...values }, 'saved', () => {
      setEditing(null);
      setFormKey((k) => k + 1);
      reload();
    });
  const remove = async (b) =>
    (await confirm(
      t('benefit_confirm_delete', { name: b.name }),
      t('access_remove')
    )) &&
    run(
      `del-${b.id}`,
      API,
      { action: 'delete_benefit', id: b.id },
      'benefit_deleted',
      reload
    );

  return (
    <AdminLayout admin={admin} title={t('nav_benefits')} loadError={loadError}>
      {confirmDialog}
      <p className="max-w-2xl mb-6 text-sm text-white/70">
        {t('benefits_intro')}
      </p>

      <ul className="max-w-2xl mb-8 space-y-3">
        {benefits.length === 0 && (
          <li className={`${CARD} text-sm text-white/70`}>
            {t('benefits_empty')}
          </li>
        )}
        {benefits.map((b) => (
          <li key={b.id} className={CARD}>
            {editing === b.id ? (
              <>
                <BenefitForm
                  idPrefix={`b${b.id}`}
                  initial={{
                    name: b.name,
                    description: b.description,
                    active: b.active,
                  }}
                  onSave={(v) => save(`save-${b.id}`, v, b.id)}
                  onCancel={() => setEditing(null)}
                  busy={busy === `save-${b.id}`}
                />
                <ErrorNote error={error} ids={[`save-${b.id}`]} />
              </>
            ) : (
              <>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-bold [overflow-wrap:anywhere]">
                      {b.name}
                    </p>
                    {b.description && (
                      <p className="text-sm text-white/70">{b.description}</p>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    <Badge on={b.active}>
                      {t(b.active ? 'benefit_active' : 'benefit_inactive')}
                    </Badge>
                    <Badge>{t('benefit_used_count', { count: b.used })}</Badge>
                  </div>
                </div>
                <div className="flex gap-4 mt-2">
                  <button
                    type="button"
                    onClick={() => setEditing(b.id)}
                    className={LINK_BTN}
                  >
                    {t('edit')}
                  </button>
                  {b.used === 0 && (
                    <button
                      type="button"
                      onClick={() => remove(b)}
                      className={LINK_BTN}
                    >
                      {t('access_remove')}
                    </button>
                  )}
                </div>
                <ErrorNote error={error} ids={[`del-${b.id}`]} />
              </>
            )}
          </li>
        ))}
      </ul>

      <section
        className={`${CARD} max-w-2xl mb-6`}
        aria-labelledby="new-benefit"
      >
        <h3
          id="new-benefit"
          className="mb-4 text-sm font-bold uppercase text-primary-color"
        >
          {t('benefit_add')}
        </h3>
        <BenefitForm
          key={formKey}
          idPrefix="new"
          initial={EMPTY}
          onSave={(v) => save('new', v)}
          busy={busy === 'new'}
        />
        <ErrorNote error={error} ids={['new']} />
      </section>

      <div className="max-w-2xl">
        <History query="pool=1" stores={stores} title={t('history_pool')} />
      </div>
    </AdminLayout>
  );
};

Benefits.propTypes = {
  admin: PropTypes.shape({}),
  loadError: PropTypes.bool,
  benefits: PropTypes.arrayOf(PropTypes.shape({})),
  stores: PropTypes.arrayOf(PropTypes.shape({})),
};

export default Benefits;
