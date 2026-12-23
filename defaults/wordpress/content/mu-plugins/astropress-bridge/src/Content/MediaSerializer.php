<?php

declare(strict_types=1);

namespace AstroPress\Bridge\Content;

use WP_Post;

/** Converts attachments into media items. */
final class MediaSerializer
{
    public static function featured(WP_Post $post): ?array
    {
        $attachment_id = (int) get_post_thumbnail_id($post);

        if ($attachment_id <= 0) {
            return null;
        }

        return self::serialize($attachment_id);
    }

    private static function serialize(int $attachment_id): ?array
    {
        $attachment = get_post($attachment_id);

        if (! $attachment instanceof WP_Post || $attachment->post_type !== 'attachment') {
            return null;
        }

        $metadata = wp_get_attachment_metadata($attachment_id);
        $sizes = [];

        if (is_array($metadata) && isset($metadata['sizes']) && is_array($metadata['sizes'])) {
            foreach ($metadata['sizes'] as $name => $size) {
                if (! is_array($size)) {
                    continue;
                }

                $sizes[$name] = [
                    'file' => (string) ($size['file'] ?? ''),
                    'width' => (int) ($size['width'] ?? 0),
                    'height' => (int) ($size['height'] ?? 0),
                    'mimeType' => (string) ($size['mime-type'] ?? ''),
                    'url' => wp_get_attachment_image_url($attachment_id, $name) ?: '',
                ];
            }
        }

        return [
            'id' => $attachment_id,
            'url' => wp_get_attachment_url($attachment_id) ?: '',
            'alt' => (string) get_post_meta($attachment_id, '_wp_attachment_image_alt', true),
            'caption' => wp_get_attachment_caption($attachment_id) ?: '',
            'title' => get_the_title($attachment_id),
            'description' => $attachment->post_content,
            'mimeType' => get_post_mime_type($attachment_id) ?: '',
            'mediaType' => wp_attachment_is_image($attachment_id) ? 'image' : 'file',
            'width' => is_array($metadata) && isset($metadata['width']) ? (int) $metadata['width'] : null,
            'height' => is_array($metadata) && isset($metadata['height']) ? (int) $metadata['height'] : null,
            'sizes' => $sizes !== [] ? $sizes : (object) [],
        ];
    }
}
