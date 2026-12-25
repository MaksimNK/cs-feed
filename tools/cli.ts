import {
  readFileSync as read,
  writeFileSync as write,
  mkdirSync,
  existsSync,
  renameSync,
} from "node:fs";
import { createHash } from "node:crypto";
import { convert } from "html-to-text";
import { pack, schema, type Card } from "../packages/schema.ts";
import { duplicates } from "../packages/duplicates.ts";
const [command, ...args] = process.argv.slice(2);
const arg = (key: string) =>
  args.includes("--" + key) ? (args[args.indexOf("--" + key) + 1] ?? "") : "";
const published = "content/published/cards.json",
  draft = "content/drafts/cards.json";
const parse = (path: string) => JSON.parse(read(path, "utf8"));
const cards = pack.parse(parse(published));
const drafts = existsSync(draft) ? pack.parse(parse(draft)) : [];
const hash = (s: string) => createHash("sha256").update(s).digest("hex");
function save(path: string, data: unknown) {
  write(path + ".tmp", JSON.stringify(data, null, 2));
  renameSync(path + ".tmp", path);
}
mkdirSync(".cache", { recursive: true });
mkdirSync("content/drafts", { recursive: true });
function check(items: Card[]) {
  pack.parse(items);
  const matches = duplicates(items);
  if (matches.length) throw Error("Дубликаты " + matches.join(", "));
  for (const c of items)
    if (
      !c.verified ||
      [...c.requires, ...c.related].some(
        (id) => !items.some((x) => x.id === id),
      )
    )
      throw Error("Проверить " + c.id);
}
async function extract(file: string) {
  const remote = file.startsWith("https://");
  const response = remote
    ? await fetch(file, { signal: AbortSignal.timeout(25000) })
    : undefined;
  if (response && !response.ok) throw Error(String(response.status));
  const bytes = response
    ? Buffer.from(await response.arrayBuffer())
    : read(file);
  if (
    file.endsWith(".pdf") ||
    response?.headers.get("content-type")?.includes("pdf")
  ) {
    const pdf = await import("pdfjs-dist/legacy/build/pdf.mjs");
    const doc = await pdf.getDocument({ data: new Uint8Array(bytes) }).promise;
    const pages = [];
    for (let i = 1; i <= doc.numPages; i++)
      pages.push(
        (await (await doc.getPage(i)).getTextContent()).items
          .map((item) => ("str" in item ? item.str : ""))
          .join(" "),
      );
    return pages.join("\n\n");
  }
  return file.endsWith(".html") ||
    response?.headers.get("content-type")?.includes("html")
    ? convert(bytes.toString(), { wordwrap: false })
    : bytes.toString();
}
async function ask(prompt: string, input: unknown) {
  const provider = process.env.PROVIDER ?? "ollama";
  const endpoint =
    process.env.MODEL_URL ??
    (provider === "ollama"
      ? "http://localhost:11434/api/chat"
      : "http://localhost:8080/v1/chat/completions");
  const model = process.env.MODEL;
  if (!model) throw Error("Укажи MODEL");
  const messages = [
    { role: "system", content: read("prompts/" + prompt + ".txt", "utf8") },
    { role: "user", content: JSON.stringify(input) },
  ];
  const key =
    ".cache/" + hash(JSON.stringify({ messages, model, endpoint })) + ".json";
  if (existsSync(key)) return parse(key);
  for (let i = 0; i < 3; i++) {
    try {
      const result = await fetch(endpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(process.env.MODEL_KEY
            ? { Authorization: "Bearer " + process.env.MODEL_KEY }
            : {}),
        },
        body: JSON.stringify({
          model,
          messages,
          stream: false,
          ...(provider === "ollama"
            ? { format: "json" }
            : { response_format: { type: "json_object" } }),
        }),
        signal: AbortSignal.timeout(180000),
      });
      if (!result.ok) throw Error(String(result.status));
      const raw = await result.json();
      const data = JSON.parse(
        raw.message?.content ?? raw.choices[0].message.content,
      );
      save(key, data);
      return data;
    } catch (e) {
      console.error("Ошибка запроса", i + 1, String(e));
      if (i === 2) throw e;
      await new Promise((r) => setTimeout(r, 1000 * 2 ** i));
    }
  }
}
function stage(items: Card[]) {
  const next = pack.parse([
    ...drafts,
    ...items.map((c) => ({ ...c, verified: false })),
  ]);
  if (duplicates([...cards, ...next]).length) throw Error("Повтор материала");
  save(draft, next);
}
switch (command) {
  case "validate":
    check(cards);
    console.log(cards.length, "карточек");
    break;
  case "stats":
    for (const key of ["domain", "level", "type"] as const)
      console.log(
        key,
        Object.fromEntries(
          Object.entries(Object.groupBy(cards, (c) => c[key])).map(([k, v]) => [
            k,
            v?.length,
          ]),
        ),
      );
    break;
  case "duplicates":
    console.log(duplicates([...cards, ...drafts]));
    break;
  case "import": {
    const file = arg("file");
    if (file.endsWith(".json")) stage(pack.parse(parse(file)));
    else {
      const text = await extract(file);
      if (!text.trim()) throw Error("Нет текстового слоя");
      save(".cache/source.json", { file, text });
    }
    break;
  }
  case "generate": {
    const { file, text } = parse(".cache/source.json");
    const chunks =
      String(text).match(/[\s\S]{1,5000}(?:\n|$)|[\s\S]{1,5000}/g) ?? [];
    const topic = arg("topic") || arg("module");
    const count = Number(arg("count") || 10);
    const result: Card[] = [];
    for (const chunk of chunks) {
      if (result.length >= count) break;
      const source = arg("source") || file;
      const facts = await ask("extract", {
        chunk,
        topic,
        modules: [...new Set(cards.map((c) => c.module))],
      });
      const data = await ask("generate", {
        facts,
        topic,
        source,
        example: cards.find((c) => c.type === "concept"),
      });
      for (const raw of data.cards ?? []) {
        const card = schema.parse({ ...raw, source, verified: false });
        const review = await ask("verify", { chunk, card });
        if (
          review.supported === true &&
          !duplicates([...cards, ...drafts, ...result, card]).length
        )
          result.push(card);
        if (result.length >= count) break;
      }
    }
    stage(result);
    console.log("Черновики", result.length);
    break;
  }
  case "review": {
    const id = arg("approve");
    if (id && !drafts.some((c) => c.id === id)) throw Error("Неизвестный ID");
    for (const c of drafts)
      console.log(c.id, c.title, c.source, c.body, c.detail, c.verified);
    if (id)
      save(
        draft,
        drafts.map((c) => (c.id === id ? { ...c, verified: true } : c)),
      );
    break;
  }
  case "publish": {
    const next = cards.concat(drafts.filter((c) => c.verified));
    check(next);
    save(published, next);
    save("apps/web/public/cards.json", next);
    save(
      draft,
      drafts.filter((c) => !c.verified),
    );
    break;
  }
  default:
    throw Error("Неизвестная команда");
}
