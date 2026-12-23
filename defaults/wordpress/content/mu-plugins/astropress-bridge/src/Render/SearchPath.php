<?php

declare(strict_types=1);

namespace AstroPress\Bridge\Render;

/** Supports `/search?s=term` and `/search/page/2?s=term` next to WordPress' own `/?s=term`. */
final class SearchPath
{
    public static function normalize(array $query_vars): array
    {
        $path = trim((string) parse_url((string) ($_SERVER['REQUEST_URI'] ?? ''), PHP_URL_PATH), '/');

        if (! preg_match('#^search(?:/page/(\d+))?$#', $path, $matches)) {
            return $query_vars;
        }

        $term = $_GET['s'] ?? $_GET['q'] ?? '';

        return [
            's' => is_string($term) ? wp_unslash($term) : '',
            'paged' => max(1, (int) ($matches[1] ?? 1)),
        ];
    }
}
