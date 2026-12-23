<?php

declare(strict_types=1);

namespace AstroPress\Bridge\Render;

use AstroPress\Bridge\Assets\BundledAssets;
use AstroPress\Bridge\Http\InternalRequest;
use WP_Block;

/**
 * Marks the blocks that have a `render.astro`, so Astro can put its component in their place.
 *
 * WordPress keeps rendering the page as a whole. That way the blocks can be used anywhere,
 * also inside blocks of plugins such as the WooCommerce checkout.
 */
final class AstroBlocks
{
    public static function register(): void
    {
        // The public REST API and feeds must not contain the markers.
        if (InternalRequest::isTrusted()) {
            add_filter('render_block', self::mark(...), PHP_INT_MAX, 3);
        }
    }

    private static function mark(string $html, array $parsed, WP_Block $block): string
    {
        if (! in_array($block->name, BundledAssets::astroBlocks(), true)) {
            return $html;
        }

        // Base64 can not end the comment early, and no text filter recognizes anything in it.
        $attributes = base64_encode((string) wp_json_encode((object) $block->attributes));

        return "<!--astropress:block {$block->name} {$attributes}-->{$html}<!--/astropress:block-->";
    }
}
