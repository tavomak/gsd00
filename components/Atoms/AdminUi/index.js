import { useEffect, useRef, useState } from 'react';
import PropTypes from 'prop-types';
import useTranslation from 'next-translate/useTranslation';
import Button from '@/components/Atoms/Button';
import useNotify from '@/hooks/useNotify';

// Shared look for the /admin panel (83s: black, IBM Plex Mono, primary #f8b133).
// Focus ring comes from styles/components/admin.css (.admin :focus-visible).
export const FIELD =
  'px-5 py-3 text-base bg-transparent border rounded-full border-white/30 placeholder:text-white/50 focus:border-primary-color';
export const CARD = 'p-5 border rounded-lg border-white/15 md:p-6';
// Text-style buttons ("Editar", "Quitar"…) with a full touch target (44px).
export const LINK_BTN =
  'inline-flex items-center min-h-11 px-2 -mx-2 text-xs underline uppercase hover:text-primary-color';

export const Badge = ({ on = false, children }) => (
  <span
    className={`px-2 py-0.5 text-xs uppercase border rounded-full ${
      on
        ? 'border-primary-color text-primary-color'
        : 'border-white/30 text-white/70'
    }`}
  >
    {children}
  </span>
);

Badge.propTypes = { on: PropTypes.bool, children: PropTypes.node.isRequired };

export const StoreSelect = ({
  value,
  onChange,
  stores,
  label,
  className = 'w-full',
  ...rest
}) => (
  <select
    aria-label={label}
    value={value}
    onChange={(e) => onChange(e.target.value)}
    className={`${className} ${FIELD} [&>option]:bg-[#0d0d0d]`}
    {...rest}
  >
    <option value="">{label}</option>
    {stores.map((s) => (
      <option key={s.id} value={s.id}>
        {s.name}
      </option>
    ))}
  </select>
);

StoreSelect.propTypes = {
  value: PropTypes.oneOfType([PropTypes.string, PropTypes.number]).isRequired,
  onChange: PropTypes.func.isRequired,
  stores: PropTypes.arrayOf(PropTypes.shape({})).isRequired,
  label: PropTypes.string.isRequired,
  className: PropTypes.string,
};

// Case- and accent-insensitive match on name, email and code (client-side: the pilot has ~50 rows).
// ponytail: plain filter; switch to server search/pagination if lists grow past a few hundred.
const normalize = (v) =>
  String(v || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
export const matches = (row, query) => {
  const needle = normalize(query).trim();
  return (
    !needle ||
    [row.name, row.email, row.code].some((v) => normalize(v).includes(needle))
  );
};

// Registration filters (?estado= on /admin/cassetica/registros; the summary links to them).
// r.code = active code (not redeemed yet); r.redeemed = cassettes returned so far.
export const REG_STATES = {
  pendiente: (r) => Boolean(r.code),
  canjeado: (r) => r.redeemed > 0,
};

// Live filter box for a list (label visible, clear button).
export const SearchBox = ({ id, label, value, onChange, placeholder }) => (
  <label htmlFor={id} className="block mb-4">
    <span className="block mb-2 ml-5 text-xs font-bold uppercase text-white/70">
      {label}
    </span>
    <input
      id={id}
      type="search"
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      autoComplete="off"
      className={`w-full ${FIELD}`}
    />
  </label>
);

SearchBox.propTypes = {
  id: PropTypes.string.isRequired,
  label: PropTypes.string.isRequired,
  value: PropTypes.string.isRequired,
  onChange: PropTypes.func.isRequired,
  placeholder: PropTypes.string,
};

// Inline error for the action(s) named in `ids`; stays until the next action (no auto-dismiss).
export const ErrorNote = ({ error, ids }) =>
  error && ids.includes(error.key) ? (
    <p role="alert" className="mt-2 text-sm text-red-300">
      {error.message}
    </p>
  ) : null;

ErrorNote.propTypes = {
  error: PropTypes.shape({ key: PropTypes.string, message: PropTypes.string }),
  ids: PropTypes.arrayOf(PropTypes.string).isRequired,
};

// POST to an admin API. Success → toast; failure → `error` for an inline <ErrorNote>;
// expired session (401) → reload, which shows the login and keeps ?q= so it returns here.
// errors: API error codes with their own message, as `${prefix}${code}` in locales/*/admin.json.
export function useAdminAction(errors = [], prefix = 'err_') {
  const { t } = useTranslation('admin');
  const [notification] = useNotify();
  const [busy, setBusy] = useState('');
  const [error, setError] = useState(null);

  const run = async (key, url, body, success, onOk, toastOptions) => {
    setBusy(key);
    setError(null);
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    }).catch(() => null);
    const data = res ? await res.json().catch(() => ({})) : {};
    setBusy('');
    if (res?.status === 401) {
      window.location.reload();
      return;
    }
    if (!res?.ok) {
      setError({
        key,
        message: t(
          errors.includes(data.error)
            ? `${prefix}${data.error}`
            : 'error_generic'
        ),
      });
      return;
    }
    if (success)
      notification('success', t(success, { n: data.created }), toastOptions);
    onOk?.(data);
  };

  return { run, busy, error, clearError: () => setError(null) };
}

// Branded replacement for window.confirm: `await confirm(message, actionLabel, danger)` → bool.
// danger=false for a positive action (e.g. redeem): primary button instead of red.
// Render `dialog` once in the component. Cancel is first, so it gets the initial focus.
export function useConfirm() {
  const { t } = useTranslation('admin');
  const ref = useRef(null);
  const [ask, setAsk] = useState(null); // { message, label, danger, resolve }

  useEffect(() => {
    if (ask && !ref.current?.open) ref.current?.showModal();
  }, [ask]);

  const done = (ok) => {
    ask?.resolve(ok);
    setAsk(null);
    ref.current?.close();
  };
  const confirm = (message, label, danger = true) =>
    new Promise((resolve) => {
      setAsk({ message, label, danger, resolve });
    });

  const dialog = (
    <dialog
      ref={ref}
      onCancel={(e) => {
        e.preventDefault(); // Esc = cancel, through done() so the promise resolves
        done(false);
      }}
      aria-labelledby="confirm-message"
      className="admin w-[calc(100%-2rem)] max-w-sm p-5 text-white border rounded-lg bg-[#0d0d0d] border-white/15 backdrop:bg-black/80"
    >
      {ask && (
        <>
          <p id="confirm-message" className="mb-5 [overflow-wrap:anywhere]">
            {ask.message}
          </p>
          <div className="flex gap-2">
            <Button
              onClick={() => done(false)}
              className="justify-center flex-1 btn btn-primary"
            >
              {t('cancel')}
            </Button>
            <Button
              onClick={() => done(true)}
              className={`justify-center flex-1 btn ${ask.danger ? 'btn-danger' : 'btn-primary active'}`}
            >
              {ask.label}
            </Button>
          </div>
        </>
      )}
    </dialog>
  );

  return [confirm, dialog];
}
