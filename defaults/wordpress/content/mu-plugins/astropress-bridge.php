<?php
/**
 * Plugin Name: AstroPress Bridge
 * Description: Lets Astro act as the theme of this WordPress site.
 */

declare(strict_types=1);

require_once __DIR__ . '/astropress-bridge/autoload.php';

// The project's own Composer packages, available to all plugins.
if (defined('ASTROPRESS_ROOT') && is_readable(ASTROPRESS_ROOT . '/vendor/autoload.php')) {
    require_once ASTROPRESS_ROOT . '/vendor/autoload.php';
}

AstroPress\Bridge\Bridge::boot();
