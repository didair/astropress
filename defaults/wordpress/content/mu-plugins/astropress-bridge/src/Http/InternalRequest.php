<?php

declare(strict_types=1);

namespace AstroPress\Bridge\Http;

/** Tells requests from the AstroPress runtime apart from public traffic. */
final class InternalRequest
{
    public static function isTrusted(): bool
    {
        $expected = defined('ASTROPRESS_INTERNAL_SECRET') ? (string) ASTROPRESS_INTERNAL_SECRET : '';
        $received = (string) ($_SERVER['HTTP_X_ASTROPRESS_INTERNAL_SECRET'] ?? '');

        return $expected !== '' && hash_equals($expected, $received);
    }

    /** The render mode Astro asked for, or null when this is not a trusted render request. */
    public static function renderMode(): ?string
    {
        $mode = (string) ($_SERVER['HTTP_X_ASTROPRESS_RENDER'] ?? '');

        return $mode !== '' && self::isTrusted() ? $mode : null;
    }

    public static function requireSecret(): void
    {
        if (! self::isTrusted()) {
            JsonResponse::error(403, 'forbidden', 'Forbidden');
        }
    }
}
