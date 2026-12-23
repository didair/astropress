<?php

declare(strict_types=1);

namespace AstroPress\Bridge\Render;

use AstroPress\Bridge\Content\Menus;
use AstroPress\Bridge\Rest\Dispatcher;

/**
 * Sends REST responses along with the page, so Astro does not have to ask for them later.
 *
 * Astro remembers what each page's templates read and asks for it with the page. Projects can
 * add paths with the `astropress/preload` filter to have them there from the very first visit.
 */
final class Preload
{
    private const MENUS = '/astropress/v1/menus';

    public static function collect(?array $route): array
    {
        $paths = apply_filters('astropress/preload', [...self::defaults($route), ...self::requested()], $route);
        $responses = [[
            'path' => self::MENUS,
            'status' => 200,
            'headers' => (object) [],
            'body' => Menus::all(),
        ]];
        $known = [self::MENUS => true];

        foreach (array_filter((array) $paths, 'is_string') as $path) {
            $key = self::normalize($path);

            if (! isset($known[$key])) {
                $known[$key] = true;
                $responses[] = ['path' => $path] + Dispatcher::get($path);
            }
        }

        return $responses;
    }

    private static function defaults(?array $route): array
    {
        $is_product = ($route['kind'] ?? '') === 'single' && ($route['postType'] ?? '') === 'product';

        return $is_product && class_exists('WooCommerce')
            ? ['/wc/store/v1/products?slug=' . rawurlencode($route['slug']) . '&per_page=1']
            : [];
    }

    /** What the templates read the last time Astro rendered this page. */
    private static function requested(): array
    {
        $paths = json_decode(wp_unslash((string) ($_SERVER['HTTP_X_ASTROPRESS_PRELOAD'] ?? '')), true);

        return is_array($paths) ? $paths : [];
    }

    /** The order of parameters makes no difference. */
    private static function normalize(string $path): string
    {
        [$route, $query] = array_pad(explode('?', $path, 2), 2, '');
        parse_str($query, $params);
        ksort($params);

        return $params === [] ? $route : $route . '?' . http_build_query($params);
    }
}
