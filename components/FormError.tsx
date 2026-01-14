'use client';

import React from 'react';

import type { StandardErrorResponse } from '@/lib/errors/response';

function extractFieldErrors(error: unknown): Record<string, string[]> {
  const res: Record<string, string[]> = {};

  const payload = (error as any)?.error ? (error as StandardErrorResponse) : null;
  const details = payload?.error?.details ?? [];
  for (const d of details) {
    if (!d.field) continue;
    res[d.field] = res[d.field] ?? [];
    res[d.field].push(d.message);
  }

  return res;
}

export function FormError(props: {
  error?: unknown;
  field?: string;
}) {
  const { error, field } = props;
  if (!error) return null;

  const payload = (error as any)?.error ? (error as StandardErrorResponse) : null;
  const fieldErrors = extractFieldErrors(error);

  if (field) {
    const messages = fieldErrors[field];
    if (!messages?.length) return null;

    return (
      <div role="alert" style={{ color: 'crimson', marginTop: 6, fontSize: 12 }}>
        {messages.map((m, idx) => (
          <div key={`${field}-${idx}`}>{m}</div>
        ))}
      </div>
    );
  }

  const message = payload?.error?.message ?? (error instanceof Error ? error.message : 'Something went wrong');

  return (
    <div role="alert" style={{ color: 'crimson', marginTop: 12 }}>
      {message}
    </div>
  );
}
