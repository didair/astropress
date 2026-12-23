<?php

declare(strict_types=1);

namespace AstroPress\Bridge\WooCommerce;

use AstroPress\Bridge\Http\InternalRequest;
use AstroPress\Bridge\Http\JsonResponse;

/** Endpoints for the WooCommerce customer behind the current request. */
final class AccountController
{
    public static function handle(): never
    {
        InternalRequest::requireSecret();

        if (! class_exists('WooCommerce')) {
            JsonResponse::error(404, 'woocommerce_inactive', 'WooCommerce is not active.');
        }

        if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') {
            JsonResponse::error(405, 'method_not_allowed', 'WooCommerce account actions must use POST.');
        }

        $payload = json_decode((string) file_get_contents('php://input'), true);

        if (! is_array($payload)) {
            JsonResponse::error(400, 'invalid_json', 'Invalid JSON payload.');
        }

        $action = sanitize_key((string) ($payload['action'] ?? ''));

        if ($action === 'customer') {
            JsonResponse::send(Customers::current());
        }

        // Guests can open their order too. They prove that it is theirs with the order key.
        if ($action === 'order') {
            JsonResponse::send(['order' => Orders::byKey($payload)]);
        }

        $user_id = get_current_user_id();

        if ($user_id <= 0) {
            JsonResponse::error(401, 'auth_required', 'Authentication is required.');
        }

        if ($action === 'update_customer') {
            JsonResponse::send(Customers::update($payload, $user_id));
        }

        if ($action === 'orders') {
            JsonResponse::send(Orders::forUser($payload, $user_id));
        }

        if ($action === 'reviews') {
            JsonResponse::send(Reviews::forUser($payload, $user_id));
        }

        if ($action === 'upsert_review') {
            JsonResponse::send(Reviews::upsert($payload, $user_id));
        }

        JsonResponse::error(400, 'invalid_action', 'Unknown WooCommerce account action.');
    }
}
