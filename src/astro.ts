import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { AstroIntegration } from 'astro';
import { getWordPressBaseUrl } from './wordpress/http/endpoint.js';

export interface AstroPressAstroOptions {
  configFile?: string;
}

export default function astropress(_options: AstroPressAstroOptions = {}): AstroIntegration {
  return {
    name: 'astropress',
    hooks: {
      'astro:config:setup': ({ command, config, injectRoute, addDevToolbarApp, addMiddleware, logger, updateConfig }) => {
        const checkOrigin = config.security?.checkOrigin !== false;

        updateConfig({
          // WordPress content is only known when a page is visited.
          output: 'server',
          // Replaced below by a check that knows the public address at runtime.
          security: { checkOrigin: false },
          vite: {
            resolve: {
              alias: [
                {
                  find: 'wp-types',
                  replacement: fileURLToPath(new URL('./.astropress/types.d.ts', config.root)),
                },
                ...(isSourceIntegration() ? sourceAliases() : []),
              ],
            },
            ...(command === 'dev' ? { server: devServerSettings() } : {}),
          },
        });

        if (!hasProjectCatchAllRoute(fileURLToPath(config.root))) {
          injectRoute({
            pattern: '/[...slug]',
            entrypoint: new URL('../runtime/route.astro', import.meta.url),
            prerender: false,
          });
        }

        if (checkOrigin) {
          addMiddleware({ order: 'pre', entrypoint: packageEntrypoint('./origin-check-middleware') });
        }

        addMiddleware({ order: 'pre', entrypoint: packageEntrypoint('./request-context-middleware') });

        if (command === 'dev') {
          addDevToolbarApp({
            id: 'astropress',
            name: 'AstroPress',
            icon: 'sitemap',
            entrypoint: packageEntrypoint('./dev-toolbar/astropress-toolbar'),
          });
        }

        logger.info('AstroPress integration loaded.');
      },
    },
  };
}

function hasProjectCatchAllRoute(root: string) {
  return [
    join(root, 'src/pages/[...slug].astro'),
    join(root, 'src/pages/[...slug].ts'),
    join(root, 'src/pages/[...slug].js'),
  ].some((file) => existsSync(file));
}

/** Browsers reach Vite through the AstroPress proxy, on the address of the site itself. */
function devServerSettings() {
  const { hostname, port, protocol } = new URL(getWordPressBaseUrl());
  const isSecure = protocol === 'https:';

  return {
    allowedHosts: [hostname],
    ws: {
      protocol: isSecure ? 'wss' : 'ws',
      host: hostname,
      clientPort: Number(port || (isSecure ? 443 : 80)),
    },
  };
}

/** A module of this package: TypeScript in the repository, JavaScript once published. */
function packageEntrypoint(path: string): URL {
  return new URL(`${path}${isSourceIntegration() ? '.ts' : '.js'}`, import.meta.url);
}

function isSourceIntegration() {
  return fileURLToPath(import.meta.url).endsWith('/src/astro.ts');
}

function sourceAliases() {
  return [
    alias('astropress/actions', './actions/index.ts'),
    alias('astropress/collections', './collections.ts'),
    alias('astropress/components', '../runtime/components/index.js'),
    alias('astropress/wordpress', './wordpress/index.ts'),
    alias('astropress/woocommerce', './woocommerce/index.ts'),
    alias('astropress/astro', './astro.ts'),
    alias('astropress', './index.ts'),
  ];
}

function alias(find: string, replacement: string) {
  return {
    find,
    replacement: fileURLToPath(new URL(replacement, import.meta.url)),
  };
}
