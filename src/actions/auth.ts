"use server";
import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { users } from "@/db/schema";
import { auth } from "@/lib/auth";
import { getUser } from "@/lib/session";

export type FormState = { error?: string } | undefined;

export async function changePasswordAction(_: FormState, fd: FormData): Promise<FormState> {
  const user = await getUser();
  if (!user) redirect("/login");
  const p = z.object({ current: z.string().min(1), next: z.string().min(8, "Minimal 8 karakter"), again: z.string() })
    .safeParse(Object.fromEntries(fd));
  if (!p.success) return { error: p.error.issues[0].message };
  if (p.data.next !== p.data.again) return { error: "Konfirmasi password tidak sama" };
  try {
    await auth.api.changePassword({
      headers: await headers(),
      body: { currentPassword: p.data.current, newPassword: p.data.next, revokeOtherSessions: true },
    });
  } catch {
    return { error: "Password saat ini salah" };
  }
  await db.update(users).set({ mustChangePassword: false }).where(eq(users.id, user.id));
  redirect("/");
}

export type SettingsState = { error?: string; ok?: string } | undefined;

export async function updateProfileAction(_: SettingsState, fd: FormData): Promise<SettingsState> {
  const user = await getUser();
  if (!user) redirect("/login");
  const name = String(fd.get("name") ?? "").trim().replace(/\s+/g, " ");
  if (name.length < 2 || name.length > 80) return { error: "Nama 2–80 karakter" };
  await db.update(users).set({ name, updatedAt: new Date() }).where(eq(users.id, user.id));
  revalidatePath("/", "layout");
  return { ok: "Profil disimpan" };
}

/** Ganti password sukarela dari Pengaturan (tanpa redirect). Sesi lain dicabut. */
export async function changePasswordSettingsAction(_: SettingsState, fd: FormData): Promise<SettingsState> {
  const user = await getUser();
  if (!user) redirect("/login");
  const p = z.object({ current: z.string().min(1, "Isi password saat ini"), next: z.string().min(8, "Password baru minimal 8 karakter"), again: z.string() }).safeParse(Object.fromEntries(fd));
  if (!p.success) return { error: p.error.issues[0].message };
  if (p.data.next !== p.data.again) return { error: "Konfirmasi password tidak sama" };
  if (p.data.next === p.data.current) return { error: "Password baru harus berbeda" };
  try {
    await auth.api.changePassword({ headers: await headers(), body: { currentPassword: p.data.current, newPassword: p.data.next, revokeOtherSessions: true } });
  } catch {
    return { error: "Password saat ini salah" };
  }
  await db.update(users).set({ mustChangePassword: false }).where(eq(users.id, user.id));
  return { ok: "Password diganti. Perangkat lain dikeluarkan." };
}

export async function changeUsernameAction(_: SettingsState, fd: FormData): Promise<SettingsState> {
  const user = await getUser();
  if (!user) redirect("/login");
  if (user.usernameChanged) return { error: "Username hanya boleh diganti satu kali" };
  const name = String(fd.get("username") ?? "").toLowerCase().trim();
  if (!/^[a-z0-9._]{3,30}$/.test(name)) return { error: "3–30 karakter: huruf kecil, angka, titik, garis bawah" };
  const [dupe] = await db.select({ id: users.id }).from(users).where(eq(users.username, name));
  if (dupe) return { error: "Username sudah dipakai" };
  await db.update(users).set({ username: name, displayUsername: name, usernameChanged: true }).where(eq(users.id, user.id));
  revalidatePath("/", "layout");
  return { ok: "Username diganti (tidak bisa diganti lagi)" };
}

export async function signOutAction() {
  await auth.api.signOut({ headers: await headers() });
  redirect("/login");
}
