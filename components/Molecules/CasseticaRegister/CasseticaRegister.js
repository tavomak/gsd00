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

// Full-screen registration over the CASSÉTICA landing (QR entry point only).
const CasseticaRegister = () => {
  const { t, lang } = useTranslation('cassetica');
  const router = useRouter();
  const [open, setOpen] = useState(true);
  const [status, setStatus] = useState('idle'); // idle | sending | sent | error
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
    document.body.classList.add('overflow-hidden');
    return () => document.body.classList.remove('overflow-hidden');
  }, [open]);

  const renderCaptcha = () => {
    if (!window.turnstile || !widgetRef.current || widgetId.current !== null)
      return;
    widgetId.current = window.turnstile.render(widgetRef.current, {
      sitekey: SITE_KEY,
      language: lang,
      callback: setCaptcha,
      'expired-callback': () => setCaptcha(''),
    });
  };

  const onSubmit = async (form) => {
    setStatus('sending');
    const { t: qr, utm_source: source, utm_campaign: campaign } = router.query;
    const res = await fetch('/api/cassetica/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ...form,
        t: qr,
        turnstileToken: captcha,
        locale: lang,
        ref: [source, campaign].filter(Boolean).join('/') || 'qr', // print QR has no UTMs
      }),
    }).catch(() => null);

    if (res?.ok) {
      setStatus('sent');
      overlayRef.current?.scrollTo({ top: 0 }); // the confirmation is short: show it from the top
      window.dataLayer?.push({ event: 'cassetica_register' });
      return;
    }
    setStatus('error');
    setCaptcha('');
    window.turnstile?.reset(widgetId.current);
  };

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="cr-title"
      ref={overlayRef}
      className="fixed inset-0 z-50 overflow-y-auto bg-white text-[#101010]"
    >
      <Script
        src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit"
        onReady={renderCaptcha}
      />
      <div className="w-full max-w-md px-5 py-8 mx-auto md:py-14">
        <div className="flex items-center justify-between mb-8">
          <Image
            src="/cassetica/logo.png"
            alt="CASSÉTICA®"
            width={2172}
            height={724}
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
            <p className="mb-8 text-lg">{t('register.sent_text')}</p>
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
              {status === 'error' && t('register.error')}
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
    </div>
  );
};

export default CasseticaRegister;
