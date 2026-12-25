import { expect, test } from "vitest";
import { readFileSync } from "node:fs";
import { grade, backup, recommend } from "./learning";
import { pack, schema } from "./schema";
import { simulate } from "../apps/web/visual";
const cards = pack.parse(
  JSON.parse(readFileSync("content/published/cards.json", "utf8")),
);
test("cards and duplicates", () => {
  expect(pack.safeParse([cards[0], cards[0]]).success).toBe(false);
  expect(
    schema.safeParse({
      ...cards[0],
      type: "quiz",
      correct: 9,
      why: ["a", "b"],
      options: ["1", "2"],
    }).success,
  ).toBe(false);
});
test("schedule and backup", () => {
  const now = new Date();
  const review = grade(undefined, 3, now);
  expect(review.due.getTime()).toBeGreaterThan(now.getTime());
  const items = [
    {
      id: "cs-1",
      seen: 0,
      saved: true,
      errors: 0,
      attempts: 1,
      seconds: 10,
      priority: 1,
      review,
    },
  ];
  expect(
    backup.parse(JSON.parse(JSON.stringify({ version: 1, items }))).items[0]
      .review?.due,
  ).toEqual(review.due);
});
test("interleave", () => {
  const order = recommend(cards, {});
  expect(new Set(order).size).toBe(cards.length);
  expect(order[1].domain).not.toBe(order[0].domain);
});
test("models", () => {
  expect(simulate("tx", 5, 3, 6, false, true).note).toContain("80");
  expect(simulate("tx", 5, 3, 6, true, true).note).toContain("90");
  expect(simulate("queue", 3, 1, 4, false).note).toContain("Ожидают");
  expect(simulate("map", 4, 1, 1, false).labels).toHaveLength(8);
  expect(simulate("cache", 16, 1, 1, false).labels).toContain("Miss 4");
  expect(simulate("replica", 5, 2, 1, false, true).labels).toContain(
    "Leader v3",
  );
});
test("large catalog keeps every entry once", () => {
  const catalog = Array.from({ length: 10000 }, (_, i) => ({
    ...cards[i % cards.length],
    id: String(i),
  }));
  const ranked = recommend(catalog, {});
  expect(new Set(ranked.map((c) => c.id)).size).toBe(catalog.length);
});
