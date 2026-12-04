import Link from 'next/link';
import useTranslation from 'next-translate/useTranslation';
import LanguageSwitcher from '@/components/Atoms/LanguageSwitcher';
import SiteLogo from '@/components/Atoms/SiteLogo';
import MegaMenu from '@/components/Molecules/MegaMenu';
import PropTypes from 'prop-types';
import { AnimatePresence, motion } from 'motion/react';

const DesktopNavigation = ({ navItems, showSubMenu, setShowSubMenu }) => {
  const { t } = useTranslation('common');
  return (
    <nav
      className="container flex items-center justify-between max-w-screen-xl mx-auto text-black md:px-4"
      aria-label="Global"
    >
      <div className="flex">
        <Link href="/">
          <SiteLogo variant="desktop" />
        </Link>
      </div>
      <ul className="flex justify-around gap-5">
        {navItems
          .filter((item) => item.visible)
          .map((item) => (
            <li
              key={item.label}
              // -my/py stretches the hover area down to the panel, so it doesn't close on the way.
              {...(item.megamenu && {
                className: 'flex items-center py-4 -my-4',
                onMouseEnter: () => setShowSubMenu(item.label),
                onMouseLeave: () => setShowSubMenu(null),
                onFocus: () => setShowSubMenu(item.label),
                onBlur: (e) => {
                  if (!e.currentTarget.contains(e.relatedTarget))
                    setShowSubMenu(null);
                },
                onKeyDown: (e) => {
                  if (e.key !== 'Escape') return;
                  e.currentTarget.querySelector('a').focus();
                  setShowSubMenu(null);
                },
              })}
            >
              <Link
                href={item.path}
                className="links text-sm font-bold uppercase"
                {...(item.megamenu && {
                  'aria-expanded': item.label === showSubMenu,
                })}
                {...(item.external && {
                  target: '_blank',
                  rel: 'noopener noreferrer',
                })}
              >
                {t(item.label)}
              </Link>
              {item.megamenu && (
                <AnimatePresence>
                  {item.label === showSubMenu && (
                    // eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions
                    <motion.div
                      initial={{ opacity: 0, y: -5 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -5 }}
                      transition={{ duration: 0.2, ease: 'easeInOut' }}
                      // Positioned against <header>, so it spans the full screen width.
                      className="absolute inset-x-0 top-full"
                      onClick={() => setShowSubMenu(null)}
                    >
                      <MegaMenu menu={item.megamenu} />
                    </motion.div>
                  )}
                </AnimatePresence>
              )}
            </li>
          ))}
        <li>
          <LanguageSwitcher />
        </li>
      </ul>
    </nav>
  );
};

DesktopNavigation.propTypes = {
  navItems: PropTypes.arrayOf(
    PropTypes.shape({
      label: PropTypes.string.isRequired,
      path: PropTypes.string.isRequired,
      visible: PropTypes.bool,
      external: PropTypes.bool,
      megamenu: PropTypes.string,
    })
  ).isRequired,
  showSubMenu: PropTypes.oneOfType([PropTypes.string, PropTypes.bool]),
  setShowSubMenu: PropTypes.func.isRequired,
};

export default DesktopNavigation;
