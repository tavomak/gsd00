import Image from 'next/image';
import Link from 'next/link';
import useTranslation from 'next-translate/useTranslation';
import Layout from '@/components/Templates/Layout';
import { useSiteHref } from '@/contexts/SiteContext';
import FadeIn from '@/components/Atoms/FadeIn';

const NAV = [
  ['concept', '#concepto'],
  ['products', '#productos'],
  ['experiences', '#experiencias'],
  ['collaborations', '#experiencias'],
];

const H2 =
  'my-3 font-black leading-none whitespace-pre-line tracking-[-.045em]';
const BIG_H2 = `${H2} text-[clamp(36px,4.7vw,72px)]`;
const TEXT = 'mt-5 max-w-[560px] text-[clamp(15px,1.4vw,20px)] leading-[1.45]';
const LABEL = 'text-xs font-bold uppercase tracking-[3px]';

const Cansed = () => {
  const { t } = useTranslation('cansed');
  const siteHref = useSiteHref();
  const list = (key) => t(key, {}, { returnObjects: true });

  return (
    <Layout
      title={t('seo.title')}
      description={t('seo.description')}
      image="/cansed/lemon-tree.jpg"
      imageWidth={1374}
      imageHeight={1145}
      className="bg-[#f7f0e9] text-[#101010] font-[Arial,Helvetica,sans-serif]"
    >
      <div className="w-full max-w-[1800px] mx-auto">
        {/* Not a <header>: the 83s global header styles would paint it black. */}
        <div className="flex flex-wrap items-center gap-3 py-5 mx-[5%] border-b border-current md:gap-6">
          <a href="#inicio">
            <Image
              src="/cansed/logo.png"
              alt="CANSED"
              width={135}
              height={52}
              className="mix-blend-multiply"
            />
          </a>
          <strong className="pl-3 text-xs tracking-[2px] whitespace-pre-line border-l border-current md:pl-6">
            {'INDEPENDENT\nCANNED LIQUIDS'}
          </strong>
          <nav className="flex flex-wrap items-center w-full gap-4 md:w-auto md:ml-auto md:gap-6">
            {NAV.map(([key, href]) => (
              <a
                key={key}
                href={href}
                className="text-[11px] font-bold uppercase hover:underline"
              >
                {t(`nav.${key}`)}
              </a>
            ))}
          </nav>
        </div>

        <section
          id="inicio"
          className="grid items-center gap-4 px-[6%] py-8 md:grid-cols-[58fr_42fr] md:px-[8%] md:min-h-[440px]"
        >
          <div>
            <h2 className="font-black whitespace-pre-line mb-9 leading-[.93] tracking-[-.055em] text-[clamp(40px,10vw,70px)] md:text-[clamp(38px,7.3vw,110px)]">
              {t('hero.title')}
            </h2>
            <p className="text-base font-bold tracking-[3px]">
              {t('hero.descriptor')}
            </p>
            <p className={TEXT}>{t('hero.body')}</p>
          </div>
          <Image
            src="/cansed/can.png"
            alt={t('hero.image_alt')}
            width={375}
            height={379}
            priority
            className="w-full h-auto max-w-[360px] justify-self-center mix-blend-multiply md:max-w-none"
          />
        </section>

        <FadeIn>
          <section className="grid md:grid-cols-2">
            {['lemon', 'orange'].map((fruit) => (
              <Image
                key={fruit}
                src={`/cansed/${fruit}-tree.jpg`}
                alt={t(`photos.${fruit}_alt`)}
                width={1374}
                height={1145}
                className="w-full h-auto"
              />
            ))}
          </section>
        </FadeIn>

        <FadeIn>
          <section
            id="concepto"
            className="grid items-center gap-4 px-[6%] py-8 md:gap-8 md:grid-cols-[42fr_58fr] md:px-[9%] md:py-14"
          >
            <div>
              <p className={LABEL}>{t('nav.concept')}</p>
              <h2 className={BIG_H2}>{t('concept.title')}</h2>
            </div>
            <div className="md:border-l md:border-current md:pl-11">
              {list('concept.body').map((paragraph) => (
                <p key={paragraph} className={TEXT}>
                  {paragraph}
                </p>
              ))}
              <p className={`${TEXT} font-bold`}>{t('concept.claim')}</p>
            </div>
          </section>
        </FadeIn>

        <FadeIn>
          <section
            id="productos"
            className="grid items-center gap-4 px-[6%] py-8 border-t border-white md:grid-cols-[28%_72%] md:pl-[9%] md:pr-[5%] md:py-10"
          >
            <div>
              <p className={LABEL}>{t('nav.products')}</p>
              <h2 className={`${H2} text-[clamp(30px,3.5vw,56px)]`}>
                {t('products.title')}
              </h2>
              <p className="mt-4 text-xs font-bold leading-[1.6] tracking-[2px] whitespace-pre-line">
                {t('products.types')}
              </p>
            </div>
            <Image
              src="/cansed/cans.png"
              alt={t('products.image_alt')}
              width={684}
              height={275}
              className="w-full h-auto mix-blend-multiply"
            />
          </section>
        </FadeIn>

        <FadeIn>
          <section
            id="experiencias"
            className="grid items-center border-t border-white md:grid-cols-[57%_43%]"
          >
            <Image
              src="/cansed/mobile-bar.jpg"
              alt={t('experiences.image_alt')}
              width={585}
              height={246}
              className="w-full h-auto"
            />
            <div className="px-[6%] py-6 md:px-[10%] md:py-10">
              <p className={LABEL}>{t('nav.experiences')}</p>
              <h2 className={BIG_H2}>{t('experiences.title')}</h2>
              <p className={TEXT}>{t('experiences.intro')}</p>
              <p className={`${TEXT} font-bold whitespace-pre-line`}>
                {t('experiences.claim')}
              </p>
              {list('experiences.body').map((paragraph) => (
                <p key={paragraph} className={TEXT}>
                  {paragraph}
                </p>
              ))}
            </div>
          </section>
        </FadeIn>

        <footer className="px-[8%] py-10 text-xs tracking-[2px] border-t border-[#aaa]">
          CANSED® — INDEPENDENT CANNED LIQUIDS.
          <Link
            href={siteHref('83s', '/').href}
            className="block mt-4 font-bold tracking-[1px] hover:underline"
          >
            {t('footer.credit')}
          </Link>
          <span className="block mt-4 font-bold tracking-[1px]">
            {t('footer.rights')}
          </span>
        </footer>
      </div>
    </Layout>
  );
};

export default Cansed;
