import { fsrs, createEmptyCard, type Grade } from "ts-fsrs";
import { z } from "zod";
import Dexie, { type Table } from "dexie";
import { create } from "zustand";
import type { Card } from "./schema";
const count = z.number().int().nonnegative();
const record = z.object({
  id: z.string(),
  saved: z.boolean(),
  seen: count,
  attempts: count,
  errors: count,
  seconds: count,
  priority: count,
  review: z
    .object({
      due: z.coerce.date(),
      last_review: z.coerce.date().optional(),
      stability: z.number(),
      difficulty: z.number(),
      elapsed_days: count,
      scheduled_days: count,
      learning_steps: count,
      reps: count,
      lapses: count,
      state: z.union([z.literal(0), z.literal(1), z.literal(2), z.literal(3)]),
    })
    .optional(),
});
export type Progress = z.infer<typeof record>;
export const backup = z.object({
  version: z.literal(1),
  items: z.array(record.refine((p) => p.errors <= p.attempts)),
});
const db = new Dexie("cs-feed") as Dexie & {
  progress: Table<Progress, string>;
};
db.version(1).stores({ progress: "id" });
db.version(2)
  .stores({ progress: "id,seen" })
  .upgrade((tx) =>
    tx
      .table("progress")
      .toCollection()
      .modify((p) => {
        p.priority ??= 1;
      }),
  );
export const useProgress = create<Record<string, Progress>>(() => ({}));
export async function load() {
  useProgress.setState(
    Object.fromEntries((await db.progress.toArray()).map((p) => [p.id, p])),
    true,
  );
}
export async function restore(raw: unknown) {
  const { items } = backup.parse(raw);
  await db.transaction("rw", db.progress, async () => {
    await db.progress.clear();
    await db.progress.bulkAdd(items);
  });
  await load();
}
export async function update(id: string, patch: Partial<Progress>) {
  await db.transaction("rw", db.progress, async () => {
    const previous = (await db.progress.get(id)) ?? {
      id,
      saved: false,
      seen: 0,
      attempts: 0,
      errors: 0,
      seconds: 0,
      priority: 1,
    };
    const next = {
      ...previous,
      ...patch,
      seconds: previous.seconds + (patch.seconds ?? 0),
      attempts: previous.attempts + (patch.attempts ?? 0),
      errors: previous.errors + (patch.errors ?? 0),
    };
    await db.progress.put(next);
  });
  await load();
}
const engine = fsrs();
export function grade(p: Progress | undefined, g: Grade, now = new Date()) {
  return engine.next(p?.review ?? createEmptyCard(now), now, g).card;
}
export function due(p?: Progress) {
  return !!p?.review && p.review.due.getTime() <= Date.now();
}
export function recommend(cards: Card[], progress: Record<string, Progress>) {
  const result: Card[] = [];
  const weak = new Set(
    cards
      .filter((c) => progress[c.id]?.errors)
      .flatMap((c) => [...c.requires, ...c.related]),
  );
  const shares = [0, 1, 2, 0, 3, 1, 0, 2, 1, 0, 3, 0, 1, 2, 0, 3, 1, 0, 2, 4];
  const scores = cards.map((c) => {
    const p = progress[c.id],
      r = p?.review;
    const base =
      (progress[c.domain]?.priority ?? 1) * 4 -
      (p?.seen ? Math.max(0, 10 - (Date.now() - p.seen) / 3600000) : 0) -
      c.requires.filter((id) => !progress[id]?.review).length * 4;
    return {
      c,
      score:
        base +
        (weak.has(c.id) ? 3 : 0) +
        (r ? 1 - engine.get_retrievability(r, new Date(), false) : 0),
      groups: [
        !r,
        due(p),
        !!p?.errors || weak.has(c.id),
        ["visual", "prediction", "bug", "experiment"].includes(c.type),
        true,
      ],
    };
  });
  const sorted = scores.sort((a, b) => b.score - a.score);
  while (sorted.length) {
    const group = shares[result.length % 20];
    const prev = result.at(-1)?.domain;
    const match = (s: (typeof scores)[number]) =>
      s.groups[group] && s.c.domain !== prev;
    const index = sorted.findIndex(match);
    const selected = sorted.splice(
      index < 0
        ? Math.max(
            0,
            sorted.findIndex((s) => s.c.domain !== prev),
          )
        : index,
      1,
    )[0];
    result.push(selected.c);
  }
  return result;
}
