<?php

declare(strict_types=1);

namespace AstroPress\Bridge\Rest;

use WP_Hook;

/**
 * Keeps consecutive REST reads in one process from influencing each other.
 *
 * Plugins expect one read per process and may leave query filters behind. WooCommerce, for
 * example, keeps sorting every later product query by popularity after one that asked for it.
 *
 * Only query filters are restored. Other hooks may belong to services that register
 * themselves once, on first use, and must stay.
 */
final class QueryState
{
    private const QUERY_HOOKS = '/^(posts|terms|comments|get_terms|pre_get|parse_query|parse_term_query|the_posts|found_posts)/';

    /** @param array<string, array> $callbacks */
    private function __construct(
        private readonly array $callbacks,
        private readonly mixed $post,
        private readonly mixed $query,
    ) {
    }

    public static function capture(): self
    {
        return new self(
            array_map(static fn (WP_Hook $hook): array => $hook->callbacks, self::queryHooks()),
            $GLOBALS['post'] ?? null,
            $GLOBALS['wp_query'] ?? null,
        );
    }

    public function restore(): void
    {
        foreach (self::queryHooks() as $name => $hook) {
            $before = $this->callbacks[$name] ?? [];

            if ($hook->callbacks !== $before) {
                self::restoreHook($name, $hook->callbacks, $before);
            }
        }

        foreach (array_diff_key($this->callbacks, self::queryHooks()) as $name => $before) {
            self::restoreHook($name, [], $before);
        }

        $GLOBALS['post'] = $this->post;
        $GLOBALS['wp_query'] = $this->query;
    }

    /** @return array<string, WP_Hook> */
    private static function queryHooks(): array
    {
        return array_filter(
            $GLOBALS['wp_filter'],
            static fn (string $name): bool => preg_match(self::QUERY_HOOKS, $name) === 1,
            ARRAY_FILTER_USE_KEY,
        );
    }

    private static function restoreHook(string $name, array $current, array $before): void
    {
        foreach ($current as $priority => $callbacks) {
            foreach (array_diff_key($callbacks, $before[$priority] ?? []) as $callback) {
                remove_filter($name, $callback['function'], $priority);
            }
        }

        foreach ($before as $priority => $callbacks) {
            foreach (array_diff_key($callbacks, $current[$priority] ?? []) as $callback) {
                add_filter($name, $callback['function'], $priority, $callback['accepted_args']);
            }
        }
    }
}
