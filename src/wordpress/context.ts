import { AsyncLocalStorage } from 'node:async_hooks';
import { readCookie, wooCartTokenCookie } from './http/cookies.js';

export interface AstroPressAstroLike {
  request: Request;
  response?: {
    headers?: Headers;
  };
  url?: URL;
  locals?: App.Locals;
  redirect?: (path: string, status?: 300 | 301 | 302 | 303 | 304 | 307 | 308) => Response;
}

export interface AstroPressRequestContext {
  request: Request;
  url: URL;
  headers: Headers;
  cookie: string;
  wooCartToken?: string;
  responseHeaders: Headers;
  responseCookies: string[];
  locals?: App.Locals;
  redirect?: (path: string, status?: 300 | 301 | 302 | 303 | 304 | 307 | 308) => Response;
  cache: Map<string, unknown>;
}

const requestContext = new AsyncLocalStorage<AstroPressRequestContext>();

export function runWithRequestContext<T>(astro: AstroPressAstroLike, callback: () => T): T {
  return requestContext.run(createRequestContext(astro), callback);
}

export function getRequestContext(astro?: AstroPressAstroLike): AstroPressRequestContext {
  const context = requestContext.getStore();

  if (astro) {
    if (context?.request === astro.request) {
      return context;
    }

    return createRequestContext(astro);
  }

  if (!context) {
    throw new Error('No AstroPress request context found. Use this helper during Astro SSR or pass the Astro object explicitly.');
  }

  return context;
}

export function getOptionalRequestContext(): AstroPressRequestContext | null {
  return requestContext.getStore() ?? null;
}

export function forwardResponseCookies(response: Response, context: AstroPressRequestContext): void {
  for (const cookie of response.headers.getSetCookie()) {
    context.responseHeaders.append('set-cookie', cookie);
    context.responseCookies.push(cookie);
  }
}

function createRequestContext(astro: AstroPressAstroLike): AstroPressRequestContext {
  const headers = astro.request.headers;
  return {
    request: astro.request,
    url: astro.url ?? new URL(astro.request.url),
    headers,
    cookie: headers.get('cookie') ?? '',
    wooCartToken: readCookie(headers.get('cookie') ?? '', wooCartTokenCookie),
    // Middleware has no response yet. It copies these to the final response.
    responseHeaders: astro.response?.headers ?? new Headers(),
    responseCookies: [],
    locals: astro.locals,
    redirect: astro.redirect,
    cache: new Map(),
  };
}
