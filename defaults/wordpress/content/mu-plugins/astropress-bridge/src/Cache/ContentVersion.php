<?php

declare(strict_types=1);

namespace AstroPress\Bridge\Cache;

/**
 * Tells Astro that cached content is out of date.
 *
 * Changes are only noted while WordPress runs, and announced at the end. A page rendered
 * halfway through a save can therefore not stay in the cache.
 */
final class ContentVersion
{
    /** Post types visitors never see, although they change often. */
    private const IGNORED_POST_TYPES = ['revision', 'customize_changeset', 'oembed_cache', 'scheduled-action'];

    /** Options WordPress and plugins use for bookkeeping. */
    private const IGNORED_OPTIONS = '/^(_transient_|_site_transient_|cron$|rewrite_rules$|action_scheduler_|recovery_|woocommerce_admin_|wc_admin_|_wc_|wpseo_ryte|yoast_migrations_|.*(_lock|\\.lock|_last_run|_last_check(ed)?)$)/';

    private const CHANGE_HOOKS = [
        'created_term', 'edited_term', 'delete_term', 'added_term_meta', 'updated_term_meta', 'deleted_term_meta',
        'edit_comment', 'wp_update_nav_menu', 'switch_theme',
        'woocommerce_updated_product_stock', 'woocommerce_product_set_stock_status', 'woocommerce_variation_set_stock_status',
        'astropress/purge',
    ];

    private static bool $changed = false;

    public static function register(): void
    {
        foreach (self::CHANGE_HOOKS as $hook) {
            add_action($hook, self::noteChange(...), 10, 0);
        }

        foreach (['clean_post_cache', 'wp_update_comment_count'] as $hook) {
            add_action($hook, self::noteChangedPost(...));
        }

        foreach (['added_post_meta', 'updated_post_meta', 'deleted_post_meta'] as $hook) {
            add_action($hook, self::noteChangedPostMeta(...), 10, 3);
        }

        foreach (['added_option', 'updated_option', 'deleted_option'] as $hook) {
            add_action($hook, self::noteChangedOption(...));
        }

        // Before the response is sent, and again after work other plugins postpone.
        add_action('shutdown', self::announce(...), 0);
        add_action('shutdown', self::announce(...), PHP_INT_MAX);
    }

    private static function noteChange(): void
    {
        self::$changed = true;
    }

    private static function noteChangedPost(mixed $post_id): void
    {
        $type = (string) get_post_type((int) $post_id);
        $ignored = in_array($type, self::IGNORED_POST_TYPES, true)
            || str_starts_with($type, 'shop_')
            || get_post_status((int) $post_id) === 'auto-draft';

        if (! $ignored) {
            self::noteChange();
        }
    }

    private static function noteChangedPostMeta(mixed $meta_id, mixed $post_id, mixed $key): void
    {
        // The editor keeps updating its lock for as long as it is open.
        if (! str_starts_with((string) $key, '_edit_')) {
            self::noteChangedPost($post_id);
        }
    }

    private static function noteChangedOption(mixed $name): void
    {
        if (! preg_match(self::IGNORED_OPTIONS, (string) $name)) {
            self::noteChange();
        }
    }

    private static function announce(): void
    {
        if (! self::$changed || ! defined('ASTROPRESS_CONTENT_VERSION_FILE')) {
            return;
        }

        self::$changed = false;

        if (file_put_contents(ASTROPRESS_CONTENT_VERSION_FILE, uniqid('', true), LOCK_EX) === false) {
            error_log('AstroPress: could not announce changed content. Visitors may see old content for some time.');
        }
    }
}
