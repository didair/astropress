import { defineConfig } from './src/index.js';

// The database and the site's URL come from the WP_* variables in .env.
export default defineConfig({
  wordpress: {
    menus: {
      primary: 'Primary menu',
      footer: 'Footer menu',
    },
  },
});
