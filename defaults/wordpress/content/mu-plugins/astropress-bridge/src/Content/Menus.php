<?php

declare(strict_types=1);

namespace AstroPress\Bridge\Content;

use WP_Post;

/** Reads navigation menus and their assigned locations. */
final class Menus
{
    public static function all(): array
    {
        $locations = get_nav_menu_locations();
        $menus = [];

        foreach (wp_get_nav_menus() as $menu) {
            $items = wp_get_nav_menu_items($menu->term_id) ?: [];
            $menus[] = [
                'id' => $menu->term_id,
                'slug' => $menu->slug,
                'name' => $menu->name,
                'items' => array_map(self::serializeItem(...), $items),
            ];
        }

        return [
            'registeredLocations' => get_registered_nav_menus(),
            'locations' => $locations,
            'menus' => $menus,
        ];
    }

    private static function serializeItem(WP_Post $item): array
    {
        return [
            'id' => $item->ID,
            'parent' => (int) $item->menu_item_parent,
            'title' => $item->title,
            'url' => $item->url,
            'target' => $item->target,
            'classes' => array_values(array_filter($item->classes ?? [])),
            'object' => $item->object,
            'objectId' => (int) $item->object_id,
            'type' => $item->type,
        ];
    }
}
