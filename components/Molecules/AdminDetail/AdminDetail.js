import { useEffect, useState } from 'react';
import PropTypes from 'prop-types';
import useTranslation from 'next-translate/useTranslation';
import { FaCircleCheck } from 'react-icons/fa6';
import Button from '@/components/Atoms/Button';
import {
  Badge,
  CARD,
  ErrorNote,
  FIELD,
  LINK_BTN,
  StoreSelect,
  useAdminAction,
  useConfirm,
} from '@/components/Atoms/AdminUi';
import useNotify from '@/hooks/useNotify';

const SECTION = 'p-4 mb-4 border rounded-lg border-white/10';
const LABEL = 'block mb-1 ml-5 text-xs font-bold uppercase text-primary-color';
const API = '/api/cassetica/admin/update';
const ERRORS = [
  'email_taken',
  'name',
  'email',
  'phone',
  'used',
  'has_active',
  'benefit_inactive',
  'not_used',
  'invalid',
  'other_store',
];

// datetime-local wants local time without seconds or zone.
const toLocalInput = (iso) => {
  const d = new Date(iso);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 16);
};

const Row = ({ label, children }) => (
  <div className="flex justify-between gap-4">
    <dt className="text-white/60">{label}</dt>
    <dd className="min-w-0 text-right [overflow-wrap:anywhere]">{children}</dd>
  </div>
);

Row.propTypes = {
  label: PropTypes.string.isRequired,
  children: PropTypes.node,
};

const Field = ({ id, label, ...input }) => (
  <label htmlFor={id} className="block mb-3">
    <span className={LABEL}>{label}</span>
    <input id={id} className={`w-full ${FIELD}`} {...input} />
  </label>
);

Field.propTypes = {
  id: PropTypes.string.isRequired,
  label: PropTypes.string.isRequired,
};

// History is fetched each time the section is opened (always fresh after edits). query: `userId=5` or `pool=1`.
export const History = ({ query, stores, title }) => {
  const { t, lang } = useTranslation('admin');
  // Stored values are raw text: make booleans, store ids and dates readable.
  const show = (field, v) => {
    if (v == null) return '—';
    if (['marketing', 'benefit_active'].includes(field))
      return t(v === 'true' ? 'yes' : 'no');
    if (field === 'used_store_id')
      return stores.find((s) => String(s.id) === v)?.name || v;
    if (field === 'used_at') return new Date(v).toLocaleString(lang);
    return v;
  };
  const [items, setItems] = useState(null);
  const load = async (e) => {
    if (!e.currentTarget.open) return;
    const res = await fetch(`/api/cassetica/admin/update?${query}`).catch(
      () => null
    );
    setItems(res?.ok ? (await res.json()).history : []);
  };
  return (
    <details onToggle={load} className={SECTION}>
      <summary className="text-xs font-bold uppercase cursor-pointer text-primary-color">
        {title || t('history')}
      </summary>
      {items === null && (
        <p role="status" className="mt-3 text-sm text-white/60">
          {t('loading')}
        </p>
      )}
      {items?.length === 0 && (
        <p className="mt-3 text-sm text-white/60">{t('history_empty')}</p>
      )}
      {items?.length > 0 && (
        <ul className="mt-3 space-y-2 text-xs">
          {items.map((h) => (
            <li
              key={h.id}
              className="pb-2 border-b border-white/10 last:border-0"
            >
              <p className="text-white/60">
                {new Date(h.at).toLocaleString(lang)} · {h.admin_email}
              </p>
              <p>
                {h.code && !h.field.startsWith('code') && `${h.code} · `}
                {t(`field_${h.field}`)}: {show(h.field, h.old_value)} →{' '}
                {show(h.field, h.new_value)}
              </p>
            </li>
          ))}
        </ul>
      )}
    </details>
  );
};

History.propTypes = {
  query: PropTypes.string.isRequired,
  stores: PropTypes.arrayOf(PropTypes.shape({})).isRequired,
  title: PropTypes.string,
};

const RADIO =
  'flex items-start gap-3 p-3 border rounded-lg cursor-pointer border-white/15 has-[:checked]:border-primary-color has-[:checked]:bg-primary-color/10';

// Benefit picker: active ones, plus `keep` (the recorded one, even if now inactive).
const BenefitChoice = ({ benefits, value, onChange, keep = null, legend }) => {
  const options = benefits.filter((b) => b.active || b.id === keep);
  return (
    <fieldset className="space-y-2">
      <legend className={`${LABEL} !ml-0 mb-2`}>{legend}</legend>
      {options.map((b) => (
        <label key={b.id} htmlFor={`benefit-${b.id}`} className={RADIO}>
          <input
            id={`benefit-${b.id}`}
            type="radio"
            name="benefit"
            value={b.id}
            checked={String(value) === String(b.id)}
            onChange={() => onChange(String(b.id))}
            className="mt-1 accent-[#f8b133]"
          />
          <span className="min-w-0">
            <span className="block font-bold">{b.name}</span>
            {b.description && (
              <span className="block text-xs text-white/70">
                {b.description}
              </span>
            )}
          </span>
        </label>
      ))}
    </fieldset>
  );
};

BenefitChoice.propTypes = {
  benefits: PropTypes.arrayOf(PropTypes.shape({})).isRequired,
  value: PropTypes.oneOfType([PropTypes.string, PropTypes.number]).isRequired,
  onChange: PropTypes.func.isRequired,
  keep: PropTypes.number,
  legend: PropTypes.string.isRequired,
};

// One code with its person: redemption (cassette back → benefit), code actions, history.
// Used by /admin/cassetica/canjear (by code) and /admin/cassetica/registros/[id] (per person).
// onChanged(code) asks the page to reload its server data (code may be a new one).
const AdminDetail = ({
  detail,
  onChanged,
  stores,
  benefits,
  isSuper,
  ownStoreId = null,
  showPerson = true,
}) => {
  const { t, lang } = useTranslation('admin');
  const [notification] = useNotify();
  const { run, busy, error } = useAdminAction(ERRORS);
  const [confirm, confirmDialog] = useConfirm();
  const [editing, setEditing] = useState(''); // '' | 'person' | 'redeem'
  const [form, setForm] = useState({});
  const [initial, setInitial] = useState({}); // form as opened, to detect unsaved edits
  const [storeId, setStoreId] = useState('');
  const [benefitId, setBenefitId] = useState('');

  const userId = detail?.user_id ?? null;
  const used = Boolean(detail?.used_at);
  const canRedeem = Boolean(detail?.code && !used);
  const hasBenefits = benefits.some((b) => b.active);
  // Store staff can only correct or undo their own store's redemptions (enforced server-side too).
  const canFix = isSuper || detail?.used_store_id === ownStoreId;

  // Fresh server data (after an action): back to the read-only view.
  useEffect(() => {
    setEditing('');
    setStoreId('');
    setBenefitId('');
  }, [detail]);

  const call = run;

  // Unsaved edits: ask before cancelling or leaving the page (never when nothing changed).
  // ponytail: in-app links (sidebar) don't ask; add a routeChangeStart guard if edits get lost.
  const dirty =
    Boolean(editing) && JSON.stringify(form) !== JSON.stringify(initial);
  const cancelEdit = async () => {
    if (!dirty || (await confirm(t('confirm_discard'), t('discard'))))
      setEditing('');
  };
  useEffect(() => {
    if (!dirty) return undefined;
    const warn = (e) => e.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  const startEdit = (what) => {
    const values =
      what === 'person'
        ? {
            name: detail.name || '',
            email: detail.email || '',
            phone: detail.phone || '',
            marketing: Boolean(detail.marketing_consent_at),
          }
        : {
            storeId: detail.used_store_id || '',
            benefitId: detail.benefit_id || '',
            usedAt: toLocalInput(detail.used_at),
          };
    setForm(values);
    setInitial(values);
    setEditing(what);
  };
  const set = (key) => (e) =>
    setForm((f) => ({
      ...f,
      [key]: e.target.type === 'checkbox' ? e.target.checked : e.target.value,
    }));

  const savePerson = (e) => {
    e.preventDefault();
    call('save', API, { action: 'save', userId, ...form }, 'saved', () => {
      setEditing('');
      onChanged(detail.code);
    });
  };
  const saveRedeem = (e) => {
    e.preventDefault();
    call(
      'fix',
      API,
      {
        action: 'fix_redeem',
        code: detail.code,
        storeId: Number(form.storeId),
        benefitId: Number(form.benefitId),
        // Untouched minute-precision input: keep the exact original time (no fake change).
        usedAt:
          form.usedAt === initial.usedAt
            ? detail.used_at
            : new Date(form.usedAt).toISOString(),
      },
      'saved',
      () => {
        setEditing('');
        onChanged(detail.code);
      }
    );
  };
  const redeem = async () => {
    const benefit = benefits.find((b) => String(b.id) === benefitId);
    if (
      !(await confirm(
        t('confirm_redeem', { benefit: benefit?.name }),
        t('redeem'),
        false
      ))
    )
      return;
    call(
      'redeem',
      API,
      {
        action: 'redeem',
        code: detail.code,
        storeId: Number(storeId),
        benefitId: Number(benefitId),
      },
      'redeemed',
      () => onChanged(detail.code)
    );
  };
  const undo = async () =>
    (await confirm(t('confirm_undo'), t('undo_redeem'))) &&
    call(
      'undo',
      API,
      { action: 'undo_redeem', code: detail.code },
      'undone',
      () => onChanged(detail.code)
    );
  const regenerate = async () =>
    (await confirm(t('confirm_regenerate'), t('regenerate_code'))) &&
    call(
      'regen',
      API,
      { action: 'regenerate', code: detail.code },
      'regenerated',
      ({ code }) => onChanged(code)
    );
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(detail.code);
      notification('success', t('copied'), { toastId: 'copied' });
    } catch {
      // Clipboard blocked: the code stays visible and selectable.
    }
  };

  const status = used
    ? t('status_used', {
        date: new Date(detail.used_at).toLocaleString(lang),
        store: detail.store,
      })
    : t('status_ready');

  return (
    <div className={`${CARD} max-w-2xl`}>
      {confirmDialog}
      <div className="mb-4">
        <p className="text-xs font-bold uppercase text-primary-color">
          {t('col_code')}
        </p>
        <h3 className="text-2xl font-bold [overflow-wrap:anywhere] md:text-3xl">
          {detail.code}
        </h3>
      </div>

      {/* Redeemed: a big, unmistakable confirmation the store can show the customer. */}
      {used ? (
        <div
          role="status"
          className="flex items-center gap-3 p-4 mb-4 border-2 rounded-lg border-primary-color"
        >
          <FaCircleCheck
            aria-hidden="true"
            className="text-3xl shrink-0 text-primary-color"
          />
          <div className="min-w-0">
            <p className="text-xl font-bold uppercase text-primary-color">
              {t('redeemed_title')}
            </p>
            <p className="text-lg font-bold">
              {t('benefit_handed', { benefit: detail.benefit_name })}
            </p>
            <p className="text-sm">{status}</p>
          </div>
        </div>
      ) : (
        <p className="mb-4 font-bold text-primary-color">{status}</p>
      )}

      {/* Person: view / edit */}
      {showPerson && editing !== 'person' && (
        <section className={SECTION}>
          <dl className="mb-3 space-y-2 text-sm">
            <Row label={t('col_name')}>{detail.name}</Row>
            <Row label={t('col_email')}>
              <a href={`mailto:${detail.email}`} className="hover:underline">
                {detail.email}
              </a>
            </Row>
            <Row label={t('col_phone')}>
              <a
                href={`tel:${(detail.phone || '').replace(/[^\d+]/g, '')}`}
                className="hover:underline"
              >
                {detail.phone}
              </a>
            </Row>
          </dl>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-1.5">
              {detail.marketing_consent_at && (
                <Badge on>{t('col_marketing')}</Badge>
              )}
            </div>
            <button
              type="button"
              onClick={() => startEdit('person')}
              className={LINK_BTN}
            >
              {t('edit')}
            </button>
          </div>
        </section>
      )}
      {editing === 'person' && (
        <form onSubmit={savePerson} className={SECTION}>
          <Field
            id="edit-name"
            label={t('col_name')}
            value={form.name}
            onChange={set('name')}
            required
            autoComplete="off"
          />
          <Field
            id="edit-email"
            label={t('col_email')}
            type="email"
            value={form.email}
            onChange={set('email')}
            required
            autoComplete="off"
          />
          <Field
            id="edit-phone"
            label={t('col_phone')}
            type="tel"
            value={form.phone}
            onChange={set('phone')}
            required
            autoComplete="off"
          />
          {detail.marketing_consent_at && (
            <label
              htmlFor="edit-marketing"
              className="flex items-start gap-3 mb-4 text-sm"
            >
              <input
                id="edit-marketing"
                type="checkbox"
                checked={form.marketing}
                onChange={set('marketing')}
                className="mt-1 accent-[#f8b133]"
              />
              <span>
                {t('col_marketing')}
                <span className="block text-xs text-white/60">
                  {t('marketing_only_remove')}
                </span>
              </span>
            </label>
          )}
          <div className="flex gap-2">
            <Button
              submit
              loading={busy === 'save'}
              className="justify-center flex-1 btn btn-primary active"
            >
              {t('save')}
            </Button>
            <Button
              onClick={cancelEdit}
              className="justify-center flex-1 btn btn-primary"
            >
              {t('cancel')}
            </Button>
          </div>
          <ErrorNote error={error} ids={['save']} />
        </form>
      )}

      {/* Redemption: redeem / correct / undo */}
      {canRedeem && (
        <section className={`${SECTION} space-y-3`}>
          <p className="text-sm">{t('redeem_verify')}</p>
          {hasBenefits ? (
            <BenefitChoice
              benefits={benefits}
              value={benefitId}
              onChange={setBenefitId}
              legend={t('benefit_choose')}
            />
          ) : (
            <p role="alert" className="text-sm text-red-300">
              {t('no_benefits')}
            </p>
          )}
          {isSuper && (
            <StoreSelect
              value={storeId}
              onChange={setStoreId}
              stores={stores}
              label={t('store_select')}
            />
          )}
          <Button
            loading={busy === 'redeem'}
            disabled={!benefitId || (isSuper && !storeId)}
            onClick={redeem}
            className="justify-center w-full btn btn-primary active"
          >
            {t('redeem')}
          </Button>
          <ErrorNote error={error} ids={['redeem']} />
        </section>
      )}
      {used && canFix && editing !== 'redeem' && (
        <section className={`${SECTION} flex flex-wrap gap-2`}>
          <div className="w-full -mt-2 empty:hidden">
            <ErrorNote error={error} ids={['undo']} />
          </div>
          <Button
            onClick={() => startEdit('redeem')}
            className="justify-center flex-1 btn btn-primary"
          >
            {t('fix_redeem')}
          </Button>
          <Button
            loading={busy === 'undo'}
            onClick={undo}
            className="justify-center flex-1 btn btn-danger"
          >
            {t('undo_redeem')}
          </Button>
        </section>
      )}
      {editing === 'redeem' && (
        <form onSubmit={saveRedeem} className={`${SECTION} space-y-3`}>
          <BenefitChoice
            benefits={benefits}
            value={form.benefitId}
            onChange={(v) => setForm((f) => ({ ...f, benefitId: v }))}
            keep={detail.benefit_id}
            legend={t('field_benefit')}
          />
          {isSuper && (
            <StoreSelect
              value={form.storeId}
              onChange={(v) => setForm((f) => ({ ...f, storeId: v }))}
              stores={stores}
              label={t('store_select')}
            />
          )}
          <Field
            id="edit-used-at"
            label={t('field_used_at')}
            type="datetime-local"
            value={form.usedAt}
            max={toLocalInput(new Date().toISOString())}
            onChange={set('usedAt')}
            required
          />
          <div className="flex gap-2">
            <Button
              submit
              loading={busy === 'fix'}
              disabled={!form.benefitId || (isSuper && !form.storeId)}
              className="justify-center flex-1 btn btn-primary active"
            >
              {t('save')}
            </Button>
            <Button
              onClick={cancelEdit}
              className="justify-center flex-1 btn btn-primary"
            >
              {t('cancel')}
            </Button>
          </div>
          <ErrorNote error={error} ids={['fix']} />
        </form>
      )}

      {/* Code: regenerate / copy */}
      <div className="flex flex-wrap gap-2 mb-4">
        {!used && (
          <Button
            loading={busy === 'regen'}
            onClick={regenerate}
            className="justify-center flex-1 btn btn-danger"
          >
            {t('regenerate_code')}
          </Button>
        )}
        <Button
          onClick={copy}
          className="justify-center flex-1 btn btn-primary"
        >
          {t('copy_code')}
        </Button>
        <div className="w-full empty:hidden">
          <ErrorNote error={error} ids={['regen']} />
        </div>
      </div>

      {showPerson && (
        <History
          key={`${userId}-${detail.code}-${detail.used_at}`}
          query={`userId=${userId}`}
          stores={stores}
        />
      )}
    </div>
  );
};

AdminDetail.propTypes = {
  detail: PropTypes.shape({
    user_id: PropTypes.number,
    code: PropTypes.string,
    used_at: PropTypes.string,
    used_store_id: PropTypes.number,
    benefit_id: PropTypes.number,
    benefit_name: PropTypes.string,
    store: PropTypes.string,
    name: PropTypes.string,
    email: PropTypes.string,
    phone: PropTypes.string,
    marketing_consent_at: PropTypes.string,
  }).isRequired,
  onChanged: PropTypes.func.isRequired,
  stores: PropTypes.arrayOf(PropTypes.shape({})).isRequired,
  benefits: PropTypes.arrayOf(PropTypes.shape({})).isRequired,
  isSuper: PropTypes.bool.isRequired,
  ownStoreId: PropTypes.number,
  showPerson: PropTypes.bool,
};

export default AdminDetail;
