# AstroPress

AstroPress is an Astro-first WordPress development framework.

One entrypoint for everything you need, no fuzz and no magic.

## Requirements

- Node.js 20+
- PHP 8.3+
- Composer
- a MySQL or MariaDB server

## Get started

```bash
mkdir my-site
cd my-site
npm init -y
npx astropress init
cp .env.example .env
```

`astropress init` creates the starter files, adds the needed package dependencies, and runs install.

Edit `.env` with your database credentials, run `npm run dev`, wait for the initial configuration and then open:

```txt
http://localhost:3000
```

If the database is empty, go to `/wp-admin/` and complete the WordPress installer.

## Commands

```bash
npm run dev      # Start the local AstroPress runtime
npm run build    # Build Astro + WordPress assets for deployment
npm run start    # Start the built AstroPress runtime
npm run doctor   # Check PHP, Composer, WordPress, config, and environment
npm run types    # Generate WordPress-derived TypeScript types
npm run check    # Run Astro type checking
npm run upgrade  # Upgrade AstroPress-managed project files
npx astropress composer install  # Run Composer in the project
npx astropress wp plugin list    # Run WP-CLI when installed
```

For internal runtime diagnostics:

```bash
npm run dev -- --verbose
```

## Upgrading

Upgrade an AstroPress project from inside the project with:

```bash
npx astropress@latest upgrade
```

The command updates the local `astropress` dependency, refreshes AstroPress-owned WordPress runtime files such as the bridge mu-plugin and placeholder theme, and overwrites starter support files with timestamped `.old` backups. Use `--dry-run` to preview changes first and `--force-config` if you also want to overwrite `astropress.config.ts`.

## Production build and start

The first deployable AstroPress runtime mirrors development mode without watchers, HMR, or the dev toolbar. Build optimized Astro and WordPress-side assets with:

```bash
npm run build
```

Then start the built runtime:

```bash
npm run start
```

`astropress build` validates the project, installs Composer dependencies when needed, refreshes the generated WordPress bridge/theme files, builds block/plugin assets in production mode, runs `astro build`, and writes `.astropress/deploy.json`.

`astropress start` starts PHP-FPM and an internal Nginx HTTP gateway for WordPress, starts Astro's built preview/server command, and puts the same AstroPress proxy in front of both. The command monitors the internal processes and stops if one fails. Install `php-fpm` and `nginx` in the production image. Development still uses PHP's built-in server. Only the AstroPress proxy needs a public port. WordPress internals go to WordPress; public frontend routes go to Astro:

```txt
/wp-admin/*      -> WordPress
/wp-login.php    -> WordPress
/wp-json/*       -> WordPress
/wp-content/*    -> WordPress files, including uploads
/wp-includes/*   -> WordPress files
/*.php           -> WordPress
/*               -> Astro
```

For this first production shape, WordPress owns media. AstroPress serves WordPress-origin `/wp-content/uploads` URLs and does not sync uploads to a CDN, rewrite media URLs, or run WordPress media through Astro's image pipeline.

Set `ASTROPRESS_PHP_FPM_WORKERS` to a positive integer to change the PHP-FPM worker limit (default: `4`). Size this value for available memory and WordPress request cost. PHP-FPM and Nginx listen only inside the runtime. For a single-image deployment, install both in the image, run `astropress build` when the image is built, and use `astropress start` as the container command. Keep uploads on persistent storage. Set the eight standard WordPress auth key/salt environment variables to stable deployment secrets. Keys that are missing are generated once and stored in `.astropress/auth-keys.json`, which is lost when a container is replaced and then signs everyone out.

## Folder structure

```txt
my-site/
  astro.config.mjs
  astropress.config.ts
  composer.json
  .env

  .astropress/
    types.d.ts             # generated WordPress types

  src/
    live.config.ts
    templates/             # optional template overrides

  wordpress/
    public/              # Composer-installed WordPress core
    content/
      mu-plugins/        # AstroPress bridge is generated here
      themes/            # AstroPress placeholder theme is generated here
      plugins/
      uploads/
```

## Templates

AstroPress ships default templates from the package. Create files in `src/templates` only when you want to override them.

Examples:

```txt
src/templates/pages/front-page.astro
src/templates/layouts/Base.astro
src/templates/pages/page-about.astro
src/templates/posts/single.astro
src/templates/posts/archive.astro
src/templates/taxonomies/category.astro
src/templates/search.astro
src/templates/404.astro
```

Template props are typed by importing the matching generated type as Astro's `Props` type:

```astro
---
import type { WpPageTemplateProps as Props } from 'wp-types';

const { title, content, item, route, Layout } = Astro.props;
---

<Layout {...Astro.props}>
  <h1>{title}</h1>
  <div set:html={content} />
</Layout>
```

Available generated types include `WpPageTemplateProps`, `WpSingleTemplateProps`,
`WpArchiveTemplateProps`, `WpSearchTemplateProps`, and `WpTaxonomyTemplateProps`.
Custom post types and taxonomies can be narrowed with a generic, such as
`WpSingleTemplateProps<'product'>`.

`npm run types` writes these project-specific types to `.astropress/types.d.ts`.
AstroPress exposes that generated file through the `wp-types` alias.

## WordPress data

AstroPress uses Astro Live Collections for WordPress data:

```ts
import { getLiveCollection, getLiveEntry } from 'astro:content';

const route = await getLiveEntry('routes', { path: '/' });
const posts = await getLiveCollection('posts', { page: 1, perPage: 10 });
const menu = await getLiveEntry('menus', { location: 'primary' });
```

The collections are defined in `src/live.config.ts`. Add custom post types by name:

```ts
import { wordPressCollections } from 'astropress/collections';

export const collections = wordPressCollections({ products: 'product' });
```

After `npm run dev` or `npm run check`, collection names and filters should have TypeScript completion.

## Menus

Register WordPress menu positions in `astropress.config.ts`:

```ts
export default defineConfig({
  wordpress: {
    menus: {
      primary: 'Primary menu',
      footer: 'Footer menu',
    },
  },
});
```

Then assign menus to those locations in WordPress admin and fetch them by location:

```ts
import { getMenuByLocation } from 'astropress/wordpress';

const menu = await getMenuByLocation('primary');
```

## How a page is rendered

Astro takes the place of the WordPress theme. For each page, AstroPress sends the visitor's URL to WordPress once. WordPress runs as it does for a classic theme: it decides what the URL is, runs the main query and lets plugins do their work. Instead of including a PHP template, it returns the result to Astro, which picks a template and renders it.

WordPress therefore owns redirects, 404s, feeds, sitemaps, `robots.txt`, and archive page sizes.

### Output from WordPress and plugins

Templates and layouts receive a `wp` prop with everything plugins add around the content. No hooks are needed:

```astro
---
import type { LayoutTemplateProps as Props } from 'wp-types';

const { wp } = Astro.props;
---

<html lang={wp?.language}>
  <head>
    <Fragment set:html={wp?.head} />
  </head>
  <body class={wp?.bodyClass}>
    <Fragment set:html={wp?.bodyOpen} />
    <slot />
    <Fragment set:html={wp?.footer} />
  </body>
</html>
```

`wp.head` contains the document title when WordPress or an SEO plugin provides one. Only add your own `<title>` when it does not, as the default layout does.

### Custom actions and filters

Use hooks for your own actions, as you would in Twig:

```astro
---
import { createHooks } from 'astropress/wordpress';

const hooks = createHooks(Astro.props);
const banner = await hooks.action('my_shop_banner');
const price = await hooks.filter('my_price_label', '100 kr');
---

<Fragment set:html={banner.rendered} />
<span set:html={price.value} />
```

Hooks called at the same moment share one extra WordPress request. To avoid that request as well, list the actions you always use:

```ts
export default defineConfig({
  wordpress: {
    hooks: {
      capture: ['my_shop_banner'],
    },
  },
});
```

They then run together with the page, and `hooks.action('my_shop_banner')` returns that output.

### Fewer requests

Reads made at the same moment, such as `getProducts()` in several components, are combined into one WordPress request automatically. Repeated reads on a page are answered from memory. Prefer `Promise.all` over several `await`s in a row. Use `readRestBody('/wp/v2/...')` from `astropress/wordpress` instead of `fetch` for your own reads, so they are included. These reads are for public data: visitor cookies are not sent.

AstroPress remembers what the templates of each page read, and asks WordPress to send it along with the page the next time. After its first visit, a page therefore needs one WordPress request.

To have certain data there from the very first visit, add it in PHP. Templates do not change:

```php
add_filter('astropress/preload', function (array $paths, ?array $route) {
    if (($route['postType'] ?? '') === 'product' && isset($route['item'])) {
        $paths[] = '/wc/store/v1/products/reviews?product_id=' . $route['item']['id'] . '&per_page=8';
    }

    return $paths;
}, 10, 2);
```

The path must have the same parameters as the read in the template. Menus and the current WooCommerce product are always included.

To pass values that have no REST route, use the `astropress/page_data` filter. The array it returns is available as `wp.data`.

### Content cache

In production, AstroPress keeps what WordPress returned in memory and shares it between visitors, so most visits do not start WordPress at all. Astro still renders every page.

The cache is emptied as soon as content changes: posts, products, prices, stock, terms, menus, approved comments, and settings. The next visitor sees the change.

Never shared:

- pages and hook output for signed-in visitors and visitors who entered a post password,
- carts, customers and orders,
- pages WordPress or a plugin marks as private, such as the WooCommerce checkout (`DONOTCACHEPAGE`, a `no-store` or `private` header, or a cookie).

Guests with a cart do get shared pages, with their own cart loaded separately through `getCart()`. A PHP hook that prints something about the visitor or their cart into a page must therefore mark the page as private:

```php
add_filter('astropress/shareable', fn (bool $shareable) => $shareable && ! is_page('my-offers'));
```

Shared pages are requested without cookies, language or IP address. If a plugin shows guests different content based on a cookie, list the beginning of its name in `bypassCookies`. Those visitors then always go to WordPress.

```ts
export default defineConfig({
  wordpress: {
    cache: {
      ttl: 300, // seconds until content is loaded again
      staleFor: 3600, // seconds after that in which old content is shown while it loads
      maxSize: 128, // megabytes
      bypassCookies: ['pll_language'],
    },
  },
});
```

Use `cache: false` to turn it off, or set `ASTROPRESS_CACHE` to `0` or `1`. It is off during development.

Changes made directly in the database are not noticed until `ttl` has passed. Restarting AstroPress empties the cache. From PHP, call `do_action('astropress/purge')`. Each container has its own cache: when you run several, a change reaches the others after `ttl`.

`astropress start` also runs WordPress' scheduled tasks every minute, because cached visits do not trigger them.

## WooCommerce

`astropress/woocommerce` reads products, the cart, the customer and orders. No PHP is needed in the project.

```astro
---
import { getCart, getOrderByKey, getProducts } from 'astropress/woocommerce';

const [cart, popular] = await Promise.all([getCart(), getProducts({ orderby: 'popularity', perPage: 4 })]);
---
```

All components can call `getCart()`: the cart is loaded once per page. Checkout and other pages that differ per visitor bring it along.

Use `getOrderByKey({ id, key })` for confirmation and order status pages that guests reach without signing in. It returns `null` when the key is wrong. Fields that plugins store on orders are only returned when you ask for them: `meta: ['tracking_number']`.

The checkout page is a normal page template. It also opens with an empty cart, so the template decides what to show. Return `true` from `woocommerce_checkout_redirect_empty_cart` to redirect visitors to the cart page instead.

### Actions for the browser

`astropress/actions` has ready-made [Astro actions](https://docs.astro.build/en/guides/actions/) for the cart, the customer's account and signing in. Add your own next to them:

```ts
// src/actions/index.ts
import { account, authentication, cart } from 'astropress/actions';

export const server = { account, authentication, cart };
```

```ts
import { actions } from 'astro:actions';

const { data: cart, error } = await actions.cart.addCartItem({ id: 12, quantity: 1 });
```

`error.message` contains the reason WordPress or WooCommerce gives, such as a product being sold out.

Forms that other websites submit are refused. AstroPress compares them with the site's public address, so one build works on every domain. Set `security.checkOrigin` to `false` in `astro.config.mjs` to turn this off.

## Blocks and plugin assets

AstroPress discovers block metadata from `src/blocks/**/block.json` and bundles WordPress-side JS/TS and optional CSS.

```txt
src/blocks/hero/block.json
src/blocks/hero/edit.tsx
src/blocks/hero/style.css # optional
```

### Blocks rendered by Astro

Place a `render.astro` next to `block.json` to render the block on the site with Astro. It receives the block's attributes as props, and inner blocks in its `<slot />`:

```astro
---
// src/blocks/tips/render.astro
import { getProducts } from 'astropress/woocommerce';

const { heading, limit } = Astro.props;
const products = await getProducts({ orderby: 'popularity', perPage: limit });
---

<h2>{heading}</h2>
<ul>{products.map(({ name }) => <li>{name}</li>)}</ul>
```

Show content that may contain such blocks with `WordPressContent` instead of `set:html`:

```astro
---
import { WordPressContent } from 'astropress/components';
---

<WordPressContent html={Astro.props.content} />
```

This works anywhere in the content, also inside blocks of plugins such as the WooCommerce checkout.
