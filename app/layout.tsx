import type { Metadata, Viewport } from "next";
import "./globals.css";
import { themeBootScript } from "@/lib/theme-script";
import { AppHeader } from "@/components/app/header";
import { Toaster } from "@/components/ui/feedback";
import { TooltipProvider } from "@/components/ui/overlays";

export const metadata: Metadata = {
  title: { default: "CVcraft — резюме A4 и сайт-портфолио", template: "%s — CVcraft" },
  description: "Соберите резюме формата A4 с живым предпросмотром, сверьте его с вакансией и опубликуйте сайт-портфолио. Без регистрации.",
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#e9ecef" },
    { media: "(prefers-color-scheme: dark)", color: "#15181d" },
  ],
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="ru" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeBootScript }} />
        {/* interface font, Cyrillic subset — needed for the first paint */}
        <link rel="preload" href="/fonts/golos-text/golos-text-cyrillic-wght-normal.woff2" as="font" type="font/woff2" crossOrigin="anonymous" />
      </head>
      <body className="flex min-h-dvh flex-col antialiased">
        <TooltipProvider>
          <a
            href="#main"
            className="sr-only z-50 rounded-control bg-pen px-3 py-2 text-pen-ink focus:not-sr-only focus:fixed focus:top-2 focus:left-2"
          >
            Перейти к содержимому
          </a>
          <AppHeader />
          <main id="main" className="flex flex-1 flex-col">
            {children}
          </main>
          <Toaster />
        </TooltipProvider>
      </body>
    </html>
  );
}
