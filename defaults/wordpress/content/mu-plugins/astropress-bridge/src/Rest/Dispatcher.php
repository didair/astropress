<?php

declare(strict_types=1);

namespace AstroPress\Bridge\Rest;

use Throwable;
use WP_REST_Request;

/** Answers a REST GET request inside the running process, without another HTTP round trip. */
final class Dispatcher
{
    /** @param string $path Route and query, relative to `/wp-json`. */
    public static function get(string $path): array
    {
        [$route, $query] = array_pad(explode('?', $path, 2), 2, '');
        parse_str($query, $params);

        $request = new WP_REST_Request('GET', $route);
        $request->set_query_params($params);

        // Creating the server registers the routes, which must not count as part of the read.
        $server = rest_get_server();
        $state = QueryState::capture();

        try {
            $response = rest_do_request($request);
            $embed = isset($params['_embed']) ? rest_parse_embed_param($params['_embed']) : false;

            return [
                'status' => $response->get_status(),
                'headers' => (object) self::sharedHeaders($response->get_headers()),
                'body' => $server->response_to_data($response, $embed),
            ];
        } catch (Throwable $error) {
            // One failing read must not take the rest of the batch down with it.
            error_log(sprintf('AstroPress: REST request %s failed: %s', $path, $error->getMessage()));

            return ['status' => 500, 'headers' => (object) [], 'body' => ['message' => 'Internal REST request failed.']];
        } finally {
            $state->restore();
        }
    }

    /** Leaves out the headers with which WooCommerce identifies one visitor. */
    private static function sharedHeaders(array $headers): array
    {
        return array_diff_key(
            array_map('strval', array_change_key_case($headers)),
            array_flip(['nonce', 'nonce-timestamp', 'cart-token', 'cart-hash', 'user-id', 'set-cookie']),
        );
    }
}
