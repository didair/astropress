<?php

declare(strict_types=1);

namespace AstroPress\Bridge\Render;

use AstroPress\Bridge\Content\Menus;
use AstroPress\Bridge\Rest\Dispatcher;

/**
 * Sends REST responses along with the page, so Astro does not have to ask for them later.
 *
 * Projects add paths with the `astropress/preload` filter. Templates do not change: a helper
 * such as `getProducts()` finds its answer in the page instead of starting WordPress again.
 */
final class Preload
{
    public static function collect(?array $route): array
    {
        $paths = apply_filters('astropress/preload', self::defaults($route), $route);
        $responses = array_map(
            static fn (string $path): array => ['path' => $path] + Dispatcher::get($path),
            array_values(array_unique(array_filter((array) $paths, 'is_string'))),
        );

        $responses[] = [
            'path' => '/astropress/v1/menus',
            'status' => 200,
            'headers' => (object) [],
            'body' => Menus::all(),
        ];

        return $responses;
    }

    private static function defaults(?array $route): array
    {
        $is_product = ($route['kind'] ?? '') === 'single' && ($route['postType'] ?? '') === 'product';

        return $is_product && class_exists('WooCommerce')
            ? ['/wc/store/v1/products?slug=' . rawurlencode($route['slug']) . '&per_page=1']
            : [];
    }
}
