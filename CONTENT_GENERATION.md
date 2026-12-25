# Генерация

Без API попроси Codex составить JSON по образцам из content/published/cards.json и проверить утверждения по источникам. Выполни pnpm content:import --file ./sources/cards.json.

Для локальной модели скопируй .env.example в .env, выбери модель и загрузи переменные через set -a, source .env, set +a. Импортируй Markdown, TXT, HTML, PDF с текстом или HTTPS URL командой pnpm content:import --file PATH. Затем запусти pnpm content:generate --topic mvcc --count 10 --source URL. Для Ollama используется /api/chat, для MLX и OpenAI-compatible укажи полный URL chat/completions. Модель должна поддерживать JSON. Ответы кешируются в .cache. Повтор команды использует кеш.

Проверь черновики через pnpm content:review. Сверь с источниками и проверь код вручную в изоляции. Для каждого принятого материала вызови pnpm content:review --approve ID. Затем pnpm content:publish и pnpm content:validate. Автоматическая проверка модели предварительная. Исходники и черновики исключены из Git.
