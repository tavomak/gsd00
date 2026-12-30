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
import { formatDiscount } from '@/utils/cassetica/helpers';
import useNotify from '@/hooks/useNotify';

const SECTION = 'p-4 mb-4 border rounded-lg border-white/10';
const LABEL = 'block mb-1 ml-5 text-xs font-bold uppercase text-primary-color';
const API = '/api/cassetica/admin/update';
const ERRORS = [
  'email_taken',
  'name',
  'email',
  'phone',
  'soldout',
  'used',
  'has_code',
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
    if (field === 'verified' || field === 'marketing')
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

// One registration / code: person data, redemption, code actions and history.
// Used by /admin/cassetica/canjear (by code) and /admin/cassetica/registros/[id] (by person).
// onChanged(code) asks the page to reload its server data (code may be a new one).
const AdminDetail = ({
  detail,
  onChanged,
  stores,
  isSuper,
  ownStoreId = null,
}) => {
  const { t, lang } = useTranslation('admin');
  const [notification] = useNotify();
  const { run, busy, error } = useAdminAction(ERRORS);
  const [confirm, confirmDialog] = useConfirm();
  const [editing, setEditing] = useState(''); // '' | 'person' | 'redeem'
  const [form, setForm] = useState({});
  const [initial, setInitial] = useState({}); // form as opened, to detect unsaved edits
  const [storeId, setStoreId] = useState('');

  const userId = detail?.user_id ?? detail?.id ?? null;
  const used = Boolean(detail?.used_at);
  const canRedeem = Boolean(detail?.code && userId && !used);
  // Store staff can only correct or undo their own store's redemptions (enforced server-side too).
  const canFix = isSuper || detail?.used_store_id === ownStoreId;

  // Fresh server data (after an action): back to the read-only view.
  useEffect(() => {
    setEditing('');
    setStoreId('');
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
            verified: Boolean(detail.verified_at),
            marketing: Boolean(detail.marketing_consent_at),
          }
        : {
            storeId: detail.used_store_id || '',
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
        usedAt: new Date(form.usedAt).toISOString(),
      },
      'saved',
      () => {
        setEditing('');
        onChanged(detail.code);
      }
    );
  };
  const redeem = () =>
    call(
      'redeem',
      API,
      { action: 'redeem', code: detail.code, storeId: Number(storeId) },
      'redeemed',
      () => onChanged(detail.code)
    );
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
  const generate = () =>
    call('gen', API, { action: 'generate', userId }, 'generated', ({ code }) =>
      onChanged(code)
    );
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(detail.code);
      notification('success', t('copied'), { toastId: 'copied' });
    } catch {
      // Clipboard blocked: the code stays visible and selectable.
    }
  };

  let status = t('status_unassigned');
  if (used)
    status = t('status_used', {
      date: new Date(detail.used_at).toLocaleString(lang),
      store: detail.store,
    });
  else if (canRedeem) status = t('status_ready');

  return (
    <div className={`${CARD} max-w-2xl`}>
      {confirmDialog}
      <div className="mb-4">
        <p className="text-xs font-bold uppercase text-primary-color">
          {detail.code ? t('col_code') : t('col_name')}
        </p>
        <h3 className="text-2xl font-bold [overflow-wrap:anywhere] md:text-3xl">
          {detail.code || detail.name}
        </h3>
        {detail.code && (
          <p className="text-lg">
            {formatDiscount(detail.discount_value, detail.discount_unit, lang)}
          </p>
        )}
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
            <p className="text-sm">{status}</p>
          </div>
        </div>
      ) : (
        <p
          className={`mb-4 font-bold ${canRedeem ? 'text-primary-color' : 'text-white/60'}`}
        >
          {detail.code ? status : t('no_code')}
        </p>
      )}

      {/* Person: view / edit */}
      {userId && editing !== 'person' && (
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
              <Badge on={Boolean(detail.verified_at)}>
                {t(detail.verified_at ? 'badge_verified' : 'badge_unverified')}
              </Badge>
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
          <label
            htmlFor="edit-verified"
            className="flex items-center gap-3 mb-2 text-sm"
          >
            <input
              id="edit-verified"
              type="checkbox"
              checked={form.verified}
              onChange={set('verified')}
              className="accent-[#f8b133]"
            />
            {t('badge_verified')}
          </label>
          {detail.code && !form.verified && (
            <p role="alert" className="mb-2 ml-7 text-xs text-primary-color">
              {t('unverify_has_code')}
            </p>
          )}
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
        <section className={`${SECTION} space-y-2`}>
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
            disabled={isSuper && !storeId}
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
              disabled={isSuper && !form.storeId}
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

      {/* Code: generate / regenerate / copy */}
      <div className="flex flex-wrap gap-2 mb-4">
        {!detail.code && userId && (
          <Button
            loading={busy === 'gen'}
            onClick={generate}
            className="justify-center flex-1 btn btn-primary"
          >
            {t('generate_code')}
          </Button>
        )}
        {detail.code && !used && (
          <Button
            loading={busy === 'regen'}
            onClick={regenerate}
            className="justify-center flex-1 btn btn-danger"
          >
            {t('regenerate_code')}
          </Button>
        )}
        {detail.code && (
          <Button
            onClick={copy}
            className="justify-center flex-1 btn btn-primary"
          >
            {t('copy_code')}
          </Button>
        )}
        <div className="w-full empty:hidden">
          <ErrorNote error={error} ids={['gen', 'regen']} />
        </div>
      </div>

      {userId && (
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
    id: PropTypes.number,
    user_id: PropTypes.number,
    code: PropTypes.string,
    discount_value: PropTypes.string,
    discount_unit: PropTypes.string,
    used_at: PropTypes.string,
    used_store_id: PropTypes.number,
    store: PropTypes.string,
    name: PropTypes.string,
    email: PropTypes.string,
    phone: PropTypes.string,
    verified_at: PropTypes.string,
    marketing_consent_at: PropTypes.string,
  }).isRequired,
  onChanged: PropTypes.func.isRequired,
  stores: PropTypes.arrayOf(PropTypes.shape({})).isRequired,
  isSuper: PropTypes.bool.isRequired,
  ownStoreId: PropTypes.number,
};

export default AdminDetail;
