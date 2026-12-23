<?php
/**
 * AstroPress placeholder theme functions.
 */

add_action('after_setup_theme', function () {
    add_theme_support('title-tag');
    add_theme_support('post-thumbnails');

    // Without this, WooCommerce replaces product and shop content with its fallback markup.
    add_theme_support('woocommerce');
});
