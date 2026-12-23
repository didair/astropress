<?php

declare(strict_types=1);

namespace AstroPress\Bridge\Auth;

use AstroPress\Bridge\WooCommerce\Customers;
use WP_User;

/** Describes the current visitor: user, nonces and account URLs. */
final class AuthContext
{
    public static function describe(string $action, string $redirect_to): array
    {
        $user = wp_get_current_user();
        $logged_in = is_user_logged_in() && $user instanceof WP_User && $user->exists();

        return [
            'loggedIn' => $logged_in,
            'user' => $logged_in ? self::user($user) : null,
            'nonce' => [
                'action' => $action,
                'value' => wp_create_nonce($action),
            ],
            'restNonce' => wp_create_nonce('wp_rest'),
            'loginUrl' => wp_login_url($redirect_to),
            'logoutUrl' => wp_logout_url($redirect_to),
            'lostPasswordUrl' => wp_lostpassword_url($redirect_to),
            'registerUrl' => wp_registration_url(),
            'woocommerce' => Customers::authContext(),
        ];
    }

    public static function user(WP_User $user): array
    {
        $capabilities = [];

        foreach ((array) $user->allcaps as $capability => $enabled) {
            if ($enabled) {
                $capabilities[] = (string) $capability;
            }
        }

        return [
            'id' => (int) $user->ID,
            'username' => $user->user_login,
            'email' => $user->user_email,
            'name' => $user->display_name,
            'displayName' => $user->display_name,
            'firstName' => (string) get_user_meta($user->ID, 'first_name', true),
            'lastName' => (string) get_user_meta($user->ID, 'last_name', true),
            'roles' => array_values((array) $user->roles),
            'capabilities' => $capabilities,
            'avatarUrls' => self::avatarUrls((int) $user->ID),
        ];
    }

    private static function avatarUrls(int $user_id): array
    {
        return [
            '24' => get_avatar_url($user_id, ['size' => 24]) ?: '',
            '48' => get_avatar_url($user_id, ['size' => 48]) ?: '',
            '96' => get_avatar_url($user_id, ['size' => 96]) ?: '',
        ];
    }
}
