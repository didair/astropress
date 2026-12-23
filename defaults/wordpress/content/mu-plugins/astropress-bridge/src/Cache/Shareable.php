<?php

declare(strict_types=1);

namespace AstroPress\Bridge\Cache;

/** Decides whether the current page looks the same for every guest. */
final class Shareable
{
    public static function isCurrentPage(): bool
    {
        // WordPress forbids caching of missing pages, although they do not depend on the visitor.
        $shareable = is_404() || ! (is_preview() || self::isMarkedPrivate() || self::sendsPrivateHeaders());

        return ! is_user_logged_in() && (bool) apply_filters('astropress/shareable', $shareable);
    }

    /** The constant all page cache plugins respect. WooCommerce sets it for cart and checkout. */
    private static function isMarkedPrivate(): bool
    {
        return defined('DONOTCACHEPAGE') && DONOTCACHEPAGE;
    }

    private static function sendsPrivateHeaders(): bool
    {
        foreach (headers_list() as $header) {
            if (preg_match('/^(set-cookie:|cache-control:.*(no-cache|no-store|private))/i', $header)) {
                return true;
            }
        }

        return false;
    }
}
