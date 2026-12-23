<?php

declare(strict_types=1);

namespace AstroPress\Bridge\Auth;

use WP_Error;

/** Rules for creating user accounts. */
final class Registration
{
    public static function enabled(): bool
    {
        if ((bool) get_option('users_can_register')) {
            return true;
        }

        return class_exists('WooCommerce') && get_option('woocommerce_enable_myaccount_registration') === 'yes';
    }

    public static function uniqueUsername(string $email): string
    {
        $email_parts = explode('@', $email);
        $base = sanitize_user((string) ($email_parts[0] ?? ''), true);

        if ($base === '') {
            $base = 'user';
        }

        $username = $base;
        $suffix = 2;

        while (username_exists($username)) {
            $username = $base . $suffix;
            $suffix++;
        }

        return $username;
    }

    public static function createUser(string $email, string $username, string $password): int|WP_Error
    {
        if (function_exists('wc_create_new_customer')) {
            return wc_create_new_customer($email, $username, $password);
        }

        return wp_insert_user([
            'user_login' => $username,
            'user_email' => $email,
            'user_pass' => $password,
        ]);
    }
}
