const adminDemoPaths = new Set(["/mac/3d-demo", "/mac/3d-demo/figur", "/mac/izle"]);

export function isAdminDemoPath(path: string) {
  return adminDemoPaths.has(path.replace(/\/$/, ""));
}
