"use server";

import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { UID_COOKIE } from "@/lib/session";

export async function setCurrentUser(id: string) {
  cookies().set(UID_COOKIE, id, { path: "/", sameSite: "lax" });
  revalidatePath("/", "layout");
}
