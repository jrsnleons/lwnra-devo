import type { Prisma } from '@prisma/client';

/**
 * `Devotional.verses` and `Devotional.reflectionQuestions` are stored as JSON
 * arrays (SQLite has no text-array column). Read them back as `string[]`,
 * dropping anything that isn't a string, so a bad row can't break a page.
 */
export function asStringList(value: Prisma.JsonValue | undefined): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is string => typeof item === 'string');
}

/** A devotional row with its two JSON list columns read back as `string[]`. */
export type WithStringLists<T> = Omit<T, 'verses' | 'reflectionQuestions'> & {
  verses: string[];
  reflectionQuestions: string[];
};

/** Convert a devotional row's JSON list columns to `string[]`, keeping everything else. */
export function withStringLists<T extends { verses: Prisma.JsonValue; reflectionQuestions: Prisma.JsonValue }>(
  row: T
): WithStringLists<T> {
  return { ...row, verses: asStringList(row.verses), reflectionQuestions: asStringList(row.reflectionQuestions) };
}
