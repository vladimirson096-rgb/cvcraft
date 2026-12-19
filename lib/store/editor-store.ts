"use client";

import { create, useStore } from "zustand";
import { temporal } from "zundo";
import { produce, type Draft } from "immer";
import type { TemporalState } from "zundo";
import type { Resume } from "@/lib/schema/resume";
import { addSnapshot, db } from "@/lib/db/local";

// Editor state for the open resume (SPEC §4.1).
// History: zundo, 100 steps. Changes that share a `group` key (one slider drag, typing in one field)
// and follow each other within 600 ms are merged into one step; anything else is its own step.

export type SaveStatus = "idle" | "saving" | "saved" | "error";

type EditorState = {
  resume: Resume | null;
  /** Replace the whole resume without touching history (initial load). */
  load: (resume: Resume) => void;
  /** Immer-style update; recorded in history. Pass `group` (e.g. "theme.baseSize") to merge a burst. */
  update: (recipe: (draft: Draft<Resume>) => void, opts?: { group?: string }) => void;
};

const GROUP_MS = 600;

// Grouping state shared between `update` (sets the key) and zundo's handleSet (reads it).
const burst = { pendingGroup: undefined as string | undefined, lastGroup: undefined as string | undefined, lastAt: 0 };
function resetBurst() {
  burst.lastGroup = undefined;
  burst.lastAt = 0;
}

export const useEditor = create<EditorState>()(
  temporal(
    (set) => ({
      resume: null,
      load: (resume) => set({ resume }),
      update: (recipe, opts) => {
        burst.pendingGroup = opts?.group;
        set((s) => {
          if (!s.resume) return s;
          const next = produce(s.resume, recipe);
          return next === s.resume ? s : { resume: { ...next, updatedAt: Date.now() } };
        });
        burst.pendingGroup = undefined;
      },
    }),
    {
      limit: 100,
      partialize: (s) => ({ resume: s.resume }),
      equality: (a, b) => a.resume === b.resume,
      // Leading-edge grouping: record the state from before a burst, skip the rest of that burst.
      handleSet: (handleSet) => (pastState, replace, currentState, delta) => {
        const now = Date.now();
        const group = burst.pendingGroup;
        const sameBurst = group !== undefined && group === burst.lastGroup && now - burst.lastAt < GROUP_MS;
        burst.lastGroup = group;
        burst.lastAt = now;
        if (!sameBurst) (handleSet as (...args: unknown[]) => void)(pastState, replace, currentState, delta);
      },
    },
  ),
);

/** Reactive access to history state; selectors should return primitives (e.g. `s.pastStates.length > 0`). */
export function useHistory<T>(selector: (s: TemporalState<{ resume: Resume | null }>) => T) {
  return useStore(useEditor.temporal, selector);
}

export function undo() {
  useEditor.temporal.getState().undo();
}
export function redo() {
  useEditor.temporal.getState().redo();
}

/** Open a resume in the editor and start a clean history. */
export function openResume(resume: Resume) {
  useEditor.getState().load(resume);
  useEditor.temporal.getState().clear();
  resetBurst();
}

/* --------------------------------- Autosave -------------------------------- */

type SaveState = { status: SaveStatus; savedAt?: number };
export const useSaveStatus = create<SaveState>(() => ({ status: "idle" }));

const SAVE_DEBOUNCE_MS = 800;
const AUTO_SNAPSHOT_MS = 5 * 60_000;

/**
 * Persist the resume to IndexedDB after changes settle. Returns a cleanup that
 * flushes a pending save (route change, tab close).
 */
export function startAutosave(projectId: string) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let pending: Resume | null = null;
  let lastSnapshotAt = Date.now();

  const flush = async () => {
    clearTimeout(timer);
    const resume = pending;
    pending = null;
    if (!resume) return;
    try {
      await db.transaction("rw", db.resumes, db.projects, async () => {
        await db.resumes.put(resume);
        await db.projects.update(projectId, { updatedAt: resume.updatedAt });
      });
      if (!pending) useSaveStatus.setState({ status: "saved", savedAt: Date.now() });
      if (Date.now() - lastSnapshotAt > AUTO_SNAPSHOT_MS) {
        lastSnapshotAt = Date.now();
        await addSnapshot(resume, "auto");
      }
    } catch {
      useSaveStatus.setState({ status: "error" });
    }
  };

  const unsub = useEditor.subscribe((s, prev) => {
    if (!s.resume || s.resume === prev.resume || !prev.resume) return;
    pending = s.resume;
    useSaveStatus.setState({ status: "saving" });
    clearTimeout(timer);
    timer = setTimeout(flush, SAVE_DEBOUNCE_MS);
  });

  const onHide = () => {
    if (document.visibilityState === "hidden") void flush();
  };
  window.addEventListener("pagehide", flush);
  document.addEventListener("visibilitychange", onHide);
  useSaveStatus.setState({ status: "idle", savedAt: undefined });

  return () => {
    unsub();
    window.removeEventListener("pagehide", flush);
    document.removeEventListener("visibilitychange", onHide);
    void flush();
  };
}
