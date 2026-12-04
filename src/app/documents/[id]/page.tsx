import { redirect } from "next/navigation";
import { DocumentEditor } from "@/components/DocumentEditor";
import { getCurrentUser } from "@/lib/session";

export default async function DocumentPage({ params }: PageProps<"/documents/[id]">) {
  if (!(await getCurrentUser())) redirect("/");
  const { id } = await params;
  return <DocumentEditor key={id} id={id} />;
}
