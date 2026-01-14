'use client';

import React, { useEffect, useState } from 'react';

import { apiFetch } from '@/lib/api-client';

export function AdminRealtimePanel<T>({
  title,
  endpoint,
  intervalMs = 5000
}: {
  title: string;
  endpoint: string;
  intervalMs?: number;
}) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<unknown>(null);

  useEffect(() => {
    let mounted = true;

    async function load() {
      try {
        const res = await apiFetch<T>(endpoint, { timeoutMs: 5000, retries: 0 });
        if (!mounted) return;
        setData(res);
        setError(null);
      } catch (err) {
        if (!mounted) return;
        setError(err);
      }
    }

    void load();
    const id = setInterval(() => void load(), intervalMs);
    return () => {
      mounted = false;
      clearInterval(id);
    };
  }, [endpoint, intervalMs]);

  return (
    <section style={{ marginTop: 20 }}>
      <h2 style={{ marginBottom: 8 }}>{title}</h2>
      {error ? (
        <pre style={{ background: '#fee', padding: 12, overflowX: 'auto' }}>{String((error as any)?.message ?? error)}</pre>
      ) : (
        <pre style={{ background: '#f6f6f6', padding: 12, overflowX: 'auto' }}>{data ? JSON.stringify(data, null, 2) : 'Loading...'}</pre>
      )}
    </section>
  );
}
