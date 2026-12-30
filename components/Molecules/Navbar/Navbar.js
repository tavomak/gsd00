import { useState, useEffect, useMemo } from 'react';
import { navItems } from '@/utils';
import { useRouter } from 'next/router';
import { useSite, useSiteHref } from '@/contexts/SiteContext';
import MobileNavigation from '../MobileNavigation';
import DesktopNavigation from '../DesktopNavigation';

const Navbar = () => {
  const router = useRouter();
  const { config } = useSite();
  const siteHref = useSiteHref();
  const filteredNavItems = useMemo(
    () =>
      navItems
        .filter((item) => config.navKeys?.includes(item.label))
        .map((item) => {
          if (!item.site) return item;
          const { href, external } = siteHref(item.site, item.path);
          return { ...item, path: href, external };
        }),
    [config.navKeys, siteHref]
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
        />
      )}
    </header>
  );
};

export default Navbar;
