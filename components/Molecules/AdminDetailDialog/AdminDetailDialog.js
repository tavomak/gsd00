import { useEffect, useRef, useState } from 'react';
import PropTypes from 'prop-types';
import useTranslation from 'next-translate/useTranslation';
import { FaXmark } from 'react-icons/fa6';
import { ToastContainer } from 'react-toastify';
import Button from '@/components/Atoms/Button';
import { Badge, CARD, FIELD, StoreSelect } from '@/components/Atoms/AdminUi';
import { formatDiscount } from '@/utils/cassetica/helpers';
import useNotify from '@/hooks/useNotify';

// A modal <dialog> renders in the browser top layer, above the page's ToastContainer,
// so the dialog has its own container.
const TOAST = { containerId: 'admin-dialog' };
const SECTION = 'p-4 mb-4 border rounded-lg border-white/10';
const LABEL = 'block mb-1 ml-5 text-xs font-bold uppercase text-primary-color';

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
    <dd className="text-right break-all">{children}</dd>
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

// History is fetched only when the section is opened.
const History = ({ userId, stores }) => {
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
    if (!e.currentTarget.open || items) return;
    const res = await fetch(
      `/api/cassetica/admin/update?userId=${userId}`
    ).catch(() => null);
    setItems(res?.ok ? (await res.json()).history : []);
  };
  return (
    <details onToggle={load} className={SECTION}>
      <summary className="text-xs font-bold uppercase cursor-pointer text-primary-color">
        {t('history')}
      </summary>
      {items === null && <p className="mt-3 text-sm text-white/60">…</p>}
      {items?.length === 0 && (
        <p className="mt-3 text-sm text-white/60">{t('history_empty')}</p>
      )}
      {items?.length > 0 && (
        <ul className="mt-3 space-y-2 text-xs">
          {items.map((h) => (
            <li
              key={`${h.at}-${h.field}`}
              className="pb-2 border-b border-white/10 last:border-0"
            >
              <p className="text-white/50">
                {new Date(h.at).toLocaleString(lang)} · {h.admin_email}
              </p>
              <p>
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
  userId: PropTypes.number.isRequired,
  stores: PropTypes.arrayOf(PropTypes.shape({})).isRequired,
};

// Native <dialog> (same pattern as Documentary): Esc, focus trap and backdrop for free.
// onChanged(nextCode?, userPatch?) asks the page to refresh its server data.
const AdminDetailDialog = ({ detail, onClose, onChanged, stores, isSuper }) => {
  const { t, lang } = useTranslation('admin');
  const ref = useRef(null);
  const [notification] = useNotify();
  const [busy, setBusy] = useState('');
  const [editing, setEditing] = useState(''); // '' | 'person' | 'redeem'
  const [form, setForm] = useState({});
  const [storeId, setStoreId] = useState('');

  const userId = detail?.user_id ?? detail?.id ?? null;
  const used = Boolean(detail?.used_at);
  const canRedeem = Boolean(detail?.code && userId && !used);

  useEffect(() => {
    if (detail && !ref.current?.open) ref.current?.showModal();
    if (!detail) ref.current?.close();
    setEditing('');
    setStoreId('');
  }, [detail]);

  const call = async (key, url, body, success, onOk) => {
    setBusy(key);
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    }).catch(() => null);
    const data = res ? await res.json().catch(() => ({})) : {};
    setBusy('');
    if (res?.ok) {
      notification('success', t(success), TOAST);
      onOk(data);
      return;
    }
    const known = [
      'email_taken',
      'name',
      'email',
      'phone',
      'soldout',
      'used',
      'has_code',
      'not_used',
      'invalid',
    ];
    notification(
      'error',
      t(known.includes(data.error) ? `err_${data.error}` : 'error_generic'),
      TOAST
    );
  };

  const startEdit = (what) => {
    setForm(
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
          }
    );
    setEditing(what);
  };
  const set = (key) => (e) =>
    setForm((f) => ({
      ...f,
      [key]: e.target.type === 'checkbox' ? e.target.checked : e.target.value,
    }));

  const savePerson = (e) => {
    e.preventDefault();
    call(
      'save',
      '/api/cassetica/admin/update',
      { action: 'save', userId, ...form },
      'saved',
      ({ user }) => {
        setEditing('');
        onChanged(detail.code, user);
      }
    );
  };
  const saveRedeem = (e) => {
    e.preventDefault();
    call(
      'fix',
      '/api/cassetica/admin/update',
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
      '/api/cassetica/admin/update',
      { action: 'redeem', code: detail.code, storeId: Number(storeId) },
      'redeemed',
      () => onChanged(detail.code)
    );
  const undo = () =>
    window.confirm(t('confirm_undo')) &&
    call(
      'undo',
      '/api/cassetica/admin/update',
      { action: 'undo_redeem', code: detail.code },
      'undone',
      () => onChanged(detail.code)
    );
  const regenerate = () =>
    window.confirm(t('confirm_regenerate')) &&
    call(
      'regen',
      '/api/cassetica/admin/update',
      { action: 'regenerate', code: detail.code },
      'regenerated',
      ({ code }) => onChanged(code)
    );
  const generate = () =>
    call(
      'gen',
      '/api/cassetica/admin/update',
      { action: 'generate', userId },
      'generated',
      ({ code }) => onChanged(code)
    );
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(detail.code);
      notification('success', t('copied'), { ...TOAST, toastId: 'copied' });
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
    // eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-noninteractive-element-interactions
    <dialog
      ref={ref}
      onClose={onClose}
      onClick={(e) => e.target === ref.current && onClose()}
      aria-labelledby="detail-title"
      className="w-[calc(100%-2rem)] max-w-lg max-h-[calc(100dvh-2rem)] overflow-y-auto p-0 text-white border rounded-lg bg-[#0d0d0d] border-white/15 backdrop:bg-black/80"
    >
      <ToastContainer containerId={TOAST.containerId} />
      {detail && (
        <div className="p-5 md:p-6">
          <div className="flex items-start justify-between gap-4 mb-4">
            <div className="min-w-0">
              <p className="text-xs font-bold uppercase text-primary-color">
                {detail.code ? t('col_code') : t('col_name')}
              </p>
              <h2
                id="detail-title"
                className="text-2xl font-bold break-all md:text-3xl"
              >
                {detail.code || detail.name}
              </h2>
              {detail.code && (
                <p className="text-lg">
                  {formatDiscount(
                    detail.discount_value,
                    detail.discount_unit,
                    lang
                  )}
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label={t('close')}
              className="grid w-10 h-10 border rounded-full shrink-0 place-items-center border-white/30 hover:border-primary-color hover:text-primary-color focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-color"
            >
              <FaXmark aria-hidden="true" />
            </button>
          </div>

          <p
            className={`mb-4 font-bold ${canRedeem ? 'text-primary-color' : 'text-white/60'}`}
          >
            {detail.code ? status : t('no_code')}
          </p>

          {/* Person: view / edit */}
          {userId && editing !== 'person' && (
            <section className={SECTION}>
              <dl className="mb-3 space-y-2 text-sm">
                <Row label={t('col_name')}>{detail.name}</Row>
                <Row label={t('col_email')}>
                  <a
                    href={`mailto:${detail.email}`}
                    className="hover:underline"
                  >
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
                    {t(
                      detail.verified_at ? 'badge_verified' : 'badge_unverified'
                    )}
                  </Badge>
                  {detail.marketing_consent_at && (
                    <Badge on>{t('col_marketing')}</Badge>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => startEdit('person')}
                  className="text-xs underline uppercase hover:text-primary-color"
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
                    <span className="block text-xs text-white/50">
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
                  onClick={() => setEditing('')}
                  className="justify-center flex-1 btn btn-primary"
                >
                  {t('cancel')}
                </Button>
              </div>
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
            </section>
          )}
          {used && editing !== 'redeem' && (
            <section className={`${SECTION} flex flex-wrap gap-2`}>
              <Button
                onClick={() => startEdit('redeem')}
                className="justify-center flex-1 btn btn-primary"
              >
                {t('fix_redeem')}
              </Button>
              <Button
                loading={busy === 'undo'}
                onClick={undo}
                className="justify-center flex-1 btn btn-primary"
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
                  onClick={() => setEditing('')}
                  className="justify-center flex-1 btn btn-primary"
                >
                  {t('cancel')}
                </Button>
              </div>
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
                className="justify-center flex-1 btn btn-primary"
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
          </div>

          {userId && (
            <History
              key={`${userId}-${detail.code}-${detail.used_at}`}
              userId={userId}
              stores={stores}
            />
          )}

          <Button
            onClick={onClose}
            className="justify-center w-full btn btn-primary"
          >
            {t('close')}
          </Button>
        </div>
      )}
    </dialog>
  );
};

AdminDetailDialog.propTypes = {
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
  }),
  onClose: PropTypes.func.isRequired,
  onChanged: PropTypes.func.isRequired,
  stores: PropTypes.arrayOf(PropTypes.shape({})).isRequired,
  isSuper: PropTypes.bool.isRequired,
};

export default AdminDetailDialog;
