<?php

declare(strict_types=1);

namespace AstroPress\Bridge\WooCommerce;

/** Restores a guest cart from the AstroPress cart token. */
final class CartSession
{
    public static function restore(): void
    {
        $cart_token = (string) ($_SERVER['HTTP_CART_TOKEN'] ?? '');

        if ($cart_token === '' && isset($_COOKIE['astropress_woocommerce_cart_token'])) {
            $cart_token = (string) $_COOKIE['astropress_woocommerce_cart_token'];
        }

        $cart_token = sanitize_text_field(wp_unslash($cart_token));

        if ($cart_token === '') {
            return;
        }

        if (empty($_GET['session'])) {
            $_GET['session'] = $cart_token;
        }

        if (empty($_REQUEST['session'])) {
            $_REQUEST['session'] = $cart_token;
        }
    }
}
