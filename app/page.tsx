import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/session";

export const dynamic = "force-dynamic";

// Managers land on the management overview; crew land on their personal day.
export default async function Home() {
  const user = await getCurrentUser();
  redirect(user?.isManager ? "/manage" : "/me");
}
