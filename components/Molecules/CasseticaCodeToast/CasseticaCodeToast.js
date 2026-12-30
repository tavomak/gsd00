import { useEffect, useState } from 'react';
import PropTypes from 'prop-types';
import { toast } from 'react-toastify';
import useTranslation from 'next-translate/useTranslation';
import { TOAST_COOKIE } from './cookie';

const readCookie = () => {
  const raw = document.cookie
    .split('; ')
    .find((c) => c.startsWith(`${TOAST_COOKIE}=`));
  if (!raw) return null;
  try {
    return JSON.parse(decodeURIComponent(raw.split('=').slice(1).join('=')));
  } catch {
    return null;
  }
};
const clearCookie = () => {
  document.cookie = `${TOAST_COOKIE}=; Path=/; Max-Age=0; SameSite=Lax`;
};

const CodeContent = ({ code, value, t }) => {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
    } catch {
      // Clipboard blocked: the code stays visible and selectable.
    }
  };
  return (
    <div className="font-[Arial,Helvetica,sans-serif] text-[#101010]">
      <p className="text-xs font-bold uppercase">
        {t('toast.title', { value })}
      </p>
      <p className="my-1 text-2xl font-black tracking-widest select-all">
        {code}
      </p>
      <p className="mb-3 text-xs">{t('toast.hint')}</p>
      <button
        type="button"
        onClick={copy}
        className="px-4 py-2 text-xs font-bold text-white uppercase bg-[#111]"
      >
        {copied ? t('code.copied') : t('code.copy')}
      </button>
    </div>
  );
};

CodeContent.propTypes = {
  code: PropTypes.string.isRequired,
  value: PropTypes.string,
  t: PropTypes.func.isRequired,
};

// After the magic link: shows the code (or why there is none) on the landing. The code toast
// stays until the person closes it; closing clears the cookie so it doesn't come back.
const CasseticaCodeToast = () => {
  const { t } = useTranslation('cassetica');

  useEffect(() => {
    const result = readCookie();
    if (!result) return;
    const base = {
      toastId: 'cassetica-code',
      position: 'top-center', // the cookie banner lives at the bottom
      className:
        '!bg-[#f6c6a0] !text-[#101010] !font-[Arial,Helvetica,sans-serif] !rounded-none',
      closeOnClick: false,
      draggable: false,
    };
    if (result.s === 'ok' && result.c) {
      window.dataLayer?.push({ event: 'cassetica_verified' });
      toast(<CodeContent code={result.c} value={result.v} t={t} />, {
        ...base,
        autoClose: false,
        onClose: clearCookie,
      });
      return;
    }
    clearCookie();
    toast(
      t(
        `code.${['soldout', 'invalid'].includes(result.s) ? result.s : 'error'}`
      ),
      {
        ...base,
        autoClose: 10000,
      }
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return null;
};

export default CasseticaCodeToast;
