<?php

declare(strict_types=1);

namespace AstroPress\Bridge\Content;

/** Compact description of a WordPress page. */
final class PageSummary
{
    public static function find(int $page_id): ?array
    {
        if ($page_id <= 0) {
            return null;
        }

        $page = get_post($page_id);

        if (! $page || $page->post_type !== 'page') {
            return null;
        }

        return [
            'id' => $page->ID,
            'slug' => $page->post_name,
            'title' => get_the_title($page),
            'link' => get_permalink($page),
        ];
    }
}
