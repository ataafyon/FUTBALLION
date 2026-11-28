import { expect, it } from "vitest";
import { toRemoteProfile } from "./remote-profile";

it("veritabanındaki menajer adını değiştirmeden ekran modeline aktarır", () => {
  expect(toRemoteProfile({ display_name: "Işık  Yılmaz" })).toEqual({ displayName: "Işık  Yılmaz" });
});
