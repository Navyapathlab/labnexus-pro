const PRODUCTION_CLOUD_SYNC_ORIGIN =
  'https://ais-pre-2c2vnmrryggio3wxh5gtbq-889665398064.asia-southeast1.run.app';

function parseConfiguredOrigin(value: string, staging: boolean): string {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    throw new Error('Cloud Sync relay origin configuration is invalid.');
  }
  if (
    url.protocol !== 'https:' ||
    url.username ||
    url.password ||
    url.search ||
    url.hash ||
    (staging && url.pathname !== '/')
  ) {
    throw new Error('Cloud Sync relay origin configuration is invalid.');
  }
  return url.origin;
}

export function resolveCloudSyncRelayAllowedOrigins(
  environment: Record<string, string | undefined>
): Set<string> {
  const runtimeEnvironment = environment.PATHOXPERT_ENV?.trim().toLowerCase();
  if (runtimeEnvironment === 'staging') {
    const configuredStagingOrigin = environment.PATHOXPERT_STAGING_CLOUD_SYNC_ORIGIN?.trim();
    if (!configuredStagingOrigin) return new Set();
    const origin = parseConfiguredOrigin(configuredStagingOrigin, true);
    if (origin === PRODUCTION_CLOUD_SYNC_ORIGIN) return new Set();
    return new Set([origin]);
  }
  if (runtimeEnvironment && runtimeEnvironment !== 'production') {
    throw new Error('Cloud Sync relay environment configuration is invalid.');
  }

  const allowedOrigins = new Set([PRODUCTION_CLOUD_SYNC_ORIGIN]);
  const configuredOrigins = String(environment.CLOUD_SYNC_RELAY_ALLOWED_ORIGINS || '')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);
  for (const origin of configuredOrigins) {
    allowedOrigins.add(parseConfiguredOrigin(origin, false));
  }
  return allowedOrigins;
}

export function isCloudSyncRelayOriginAllowed(
  target: URL,
  allowedOrigins: ReadonlySet<string>
): boolean {
  return (
    target.protocol === 'https:' &&
    !target.username &&
    !target.password &&
    !target.search &&
    !target.hash &&
    allowedOrigins.has(target.origin)
  );
}
