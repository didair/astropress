<?php

declare(strict_types=1);

namespace AstroPress\Bridge;

use AstroPress\Bridge\Assets\BundledAssets;
use AstroPress\Bridge\Auth\AuthController;
use AstroPress\Bridge\Cache\ContentVersion;
use AstroPress\Bridge\Render\AstroBlocks;
use AstroPress\Bridge\Render\RenderController;
use AstroPress\Bridge\Rest\Routes;
use AstroPress\Bridge\Theme\PlaceholderTheme;
use AstroPress\Bridge\WooCommerce\AccountController;
use AstroPress\Bridge\WooCommerce\CartSession;
use AstroPress\Bridge\WooCommerce\Checkout;

/** Composition root: the only place that connects bridge classes to WordPress hooks. */
final class Bridge
{
    public static function boot(): void
    {
        self::registerTheme();
        self::registerAssets();
        self::registerEndpoints();
        RenderController::register();
        ContentVersion::register();
        AstroBlocks::register();
        CartSession::register();
        Checkout::register();
    }

    private static function registerTheme(): void
    {
        add_filter('pre_option_template', PlaceholderTheme::slug(...));
        add_filter('pre_option_stylesheet', PlaceholderTheme::slug(...));
        add_filter('pre_option_current_theme', static fn (): string => 'AstroPress');
        add_action('after_setup_theme', PlaceholderTheme::registerNavMenus(...), 5);

        add_filter('got_url_rewrite', '__return_true');
        add_filter('got_rewrite', '__return_true');
        add_action('admin_init', self::normalizePermalinks(...));
    }

    private static function registerAssets(): void
    {
        add_action('init', BundledAssets::registerBundledBlocks(...), 20);
        add_action('enqueue_block_assets', BundledAssets::enqueueBlockAssets(...));
        add_action('enqueue_block_editor_assets', BundledAssets::enqueueBlockAssets(...), 20);
        add_action('admin_enqueue_scripts', BundledAssets::enqueueBlockAssets(...), 20);
        add_action('wp_enqueue_scripts', BundledAssets::enqueuePluginAssets(...));
        add_action('admin_enqueue_scripts', BundledAssets::enqueuePluginAssets(...));
    }

    private static function registerEndpoints(): void
    {
        add_action('rest_api_init', Routes::register(...));

        // These run on `wp_loaded` so every plugin has finished its own `init` work.
        $endpoints = [
            'astropress_internal_auth' => AuthController::show(...),
            'astropress_internal_auth_action' => AuthController::act(...),
            'astropress_internal_woocommerce' => AccountController::handle(...),
        ];

        foreach ($endpoints as $parameter => $handler) {
            if (isset($_GET[$parameter])) {
                add_action('wp_loaded', $handler, 0);
            }
        }
    }

    private static function normalizePermalinks(): void
    {
        $structure = (string) get_option('permalink_structure');

        if (str_starts_with($structure, '/index.php/')) {
            update_option('permalink_structure', substr($structure, strlen('/index.php')));
            flush_rewrite_rules(false);
        }
    }
}
