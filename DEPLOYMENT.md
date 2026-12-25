# GitHub Pages

В Settings → Pages выбери GitHub Actions. Push в main запускает workflow pages.yml. Для ручного запуска используй gh workflow run pages.yml. Vite при PAGES=1 использует /cs-feed/. При смене имени репозитория поправь base в vite.config.ts. Публикуется только dist. Проверь загрузку cards.json и sw.js по тому же префиксу.
