<?php
/**
 * Plugin Name: AstroPress Bridge
 * Description: Lets Astro act as the theme of this WordPress site.
 */

declare(strict_types=1);

require_once __DIR__ . '/astropress-bridge/autoload.php';

AstroPress\Bridge\Bridge::boot();
