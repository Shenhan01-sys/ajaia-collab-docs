import { redirect } from "next/navigation";
import { DocumentList } from "@/components/DocumentList";
import { getCurrentUser } from "@/lib/session";

export default async function DocumentsPage() {
  if (!(await getCurrentUser())) redirect("/");
  return <DocumentList />;
}
