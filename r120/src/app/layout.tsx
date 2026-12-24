import type { Metadata, Viewport } from 'next';
import '@fontsource/ibm-plex-sans-arabic/400.css'; import '@fontsource/ibm-plex-sans-arabic/500.css'; import '@fontsource/ibm-plex-sans-arabic/700.css';
import '@fontsource/space-grotesk/400.css'; import '@fontsource/space-grotesk/500.css'; import '@fontsource/space-grotesk/700.css';
import '@fontsource/saira-extra-condensed/latin-500.css'; import '@fontsource/saira-extra-condensed/latin-700.css';
import './globals.css';
import { App } from '@/components/shell';
const b = process.env.NEXT_PUBLIC_BASE ?? '';
const native = process.env.NEXT_PUBLIC_NATIVE === '1';
const csp = "default-src 'self'; script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval' blob:; style-src 'self' 'unsafe-inline'; img-src 'self' blob: data:; media-src 'self' blob:; font-src 'self' data:; connect-src 'self' blob: data: https://health.googleapis.com; worker-src 'self' blob:; object-src 'none'; base-uri 'none'; form-action 'none'"
  // inside the iPhone app nothing at all is allowed to go online
  .replace(native ? ' https://health.googleapis.com' : '', '').replaceAll("'self'", native ? "'self' capacitor:" : "'self'");
export const metadata: Metadata = { title: 'R120', description: '120', manifest: `${b}/manifest.webmanifest`, icons: { icon: `${b}/icon-192.png`, apple: `${b}/icon-180.png` }, appleWebApp: { capable: true, title: 'R120', statusBarStyle: 'black-translucent' }, robots: { index: false, follow: false }, referrer: 'no-referrer' };
export const viewport: Viewport = { width: 'device-width', initialScale: 1, viewportFit: 'cover', themeColor: '#111211' };
export default function Root({ children }: { children: React.ReactNode }) {
  return <html lang="ar" dir="rtl" data-theme="dark" suppressHydrationWarning><head>{process.env.NODE_ENV === 'production' && <meta httpEquiv="Content-Security-Policy" content={csp} />}</head><body><App>{children}</App></body></html>;
}
