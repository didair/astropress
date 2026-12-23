<?php

declare(strict_types=1);

namespace AstroPress\Bridge\Render;

use AstroPress\Bridge\Cache\Shareable;
use AstroPress\Bridge\Http\InternalRequest;
use AstroPress\Bridge\Http\JsonResponse;
use AstroPress\Bridge\WooCommerce\CartSession;

/**
 * Takes the place of the theme for requests made by Astro.
 *
 * WordPress handles the real URL as usual: plugins load, the main query runs and
 * `template_redirect` fires. Only the last step differs. Where a classic theme would
 * include a PHP template, this controller answers with JSON for Astro to render.
 */
final class RenderController
{
    private const MODE_DOCUMENT = 'document';
    private const MODE_HOOKS = 'hooks';

    public static function register(): void
    {
        $mode = InternalRequest::renderMode();

        if ($mode !== self::MODE_DOCUMENT && $mode !== self::MODE_HOOKS) {
            return;
        }

        add_action('init', CartSession::handOverToCustomer(...), 0);
        add_filter('request', SearchPath::normalize(...));
        add_filter('redirect_canonical', self::keepSlashVariants(...), 10, 2);
        add_filter(
            'template_include',
            $mode === self::MODE_DOCUMENT ? self::sendDocument(...) : self::sendHooks(...),
            PHP_INT_MAX,
        );
    }

    /** Astro owns the trailing slash policy, so WordPress must not redirect only to change it. */
    private static function keepSlashVariants(mixed $redirect, string $requested): mixed
    {
        if (! is_string($redirect)) {
            return $redirect;
        }

        [$target, $target_query] = array_pad(explode('?', $redirect, 2), 2, '');
        [$source, $source_query] = array_pad(explode('?', $requested, 2), 2, '');

        return untrailingslashit($target) === untrailingslashit($source) && $target_query === $source_query
            ? false
            : $redirect;
    }

    private static function sendDocument(): never
    {
        $document = PageDocument::build();
        header('X-AstroPress-Document: 1');

        // Checked last, because plugins may mark the page private while it is being rendered.
        if (Shareable::isCurrentPage()) {
            header('X-AstroPress-Public: 1');
        }

        JsonResponse::send($document);
    }

    private static function sendHooks(): never
    {
        $payload = json_decode((string) file_get_contents('php://input'), true);

        if (! is_array($payload) || ! is_array($payload['calls'] ?? null)) {
            JsonResponse::error(400, 'invalid_json', 'Expected a JSON object with a "calls" array.');
        }

        status_header(200);
        header('X-AstroPress-Document: 1');
        JsonResponse::send(['results' => HookRunner::runAll(array_values($payload['calls']))]);
    }
}
