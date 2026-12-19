# CVcraft

AI-конструктор резюме A4 и сайтов-портфолио. Next.js 16 (App Router), Tailwind v4, Radix UI.
Документы: `docs/PRD.md`, `docs/SPEC.md`, `docs/TASKS.md`.

## Запуск

```bash
npm install
npm run dev            # http://localhost:3000
```

## Переменные окружения

Скопируйте `.env.example` в `.env.local` и заполните ключи: `GEMINI_API_KEY` (модель `gemini-4-hydrogen`) и `GROQ_API_KEY` (модель `openai/gpt-oss-120b`). Без ключей приложение работает, AI-запросы отвечают «AI недоступен». Статус — `GET /api/health`.

## Команды

| Команда | Что делает |
|---|---|
| `npm run build` / `npm start` | Продакшен-сборка и запуск |
| `npm run lint`, `npm run typecheck` | ESLint и TypeScript |
| `npm run fonts` | Копирует шрифты с кириллицей из @fontsource в `public/fonts` и пересобирает `app/fonts.css` |
| `npx playwright install chromium` | Один раз, браузер для тестов |
| `npm test` | Unit-тесты (vitest): пагинация, AI-роутер и fallback, защита от выдумок, расчёт совпадения |
| `npm run test:e2e` | Playwright: desktop 1280, tablet 820, mobile Pixel 7 (собирает и запускает `next start` сам, нужен `npm run build`) |

## Структура (Шаг 1)

- `app/globals.css` — дизайн-токены (светлая и тёмная тема через `data-theme`), шкала шрифтов, маркер подсветки
- `app/fonts.css`, `public/fonts/` — self-hosted шрифты (генерируются `npm run fonts`)
- `components/ui/` — Button, Input/Textarea/Field, Select, Tabs, Slider, Switch, Dialog, Popover, Menu, Tooltip, Toast, Badge, Skeleton
- `components/app/` — шапка, логотип, переключатели темы и AI-провайдера
- `lib/store/settings.ts` — настройки в браузере (тема, провайдер AI)
- `lib/fonts.ts` — реестр шрифтов для шаблонов, PDF и DOCX
- `app/ui-kit` — служебная страница со всеми компонентами
- `tests/e2e/shell.spec.ts` — проверки каркаса

## Добавлено на Шаге 2

- `app/page.tsx` — главная: лист с подсветкой совпадений, анализ вакансии, путь из 4 шагов, 5 композиций, пример проверки правок AI
- `app/dashboard/` — проекты: карточки с миниатюрой листа, переименование, дублирование, удаление с возвратом, пустое состояние
- `app/editor/[projectId]/` — временный просмотр проекта (редактор — Шаг 3)
- `lib/schema/resume.ts` — Zod-модель резюме (SPEC §3.1)
- `lib/db/local.ts` — IndexedDB (Dexie): проекты и версии резюме, CRUD
- `lib/demo/resume.ts` — пример резюме (вымышленный человек)
- `components/resume/mini-sheet.tsx` — миниатюра листа A4, масштабируется по ширине контейнера (container query units)
- `components/resume/template-wireframe.tsx` — схемы пяти композиций
- `components/app/project-actions.tsx` — создать / из примера / импорт (проверка файла; распознавание — Шаг 12)
- `tests/e2e/home-dashboard.spec.ts` — главная и дашборд

## Добавлено на Шаге 3

- `components/editor/editor-shell.tsx` — редактор: тулбар (назад, переименование, статус сохранения, Undo/Redo, экспорт, скрытие панелей), три зоны на ≥1024 px, вкладки «Данные / Лист / Настройки» на узких экранах, печать только листа
- `components/editor/sheet-viewport.tsx` — лист A4 в натуральном размере с масштабом 50–150% и «По ширине», Ctrl+колесо, номера страниц
- `components/editor/steps-panel.tsx` — шаги заполнения с прогрессом, скрытие разделов
- `components/editor/side-panel.tsx` — оформление листа (шрифты, кегль, интервал, поля, отступы); вкладки AI и Вакансия
- `lib/store/editor-store.ts` — состояние редактора, история на 100 шагов (zundo), автосохранение в IndexedDB
- `tests/e2e/editor-shell.spec.ts` — пропорции листа, масштаб, Undo/Redo и горячие клавиши, автосохранение после перезагрузки, печать в PDF A4
- Горячие клавиши: Ctrl/Cmd+Z — отменить, Ctrl/Cmd+Shift+Z или Ctrl+Y — повторить (вне текстовых полей)

## Добавлено на Шагах 4–8

- **Шаблоны и вёрстка** — `lib/templates.ts`, `components/resume/templates.css`, `components/resume/resume-document.tsx`, `lib/layout/{blocks,paginate}.ts`: пять композиций, перенос по страницам A4 без разрыва записей, правка текста прямо на листе
- **Оформление** — галерея шаблонов на ваших данных, палитры, свои цвета, фон, шрифты, кегль, отступы; баннер «Резюме занимает N страниц»
- **Форма** — `components/editor/form/*`: все шаги, фото с кадрированием и сжатием, даты месяцем, пункты списком, навыки и языки, перетаскивание записей
- **Разделы и версии** — перетаскивание, скрытие, удаление с возвратом, добавление; версии резюме, история снимков, выгрузка и загрузка проекта в JSON
- **AI-слой** — `lib/ai/*`, `app/api/ai/*`: Gemini + Groq с автоматическим переключением, ручной выбор, защита от выдуманных фактов, детерминированный процент совпадения

## Деплой на Vercel

1. Импортируйте репозиторий в Vercel (фреймворк определится как Next.js).
2. **Storage → Create → Neon** (Postgres) и **Storage → Create → Blob** — Vercel сам добавит `DATABASE_URL` и `BLOB_READ_WRITE_TOKEN`. Таблица `portfolios` создаётся автоматически при первой публикации.
3. **Settings → Environment Variables**: `GEMINI_API_KEY`, `GEMINI_MODEL=gemini-4-hydrogen`, `GROQ_API_KEY`, `GROQ_MODEL=openai/gpt-oss-120b`, `AI_PRIMARY_PROVIDER=gemini`, `NAVYK_API_URL=https://navyk-orcin.vercel.app`, `NAVYK_API_KEY` (один из `INTAKE_API_KEYS` в проекте Navyk), `APP_URL`.
4. Deploy. Проверка: `GET /api/health` — все пункты `configured`.

PDF собирается на сервере через `@sparticuz/chromium` (память 2 ГБ, до 60 с — см. `vercel.json`). Локально для PDF нужен Chrome: `CHROME_EXECUTABLE_PATH=/path/to/chrome npm start` (тесты подставляют Chromium из Playwright сами).

Без `DATABASE_URL`/`BLOB_READ_WRITE_TOKEN` публикация на Vercel отключена (сообщение в интерфейсе); локально сайты публикуются в папку `.data/`.

## Добавлено на Шагах 9–16

- **AI в интерфейсе** — кнопки у шагов и полей, панель AI, сравнение «было — стало», перевод в новую версию, сопроводительное письмо (DOCX)
- **Вакансия** — текст или файл, процент совпадения, требования, ATS-советы, подсветка цитат на листе, адаптация в новую версию
- **Navyk** — `POST /api/trainer/handoff` → `/api/v1/intake` тренажёра, согласие, ссылки и QR
- **Импорт и экспорт** — PDF/DOCX → AI → проверка → проект; векторный PDF со встроенными шрифтами шаблона; DOCX
- **Сайт-портфолио** — `/editor/[id]/site`: 3 шаблона, цвета, шрифты, анимации, порядок секций, галерея проектов, предпросмотр на трёх устройствах, публикация `/p/[slug]` (обновление, снятие), ZIP
- **Проверки** — 150+ e2e-сценариев Playwright на трёх размерах экрана, axe (WCAG 2.1 AA), unit-тесты vitest
