// Dot paths into a resume: "personal.fullName", "sections.2.items.0.duties.1".
// Used by the form (input ids), inline editing on the sheet and vacancy highlights.

export function getAt(obj: unknown, path: string): unknown {
  return path.split(".").reduce<unknown>((o, k) => (o == null ? undefined : (o as Record<string, unknown>)[k]), obj);
}

export function setAt(obj: object, path: string, value: unknown) {
  const keys = path.split(".");
  let o = obj as Record<string, unknown>;
  for (let i = 0; i < keys.length - 1; i++) {
    const k = keys[i];
    if (o[k] == null) o[k] = /^\d+$/.test(keys[i + 1]) ? [] : {};
    o = o[k] as Record<string, unknown>;
  }
  o[keys[keys.length - 1]] = value;
}

/** DOM id of the form field bound to a path. */
export const fieldId = (path: string) => `f-${path.replace(/\./g, "-")}`;
