import { sites, getSiteConfig } from '@/config/sites';
import Cansed from '@/components/Templates/Cansed';

export async function getStaticPaths({ locales }) {
  const siteKeys = Object.keys(sites);
  return {
    paths: locales.flatMap((locale) =>
      siteKeys.map((site) => ({ params: { site }, locale }))
    ),
    fallback: false,
  };
}

export async function getStaticProps({ params }) {
  const siteConfig = getSiteConfig(params.site);
  return {
    props: { siteKey: siteConfig.key, siteDomain: siteConfig.domain },
  };
}

export default Cansed;
