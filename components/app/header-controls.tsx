"use client";

import * as React from "react";
import { Monitor, Moon, Sparkles, Sun } from "lucide-react";
import { useSettings, type AIProviderPreference, type ThemePreference } from "@/lib/store/settings";
import { Button, IconButton } from "@/components/ui/button";
import { Menu, MenuContent, MenuLabel, MenuRadioGroup, MenuRadioItem, MenuTrigger } from "@/components/ui/overlays";

const noop = () => () => {};
/** false during SSR/hydration, true on the client — avoids mismatches with persisted settings. */
function useMounted() {
  return React.useSyncExternalStore(
    noop,
    () => true,
    () => false,
  );
}

const themeIcon: Record<ThemePreference, React.ReactNode> = {
  light: <Sun />,
  dark: <Moon />,
  system: <Monitor />,
};

export function ThemeSwitch() {
  const { theme, setTheme } = useSettings();
  const mounted = useMounted();

  // Follow OS changes while "system" is selected
  React.useEffect(() => {
    if (theme !== "system") return;
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const on = () => setTheme("system");
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, [theme, setTheme]);

  return (
    <Menu>
      <MenuTrigger asChild>
        <IconButton label="Тема оформления" data-testid="theme-switch">
          {mounted ? themeIcon[theme] : <Monitor />}
        </IconButton>
      </MenuTrigger>
      <MenuContent>
        <MenuLabel>Тема оформления</MenuLabel>
        <MenuRadioGroup value={theme} onValueChange={(v) => setTheme(v as ThemePreference)}>
          <MenuRadioItem value="light">Светлая</MenuRadioItem>
          <MenuRadioItem value="dark">Тёмная</MenuRadioItem>
          <MenuRadioItem value="system" description="Как в настройках устройства">
            Системная
          </MenuRadioItem>
        </MenuRadioGroup>
      </MenuContent>
    </Menu>
  );
}

const providerLabel: Record<AIProviderPreference, string> = {
  auto: "AI: авто",
  gemini: "AI: Gemini",
  groq: "AI: Groq",
};

/** Provider preference. Requests start honouring it in Step 8 (server routes). */
export function ProviderSwitch() {
  const { aiProvider, setAIProvider } = useSettings();
  const mounted = useMounted();
  const value = mounted ? aiProvider : "auto";
  return (
    <Menu>
      <MenuTrigger asChild>
        <Button variant="ghost" size="sm" data-testid="provider-switch" aria-label={`Провайдер ${providerLabel[value]}`}>
          <Sparkles />
          <span className="hidden sm:inline">{providerLabel[value]}</span>
        </Button>
      </MenuTrigger>
      <MenuContent className="w-72">
        <MenuLabel>Кто отвечает на AI-запросы</MenuLabel>
        <MenuRadioGroup value={value} onValueChange={(v) => setAIProvider(v as AIProviderPreference)}>
          <MenuRadioItem value="auto" description="Gemini, а при сбое — Groq">
            Автоматически
          </MenuRadioItem>
          <MenuRadioItem value="gemini" description="Groq подключится, если Gemini недоступен">
            Gemini
          </MenuRadioItem>
          <MenuRadioItem value="groq" description="gpt-oss-120b; Gemini — запасной">
            Groq
          </MenuRadioItem>
        </MenuRadioGroup>
      </MenuContent>
    </Menu>
  );
}
