import { describe, expect, it } from "vitest";
import { checkGrant, normalizeGrants } from "./rbac";
import { makeUsername } from "./ids";
import { addSchoolDays, loanDueAt } from "./calendar";

describe("core", () => {
  it("rbac: scoped grant needs scope", () => {
    const g = normalizeGrants("guru");
    expect(checkGrant(g, "loan.approve")).toBe(false);
    expect(checkGrant(g, "loan.approve", true)).toBe(true);
    expect(checkGrant(normalizeGrants("siswa"), "report.validate", true)).toBe(false);
  });
  it("username: collisions get a number", () => {
    const taken = new Set<string>();
    expect(makeUsername("Budi Santoso", taken)).toBe("budi.santoso");
    expect(makeUsername("Budi Santoso", taken)).toBe("budi.santoso2");
  });
  it("calendar: skips weekend/holiday, due 15:00", () => {
    const c = { schoolDays: [1, 2, 3, 4, 5], holidays: new Set(["2026-12-14"]) };
    expect(addSchoolDays(new Date(2026, 11, 11), 1, c).getDate()).toBe(15); // Jum -> (Sen libur) Sel
    expect(loanDueAt(new Date(2026, 11, 9, 8), 0, c).getHours()).toBe(15);
  });
});
