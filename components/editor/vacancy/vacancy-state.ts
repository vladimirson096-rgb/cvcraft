"use client";

import { create } from "zustand";
import type { VacancyAnalysis } from "@/lib/schema/vacancy";

/** Vacancy being worked on in the editor (persisted to IndexedDB by the vacancy panel). */
export const useVacancyDraft = create<{
  vacancyId?: string;
  text: string;
  analysis?: VacancyAnalysis;
  highlight: boolean;
  /** requirement hovered in the panel → its fragments get emphasised on the sheet */
  activeReq?: string;
}>(() => ({ text: "", highlight: true }));
