import useTranslation from 'next-translate/useTranslation';
import { useSiteHref } from '@/contexts/SiteContext';

// Landings shaped like Hygraph projects, with their (possibly cross-site) link.
const useLandings = (landings) => {
  const { t } = useTranslation('common');
  const siteHref = useSiteHref();
  return landings.map((landing) => ({
    id: landing.id,
    title: landing.title || t(landing.titleKey),
    primaryImage: { url: landing.image },
    ...siteHref(landing.site, landing.path),
  }));
};

export default useLandings;
