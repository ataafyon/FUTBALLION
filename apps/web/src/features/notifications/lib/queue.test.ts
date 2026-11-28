import { describe, expect, it } from "vitest";
import { addToast, MAX_TOASTS, removeToast, type Toast } from "./queue";

const t = (id: number, kind: Toast["kind"] = "info"): Toast => ({ id, kind, message: `Bildirim ${id}` });

describe("addToast", () => {
  it("yeni bildirimi sona ekler", () => {
    expect(addToast([t(1)], t(2)).map((x) => x.id)).toEqual([1, 2]);
  });

  it("en fazla 3 bildirim tutar, en eskiyi düşürür", () => {
    let queue: Toast[] = [];
    for (let id = 1; id <= 5; id++) queue = addToast(queue, t(id));
    expect(queue).toHaveLength(MAX_TOASTS);
    expect(queue.map((x) => x.id)).toEqual([3, 4, 5]);
  });

  it("girdi listesini değiştirmez", () => {
    const queue = [t(1), t(2), t(3)];
    addToast(queue, t(4));
    expect(queue.map((x) => x.id)).toEqual([1, 2, 3]);
  });

  it("farklı sınırla da çalışır", () => {
    expect(addToast([t(1), t(2)], t(3), 1).map((x) => x.id)).toEqual([3]);
  });
});

describe("removeToast", () => {
  it("verilen bildirimi kapatır, diğerlerinin sırası korunur", () => {
    expect(removeToast([t(1), t(2), t(3)], 2).map((x) => x.id)).toEqual([1, 3]);
  });

  it("olmayan id'de liste aynı kalır", () => {
    expect(removeToast([t(1)], 9).map((x) => x.id)).toEqual([1]);
  });
});
