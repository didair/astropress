<?php

declare(strict_types=1);

namespace AstroPress\Bridge\Render;

use AstroPress\Bridge\Auth\AuthContext;
use AstroPress\Bridge\Http\OutputBuffer;
use AstroPress\Bridge\WooCommerce\VisitorCart;

/** Everything Astro needs to render the current URL, produced by one WordPress request. */
final class PageDocument
{
    /**
     * The steps follow the order of a classic theme: head, body open, loop, footer.
     * Plugins can therefore enqueue assets in one step and have them printed in a later one.
     */
    public static function build(): array
    {
        DefaultAssets::omitWhenConfigured();

        $head = OutputBuffer::capture('wp_head');
        $body_open = OutputBuffer::capture('wp_body_open');
        $route = CurrentRoute::describe();
        $hooks = HookRunner::captured();
        $preload = Preload::collect($route);
        $data = (object) apply_filters('astropress/page_data', [], $route);
        wp_reset_postdata();
        $footer = OutputBuffer::capture('wp_footer');

        return [
            'route' => $route,
            'language' => get_bloginfo('language'),
            'bodyClass' => implode(' ', get_body_class()),
            'head' => $head,
            'bodyOpen' => $body_open,
            'footer' => $footer,
            'hooks' => (object) $hooks,
            'preload' => $preload,
            'data' => $data,
            'cart' => VisitorCart::current(),
            'auth' => AuthContext::describe('wp_rest', home_url(self::requestPath())),
        ];
    }

    private static function requestPath(): string
    {
        return (string) (parse_url((string) ($_SERVER['REQUEST_URI'] ?? '/'), PHP_URL_PATH) ?: '/');
    }
}
