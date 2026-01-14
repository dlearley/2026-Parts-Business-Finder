export type LogContext = {
  requestId?: string;
  userId?: string;
  traceId?: string;
  spanId?: string;
};

type ALS = import('node:async_hooks').AsyncLocalStorage<LogContext>;

let asyncLocalStorage: ALS | null = null;
let fallbackContext: LogContext = {};

function isNodeRuntime() {
  return typeof process !== 'undefined' && !!process.versions?.node;
}

export async function initLogContextStorage(): Promise<void> {
  if (!isNodeRuntime() || asyncLocalStorage) return;

  try {
    const { AsyncLocalStorage } = await import('node:async_hooks');
    asyncLocalStorage = new AsyncLocalStorage<LogContext>();
  } catch {
    asyncLocalStorage = null;
  }
}

export function runWithLogContext<T>(context: LogContext, fn: () => T): T {
  if (asyncLocalStorage) {
    return asyncLocalStorage.run({ ...(asyncLocalStorage.getStore() ?? {}), ...context }, fn);
  }

  const prev = fallbackContext;
  fallbackContext = { ...fallbackContext, ...context };
  try {
    return fn();
  } finally {
    fallbackContext = prev;
  }
}

export function getLogContext(): LogContext {
  return asyncLocalStorage?.getStore() ?? fallbackContext;
}

export function setLogContext(context: LogContext): void {
  if (asyncLocalStorage) {
    const store = asyncLocalStorage.getStore() ?? {};
    asyncLocalStorage.enterWith({ ...store, ...context });
    return;
  }

  fallbackContext = { ...fallbackContext, ...context };
}
