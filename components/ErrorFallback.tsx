'use client';

import React from 'react';

type Props = {
  error: unknown;
  onReset?: () => void;
};

export function ErrorFallback({ error, onReset }: Props) {
  const message = error instanceof Error ? error.message : 'An unexpected error occurred.';

  return (
    <div style={{ padding: 24 }}>
      <h2 style={{ marginBottom: 8 }}>Something went wrong</h2>
      <p style={{ marginBottom: 16 }}>{message}</p>
      <div style={{ display: 'flex', gap: 12 }}>
        <button
          type="button"
          onClick={() => {
            onReset?.();
          }}
        >
          Try again
        </button>
        <button
          type="button"
          onClick={() => {
            window.location.reload();
          }}
        >
          Reload page
        </button>
      </div>
    </div>
  );
}
