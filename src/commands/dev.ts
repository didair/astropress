import { loadAstroPressConfig } from '../config.js';
import { ensureComposerInstall } from '../runtime/composer.js';
import { startAstroServer, stopAstroServer } from '../runtime/astro.js';
import { startPhpServer } from '../runtime/php.js';
import { waitForExit } from '../runtime/process.js';
import { assignListeners, enableVerboseOutput, exportRuntimeSettings, printListeners } from '../runtime/environment.js';
import { startUnifiedProxy } from '../runtime/proxy.js';
import { writeWordPressConfig } from '../runtime/wp-config.js';
import { runDoctorChecks } from './doctor.js';
import { startWordPressAssetWatcher } from '../runtime/wp-assets.js';

export async function runDev() {
  const config = await loadAstroPressConfig();
  const verbose = enableVerboseOutput();

  console.log('AstroPress dev runtime');
  console.log(`- local site: ${config.wordpress.url}`);
  console.log(`- WordPress docroot: ${config.wordpress.docroot}`);
  console.log(`- WordPress content: ${config.wordpress.contentDir}`);
  console.log(`- templates: ${config.templates.directory}`);
  console.log(`- database: ${config.database.driver}://${config.database.user}@${config.database.host}:${config.database.port}/${config.database.name}`);
  console.log('');

  try {
    exportRuntimeSettings(config);
    await ensureComposerInstall(config);
    writeWordPressConfig(config);
    const result = await runDoctorChecks(config, { live: false });

    if (result.errors > 0) {
      console.log('');
      console.log('Fix the errors above before starting the dev runtime.');
      process.exitCode = 1;
      return;
    }

    await stopAstroServer(config);
    await assignListeners(config);
  } catch (error) {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
    return;
  }

  console.log('');
  if (verbose) printListeners(config);

  const assets = await startWordPressAssetWatcher(config).catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
    return undefined;
  });

  if (process.exitCode) {
    return;
  }

  const php = startPhpServer(config);
  const astro = await startAstroServer(config);
  const proxy = await startUnifiedProxy(config);

  console.log(`✓ AstroPress ready at ${proxy.url}`);
  console.log('Press Ctrl+C to stop.');
  console.log('');

  await waitForExit([php, astro]);
  await assets?.stop();
  await proxy.stop();
}
