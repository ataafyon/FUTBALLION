import { afterEach, expect, it, vi } from "vitest";
import { characterClips } from "./animation-clips";
import { exportCharacterGlb } from "./export";
import { defaults } from "./preview/configuration";

class BlobReader {
  result: ArrayBuffer | null = null;
  onloadend?: () => void;

  readAsArrayBuffer(blob: Blob) {
    void blob.arrayBuffer().then((buffer) => {
      this.result = buffer;
      this.onloadend?.();
    });
  }
}

afterEach(() => vi.unstubAllGlobals());

it("Node ortamında kemikli, animasyonlu ve zeminden başlayan bir GLB üretir", async () => {
  vi.stubGlobal("FileReader", BlobReader);
  const data = await exportCharacterGlb(defaults, 2);
  const header = new DataView(data);
  expect(header.getUint32(0, true)).toBe(0x46546c67);
  expect(header.getUint32(4, true)).toBe(2);
  expect(header.getUint32(8, true)).toBe(data.byteLength);
  expect(header.getUint32(16, true)).toBe(0x4e4f534a);
  const gltf = JSON.parse(new TextDecoder().decode(new Uint8Array(data, 20, header.getUint32(12, true))));
  expect(gltf.skins[0].joints).toHaveLength(22);
  expect(gltf.animations).toHaveLength(Object.keys(characterClips).length);
  const node = gltf.nodes.find((entry: { skin?: number }) => entry.skin === 0);
  expect(node.translation ?? [0, 0, 0]).toEqual([0, 0, 0]);
  const { attributes } = gltf.meshes[node.mesh].primitives[0];
  expect(attributes).toEqual(expect.objectContaining({ JOINTS_0: expect.any(Number), WEIGHTS_0: expect.any(Number) }));
  expect(gltf.accessors[attributes.POSITION].min[1]).toBeCloseTo(0);
});
