import { GLTFExporter } from "three/addons/exporters/GLTFExporter.js";
import { characterClips } from "./animation-clips";
import type { Lod } from "./base-mesh";
import type { PreviewConfiguration } from "./preview/configuration";
import { createPreviewModel } from "./preview/model";

export async function exportCharacterGlb(config: PreviewConfiguration, lod: Lod): Promise<ArrayBuffer> {
  const model = createPreviewModel(config, lod);
  try {
    const result = await new GLTFExporter().parseAsync(model.mesh, {
      binary: true, animations: Object.values(characterClips),
    });
    if (!(result instanceof ArrayBuffer)) throw new Error("GLB üretilemedi.");
    return result;
  } finally {
    model.dispose();
  }
}
