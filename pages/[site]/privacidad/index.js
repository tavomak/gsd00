import PropTypes from 'prop-types';
import useTranslation from 'next-translate/useTranslation';
import { sites, getSiteConfig } from '@/config/sites';
import { CONSENT_KEY } from '@/utils/constants';
import Layout from '@/components/Templates/Layout';
import Button from '@/components/Atoms/Button';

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
  return { props: { siteKey: siteConfig.key } };
}

const Paragraphs = ({ items }) =>
  items.map((text) => (
    <p key={text} className="mb-4">
      {text}
    </p>
  ));

Paragraphs.propTypes = {
  items: PropTypes.arrayOf(PropTypes.string).isRequired,
};

// Forget the stored choice; on reload consent falls back to "denied" and the banner returns.
const resetConsent = () => {
  try {
    localStorage.removeItem(CONSENT_KEY);
  } catch {
    // Storage blocked: nothing stored, nothing to reset.
  }
  window.location.reload();
};

const Privacy = () => {
  const { t } = useTranslation('privacidad');
  const sections = t('sections', {}, { returnObjects: true });

  return (
    <Layout
      title={t('seo.title')}
      description={t('seo.description')}
      noPreFooter
      noContact
    >
      <article className="w-full max-w-3xl px-4 py-16 mx-auto text-white">
        <h2 className="mb-2 text-3xl font-bold md:text-5xl">{t('title')}</h2>
        <p className="mb-2 text-sm opacity-70">{t('updated')}</p>
        <p className="mb-10 text-sm text-primary-color">{t('draft_notice')}</p>

        {sections.map(({ title, body, list, after }) => (
          <section key={title} className="mb-10">
            <h3 className="mb-4 text-xl font-bold">{title}</h3>
            {body && <Paragraphs items={body} />}
            {list && (
              <ul className="pl-5 mb-4 space-y-1 list-disc">
                {list.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            )}
            {after && <Paragraphs items={after} />}
          </section>
        ))}

        <Button className="btn btn-primary" onClick={resetConsent}>
          {t('change_consent')}
        </Button>
      </article>
    </Layout>
  );
};

export default Privacy;
