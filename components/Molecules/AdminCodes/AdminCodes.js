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
  LINK_BTN,
  SearchBox,
  matches,
  useAdminAction,
  useConfirm,
} from '@/components/Atoms/AdminUi';
import { History } from '@/components/Molecules/AdminDetail';
import { formatDiscount } from '@/utils/cassetica/helpers';

const H2 = 'text-sm font-bold uppercase text-primary-color';
const UNITS = ['%', 'CLP', 'EUR', 'USD'];
const ERRORS = ['invalid', 'not_free'];

const ValueFields = ({ value, unit, onChange, t }) => (
  <>
    <input
      type="number"
      min="0"
      step="any"
      required
      aria-label={t('codes_value')}
      placeholder={t('codes_value')}
      value={value}
      onChange={(e) => onChange({ value: e.target.value, unit })}
      className={`w-full sm:w-32 ${FIELD}`}
    />
    <select
      aria-label={t('codes_unit')}
      value={unit}
      onChange={(e) => onChange({ value, unit: e.target.value })}
      className={`w-full sm:w-28 ${FIELD} [&>option]:bg-[#0d0d0d]`}
    >
      {UNITS.map((u) => (
        <option key={u} value={u}>
          {u}
        </option>
      ))}
    </select>
  </>
);

ValueFields.propTypes = {
  value: PropTypes.oneOfType([PropTypes.string, PropTypes.number]).isRequired,
  unit: PropTypes.string.isRequired,
  onChange: PropTypes.func.isRequired,
  t: PropTypes.func.isRequired,
};

// Pool of discount codes (super only): create in batch, edit or delete free ones.
// Assigned codes are read-only here; they are managed from the registration dialog.
const AdminCodes = ({ codes }) => {
  const { t, lang } = useTranslation('admin');
  const router = useRouter();
  const { run, busy, error } = useAdminAction(ERRORS, 'codes_err_');
  const [confirm, confirmDialog] = useConfirm();
  const [batch, setBatch] = useState({ count: '', value: '', unit: '%' });
  const [editing, setEditing] = useState(null); // { code, value, unit }
  const [query, setQuery] = useState('');

  const visible = codes.filter((c) => matches(c, query));

  const call = (key, body, success, done) =>
    run(key, '/api/cassetica/admin/update', body, success, () => {
      done?.();
      router.replace(router.asPath, undefined, { scroll: false });
    });

  const create = (e) => {
    e.preventDefault();
    call('create', { action: 'create_codes', ...batch }, 'codes_created', () =>
      setBatch((b) => ({ ...b, count: '' }))
    );
  };
  const save = (e) => {
    e.preventDefault();
    call(
      `save-${editing.code}`,
      { action: 'update_code', ...editing },
      'saved',
      () => setEditing(null)
    );
  };
  const remove = async (code) =>
    (await confirm(t('codes_confirm_delete', { code }), t('access_remove'))) &&
    call(`rm-${code}`, { action: 'delete_code', code }, 'codes_deleted');

  const status = (c) => {
    if (c.used_at) return [t('stats_used'), false];
    if (c.name) return [t('codes_assigned'), true];
    return [t('codes_free'), true];
  };

  return (
    <section>
      {confirmDialog}

      <form onSubmit={create} className={`${CARD} mb-4 space-y-3`}>
        <p className={H2}>{t('codes_generate')}</p>
        <div className="flex flex-col gap-2 sm:flex-row">
          <input
            type="number"
            min="1"
            max="500"
            required
            aria-label={t('codes_count')}
            placeholder={t('codes_count')}
            value={batch.count}
            onChange={(e) => setBatch((b) => ({ ...b, count: e.target.value }))}
            className={`w-full sm:w-32 ${FIELD}`}
          />
          <ValueFields
            value={batch.value}
            unit={batch.unit}
            onChange={(v) => setBatch((b) => ({ ...b, ...v }))}
            t={t}
          />
          <Button
            submit
            loading={busy === 'create'}
            className="justify-center btn btn-primary active sm:flex-1"
          >
            {t('codes_generate_button')}
          </Button>
        </div>
        <ErrorNote error={error} ids={['create']} />
        <p className="text-xs text-white/60">{t('codes_generate_hint')}</p>
      </form>

      <SearchBox
        id="codes-q"
        label={t('search_label_super')}
        value={query}
        onChange={setQuery}
      />
      <h3 className={`mb-4 ${H2}`}>
        {t('codes_title')} (
        {visible.length === codes.length
          ? codes.length
          : t('filtered_count', { n: visible.length, total: codes.length })}
        )
      </h3>
      <ul className="grid gap-2 md:grid-cols-2">
        {visible.map((c) => {
          const [label, on] = status(c);
          const free = !c.name;
          return (
            <li key={c.code} className={`${CARD} !p-4`}>
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-bold text-primary-color">{c.code}</p>
                  <p className="text-sm">
                    {formatDiscount(c.discount_value, c.discount_unit, lang)}
                  </p>
                  {c.name && (
                    <p className="text-xs truncate text-white/60">
                      {c.name} · {c.email}
                    </p>
                  )}
                </div>
                <Badge on={on}>{label}</Badge>
              </div>

              {free && editing?.code !== c.code && (
                <div className="flex gap-4 mt-1">
                  <button
                    type="button"
                    onClick={() =>
                      setEditing({
                        code: c.code,
                        value: Number(c.discount_value),
                        unit: c.discount_unit,
                      })
                    }
                    className={LINK_BTN}
                  >
                    {t('edit')}
                  </button>
                  <button
                    type="button"
                    disabled={busy === `rm-${c.code}`}
                    onClick={() => remove(c.code)}
                    className={`${LINK_BTN} text-red-300 hover:!text-red-400`}
                  >
                    {t('access_remove')}
                  </button>
                </div>
              )}
              {editing?.code === c.code && (
                <form
                  onSubmit={save}
                  className="flex flex-col gap-2 mt-3 sm:flex-row"
                >
                  <ValueFields
                    value={editing.value}
                    unit={editing.unit}
                    onChange={(v) => setEditing((e) => ({ ...e, ...v }))}
                    t={t}
                  />
                  <Button
                    submit
                    loading={busy === `save-${c.code}`}
                    className="justify-center btn btn-primary active"
                  >
                    {t('save')}
                  </Button>
                  <Button
                    onClick={() => setEditing(null)}
                    className="justify-center btn btn-primary"
                  >
                    {t('cancel')}
                  </Button>
                </form>
              )}
              <ErrorNote
                error={error}
                ids={[`save-${c.code}`, `rm-${c.code}`]}
              />
            </li>
          );
        })}
      </ul>
      <div className="mt-4">
        <History query="pool=1" stores={[]} title={t('history_pool')} />
      </div>
    </section>
  );
};

AdminCodes.propTypes = {
  codes: PropTypes.arrayOf(PropTypes.shape({})).isRequired,
};

export default AdminCodes;
