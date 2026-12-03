import { describe, expect, it } from "vitest";
import { isAdminDemoPath } from "./admin-demo-paths";

describe("isAdminDemoPath", () => {
  it("yönetici demo sayfalarını, sondaki eğik çizgiyle de tanır", () => {
    expect(isAdminDemoPath("/mac/3d-demo")).toBe(true);
    expect(isAdminDemoPath("/mac/3d-demo/figur/")).toBe(true);
    expect(isAdminDemoPath("/mac/izle")).toBe(true);
  });

  it("diğer sayfaları demo saymaz", () => {
    expect(isAdminDemoPath("/mac/canli")).toBe(false);
    expect(isAdminDemoPath("/mac/3d-demo/baska")).toBe(false);
    expect(isAdminDemoPath("/MAC/IZLE")).toBe(false);
    expect(isAdminDemoPath("/")).toBe(false);
  });
});
