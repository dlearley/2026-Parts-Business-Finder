import type { Metadata } from 'next';

import { ErrorBoundary } from '@/components/ErrorBoundary';
import { MonitoringProvider } from '@/components/MonitoringProvider';

export const metadata: Metadata = {
  title: '2026 Parts Business Finder',
  description: 'Parts Business Finder – reliability and observability enabled.'
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <MonitoringProvider>
          <ErrorBoundary>{children}</ErrorBoundary>
        </MonitoringProvider>
      </body>
    </html>
  );
}
