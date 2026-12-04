import Link from "next/link";

export default function NotFound() {
  return (
    <div className="mx-auto mt-16 max-w-md px-4 text-center">
      <h1 className="text-xl font-semibold">Page not found</h1>
      <p className="mt-2 text-sm text-zinc-600">The page you asked for does not exist.</p>
      <Link href="/documents" className="mt-4 inline-block text-blue-700 underline">
        Back to documents
      </Link>
    </div>
  );
}
