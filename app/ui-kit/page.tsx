import type { Metadata } from "next";
import { UIKit } from "./ui-kit";

export const metadata: Metadata = { title: "UI-кит", robots: { index: false } };

export default function UIKitPage() {
  return <UIKit />;
}
