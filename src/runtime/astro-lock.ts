import { readFileSync, rmSync } from 'node:fs';
import net from 'node:net';
import { join } from 'node:path';

/**
 * Astro refuses to start a preview while the process in its lock file is alive. Containers hand
 * out the same process IDs after every restart, so a lock that was left behind can point to a
 * new process. A server that does not accept connections is not running, whatever its ID says.
 */
export async function removeStalePreviewLock(root: string): Promise<void> {
  const lockFile = join(root, '.astro/preview.json');
  const address = readAddress(lockFile);

  if (address && !await acceptsConnections(address)) {
    rmSync(lockFile, { force: true });
  }
}

function readAddress(lockFile: string): URL | undefined {
  try {
    return new URL(JSON.parse(readFileSync(lockFile, 'utf8')).url);
  } catch {
    // Astro ignores lock files that are missing or damaged.
    return undefined;
  }
}

function acceptsConnections(address: URL): Promise<boolean> {
  return new Promise((resolve) => {
    const socket = net.connect(Number(address.port), address.hostname.replace(/^\[|\]$/g, ''));
    const finish = (connected: boolean) => {
      socket.destroy();
      resolve(connected);
    };

    socket.setTimeout(1000, () => finish(false));
    socket.once('connect', () => finish(true));
    socket.once('error', () => finish(false));
  });
}
