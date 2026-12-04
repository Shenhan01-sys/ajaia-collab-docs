import { describe, it, expect } from "vitest";
import { canRead, canEdit, canManage } from "@/lib/permissions";
import type { Role } from "@/lib/types";

describe("permissions", () => {
  it.each<[Role | null, boolean, boolean, boolean]>([
    ["owner", true, true, true], ["editor", true, true, false],
    ["viewer", true, false, false], [null, false, false, false],
  ])("checks %s", (role, read, edit, manage) => {
    expect([canRead(role), canEdit(role), canManage(role)]).toEqual([read, edit, manage]);
  });
});
