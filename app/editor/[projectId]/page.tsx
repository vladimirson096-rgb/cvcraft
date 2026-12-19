import { Suspense } from "react";
import type { Metadata } from "next";
import { Skeleton } from "@/components/ui/feedback";
import { EditorRoute } from "./editor-route";

export const metadata: Metadata = { title: "Редактор", robots: { index: false } };

export default function EditorPage({ params }: PageProps<"/editor/[projectId]">) {
  return (
    <Suspense fallback={<Skeleton className="mx-auto my-10 h-8 w-1/2" />}>
      <EditorRoute params={params} />
    </Suspense>
  );
}
