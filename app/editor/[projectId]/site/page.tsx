import { Suspense } from "react";
import type { Metadata } from "next";
import { Skeleton } from "@/components/ui/feedback";
import { SiteRoute } from "./site-route";

export const metadata: Metadata = { title: "Сайт-портфолио", robots: { index: false } };

export default function SitePage({ params }: PageProps<"/editor/[projectId]/site">) {
  return (
    <Suspense fallback={<Skeleton className="mx-auto my-10 h-8 w-1/2" />}>
      <SiteRoute params={params} />
    </Suspense>
  );
}
