<?php

declare(strict_types=1);

namespace AstroPress\Bridge\WooCommerce;

use WP_REST_Request;

/** Sends the visitor's cart along with a page, so Astro does not have to ask for it. */
final class VisitorCart
{
    /** Null for visitors without a cart of their own, whose pages may be shared. */
    public static function current(): ?array
    {
        if (! function_exists('WC') || ! self::exists()) {
            return null;
        }

        $response = rest_do_request(new WP_REST_Request('GET', '/wc/store/v1/cart'));

        if ($response->is_error()) {
            return null;
        }

        return [
            'body' => rest_get_server()->response_to_data($response, false),
            'token' => (string) ($response->get_headers()['Cart-Token'] ?? ''),
        ];
    }

    private static function exists(): bool
    {
        return is_user_logged_in()
            || CartSession::guestId() !== ''
            || (WC()->session !== null && WC()->session->has_session());
    }
}
