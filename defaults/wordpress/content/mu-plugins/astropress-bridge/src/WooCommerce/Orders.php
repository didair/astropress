<?php

declare(strict_types=1);

namespace AstroPress\Bridge\WooCommerce;

use WC_Order;
use WC_Order_Item_Product;

/** Reads orders placed by a customer. */
final class Orders
{
    private const KEY_PREFIX = 'wc_order_';

    public static function forUser(array $payload, int $user_id): array
    {
        $status = $payload['status'] ?? [];
        $query = [
            'customer_id' => $user_id,
            'limit' => max(1, min(100, (int) ($payload['perPage'] ?? 20))),
            'paged' => max(1, (int) ($payload['page'] ?? 1)),
            'order' => strtoupper((string) ($payload['order'] ?? 'DESC')) === 'ASC' ? 'ASC' : 'DESC',
            'orderby' => sanitize_key((string) ($payload['orderby'] ?? 'date')),
        ];

        if ((is_array($status) && count($status) > 0) || (is_string($status) && $status !== '')) {
            $query['status'] = is_array($status) ? array_map('sanitize_key', $status) : sanitize_key((string) $status);
        }

        $meta_keys = self::requestedMeta($payload);

        return array_values(array_map(
            static fn (WC_Order $order): array => self::serialize($order, $meta_keys),
            wc_get_orders($query),
        ));
    }

    /**
     * Finds an order for someone who has its key, such as a guest on the confirmation page.
     *
     * Null when the order does not exist or the key is wrong, so the two look the same.
     */
    public static function byKey(array $payload): ?array
    {
        $key = is_string($payload['key'] ?? null) ? sanitize_text_field($payload['key']) : '';
        $order = $key !== '' ? wc_get_order(absint($payload['id'] ?? 0)) : null;

        if (! $order instanceof WC_Order || $order->get_order_key() === '') {
            return null;
        }

        // Links may leave out the prefix that all keys start with.
        $key = str_starts_with($key, self::KEY_PREFIX) ? $key : self::KEY_PREFIX . $key;

        if (! hash_equals($order->get_order_key(), $key)) {
            return null;
        }

        return self::serialize($order, self::requestedMeta($payload));
    }

    /** @return string[] */
    private static function requestedMeta(array $payload): array
    {
        return array_values(array_filter((array) ($payload['meta'] ?? []), 'is_string'));
    }

    /** @param string[] $meta_keys Order fields to include. Others may be internal, so they are left out. */
    private static function serialize(WC_Order $order, array $meta_keys = []): array
    {
        $meta = [];

        foreach ($meta_keys as $meta_key) {
            $meta[$meta_key] = $order->get_meta($meta_key);
        }

        $line_items = [];

        foreach ($order->get_items() as $item) {
            if (! $item instanceof WC_Order_Item_Product) {
                continue;
            }

            $line_items[] = self::serializeLineItem($item);
        }

        return [
            'id' => $order->get_id(),
            'number' => $order->get_order_number(),
            'orderKey' => $order->get_order_key(),
            'status' => $order->get_status(),
            'currency' => $order->get_currency(),
            'dateCreated' => $order->get_date_created() ? $order->get_date_created()->date('c') : null,
            'dateModified' => $order->get_date_modified() ? $order->get_date_modified()->date('c') : null,
            'datePaid' => $order->get_date_paid() ? $order->get_date_paid()->date('c') : null,
            'dateCompleted' => $order->get_date_completed() ? $order->get_date_completed()->date('c') : null,
            'total' => $order->get_total(),
            'totalTax' => $order->get_total_tax(),
            'subtotal' => $order->get_subtotal(),
            'discountTotal' => $order->get_discount_total(),
            'shippingTotal' => $order->get_shipping_total(),
            'shippingTax' => $order->get_shipping_tax(),
            'paymentMethod' => $order->get_payment_method(),
            'paymentMethodTitle' => $order->get_payment_method_title(),
            'customerNote' => $order->get_customer_note(),
            'billing' => [
                'firstName' => $order->get_billing_first_name(),
                'lastName' => $order->get_billing_last_name(),
                'company' => $order->get_billing_company(),
                'address1' => $order->get_billing_address_1(),
                'address2' => $order->get_billing_address_2(),
                'city' => $order->get_billing_city(),
                'postcode' => $order->get_billing_postcode(),
                'country' => $order->get_billing_country(),
                'state' => $order->get_billing_state(),
                'email' => $order->get_billing_email(),
                'phone' => $order->get_billing_phone(),
            ],
            'shipping' => [
                'firstName' => $order->get_shipping_first_name(),
                'lastName' => $order->get_shipping_last_name(),
                'company' => $order->get_shipping_company(),
                'address1' => $order->get_shipping_address_1(),
                'address2' => $order->get_shipping_address_2(),
                'city' => $order->get_shipping_city(),
                'postcode' => $order->get_shipping_postcode(),
                'country' => $order->get_shipping_country(),
                'state' => $order->get_shipping_state(),
                'phone' => method_exists($order, 'get_shipping_phone') ? $order->get_shipping_phone() : '',
            ],
            'meta' => (object) $meta,
            'lineItems' => $line_items,
        ];
    }

    private static function serializeLineItem(WC_Order_Item_Product $item): array
    {
        $product = $item->get_product();
        $image = null;

        if ($product) {
            $image_id = $product->get_image_id();
            $image_src = $image_id ? wp_get_attachment_image_src($image_id, 'woocommerce_thumbnail') : false;
            $image = $image_id ? [
                'id' => $image_id,
                'src' => $image_src ? $image_src[0] : wp_get_attachment_url($image_id),
                'srcset' => wp_get_attachment_image_srcset($image_id, 'woocommerce_thumbnail') ?: '',
                'sizes' => wp_get_attachment_image_sizes($image_id, 'woocommerce_thumbnail') ?: '',
                'alt' => get_post_meta($image_id, '_wp_attachment_image_alt', true) ?: $item->get_name(),
            ] : null;
        }

        return [
            'id' => $item->get_id(),
            'productId' => $item->get_product_id(),
            'variationId' => $item->get_variation_id(),
            'name' => $item->get_name(),
            'quantity' => $item->get_quantity(),
            'subtotal' => $item->get_subtotal(),
            'subtotalTax' => $item->get_subtotal_tax(),
            'total' => $item->get_total(),
            'totalTax' => $item->get_total_tax(),
            'sku' => $product ? $product->get_sku() : '',
            'permalink' => $product ? $product->get_permalink() : '',
            'image' => $image,
            'meta' => array_map(static fn ($meta) => $meta->get_data(), $item->get_meta_data()),
        ];
    }
}
