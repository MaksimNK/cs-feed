import { useEffect, useState } from "react";
import { Pause, Play, RotateCcw, StepForward } from "lucide-react";
import type { Card } from "../../packages/schema";
type Model = Extract<Card, { type: "visual" }>;
type Scene = { labels: string[]; note: string; done?: boolean };
export function simulate(
  model: Model["model"],
  step: number,
  rate: number,
  capacity: number,
  mode: boolean,
  variant = false,
): Scene {
  if (model === "tx") {
    const phases = [
      "BEGIN A, BEGIN B",
      "Оба SELECT видят 100",
      "A записал 90, строка заблокирована",
      "B ждёт блокировку A",
      mode ? "A → ROLLBACK, B обновляет 100" : "A → COMMIT, B обновляет 90",
      "B → COMMIT",
    ];
    const final = mode || !variant ? 90 : 80;
    return {
      labels: [
        "A " +
          (step < 2 ? "100" : step < 4 ? "90 🔒" : mode ? "Откат" : "COMMIT"),
        "B " + (step < 3 ? "100" : step === 3 ? "Ждёт" : String(final)),
        "Баланс " + (step === 5 ? final : step < 4 || mode ? 100 : 90),
      ],
      note: phases[step] + (step === 5 ? " · итог " + final : ""),
      done: step === 5,
    };
  }
  if (model === "queue") {
    let size = 0,
      blocked = 0,
      consumed = 0;
    for (let i = 0; i < step; i++) {
      consumed = Math.min(size, rate);
      size -= consumed;
      blocked = Math.max(0, size + capacity - 6);
      size = Math.min(6, size + capacity);
    }
    return {
      labels: ["Вход " + capacity, "Буфер " + size + "/6", "Выход " + consumed],
      note: blocked
        ? "Ожидают отправки: " + blocked
        : "Сначала чтение, затем запись. Лимит выхода " + rate,
      done: step >= 20,
    };
  }
  if (model === "replica") {
    const applied = mode ? 0 : Math.max(0, step - rate);
    const confirmed = variant ? applied : step;
    return {
      labels: [
        "Leader v" + confirmed,
        "Follower v" + applied,
        "Lag " + (step - applied),
      ],
      note: variant
        ? "remote_apply: подтверждено " +
          confirmed +
          " из " +
          step +
          " · ожидают " +
          (step - confirmed)
        : mode
          ? "Реплика отключена. Асинхронная запись продолжается."
          : applied < step
            ? "Чтение вернёт старую версию"
            : "Реплика актуальна",
      done: step >= 12,
    };
  }
  if (model === "map") {
    const keys = [1, 5, 2, 9, 13, 3].slice(0, step);
    const size = keys.length > 3 ? 8 : 4;
    const buckets = Array.from(
      { length: size },
      (_, i) => i + " · " + keys.filter((k) => k % size === i).join(" → "),
    );
    return {
      labels: buckets,
      note:
        step === 7
          ? "Поиск 9: bucket 1, сравнение с 1 и 9"
          : step === 4
            ? "Resize: 4 → 8, пересчёт индексов"
            : step
              ? "Ключ " + keys.at(-1) + " → " + (keys.at(-1)! % size)
              : "hash(k) = k, индекс = k % size",
      done: step === 7,
    };
  }
  const addresses = Array.from({ length: 16 }, (_, i) =>
    mode ? (i * 5) % 16 : i,
  ).slice(0, step);
  const lines = new Set<number>();
  let hit = false,
    miss = 0;
  for (const a of addresses) {
    const line = Math.floor(a / 4);
    hit = lines.has(line);
    if (!hit) {
      miss++;
      if (lines.size === 2) lines.delete([...lines][0]);
      lines.add(line);
    }
  }
  return {
    labels: [
      "RAM " + (addresses.at(-1) ?? "—"),
      "Cache " + [...lines].join(" · "),
      "Miss " + miss,
    ],
    note: step
      ? (hit ? "Hit" : "Miss") + " · попаданий " + (step - miss)
      : "16 адресов, две линии по 4 слова, FIFO",
    done: step === 16,
  };
}
export function Visual({ card }: { card: Model }) {
  const [variant, choose] = useState(false);
  const [step, set] = useState(0),
    [play, run] = useState(false),
    [mode, toggle] = useState(false),
    [rate, speed] = useState(card.config.rate ?? 3),
    [input, change] = useState(card.config.capacity ?? 6);
  const scene = simulate(card.model, step, rate, input, mode, variant);
  function reset() {
    set(0);
    run(false);
  }
  useEffect(() => {
    if (!play || scene.done) return;
    const timer = setTimeout(() => set(step + 1), 850);
    return () => clearTimeout(timer);
  }, [play, step, scene.done]);
  return (
    <div className="sim">
      <svg
        viewBox={scene.labels.length > 4 ? "0 0 320 104" : "0 0 320 48"}
        role="img"
        aria-label={scene.labels.join(", ")}
      >
        {scene.labels.map((label, i) => {
          const cols = scene.labels.length > 3 ? 4 : 3,
            w = 320 / cols,
            x = (i % cols) * w,
            y = Math.floor(i / cols) * 52;
          return (
            <g key={i} transform={"translate(" + x + " " + y + ")"}>
              <rect width={w - 4} height="46" rx="9" fill="#292d34" />
              <text
                x={w / 2 - 2}
                y="28"
                fill="currentColor"
                textAnchor="middle"
                fontSize="12"
              >
                {label}
              </text>
            </g>
          );
        })}
      </svg>
      <p>{scene.note}</p>
      <div className="row">
        <button
          disabled={scene.done}
          aria-label={play ? "Пауза" : "Пуск"}
          onClick={() => run(!play)}
        >
          {play ? <Pause /> : <Play />}
        </button>
        <button
          disabled={scene.done}
          aria-label="Шаг"
          onClick={() => {
            run(false);
            set(step + 1);
          }}
        >
          <StepForward />
        </button>
        <button aria-label="Сброс" onClick={reset}>
          <RotateCcw />
        </button>
        {card.model !== "map" && card.model !== "queue" && (
          <button
            onClick={() => {
              reset();
              toggle(!mode);
            }}
          >
            {card.model === "tx"
              ? mode
                ? "Rollback"
                : "Commit"
              : card.model === "cache"
                ? mode
                  ? "Случайно"
                  : "По порядку"
                : mode
                  ? "Отключена"
                  : "Онлайн"}
          </button>
        )}
        {["tx", "replica"].includes(card.model) && (
          <button
            onClick={() => {
              reset();
              choose(!variant);
            }}
          >
            {card.model === "tx"
              ? variant
                ? "−10"
                : "= 90"
              : variant
                ? "Sync"
                : "Async"}
          </button>
        )}
        {["queue", "replica"].includes(card.model) && (
          <label>
            {card.model === "queue" ? "Выход" : "Lag"} {rate}
            <input
              type="range"
              min="1"
              max="6"
              value={rate}
              onChange={(e) => {
                reset();
                speed(+e.target.value);
              }}
            />
          </label>
        )}
        {card.model === "queue" && (
          <label>
            Вход {input}
            <input
              type="range"
              min="1"
              max="6"
              value={input}
              onChange={(e) => {
                reset();
                change(+e.target.value);
              }}
            />
          </label>
        )}
      </div>
    </div>
  );
}
