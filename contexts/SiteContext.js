import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import PropTypes from 'prop-types';
import useTranslation from 'next-translate/useTranslation';
import { DEFAULT_SITE, getSiteConfig, getSiteUrl } from '@/config/sites';
import { localePath } from '@/utils/helpers';

const SiteContext = createContext({
  site: DEFAULT_SITE,
  config: getSiteConfig(DEFAULT_SITE),
});

export function SiteProvider({ children, initialSite = DEFAULT_SITE }) {
  const value = useMemo(
    () => ({ site: initialSite, config: getSiteConfig(initialSite) }),
    [initialSite]
  );

  return <SiteContext.Provider value={value}>{children}</SiteContext.Provider>;
}

SiteProvider.propTypes = {
  children: PropTypes.node.isRequired,
  initialSite: PropTypes.string,
};

export function useSite() {
  return useContext(SiteContext);
}

// Link props for `path` on `targetSite`: plain router path on the current site,
// absolute URL (same environment and language) on the other one.
export function useSiteHref() {
  const { site } = useSite();
  const { lang } = useTranslation();
  // Cross-site links need the real host; resolve after mount to avoid hydration mismatch.
  const [location, setLocation] = useState(null);
  useEffect(() => setLocation(window.location), []);
  return useCallback(
    (targetSite, path) => {
      if (/^https?:/.test(path)) return { href: path, external: true };
      if (!targetSite || targetSite === site)
        return { href: path, external: false };
      return {
        href: getSiteUrl(targetSite, localePath(lang, path), location),
        external: true,
      };
    },
    [site, lang, location]
  );
}
