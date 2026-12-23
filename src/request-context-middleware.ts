import { defineMiddleware } from 'astro:middleware';
import { getRequestContext, runWithRequestContext } from './wordpress/context.js';

export const onRequest = defineMiddleware((context, next) => {
  return runWithRequestContext(context, async () => {
    const response = await next();
    const { responseHeaders, responseCookies } = getRequestContext();

    responseHeaders.forEach((value, name) => {
      if (name !== 'set-cookie') response.headers.set(name, value);
    });

    for (const cookie of responseCookies) {
      response.headers.append('set-cookie', cookie);
    }

    return response;
  });
});
