import { notFound } from "next/navigation";
import { PreviewApp } from "./PreviewApp";

/** Vista de ejemplo sin Supabase, solo con NEXT_PUBLIC_PREVIEW=1 (desarrollo y revisión visual). */
export default function PreviewPage() {
  if (process.env.NEXT_PUBLIC_PREVIEW !== "1") notFound();
  return <PreviewApp />;
}
