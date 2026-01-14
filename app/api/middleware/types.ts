export type AuthUser = {
  id: string;
  roles?: string[];
  email?: string;
};

export type ApiContext = {
  requestId: string;
  traceId?: string;
  route: string;
  params?: Record<string, string>;
  body?: unknown;
  user?: AuthUser;
};

export type ApiHandler = (request: Request, ctx: ApiContext) => Promise<Response>;
export type ApiMiddleware = (next: ApiHandler) => ApiHandler;
