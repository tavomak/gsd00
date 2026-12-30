import { useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import PropTypes from 'prop-types';
import useTranslation from 'next-translate/useTranslation';
import { getSiteConfig } from '@/config/sites';
import sql from '@/utils/cassetica/db';
import { verifyToken } from '@/utils/cassetica/token';
import Layout from '@/components/Templates/Layout';

// "Tu código": the link in the code email. Code, QR for the counter, where to go and its
// status. Token in the URL → no-store, noindex and no analytics (see _app).
export async function getServerSideProps({ params, query, res }) {
  res.setHeader('Cache-Control', 'private, no-store');
  const siteKey = getSiteConfig(params.site).key;
  const payload = verifyToken(query.token);
  if (payload?.k !== 'code')
    return { props: { siteKey, item: null, stores: [] } };
  const [[item], stores] = await Promise.all([
    sql`
      select c.code, c.used_at, c.benefit_name, b.description as benefit_description,
             s.name as store, u.name
      from codes c join users u on u.id = c.user_id
      left join stores s on s.id = c.used_store_id
      left join benefits b on b.id = c.benefit_id
      where c.id = ${payload.c}`,
    sql`select id, name, city from stores order by name`,
  ]);
  return {
    props: {
      siteKey,
      item: item ? JSON.parse(JSON.stringify(item)) : null,
      stores,
    },
  };
}

const H2 = 'mb-3 text-xl font-black tracking-[-.04em]';

const CasseticaCode = ({ item, stores }) => {
  const { t, lang } = useTranslation('cassetica');
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(item.code);
      setCopied(true);
    } catch {
      // Clipboard blocked: the code stays visible and selectable.
    }
  };

  return (
    <Layout
      title={t('page.title')}
      noindex
      noChrome
      className="bg-white text-[#101010] font-[Arial,Helvetica,sans-serif]"
    >
      <main className="w-full max-w-md px-5 py-8 mx-auto md:py-14">
        <Link href="/cassetica" className="inline-block mb-8">
          <Image
            src="/cassetica/logo.png"
            alt="CASSÉTICA®"
            width={1110}
            height={203}
            sizes="220px"
            priority
            className="w-[180px] h-auto brightness-105 mix-blend-multiply"
          />
        </Link>

        {!item ? (
          <>
            <h2 className="mb-4 text-3xl font-black tracking-[-.05em]">
              {t('page.invalid_title')}
            </h2>
            <p className="text-lg">{t('page.invalid_text')}</p>
          </>
        ) : (
          <>
            <h2 className="mb-1 text-3xl font-black tracking-[-.05em]">
              {t('page.title')}
            </h2>
            <p className="mb-6">{t('page.hello', { name: item.name })}</p>

            {item.used_at ? (
              <section
                role="status"
                className="p-5 mb-8 border-2 border-[#111] bg-[#f6c6a0]"
              >
                <p className="text-xs font-bold uppercase">
                  {t('page.used', {
                    date: new Date(item.used_at).toLocaleDateString(lang),
                    store: item.store,
                  })}
                </p>
                <p className="my-2 text-2xl font-black">{item.benefit_name}</p>
                {item.benefit_description && (
                  <p className="mb-3">{item.benefit_description}</p>
                )}
                <p className="text-sm">{t('page.again')}</p>
              </section>
            ) : (
              <section className="p-5 mb-8 text-center border-2 border-[#111]">
                <p className="text-xs font-bold uppercase">{t('page.code')}</p>
                <p className="my-2 text-3xl font-black tracking-widest select-all">
                  {item.code}
                </p>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={`/api/cassetica/qr?c=${encodeURIComponent(item.code)}`}
                  alt={t('page.qr_alt', { code: item.code })}
                  width={240}
                  height={240}
                  className="mx-auto"
                />
                <button
                  type="button"
                  onClick={copy}
                  className="px-4 py-3 mt-3 text-xs font-bold text-white uppercase bg-[#111]"
                >
                  {copied ? t('code.copied') : t('code.copy')}
                </button>
              </section>
            )}

            {!item.used_at && (
              <section className="mb-8">
                <h2 className={H2}>{t('page.how_title')}</h2>
                <ol className="space-y-2 list-decimal list-inside">
                  {t('page.how', {}, { returnObjects: true }).map((step) => (
                    <li key={step}>{step}</li>
                  ))}
                </ol>
              </section>
            )}

            <section className="mb-8">
              <h2 className={H2}>{t('page.stores_title')}</h2>
              <ul className="space-y-1">
                {stores.map((s) => (
                  <li key={s.id}>
                    <strong>{s.name}</strong>
                    {s.city && ` · ${s.city}`}
                  </li>
                ))}
              </ul>
            </section>
          </>
        )}

        <Link
          href="/cassetica"
          className="inline-block px-6 py-3 font-bold text-white uppercase bg-[#111]"
        >
          {t('register.see_landing')}
        </Link>
      </main>
    </Layout>
  );
};

CasseticaCode.propTypes = {
  item: PropTypes.shape({
    code: PropTypes.string,
    used_at: PropTypes.string,
    benefit_name: PropTypes.string,
    benefit_description: PropTypes.string,
    store: PropTypes.string,
    name: PropTypes.string,
  }),
  stores: PropTypes.arrayOf(PropTypes.shape({})).isRequired,
};

export default CasseticaCode;
