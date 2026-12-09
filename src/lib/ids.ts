import { randomInt } from "node:crypto";

const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // tanpa 0/O/1/I
export const shortCode = (len = 6) =>
  Array.from({ length: len }, () => ALPHABET[randomInt(ALPHABET.length)]).join("");

export function tempPassword() {
  return shortCode(4).toLowerCase() + "-" + shortCode(4);
}

/** nama.belakang, tambah angka jika bentrok. */
export function makeUsername(fullName: string, taken: Set<string>) {
  const parts = fullName.toLowerCase().normalize("NFD").replace(/[^a-z\s]/g, "").trim().split(/\s+/).filter(Boolean);
  const base = parts.length > 1 ? `${parts[0]}.${parts[parts.length - 1]}` : (parts[0] ?? "user");
  let candidate = base, n = 1;
  while (taken.has(candidate)) candidate = base + ++n;
  taken.add(candidate);
  return candidate;
}
