<?php

declare(strict_types=1);

namespace AstroPress\Bridge\Theme;

/** Pins the placeholder theme and registers configured menus. */
final class PlaceholderTheme
{
    private const SLUG = 'astropress';

    public static function slug(): string
    {
        return self::SLUG;
    }

    public static function registerNavMenus(): void
    {
        $menus = self::configuredMenus();

        if ($menus !== []) {
            register_nav_menus($menus);
        }
    }

    private static function configuredMenus(): array
    {
        if (! defined('ASTROPRESS_MENUS')) {
            return [];
        }

        $decoded = json_decode((string) ASTROPRESS_MENUS, true);

        if (! is_array($decoded)) {
            return [];
        }

        $menus = [];

        foreach ($decoded as $location => $label) {
            $location = preg_replace('/[^a-zA-Z0-9_-]/', '', (string) $location);

            if ($location === '') {
                continue;
            }

            $label = wp_strip_all_tags((string) $label);
            $menus[$location] = $label !== '' ? $label : $location;
        }

        return $menus;
    }
}
