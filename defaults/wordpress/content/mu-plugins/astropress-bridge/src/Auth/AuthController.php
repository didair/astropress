<?php

declare(strict_types=1);

namespace AstroPress\Bridge\Auth;

use AstroPress\Bridge\Http\InternalRequest;
use AstroPress\Bridge\Http\JsonResponse;
use WP_User;

/** Session endpoints called by the Astro auth helpers. */
final class AuthController
{
    public static function show(): never
    {
        InternalRequest::requireSecret();

        $action = sanitize_text_field((string) ($_GET['action'] ?? 'wp_rest'));
        $redirect_to = esc_url_raw((string) ($_GET['redirect_to'] ?? home_url('/')));

        JsonResponse::send(AuthContext::describe($action, $redirect_to));
    }

    public static function act(): never
    {
        InternalRequest::requireSecret();

        if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') {
            JsonResponse::error(405, 'method_not_allowed', 'Auth actions must use POST.');
        }

        $payload = json_decode((string) file_get_contents('php://input'), true);

        if (! is_array($payload)) {
            JsonResponse::error(400, 'invalid_json', 'Invalid JSON payload.');
        }

        $action = sanitize_key((string) ($payload['action'] ?? ''));
        $redirect_to = esc_url_raw((string) ($payload['redirectTo'] ?? home_url('/')));

        if ($action === 'login') {
            self::login($payload, $redirect_to);
        }

        if ($action === 'logout') {
            wp_logout();
            JsonResponse::send(AuthContext::describe('wp_rest', $redirect_to));
        }

        if ($action === 'register') {
            self::register($payload, $redirect_to);
        }

        if ($action === 'request_password_reset') {
            self::requestPasswordReset($payload);
        }

        if ($action === 'reset_password') {
            self::resetPassword($payload);
        }

        JsonResponse::error(400, 'invalid_action', 'Unknown auth action.');
    }

    private static function login(array $payload, string $redirect_to): never
    {
        $login = sanitize_text_field((string) ($payload['login'] ?? ''));
        $password = (string) ($payload['password'] ?? '');
        $remember = (bool) ($payload['remember'] ?? false);

        if ($login === '' || $password === '') {
            JsonResponse::error(400, 'missing_credentials', 'Email/username and password are required.');
        }

        $user = wp_signon([
            'user_login' => $login,
            'user_password' => $password,
            'remember' => $remember,
        ], is_ssl());

        if (is_wp_error($user)) {
            JsonResponse::error(401, $user->get_error_code(), wp_strip_all_tags($user->get_error_message()));
        }

        wp_set_current_user((int) $user->ID);
        JsonResponse::send(AuthContext::describe('wp_rest', $redirect_to));
    }

    private static function register(array $payload, string $redirect_to): never
    {
        if (! Registration::enabled()) {
            JsonResponse::error(403, 'registration_disabled', 'User registration is disabled.');
        }

        $email = sanitize_email((string) ($payload['email'] ?? ''));
        $password = (string) ($payload['password'] ?? '');
        $username = sanitize_user((string) ($payload['username'] ?? ''), true);
        $first_name = sanitize_text_field((string) ($payload['firstName'] ?? ''));
        $last_name = sanitize_text_field((string) ($payload['lastName'] ?? ''));
        $display_name = sanitize_text_field((string) ($payload['displayName'] ?? ''));
        $remember = (bool) ($payload['remember'] ?? false);
        $sign_in = (bool) ($payload['signIn'] ?? true);

        if ($email === '' || ! is_email($email)) {
            JsonResponse::error(400, 'invalid_email', 'A valid email address is required.');
        }

        if (email_exists($email)) {
            JsonResponse::error(409, 'email_exists', 'An account with this email already exists.');
        }

        if ($password === '') {
            JsonResponse::error(400, 'missing_password', 'Password is required.');
        }

        if ($username === '') {
            $username = Registration::uniqueUsername($email);
        } elseif (! validate_username($username)) {
            JsonResponse::error(400, 'invalid_username', 'Username is invalid.');
        } elseif (username_exists($username)) {
            JsonResponse::error(409, 'username_exists', 'An account with this username already exists.');
        }

        $user_id = Registration::createUser($email, $username, $password);

        if (is_wp_error($user_id)) {
            JsonResponse::error(400, $user_id->get_error_code(), wp_strip_all_tags($user_id->get_error_message()));
        }

        wp_update_user(array_filter([
            'ID' => (int) $user_id,
            'first_name' => $first_name,
            'last_name' => $last_name,
            'display_name' => $display_name,
        ], static fn ($value) => $value !== ''));

        $user = get_userdata((int) $user_id);

        if (! $user instanceof WP_User) {
            JsonResponse::error(500, 'user_not_found', 'The user was created but could not be loaded.');
        }

        if ($sign_in) {
            wp_set_current_user((int) $user_id);
            wp_set_auth_cookie((int) $user_id, $remember, is_ssl());
            do_action('wp_login', $user->user_login, $user);
        }

        JsonResponse::send([
            'ok' => true,
            'user' => AuthContext::user($user),
            'auth' => AuthContext::describe('wp_rest', $redirect_to),
        ]);
    }

    private static function requestPasswordReset(array $payload): never
    {
        $login = sanitize_text_field((string) ($payload['login'] ?? ''));

        if ($login === '') {
            JsonResponse::error(400, 'missing_login', 'Email or username is required.');
        }

        $result = retrieve_password($login);

        if (is_wp_error($result)) {
            JsonResponse::error(400, $result->get_error_code(), wp_strip_all_tags($result->get_error_message()));
        }

        JsonResponse::send([
            'ok' => true,
            'message' => 'Password reset email sent.',
        ]);
    }

    private static function resetPassword(array $payload): never
    {
        $login = sanitize_text_field((string) ($payload['login'] ?? ''));
        $key = sanitize_text_field((string) ($payload['key'] ?? ''));
        $password = (string) ($payload['password'] ?? '');

        if ($login === '' || $key === '' || $password === '') {
            JsonResponse::error(400, 'missing_reset_fields', 'Login, reset key, and new password are required.');
        }

        $user = check_password_reset_key($key, $login);

        if (is_wp_error($user)) {
            JsonResponse::error(400, $user->get_error_code(), wp_strip_all_tags($user->get_error_message()));
        }

        reset_password($user, $password);

        JsonResponse::send([
            'ok' => true,
            'message' => 'Password reset.',
        ]);
    }
}
