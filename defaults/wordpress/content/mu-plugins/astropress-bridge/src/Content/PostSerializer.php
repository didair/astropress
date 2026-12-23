<?php

declare(strict_types=1);

namespace AstroPress\Bridge\Content;

use stdClass;
use WP_Post;
use WP_Term;

/** Converts a post into the shape Astro templates receive. */
final class PostSerializer
{
    public static function serialize(WP_Post $post): array
    {
        $is_locked = post_password_required($post);

        return [
            'id' => $post->ID,
            'slug' => $post->post_name,
            'type' => $post->post_type,
            'link' => get_permalink($post),
            'title' => ['rendered' => get_the_title($post)],
            'content' => ['rendered' => $is_locked ? get_the_password_form($post) : apply_filters('the_content', $post->post_content)],
            'excerpt' => ['rendered' => apply_filters('the_excerpt', get_the_excerpt($post))],
            'date' => get_post_time(DATE_ATOM, false, $post),
            'modified' => get_post_modified_time(DATE_ATOM, false, $post),
            'acf' => $is_locked ? (object) [] : self::acfFields($post),
            'taxonomies' => self::taxonomyIds($post),
            'terms' => self::terms($post),
            'featuredMediaId' => (int) get_post_thumbnail_id($post),
            'featuredMedia' => MediaSerializer::featured($post),
        ];
    }

    /** @param WP_Post[] $posts */
    public static function serializeAll(array $posts): array
    {
        return array_map(self::serialize(...), $posts);
    }

    private static function acfFields(WP_Post $post): array|stdClass
    {
        if (! function_exists('get_fields')) {
            return (object) [];
        }

        $fields = get_fields($post->ID);

        return is_array($fields) && $fields !== [] ? $fields : (object) [];
    }

    private static function taxonomyIds(WP_Post $post): array
    {
        $taxonomies = [];

        foreach (self::taxonomyObjects($post) as $taxonomy) {
            $terms = get_the_terms($post, $taxonomy->name);

            if (! is_array($terms)) {
                $taxonomies[$taxonomy->name] = [];
                continue;
            }

            $taxonomies[$taxonomy->name] = array_map(
                fn (WP_Term $term): int => (int) $term->term_id,
                array_values($terms),
            );
        }

        return $taxonomies;
    }

    private static function terms(WP_Post $post): array
    {
        $taxonomies = [];

        foreach (self::taxonomyObjects($post) as $taxonomy) {
            $terms = get_the_terms($post, $taxonomy->name);

            if (! is_array($terms)) {
                $taxonomies[$taxonomy->name] = [];
                continue;
            }

            $taxonomies[$taxonomy->name] = array_map(self::serializeTerm(...), array_values($terms));
        }

        return $taxonomies;
    }

    private static function taxonomyObjects(WP_Post $post): array
    {
        return array_values(get_object_taxonomies($post->post_type, 'objects'));
    }

    private static function serializeTerm(WP_Term $term): array
    {
        $link = get_term_link($term);

        return [
            'id' => (int) $term->term_id,
            'termId' => (int) $term->term_id,
            'taxonomy' => $term->taxonomy,
            'slug' => $term->slug,
            'name' => $term->name,
            'description' => $term->description,
            'link' => is_wp_error($link) ? '' : $link,
            'parent' => (int) $term->parent,
            'count' => (int) $term->count,
        ];
    }
}
