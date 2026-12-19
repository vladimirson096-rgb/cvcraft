"use client";

import * as React from "react";
import { Copy, Download, FileText, Globe, MoreHorizontal, PenLine, Sparkles, Trash2, Undo2, Redo2 } from "lucide-react";
import { Button, IconButton } from "@/components/ui/button";
import { Field, Input, Textarea } from "@/components/ui/field";
import { Select, Slider, Switch, Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/controls";
import { Badge, Skeleton, toast } from "@/components/ui/feedback";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogFooter,
  DialogTrigger,
  Menu,
  MenuContent,
  MenuItem,
  MenuSeparator,
  MenuTrigger,
  Popover,
  PopoverContent,
  PopoverTrigger,
  Tooltip,
} from "@/components/ui/overlays";
import { FONTS, type FontId } from "@/lib/fonts";

const swatches = [
  ["desk", "Стол"],
  ["paper", "Лист"],
  ["ink", "Текст"],
  ["ink-muted", "Вторичный текст"],
  ["line", "Линии"],
  ["pen", "Чернила"],
  ["marker", "Маркер"],
  ["match", "Совпадение"],
  ["danger", "Ошибка"],
] as const;

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-4 border-t border-line pt-6">
      <h2 className="text-xl font-semibold">{title}</h2>
      {children}
    </section>
  );
}

export function UIKit() {
  const [email, setEmail] = React.useState("ivanova@mail");
  const [size, setSize] = React.useState([10.5]);
  const [font, setFont] = React.useState<FontId>("pt-serif");

  return (
    <div className="mx-auto flex w-full max-w-[1100px] flex-col gap-10 px-4 py-10 sm:px-6">
      <div className="flex flex-col gap-2">
        <h1 className="text-3xl font-bold">UI-кит</h1>
        <p className="max-w-2xl text-ink-muted">
          Служебная страница: все базовые компоненты интерфейса в светлой и тёмной теме. Переключите тему в шапке, чтобы проверить контраст.
        </p>
      </div>

      <Section title="Цвета">
        <div className="grid grid-cols-3 gap-3 sm:grid-cols-5 lg:grid-cols-9">
          {swatches.map(([token, name]) => (
            <div key={token} className="flex flex-col gap-1.5">
              <div className="h-14 rounded-control border border-line" style={{ background: `var(--${token})` }} />
              <span className="text-xs font-medium">{name}</span>
              <span className="font-mono text-xs text-ink-muted">--{token}</span>
            </div>
          ))}
        </div>
      </Section>

      <Section title="Типографика">
        <div className="flex flex-col gap-3">
          <p className="text-4xl font-bold">Резюме за вечер</p>
          <p className="text-3xl font-bold">Анализ вакансии</p>
          <p className="text-2xl font-semibold">Опыт работы</p>
          <p className="text-xl font-semibold">Менеджер по продажам B2B</p>
          <p className="max-w-[65ch] text-base">
            Съешь же ещё этих мягких французских булок, да выпей чаю. Основной текст интерфейса — Golos Text, 15 пикселей, межстрочный
            интервал 1,6. Длина строки не превышает 65–70 знаков.
          </p>
          <p className="text-sm text-ink-muted">Вторичный текст и подсказки — 13 пикселей.</p>
        </div>
      </Section>

      <Section title="Кнопки">
        <div className="flex flex-wrap items-center gap-2">
          <Button>Скачать PDF</Button>
          <Button variant="secondary">
            <Copy /> Дублировать
          </Button>
          <Button variant="ghost">
            <PenLine /> Переименовать
          </Button>
          <Button variant="danger">
            <Trash2 /> Удалить
          </Button>
          <Button variant="link">Подробнее о шаблонах</Button>
          <Button disabled>Недоступно</Button>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button size="sm">Маленькая</Button>
          <Button size="md">Средняя</Button>
          <Button size="lg">Большая</Button>
          <IconButton label="Отменить">
            <Undo2 />
          </IconButton>
          <IconButton label="Повторить">
            <Redo2 />
          </IconButton>
        </div>
      </Section>

      <Section title="Поля ввода">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Имя и фамилия">
            <Input placeholder="Анна Иванова" />
          </Field>
          <Field label="Электронная почта" error={email.includes(".") ? undefined : "Добавьте домен, например mail.ru"}>
            <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
          </Field>
          <Field label="О себе" hint="2–4 предложения: кто вы и чем полезны работодателю." className="sm:col-span-2">
            <Textarea placeholder="Менеджер по продажам с опытом 5 лет…" />
          </Field>
        </div>
      </Section>

      <Section title="Выбор и настройки">
        <div className="grid gap-6 sm:grid-cols-2">
          <Field label="Шрифт текста">
            <Select
              value={font}
              onValueChange={(v) => setFont(v as FontId)}
              options={Object.entries(FONTS).map(([id, f]) => ({ value: id, label: f.label, style: { fontFamily: f.stack } }))}
            />
          </Field>
          <Slider
            label="Размер текста"
            unit="pt"
            min={9}
            max={12}
            step={0.5}
            value={size}
            onValueChange={setSize}
            format={(v) => v.toFixed(1).replace(".", ",")}
          />
          <Switch label="Показывать фото" defaultChecked />
          <Switch label="Анимации на сайте" />
        </div>
        <Tabs defaultValue="theme" className="flex flex-col gap-3">
          <TabsList className="self-start">
            <TabsTrigger value="theme">Тема</TabsTrigger>
            <TabsTrigger value="ai">
              <Sparkles /> AI
            </TabsTrigger>
            <TabsTrigger value="vacancy">Вакансия</TabsTrigger>
          </TabsList>
          <TabsContent value="theme" className="text-sm text-ink-muted">
            Палитра, шрифты, кегль и отступы листа.
          </TabsContent>
          <TabsContent value="ai" className="text-sm text-ink-muted">
            Улучшение формулировок, перевод, сопроводительное письмо.
          </TabsContent>
          <TabsContent value="vacancy" className="text-sm text-ink-muted">
            Процент совпадения и недостающие навыки.
          </TabsContent>
        </Tabs>
      </Section>

      <Section title="Окна, меню, уведомления">
        <div className="flex flex-wrap items-center gap-2">
          <Dialog>
            <DialogTrigger asChild>
              <Button variant="secondary">Удалить проект…</Button>
            </DialogTrigger>
            <DialogContent
              title="Удалить «Резюме — продажи»?"
              description="Проект и все его версии удалятся с этого устройства. Отменить это нельзя."
            >
              <DialogFooter>
                <DialogClose asChild>
                  <Button variant="secondary">Оставить</Button>
                </DialogClose>
                <DialogClose asChild>
                  <Button variant="danger" onClick={() => toast({ title: "Проект удалён" })}>
                    Удалить
                  </Button>
                </DialogClose>
              </DialogFooter>
            </DialogContent>
          </Dialog>

          <Popover>
            <PopoverTrigger asChild>
              <Button variant="secondary">Ссылка на портфолио</Button>
            </PopoverTrigger>
            <PopoverContent>
              <div className="flex flex-col gap-3">
                <p className="text-sm font-medium">Сайт опубликован</p>
                <Input readOnly value="cvcraft.app/p/anna-ivanova" aria-label="Ссылка" />
                <Button size="sm" onClick={() => toast({ title: "Ссылка скопирована" })}>
                  <Copy /> Скопировать
                </Button>
              </div>
            </PopoverContent>
          </Popover>

          <Menu>
            <MenuTrigger asChild>
              <IconButton label="Действия с проектом" variant="secondary">
                <MoreHorizontal />
              </IconButton>
            </MenuTrigger>
            <MenuContent align="start">
              <MenuItem>
                <FileText /> Открыть
              </MenuItem>
              <MenuItem>
                <PenLine /> Переименовать
              </MenuItem>
              <MenuItem>
                <Copy /> Дублировать
              </MenuItem>
              <MenuSeparator />
              <MenuItem danger>
                <Trash2 /> Удалить
              </MenuItem>
            </MenuContent>
          </Menu>

          <Tooltip content="Скачать векторный PDF с выделяемым текстом">
            <IconButton label="Скачать PDF" variant="secondary">
              <Download />
            </IconButton>
          </Tooltip>

          <Button
            variant="ghost"
            onClick={() =>
              toast({
                title: "Раздел «Рекомендации» удалён",
                action: { label: "Вернуть", onClick: () => toast({ title: "Раздел возвращён" }) },
              })
            }
          >
            Показать уведомление
          </Button>
          <Button
            variant="ghost"
            onClick={() => toast({ title: "Gemini не ответил", description: "Запрос выполнен через Groq.", tone: "danger" })}
          >
            Уведомление об ошибке
          </Button>
        </div>
      </Section>

      <Section title="Метки и загрузка">
        <div className="flex flex-wrap items-center gap-2">
          <Badge>Черновик</Badge>
          <Badge tone="pen">
            <Globe /> Опубликован
          </Badge>
          <Badge tone="match">Совпадение 82%</Badge>
          <Badge tone="marker">3 навыка не хватает</Badge>
          <Badge tone="warning">2 страницы</Badge>
          <Badge tone="danger">Выдуманный факт</Badge>
        </div>
        <div className="flex max-w-sm flex-col gap-2">
          <Skeleton className="h-4 w-3/4" />
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-1/2" />
        </div>
      </Section>

      <Section title="Лист и маркер">
        <p className="max-w-2xl text-sm text-ink-muted">Проверка кириллицы во всех шрифтах листа и вид подсветки совпадений с вакансией.</p>
        <div className="overflow-x-auto pb-4" tabIndex={0} aria-label="Пример листа">
          <div
            data-testid="sheet-sample"
            className="sheet-scope mx-auto flex w-[560px] flex-col gap-3 rounded-paper bg-white p-10 text-[#18202b] shadow-sheet"
            style={{ fontFamily: FONTS[font].stack, fontSize: `${size[0] * 1.333}px` }}
          >
            <p className="text-[1.9em] leading-tight font-bold">Анна Иванова</p>
            <p className="text-[1.1em] text-[#2343c8]">Менеджер по продажам B2B · Ташкент</p>
            <p className="leading-relaxed">
              Увеличила выручку отдела на 34% за год, выстроила воронку в <mark className="marker">amoCRM</mark> и провела более 400
              переговоров с <mark className="marker-match bg-transparent">ключевыми клиентами</mark>. Ёлка, щука, объём — ЁЁ ЙЙ ЪЪ.
            </p>
          </div>
        </div>
        <div className="grid gap-2 sm:grid-cols-2">
          {Object.values(FONTS).map((f) => (
            <p key={f.family} className="text-lg" style={{ fontFamily: f.stack }}>
              {f.label}: Съешь ещё этих булок — 1234567890
            </p>
          ))}
        </div>
      </Section>
    </div>
  );
}
