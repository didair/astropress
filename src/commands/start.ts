import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { loadAstroPressConfig } from '../config.js';
import { startAstroPreviewServer } from '../runtime/astro.js';
import { ensureComposerInstall } from '../runtime/composer.js';
import { startCron } from '../runtime/cron.js';
import { startProductionPhp } from '../runtime/php-fpm.js';
import type { ManagedProcess } from '../runtime/process.js';
import { assignListeners, enableVerboseOutput, exportRuntimeSettings, printListeners } from '../runtime/environment.js';
import { startUnifiedProxy } from '../runtime/proxy.js';
import { waitForExit } from '../runtime/process.js';
import { writeWordPressConfig } from '../runtime/wp-config.js';
import { runDoctorChecks } from './doctor.js';

export async function runStart() {
  process.env.NODE_ENV ??= 'production';
  const config = await loadAstroPressConfig();
  const verbose = enableVerboseOutput();

  console.log('AstroPress production runtime');
  console.log(`- site: ${config.wordpress.url}`);
  console.log(`- WordPress docroot: ${config.wordpress.docroot}`);
  console.log(`- WordPress content: ${config.wordpress.contentDir}`);
  console.log('');

  try {
    assertBuildOutput(config.root);
    exportRuntimeSettings(config);

    await ensureComposerInstall(config);
    writeWordPressConfig(config);

    const result = await runDoctorChecks(config, { live: false });
    if (result.errors > 0) {
      console.log('');
      console.log('Fix the errors above before starting the production runtime.');
      process.exitCode = 1;
      return;
    }

    config.dev.phpHost = '127.0.0.1';
    await assignListeners(config);
  } catch (error) {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
    return;
  }

  if (verbose) printListeners(config);

  const processes: ManagedProcess[] = [];
  let stopCron: (() => void) | undefined;
  let proxy: Awaited<ReturnType<typeof startUnifiedProxy>> | undefined;
  try {
    const php = await startProductionPhp(config);
    processes.push(...php.processes);
    processes.push(await startAstroPreviewServer(config));
    proxy = await startUnifiedProxy(config);
    stopCron = startCron(config);

    console.log(`✓ AstroPress production runtime ready at ${proxy.url}`);
    console.log('Press Ctrl+C to stop.');
    console.log('');

    await waitForExit(processes);
  } catch (error) {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  } finally {
    stopCron?.();
    for (const process of processes) process.stop();
    await proxy?.stop();
  }
}

function assertBuildOutput(root: string) {
  const dist = join(root, 'dist');
  if (!existsSync(dist)) {
    throw new Error('Astro build output was not found at dist/. Run `astropress build` before `astropress start`.');
  }
}
