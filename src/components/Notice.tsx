import Link from "next/link";
import { Logo } from "./Logo";
import { button } from "./ui";

/** Full-page message used for missing pages and documents without access. */
export function Notice({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="mx-auto mt-16 max-w-md px-4">
      <div className="rounded-lg border border-zinc-200 bg-white p-6 text-center shadow-sm">
        <Logo className="mx-auto mb-3 h-10 w-10" />
        <h1 className="text-lg font-semibold">{title}</h1>
        <div className="mt-2 space-y-1 text-sm text-zinc-600">{children}</div>
        <Link href="/documents" className={`${button.primary} mt-4 inline-block`}>
          Back to documents
        </Link>
      </div>
    </div>
  );
}
