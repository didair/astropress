<?php

declare(strict_types=1);

namespace AstroPress\Bridge\WooCommerce;

/** Adjusts WooCommerce defaults that assume a classic theme. */
final class Checkout
{
    public static function register(): void
    {
        // The template decides what an empty checkout looks like. Runs early, so projects can change it back.
        add_filter('woocommerce_checkout_redirect_empty_cart', '__return_false', 5);
    }
}
