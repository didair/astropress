<?php

declare(strict_types=1);

namespace AstroPress\Bridge\Content;

use WP_Post_Type;
use WP_Taxonomy;

/** Describes public post types and taxonomies for type generation. */
final class Schema
{
    public static function postTypes(): array
    {
        $post_types = get_post_types(['public' => true, 'show_in_rest' => true], 'objects');
        $items = [];

        foreach ($post_types as $post_type) {
            $items[] = [
                'name' => $post_type->name,
                'restBase' => self::restBase($post_type),
                'archive' => (bool) $post_type->has_archive,
                'archiveSlug' => $post_type->has_archive ? self::archiveSlug($post_type) : null,
                'label' => $post_type->label,
                'singularLabel' => $post_type->labels->singular_name,
                'taxonomies' => array_values(get_object_taxonomies($post_type->name)),
                'supports' => get_all_post_type_supports($post_type->name),
            ];
        }

        return $items;
    }

    public static function taxonomies(): array
    {
        $taxonomies = get_taxonomies(['public' => true, 'show_in_rest' => true], 'objects');
        $items = [];

        foreach ($taxonomies as $taxonomy) {
            $items[] = [
                'name' => $taxonomy->name,
                'restBase' => $taxonomy->rest_base ?: $taxonomy->name,
                'label' => $taxonomy->label,
                'objectTypes' => array_values($taxonomy->object_type),
                'hierarchical' => (bool) $taxonomy->hierarchical,
            ];
        }

        return $items;
    }

    public static function archiveSlug(WP_Post_Type $post_type): string
    {
        if (is_string($post_type->has_archive)) {
            return trim($post_type->has_archive, '/');
        }

        if (is_array($post_type->rewrite) && isset($post_type->rewrite['slug'])) {
            return trim((string) $post_type->rewrite['slug'], '/');
        }

        return $post_type->name;
    }

    public static function restBase(?WP_Post_Type $post_type): string
    {
        if (! $post_type) {
            return 'posts';
        }

        return $post_type->rest_base ?: $post_type->name;
    }

    public static function primaryPostType(WP_Taxonomy $taxonomy): string
    {
        $object_types = array_values($taxonomy->object_type);
        return $object_types[0] ?? 'post';
    }
}
