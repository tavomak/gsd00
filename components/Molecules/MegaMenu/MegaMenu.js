import { useEffect, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import PropTypes from 'prop-types';
import useTranslation from 'next-translate/useTranslation';
import useLandings from './useLandings';
import { megamenus } from '@/utils/constants';

// Same look as the cards in StickyTwoColumn; hover swap is CSS only.
const MenuCard = ({ index, title, image, href, external = false }) => {
  const { t } = useTranslation('common');
  return (
    <Link
      href={href}
      className="relative block overflow-hidden border aspect-video group border-neutral-800 rounded-xl"
      {...(external && { target: '_blank', rel: 'noopener noreferrer' })}
    >
      <Image
        src={image}
        alt=""
        fill
        sizes="33vw"
        className="object-cover transition-transform duration-700 group-hover:scale-105"
      />
      <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/40 to-transparent" />
      <div className="absolute inset-x-0 bottom-0 p-5 transition group-hover:opacity-0 group-hover:translate-y-1.5 group-focus-visible:opacity-0">
        <span className="text-base font-bold tracking-widest text-primary-color">
          {String(index + 1).padStart(2, '0')}
        </span>
        <h3 className="mt-1 text-base text-white uppercase">{title}</h3>
      </div>
      <span
        aria-hidden="true"
        className="absolute transition translate-y-1.5 opacity-0 bottom-5 left-5 btn btn-primary w-fit group-hover:opacity-100 group-hover:translate-y-0 group-focus-visible:opacity-100 group-focus-visible:translate-y-0"
      >
        {t('view_project')}
      </span>
    </Link>
  );
};

MenuCard.propTypes = {
  index: PropTypes.number.isRequired,
  title: PropTypes.string.isRequired,
  image: PropTypes.string.isRequired,
  href: PropTypes.string.isRequired,
  external: PropTypes.bool,
};

const MegaMenu = ({ menu }) => {
  const { t, lang } = useTranslation('common');
  const config = megamenus[menu];
  const landings = useLandings(config.landings);
  // null = loading. Reopening is served by the browser cache (max-age on the API).
  const [projects, setProjects] = useState(config.projectsApi ? null : []);

  useEffect(() => {
    if (!config.projectsApi) return undefined;
    const controller = new AbortController();
    fetch(`${config.projectsApi}?locale=${lang}`, { signal: controller.signal })
      .then((res) => (res.ok ? res.json() : { projects: [] }))
      .then((data) => setProjects(data.projects))
      .catch((error) => {
        if (error.name !== 'AbortError') setProjects([]);
      });
    return () => controller.abort();
  }, [config.projectsApi, lang]);

  return (
    <div className="px-6 py-6 border-b shadow-xl bg-neutral-950 border-neutral-800">
      <ul className="grid grid-cols-3 gap-6">
        {landings.map((landing, index) => (
          <li key={landing.id}>
            <MenuCard
              index={index}
              title={landing.title}
              image={landing.primaryImage.url}
              href={landing.href}
              external={landing.external}
            />
          </li>
        ))}
        {projects === null
          ? Array.from({ length: config.projectsShown }, (_, i) => (
              <li
                key={i}
                aria-hidden="true"
                className="rounded-xl aspect-video bg-neutral-900 animate-pulse"
              />
            ))
          : projects.map((project, i) => (
              <li key={project.id}>
                <MenuCard
                  index={landings.length + i}
                  title={project.title}
                  image={
                    project.seoMetadata?.seoImage?.url ||
                    project.primaryImage?.url ||
                    '/assets/default_project_image.jpg'
                  }
                  href={`/projects/${project.slug}`}
                />
              </li>
            ))}
      </ul>
      <Link
        href={config.path}
        className="block mt-4 text-xs font-bold text-right uppercase text-primary-color hover:underline"
      >
        {t(config.viewAllKey)}
      </Link>
    </div>
  );
};

MegaMenu.propTypes = {
  menu: PropTypes.oneOf(Object.keys(megamenus)).isRequired,
};

export default MegaMenu;
