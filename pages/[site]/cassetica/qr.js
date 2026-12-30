import { sites, getSiteConfig } from '@/config/sites';
import Cassetica from '@/components/Templates/Cassetica';

// QR entry point: same landing with the registration overlay. noindex, not in the sitemap.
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
    props: {
      siteKey: siteConfig.key,
      gated: true,
    },
  };
}

export default Cassetica;
