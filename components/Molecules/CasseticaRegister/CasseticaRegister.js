import { useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import Script from 'next/script';
import { useRouter } from 'next/router';
import { useForm } from 'react-hook-form';
import useTranslation from 'next-translate/useTranslation';
import PropTypes from 'prop-types';
import Button from '@/components/Atoms/Button';

const SITE_KEY = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;
const RESEND_WAIT = 60; // seconds, same cooldown as the API
// API error → message key (register.error_*); anything else → register.error.
const ERRORS = ['invalid', 'captcha', 'email'];

const Field = ({
  name,
  type = 'text',
  autoComplete,
  inputMode,
  t,
  register,
  errors,
  rules,
}) => (
  <label htmlFor={`cr-${name}`} className="block mb-4">
    <span className="block mb-1 text-sm font-bold uppercase">
      {t(`register.${name}`)}
    </span>
    <input
      id={`cr-${name}`}
      type={type}
      autoComplete={autoComplete}
      inputMode={inputMode}
      aria-invalid={errors[name] ? 'true' : 'false'}
      className="w-full px-3 py-3 text-base bg-white border-2 border-[#111] aria-[invalid=true]:border-red-700 focus:outline-none focus:ring-2 focus:ring-[#f6c6a0]"
      {...register(name, rules)}
    />
    {errors[name] && (
      <span className="block mt-1 text-sm text-red-700">
        {t(`register.${name}_error`)}
      </span>
    )}
  </label>
);

Field.propTypes = {
  name: PropTypes.string.isRequired,
  type: PropTypes.string,
  autoComplete: PropTypes.string,
  inputMode: PropTypes.string,
  t: PropTypes.func.isRequired,
  register: PropTypes.func.isRequired,
  errors: PropTypes.shape({}).isRequired,
  rules: PropTypes.shape({}),
};

// Full-screen registration over the CASSÉTICA landing (QR entry point only). A native modal
// <dialog>: focus stays inside, the landing behind is inert.
const CasseticaRegister = () => {
  const { t, lang } = useTranslation('cassetica');
  const router = useRouter();
  const [open, setOpen] = useState(true);
  const [status, setStatus] = useState('idle'); // idle | sending | sent | error
  const [error, setError] = useState('');
  const [captchaFailed, setCaptchaFailed] = useState(false);
  const [sent, setSent] = useState({ email: '', resend: '' });
  const [wait, setWait] = useState(0); // seconds until "Reenviar" is allowed
  // Keep ?t= and UTMs on the language switch. Read after mount: the static page has no query
  // on the server, and router.asPath there is the rewritten /83s/... path (hydration mismatch).
  const [search, setSearch] = useState('');
  useEffect(() => setSearch(window.location.search), []);
  const [captcha, setCaptcha] = useState('');
  const widgetRef = useRef(null);
  const overlayRef = useRef(null);
  const widgetId = useRef(null);
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm();

  useEffect(() => {
    if (!open) return undefined;
    if (!overlayRef.current?.open) overlayRef.current?.showModal();
    document.body.classList.add('overflow-hidden');
    return () => document.body.classList.remove('overflow-hidden');
  }, [open]);

  useEffect(() => {
    if (!wait) return undefined;
    const id = setTimeout(() => setWait((w) => w - 1), 1000);
    return () => clearTimeout(id);
  }, [wait]);

  const renderCaptcha = () => {
    if (!window.turnstile || !widgetRef.current || widgetId.current !== null)
      return;
    widgetId.current = window.turnstile.render(widgetRef.current, {
      sitekey: SITE_KEY,
      language: lang,
      callback: (token) => {
        setCaptcha(token);
        setCaptchaFailed(false);
      },
      'expired-callback': () => setCaptcha(''),
      'error-callback': () => setCaptchaFailed(true),
    });
  };

  const post = (body) =>
    fetch('/api/cassetica/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    }).catch(() => null);
  const errorOf = async (res) => {
    const code = res ? (await res.json().catch(() => ({}))).error : '';
    return ERRORS.includes(code) ? code : 'other';
  };

  const onSubmit = async (form) => {
    setStatus('sending');
    const { t: qr, utm_source: source, utm_campaign: campaign } = router.query;
    const res = await post({
      ...form,
      t: qr,
      turnstileToken: captcha,
      locale: lang,
      ref: [source, campaign].filter(Boolean).join('/') || 'qr', // print QR has no UTMs
    });
    // The captcha token is single use. On success its node unmounts: drop the widget so
    // "Corregir email" renders a fresh one; on error reset it in place.
    setCaptcha('');
    if (res?.ok) {
      window.turnstile?.remove(widgetId.current);
      widgetId.current = null;
      setSent({ email: form.email, resend: (await res.json()).resend });
      setWait(RESEND_WAIT);
      setStatus('sent');
      overlayRef.current?.scrollTo({ top: 0 }); // the confirmation is short: show it from the top
      window.dataLayer?.push({ event: 'cassetica_register' });
      return;
    }
    window.turnstile?.reset(widgetId.current);
    setError(await errorOf(res));
    setStatus('error');
  };

  const resend = async () => {
    setWait(RESEND_WAIT);
    const res = await post({ resend: sent.resend });
    setError(res?.ok ? 'resent' : await errorOf(res));
  };
  const editEmail = () => {
    setError('');
    setStatus('idle');
  };

  // Widget node exists again after "Corregir email": render the captcha into it.
  useEffect(() => {
    if (status === 'idle') renderCaptcha();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status]);

  if (!open) return null;

  return (
    <dialog
      aria-labelledby="cr-title"
      ref={overlayRef}
      // Esc doesn't dismiss the gate: the landing behind is for after registering.
      onCancel={(e) => e.preventDefault()}
      className="fixed inset-0 z-50 w-full h-full max-w-none max-h-none p-0 m-0 overflow-y-auto bg-white text-[#101010]"
    >
      <Script
        src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit"
        onReady={renderCaptcha}
        onError={() => setCaptchaFailed(true)}
      />
      <div className="w-full max-w-md px-5 py-8 mx-auto md:py-14">
        <div className="flex items-center justify-between mb-8">
          <Image
            src="/cassetica/logo.png"
            alt="CASSÉTICA®"
            width={1110}
            height={203}
            sizes="220px"
            priority
            className="w-[180px] h-auto brightness-105 mix-blend-multiply"
          />
          <Link
            href={`/cassetica/qr${search}`}
            locale={lang === 'es' ? 'en' : 'es'}
            className="text-xs font-bold uppercase hover:underline"
          >
            {lang === 'es' ? 'EN' : 'ES'}
          </Link>
        </div>

        {status === 'sent' ? (
          <div aria-live="polite">
            <h2
              id="cr-title"
              className="mb-4 text-3xl font-black tracking-[-.05em]"
            >
              {t('register.sent_title')}
            </h2>
            <p className="mb-2 text-lg">
              {t('register.sent_text', { email: sent.email })}
            </p>
            <p className="mb-6 text-sm">{t('register.sent_spam')}</p>
            <div className="flex flex-wrap gap-x-6 gap-y-2 mb-4 text-sm">
              <button
                type="button"
                onClick={resend}
                disabled={wait > 0}
                className="font-bold underline min-h-11 disabled:no-underline disabled:opacity-60"
              >
                {wait > 0
                  ? t('register.resend_wait', { n: wait })
                  : t('register.resend')}
              </button>
              <button
                type="button"
                onClick={editEmail}
                className="font-bold underline min-h-11"
              >
                {t('register.edit_email')}
              </button>
            </div>
            <p aria-live="polite" className="mb-8 text-sm">
              {error === 'resent' && t('register.resent')}
              {error && error !== 'resent' && (
                <span className="text-red-700">
                  {t(
                    error === 'other'
                      ? 'register.error'
                      : `register.error_${error}`
                  )}
                </span>
              )}
            </p>
            <Button
              className="px-6 py-3 font-bold text-white uppercase bg-[#111]"
              onClick={() => setOpen(false)}
            >
              {t('register.see_landing')}
            </Button>
          </div>
        ) : (
          <form onSubmit={handleSubmit(onSubmit)} noValidate>
            <h2
              id="cr-title"
              className="mb-2 text-3xl font-black tracking-[-.05em]"
            >
              {t('register.title')}
            </h2>
            <p className="mb-6 text-base">{t('register.intro')}</p>

            <Field
              name="name"
              autoComplete="name"
              t={t}
              register={register}
              errors={errors}
              rules={{ required: true, minLength: 2, maxLength: 100 }}
            />
            <Field
              name="email"
              type="email"
              autoComplete="email"
              inputMode="email"
              t={t}
              register={register}
              errors={errors}
              rules={{
                required: true,
                pattern: /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/,
              }}
            />
            <Field
              name="phone"
              type="tel"
              autoComplete="tel"
              inputMode="tel"
              t={t}
              register={register}
              errors={errors}
              rules={{ required: true, pattern: /^\+?[\d\s().-]{6,20}$/ }}
            />

            {/* Honeypot: hidden from people, filled by bots. */}
            <div aria-hidden="true" className="absolute -left-[9999px]">
              <input
                tabIndex={-1}
                autoComplete="off"
                {...register('website')}
              />
            </div>

            <label htmlFor="cr-privacy" className="flex gap-3 mb-1 text-sm">
              <input
                id="cr-privacy"
                type="checkbox"
                className="mt-1 accent-[#111]"
                aria-invalid={errors.privacy ? 'true' : 'false'}
                {...register('privacy', { required: true })}
              />
              <span>
                {t('register.privacy')}{' '}
                <Link
                  href="/privacidad"
                  target="_blank"
                  rel="noopener"
                  className="underline"
                >
                  {t('register.privacy_link')}
                </Link>
              </span>
            </label>
            {errors.privacy && (
              <span className="block mb-1 text-sm text-red-700">
                {t('register.privacy_error')}
              </span>
            )}
            <label
              htmlFor="cr-marketing"
              className="flex gap-3 mt-3 mb-6 text-sm"
            >
              <input
                id="cr-marketing"
                type="checkbox"
                className="mt-1 accent-[#111]"
                {...register('marketing')}
              />
              <span>{t('register.marketing')}</span>
            </label>

            <div ref={widgetRef} className="mb-4" />

            <p aria-live="polite" className="mb-4 text-sm text-red-700">
              {captchaFailed && t('register.error_captcha_load')}
              {!captchaFailed &&
                status === 'error' &&
                t(
                  error === 'other'
                    ? 'register.error'
                    : `register.error_${error}`
                )}
            </p>

            <Button
              submit
              loading={status === 'sending'}
              disabled={!captcha}
              className="justify-center w-full px-6 py-4 font-bold text-white uppercase bg-[#111]"
            >
              {t('register.submit')}
            </Button>
          </form>
        )}
      </div>
    </dialog>
  );
};

export default CasseticaRegister;
