import Document, { Html, Head, Main, NextScript } from 'next/document';
import { DEFAULT_SITE, sites } from '@/config/sites';
import { CONSENT_KEY } from '@/utils/constants';

// Consent Mode v2 default. Runs before GTM (_app) so nothing is measured until the visitor accepts.
const CONSENT_DEFAULT = `window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments)}
gtag('consent','default',{ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied',analytics_storage:'denied'});
try{if(localStorage.getItem('${CONSENT_KEY}')==='granted')gtag('consent','update',{analytics_storage:'granted'})}catch(e){}`;

export default class MyDocument extends Document {
  static async getInitialProps(ctx) {
    const initialProps = await Document.getInitialProps(ctx);
    const querySite = ctx.query?.site;
    const site = querySite && sites[querySite] ? querySite : DEFAULT_SITE;
    return { ...initialProps, locale: ctx.locale, site };
  }

  render() {
    const { locale, site } = this.props;
    return (
      <Html lang={locale || 'en'} data-site={site}>
        <Head>
          {/* eslint-disable-next-line react/no-danger */}
          <script dangerouslySetInnerHTML={{ __html: CONSENT_DEFAULT }} />
        </Head>
        <body className="antialiased">
          <Main />
          <NextScript />
        </body>
      </Html>
    );
  }
}
