import { createRoot } from "react-dom/client";
import { useEffect, useRef, useState, useMemo } from "react";
import {
  Bookmark,
  BookOpen,
  Layers,
  RotateCcw,
  User,
  Flag,
  ChevronUp,
  ChevronDown,
  X,
  Search,
  Check,
  Clock3,
} from "lucide-react";
import { motion, MotionConfig } from "motion/react";
import hljs from "highlight.js/lib/core";
import java from "highlight.js/lib/languages/java";
import sql from "highlight.js/lib/languages/sql";
import typescript from "highlight.js/lib/languages/typescript";
import go from "highlight.js/lib/languages/go";
import cLang from "highlight.js/lib/languages/c";
import { domains, pack, type Card } from "../../packages/schema";
import {
  useProgress,
  grade,
  due,
  load,
  restore,
  update,
  recommend,
} from "../../packages/learning";
import { Visual } from "./visual";
import "./style.css";
for (const [name, lang] of Object.entries({
  java,
  sql,
  typescript,
  go,
  c: cLang,
}))
  hljs.registerLanguage(name, lang);
const cards = pack.parse(await (await fetch("./cards.json")).json());
await load();
const nav = ["Лента", "Карта", "Повторение", "Закладки", "Профиль"];
const icons = [Layers, BookOpen, RotateCcw, Bookmark, User];
const colors = [
  "#74e7bf",
  "#ffb277",
  "#91c7ff",
  "#c3a5ff",
  "#67dada",
  "#ff97b6",
  "#edda78",
];
const byId = new Map(cards.map((c) => [c.id, c]));
function Lesson({ card: c, open }: { card: Card; open: (s: string) => void }) {
  const p = useProgress((s) => s[c.id]);
  const [answer, set] = useState(-1);
  const [revealed, show] = useState(false);
  const [graded, mark] = useState(false);
  const correct = "correct" in c && answer === c.correct;
  const visible =
    "options" in c ? answer >= 0 : "answer" in c ? revealed : true;
  useEffect(() => {
    let start = Date.now();
    void update(c.id, { seen: start });
    function save() {
      if (start) {
        void update(c.id, {
          seconds: Math.min(900, Math.round((Date.now() - start) / 1000)),
        });
        start = 0;
      }
    }
    function change() {
      if (document.hidden) save();
      else start = Date.now();
    }
    document.addEventListener("visibilitychange", change);
    return () => {
      save();
      document.removeEventListener("visibilitychange", change);
    };
  }, [c.id]);
  function rate(g: 1 | 2 | 3 | 4) {
    mark(true);
    void update(c.id, {
      review: grade(p, g),
      errors: g === 1 && !("options" in c) ? 1 : 0,
      attempts: g === 1 && !("options" in c) ? 1 : 0,
    });
  }
  return (
    <motion.div
      className="lesson"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
    >
      <div className="row meta">
        <b>{c.domain}</b>
        <span>{c.topic}</span>
        <span>{c.level}</span>
        <Clock3 size={14} />
        {c.minutes} мин
      </div>
      <h1>{c.title}</h1>
      {c.type === "incident" && <b>Учебный инцидент</b>}
      {c.type === "visual" ? <Visual card={c} /> : null}
      <p>{c.body}</p>
      {"code" in c && (
        <pre>
          <code
            dangerouslySetInnerHTML={{
              __html: hljs.highlight(c.code, {
                language: c.language.toLowerCase(),
              }).value,
            }}
          />
        </pre>
      )}
      {"options" in c &&
        c.options.map((v, i) => (
          <button
            className={
              "choice " +
              (visible
                ? i === c.correct
                  ? "right"
                  : i === answer
                    ? "wrong"
                    : ""
                : "")
            }
            key={v}
            disabled={visible}
            onClick={() => {
              set(i);
              void update(c.id, {
                attempts: 1,
                errors: i === c.correct ? 0 : 1,
              });
            }}
          >
            {v}
            {visible && <small>{c.why[i]}</small>}
          </button>
        ))}
      {"answer" in c &&
        (revealed ? (
          <p>{c.answer}</p>
        ) : (
          <button className="primary" onClick={() => show(true)}>
            Показать ответ
          </button>
        ))}
      {visible && (
        <button className="link" onClick={() => open("detail")}>
          Подробнее и источник ↗
        </button>
      )}
      {visible && "options" in c && (
        <b>{correct ? "Верно" : "Разберём ответ"}</b>
      )}
      {graded ? (
        <p className="row">
          <Check size={18} /> Повторение {p?.review?.due.toLocaleString("ru")}
        </p>
      ) : (
        <div className="row grades">
          {visible && <button onClick={() => rate(1)}>Не понял</button>}
          <button onClick={() => rate(2)}>Повторить позже</button>
          {visible && (
            <>
              <button className="primary" onClick={() => rate(3)}>
                Уже знаю
              </button>
              <button onClick={() => rate(4)}>Легко</button>
            </>
          )}
        </div>
      )}
      <div className="row actions">
        <button
          aria-label="Закладка"
          aria-pressed={!!p?.saved}
          onClick={() => void update(c.id, { saved: !p?.saved })}
        >
          <Bookmark fill={p?.saved ? "currentColor" : "none"} size={19} />
          Закладка
        </button>
        <button onClick={() => open("flag")}>
          <Flag size={17} />
          Ошибка
        </button>
      </div>
    </motion.div>
  );
}
function App() {
  const progress = useProgress();
  const [tab, select] = useState(0),
    [index, set] = useState(0),
    [list, order] = useState(() => recommend(cards, progress)),
    [query, search] = useState(""),
    [sheet, open] = useState(""),
    [message, msg] = useState("");
  const touch = useRef(0);
  const scroller = useRef<HTMLElement>(null),
    dialog = useRef<HTMLDialogElement>(null);
  const current = list[index];
  const found = useMemo(
    () =>
      cards.filter((c) =>
        JSON.stringify(c).toLowerCase().includes(query.toLowerCase()),
      ),
    [query],
  );
  function jump(i: number) {
    const el = scroller.current;
    if (el)
      el.scrollTo({
        top: Math.max(0, Math.min(list.length - 1, i)) * el.clientHeight,
        behavior: "instant",
      });
  }
  function navigate(n: number, id?: string) {
    const ordered = recommend(cards, progress);
    const next =
      n === 2
        ? ordered.filter((c) => due(progress[c.id]))
        : n === 3
          ? ordered.filter((c) => progress[c.id]?.saved)
          : ordered;
    if (id) next.sort((a, b) => Number(b.id === id) - Number(a.id === id));
    order(next);
    select(n);
    set(0);
    search("");
    open("");
    if (scroller.current) scroller.current.scrollTop = 0;
  }
  useEffect(() => {
    if (sheet) dialog.current?.showModal();
    else dialog.current?.close();
  }, [sheet]);
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if (!sheet && ["ArrowDown", "ArrowUp"].includes(e.key)) {
        e.preventDefault();
        jump(index + (e.key === "ArrowDown" ? 1 : -1));
      }
    }
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  });
  const entries = cards.map((c) => progress[c.id]).filter(Boolean);
  const sum = (f: (p: (typeof entries)[number]) => number) =>
    entries.reduce((a, p) => a + f(p), 0);
  const done = (items: Card[]) =>
    items.filter((c) => progress[c.id]?.review).length;
  const topic = (c: Card) => (
    <button key={c.id} className="topic" onClick={() => navigate(0, c.id)}>
      {c.title}
      <small>
        {c.topic} ·{" "}
        {progress[c.id]?.errors
          ? "Слабая тема"
          : progress[c.id]?.review
            ? "Изучено"
            : "Новая"}
      </small>
    </button>
  );
  return (
    <>
      <header>
        <div className="brand">
          <Layers size={23} /> CS Feed
        </div>
        <span>{nav[tab]}</span>
        <button aria-label="Поиск" onClick={() => open("search")}>
          <Search size={21} />
        </button>
      </header>
      {tab === 1 || tab === 4 ? (
        <section key={tab}>
          {tab === 4 && (
            <>
              <h1>Мой прогресс</h1>
              <p>
                Изучено {done(cards)} из {cards.length} ·{" "}
                {Math.round(sum((p) => p.seconds) / 60)} мин
              </p>
              <p>
                Повторений {sum((p) => Math.max(0, (p.review?.reps ?? 0) - 1))}{" "}
                · Точность{" "}
                {sum((p) => p.attempts)
                  ? Math.round(
                      100 * (1 - sum((p) => p.errors) / sum((p) => p.attempts)),
                    ) + "%"
                  : "—"}
              </p>
              <button
                onClick={() =>
                  download(
                    "progress.json",
                    JSON.stringify({
                      version: 1,
                      items: Object.values(progress),
                    }),
                  )
                }
              >
                Экспорт JSON
              </button>
              <label className="upload">
                Импорт JSON
                <input
                  type="file"
                  accept=".json"
                  onChange={async (e) => {
                    try {
                      const file = e.target.files?.[0];
                      if (file && confirm("Заменить текущий прогресс?")) {
                        await restore(JSON.parse(await file.text()));
                        msg("Прогресс восстановлен");
                      }
                    } catch {
                      msg("Некорректный файл");
                    }
                  }}
                />
              </label>
              <p>{message}</p>
            </>
          )}
          {domains.map((d, i) => {
            const items = cards.filter((c) => c.domain === d);
            return (
              <details key={d} style={{ color: colors[i] }}>
                <summary>
                  {d} · {done(items)}/{items.length}
                </summary>
                {tab === 4 && (
                  <label>
                    Приоритет {progress[d]?.priority ?? 1}
                    <input
                      type="range"
                      min="0"
                      max="5"
                      value={progress[d]?.priority ?? 1}
                      onChange={(e) =>
                        void update(d, { priority: +e.target.value })
                      }
                    />
                  </label>
                )}
                {[...new Set(items.map((c) => c.module))].map((m) => {
                  const group = items.filter((c) => c.module === m);
                  return (
                    <details key={m}>
                      <summary>
                        {m} · {done(group)}/{group.length}
                      </summary>
                      {group.map(topic)}
                    </details>
                  );
                })}
              </details>
            );
          })}
          {tab === 4 && (
            <>
              <h2>Следующие темы</h2>
              {recommend(cards, progress).slice(0, 3).map(topic)}
              <h2>История</h2>
              {entries
                .sort((a, b) => b.seen - a.seen)
                .map((p) => (
                  <p key={p.id}>
                    {new Date(p.seen).toLocaleString("ru")} ·{" "}
                    {byId.get(p.id)?.topic}
                  </p>
                ))}
            </>
          )}
        </section>
      ) : (
        <main
          onTouchStart={(e) => {
            touch.current = e.touches[0].clientY;
          }}
          onTouchEnd={(e) => {
            const delta = touch.current - e.changedTouches[0].clientY;
            const el =
              e.target instanceof Element ? e.target.closest("article") : null;
            if (!el || Math.abs(delta) < 65) return;
            if (
              (delta > 0 &&
                el.scrollTop + el.clientHeight < el.scrollHeight - 2) ||
              (delta < 0 && el.scrollTop > 2)
            )
              return;
            jump(index + Math.sign(delta));
          }}
          ref={scroller}
          onScroll={(e) =>
            set(
              Math.round(
                e.currentTarget.scrollTop / e.currentTarget.clientHeight,
              ),
            )
          }
        >
          {!list.length && (
            <div className="empty">
              {tab === 2
                ? "Пока нет запланированных повторений"
                : "Здесь появятся закладки"}
            </div>
          )}
          <div style={{ height: list.length * 100 + "%" }} />
          {list.slice(Math.max(0, index - 2), index + 3).map((c, i) => (
            <article
              key={c.id}
              style={{
                top: (Math.max(0, index - 2) + i) * 100 + "%",
                color: colors[domains.indexOf(c.domain)],
              }}
            >
              {current === c && <Lesson card={c} open={open} />}
            </article>
          ))}
        </main>
      )}
      {current && [0, 2, 3].includes(tab) && (
        <aside>
          <button
            aria-label="Назад"
            disabled={!index}
            onClick={() => jump(index - 1)}
          >
            <ChevronUp />
          </button>
          <button
            aria-label="Далее"
            disabled={index === list.length - 1}
            onClick={() => jump(index + 1)}
          >
            <ChevronDown />
          </button>
        </aside>
      )}
      <footer>
        {nav.map((n, i) => {
          const Icon = icons[i];
          return (
            <button
              key={n}
              aria-current={i === tab}
              onClick={() => navigate(i)}
            >
              <Icon size={21} />
              {n}
            </button>
          );
        })}
      </footer>
      <dialog ref={dialog} onClose={() => open("")}>
        <button className="close" aria-label="Закрыть" onClick={() => open("")}>
          <X />
        </button>
        {sheet === "search" ? (
          <>
            <input
              autoFocus
              placeholder="Искать по урокам"
              value={query}
              onChange={(e) => search(e.target.value)}
            />
            {found.map(topic)}
          </>
        ) : sheet === "flag" ? (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              download(
                "report.json",
                JSON.stringify({
                  id: current.id,
                  message: new FormData(e.currentTarget).get("message"),
                }),
              );
              open("");
            }}
          >
            <h2>Сообщить об ошибке</h2>
            <textarea
              required
              name="message"
              placeholder="Что нужно исправить?"
            />
            <button>Скачать отчёт для автора</button>
          </form>
        ) : (
          current && (
            <>
              <h2>{current.topic}</h2>
              <p>{current.detail}</p>
              {current.type === "incident" && (
                <p>
                  {current.diagnosis} {current.fix} {current.prevent}
                </p>
              )}
              {current.type === "interview" && (
                <p>
                  {current.goal} Ошибка: {current.mistakes} {current.followup}
                </p>
              )}
              {current.type === "experiment" && (
                <p>
                  {current.env} · {current.expected} {current.change}
                </p>
              )}
              <a href={current.source} target="_blank" rel="noreferrer">
                {current.section} ↗
              </a>
              {[...current.requires, ...current.related].map(
                (id) => byId.has(id) && topic(byId.get(id)!),
              )}
            </>
          )
        )}
      </dialog>
    </>
  );
}
function download(name: string, data: string) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([data], { type: "application/json" }));
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
createRoot(document.getElementById("root")!).render(
  <MotionConfig reducedMotion="user">
    <App />
  </MotionConfig>,
);
if (import.meta.env.PROD && "serviceWorker" in navigator) {
  navigator.serviceWorker.register("./sw.js").then((reg) => {
    function offer() {
      if (!reg.waiting || !navigator.serviceWorker.controller) return;
      const button = document.createElement("button");
      button.textContent = "Доступно обновление · Установить";
      button.style.cssText =
        "position:fixed;top:12px;left:50%;transform:translateX(-50%);background:#14634d;z-index:5";
      button.onclick = () => {
        navigator.serviceWorker.addEventListener(
          "controllerchange",
          () => location.reload(),
          { once: true },
        );
        reg.waiting?.postMessage({ type: "SKIP_WAITING" });
      };
      document.body.append(button);
    }
    offer();
    reg.onupdatefound = () =>
      reg.installing?.addEventListener("statechange", offer);
  });
}
