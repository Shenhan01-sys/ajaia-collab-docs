import { redirect } from "next/navigation";
import { UserPicker } from "@/components/UserPicker";
import { getCurrentUser } from "@/lib/session";

export default async function Home() {
  if (await getCurrentUser()) redirect("/documents");
  return (
    <div className="px-4">
      <UserPicker />
    </div>
  );
}
