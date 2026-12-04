import PropTypes from 'prop-types';
import useTranslation from 'next-translate/useTranslation';
import Layout from '@/components/Templates/Layout';
import Marquee from '@/components/Molecules/Marquee';
import ProjectCard from '@/components/Molecules/ProjectCard';
import { useLandings } from '@/components/Molecules/MegaMenu';
import FadeIn from '@/components/Atoms/FadeIn';
import { getPageBySlug, rateLimit, GET_PAGE_PROJECTS } from '@/utils';
import { creativeVenturesLandings } from '@/utils/constants';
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
    const response = await getPageBySlug(
      GET_PAGE_PROJECTS,
      'creative-ventures',
      [locale]
    );
    return {
      props: { data: response?.data?.page || {}, siteKey: siteConfig.key },
      revalidate: 100,
    };
  } catch (error) {
    console.error('Error fetching creative ventures page:', error);
    return { props: { data: {}, siteKey: siteConfig.key }, revalidate: 100 };
  }
}

const CreativeVentures = ({ data }) => {
  const { t } = useTranslation('common');
  const landings = useLandings(creativeVenturesLandings);
  return (
    <Layout
      title={data?.seoMetadata?.title || t('nav_creative_ventures_title')}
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
          </div>
        </FadeIn>
      </section>
    </Layout>
  );
};

CreativeVentures.propTypes = {
  data: PropTypes.shape({
    seoMetadata: PropTypes.shape({
      title: PropTypes.string,
      seoDescription: PropTypes.string,
    }),
  }),
};

export default CreativeVentures;
