export type CloudSyncMode = 'production' | 'staging';

export interface CloudSyncEndpointPolicy {
  mode: CloudSyncMode;
  defaultEndpoint: string;
  approvedStagingOrigins: readonly string[];
}

export interface StagingCloudSyncEnvironment {
  VITE_STAGING_CLOUD_SYNC_URL?: string;
  VITE_STAGING_CLOUD_SYNC_APPROVED_ORIGIN?: string;
}

export interface StagingCloudSyncConfiguration {
  endpoint: string;
  approvedOrigins: readonly string[];
}

function parseHttpsUrl(value: string): URL {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    throw new Error('Staging Cloud Sync configuration must contain valid HTTPS URLs.');
  }
  if (
    url.protocol !== 'https:' ||
    url.username ||
    url.password ||
    url.search ||
    url.hash
  ) {
    throw new Error('Staging Cloud Sync configuration must contain valid HTTPS URLs.');
  }
  return url;
}

export function createStagingCloudSyncConfiguration(
  environment: StagingCloudSyncEnvironment
): StagingCloudSyncConfiguration {
  const endpoint = environment.VITE_STAGING_CLOUD_SYNC_URL?.trim() || '';
  const approvedOrigin = environment.VITE_STAGING_CLOUD_SYNC_APPROVED_ORIGIN?.trim() || '';

  if (!endpoint && !approvedOrigin) {
    return { endpoint: '', approvedOrigins: [] };
  }
  if (!endpoint || !approvedOrigin) {
    throw new Error('Staging Cloud Sync requires both an explicit endpoint and an approved origin.');
  }

  const endpointUrl = parseHttpsUrl(endpoint);
  const approvedUrl = parseHttpsUrl(approvedOrigin);
  if (approvedUrl.pathname !== '/' || endpointUrl.origin !== approvedUrl.origin) {
    throw new Error('Staging Cloud Sync endpoint does not match its approved origin.');
  }

  return {
    endpoint: `${endpointUrl.origin}${endpointUrl.pathname.replace(/\/+$/, '')}`,
    approvedOrigins: [approvedUrl.origin],
  };
}

export function normalizeCloudSyncEndpoint(
  configuredEndpoint: string | undefined,
  policy: CloudSyncEndpointPolicy
): string {
  const trimmed = (configuredEndpoint || '').trim().replace(/\/+$/, '');

  if (policy.mode === 'production') {
    if (!trimmed) return policy.defaultEndpoint;
    if (!/^https?:\/\//i.test(trimmed)) return `https://${trimmed}`;
    return trimmed;
  }

  const candidate = trimmed || policy.defaultEndpoint;
  if (!candidate) return '';

  let url: URL;
  try {
    url = parseHttpsUrl(candidate);
  } catch {
    return '';
  }
  if (!policy.approvedStagingOrigins.includes(url.origin)) return '';
  return `${url.origin}${url.pathname.replace(/\/+$/, '')}`;
}

function isRelativeSameOriginPath(target: string): boolean {
  return target.startsWith('/') && !target.startsWith('//');
}

export function isCloudSyncTargetAllowed(
  target: string,
  policy: CloudSyncEndpointPolicy
): boolean {
  if (policy.mode === 'production' || isRelativeSameOriginPath(target)) return true;
  return Boolean(normalizeCloudSyncEndpoint(target, policy));
}

export async function fetchCloudSyncTarget(
  target: string,
  requestUrl: string,
  init: RequestInit,
  policy: CloudSyncEndpointPolicy,
  fetcher: typeof fetch = fetch
): Promise<Response | null> {
  if (!isCloudSyncTargetAllowed(target, policy)) return null;
  if (!isCloudSyncTargetAllowed(requestUrl, policy)) return null;
  return fetcher(requestUrl, init);
}
