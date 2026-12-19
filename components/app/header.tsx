import Link from "next/link";
import { ProviderSwitch, ThemeSwitch } from "./header-controls";
import { Logo } from "./logo";

const nav: { href: string; label: string; desktopOnly?: boolean }[] = [
  { href: "/dashboard", label: "Мои резюме" },
  { href: "/ui-kit", label: "UI-кит", desktopOnly: true },
];

export function AppHeader() {
  return (
    <header className="sticky top-0 z-40 border-b border-line bg-desk/85 backdrop-blur-md">
      <div className="mx-auto flex h-14 max-w-[1440px] items-center gap-2 px-4 sm:px-6">
        <Link href="/" className="mr-1 flex shrink-0 items-center gap-2 rounded-control" aria-label="CVcraft — на главную">
          <Logo />
        </Link>
        <nav aria-label="Основная навигация" className="flex items-center gap-1">
          {nav.map((n) => (
            <Link
              key={n.href}
              href={n.href}
              className={`rounded-control px-2.5 py-1.5 text-sm font-medium whitespace-nowrap text-ink-soft hover:bg-desk-deep hover:text-ink sm:px-3 ${n.desktopOnly ? "hidden md:inline-flex" : ""}`}
            >
              {n.label}
            </Link>
          ))}
        </nav>
        <div className="ml-auto flex items-center gap-1">
          <ProviderSwitch />
          <ThemeSwitch />
        </div>
      </div>
    </header>
  );
}
