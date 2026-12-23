import type { defineAction } from 'astro:actions';
import type { z } from 'astro/zod';

/**
 * An action whose input is not a plain object. Declaration files can not name the type
 * TypeScript would infer for those, because Astro does not export it.
 */
export type Action<Input, Output> = ReturnType<typeof defineAction<Output, undefined, z.ZodType<Input, Input>>>;
