import PropTypes from 'prop-types';
import useTranslation from 'next-translate/useTranslation';
import Layout from '@/components/Templates/Layout';
import Marquee from '@/components/Molecules/Marquee';
import ProjectCard from '@/components/Molecules/ProjectCard';
import { useLandings } from '@/components/Molecules/MegaMenu';
import { originalsLandings } from '@/utils/constants';
import FadeIn from '@/components/Atoms/FadeIn';
import {
  getPageBySlug,
  getProjects,
  rateLimit,
  GET_ORIGINAL_PROJECTS,
  GET_PAGE_PROJECTS,
} from '@/utils';
import { sites, getSiteConfig } from '@/config/sites';

export async function getStaticPaths({ locales }) {
  const siteKeys = Object.keys(sites);
  return {
    paths: locales.flatMap((locale) =>
      siteKeys.map((site) => ({ params: { site }, locale }))
    ),
    fallback: false,
  };
}

export async function getStaticProps({ locale, params }) {
  const siteConfig = getSiteConfig(params.site);
  await rateLimit();
  try {
    const pageResponse = await getPageBySlug(GET_PAGE_PROJECTS, 'originals', [
      locale,
    ]);
    const projectsResponse = await getProjects(GET_ORIGINAL_PROJECTS, [locale]);
    return {
      props: {
        data: pageResponse?.data?.page || {},
        projects: projectsResponse?.data?.projects || [],
        siteKey: siteConfig.key,
      },
      revalidate: 100,
    };
  } catch (error) {
    console.error('Error fetching originals page:', error);
    return {
      props: { data: {}, projects: [], siteKey: siteConfig.key },
      revalidate: 100,
    };
  }
}

const Originals = ({ data, projects }) => {
  const { t, lang } = useTranslation('common');
  const landings = useLandings(originalsLandings);
  return (
    <Layout
      title={data?.seoMetadata?.title || t('nav_originals_title')}
      description={data?.seoMetadata?.seoDescription}
    >
      <section className="mb-20 text-black bg-primary-color">
        <Marquee />
      </section>
      <section className="container max-w-screen-xl px-4 mx-auto">
        <FadeIn>
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
            {landings.map((landing) => (
              <ProjectCard
                key={landing.id}
                project={landing}
                href={landing.href}
                external={landing.external}
              />
            ))}
            {projects.map((project) => (
              <ProjectCard key={project.id} project={project} lang={lang} />
            ))}
          </div>
        </FadeIn>
      </section>
    </Layout>
  );
};

Originals.propTypes = {
  data: PropTypes.shape({
    seoMetadata: PropTypes.shape({
      title: PropTypes.string,
      seoDescription: PropTypes.string,
    }),
  }),
  projects: PropTypes.arrayOf(PropTypes.shape({ id: PropTypes.string })),
};

export default Originals;
