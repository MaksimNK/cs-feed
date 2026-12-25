import { z } from "zod";
const text = z.string().trim().min(1);
export const domains = [
  "Базы данных",
  "Java и JVM",
  "Операционные системы",
  "Распределённые системы",
  "Сети",
  "Архитектура",
  "Backend",
] as const;
const base = z.object({
  id: text,
  domain: z.enum(domains),
  module: text,
  topic: text,
  level: z.enum(["Foundation", "Middle", "Advanced"]),
  title: text,
  body: text,
  detail: text,
  source: z.url().startsWith("https://"),
  section: text,
  verified: z.boolean(),
  minutes: z.number().int().min(1).max(15),
  requires: z.array(text),
  related: z.array(text),
});
const choice = {
  options: z.array(text).min(2),
  why: z.array(text),
  correct: z.number().int().nonnegative(),
};
const code = {
  code: text,
  language: z.enum(["Java", "Go", "TypeScript", "C", "SQL"]),
};
export const schema = z
  .discriminatedUnion("type", [
    base.extend({ type: z.literal("concept") }),
    base.extend({ type: z.literal("tradeoff") }),
    base.extend({ type: z.literal("flash"), answer: text }),
    base.extend({ type: z.literal("quiz"), ...choice }),
    base.extend({ type: z.literal("bug"), ...choice, ...code }),
    base.extend({ type: z.literal("prediction"), ...choice, ...code }),
    base.extend({
      type: z.literal("incident"),
      ...choice,
      diagnosis: text,
      fix: text,
      prevent: text,
    }),
    base.extend({
      type: z.literal("interview"),
      answer: text,
      mistakes: text,
      followup: text,
      goal: text,
    }),
    base.extend({
      type: z.literal("experiment"),
      ...code,
      env: text,
      expected: text,
      change: text,
    }),
    base.extend({
      type: z.literal("visual"),
      model: z.enum(["queue", "cache", "map", "replica", "tx"]),
      config: z.record(z.string(), z.number().int().min(1).max(16)),
    }),
  ])
  .refine(
    (c) =>
      !("options" in c) ||
      (c.options.length === c.why.length &&
        c.correct < c.options.length &&
        new Set(c.options).size === c.options.length),
  )
  .refine((c) => c.type !== "experiment" || c.minutes >= 3);
export type Card = z.infer<typeof schema>;
export const pack = z
  .array(schema)
  .refine((a) => new Set(a.map((c) => c.id)).size === a.length);
