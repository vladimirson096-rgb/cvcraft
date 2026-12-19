# SPEC — техническая спецификация

Связанные документы: `PRD.md`, `TASKS.md`

---

## 1. Стек

| Слой | Решение | Почему |
|---|---|---|
| Фреймворк | Next.js 16 (App Router, `cacheComponents`), React 19, TypeScript strict | Требование ТЗ, Route Handlers, деплой на Vercel |
| Стили | Tailwind CSS v4 + CSS-переменные для шаблонов | Темы шаблонов = набор переменных, одинаковых для предпросмотра, PDF и сайта |
| UI-примитивы | Radix UI (Dialog, Popover, Tabs, Slider, Select) | Доступность без навязанного дизайна |
| Состояние | Zustand + `zundo` (undo/redo) + `immer` | Простая история изменений с лимитом и группировкой |
| Локальное хранение | IndexedDB через Dexie | Проекты, версии, снимки, фото (Blob) |
| Drag-and-drop | `@dnd-kit/core`, `@dnd-kit/sortable` | Клавиатурный DnD, работа на тач-устройствах |
| Валидация | Zod (общие схемы клиент/сервер) | Единая модель данных, структурный вывод LLM |
| Inline-редактор | `contenteditable` с собственным контролом (plain text + списки) | Без тяжёлого rich-text, полный контроль над разметкой |
| PDF-экспорт | `puppeteer-core` + `@sparticuz/chromium` в Route Handler; локально — `CHROME_EXECUTABLE_PATH` | Вектор, выделяемый текст, шрифты шаблона встраиваются |
| DOCX-экспорт | `docx` | Настоящий редактируемый Word |
| Импорт | `unpdf` (PDF → текст), `mammoth` (DOCX → текст) | Работают в serverless |
| ZIP | `jszip` | Экспорт сайта |
| Хранилище публикаций | Neon Postgres (метаданные + JSON) + Vercel Blob (картинки, resume.pdf) | Готово к Vercel |
| БД публикаций | `@neondatabase/serverless` (SQL без ORM) + `@vercel/blob` | Одна таблица — ORM не нужен; HTML и PDF лежат в Blob |
| Тесты | Playwright (e2e), Vitest (unit) | Требование ТЗ |
| Шрифты | Self-hosted woff2 с кириллицей: Inter, Manrope, PT Serif, IBM Plex Sans/Mono, Golos Text, Unbounded | Одинаковые в браузере, PDF и ZIP |

## 2. Структура репозитория

```
app/
  page.tsx                          — главная
  dashboard/                        — проекты
  editor/[projectId]/               — редактор резюме
  editor/[projectId]/site/          — конструктор сайта
  p/[slug]/route.ts                 — опубликованный сайт (HTML + CSP)
  p/[slug]/resume.pdf/route.ts      — PDF резюме опубликованного сайта
  ui-kit/                           — служебная страница компонентов
  api/
    ai/{improve,translate,cover-letter,analyze-vacancy,adapt,parse-resume}/route.ts
    files/extract/route.ts          — PDF/DOCX → текст
    export/pdf/route.ts             — HTML страниц → PDF
    publish/route.ts                — POST: публикация
    publish/[slug]/route.ts         — PATCH: обновление, DELETE: снятие
    trainer/handoff/route.ts        — передача в Navyk
    health/route.ts                 — статус провайдеров и интеграций
components/
  ui/                               — кнопки, поля, окна, меню, уведомления
  editor/                           — оболочка, лист, шаги, форма, AI, вакансия, версии
  resume/                           — resume-document (рендер и пагинация), templates.css, миниатюры
  site/site-editor.tsx
lib/
  schema/{resume,site,vacancy}.ts   — Zod
  store/{editor-store,settings}.ts  — Zustand + zundo
  db/local.ts                       — Dexie (IndexedDB)
  layout/{blocks,paginate}.ts       — резюме → блоки → страницы
  templates.ts                      — композиции пяти шаблонов
  ai/{providers,router,guard,style,score,fields,prompts,tasks,http,client}.ts
  export/{client,docx,pdf-server}.ts
  site/{render,client}.ts           — генератор сайта, ZIP, публикация
  publish/{store,http}.ts           — хранилище публикаций, CSP
  integrations/navyk.ts
public/fonts/                       — шрифты (генерирует `npm run fonts`)
tests/e2e/*.spec.ts, tests/unit/*.test.ts
```

## 3. Модель данных

### 3.1. Резюме (`lib/schema/resume.ts`)

```ts
Resume {
  id: string; projectId: string; name: string;          // "Базовая", "Sales Manager — Uzum"
  locale: 'ru' | 'en' | 'uz';
  vacancyId?: string;                                    // версия под вакансию
  personal: { photo?: AssetRef; fullName; title; city?; email?; phone?;
              links: { type: 'linkedin'|'telegram'|'github'|'site'|'behance'|'other'; url; label? }[] };
  summary: string;
  sections: Section[];                                   // порядок = порядок в массиве
  theme: Theme;
  templateId: 'classic'|'minimal'|'corporate'|'creative'|'tech';
  updatedAt: number;
}
Section = { id; type: SectionType; title; hidden: boolean; items: Item[] }
SectionType = 'experience'|'education'|'courses'|'certificates'|'skills'|'languages'
            | 'projects'|'references'|'custom'
ExperienceItem { id; company; position; city?; start: YearMonth; end?: YearMonth | 'present';
                 duties: string[]; achievements: string[] }
SkillItem { id; name; level?: 1-5; group?: 'hard'|'soft'|'tools' }
LanguageItem { id; name; level: 'A1'..'C2'|'native' }
ProjectItem { id; name; role?; description; url?; cover?: AssetRef; tags: string[] }
ReferenceItem { id; name; position; company; contact? }
Theme { palette: { primary; accent; text; muted; background }; fontHeading; fontBody;
        baseSize: 9–12 (pt); lineHeight: 1.2–1.7; pageMargin: 10–25 (mm); sectionGap: 2–10 (mm) }
```

### 3.2. Проект и версии (IndexedDB)

```
projects   { id, name, createdAt, updatedAt, activeResumeId, siteId? }
resumes    { ...Resume }
vacancies  { id, projectId, title, company?, text, source: 'text'|'pdf'|'docx', analysis?: VacancyAnalysis }
snapshots  { id, resumeId, createdAt, kind: 'auto'|'manual'|'ai-apply', label?, data: Resume }
assets     { id, blob, mime, width, height }
sites      { id, projectId, resumeId, templateId, theme, sections[], animations, publish?: { slug, ownerToken, publishedAt } }
settings   { aiProvider: 'auto'|'gemini'|'groq', uiLocale }
```

Автоснимок: не чаще 1 раза в 5 минут при наличии изменений + перед каждым применением AI и перед адаптацией. Хранится последние 50 снимков на резюме.

### 3.3. Серверная БД (Neon, только публикации)

```sql
create table if not exists portfolios (
  slug        text primary key,              -- «imya-familiya-xxxx», транслитерация + 4 hex
  owner_hash  text not null,                 -- sha256(ownerToken); сам токен хранится только в браузере автора
  html_url    text not null,                 -- Vercel Blob: portfolios/{slug}/index.html
  pdf_url     text,                          -- Vercel Blob: portfolios/{slug}/resume.pdf
  unpublished boolean not null default false,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
```
Таблица создаётся автоматически при первом обращении. Данные о переходах в тренажёр на сервере не хранятся. Без `DATABASE_URL`/`BLOB_READ_WRITE_TOKEN` вне Vercel используется файловое хранилище `.data/portfolios/` (разработка и тесты).

## 4. Редактор

### 4.1. Состояние и история
- Один store на открытое резюме. `zundo` с `limit: 100`, группировка ввода: изменения одного поля в пределах 600 мс — один шаг истории.
- Автосохранение: подписка на store → debounce 1000 мс → запись в Dexie → индикатор «Сохраняется… / Сохранено».
- Синхронизация формы и inline-редактирования: обе стороны пишут в один store по пути поля (`sections[2].items[0].achievements[1]`).

### 4.2. Шаблоны резюме
Каждый шаблон — React-компонент `({ resume, theme, pages, highlight? }) => JSX`, получающий уже разбитые страницы. Все размеры в `mm`/`pt` через CSS-переменные (`--page-margin`, `--base-size` …). Композиции:

| Шаблон | Сетка | Отличительные элементы |
|---|---|---|
| classic | 1 колонка | Шапка по центру, разделители-линейки, serif-заголовки |
| minimal | 1 колонка, широкие поля | Без фона и плашек, даты в левой узкой колонке |
| corporate | Шапка-полоса + 2 колонки (65/35) | Фото в шапке, контакты/навыки справа |
| creative | Левая цветная колонка 32% | Крупное имя, акцентный шрифт, круглое фото |
| tech | 2 колонки на сетке 12 | Моно-акценты, навыки тегами, таймлайн опыта |

### 4.3. Пагинация A4 (`lib/layout/paginate.ts`)
1. Лист: 210×297 мм (794×1123 px при 96 dpi); рабочая высота = 297 − 2×margin.
2. Скрытый «измерительный» контейнер рендерит каждый блок (заголовок раздела, запись опыта, строку навыков) с теми же стилями и шириной колонки.
3. Жадная раскладка по колонкам: блок `atomic` (запись опыта до 1/2 страницы) переносится целиком; длинный блок делится по пунктам списка. Заголовок раздела не остаётся последним на странице (keep-with-next).
4. Для двухколоночных шаблонов колонки раскладываются независимо; боковая колонка может продолжиться на странице 2.
5. Перерасчёт через `ResizeObserver` + `requestAnimationFrame`, debounce 50 мс. Результат — `pages: Block[][]`, общий для предпросмотра и печати.
6. Предупреждения: > 2 страниц → баннер с кнопками «Уменьшить отступы», «Уменьшить кегль на 0.5 pt» (не ниже 9 pt).

### 4.4. Drag-and-drop
- Панель разделов: сортировка `@dnd-kit/sortable`, кнопки «скрыть/показать», «удалить» (с undo-toast), «добавить раздел».
- На листе: ручка перетаскивания у заголовка раздела (только в режиме редактирования), записи внутри раздела тоже сортируются.

## 5. AI-слой

### 5.1. Роутер провайдеров (`lib/ai/router.ts`)

```ts
interface LLMProvider { id: 'gemini'|'groq'; generateJSON<T>(req: { system; user; schema: ZodType<T>; temperature? }): Promise<T> }

async function callAI(req, preference: 'auto'|'gemini'|'groq') {
  const order = preference === 'auto' ? [PRIMARY, SECONDARY] : [preference, other(preference)];
  for (const p of order) {
    try { return { data: await withTimeout(p.generateJSON(req), AI_TIMEOUT_MS), provider: p.id, fallback: p !== order[0] }; }
    catch (e) { if (!isRetryable(e)) throw e; log(e); }
  }
  throw new AIUnavailableError();
}
```
- Ручной выбор провайдера тоже использует fallback, но UI честно показывает «ответил Groq (Gemini недоступен)». Опция `strict=true` отключает fallback (для отладки).
- Retryable: 429, 5xx, таймаут, невалидный JSON после 1 повтора.
- Gemini: REST `generateContent`, `responseMimeType: application/json` + `responseSchema`.
- Groq: OpenAI-совместимый `chat/completions`, `response_format: { type: 'json_object' }`, модель `openai/gpt-oss-120b`.
- Ответ всегда проходит через Zod; при ошибке — один повтор с сообщением об ошибке схемы.

### 5.2. Переменные окружения

```
AI_PRIMARY_PROVIDER=gemini            # gemini | groq
AI_TIMEOUT_MS=30000
GEMINI_API_KEY=
GEMINI_MODEL=                          # ID модели «Gemini Hydrogen» — уточнить точный идентификатор
GROQ_API_KEY=
GROQ_MODEL=openai/gpt-oss-120b
DATABASE_URL=                          # Neon
BLOB_READ_WRITE_TOKEN=                 # Vercel Blob
NAVYK_API_URL=https://navyk-orcin.vercel.app
NAVYK_API_KEY=
NAVYK_BOT_USERNAME=
APP_URL=
RATE_LIMIT_AI_PER_MIN=20
```
`/api/health` проверяет наличие ключей и отдаёт `{ gemini: 'ok'|'missing'|'error', groq: … }` без раскрытия значений.

### 5.3. Эндпоинты AI

| Route | Вход | Выход |
|---|---|---|
| `POST /api/ai/improve` | `{ scope: 'field'|'section'|'resume', mode: 'improve'|'fix'|'tone', tone?, payload }` | `{ changes: FieldChange[], provider, warnings[] }` |
| `POST /api/ai/translate` | `{ resume, targetLocale }` | `{ resume, provider }` |
| `POST /api/ai/cover-letter` | `{ resume, vacancy, tone, length }` | `{ letter, provider }` |
| `POST /api/ai/analyze-vacancy` | `{ resume, vacancyText }` | `VacancyAnalysis` |
| `POST /api/ai/adapt` | `{ resume, vacancyText, analysis }` | `{ changes: FieldChange[], reorder?: string[] }` |
| `POST /api/ai/parse-resume` | `{ text }` | `{ resume: Partial<Resume>, confidence }` |

`FieldChange = { path: string; before: string; after: string; reason: string; flagged?: 'new-entity' }`

### 5.4. Защита от выдумок (`lib/ai/guard.ts`)
- В системном промпте: запрет новых фактов, работа только с переданными данными, отсутствующая информация → пустое поле/пометка.
- Пост-проверка каждого `after`: извлечь числа, даты, проценты, названия с заглавной буквы/латиницей и навыки из словаря; всё, чего нет во всём исходном резюме (нормализованное сравнение), → `flagged: 'new-entity'`. Такие изменения в diff выделены красным и по умолчанию не отмечены.
- Адаптация под вакансию может переставлять и переформулировать, но не добавлять навыки из списка «недостающих».

### 5.5. Анализ вакансии

```ts
VacancyAnalysis {
  title; company?; score: number;                    // 0–100
  requirements: { id; text; kind: 'must'|'nice'; category: 'skill'|'experience'|'education'|'language'|'other';
                  status: 'matched'|'partial'|'missing';
                  evidence?: { path: string; quote: string }[] }[];
  ats: { id; severity: 'high'|'medium'|'low'; text }[];
  keywords: { word; inResume: boolean }[];
}
```
- LLM извлекает требования и сопоставляет их с резюме, возвращая цитаты-доказательства.
- Сервер проверяет: `quote` должна реально присутствовать в поле `path` (нечёткое сравнение ≥ 0.85); иначе статус понижается до `missing`.
- Детерминированный счёт: `score = round(100 × Σ(w·s) / Σw)`, где `w = 2` для must, `1` для nice; `s = 1 / 0.5 / 0` для matched / partial / missing. LLM процент не выставляет.
- ATS-проверки частично детерминированные (длина, даты, наличие контактов, таблицы/колонки в DOCX, ключевые слова из вакансии в тексте).

### 5.6. Подсветка на листе
- Шаблоны принимают `highlight: Map<path, Range[]>`; текстовые узлы оборачиваются в `<mark data-req="id">` при рендере (не мутацией DOM).
- Цвета: совпадение — зелёная подложка, частичное — жёлтая. Наведение на требование в панели подсвечивает связанные фрагменты; клик прокручивает к ним.
- Страница печати и экспорт рендерятся с `highlight = undefined`.

## 6. Экспорт и импорт

### 6.1. PDF
1. Браузер берёт уже свёрстанные страницы (`.print-root`, без подсветки вакансии), заменяет фото `blob:` на data URL и собирает CSS всех своих таблиц стилей.
2. `POST /api/export/pdf` с `{ html, css, filename }` (до 4 МБ).
3. Сервер открывает headless Chromium (`puppeteer-core`; на Vercel — `@sparticuz/chromium`, локально — `CHROME_EXECUTABLE_PATH`), вставляет документ через `setContent`. Скрипты из HTML удаляются, сеть закрыта: разрешены только `data:` и шрифты `/fonts/*.woff2`, которые сервер отдаёт со своего диска с заголовком CORS.
4. Перед печатью сервер ждёт загрузки всех шрифтов (`font-display: block`, `document.fonts`), затем `page.pdf({ format: "A4", printBackground: true, preferCSSPageSize: true, tagged: true })`.
5. Ответ — `application/pdf`, имя файла `Имя_Фамилия_Должность.pdf` (`filename*=UTF-8''…`).
- Тест проверяет для каждого шаблона: A4, выделяемую кириллицу и что в PDF встроен шрифт шаблона, а не системный.
- Запасной путь: «Экспорт → Печать» (`window.print()`, `@page A4`, только лист).

### 6.2. DOCX (`lib/export/docx.ts`, в браузере)
- Маппер шаблон → DOCX: одноколоночные шаблоны — абзацы со стилями; двухколоночные — таблица без границ на 2 колонки; цветная колонка `creative` — заливка ячейки.
- Стили Word (Heading1/2, ListBullet) — чтобы файл правился как обычный документ.
- Шрифт: выбранный шрифт с fallback на Arial/Calibri (кириллица гарантирована), фото — `ImageRun`.
- Поля и кегль переносятся из темы.

### 6.3. Импорт PDF/DOCX
`POST /api/files/extract` (multipart, ≤ 10 МБ, проверка MIME и сигнатуры) → текст → `POST /api/ai/parse-resume` → экран «Проверьте данные» со списком распознанных полей → заполнение формы новой версией. Если текста < 200 символов в PDF → «Похоже на скан: вставьте текст вручную».

### 6.4. Вакансия из файла
Тот же `/api/files/extract`, текст подставляется в поле вакансии для правки перед анализом.

## 7. Портфолио-сайт

- Модель `Site { templateId: 'aurora'|'grid'|'editorial'; theme { primary, background, fontHeading, fontBody }; sections: { id; type; hidden }[]; animations: 'none'|'fade'|'slide'; publish?: { slug, ownerToken, publishedAt } }` в IndexedDB; данные берутся из активной версии резюме, проекты — из раздела «Проекты».
- Генератор `lib/site/render.ts` — чистые функции без React: `renderSite()` → `{ html, css, js, fonts }`. Один результат идёт в превью (iframe `srcdoc`, `sandbox="allow-scripts"`), в публикацию и в ZIP — все три выглядят одинаково.
- Текст пользователя экранируется; ссылки — только http(s), mailto, tel, иначе `#`. Анимация появления — CSS + небольшой `IntersectionObserver`-скрипт; при `prefers-reduced-motion` и без JS контент виден сразу.
- Предпросмотр: ширина 1280 / 820 / 390 px с масштабированием.
- Публикация: `POST /api/publish` с готовым HTML (картинки внутри как data URL) и PDF в base64 → slug и `ownerToken` (возвращается один раз, хранится в браузере). Обновление и снятие — `PATCH`/`DELETE /api/publish/{slug}` с `Authorization: Bearer ownerToken`; чужой токен — 403.
- `/p/[slug]` — route handler, отдаёт сохранённый HTML; CSP: `default-src 'none'`, скрипт только по sha256-хешу, шрифты с того же домена; кэш CDN 60 с. `/p/[slug]/resume.pdf` — PDF резюме.
- ZIP (в браузере, `jszip`): `index.html`, `styles.css`, `script.js`, `fonts/`, `assets/`, `resume.pdf`.

## 8. Интеграция с Navyk

Контракт сверен с репозиторием navyk (`src/app/api/v1/intake/route.ts`):

```
POST {NAVYK_API_URL}/api/v1/intake
Authorization: Bearer {NAVYK_API_KEY}        — один из INTAKE_API_KEYS в проекте Navyk
{
  "position": "Менеджер по ключевым клиентам",
  "match_percent": 62,
  "missing_skills": ["Bitrix24"],            — 1–20 пунктов, обязательно хотя бы один
  "vacancy_description": "…",                — до 8000 знаков
  "locale": "ru"                             — ru | uz (en передаётся как ru)
}
→ 201 { "code": "…", "web_url": "…", "telegram_url": "…" | null, "expires_at": "…" }
```
- Вызов только с сервера (`/api/trainer/handoff`), ключ в браузер не попадает. Имя, контакты и текст резюме не передаются (`candidate_name` не отправляем).
- Если недостающих требований нет, в тренажёр уходят частично совпавшие.
- Перед отправкой — экран согласия с перечнем данных; после — ссылки на веб и Telegram и QR-код; ссылка сохраняется в вакансии проекта.
- Ошибки Navyk (401, 422, недоступность) переводятся в понятные сообщения; без ключа кнопка заменяется пояснением (`/api/health → trainer.configured`).

## 9. Безопасность и лимиты
- Rate limit: AI — 20/мин, экспорт PDF — 10/мин, публикация — 5/мин на IP (in-memory на инстанс + опционально Upstash при наличии).
- Размер тела запроса: AI ≤ 200 КБ, файлы ≤ 10 МБ.
- Никакой персональной информации в логах (логируем провайдера, длительность, код ошибки).
- CSP для `/p/*`: без inline-скриптов, кроме подписанных nonce.

## 10. Дизайн интерфейса
- Направление «лист и маркер»: холодная серая поверхность-стол (#E9ECEF), белый лист, чернильно-синий (#2343C8) для действий и фокуса, жёлтый маркер (#FFE34D) только для подсветки совпадений с вакансией. Без градиентных «AI-свечений» и стоковых иллюстраций.
- Типографика интерфейса: одно семейство Golos Text (400–700). Лист A4 имеет собственную фиксированную палитру (`.sheet-scope`) и не меняется с темой интерфейса.
- Редактор: трёхзонный лэйаут — шаги/разделы слева (280 px), лист по центру с зумом (50–150%), контекстная панель справа (тема / AI / вакансия), сворачиваемая.
- Тёмная тема интерфейса (лист остаётся белым).

## 11. Тестирование

### 11.1. Unit (Vitest)
paginate (переполнение, keep-with-next, 2 колонки), guard (новые сущности), score-формула, Zod-схемы, docx-маппер (наличие кириллицы, таблиц), router (fallback при 429/таймауте — моки).

### 11.2. E2E (Playwright)
Проекты: desktop 1280, tablet 820, mobile Pixel 7. Ответы AI и Navyk в e2e подменяются через `page.route`; PDF собирается настоящим Chromium из Playwright.

| Спека | Что проверяет |
|---|---|
| `shell` | страницы открываются без ошибок, нет горизонтальной прокрутки, 404, тема, провайдер, шрифты |
| `home-dashboard` | главная, создание, переименование, дублирование, удаление с возвратом, импорт |
| `editor-shell` | пропорции A4, масштаб, Undo/Redo и клавиши, автосохранение, печать |
| `templates-form` | 5 композиций, палитра, перенос на 2 страницы, форма, фото, DnD, правка на листе, версии, JSON |
| `ai-vacancy` | сравнение «было — стало», ошибки AI, перевод, письмо, анализ и подсветка, адаптация, Navyk |
| `export-import` | PDF для каждого шаблона (A4, текст, встроенный шрифт), 2 страницы, DOCX, импорт, вакансия из файла |
| `site` | генерация, шаблоны, устройства, публикация, CSP, обновление, чужой токен, снятие, ZIP |
| `api` | `/api/health`, ошибки 400/413/503 без ключей |
| `a11y` | axe, WCAG 2.1 AA, обе темы |

## 12. Деплой (Vercel)
- `vercel.json`: для `export/pdf` и `publish` — память 2048 МБ и до 60 с; для AI-маршрутов — до 60 с.
- Переменные окружения из §5.2 в Production/Preview.
- Таблица `portfolios` создаётся автоматически при первой публикации.
- Vercel Blob store подключается к проекту, токен выдаётся автоматически.
- Preview-деплои с моками Navyk (`NAVYK_API_KEY` не задан → кнопка скрыта).
