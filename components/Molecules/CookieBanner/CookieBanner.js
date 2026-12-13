import { useEffect, useState } from 'react';
import Link from 'next/link';
import useTranslation from 'next-translate/useTranslation';
import Button from '@/components/Atoms/Button';
import { CONSENT_KEY } from '@/utils/constants';

// Consent Mode v2: the default ("denied") is set inline in _document before GTM loads.
const CookieBanner = () => {
  const { t } = useTranslation('common');
  const [open, setOpen] = useState(false);

  useEffect(() => {
    try {
      setOpen(!localStorage.getItem(CONSENT_KEY));
    } catch {
      // Storage blocked: keep the banner closed; consent stays "denied".
    }
  }, []);

  const choose = (value) => {
    try {
      localStorage.setItem(CONSENT_KEY, value);
    } catch {
      // Storage blocked: the choice applies to this page view only.
    }
    window.gtag?.('consent', 'update', { analytics_storage: value });
    setOpen(false);
  };

  if (!open) return null;

  return (
    <div
      role="region"
      aria-label={t('cookies.title')}
      className="fixed inset-x-0 bottom-0 z-50 p-4 text-white bg-black border-t border-white/20 md:inset-x-auto md:right-4 md:bottom-4 md:max-w-md md:border md:rounded-lg"
    >
      <p className="mb-2 font-bold">{t('cookies.title')}</p>
      <p className="mb-4 text-sm">
        {t('cookies.text')}{' '}
        <Link href="/privacidad" className="underline">
          {t('cookies.more')}
        </Link>
      </p>
      <div className="flex gap-3">
        <Button className="btn btn-primary" onClick={() => choose('denied')}>
          {t('cookies.reject')}
        </Button>
        <Button className="btn btn-primary" onClick={() => choose('granted')}>
          {t('cookies.accept')}
        </Button>
      </div>
    </div>
  );
};

export default CookieBanner;
