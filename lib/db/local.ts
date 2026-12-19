"use client";

import Dexie, { type EntityTable } from "dexie";
import { nanoid } from "nanoid";
import { DEFAULT_THEME, SECTION_TITLES, type Resume, type SectionType } from "@/lib/schema/resume";
import { demoResume } from "@/lib/demo/resume";
import type { Site } from "@/lib/schema/site";
import type { Vacancy } from "@/lib/schema/vacancy";

// Local-first storage (SPEC §3.2).

export type Project = {
  id: string;
  name: string;
  createdAt: number;
  updatedAt: number;
  activeResumeId: string;
};

export type Snapshot = { id: string; resumeId: string; projectId: string; createdAt: number; kind: "auto" | "manual" | "ai-apply"; label?: string; data: Resume };
export type Asset = { id: string; projectId: string; blob: Blob; mime: string; width: number; height: number };

class CVcraftDB extends Dexie {
  projects!: EntityTable<Project, "id">;
  resumes!: EntityTable<Resume, "id">;
  vacancies!: EntityTable<Vacancy, "id">;
  snapshots!: EntityTable<Snapshot, "id">;
  assets!: EntityTable<Asset, "id">;
  sites!: EntityTable<Site, "id">;

  constructor() {
    super("cvcraft");
    this.version(1).stores({
      projects: "id, updatedAt",
      resumes: "id, projectId, updatedAt",
    });
    this.version(2).stores({
      vacancies: "id, projectId, createdAt",
      snapshots: "id, resumeId, projectId, createdAt",
      assets: "id, projectId",
      sites: "id, projectId",
    });
  }
}

const ALL_TABLES = () => [db.projects, db.resumes, db.vacancies, db.snapshots, db.assets, db.sites];

export const db = new CVcraftDB();

const BASE_SECTIONS: SectionType[] = ["experience", "education", "skills", "languages"];

export function emptyResume(projectId: string): Resume {
  return {
    id: nanoid(),
    projectId,
    name: "Основная версия",
    locale: "ru",
    personal: { fullName: "", title: "", links: [] },
    summary: "",
    sections: BASE_SECTIONS.map((type) => ({ id: nanoid(), type, title: SECTION_TITLES[type], hidden: false, items: [] }) as Resume["sections"][number]),
    theme: DEFAULT_THEME,
    templateId: "classic",
    updatedAt: Date.now(),
  };
}

/** Create a project with one resume version. Returns the project id. */
export async function createProject(opts: { name?: string; fromDemo?: boolean } = {}): Promise<string> {
  const now = Date.now();
  const projectId = nanoid();
  const resume = opts.fromDemo ? { ...structuredClone(demoResume), id: nanoid(), projectId, updatedAt: now } : emptyResume(projectId);
  const name = opts.name ?? (opts.fromDemo ? `${resume.personal.title} — пример` : "Новое резюме");
  await db.transaction("rw", db.projects, db.resumes, async () => {
    await db.resumes.add(resume);
    await db.projects.add({ id: projectId, name, createdAt: now, updatedAt: now, activeResumeId: resume.id });
  });
  return projectId;
}

export async function renameProject(id: string, name: string) {
  const clean = name.trim().slice(0, 120);
  if (!clean) return;
  await db.projects.update(id, { name: clean, updatedAt: Date.now() });
}

/** Copies the project with all its resume versions. */
export async function duplicateProject(id: string): Promise<string | undefined> {
  return db.transaction("rw", ALL_TABLES(), async () => {
    const project = await db.projects.get(id);
    if (!project) return undefined;
    const now = Date.now();
    const newId = nanoid();
    const resumes = await db.resumes.where("projectId").equals(id).toArray();
    const idMap = new Map<string, string>();
    const copies = resumes.map((r) => {
      const copyId = nanoid();
      idMap.set(r.id, copyId);
      return { ...structuredClone(r), id: copyId, projectId: newId, updatedAt: now };
    });
    // assets are shared by id inside a project → copy them and keep the same ids under the new project
    const assets = await db.assets.where("projectId").equals(id).toArray();
    const assetMap = new Map(assets.map((a) => [a.id, nanoid()]));
    await db.assets.bulkAdd(assets.map((a) => ({ ...a, id: assetMap.get(a.id)!, projectId: newId })));
    for (const c of copies) {
      if (c.personal.photo) c.personal.photo = { ...c.personal.photo, assetId: assetMap.get(c.personal.photo.assetId) ?? c.personal.photo.assetId };
    }
    await db.resumes.bulkAdd(copies);
    await db.projects.add({
      id: newId,
      name: `${project.name} (копия)`,
      createdAt: now,
      updatedAt: now,
      activeResumeId: idMap.get(project.activeResumeId) ?? copies[0]?.id ?? "",
    });
    return newId;
  });
}

/** Deletes the project; returns what was removed so the UI can offer «Вернуть». */
export type ProjectBackup = {
  project: Project;
  resumes: Resume[];
  assets: Asset[];
  vacancies: Vacancy[];
  snapshots: Snapshot[];
  sites: Site[];
};

async function collect(id: string): Promise<ProjectBackup | undefined> {
  const project = await db.projects.get(id);
  if (!project) return undefined;
  const by = <T>(t: { where: (k: string) => { equals: (v: string) => { toArray: () => Promise<T[]> } } }) => t.where("projectId").equals(id).toArray();
  return {
    project,
    resumes: await by<Resume>(db.resumes),
    assets: await by<Asset>(db.assets),
    vacancies: await by<Vacancy>(db.vacancies),
    snapshots: await by<Snapshot>(db.snapshots),
    sites: await by<Site>(db.sites),
  };
}

/** Deletes the project and everything in it; returns what was removed so the UI can offer «Вернуть». */
export async function deleteProject(id: string) {
  return db.transaction("rw", ALL_TABLES(), async () => {
    const backup = await collect(id);
    for (const t of [db.resumes, db.assets, db.vacancies, db.snapshots, db.sites]) await t.where("projectId").equals(id).delete();
    await db.projects.delete(id);
    return backup;
  });
}

export async function restoreProject(backup: ProjectBackup) {
  await db.transaction("rw", ALL_TABLES(), async () => {
    await db.resumes.bulkPut(backup.resumes);
    await db.assets.bulkPut(backup.assets ?? []);
    await db.vacancies.bulkPut(backup.vacancies ?? []);
    await db.snapshots.bulkPut(backup.snapshots ?? []);
    await db.sites.bulkPut(backup.sites ?? []);
    await db.projects.put(backup.project);
  });
}

/* ------------------------------ JSON export/import ------------------------------ */

const blobToDataUrl = (b: Blob) =>
  new Promise<string>((res, rej) => {
    const r = new FileReader();
    r.onload = () => res(r.result as string);
    r.onerror = () => rej(r.error);
    r.readAsDataURL(b);
  });

/** Whole project as a portable JSON file (images inlined as data URLs). */
export async function exportProjectJson(id: string): Promise<Blob | undefined> {
  const backup = await collect(id);
  if (!backup) return undefined;
  const assets = await Promise.all(backup.assets.map(async ({ blob, ...a }) => ({ ...a, dataUrl: await blobToDataUrl(blob) })));
  const payload = { format: "cvcraft-project", version: 1, exportedAt: new Date().toISOString(), ...backup, assets };
  return new Blob([JSON.stringify(payload)], { type: "application/json" });
}

/** Imports a project exported by exportProjectJson as a new project (fresh ids). */
export async function importProjectJson(text: string): Promise<string> {
  const data = JSON.parse(text);
  if (data?.format !== "cvcraft-project" || !data.project || !Array.isArray(data.resumes)) throw new Error("not-a-project");
  const projectId = nanoid();
  const remap = new Map<string, string>();
  const fresh = (old: string) => {
    if (!remap.has(old)) remap.set(old, nanoid());
    return remap.get(old)!;
  };
  const now = Date.now();
  const resumes: Resume[] = data.resumes.map((r: Resume) => {
    const copy = { ...r, id: fresh(r.id), projectId };
    if (copy.personal?.photo) copy.personal = { ...copy.personal, photo: { ...copy.personal.photo, assetId: fresh(copy.personal.photo.assetId) } };
    return copy;
  });
  const assets: Asset[] = await Promise.all(
    (data.assets ?? []).map(async (a: Asset & { dataUrl: string }) => {
      const blob = await (await fetch(a.dataUrl)).blob();
      return { id: fresh(a.id), projectId, blob, mime: a.mime, width: a.width, height: a.height };
    }),
  );
  await db.transaction("rw", ALL_TABLES(), async () => {
    await db.resumes.bulkAdd(resumes);
    await db.assets.bulkAdd(assets);
    await db.projects.add({
      id: projectId,
      name: String(data.project.name ?? "Импортированный проект"),
      createdAt: now,
      updatedAt: now,
      activeResumeId: remap.get(data.project.activeResumeId) ?? resumes[0]?.id ?? "",
    });
  });
  return projectId;
}

/* ---------------------------------- Versions ---------------------------------- */

/** New resume version inside the project, copied from an existing one. */
export async function createVersion(projectId: string, fromResumeId: string, name: string): Promise<string> {
  const src = await db.resumes.get(fromResumeId);
  if (!src) throw new Error("no-source");
  const id = nanoid();
  await db.transaction("rw", db.resumes, db.projects, async () => {
    await db.resumes.add({ ...structuredClone(src), id, name, updatedAt: Date.now() });
    await db.projects.update(projectId, { activeResumeId: id, updatedAt: Date.now() });
  });
  return id;
}

export async function deleteVersion(projectId: string, resumeId: string) {
  await db.transaction("rw", db.resumes, db.projects, db.snapshots, async () => {
    const all = await db.resumes.where("projectId").equals(projectId).toArray();
    if (all.length <= 1) throw new Error("last-version");
    await db.resumes.delete(resumeId);
    await db.snapshots.where("resumeId").equals(resumeId).delete();
    const p = await db.projects.get(projectId);
    if (p?.activeResumeId === resumeId) await db.projects.update(projectId, { activeResumeId: all.find((r) => r.id !== resumeId)!.id });
  });
}

/* --------------------------------- Snapshots ---------------------------------- */

const SNAPSHOT_LIMIT = 50;

export async function addSnapshot(resume: Resume, kind: Snapshot["kind"], label?: string) {
  await db.snapshots.add({ id: nanoid(), resumeId: resume.id, projectId: resume.projectId, createdAt: Date.now(), kind, label, data: structuredClone(resume) });
  const all = await db.snapshots.where("resumeId").equals(resume.id).sortBy("createdAt");
  if (all.length > SNAPSHOT_LIMIT) await db.snapshots.bulkDelete(all.slice(0, all.length - SNAPSHOT_LIMIT).map((s) => s.id));
}

/* ----------------------------------- Assets ----------------------------------- */

export async function putAsset(projectId: string, blob: Blob, width: number, height: number) {
  const id = nanoid();
  await db.assets.add({ id, projectId, blob, mime: blob.type, width, height });
  return id;
}

/** Store a modified copy of a resume as a new active version (translation, vacancy adaptation). */
export async function saveAsNewVersion(resume: Resume, name: string): Promise<string> {
  const id = nanoid();
  const now = Date.now();
  await db.transaction("rw", db.resumes, db.projects, async () => {
    await db.resumes.add({ ...structuredClone(resume), id, name, updatedAt: now });
    await db.projects.update(resume.projectId, { activeResumeId: id, updatedAt: now });
  });
  return id;
}

/** New project from a ready resume (import). */
export async function createProjectFromResume(resume: Resume, name: string): Promise<string> {
  const now = Date.now();
  await db.transaction("rw", db.projects, db.resumes, async () => {
    await db.resumes.add({ ...resume, updatedAt: now });
    await db.projects.add({ id: resume.projectId, name, createdAt: now, updatedAt: now, activeResumeId: resume.id });
  });
  return resume.projectId;
}
