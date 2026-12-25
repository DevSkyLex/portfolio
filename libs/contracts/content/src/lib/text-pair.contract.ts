import { z } from 'zod/mini';

/**
 * Function textPairSchema
 *
 * @description
 * Trimmed text required in both languages. The fields that use it are public at once: a half-written
 * one would show the French text on the English site, so it is `null` or absent as a whole.
 *
 * @param {number} max - Longest trimmed text per language.
 * @returns {z.ZodMiniObject<{ fr: z.ZodMiniString; en: z.ZodMiniString }>} Schema of the pair.
 */
export function textPairSchema(
  max: number,
): z.ZodMiniObject<{ fr: z.ZodMiniString; en: z.ZodMiniString }> {
  return z.object({
    fr: z.string().check(z.trim(), z.minLength(1), z.maxLength(max)),
    en: z.string().check(z.trim(), z.minLength(1), z.maxLength(max)),
  });
}
