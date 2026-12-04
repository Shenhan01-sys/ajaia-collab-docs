import type { Metadata } from "next";

// An open document replaces this with its own title.
export const metadata: Metadata = { title: "Documents – Ajaia Docs" };

export default function DocumentsLayout({ children }: { children: React.ReactNode }) {
  return children;
}
