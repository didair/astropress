<?php

declare(strict_types=1);

namespace AstroPress\Bridge\Http;

/** Collects what WordPress would otherwise echo to the browser. */
final class OutputBuffer
{
    public static function capture(callable $callback): string
    {
        ob_start();

        try {
            $callback();
        } finally {
            $output = (string) ob_get_clean();
        }

        return $output;
    }
}
