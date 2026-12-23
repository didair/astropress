<?php

declare(strict_types=1);

namespace AstroPress\Bridge\WooCommerce;

use Automattic\WooCommerce\StoreApi\Utilities\CartTokenUtils;

/** Connects WooCommerce's session to the cart token that identifies a visitor's cart. */
final class CartSession
{
    private const TOKEN_COOKIE = 'astropress_woocommerce_cart_token';

    public static function register(): void
    {
        add_filter('woocommerce_session_handler', self::useGuestSession(...));
    }

    /** Store API requests with a token header bring their own handler, which is left alone. */
    private static function useGuestSession(string $handler): string
    {
        return $handler === 'WC_Session_Handler' && ! is_user_logged_in() && self::guestId() !== ''
            ? GuestSessionHandler::class
            : $handler;
    }

    /** Hands the cart over to a customer who filled it before logging in. */
    public static function handOverToCustomer(): void
    {
        if (is_user_logged_in() && self::token() !== '' && empty($_GET['session'])) {
            $_GET['session'] = self::token();
        }
    }

    /** The guest the token belongs to, or an empty string without a valid guest token. */
    public static function guestId(): string
    {
        if (self::token() === '' || ! class_exists(CartTokenUtils::class) || ! CartTokenUtils::validate_cart_token(self::token())) {
            return '';
        }

        $customer_id = (string) (CartTokenUtils::get_cart_token_payload(self::token())['user_id'] ?? '');

        // Tokens of customers contain their user ID, which must never replace a login.
        return str_starts_with($customer_id, 't_') ? $customer_id : '';
    }

    private static function token(): string
    {
        $token = $_SERVER['HTTP_CART_TOKEN'] ?? $_COOKIE[self::TOKEN_COOKIE] ?? '';
        return is_string($token) ? sanitize_text_field(wp_unslash($token)) : '';
    }
}
