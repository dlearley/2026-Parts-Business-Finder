import type { Metadata, Viewport } from 'next';
import { Inter } from 'next/font/google';
import { Header } from '@/components/layout/header';
import { Footer } from '@/components/layout/footer';
import { MobileBottomNav, MobileNavSpacer } from '@/components/layout/mobile-nav';
import { TooltipProvider } from '@/components/ui/tooltip';
import './globals.css';

const inter = Inter({
  subsets: ['latin'],
  variable: '--font-sans',
  display: 'swap',
});

export const metadata: Metadata = {
  title: {
    default: 'Parts Finder - Industrial & Commercial Parts Search Platform',
    template: '%s | Parts Finder',
  },
  description:
    'Find industrial and commercial parts from trusted vendors worldwide. Advanced search, price comparison, and personalized recommendations.',
  keywords: [
    'parts finder',
    'industrial parts',
    'commercial parts',
    'electronic components',
    'parts search',
    'vendor comparison',
    'parts catalog',
  ],
  authors: [{ name: 'Parts Finder Team' }],
  creator: 'Parts Finder',
  publisher: 'Parts Finder',
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      'max-video-preview': -1,
      'max-image-preview': 'large',
      'max-snippet': -1,
    },
  },
  openGraph: {
    type: 'website',
    locale: 'en_US',
    url: 'https://partsfinder.com',
    siteName: 'Parts Finder',
    title: 'Parts Finder - Industrial & Commercial Parts Search Platform',
    description:
      'Find industrial and commercial parts from trusted vendors worldwide. Advanced search, price comparison, and personalized recommendations.',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Parts Finder - Industrial & Commercial Parts Search Platform',
    description:
      'Find industrial and commercial parts from trusted vendors worldwide.',
    creator: '@partsfinder',
  },
  manifest: '/manifest.json',
  icons: {
    icon: '/favicon.ico',
    shortcut: '/favicon-16x16.png',
    apple: '/apple-touch-icon.png',
  },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 5,
  userScalable: true,
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#ffffff' },
    { media: '(prefers-color-scheme: dark)', color: '#0a0a0a' },
  ],
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
      </head>
      <body className={`${inter.variable} font-sans antialiased`}>
        <TooltipProvider>
          {/* Skip to main content link for accessibility */}
          <a href="#main-content" className="skip-link">
            Skip to main content
          </a>

          <div className="flex min-h-screen flex-col">
            <Header />
            <main id="main-content" className="flex-1">
              {children}
            </main>
            <Footer />
            <MobileNavSpacer />
          </div>

          <MobileBottomNav />
        </TooltipProvider>
      </body>
    </html>
  );
}
