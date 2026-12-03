export const matchUuid = /^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i;

export function matchSharePath(id: string, goal?: number) {
  if (!matchUuid.test(id)) return null;
  return goal === undefined ? `/paylas/mac/${id}` : `/paylas/gol/${id}/${goal}`;
}

export function reportMatchId(path: string | null) {
  return path?.match(/^\/mac\/([^/]+)\/canli\/?$/)?.[1] ?? "";
}
