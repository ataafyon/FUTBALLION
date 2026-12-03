// Resolve a conflicted package.json during "git merge origin/main":
// take main's version (stage 3, "theirs") and add every dependency/devDependency/script key from the
// branch (stage 2, "ours") that main lacks. Dependency maps are sorted alphabetically.
// Usage: node merge-package-json.js <path/to/package.json>
const { execFileSync } = require("node:child_process");
const fs = require("node:fs");

const file = process.argv[2];
const show = (stage) => JSON.parse(execFileSync("git", ["show", `:${stage}:${file}`], { encoding: "utf8" }));
const ours = show(2);
const theirs = show(3);
const out = { ...theirs };
for (const key of ["dependencies", "devDependencies", "peerDependencies", "scripts"]) {
  if (!ours[key] && !theirs[key]) continue;
  const merged = { ...(ours[key] || {}), ...(theirs[key] || {}) };
  out[key] = key === "scripts" ? merged : Object.fromEntries(Object.entries(merged).sort(([a], [b]) => a.localeCompare(b)));
}
fs.writeFileSync(file, JSON.stringify(out, null, 2) + "\n");
console.log("merged", file);
