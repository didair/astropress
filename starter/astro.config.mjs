import { defineConfig } from 'astro/config';
import astropress from 'astropress/astro';

export default defineConfig({
  integrations: [astropress()],
});
