import { expect, it } from "vitest";
import { accountLogin, toRemoteProfile } from "./remote-profile";

it("veritabanındaki menajer adını değiştirmeden ekran modeline aktarır", () => {
  expect(toRemoteProfile({ display_name: "Işık  Yılmaz" })).toEqual({ displayName: "Işık  Yılmaz" });
});

it("kullanıcı adıyla açılan hesapta iç adresi değil kullanıcı adını gösterir", () => {
  expect(accountLogin("ada_7@uye.futballion.invalid")).toEqual({ label: "Kullanıcı adı", value: "ada_7" });
});

it("gerçek e-postalı eski hesapta e-postayı gösterir", () => {
  expect(accountLogin("eski@example.com")).toEqual({ label: "E-posta", value: "eski@example.com" });
  expect(accountLogin(null)).toEqual({ label: "E-posta", value: "E-posta adresi yok" });
});
