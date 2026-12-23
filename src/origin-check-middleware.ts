import { defineMiddleware } from 'astro:middleware';
import { getWordPressBaseUrl } from './wordpress/http/endpoint.js';
import { isCrossSiteForm } from './wordpress/http/origin.js';

export const onRequest = defineMiddleware(({ request, isPrerendered }, next) => (
  !isPrerendered && isCrossSiteForm(request, getWordPressBaseUrl())
    ? new Response('Forms from other websites are not accepted.', { status: 403 })
    : next()
));
