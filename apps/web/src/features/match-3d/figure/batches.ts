import {
  Color, DynamicDrawUsage, InstancedBufferAttribute, InstancedMesh, Matrix4,
  MeshBasicMaterial, MeshStandardMaterial, Vector2, type BufferGeometry,
} from "three";
import { figureGeometry, shadowGeometry } from "./geometry";
import { createFigure, figureAppearance, visitFigure, type HairStyle, type Joint, type MechPose, type MechRole, type Part } from "./model";
import { shirtAtlas, type ShirtPrint } from "./shirt-atlas";

export type FigurePose = Readonly<Partial<MechPose>>;

export interface FigureActor extends ShirtPrint {
  id: string;
  role: MechRole;
  color: string;
  secondary: string;
  skin?: string;
  hair?: string;
  style?: HairStyle;
}

export interface FigurePlacement {
  x: number;
  y: number;
  z: number;
  yaw: number;
  pose?: FigurePose;
}

type Theme = { charcoal: string; silver: string };
type FigureMesh = InstancedMesh<BufferGeometry, MeshStandardMaterial | MeshBasicMaterial>;
type Batch = { mesh: FigureMesh; count: number; finishes?: InstancedBufferAttribute };

const rest = {};
const roughness = (part: Part) => part.finish === "skin" ? 0.6 : part.shape === "boot" ? 0.37 : 0.8;

export function createFigureBatches(actors: readonly FigureActor[], low: boolean, theme: Theme, canvas?: HTMLCanvasElement) {
  const batches = new Map<string, Batch>();
  const counts = new Map<string, { part: Part; count: number }>();
  const rigs = actors.map((actor) => {
    const appearance = figureAppearance(actor.id);
    const root = createFigure(actor.role, actor.number, actor.style ?? appearance.style);
    visitFigure(root, rest, (joint) => {
      for (const part of joint.parts) {
        const key = part.shape;
        const count = counts.get(key);
        if (count) count.count++;
        else counts.set(key, { part, count: 1 });
      }
    });
    return { actor, appearance, root };
  });

  const atlas = canvas && rigs.some(({ root }) => root.number !== undefined)
    ? shirtAtlas(canvas, rigs.map(({ actor, root }) => ({ number: root.number, name: actor.name })), low, theme.silver, theme.charcoal)
    : undefined;
  const ownedGeometries: BufferGeometry[] = [];
  for (const [key, { part, count }] of counts) {
    let geometry = figureGeometry(part.shape, low);
    const material = new MeshStandardMaterial({ roughness: roughness(part) });
    let finishes: InstancedBufferAttribute | undefined;
    if (part.shape === "limb" || part.shape === "oval") {
      geometry = geometry.clone();
      ownedGeometries.push(geometry);
      finishes = new InstancedBufferAttribute(new Float32Array(count), 1);
      geometry.setAttribute("figureRoughness", finishes);
      material.onBeforeCompile = (shader) => {
        shader.vertexShader = "attribute float figureRoughness; varying float vFigureRoughness;\n"
          + shader.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\nvFigureRoughness = figureRoughness;");
        shader.fragmentShader = "varying float vFigureRoughness;\n"
          + shader.fragmentShader.replace("#include <roughnessmap_fragment>",
            "#include <roughnessmap_fragment>\nroughnessFactor = vFigureRoughness;");
      };
    }
    if (part.shape === "body" && atlas) {
      geometry = geometry.clone();
      ownedGeometries.push(geometry);
      geometry.setAttribute("shirtOffset", new InstancedBufferAttribute(atlas.offsets, 2));
      material.onBeforeCompile = (shader) => {
        shader.uniforms.shirtAtlas = { value: atlas.texture };
        shader.uniforms.shirtTile = { value: new Vector2(...atlas.tile) };
        shader.vertexShader = "attribute vec2 shirtOffset; uniform vec2 shirtTile; varying vec2 vShirtUv;\n"
          + shader.vertexShader.replace("#include <uv_vertex>", "#include <uv_vertex>\nvShirtUv = shirtOffset + uv * shirtTile;");
        shader.fragmentShader = "uniform sampler2D shirtAtlas; varying vec2 vShirtUv;\n"
          + shader.fragmentShader.replace("#include <color_fragment>",
            "#include <color_fragment>\nvec4 ink = texture2D(shirtAtlas, vShirtUv);\ndiffuseColor.rgb = mix(diffuseColor.rgb, ink.rgb, ink.a);");
      };
    }
    const mesh = new InstancedMesh(geometry, material, count);
    mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    mesh.frustumCulled = false;
    mesh.castShadow = !low;
    batches.set(key, { mesh, count: 0, finishes });
  }
  const shadow = low && actors.length ? new InstancedMesh(shadowGeometry,
    new MeshBasicMaterial({ color: theme.charcoal, transparent: true, opacity: 0.32, depthWrite: false }), actors.length) : undefined;
  if (shadow) {
    shadow.instanceMatrix.setUsage(DynamicDrawUsage);
    shadow.frustumCulled = false;
  }

  const writers = rigs.map(({ actor, root, appearance }, index) => {
    const black = new Color(theme.charcoal);
    const colors = {
      primary: actor.role === "referee" ? black : new Color(actor.color),
      secondary: actor.role === "referee" ? black : new Color(actor.secondary),
      skin: new Color(actor.skin ?? appearance.skin), hair: new Color(actor.hair ?? appearance.hair),
      dark: black, sole: new Color(theme.silver).multiplyScalar(0.33), glove: new Color(theme.silver),
    };
    const parents: Matrix4[] = [];
    const nodes: { joint: Joint; matrix: Matrix4; parent: Matrix4; parts: { mesh: InstancedMesh; index: number; local: Matrix4 }[] }[] = [];
    const placement = new Matrix4();
    visitFigure(root, rest, (joint, _, depth) => {
      const matrix = new Matrix4();
      parents[depth] = matrix;
      const parts = joint.parts.map((part) => {
        const batch = batches.get(part.shape)!;
        const instance = batch.count++;
        batch.mesh.setColorAt(instance, colors[part.finish]);
        batch.finishes?.setX(instance, roughness(part));
        return { mesh: batch.mesh, index: instance,
          local: new Matrix4().makeScale(...part.size).setPosition(...part.at) };
      });
      nodes.push({ joint, matrix, parent: parents[depth - 1] ?? placement, parts });
    });
    let lastPose: FigurePose | undefined;
    let prevX = NaN, prevY = NaN, prevZ = NaN, prevYaw = NaN;
    const height = new Matrix4().makeScale(1, appearance.heightScale, 1);
    const jointLocal = new Matrix4();
    const world = new Matrix4();
    return ({ x, y, z, yaw, pose = rest }: FigurePlacement) => {
      if (pose === lastPose && x === prevX && y === prevY && z === prevZ && yaw === prevYaw) return false;
      lastPose = pose;
      prevX = x;
      prevY = y;
      prevZ = z;
      prevYaw = yaw;
      placement.makeRotationY(yaw).multiply(height).setPosition(x, y, z);
      for (const { joint, matrix, parent, parts } of nodes) {
        const angle = joint.angle ? pose[joint.angle] ?? 0 : 0;
        jointLocal.makeRotationX(Number.isFinite(angle) ? angle : 0).setPosition(...joint.at);
        matrix.multiplyMatrices(parent, jointLocal);
        for (const part of parts) part.mesh.setMatrixAt(part.index, world.multiplyMatrices(matrix, part.local));
      }
      shadow?.setMatrixAt(index, world.makeTranslation(x, 0.02, z));
      return true;
    };
  });

  const meshes = [...batches.values()].map(({ mesh }) => mesh);
  const all = shadow ? [...meshes, shadow] : meshes;
  function update(placements: readonly FigurePlacement[]) {
    let changed = false;
    writers.forEach((write, index) => {
      const next = placements[index];
      if (next && write(next)) changed = true;
    });
    if (changed) for (const mesh of all) mesh.instanceMatrix.needsUpdate = true;
  }
  function dispose() {
    for (const mesh of all) {
      mesh.dispose();
      mesh.material.dispose();
    }
    for (const geometry of ownedGeometries) geometry.dispose();
    atlas?.texture.dispose();
  }
  return { meshes: all, update, dispose };
}
