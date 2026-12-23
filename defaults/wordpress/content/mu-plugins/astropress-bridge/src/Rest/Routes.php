<?php

declare(strict_types=1);

namespace AstroPress\Bridge\Rest;

use AstroPress\Bridge\Assets\BundledAssets;
use AstroPress\Bridge\Content\Archive;
use AstroPress\Bridge\Content\Menus;
use AstroPress\Bridge\Content\PageSummary;
use AstroPress\Bridge\Content\PostSerializer;
use AstroPress\Bridge\Content\Schema;
use AstroPress\Bridge\Http\InternalRequest;
use WP_Error;
use WP_REST_Request;
use WP_REST_Server;

/** The `astropress/v1` REST namespace. */
final class Routes
{
    private const NAMESPACE = 'astropress/v1';
    private const MAX_BATCH_SIZE = 50;

    public static function register(): void
    {
        self::read('/routing', self::routing(...));
        self::read('/health', self::health(...));
        self::read('/types', static fn (): array => [
            'postTypes' => Schema::postTypes(),
            'taxonomies' => Schema::taxonomies(),
        ]);
        self::read('/blocks', BundledAssets::blocks(...));
        self::read('/menus', Menus::all(...));
        self::read('/archive', Archive::query(...));
        self::read('/post', self::post(...), ['id' => ['type' => 'integer', 'required' => true]]);

        register_rest_route(self::NAMESPACE, '/batch', [
            'methods' => WP_REST_Server::CREATABLE,
            'permission_callback' => InternalRequest::isTrusted(...),
            'args' => [
                'paths' => [
                    'type' => 'array',
                    'items' => ['type' => 'string'],
                    'maxItems' => self::MAX_BATCH_SIZE,
                    'required' => true,
                ],
            ],
            'callback' => static fn (WP_REST_Request $request): array => array_map(
                Dispatcher::get(...),
                $request->get_param('paths'),
            ),
        ]);
    }

    private static function read(string $route, callable $callback, array $args = []): void
    {
        register_rest_route(self::NAMESPACE, $route, [
            'methods' => WP_REST_Server::READABLE,
            'permission_callback' => '__return_true',
            'args' => $args,
            'callback' => $callback,
        ]);
    }

    private static function post(WP_REST_Request $request): array|WP_Error
    {
        $post = get_post((int) $request->get_param('id'));

        // This route is public, so drafts and private posts must look like they do not exist.
        if (! $post || (! is_post_publicly_viewable($post) && ! current_user_can('read_post', $post->ID))) {
            return new WP_Error('post_not_found', 'Post not found', ['status' => 404]);
        }

        return PostSerializer::serialize($post);
    }

    private static function routing(): array
    {
        $page_on_front = (int) get_option('page_on_front');
        $page_for_posts = (int) get_option('page_for_posts');

        return [
            'show_on_front' => get_option('show_on_front'),
            'page_on_front' => $page_on_front,
            'page_for_posts' => $page_for_posts,
            'front_page' => PageSummary::find($page_on_front),
            'posts_page' => PageSummary::find($page_for_posts),
        ];
    }

    private static function health(): array
    {
        return [
            'wordpressVersion' => get_bloginfo('version'),
            'phpVersion' => PHP_VERSION,
            'homeUrl' => home_url('/'),
            'siteUrl' => site_url('/'),
            'permalinkStructure' => (string) get_option('permalink_structure'),
            'activeTheme' => get_stylesheet(),
            'template' => get_template(),
            'activePlugins' => array_values((array) get_option('active_plugins', [])),
            'muPlugins' => array_keys(self::muPlugins()),
        ];
    }

    private static function muPlugins(): array
    {
        if (! function_exists('get_mu_plugins')) {
            require_once ABSPATH . 'wp-admin/includes/plugin.php';
        }

        return get_mu_plugins();
    }
}
