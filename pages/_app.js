import { GoogleTagManager } from '@next/third-parties/google';
import { useRouter } from 'next/router';
import { PagesProgressBar as ProgressBar } from 'next-nprogress-bar';
import primaryFont from '@/utils/fonts';
import { environments } from '@/utils/constants';
import { SiteProvider } from '@/contexts/SiteContext';
import CookieBanner from '@/components/Molecules/CookieBanner';
import 'react-toastify/dist/ReactToastify.css';
import '@/styles/main.css';

function App({ Component, pageProps }) {
  // No cookie banner or analytics on /admin (internal tool) or the code page: their URLs
  // carry codes and signed tokens.
  const { pathname } = useRouter();
  const tracking = !(
    pathname.startsWith('/[site]/admin') ||
    pathname === '/[site]/cassetica/codigo'
  );
  return (
    <SiteProvider initialSite={pageProps.siteKey}>
      <style jsx global>
        {`
          :root {
            --font-ibm-plex-mono: ${primaryFont.style.fontFamily};
          }
        `}
      </style>
      <Component {...pageProps} />
      {tracking && <CookieBanner />}
      {tracking &&
        process.env.NEXT_PUBLIC_ENVIRONMENT_KEY === environments.production && (
          <GoogleTagManager gtmId={process.env.NEXT_PUBLIC_GTM} />
        )}
      <ProgressBar
        height="4px"
        color="#48B694"
        options={{ showSpinner: false }}
        shallowRouting
      />
    </SiteProvider>
  );
}

export default App;
