'use client';

import React, { useEffect, useMemo } from 'react';
import { usePathname } from 'next/navigation';

import { initGlobalErrorHandler } from '@/lib/error-handler';
import { logger } from '@/lib/logger/logger.service';
import { initSentry, errorTracker } from '@/lib/monitoring/sentry';
import { SessionTracker } from '@/lib/monitoring/session';

export function MonitoringProvider({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const session = useMemo(() => new SessionTracker(), []);

  useEffect(() => {
    initSentry();
    logger.setErrorTracker(errorTracker);

    initGlobalErrorHandler({
      notifyUser: (message) => {
        // Avoid noisy alerts in production; integrate with toasts/snackbars instead.
        if (process.env.NODE_ENV !== 'production') {
          console.warn(message);
        }
      }
    });

    return () => {
      session.end();
    };
  }, [session]);

  useEffect(() => {
    if (!pathname) return;
    session.trackPageView(pathname);
  }, [pathname, session]);

  return <>{children}</>;
}
