"use client";

import { use } from "react";
import { SiteEditor } from "@/components/site/site-editor";

export function SiteRoute({ params }: { params: Promise<{ projectId: string }> }) {
  const { projectId } = use(params);
  return <SiteEditor projectId={projectId} />;
}
