import { useState, useEffect, useMemo } from 'react';
import { navItems } from '@/utils';
import { useRouter } from 'next/router';
import { useSite } from '@/contexts/SiteContext';
import { getSiteUrl } from '@/config/sites';
import MobileNavigation from '../MobileNavigation';
import DesktopNavigation from '../DesktopNavigation';

const Navbar = () => {
  const router = useRouter();
  const { site, config } = useSite();
  // Cross-site links need the real host; resolve after mount to avoid hydration mismatch.
  const [location, setLocation] = useState(null);
  useEffect(() => setLocation(window.location), []);
  const filteredNavItems = useMemo(
    () =>
      navItems
        .filter((item) => config.navKeys?.includes(item.label))
        .map((item) => {
          if (!item.site) return item;
          // Same site: plain internal link (router). Other site: same env, other host.
          if (item.site === site) return { ...item, external: false };
          return { ...item, path: getSiteUrl(item.site, item.path, location) };
        }),
    [config.navKeys, site, location]
  );
  const [menuOpen, setMenuOpen] = useState(false);
  const [showSubMenu, setShowSubMenu] = useState(false);
  const [viewportWidth, setViewportWidth] = useState(0);

  const handleClick = (e, path) => {
    e.preventDefault();
    router.push(path);
  };

  useEffect(() => {
    const handleResize = () => {
      setViewportWidth(window.innerWidth);
    };

    if (viewportWidth === 0) handleResize();

    window.addEventListener('resize', handleResize);

    return () => {
      window.removeEventListener('resize', handleResize);
    };
  }, [viewportWidth]);
  return (
    <header className="relative z-40 p-2 transition bg-white">
      {viewportWidth < 972 ? (
        <MobileNavigation
          menuOpen={menuOpen}
          setMenuOpen={setMenuOpen}
          navItems={filteredNavItems}
          handleClick={handleClick}
        />
      ) : (
        <DesktopNavigation
          navItems={filteredNavItems}
          showSubMenu={showSubMenu}
          setShowSubMenu={setShowSubMenu}
          handleClick={handleClick}
        />
      )}
    </header>
  );
};

export default Navbar;
