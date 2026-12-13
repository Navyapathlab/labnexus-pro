/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { AuthPrincipalType, SuperAdminProfile } from '../types';

const AUTH_TOKEN_KEY = 'pathoxpert_auth_token_v1';
const AUTH_PRINCIPAL_KEY = 'pathoxpert_principal_type_v1';
const SUPER_ADMIN_PROFILE_KEY = 'pathoxpert_super_admin_v1';
const COOKIE_SESSION_MARKER = 'cookie-session';

type ValidatedAuthSession = {
  sessionId: string;
  principalType: AuthPrincipalType;
  principalId: string;
};

function getLegacyStoredToken(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    return localStorage.getItem(AUTH_TOKEN_KEY) || sessionStorage.getItem(AUTH_TOKEN_KEY);
  } catch {
    return null;
  }
}

function clearLegacyStoredToken(): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.removeItem(AUTH_TOKEN_KEY);
    sessionStorage.removeItem(AUTH_TOKEN_KEY);
  } catch {}
}

let memoryBearerToken: string | null = null;
let validatedAuthSession: ValidatedAuthSession | null = null;
let authSessionGeneration = 0;

export function getAuthToken(): string | null {
  return memoryBearerToken || getLegacyStoredToken() || (validatedAuthSession ? COOKIE_SESSION_MARKER : null);
}

export function getValidatedAuthSession(): ValidatedAuthSession | null {
  return validatedAuthSession;
}

export function hasAuthenticatedSession(): boolean {
  return Boolean(getAuthToken());
}

export function setAuthToken(token: string | null, _remember: boolean = true): void {
  if (!token) {
    authSessionGeneration += 1;
    validatedAuthSession = null;
    memoryBearerToken = null;
    clearLegacyStoredToken();
    return;
  }
  if (token === COOKIE_SESSION_MARKER) {
    clearLegacyStoredToken();
    return;
  }
  if (memoryBearerToken !== token) {
    authSessionGeneration += 1;
    validatedAuthSession = null;
  }
  memoryBearerToken = token;
  clearLegacyStoredToken();
}

export function clearValidatedAuthSession(): void {
  authSessionGeneration += 1;
  validatedAuthSession = null;
}

export function prepareForCookieSessionValidation(): void {
  authSessionGeneration += 1;
  memoryBearerToken = null;
  validatedAuthSession = null;
  clearLegacyStoredToken();
}

export async function validateAuthSession(): Promise<{ response: Response; data: any }> {
  const generationAtStart = authSessionGeneration;
  const storedLegacyToken = getLegacyStoredToken();
  const bearerToken = memoryBearerToken || storedLegacyToken;
  const headers = new Headers();
  if (bearerToken) {
    headers.set('Authorization', `Bearer ${bearerToken}`);
  }
  if (storedLegacyToken) {
    const remember = (() => {
      try {
        return Boolean(localStorage.getItem(AUTH_TOKEN_KEY));
      } catch {
        return false;
      }
    })();
    headers.set('X-Session-Persistent', remember ? 'true' : 'false');
  }

  const response = await fetch('/api/auth/session', {
    headers,
    cache: 'no-store',
    credentials: 'same-origin',
  });
  const data = await response.json().catch(() => null);
  const principalId =
    data?.principalType === 'user'
      ? data.user?.id
      : data?.principalType === 'super_admin'
        ? data.admin?.id
        : null;

  if (
    generationAtStart === authSessionGeneration &&
    response.ok &&
    data?.success === true &&
    (data.principalType === 'user' || data.principalType === 'super_admin') &&
    typeof principalId === 'string' &&
    principalId.trim() &&
    typeof data.sessionId === 'string' &&
    data.sessionId.trim()
  ) {
    validatedAuthSession = {
      sessionId: data.sessionId,
      principalType: data.principalType,
      principalId,
    };
    memoryBearerToken = null;
    clearLegacyStoredToken();
  } else if (
    generationAtStart === authSessionGeneration &&
    (response.status === 401 || response.status === 403)
  ) {
    validatedAuthSession = null;
    memoryBearerToken = null;
    clearLegacyStoredToken();
  }

  return { response, data };
}

export function getStoredPrincipalType(): AuthPrincipalType | null {
  if (typeof window === 'undefined') return null;
  try {
    const val = localStorage.getItem(AUTH_PRINCIPAL_KEY) || sessionStorage.getItem(AUTH_PRINCIPAL_KEY);
    return val === 'super_admin' || val === 'user' ? val : null;
  } catch {
    return null;
  }
}

export function setStoredPrincipalType(type: AuthPrincipalType | null, remember: boolean = true): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.removeItem(AUTH_PRINCIPAL_KEY);
    sessionStorage.removeItem(AUTH_PRINCIPAL_KEY);
    if (type) {
      (remember ? localStorage : sessionStorage).setItem(AUTH_PRINCIPAL_KEY, type);
    }
  } catch {}
}

export function getStoredSuperAdmin(): SuperAdminProfile | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem(SUPER_ADMIN_PROFILE_KEY) || sessionStorage.getItem(SUPER_ADMIN_PROFILE_KEY);
    return raw ? (JSON.parse(raw) as SuperAdminProfile) : null;
  } catch {
    return null;
  }
}

export function setStoredSuperAdmin(profile: SuperAdminProfile | null, remember: boolean = true): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.removeItem(SUPER_ADMIN_PROFILE_KEY);
    sessionStorage.removeItem(SUPER_ADMIN_PROFILE_KEY);
    if (profile) {
      (remember ? localStorage : sessionStorage).setItem(SUPER_ADMIN_PROFILE_KEY, JSON.stringify(profile));
    }
  } catch {}
}

export function clearAllAuthStorage(): void {
  authSessionGeneration += 1;
  memoryBearerToken = null;
  clearLegacyStoredToken();
  clearValidatedAuthSession();
  setStoredPrincipalType(null);
  setStoredSuperAdmin(null);
}

export function getAuthHeaders(extra?: HeadersInit, includeBearer: boolean = false): Headers {
  const headers = new Headers(extra || {});
  const token = includeBearer ? memoryBearerToken || getLegacyStoredToken() : null;
  if (token && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${token}`);
  }
  return headers;
}

export async function authFetch(input: RequestInfo | URL, init: RequestInit = {}): Promise<Response> {
  const headers = getAuthHeaders(init.headers, false);
  const response = await fetch(input, {
    ...init,
    headers,
    credentials: init.credentials || 'same-origin',
  });
  return response;
}
