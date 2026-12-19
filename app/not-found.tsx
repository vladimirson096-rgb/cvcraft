import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";

export default function NotFound() {
  return (
    <section className="mx-auto flex w-full max-w-xl flex-1 flex-col items-center justify-center gap-6 px-6 py-20 text-center">
      <div aria-hidden className="relative h-40 w-[113px] rotate-[-4deg] rounded-paper bg-paper shadow-sheet">
        <div className="absolute inset-x-4 top-6 h-2 rounded-sm bg-line" />
        <div className="absolute inset-x-4 top-11 h-2 w-2/3 rounded-sm bg-line" />
        <div className="absolute inset-x-4 top-20 h-2 rounded-sm bg-line" />
        <div className="absolute inset-x-4 top-25 h-2 w-1/2 rounded-sm bg-line" />
        <span className="absolute right-3 bottom-3 font-mono text-xs text-ink-faint">404</span>
      </div>
      <div className="flex flex-col gap-2">
        <h1 className="text-2xl font-semibold">Такой страницы нет</h1>
        <p className="text-ink-muted">
          Ссылка устарела или в адресе опечатка. Если это опубликованное портфолио, возможно, автор снял его с публикации.
        </p>
      </div>
      <div className="flex flex-wrap justify-center gap-2">
        <Link href="/" className={buttonVariants()}>
          На главную
        </Link>
        <Link href="/dashboard" className={buttonVariants({ variant: "secondary" })}>
          Мои резюме
        </Link>
      </div>
    </section>
  );
}
