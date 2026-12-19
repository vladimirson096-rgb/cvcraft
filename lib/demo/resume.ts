import { DEFAULT_THEME, type Resume } from "@/lib/schema/resume";

// Demo resume (TASKS 3.5): a fictional person, used on the home page, in "create from example" and in tests.
export const demoResume: Resume = {
  id: "demo",
  projectId: "demo",
  name: "Основная версия",
  locale: "ru",
  personal: {
    fullName: "Дилноза Каримова",
    title: "Менеджер по продажам B2B",
    city: "Ташкент",
    email: "d.karimova@example.com",
    phone: "+998 90 000-00-00",
    links: [
      { type: "telegram", url: "https://t.me/example", label: "@dkarimova" },
      { type: "linkedin", url: "https://linkedin.com/in/example", label: "linkedin.com/in/dkarimova" },
    ],
  },
  summary:
    "Пять лет в B2B-продажах оборудования и SaaS. Веду сделку от первого звонка до подписания договора, выстраиваю воронку в CRM и обучаю новых менеджеров.",
  sections: [
    {
      id: "s-exp",
      type: "experience",
      title: "Опыт работы",
      hidden: false,
      items: [
        {
          id: "e1",
          company: "ТехноСнаб",
          position: "Ведущий менеджер по продажам",
          city: "Ташкент",
          start: "2022-03",
          end: "present",
          duties: ["Продажи медицинского оборудования клиникам и дистрибьюторам", "Ведение 40 ключевых клиентов"],
          achievements: [
            "Увеличила выручку направления на 34% за 2024 год",
            "Внедрила воронку продаж в amoCRM, сократив цикл сделки с 60 до 41 дня",
            "Провела более 400 переговоров с ключевыми клиентами",
          ],
        },
        {
          id: "e2",
          company: "CloudDesk",
          position: "Менеджер по продажам",
          city: "Ташкент",
          start: "2019-08",
          end: "2022-02",
          duties: ["Холодные и тёплые продажи SaaS для малого бизнеса", "Проведение демонстраций продукта"],
          achievements: ["Выполняла план продаж 10 кварталов подряд", "Подготовила скрипты, которые используют 12 менеджеров"],
        },
      ],
    },
    {
      id: "s-edu",
      type: "education",
      title: "Образование",
      hidden: false,
      items: [
        { id: "ed1", institution: "Ташкентский государственный экономический университет", degree: "Бакалавр", field: "Маркетинг", start: "2015-09", end: "2019-06" },
      ],
    },
    {
      id: "s-skills",
      type: "skills",
      title: "Навыки",
      hidden: false,
      items: [
        { id: "k1", name: "Переговоры", group: "soft" },
        { id: "k2", name: "B2B-продажи", group: "hard" },
        { id: "k3", name: "amoCRM", group: "tools" },
        { id: "k4", name: "Работа с возражениями", group: "soft" },
        { id: "k5", name: "Тендеры", group: "hard" },
        { id: "k6", name: "Google Таблицы", group: "tools" },
      ],
    },
    {
      id: "s-lang",
      type: "languages",
      title: "Языки",
      hidden: false,
      items: [
        { id: "l1", name: "Узбекский", level: "native" },
        { id: "l2", name: "Русский", level: "C2" },
        { id: "l3", name: "Английский", level: "B2" },
      ],
    },
  ],
  theme: DEFAULT_THEME,
  templateId: "classic",
  updatedAt: 0,
};
