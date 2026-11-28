import Link from 'next/link';
import Hamburger from '@/components/Atoms/Hamburger';
import useTranslation from 'next-translate/useTranslation';
import LanguageSwitcher from '@/components/Atoms/LanguageSwitcher';
import SiteLogo from '@/components/Atoms/SiteLogo';

const MobileNavigation = ({
  menuOpen = false,
  setMenuOpen,
  navItems,
  handleClick,
}) => {
  const { t } = useTranslation('common');
  return (
    <nav
      className="container relative flex items-center justify-between mx-auto text-black md:px-4"
      aria-label="Global"
    >
      <Link href="/">
        <SiteLogo variant="mobile" />
      </Link>
      <div
        className={`z-20 flex items-center gap-3 ${menuOpen ? 'text-white' : ''}`}
      >
        <LanguageSwitcher />
        <Hamburger open={menuOpen} setOpen={setMenuOpen} />
      </div>
      <ul
        className={`ps-8 flex flex-col gap-1 justify-center fixed inset-x-0 top-0 h-dvh text-white transition-all bg-black ${menuOpen ? 'translate-y-0' : '-translate-y-full invisible'}`}
      >
        {navItems
          .filter((item) => item.visible)
          .map((item) => (
            <li className="text-xl font-bold uppercase" key={item.label}>
              {!item.children && (
                <Link
                  href={item.path}
                  {...(item.external && {
                    target: '_blank',
                    rel: 'noopener noreferrer',
                  })}
                >
                  {t(item.label)}
                </Link>
              )}
              {item.children &&
                item.children.map((subItem) => (
                  <a
                    key={subItem.path}
                    href={subItem.path}
                    onClick={(e) => {
                      setMenuOpen(false);
                      handleClick(e, subItem.path);
                    }}
                  >
                    <p className="mb-1">{t(subItem.label)}</p>
                  </a>
                ))}
            </li>
          ))}
      </ul>
    </nav>
  );
};

export default MobileNavigation;
