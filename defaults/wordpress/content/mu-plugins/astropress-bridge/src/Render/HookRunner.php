<?php

declare(strict_types=1);

namespace AstroPress\Bridge\Render;

use AstroPress\Bridge\Http\OutputBuffer;

/** Runs the custom actions and filters a project uses from its Astro templates. */
final class HookRunner
{
    /** Runs the actions listed in `wordpress.hooks.capture` as part of the page itself. */
    public static function captured(): array
    {
        $names = defined('ASTROPRESS_CAPTURED_HOOKS') ? json_decode((string) ASTROPRESS_CAPTURED_HOOKS, true) : [];
        $output = [];

        foreach (is_array($names) ? $names : [] as $name) {
            $output[$name] = OutputBuffer::capture(static fn () => do_action($name));
        }

        return $output;
    }

    /** Runs the hooks requested by `hooks.action()` and `hooks.filter()`, in the order given. */
    public static function runAll(array $calls): array
    {
        DefaultAssets::omitWhenConfigured();

        if (is_singular() && have_posts()) {
            the_post();
        }

        return array_map(self::run(...), $calls);
    }

    private static function run(array $call): array
    {
        $hook = (string) ($call['hook'] ?? '');
        $args = is_array($call['args'] ?? null) ? array_values($call['args']) : [];

        if (($call['type'] ?? '') === 'filter') {
            $value = apply_filters_ref_array($hook, [$call['value'] ?? '', ...$args]);

            return [
                'value' => $value,
                'rendered' => is_scalar($value) ? (string) $value : wp_json_encode($value),
            ];
        }

        return ['rendered' => OutputBuffer::capture(static fn () => do_action_ref_array($hook, $args))];
    }
}
