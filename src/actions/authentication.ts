import { defineAction } from 'astro:actions';
import { z } from 'astro/zod';
import { getCurrentUser, registerUser, requestPasswordReset, resetPassword, signInWithPassword, signOut } from '../wordpress/auth.js';
import { reportingErrors } from './errors.js';

const text = z.string().max(255);

/** WordPress accepts a username or an email address. `login` can be either. */
const login = {
  login: text.optional(),
  email: z.email().max(255).optional(),
  username: text.optional(),
};

/** Actions to sign in and out, register, and choose a new password. */
export const authentication = {
  /** Null for visitors who are not signed in. */
  getCurrentUser: defineAction({
    handler: (_, context) => reportingErrors(() => getCurrentUser(context)),
  }),

  signIn: defineAction({
    input: z.object({
      ...login,
      password: text,
      remember: z.boolean().optional(),
      redirectTo: z.string().optional(),
    }),
    handler: (input, context) => reportingErrors(() => signInWithPassword(input, context)),
  }),

  /** Registers with a form, and signs the new user in. */
  register: defineAction({
    accept: 'form',
    input: z.object({
      email: z.email().max(255),
      password: text,
      username: text.optional(),
      firstName: text.optional(),
      lastName: text.optional(),
      remember: z.boolean().default(true),
      redirectTo: z.string().optional(),
    }),
    handler: (input, context) => reportingErrors(() => registerUser({ ...input, signIn: true }, context)),
  }),

  signOut: defineAction({
    handler: (_, context) => reportingErrors(() => signOut(context)),
  }),

  requestPasswordReset: defineAction({
    input: z.object(login),
    handler: (input, context) => reportingErrors(() => requestPasswordReset(input, context)),
  }),

  /** `key` comes from the link in the email WordPress sent. */
  resetPassword: defineAction({
    input: z.object({ login: text, key: z.string(), password: text }),
    handler: (input, context) => reportingErrors(() => resetPassword(input, context)),
  }),
};
