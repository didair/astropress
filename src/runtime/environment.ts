import { randomBytes } from 'node:crypto';
import type { LoadedAstroPressConfig } from '../config.js';
import type { ContentCacheSettings } from '../wordpress/cache/shared-cache.js';
import { contentVersionFile } from './content-version.js';
import { assertPortAvailable, resolveInternalPort } from './ports.js';
import { internalProxyUrl } from './proxy.js';
import { phpServerUrl } from './wp-config.js';

/** Settings the PHP and Astro processes read. Set before wp-config.php is generated. */
export function exportRuntimeSettings(config: LoadedAstroPressConfig): void {
  const { cache: { enabled: cacheEnabled, ...cache }, hooks, omitDefaultAssets } = config.wordpress;
  const settings: ContentCacheSettings = { ...cache, versionFile: contentVersionFile(config.root) };

  process.env.ASTROPRESS_INTERNAL_SECRET ??= randomBytes(32).toString('hex');
  // Off during development, where changes to PHP code must be visible immediately.
  process.env.ASTROPRESS_CACHE ??= cacheEnabled && process.env.NODE_ENV === 'production' ? '1' : '0';
  process.env.ASTROPRESS_CACHE_SETTINGS = JSON.stringify(settings);
  process.env.ASTROPRESS_HOOKS_CACHE ??= hooks.cache.enabled ? '1' : '0';
  process.env.ASTROPRESS_HOOKS_CACHE_TTL ??= String(hooks.cache.ttl);
  process.env.ASTROPRESS_OMIT_DEFAULT_ASSETS ??= omitDefaultAssets ? '1' : '0';
}

/** Picks the internal ports and tells the Astro process where to find WordPress. */
export async function assignListeners(config: LoadedAstroPressConfig): Promise<void> {
  const { dev } = config;
  dev.phpPort = await resolveInternalPort(dev.phpHost, dev.phpPort);
  dev.astroPort = await resolveInternalPort(dev.astroHost, dev.astroPort);

  const proxy = proxyListener(config);
  await assertPortAvailable(proxy.host, proxy.port, 'AstroPress proxy');

  process.env.ASTROPRESS_PUBLIC_URL = config.wordpress.url;
  process.env.ASTROPRESS_PROXY_INTERNAL_URL = internalProxyUrl(config);
  process.env.ASTROPRESS_PHP_URL = phpServerUrl(config);
}

export function printListeners(config: LoadedAstroPressConfig): void {
  const proxy = proxyListener(config);
  console.log(`✓ AstroPress proxy listener: http://${proxy.host}:${proxy.port}`);
  console.log(`✓ WordPress internal server: ${phpServerUrl(config)}`);
  console.log(`✓ Astro internal server: http://${config.dev.astroHost}:${config.dev.astroPort}`);
}

/** Reads the `--verbose` flag and passes it on to child processes. */
export function enableVerboseOutput(): boolean {
  const verbose = process.argv.includes('--verbose') || process.env.ASTROPRESS_VERBOSE === '1';
  if (verbose) process.env.ASTROPRESS_VERBOSE = '1';
  return verbose;
}

function proxyListener(config: LoadedAstroPressConfig) {
  const publicUrl = new URL(config.wordpress.url);

  return {
    host: config.dev.proxyHost || publicUrl.hostname,
    port: config.dev.proxyPort || Number(publicUrl.port || 3000),
  };
}
