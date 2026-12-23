import { AstroPressAuthActionError, AstroPressAuthRequiredError } from './auth-errors.js';
import {
  forwardResponseCookies,
  getRequestContext,
  type AstroPressAstroLike,
  type AstroPressRequestContext,
} from './context.js';
import { isLoggedInCookie } from './http/cookies.js';
import { internalHeaders, requireInternalEndpoint } from './http/endpoint.js';
import type {
  AuthContextOptions,
  WpAuthContext,
  WpAuthMessageResult,
  WpCurrentUser,
  WpNonce,
  WpPasswordCredentials,
  WpPasswordReset,
  WpPasswordResetRequest,
  WpUserRegistration,
  WpUserRegistrationResult,
} from './model/auth.js';

const defaultAction = 'wp_rest';

export async function getAuthContext(
  input?: AstroPressAstroLike | AuthContextOptions,
  options: AuthContextOptions = {},
): Promise<WpAuthContext> {
  const { context, authOptions } = resolveAuthInput(input, options);
  const action = authOptions.action ?? defaultAction;
  const redirectTo = authOptions.redirectTo ?? context.url.pathname;
  const cacheKey = authCacheKey(action, redirectTo);
  const cached = context.cache.get(cacheKey);

  if (cached) {
    return cached as WpAuthContext;
  }

  const auth = await fetchAuthContext(context, action, redirectTo);
  context.cache.set(cacheKey, auth);
  return auth;
}

/** Visitors without a login cookie are answered without asking WordPress. */
export async function getCurrentUser(input?: AstroPressAstroLike | AuthContextOptions): Promise<WpCurrentUser | null> {
  if (!hasLoginCookie(input)) return null;
  return getAuthContext(input).then((auth) => auth.user);
}

export async function isLoggedIn(input?: AstroPressAstroLike | AuthContextOptions): Promise<boolean> {
  return hasLoginCookie(input) && getAuthContext(input).then((auth) => auth.loggedIn);
}

export async function requireUser(input?: AstroPressAstroLike | AuthContextOptions): Promise<WpCurrentUser> {
  const auth = await getAuthContext(input);

  if (!auth.user) {
    throw new AstroPressAuthRequiredError(auth.loginUrl);
  }

  return auth.user;
}

export async function getNonce(
  input?: AstroPressAstroLike | AuthContextOptions,
  options: AuthContextOptions = {},
): Promise<WpNonce> {
  return getAuthContext(input, options).then((auth) => auth.nonce);
}

export async function loginUrl(input?: AstroPressAstroLike | AuthContextOptions): Promise<string> {
  return getAuthContext(input).then((auth) => auth.loginUrl);
}

export async function logoutUrl(input?: AstroPressAstroLike | AuthContextOptions): Promise<string> {
  return getAuthContext(input).then((auth) => auth.logoutUrl);
}

export async function signInWithPassword(
  credentials: WpPasswordCredentials,
  input?: AstroPressAstroLike,
): Promise<WpAuthContext> {
  const context = getRequestContext(input);
  const login = credentials.login ?? credentials.email ?? credentials.username;

  if (!login) {
    throw new AstroPressAuthActionError(400, 'missing_login', 'Email or username is required.');
  }

  const auth = await postAuthAction<WpAuthContext>(context, 'login', {
    login,
    password: credentials.password,
    remember: credentials.remember ?? false,
    redirectTo: credentials.redirectTo ?? context.url.pathname,
  });

  context.cache.clear();
  context.cache.set(authCacheKey(defaultAction, credentials.redirectTo ?? context.url.pathname), auth);
  return auth;
}

export const loginWithPassword = signInWithPassword;

export async function registerUser(
  registration: WpUserRegistration,
  input?: AstroPressAstroLike,
): Promise<WpUserRegistrationResult> {
  const context = getRequestContext(input);
  const result = await postAuthAction<WpUserRegistrationResult>(context, 'register', {
    ...registration,
    signIn: registration.signIn ?? true,
    redirectTo: registration.redirectTo ?? context.url.pathname,
  });

  context.cache.clear();
  context.cache.set(authCacheKey(defaultAction, registration.redirectTo ?? context.url.pathname), result.auth);
  return result;
}

export const registerWithPassword = registerUser;

export async function signOut(input?: AstroPressAstroLike): Promise<WpAuthContext> {
  const context = getRequestContext(input);
  const auth = await postAuthAction<WpAuthContext>(context, 'logout', {
    redirectTo: context.url.pathname,
  });

  context.cache.clear();
  primeAuthContext(context, auth);
  return auth;
}

export const logout = signOut;

export async function requestPasswordReset(
  request: WpPasswordResetRequest,
  input?: AstroPressAstroLike,
): Promise<WpAuthMessageResult> {
  const context = getRequestContext(input);
  const login = request.login ?? request.email ?? request.username;

  if (!login) {
    throw new AstroPressAuthActionError(400, 'missing_login', 'Email or username is required.');
  }

  return postAuthAction<WpAuthMessageResult>(context, 'request_password_reset', { login });
}

export const sendPasswordResetEmail = requestPasswordReset;

export async function resetPassword(reset: WpPasswordReset, input?: AstroPressAstroLike): Promise<WpAuthMessageResult> {
  const context = getRequestContext(input);
  return postAuthAction<WpAuthMessageResult>(context, 'reset_password', { ...reset });
}

function resolveAuthInput(input: AstroPressAstroLike | AuthContextOptions | undefined, options: AuthContextOptions) {
  if (isAstroLike(input)) {
    return {
      context: getRequestContext(input),
      authOptions: options,
    };
  }

  return {
    context: getRequestContext(),
    authOptions: input ?? options,
  };
}

function hasLoginCookie(input?: AstroPressAstroLike | AuthContextOptions): boolean {
  return isLoggedInCookie(resolveAuthInput(input, {}).context.cookie);
}

function isAstroLike(input: unknown): input is AstroPressAstroLike {
  return Boolean(input && typeof input === 'object' && 'request' in input);
}

/** Stores the auth context that arrived with the page, for the page's own URL. */
export function primeAuthContext(context: AstroPressRequestContext, auth: WpAuthContext): void {
  context.cache.set(authCacheKey(defaultAction, context.url.pathname), auth);
}

export function authRequestHeaders(context: AstroPressRequestContext, secret: string): Record<string, string> {
  const headers = internalHeaders(secret);

  if (context.cookie) {
    headers.cookie = context.cookie;
  }

  return headers;
}

function authCacheKey(action: string, redirectTo: string): string {
  return `wordpress:auth:${action}:${redirectTo}`;
}

async function fetchAuthContext(context: AstroPressRequestContext, action: string, redirectTo: string) {
  const { origin, secret } = requireInternalEndpoint();
  const url = new URL(`${origin}/index.php`);
  url.searchParams.set('astropress_internal_auth', '1');
  url.searchParams.set('action', action);
  url.searchParams.set('redirect_to', new URL(redirectTo, context.url).toString());

  const response = await fetch(url, { headers: authRequestHeaders(context, secret) });

  if (!response.ok) {
    throw new Error(`WordPress auth context failed: ${response.status} ${await response.text()}`);
  }

  return response.json() as Promise<WpAuthContext>;
}

function postAuthAction<T>(context: AstroPressRequestContext, action: string, body: Record<string, unknown>): Promise<T> {
  return postInternalAction<T>(context, 'astropress_internal_auth_action', { action, ...body });
}

/** Performs an action as the current visitor and passes on the cookies WordPress sets. */
export async function postInternalAction<T>(
  context: AstroPressRequestContext,
  endpoint: 'astropress_internal_auth_action' | 'astropress_internal_woocommerce',
  body: Record<string, unknown>,
): Promise<T> {
  const { origin, secret } = requireInternalEndpoint();
  const response = await fetch(`${origin}/index.php?${endpoint}=1`, {
    method: 'POST',
    headers: { ...authRequestHeaders(context, secret), 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });

  if (!response.ok) {
    const error = await response.json().catch(() => ({})) as { code?: string; message?: string };
    throw new AstroPressAuthActionError(
      response.status,
      error.code ?? 'action_failed',
      error.message ?? `WordPress action failed: ${response.status} ${response.statusText}`,
    );
  }

  forwardResponseCookies(response, context);
  return response.json() as Promise<T>;
}
