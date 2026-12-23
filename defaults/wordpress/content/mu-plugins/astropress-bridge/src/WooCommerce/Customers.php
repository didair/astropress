<?php

declare(strict_types=1);

namespace AstroPress\Bridge\WooCommerce;

use AstroPress\Bridge\Http\JsonResponse;
use WC_Customer;
use WP_User;

/** Reads and updates the signed-in customer. */
final class Customers
{
    public static function authContext(): ?array
    {
        if (! class_exists('WooCommerce')) {
            return null;
        }

        return [
            'active' => true,
            'customer' => self::current(),
            'myAccountUrl' => function_exists('wc_get_page_permalink') ? wc_get_page_permalink('myaccount') : home_url('/my-account/'),
            'cartUrl' => function_exists('wc_get_cart_url') ? wc_get_cart_url() : home_url('/cart/'),
            'checkoutUrl' => function_exists('wc_get_checkout_url') ? wc_get_checkout_url() : home_url('/checkout/'),
            'storeApiNonce' => wp_create_nonce('wc_store_api'),
        ];
    }

    public static function current(): ?array
    {
        $user_id = get_current_user_id();

        if ($user_id <= 0 || ! class_exists('WC_Customer')) {
            return null;
        }

        $customer = new WC_Customer($user_id);
        $user = get_userdata($user_id);

        return [
            'id' => $user_id,
            'username' => $user instanceof WP_User ? $user->user_login : '',
            'email' => $customer->get_email(),
            'firstName' => $customer->get_first_name(),
            'lastName' => $customer->get_last_name(),
            'displayName' => $user instanceof WP_User ? $user->display_name : trim($customer->get_first_name() . ' ' . $customer->get_last_name()),
            'dateCreated' => $customer->get_date_created() ? $customer->get_date_created()->date('c') : null,
            'dateModified' => $customer->get_date_modified() ? $customer->get_date_modified()->date('c') : null,
            'isPayingCustomer' => $customer->get_is_paying_customer(),
            'avatarUrl' => get_avatar_url($user_id) ?: '',
            'billing' => self::billingAddress($customer),
            'shipping' => self::shippingAddress($customer),
        ];
    }

    public static function update(array $payload, int $user_id): array
    {
        $customer = new WC_Customer($user_id);
        $user_update = ['ID' => $user_id];

        if (array_key_exists('email', $payload)) {
            $email = sanitize_email((string) $payload['email']);

            if ($email === '' || ! is_email($email)) {
                JsonResponse::error(400, 'invalid_email', 'A valid email address is required.');
            }

            $existing_user = get_user_by('email', $email);

            if ($existing_user instanceof WP_User && (int) $existing_user->ID !== $user_id) {
                JsonResponse::error(409, 'email_exists', 'An account with this email already exists.');
            }

            $customer->set_email($email);
            $user_update['user_email'] = $email;
        }

        if (array_key_exists('firstName', $payload)) {
            $first_name = sanitize_text_field((string) $payload['firstName']);
            $customer->set_first_name($first_name);
            $user_update['first_name'] = $first_name;
        }

        if (array_key_exists('lastName', $payload)) {
            $last_name = sanitize_text_field((string) $payload['lastName']);
            $customer->set_last_name($last_name);
            $user_update['last_name'] = $last_name;
        }

        if (array_key_exists('displayName', $payload)) {
            $user_update['display_name'] = sanitize_text_field((string) $payload['displayName']);
        }

        if (is_array($payload['billing'] ?? null)) {
            self::applyAddress($customer, $payload['billing'], 'billing');
        }

        if (is_array($payload['shipping'] ?? null)) {
            self::applyAddress($customer, $payload['shipping'], 'shipping');
        }

        $customer->save();

        if (count($user_update) > 1) {
            $result = wp_update_user($user_update);

            if (is_wp_error($result)) {
                JsonResponse::error(400, $result->get_error_code(), wp_strip_all_tags($result->get_error_message()));
            }
        }

        return self::current() ?? [];
    }

    private static function billingAddress(WC_Customer $customer): array
    {
        return [
            'firstName' => $customer->get_billing_first_name(),
            'lastName' => $customer->get_billing_last_name(),
            'company' => $customer->get_billing_company(),
            'address1' => $customer->get_billing_address_1(),
            'address2' => $customer->get_billing_address_2(),
            'city' => $customer->get_billing_city(),
            'postcode' => $customer->get_billing_postcode(),
            'country' => $customer->get_billing_country(),
            'state' => $customer->get_billing_state(),
            'email' => $customer->get_billing_email(),
            'phone' => $customer->get_billing_phone(),
        ];
    }

    private static function shippingAddress(WC_Customer $customer): array
    {
        return [
            'firstName' => $customer->get_shipping_first_name(),
            'lastName' => $customer->get_shipping_last_name(),
            'company' => $customer->get_shipping_company(),
            'address1' => $customer->get_shipping_address_1(),
            'address2' => $customer->get_shipping_address_2(),
            'city' => $customer->get_shipping_city(),
            'postcode' => $customer->get_shipping_postcode(),
            'country' => $customer->get_shipping_country(),
            'state' => $customer->get_shipping_state(),
            'phone' => method_exists($customer, 'get_shipping_phone') ? $customer->get_shipping_phone() : '',
        ];
    }

    private static function applyAddress(WC_Customer $customer, array $address, string $type): void
    {
        $fields = [
            'firstName' => 'first_name',
            'lastName' => 'last_name',
            'company' => 'company',
            'address1' => 'address_1',
            'address2' => 'address_2',
            'city' => 'city',
            'postcode' => 'postcode',
            'country' => 'country',
            'state' => 'state',
            'email' => 'email',
            'phone' => 'phone',
        ];

        foreach ($fields as $input_key => $method_suffix) {
            if (! array_key_exists($input_key, $address)) {
                continue;
            }

            $method = 'set_' . $type . '_' . $method_suffix;

            if (method_exists($customer, $method)) {
                $customer->{$method}(sanitize_text_field((string) $address[$input_key]));
            }
        }
    }
}
