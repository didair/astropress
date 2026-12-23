<?php

declare(strict_types=1);

namespace AstroPress\Bridge\WooCommerce;

use AstroPress\Bridge\Http\JsonResponse;
use WP_Comment;
use WP_User;

/** Reads and writes product reviews by a customer. */
final class Reviews
{
    public static function forUser(array $payload, int $user_id): array
    {
        $query = [
            'user_id' => $user_id,
            'type' => 'review',
            'number' => max(1, min(100, (int) ($payload['perPage'] ?? 20))),
            'paged' => max(1, (int) ($payload['page'] ?? 1)),
            'status' => sanitize_key((string) ($payload['status'] ?? 'all')),
        ];

        if ((int) ($payload['productId'] ?? 0) > 0) {
            $query['post_id'] = (int) $payload['productId'];
        }

        return array_values(array_map(self::serialize(...), get_comments($query)));
    }

    public static function upsert(array $payload, int $user_id): array
    {
        $review_id = (int) ($payload['id'] ?? 0);
        $product_id = (int) ($payload['productId'] ?? 0);
        $review = trim((string) ($payload['review'] ?? ''));
        $rating = max(1, min(5, (int) ($payload['rating'] ?? 0)));
        $product = $product_id > 0 ? get_post($product_id) : null;
        $user = get_userdata($user_id);

        if (! $product || $product->post_type !== 'product') {
            JsonResponse::error(400, 'invalid_product', 'A valid product is required.');
        }

        if ($review === '') {
            JsonResponse::error(400, 'missing_review', 'Review content is required.');
        }

        if (! $user instanceof WP_User) {
            JsonResponse::error(401, 'auth_required', 'Authentication is required.');
        }

        if ($review_id > 0) {
            $comment = get_comment($review_id);

            if (! $comment || (int) $comment->user_id !== $user_id || (int) $comment->comment_post_ID !== $product_id || $comment->comment_type !== 'review') {
                JsonResponse::error(404, 'review_not_found', 'Review not found.');
            }

            wp_update_comment([
                'comment_ID' => $review_id,
                'comment_content' => wp_kses_post($review),
            ]);
        } else {
            $review_id = wp_new_comment([
                'comment_post_ID' => $product_id,
                'comment_author' => $user->display_name,
                'comment_author_email' => $user->user_email,
                'comment_content' => wp_kses_post($review),
                'comment_type' => 'review',
                'user_id' => $user_id,
                'comment_approved' => get_option('comment_moderation') ? 0 : 1,
            ]);

            if (is_wp_error($review_id)) {
                JsonResponse::error(400, $review_id->get_error_code(), wp_strip_all_tags($review_id->get_error_message()));
            }
        }

        update_comment_meta((int) $review_id, 'rating', $rating);
        update_comment_meta((int) $review_id, 'verified', wc_customer_bought_product($user->user_email, $user_id, $product_id) ? 1 : 0);

        return self::serialize(get_comment((int) $review_id));
    }

    private static function serialize(?WP_Comment $comment): array
    {
        if (! $comment) {
            JsonResponse::error(404, 'review_not_found', 'Review not found.');
        }

        $product_id = (int) $comment->comment_post_ID;

        return [
            'id' => (int) $comment->comment_ID,
            'productId' => $product_id,
            'productName' => get_the_title($product_id),
            'productPermalink' => get_permalink($product_id),
            'reviewer' => $comment->comment_author,
            'review' => $comment->comment_content,
            'rating' => (int) get_comment_meta((int) $comment->comment_ID, 'rating', true),
            'status' => wp_get_comment_status($comment),
            'verified' => (bool) get_comment_meta((int) $comment->comment_ID, 'verified', true),
            'dateCreated' => mysql_to_rfc3339($comment->comment_date_gmt ?: $comment->comment_date),
        ];
    }
}
