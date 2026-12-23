<?php

declare(strict_types=1);

namespace AstroPress\Bridge\Render;

use AstroPress\Bridge\Content\PostSerializer;
use AstroPress\Bridge\Content\Schema;
use WP_Post;
use WP_Term;

/** Translates WordPress' main query into the route Astro picks a template from. */
final class CurrentRoute
{
    /** Null means WordPress found nothing for this URL. */
    public static function describe(): ?array
    {
        return match (true) {
            is_404() => null,
            is_search() => self::search(),
            is_singular() => self::singular(),
            is_home() => self::postsArchive(),
            is_category(), is_tag(), is_tax() => self::taxonomyArchive(),
            is_post_type_archive() => self::postTypeArchive(),
            default => self::archive('postsArchive', 'post', '', wp_strip_all_tags(get_the_archive_title())),
        };
    }

    private static function singular(): ?array
    {
        // Enter the loop like a theme does, so plugins that set globals on `the_post` keep working.
        if (have_posts()) {
            the_post();
        }

        $post = get_queried_object();

        if (! $post instanceof WP_Post) {
            return null;
        }

        return [
            'kind' => $post->post_type === 'page' ? 'page' : 'single',
            'postType' => $post->post_type,
            'restBase' => Schema::restBase(get_post_type_object($post->post_type)),
            'slug' => $post->post_name,
            'item' => PostSerializer::serialize($post),
            'isFrontPage' => is_front_page(),
        ];
    }

    private static function search(): array
    {
        $term = get_search_query(false);

        return self::archive('search', 'post', 'search', sprintf(__('Search results for “%s”'), $term))
            + ['search' => $term];
    }

    private static function postsArchive(): array
    {
        $page = get_post((int) get_option('page_for_posts'));
        $has_page = $page instanceof WP_Post && (int) get_option('page_for_posts') > 0;

        return self::archive(
            'postsArchive',
            'post',
            $has_page ? $page->post_name : '',
            $has_page ? get_the_title($page) : __('Posts'),
        );
    }

    private static function postTypeArchive(): array
    {
        $post_type = get_query_var('post_type');
        $object = get_post_type_object((string) (is_array($post_type) ? reset($post_type) : $post_type));

        return self::archive(
            'postTypeArchive',
            $object?->name ?? 'post',
            $object ? Schema::archiveSlug($object) : '',
            post_type_archive_title('', false) ?? '',
        );
    }

    private static function taxonomyArchive(): ?array
    {
        $term = get_queried_object();
        $taxonomy = $term instanceof WP_Term ? get_taxonomy($term->taxonomy) : false;

        if (! $term instanceof WP_Term || ! $taxonomy) {
            return null;
        }

        return self::archive('taxonomyArchive', Schema::primaryPostType($taxonomy), $term->slug, $term->name) + [
            'taxonomy' => $taxonomy->name,
            'taxonomyRestBase' => $taxonomy->rest_base ?: $taxonomy->name,
            'termId' => $term->term_id,
            'termName' => $term->name,
        ];
    }

    private static function archive(string $kind, string $post_type, string $slug, string $title): array
    {
        global $wp_query;

        return [
            'kind' => $kind,
            'postType' => $post_type,
            'restBase' => Schema::restBase(get_post_type_object($post_type)),
            'slug' => $slug,
            'title' => $title,
            'items' => PostSerializer::serializeAll($wp_query->posts),
            'page' => max(1, (int) get_query_var('paged')),
            'perPage' => (int) $wp_query->get('posts_per_page'),
            'total' => (int) $wp_query->found_posts,
            'totalPages' => (int) $wp_query->max_num_pages,
        ];
    }
}
