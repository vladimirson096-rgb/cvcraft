"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";

export type AIProviderPreference = "auto" | "gemini" | "groq";
export type ThemePreference = "light" | "dark" | "system";

type SettingsState = {
  aiProvider: AIProviderPreference;
  theme: ThemePreference;
  setAIProvider: (p: AIProviderPreference) => void;
  setTheme: (t: ThemePreference) => void;
};

/** UI settings kept in the browser (Step 6 moves projects to IndexedDB; settings stay here). */
export const useSettings = create<SettingsState>()(
  persist(
    (set) => ({
      aiProvider: "auto",
      theme: "system",
      setAIProvider: (aiProvider) => set({ aiProvider }),
      setTheme: (theme) => {
        set({ theme });
        applyTheme(theme);
      },
    }),
    { name: "cvcraft:settings", version: 1 },
  ),
);

export function resolveTheme(theme: ThemePreference): "light" | "dark" {
  if (theme !== "system") return theme;
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

export function applyTheme(theme: ThemePreference) {
  document.documentElement.dataset.theme = resolveTheme(theme);
}

