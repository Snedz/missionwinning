import type { Metadata, Viewport } from 'next';
import { Archivo } from 'next/font/google';
import localFont from 'next/font/local';
import '../src/index.css';
import { DeferredToaster } from '@/components/layout/DeferredToaster';
import { WebThemeListener } from '@/components/layout/WebThemeListener';
import { isWebThemePreviewEnabled, webThemeBootstrap } from '@/lib/webTheme';
import { I18nPwaProvider } from './i18n-pwa-provider';

// Modernist: Archivo is the ONLY face — body 400, emphasis 600, display 800.
// src/index.css aliases the legacy --font-inter/--font-display/--font-mono vars
// to this one, so every existing font-sans/font-display/font-mono site resolves
// to Archivo without edits.
const archivo = Archivo({
  subsets: ['latin'],
  weight: ['400', '600', '800'],
  variable: '--font-archivo',
  display: 'swap',
});

/** House skin. Self-hosted OFL files in src/fonts. Paper pages keep Archivo. */
const geist = localFont({
  src: [
    { path: '../src/fonts/Geist-Regular.woff2', weight: '400', style: 'normal' },
    { path: '../src/fonts/Geist-SemiBold.woff2', weight: '600', style: 'normal' },
  ],
  variable: '--font-geist',
  display: 'swap',
});

const geistMono = localFont({
  src: [
    { path: '../src/fonts/GeistMono-Regular.woff2', weight: '400', style: 'normal' },
    { path: '../src/fonts/GeistMono-SemiBold.woff2', weight: '600', style: 'normal' },
  ],
  variable: '--font-geist-mono',
  display: 'swap',
});

export const metadata: Metadata = {
  title: {
    default: 'Mission Winning — Log a set.',
    template: '%s · Mission Winning',
  },
  description:
    'Free offline workout logger + adaptive Mission Coach from your logs — no wearable required. Free core forever. Works offline, anywhere.',
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || 'https://www.missionwinning.com'),
  openGraph: {
    type: 'website',
    locale: 'en_US',
    siteName: 'Mission Winning',
    title: 'Mission Winning — Log a set.',
    description: 'Log a set. No account. No wearable.',
    images: [
      {
        url: '/brand/og-default.png',
        width: 1200,
        height: 630,
        alt: 'Mission Winning — Log a set.',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Mission Winning — Log a set.',
    description: 'Log a set. No account. No wearable.',
    images: ['/brand/og-default.png'],
  },
  icons: {
    icon: '/favicon.svg',
    apple: '/apple-touch-icon.png',
  },
};

export const viewport: Viewport = {
  // Matches `--background` (paper #f3f2f2) exactly so the browser chrome never
  // seams against the page on mobile.
  themeColor: '#f3f2f2',
  width: 'device-width',
  initialScale: 1,
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const themePreview = isWebThemePreviewEnabled();
  return (
    <html
      lang="en"
      className={`${archivo.variable} ${geist.variable} ${geistMono.variable}`}
      suppressHydrationWarning={themePreview}
    >
      {themePreview && (
        <head>
          <script dangerouslySetInnerHTML={{ __html: webThemeBootstrap }} />
        </head>
      )}
      <body className="bg-background text-foreground font-sans">
        {/* Cloudflare Email Obfuscation rewrites a plain address into an
            anchor. React then hydrates text against that element (#418). */}
        <span hidden dangerouslySetInnerHTML={{ __html: '<!--email_off-->' }} />
        <I18nPwaProvider>
          {themePreview && <WebThemeListener />}
          {children}
          <DeferredToaster />
        </I18nPwaProvider>
        <span hidden dangerouslySetInnerHTML={{ __html: '<!--/email_off-->' }} />
      </body>
    </html>
  );
}
