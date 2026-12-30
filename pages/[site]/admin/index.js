import { useEffect, useState } from 'react';
import { FaRegEnvelope } from 'react-icons/fa6';
import { useRouter } from 'next/router';
import PropTypes from 'prop-types';
import useTranslation from 'next-translate/useTranslation';
import { getSiteConfig } from '@/config/sites';
import { getAdmin } from '@/utils/cassetica/session';
import { CODE_RE, localePrefix } from '@/utils/cassetica/helpers';
import { ADMIN_PATH, adminHome } from '@/utils/cassetica/adminPage';
import Layout from '@/components/Templates/Layout';
import { Brands } from '@/components/Templates/AdminLayout';
import Button from '@/components/Atoms/Button';
import { CARD, FIELD, LINK_BTN } from '@/components/Atoms/AdminUi';

// /admin = login + entry point. Logged in → `next` or the role's home. ?q=CODE comes from the
// QR in code emails already sent: it goes to the redemption page for that code.
export async function getServerSideProps({ req, res, params, query, locale }) {
  res.setHeader('Cache-Control', 'private, no-store');
  const siteKey = getSiteConfig(params.site).key;
  const q = String(query.q || '')
    .trim()
    .toUpperCase();
  let next = ADMIN_PATH.test(query.next || '') ? query.next : '';
  if (CODE_RE.test(q))
    next = `/admin/cassetica/canjear?q=${encodeURIComponent(q)}`;
  try {
    const admin = await getAdmin(req);
    if (admin)
      return {
        redirect: {
          destination: `${localePrefix(locale)}${next || adminHome(admin)}`,
          permanent: false,
        },
      };
    return { props: { siteKey, error: query.error || null, next } };
  } catch (error) {
    console.error('Admin login page failed', error);
    return { props: { siteKey, error: 'server', next } };
  }
}

const Login = ({ error, next }) => {
  const { t, lang } = useTranslation('admin');
  const router = useRouter();
  const [status, setStatus] = useState('idle'); // idle | sending | sent | verifying
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  // Errors stay inline until the next attempt (not in a toast that vanishes).
  const [message, setMessage] = useState(error ? t('error_server') : '');

  // A server error arrives as a prop (shown above): clean it from the URL.
  useEffect(() => {
    if (!error) return;
    router.replace('/admin', undefined, { shallow: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [error]);

  const post = (body) =>
    fetch('/api/cassetica/admin/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, locale: lang, ...body }),
    }).catch(() => null);

  const sendCode = async (e) => {
    e?.preventDefault();
    setStatus('sending');
    setMessage('');
    const res = await post({});
    setCode('');
    if (res?.ok) {
      setStatus('sent');
      return;
    }
    setStatus('idle');
    setMessage(t('error_send'));
  };

  const verify = async (e) => {
    e.preventDefault();
    setStatus('verifying');
    setMessage('');
    // next: back to the page that asked for login (e.g. a scanned code).
    const res = await post({ action: 'verify', code, next });
    const data = res ? await res.json().catch(() => ({})) : {};
    if (res?.ok) {
      window.location.assign(data.redirect); // full load: the page reads the new session cookie
      return;
    }
    setStatus('sent');
    setMessage(
      t(
        ['code_invalid', 'code_expired'].includes(data.error)
          ? `err_${data.error}`
          : 'error_send'
      )
    );
  };

  const alert = message && (
    <p role="alert" className="mb-4 text-sm text-left text-red-300">
      {message}
    </p>
  );

  const codeStep = status === 'sent' || status === 'verifying';

  return (
    <div className="flex flex-col items-center justify-center w-full px-6 py-12 admin min-h-dvh">
      <div className={`w-full max-w-sm text-center ${CARD}`}>
        <Brands className="justify-center mb-8" />
        {codeStep ? (
          <form onSubmit={verify} aria-live="polite">
            <FaRegEnvelope
              aria-hidden="true"
              className="mx-auto mb-4 text-4xl text-primary-color"
            />
            <h2 className="mb-3 text-2xl font-bold uppercase">
              {t('sent_title')}
            </h2>
            <p className="mb-2 text-sm text-white/80">
              {t('link_sent', { email })}
            </p>
            <p className="mb-6 text-xs text-white/60">{t('link_expires')}</p>
            <label htmlFor="admin-code" className="block mb-4 text-left">
              <span className="block mb-2 ml-5 text-xs font-bold uppercase text-primary-color">
                {t('code_label')}
              </span>
              <input
                id="admin-code"
                required
                autoComplete="one-time-code"
                inputMode="numeric"
                pattern="[0-9]{6}"
                maxLength={6}
                value={code}
                onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
                className={`w-full text-center text-2xl tracking-[0.5em] ${FIELD}`}
              />
            </label>
            {alert}
            {/* Not pre-disabled: with < 6 digits the browser says what's missing (pattern). */}
            <Button
              submit
              loading={status === 'verifying'}
              className="justify-center w-full mb-3 btn btn-primary active"
            >
              {t('verify_button')}
            </Button>
            <div className="flex justify-between gap-4">
              <button
                type="button"
                onClick={() => sendCode()}
                className={LINK_BTN}
              >
                {t('resend_code')}
              </button>
              <button
                type="button"
                onClick={() => {
                  setMessage('');
                  setStatus('idle');
                }}
                className={LINK_BTN}
              >
                {t('use_other_email')}
              </button>
            </div>
          </form>
        ) : (
          <form onSubmit={sendCode}>
            <h2 className="mb-2 text-2xl font-bold uppercase">{t('title')}</h2>
            <p className="mb-6 text-sm text-white/70">{t('login_intro')}</p>
            <label htmlFor="admin-email" className="block mb-4 text-left">
              <span className="block mb-2 ml-5 text-xs font-bold uppercase text-primary-color">
                {t('email')}
              </span>
              <input
                id="admin-email"
                name="email"
                type="email"
                required
                autoComplete="email"
                inputMode="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className={`w-full ${FIELD}`}
              />
            </label>
            {alert}
            <Button
              submit
              loading={status === 'sending'}
              className="justify-center w-full btn btn-primary"
            >
              {status === 'sending' ? t('sending') : t('send_link')}
            </Button>
          </form>
        )}
      </div>
    </div>
  );
};

Login.propTypes = { error: PropTypes.string, next: PropTypes.string };

const AdminLogin = ({ error, next }) => {
  const { t } = useTranslation('admin');
  return (
    <Layout title={t('title')} noindex noChrome>
      <Login error={error} next={next} />
    </Layout>
  );
};

AdminLogin.propTypes = { error: PropTypes.string, next: PropTypes.string };

export default AdminLogin;
