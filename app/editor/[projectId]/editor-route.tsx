"use client";

import { use } from "react";
import { EditorShell } from "@/components/editor/editor-shell";

export function EditorRoute({ params }: { params: Promise<{ projectId: string }> }) {
  const { projectId } = use(params);
  return <EditorShell projectId={projectId} />;
}
