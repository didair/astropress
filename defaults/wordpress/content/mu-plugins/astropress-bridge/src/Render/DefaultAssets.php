<?php

declare(strict_types=1);

namespace AstroPress\Bridge\Render;

/** Leaves out WordPress' own frontend extras when `wordpress.omitDefaultAssets` is on. */
final class DefaultAssets
{
    private const SCRIPTS = ['jquery', 'jquery-core', 'jquery-migrate', 'wp-emoji', 'wp-emoji-release'];

    private const STYLES = [
        'wp-emoji-styles',
        'emoji-styles',
        'global-styles',
        'classic-theme-styles',
        'wp-block-library-theme',
    ];

    public static function omitWhenConfigured(): void
    {
        if (! defined('ASTROPRESS_OMIT_DEFAULT_ASSETS') || ! ASTROPRESS_OMIT_DEFAULT_ASSETS) {
            return;
        }

        remove_action('wp_head', 'print_emoji_detection_script', 7);
        remove_action('wp_print_styles', 'print_emoji_styles');
        remove_action('wp_head', 'wp_generator');
        remove_action('wp_head', 'wlwmanifest_link');
        remove_action('wp_head', 'rsd_link');
        remove_action('wp_head', 'wp_shortlink_wp_head');
        remove_action('wp_head', 'rest_output_link_wp_head', 10);
        remove_action('wp_head', 'wp_oembed_add_discovery_links');
        remove_action('wp_head', 'wp_oembed_add_host_js');

        add_action('wp_enqueue_scripts', self::dequeue(...), 1000);
        add_action('wp_print_scripts', self::dequeue(...), 0);
        add_action('wp_print_styles', self::dequeue(...), 0);
    }

    private static function dequeue(): void
    {
        array_map('wp_dequeue_script', self::SCRIPTS);
        array_map('wp_dequeue_style', self::STYLES);
    }
}
