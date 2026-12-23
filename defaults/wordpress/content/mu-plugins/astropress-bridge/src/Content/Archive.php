<?php

declare(strict_types=1);

namespace AstroPress\Bridge\Content;

use WP_Query;
use WP_REST_Request;

/** Lists published posts outside the main query, for example "latest articles". */
final class Archive
{
    private const MAX_PER_PAGE = 100;

    public static function query(WP_REST_Request $request): array
    {
        $page = max(1, (int) $request->get_param('page'));
        $per_page = min(self::MAX_PER_PAGE, max(1, (int) ($request->get_param('perPage') ?: 10)));
        $query = new WP_Query(self::arguments($request) + [
            'post_status' => 'publish',
            'posts_per_page' => $per_page,
            'paged' => $page,
        ]);

        return [
            'items' => PostSerializer::serializeAll($query->posts),
            'page' => $page,
            'perPage' => $per_page,
            'total' => (int) $query->found_posts,
            'totalPages' => (int) $query->max_num_pages,
        ];
    }

    private static function arguments(WP_REST_Request $request): array
    {
        $kind = (string) $request->get_param('kind');
        $default_type = match ($kind) {
            'search', 'taxonomyArchive' => 'any',
            default => 'post',
        };
        $post_type = (string) ($request->get_param('postType') ?: $default_type);

        // An unknown or internal post type must return nothing instead of falling back to posts.
        $arguments = $post_type === 'any' || is_post_type_viewable($post_type)
            ? ['post_type' => $post_type]
            : ['post__in' => [0]];

        if ($search = (string) $request->get_param('search')) {
            $arguments['s'] = $search;
        }

        if ($slug = (string) $request->get_param('slug')) {
            $arguments['post_name__in'] = [$slug];
        }

        if ($kind === 'taxonomyArchive') {
            $arguments['tax_query'] = [[
                'taxonomy' => (string) $request->get_param('taxonomy'),
                'field' => 'term_id',
                'terms' => [(int) $request->get_param('termId')],
            ]];
        }

        return $arguments;
    }
}
