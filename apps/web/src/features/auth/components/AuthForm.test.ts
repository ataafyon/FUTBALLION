import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { AuthForm } from "./AuthForm";

vi.mock("next/navigation", () => ({ useRouter: () => ({}) }));
vi.mock("../lib/actions", () => ({ signIn: vi.fn(), signUp: vi.fn() }));

describe("üyelik formu", () => {
  it.each(["signIn", "signUp"] as const)("%s formunda iç e-posta gösterilmez", (mode) => {
    const html = renderToStaticMarkup(createElement(AuthForm, { mode }));
    expect(html).toContain('name="username"');
    expect(html).toContain('name="password"');
    expect(html).not.toContain('name="email"');
    expect(html).not.toContain("uye.futballion.invalid");
    expect(html.includes('name="confirmPassword"')).toBe(mode === "signUp");
  });
});
