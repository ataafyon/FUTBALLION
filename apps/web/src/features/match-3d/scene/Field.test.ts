import { readFileSync } from "node:fs";
import ts from "typescript";
import { expect, it } from "vitest";

function sceneTags(file: string) {
  const path = new URL(file, import.meta.url);
  const source = ts.createSourceFile(file, readFileSync(path, "utf8"), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const tags: ts.JsxOpeningLikeElement[] = [];
  function visit(node: ts.Node) {
    if (ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) tags.push(node);
    ts.forEachChild(node, visit);
  }
  visit(source);
  return (name: string) => tags.filter((tag) => tag.tagName.getText(source) === name);
}

it("saha çizgilerini zeminin tek mesh'inde tutar", () => {
  const field = sceneTags("./Field.tsx");
  expect(field("FootballPitch")).toHaveLength(1);
  const planes = field("planeGeometry");
  expect(planes).toHaveLength(1);
  expect(planes[0]!.parent.getText()).toContain("position={[0.19, 1.35, 0]}"); // Köşe bayrağı.
  expect(field("ringGeometry")).toHaveLength(0);
  expect(field("circleGeometry")).toHaveLength(0);

  const pitch = sceneTags("../stadium/pitch/FootballPitch.tsx");
  expect(pitch("mesh")).toHaveLength(1);
  expect(pitch("planeGeometry")).toHaveLength(1);
});
