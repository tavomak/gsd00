import Image from 'next/image';
import useTranslation from 'next-translate/useTranslation';
import PropTypes from 'prop-types';
import Layout from '@/components/Templates/Layout';
import FadeIn from '@/components/Atoms/FadeIn';
import CasseticaRegister from '@/components/Molecules/CasseticaRegister';
import CasseticaCodeToast from '@/components/Molecules/CasseticaCodeToast';

const NAV = [
  ['concept', '#concepto'],
  ['product', '#producto'],
  ['partnerships', '#partnerships'],
];

const LABEL = { width: 1858, height: 333 };

const Photo = ({
  name,
  alt,
  width = 1536,
  height = 1024,
  priority = false,
}) => (
  <Image
    src={`/cassetica/${name}.jpg`}
    alt={alt}
    width={width}
    height={height}
    priority={priority}
    className="w-full h-auto"
  />
);

Photo.propTypes = {
  name: PropTypes.string.isRequired,
  alt: PropTypes.string.isRequired,
  width: PropTypes.number,
  height: PropTypes.number,
  priority: PropTypes.bool,
};

const Manifesto = ({ id, title, body }) => (
  <section
    id={id}
    className="grid gap-4 py-6 md:py-8 md:gap-6 md:grid-cols-[1fr_1.4fr]"
  >
    <h2 className="font-bold leading-[.95] whitespace-pre-line tracking-[-.055em] text-2xl md:text-4xl">
      {title}
    </h2>
    <div>
      {body.map((paragraph) => (
        <p
          key={paragraph}
          className="mb-3 leading-[1.13] tracking-[-.035em] text-lg md:text-2xl"
        >
          {paragraph}
        </p>
      ))}
    </div>
  </section>
);

Manifesto.propTypes = {
  id: PropTypes.string.isRequired,
  title: PropTypes.string.isRequired,
  body: PropTypes.arrayOf(PropTypes.string).isRequired,
};

const Cassetica = ({ gated = false }) => {
  const { t } = useTranslation('cassetica');
  const list = (key) => t(key, {}, { returnObjects: true });

  return (
    <Layout
      title={t('seo.title')}
      description={t('seo.description')}
      image="/cassetica/front.jpg"
      imageWidth={1536}
      imageHeight={1024}
      noindex={gated}
      className="bg-white text-[#101010] font-[Arial,Helvetica,sans-serif]"
    >
      {gated && <CasseticaRegister />}
      <CasseticaCodeToast />
      <div className="w-full max-w-[1440px] mx-auto p-[clamp(16px,3vw,44px)]">
        {/* Not a <header>: the 83s global header styles would paint it black. */}
        <div className="flex flex-wrap items-center justify-between gap-4 mb-5 md:mb-6">
          <Image
            src="/cassetica/logo.png"
            alt="CASSÉTICA®"
            width={1110}
            height={203}
            sizes="370px"
            priority
            className="h-auto brightness-105 mix-blend-multiply w-[clamp(180px,30vw,370px)]"
          />
          <nav className="flex items-center gap-2 text-[10px] font-bold uppercase md:gap-[18px] md:text-[11px]">
            {NAV.map(([key, href]) => (
              <a key={key} href={href} className="hover:underline">
                {t(`nav.${key}`)}
              </a>
            ))}
          </nav>
        </div>

        <section className="grid items-end gap-4 mb-4 md:gap-6 md:mb-[22px] md:grid-cols-2">
          <div>
            <h2 className="font-black whitespace-pre-line leading-[.86] tracking-[-.075em] text-3xl md:text-5xl">
              {t('hero.title')}
            </h2>
            <p className="mt-3 font-extrabold tracking-[-.045em] text-lg md:text-2xl">
              {t('hero.credit')}
            </p>
          </div>
          <p className="max-w-[480px] leading-[1.15] tracking-[-.035em] text-base md:text-lg">
            {t('hero.body')}
          </p>
        </section>

        <figure id="producto">
          <Photo name="front" alt={t('photos.front_alt')} priority />
        </figure>

        <FadeIn>
          <Manifesto
            id="concepto"
            title={t('concept.title')}
            body={list('concept.body')}
          />
        </FadeIn>

        <FadeIn>
          <div className="flex items-center justify-between p-3 font-extrabold tracking-[-.03em] bg-[#f6c6a0] text-sm md:text-lg md:px-5 md:py-4">
            <span>OLD TAPES.</span>
            <span>NEW RECORDS.</span>
          </div>
        </FadeIn>

        <FadeIn>
          <section className="grid gap-1.5 md:gap-2 md:grid-cols-2">
            <Photo name="both-sides" alt={t('photos.both_sides_alt')} />
            <Photo name="rear" alt={t('photos.rear_alt')} />
          </section>
        </FadeIn>

        <FadeIn>
          <figure className="mt-1.5 md:mt-2">
            <Photo name="cassettes" alt={t('photos.cassettes_alt')} />
          </figure>
        </FadeIn>

        <FadeIn>
          <figure className="mt-1.5 md:mt-2">
            <Photo
              name="display"
              alt={t('photos.display_alt')}
              width={1440}
              height={810}
            />
          </figure>
        </FadeIn>

        <FadeIn>
          <figure className="mt-1.5 md:mt-2">
            <Photo name="stack" alt={t('photos.stack_alt')} />
          </figure>
        </FadeIn>

        <FadeIn>
          <Manifesto
            id="partnerships"
            title={t('partnerships.title')}
            body={list('partnerships.body')}
          />
        </FadeIn>

        <FadeIn>
          <Image
            src="/cassetica/vinyl-credit-label.jpg"
            alt={t('photos.label_alt')}
            width={LABEL.width}
            height={LABEL.height}
            sizes="(min-width: 896px) 896px, 100vw"
            className="w-full h-auto max-w-4xl mx-auto my-4 md:my-8"
          />
        </FadeIn>

        <footer className="px-3 py-5 mt-2 font-black text-white leading-[.9] tracking-[-.075em] bg-[#111] text-3xl md:text-5xl md:px-5 md:py-6">
          MUSIC × MUSIC.
        </footer>
      </div>
    </Layout>
  );
};

Cassetica.propTypes = {
  gated: PropTypes.bool,
};

export default Cassetica;
