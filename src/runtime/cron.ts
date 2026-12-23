import type { LoadedAstroPressConfig } from '../config.js';
import { phpServerUrl } from './wp-config.js';

const intervalMs = 60_000;

/**
 * Runs WordPress' scheduled tasks every minute.
 *
 * WordPress normally checks for them when it handles a visit. Visits served from the cache
 * do not reach it, so scheduled posts and sales would otherwise start late.
 */
export function startCron(config: LoadedAstroPressConfig): () => void {
  const { host, protocol } = new URL(config.wordpress.url);
  const headers = { 'x-forwarded-host': host, 'x-forwarded-proto': protocol.replace(':', '') };

  const timer = setInterval(() => {
    fetch(`${phpServerUrl(config)}/wp-cron.php?doing_wp_cron`, { headers })
      .then((response) => response.body?.cancel())
      .catch((error) => console.error(`WordPress scheduled tasks could not start: ${error instanceof Error ? error.message : error}`));
  }, intervalMs);

  return () => clearInterval(timer);
}
