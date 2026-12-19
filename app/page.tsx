import Link from "next/link";
import { Check, Minus, X } from "lucide-react";
import { MiniSheet } from "@/components/resume/mini-sheet";
import { TEMPLATE_INFO, TemplateWireframe } from "@/components/resume/template-wireframe";
import { CreateFromDemoButton, CreateResumeButton } from "@/components/app/project-actions";
import { demoResume } from "@/lib/demo/resume";

const vacancy = {
  title: "Менеджер по ключевым клиентам",
  score: 78,
  requirements: [
    { text: "B2B-продажи от 3 лет", status: "match" },
    { text: "Опыт работы в amoCRM", status: "match" },
    { text: "Переговоры с первыми лицами", status: "match" },
    { text: "Английский не ниже C1", status: "partial" },
    { text: "Работа с Bitrix24", status: "missing" },
  ],
} as const;

const statusIcon = {
  match: <Check className="size-3.5 text-match-ink" />,
  partial: <Minus className="size-3.5 text-warning" />,
  missing: <X className="size-3.5 text-danger" />,
};
const statusLabel = { match: "есть в резюме", partial: "частично", missing: "нет в резюме" };

const flow = [
  {
    title: "Заполните данные",
    text: "Пошаговая форма или импорт старого резюме из PDF и DOCX. Лист A4 обновляется по мере ввода, переполнение переносится на вторую страницу.",
  },
  {
    title: "Сверьте с вакансией",
    text: "Вставьте текст вакансии или загрузите файл. Получите процент совпадения, список недостающих требований и подсветку подходящих строк на листе.",
  },
  {
    title: "Потренируйтесь",
    text: "Если навыков не хватает, передайте вакансию в тренажёр Navyk и отработайте собеседование в браузере или в Telegram.",
  },
  {
    title: "Отправьте и опубликуйте",
    text: "Скачайте векторный PDF или редактируемый DOCX и выложите сайт-портфолио по собственной ссылке.",
  },
];

export default function Home() {
  return (
    <>
      {/* Hero: the sheet itself, with marker strokes drawn over what matches the vacancy */}
      <section className="mx-auto grid w-full max-w-[1280px] items-center gap-12 px-4 pt-10 pb-16 sm:px-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,560px)] lg:gap-16 lg:pt-16 lg:pb-24">
        <div className="flex max-w-xl flex-col gap-6">
          <h1 className="text-3xl font-bold sm:text-4xl">Резюме на лист A4, сверенное с вакансией</h1>
          <p className="text-lg text-ink-soft">
            Заполните данные один раз — CVcraft соберёт резюме в одном из пяти шаблонов, покажет, чего не хватает для конкретной вакансии, и
            опубликует сайт-портфолио из тех же данных.
          </p>
          <div className="flex flex-wrap gap-2">
            <CreateResumeButton size="lg" />
            <CreateFromDemoButton size="lg" />
          </div>
          <p className="text-sm text-ink-muted">Регистрация не нужна: резюме хранятся в вашем браузере.</p>
        </div>

        <div className="relative mx-auto w-full max-w-[560px] pb-24 sm:pb-10">
          <div className="ml-auto w-[min(100%,440px)] rotate-[1.2deg]">
            <MiniSheet
              resume={demoResume}
              highlights={["B2B-продажи", "amoCRM", "переговоров с ключевыми клиентами", "Переговоры"]}
              animateHighlights
            />
          </div>
          <figure
            className="absolute bottom-0 left-0 w-[min(88%,300px)] -rotate-[1.5deg] rounded-panel border border-line bg-paper p-4 shadow-float"
            aria-label="Пример анализа вакансии"
          >
            <figcaption className="flex items-baseline justify-between gap-3">
              <span className="text-sm font-semibold">{vacancy.title}</span>
              <span className="shrink-0 text-sm font-semibold text-match-ink">{vacancy.score}%</span>
            </figcaption>
            <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-desk-deep" aria-hidden>
              <div className="h-full rounded-full bg-[#5aa63f]" style={{ width: `${vacancy.score}%` }} />
            </div>
            <ul className="mt-3 flex flex-col gap-1.5">
              {vacancy.requirements.map((r) => (
                <li key={r.text} className="flex items-center gap-2 text-sm">
                  {statusIcon[r.status]}
                  <span className={r.status === "missing" ? "text-ink-muted" : ""}>{r.text}</span>
                  <span className="sr-only">— {statusLabel[r.status]}</span>
                </li>
              ))}
            </ul>
          </figure>
        </div>
      </section>

      {/* The flow is a real sequence, so it is numbered */}
      <section className="border-y border-line bg-paper">
        <div className="mx-auto flex w-full max-w-[1280px] flex-col gap-10 px-4 py-16 sm:px-6 lg:py-20">
          <h2 className="max-w-xl text-2xl font-semibold sm:text-3xl">От пустого листа до отклика</h2>
          <ol className="grid gap-x-8 gap-y-10 sm:grid-cols-2 lg:grid-cols-4">
            {flow.map((step, i) => (
              <li key={step.title} className="flex flex-col gap-3 border-t-2 border-ink pt-4">
                <span className="text-sm font-semibold text-ink-muted tabular-nums">Шаг {i + 1}</span>
                <h3 className="text-xl font-semibold">{step.title}</h3>
                <p className="text-ink-soft">{step.text}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* Templates differ in composition, not just colour */}
      <section className="mx-auto flex w-full max-w-[1280px] flex-col gap-10 px-4 py-16 sm:px-6 lg:py-20">
        <div className="flex max-w-2xl flex-col gap-3">
          <h2 className="text-2xl font-semibold sm:text-3xl">Пять разных композиций</h2>
          <p className="text-ink-soft">
            У шаблонов разная сетка: одна или две колонки, даты справа, слева или под должностью, навыки списком или тегами. Палитру, шрифты,
            кегль и отступы можно менять в каждом. PDF печатается из той же вёрстки, что и предпросмотр.
          </p>
        </div>
        <ul
          tabIndex={0}
          aria-label="Шаблоны резюме"
          className="-mx-4 flex snap-x scroll-px-4 gap-5 overflow-x-auto px-4 pb-4 sm:mx-0 sm:grid sm:grid-cols-3 sm:overflow-visible sm:px-0 lg:grid-cols-5"
        >
          {TEMPLATE_INFO.map((t) => (
            <li key={t.id} className="flex w-44 shrink-0 snap-start flex-col gap-3 sm:w-auto">
              <TemplateWireframe id={t.id} />
              <div>
                <p className="font-semibold">{t.name}</p>
                <p className="text-sm text-ink-muted">{t.note}</p>
              </div>
            </li>
          ))}
        </ul>
      </section>

      {/* Honest AI: show the actual before/after review */}
      <section className="border-y border-line bg-paper">
        <div className="mx-auto grid w-full max-w-[1280px] gap-10 px-4 py-16 sm:px-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-16 lg:py-20">
          <div className="flex flex-col gap-4">
            <h2 className="text-2xl font-semibold sm:text-3xl">AI улучшает формулировки, но не придумывает опыт</h2>
            <p className="text-ink-soft">
              Каждая правка приходит как сравнение «было — стало», и вы применяете только то, что отметили. Если в тексте появилась цифра,
              компания или навык, которых нет в ваших данных, правка помечается и по умолчанию не применяется.
            </p>
            <p className="text-sm text-ink-muted">Работает на Gemini, при сбое автоматически переключается на Groq.</p>
          </div>
          <div className="flex flex-col gap-3 rounded-panel border border-line bg-desk p-4 sm:p-5" aria-label="Пример проверки правок AI">
            <div className="grid gap-3 rounded-control bg-paper p-4 sm:grid-cols-2">
              <div className="flex flex-col gap-1">
                <span className="text-xs font-medium text-ink-muted">Было</span>
                <p className="text-sm text-ink-soft line-through decoration-ink-faint">
                  Занималась продажами, общалась с клиентами, вела CRM.
                </p>
              </div>
              <div className="flex flex-col gap-1">
                <span className="text-xs font-medium text-match-ink">Стало</span>
                <p className="text-sm">Вела полный цикл B2B-продаж — от первого звонка до подписания договора — и воронку в amoCRM.</p>
              </div>
            </div>
            <div className="grid gap-3 rounded-control border border-danger/40 bg-paper p-4 sm:grid-cols-2">
              <div className="flex flex-col gap-1">
                <span className="text-xs font-medium text-ink-muted">Было</span>
                <p className="text-sm text-ink-soft">Выполняла план продаж.</p>
              </div>
              <div className="flex flex-col gap-1">
                <span className="text-xs font-medium text-danger">Не применится без вашего согласия</span>
                <p className="text-sm">
                  Перевыполняла план продаж <span className="rounded-[3px] bg-danger-soft px-1 text-danger">на 50%</span>.
                </p>
                <p className="text-xs text-ink-muted">Этой цифры нет в ваших данных.</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="mx-auto flex w-full max-w-[1280px] flex-col items-start gap-5 px-4 py-16 sm:px-6 lg:py-20">
        <h2 className="max-w-2xl text-2xl font-semibold sm:text-3xl">Начните с пустого листа или с примера</h2>
        <p className="max-w-2xl text-ink-soft">
          Данные остаются в браузере, пока вы сами не опубликуете портфолио или не отправите вакансию в тренажёр. Проект можно выгрузить в
          файл и перенести на другое устройство.
        </p>
        <div className="flex flex-wrap gap-2">
          <CreateResumeButton size="lg" />
          <Link href="/dashboard" className="inline-flex h-12 items-center px-4 text-lg font-medium text-pen hover:underline">
            Мои резюме
          </Link>
        </div>
      </section>

      <footer className="border-t border-line">
        <div className="mx-auto flex w-full max-w-[1280px] flex-wrap items-center justify-between gap-3 px-4 py-6 text-sm text-ink-muted sm:px-6">
          <span>CVcraft — конструктор резюме и сайтов-портфолио</span>
          <a href="https://navyk-orcin.vercel.app" className="hover:text-ink" target="_blank" rel="noreferrer">
            Тренажёр собеседований Navyk
          </a>
        </div>
      </footer>
    </>
  );
}
