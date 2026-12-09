import "server-only";
import { unstable_cache as cache, updateTag } from "next/cache";
import { asc } from "drizzle-orm";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { badges, classrooms, locations, pointRules, reportCategories, roles } from "@/db/schema";

/**
 * Data referensi yang jarang berubah dan dibaca hampir di tiap halaman (dropdown kelas/lokasi/kategori, peran, badge, aturan poin).
 * Disimpan di Data Cache Next dengan tag per-sekolah; setiap penulisan memanggil `bustRef()` (read-your-writes).
 * `revalidate` 1 jam hanya jaring pengaman bila ada penulisan yang terlewat. Jangan menyimpan data per-pengguna di sini.
 * Kolom hanya tipe JSON-safe (tanpa Date) karena nilai di-serialisasi.
 */
const TTL = 3600;
const mk = <T,>(name: string, scope: string, fn: () => Promise<T>) => cache(fn, ["ref", name, scope], { tags: [`ref:${name}:${scope}`], revalidate: TTL })();

export const getClassrooms = (schoolId: string) => mk("classrooms", schoolId, () => db.select().from(classrooms).where(eq(classrooms.schoolId, schoolId)).orderBy(asc(classrooms.grade), asc(classrooms.name)));
export const getLocations = (schoolId: string) => mk("locations", schoolId, () => db.select().from(locations).where(eq(locations.schoolId, schoolId)).orderBy(asc(locations.name)));
export const getCategories = (schoolId: string) => mk("categories", schoolId, () => db.select().from(reportCategories).where(eq(reportCategories.schoolId, schoolId)));
export const getRoles = () => mk("roles", "all", () => db.select().from(roles).orderBy(asc(roles.name)));
export const getBadges = () => mk("badges", "all", () => db.select().from(badges));
export const getPointRules = () => mk("rules", "all", () => db.select().from(pointRules));

/** Panggil dari server action setelah menulis kelas/lokasi/kategori/peran/badge/aturan poin. */
export function bustRef(schoolId: string) {
  for (const n of ["classrooms", "locations", "categories"]) updateTag(`ref:${n}:${schoolId}`);
  for (const n of ["roles", "badges", "rules"]) updateTag(`ref:${n}:all`);
}
