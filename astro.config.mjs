import { defineConfig } from 'astro/config';
import astropress from './src/astro.ts';

export default defineConfig({
  integrations: [astropress()],
});
