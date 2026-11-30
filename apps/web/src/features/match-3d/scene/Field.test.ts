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
  expect(field("planeGeometry")).toHaveLength(0);
  expect(field("ringGeometry")).toHaveLength(0);
  expect(field("circleGeometry")).toHaveLength(0);

  const pitch = sceneTags("../stadium/pitch/FootballPitch.tsx");
  expect(pitch("mesh")).toHaveLength(1);
  expect(pitch("planeGeometry")).toHaveLength(1);
});
