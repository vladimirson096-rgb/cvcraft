# HANDOFF — состояние работы (для продолжения после сжатия контекста)

Обновлять в конце каждого шага.

## Где что лежит
- Код: `/home/claude/cvcraft-app` (Next.js 16.5, React 19.3, Tailwind 4, TS strict). Архивы шагов: `/home/claude/cvcraft-app-stepN.zip`.
- Документы: `/home/claude/resume-portfolio-builder/{PRD,SPEC,TASKS}.md` — источник правды; копия в `cvcraft-app/docs/`.
- Формат TASKS: «Шаг N.» с подпунктами N.1, N.2…; отмечать `[x]` и ✅ у заголовка шага; если пункт другого шага сделан заранее — дописывать курсивом «Сделано: … осталось: …».
- Пользователь пишет по-русски; отвечать по-русски. Связанный проект — тренажёр Navyk (https://navyk-orcin.vercel.app), интеграция в Шаге 11.

## Важные особенности Next 16 в этом проекте
- `cacheComponents: true`: нельзя `Date.now()`/`new Date()` в рендере клиентских компонентов при пререндере → `useSyncExternalStore` с серверным снапшотом. Динамические `params` читать внутри `<Suspense>` (см. `app/editor/[projectId]/page.tsx` → клиентский компонент с `use(params)`).
- Типы `PageProps<"/route">`, `LayoutProps<"/">` генерируются при `next build`; `tsc` до первой сборки на них ругается.
- Документация лежит в `node_modules/next/dist/docs/` — читать перед новыми API.
- ESLint (react-hooks) запрещает `setState` синхронно в `useEffect` → `useSyncExternalStore` / обработчики.

## Дизайн-система («лист и маркер»)
- Токены в `app/globals.css`: desk/paper/ink/pen/marker/match/danger/warning; тёмная тема через `data-theme` на `<html>` (скрипт `lib/theme-script.ts`).
- Лист A4 всегда белый: класс `.sheet-scope` фиксирует палитру листа.
- Шрифт интерфейса — только Golos Text. Шрифты листа — `lib/fonts.ts` (FontId), файлы `public/fonts`, `app/fonts.css` генерирует `npm run fonts`.
- Избегать: кремовый фон, капс-подписи, «→» в кнопках, одинаковые карточки с тенью, анимации появления секций. Единственная анимация главной — прорисовка маркера.
- UI-компоненты: `components/ui/{button,field,controls,overlays,feedback}.tsx` (toast через `toast({title, description, tone, action})`).

## Данные
- Zod-модель резюме: `lib/schema/resume.ts` (SPEC §3.1), `DEFAULT_THEME`, `SECTION_TITLES`.
- IndexedDB (Dexie) `lib/db/local.ts`: `projects`, `resumes` (version 1); CRUD: create/rename/duplicate/delete/restore. Новые таблицы — через `db.version(2)`.
- Пример резюме: `lib/demo/resume.ts` (вымышленная Дилноза Каримова).
- `components/resume/mini-sheet.tsx` — упрощённый одноколоночный рендер листа, масштабируется по контейнеру (cqw/em). Настоящие шаблоны — Шаг 4.

## Тесты
- Playwright: `npm run build && npx playwright test` (проекты desktop 1280 / tablet 820 / mobile Pixel 7; webServer `next start -p 3100`). Перед ручными скриншотами убивать старый сервер: `pkill -f "next-server|next start"`.
- Скриншоты для самопроверки: скрипт в корне проекта (`node s.tmp.mjs`), т.к. `playwright` резолвится из node_modules проекта.

## Прогресс
- Шаг 1 ✅ каркас, токены, шрифты, UI-кит (`/ui-kit`), 404.
- Шаг 2 ✅ главная, дашборд (CRUD, undo удаления), импорт-диалог (только проверка файла), временная страница проекта.
- Шаг 3 ✅ редактор: `components/editor/` — `editor-shell.tsx` (загрузка проекта, тулбар, 3 зоны, вкладки < lg, печать через портал `.print-root`), `sheet-viewport.tsx` (лист 794×1123 px, scale, «По ширине», Ctrl+колесо, номера страниц), `steps-panel.tsx` (шаги + скрыть/показать раздел), `side-panel.tsx` (оформление: шрифты, кегль, интервал, поля; вкладки AI и Вакансия — заглушки).
- Стор `lib/store/editor-store.ts`: `useEditor` (resume, `update(recipe, {group})`), zundo 100 шагов, `openResume`, `undo/redo`, `useHistory`, автосохранение `startAutosave(projectId)` + `useSaveStatus`. Группировка истории только по одинаковому `group` в пределах 600 мс.
- Grid редактора: зонам заданы явные `lg:col-start-N`, иначе скрытая панель сдвигает лист в нулевую колонку.
- Пользователь попросил сделать Шаги 4–8 подряд (16.12.2026).
- Шаги 4–5 (в процессе, основное готово): движок вёрстки `lib/layout/blocks.ts` (резюме → блоки), `lib/layout/paginate.ts` (+ unit-тесты vitest `tests/unit/paginate.test.ts`, `npm test`), конфиги шаблонов `lib/templates.ts` (TEMPLATES, PALETTES, BACKGROUNDS), стили `components/resume/templates.css` (`.tpl-<id>`, тема через CSS-переменные), рендер `components/resume/resume-document.tsx`: `useResumePages(resume,{editable,commit,onFocusPath,highlights})` → pages/printPages/pageCount/measureNode; `ResumeThumb` (1-я страница без пагинации); `withTemplate`; `useAssetUrl`. Inline-редактирование: `Txt` (contentEditable plaintext-only, data-path). Пути: `lib/path.ts` (getAt/setAt/fieldId). Галерея шаблонов и цвета — в `side-panel.tsx`. Баннер переполнения — `OverflowBanner` в editor-shell.
- БД v2: vacancies, snapshots, assets, sites; JSON-экспорт/импорт проекта, версии (createVersion/deleteVersion), снимки (addSnapshot), putAsset — всё в `lib/db/local.ts`. Схемы `lib/schema/site.ts`, `lib/schema/vacancy.ts`.
- Gemini: ID модели `gemini-4-hydrogen` (нативный API generateContent). Groq: `openai/gpt-oss-120b`.
- Шаги 4–7 СДЕЛАНЫ (тесты `tests/e2e/templates-form.spec.ts`): форма `components/editor/form/{bind,photo-field,sortable,step-form}.tsx`; левая панель `steps-panel.tsx` — список шагов (DnD разделов dnd-kit, скрыть/удалить с «Вернуть», «Добавить раздел») ↔ форма шага («Назад/Далее»); клик по тексту листа → шаг + подсветка поля (`.field-flash`, `fieldId(path)`); на листе кнопки ↑↓ у заголовков разделов (`SectionTools`); версии и история снимков — `components/editor/versions.tsx`; автоснимок раз в 5 мин в `startAutosave`; JSON-импорт на дашборде (`ImportJsonButton`).
- Грабли: раскладка хранит только id блоков (иначе падение после удаления/перестановки); measureNode рендерится в корне редактора (в скрытой вкладке измерение = 0); dnd-kit с клавиатуры в тестах — паузы 250 мс; `formatRelative` не должен уходить «в будущее».
- Старый план (для справки): Шаг 6 — форма шагов (`components/editor/form/`), левая панель: список шагов ↔ форма шага (drill-in, «Далее»). Шаг 7 — DnD разделов (dnd-kit) в списке шагов и записей в форме; на листе — кнопки ↑↓ у заголовка раздела; версии и история снимков в тулбаре. Шаг 8 — `lib/ai/*`, `app/api/ai/*`, `/api/health`, unit-тесты с моками fetch.

- Шаг 8 ✅ AI-слой: `lib/ai/providers.ts` (Gemini generateContent JSON, Groq chat/completions json_object; ProviderError/isRetryable), `router.ts` (`callAI({system,user,schema},{preference,strict,providers})`, fallback, таймаут, 1 повтор при невалидном JSON/схеме, AIUnavailableError), `fields.ts` (flattenText → поля {path,text} без контактов; corpus), `guard.ts` (новые числа/латиница/имена → flagged "new-entity"), `score.ts` (matchScore must×2, verifyEvidence), `prompts.ts` (PROMPT_VERSION), `tasks.ts` (improve/translate/coverLetter/analyzeVacancy/adapt/parseResume), `http.ts` (aiRoute: 200 КБ, rate limit 20/мин, ошибки по-русски, 503 ai-unavailable), `client.ts` (postAI с заголовком x-ai-provider). Маршруты `app/api/ai/*/route.ts`, `app/api/health`. `.env.example`. Тесты: `tests/unit/ai.test.ts`, `tests/e2e/api.spec.ts` (без ключей → 503).
- Итог на 16.12 21:5x: Шаги 1–8 ✅; e2e 111 passed, unit 28 passed. Следующий: Шаг 9 — AI-ассистент в UI (кнопки у полей, диалог diff с flagged, автоснимок "ai-apply" перед применением, перевод в новую версию, сопроводительное, бейдж провайдера).
- Next 16 + cacheComponents: `export const runtime` в route handlers запрещён (Node — по умолчанию).

- Шаги 9–11 ✅ (тесты `tests/e2e/ai-vacancy.spec.ts`, `tests/unit/navyk.test.ts`): `components/editor/ai/{ai-review,ai-menus}.tsx` (useAI, requestChanges → AIReviewDialog с чекбоксами, flagged не отмечены, снимок «ai-apply», target new-version → saveAsNewVersion), AIMenu у шага и у полей (WithAI в bind.tsx), AIPanel (всё резюме, тон, перевод → новая версия, сопроводительное + DOCX). Вакансия: `components/editor/vacancy/{vacancy-state,vacancy-panel,trainer}.tsx`; загрузка вакансии — `useProjectVacancy` в Editor; подсветка — `useVacancyHighlights` → `highlights` в useResumePages (Txt + markQuotes, классы r-hl-match/partial/active; печать без подсветки). `/api/files/extract` (unpdf/mammoth), `lib/files.ts`. Navyk: реальный контракт `POST /api/v1/intake` (Bearer, position, match_percent, missing_skills≥1, vacancy_description≤8000, locale ru|uz) → {code, web_url, telegram_url, expires_at}; `lib/integrations/navyk.ts`, `/api/trainer/handoff`, QR (qrcode). DOCX: `lib/export/docx.ts` (resumeDocx, letterDocx).
- Шаг 12 ✅ (тесты `tests/e2e/export-import.spec.ts`: PDF для 5 шаблонов с проверкой встроенных шрифтов, 2 страницы, DOCX, импорт, вакансия из файла). Импорт: `lib/import.ts` (parsedToResume), `ImportResumeButton` → ImportReview → `createProjectFromResume`. Экспорт: `lib/export/client.ts` (printableHtml, exportPdf, exportDocx), `lib/export/pdf-server.ts`. Грабли PDF: шрифты из CSSOM приходят абсолютными URL (любой хост) → отдавать по pathname /fonts/ с диска; нужен заголовок CORS `access-control-allow-origin:*` (иначе тихий откат на Liberation); `font-display: block` и ожидание `document.fonts`. Playwright передаёт `CHROME_EXECUTABLE_PATH` в webServer. PDF = клиент шлёт HTML страниц (.print-root) + инлайн-CSS + фото data URL → `/api/export/pdf` (puppeteer-core; локально CHROME_EXECUTABLE_PATH, на Vercel @sparticuz/chromium), сеть перехвачена: только data: и шрифты с диска (`outputFileTracingIncludes`).
- Шаги 13–14 ✅ (тесты `tests/e2e/site.spec.ts`, `tests/unit/site.test.ts`): генератор сайта `lib/site/*` → одна автономная HTML (превью iframe srcdoc, публикация, ZIP). Публикация: драйвер neon+blob при DATABASE_URL+BLOB_READ_WRITE_TOKEN, иначе файловый `.data/` (только dev/тесты). `/p/[slug]` — route handler, отдаёт HTML.
- Сайт: `lib/site/render.ts` (renderSite → {html,css,js,fonts}, siteDocument, defaultSite, 3 шаблона aurora/grid/editorial, REVEAL_JS), `lib/site/client.ts` (siteHtml, exportSiteZip, publishSite/unpublishSite), `components/site/site-editor.tsx`, маршрут `/editor/[id]/site`. Публикация: `lib/publish/{store,http}.ts`, `/api/publish` (POST), `/api/publish/[slug]` (PATCH/DELETE, Bearer ownerToken, sha256), `/p/[slug]` и `/p/[slug]/resume.pdf` (route handlers, CSP). Грабли: CSSOM пишет однословные font-family без кавычек; превью в sandbox-iframe требует CORS для /fonts (заголовки в next.config).
- Шаг 15 ✅: e2e 150 passed (33 skipped по проектам), unit 36 passed (19.12.2026). Исправлено: переполнение тулбара редактора на 820 px.
- Шаг 16: ✅ a11y (axe, `tests/e2e/a11y.spec.ts`; исправлены контраст danger/warning/ink-faint, имена иконок-кнопок, подписи file-input, фокусируемые прокручиваемые области), Lighthouse главной 89/100/100/100 (БД на главной грузится лениво, preload шрифта Golos), `vercel.json`, README «Деплой». ✅ 16.4 деплой: GitHub vladimirson096-rgb/cvcraft (main) → Vercel проект `cvcraft` (prj_jF1tU02fzCnkCSKllCz2oLxs4n5G, команда team_XR4rmiNlviN3iXyRqJsE82A4), Node 22.x, защита Vercel только для preview. Production: https://cvcraft-11-d08f.vercel.app. Neon проект `cvcraft` (wandering-morning-48366477, eu-central-1) → DATABASE_URL (sensitive); Blob store `cvcraft-portfolios` (public) → BLOB_READ_WRITE_TOKEN. Не заданы (владелец вносит сам): GEMINI_API_KEY, GROQ_API_KEY, NAVYK_API_KEY. Грабли: перезапись blob по тому же пути отдавала старую копию из CDN → теперь addRandomSuffix + удаление старой версии; /p/* без s-maxage. e2e против живого адреса: `E2E_BASE_URL=https://… npx playwright test --project=desktop`.
- Итог 19.12.2026: Шаги 1–15 ✅, 16 — кроме деплоя. e2e 154 passed, unit 36 passed. Локальный git-коммит в /home/claude/cvcraft-app.
