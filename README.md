# CS Feed

[Открыть приложение](https://maksimnk.github.io/cs-feed/). На Android в Chrome выбери «Установить приложение». На iOS в Safari выбери «Поделиться» → «На экран Домой». После первого посещения дождись загрузки ресурсов. Прогресс хранится отдельно в каждом браузере. Для переноса используй экспорт и импорт в профиле.

## Локальный запуск

Node.js 22.23, pnpm 12.11.2. Выполни `pnpm install --frozen-lockfile`, затем `pnpm dev`. Для доступа с телефона в локальной сети используй `pnpm dev --host` и адрес Network. Для проверки PWA нужен HTTPS или localhost.

Проверки — `pnpm typecheck`, `pnpm lint`, `pnpm test`, `pnpm content:validate`, `pnpm build`. Для E2E установи Chromium через `pnpm exec playwright install chromium` и запусти `pnpm e2e`.

[Деплой](DEPLOYMENT.md) · [Карточки и визуализации](CONTENT_GUIDE.md) · [Генерация через Codex или локальную модель](CONTENT_GENERATION.md) · [Архитектура](ARCHITECTURE.md) · [Программа](CURRICULUM.md) · [План](ROADMAP.md)
