// Ekipman bağlantı noktaları (docs/KARAKTER.md §3, §6): düdük ve kart (el), bayrak (el), kaptan bandı (kol).
// Geometri ve malzeme bütün karakterlerde ortaktır; parçalar kemiğe çocuk olarak takılır ve onunla hareket eder.
import {
  BoxGeometry, CylinderGeometry, Group, Mesh, MeshStandardMaterial, PlaneGeometry, Quaternion, TorusGeometry,
  Vector3, DoubleSide, type BufferGeometry, type Material,
} from "three";
import { BIND, DIM, type BoneName } from "./dims";
import type { Equipment } from "./kit";
import type { Bones } from "./rig";

/** Aksesuar renkleri (oyun içi nesne; arayüz rengi değil). */
export const PROP_COLORS = {
  metal: "#c9d1d9",
  card: "#f2d21b",
  armband: "#a6ff4d",
  flag: "#a6ff4d",
} as const;

const shared = new Map<string, { geometry: BufferGeometry; material: Material }>();

function part(key: string, make: () => BufferGeometry, color: string, doubleSide = false) {
  let entry = shared.get(key);
  if (!entry) {
    entry = {
      geometry: make(),
      material: new MeshStandardMaterial({ color, metalness: 0, roughness: 0.6, side: doubleSide ? DoubleSide : undefined }),
    };
    shared.set(key, entry);
  }
  return new Mesh(entry.geometry, entry.material);
}

const bindOf = (name: BoneName) => new Vector3(...BIND[name]);

/** Elin merkezi, el kemiğine göre (bağlama pozunda kemikler dönüksüz; yerel = dünya farkı). */
function handOffset(side: "l" | "r"): Vector3 {
  const wrist = bindOf(`hand_${side}`);
  const dir = wrist.clone().sub(bindOf(`forearm_${side}`)).normalize();
  return dir.multiplyScalar(DIM.handRadius * 0.9);
}

/** Bir ekipman parçası için kemik ve parça; ekipmanın takılacak parçası yoksa null. */
export function attachmentFor(item: Equipment): { bone: BoneName; object: Group } | null {
  const group = new Group();
  group.name = `ekipman-${item}`;
  switch (item) {
    case "whistle": {
      const whistle = part("whistle", () => new CylinderGeometry(0.016, 0.016, 0.05, 8).rotateZ(Math.PI / 2), PROP_COLORS.metal);
      group.add(whistle);
      group.position.copy(handOffset("r")).add(new Vector3(0, 0, 0.05));
      return { bone: "hand_r", object: group };
    }
    case "cards": {
      const card = part("card", () => new BoxGeometry(0.06, 0.085, 0.004), PROP_COLORS.card);
      group.add(card);
      group.position.copy(handOffset("l")).add(new Vector3(0, 0, 0.05));
      return { bone: "hand_l", object: group };
    }
    case "flag": {
      const stick = part("flag-stick", () => new CylinderGeometry(0.008, 0.008, 0.5, 6).translate(0, 0.18, 0), PROP_COLORS.metal);
      const cloth = part("flag-cloth", () => new PlaneGeometry(0.2, 0.14).translate(0.1, 0.36, 0), PROP_COLORS.flag, true);
      group.add(stick, cloth);
      group.position.copy(handOffset("r"));
      return { bone: "hand_r", object: group };
    }
    case "armband": {
      // Sol üst kolun ortasına, kol yönüne dik bant.
      const shoulder = bindOf("upperarm_l");
      const elbow = bindOf("forearm_l");
      const dir = elbow.clone().sub(shoulder).normalize();
      const band = part("armband", () => new TorusGeometry(DIM.armRadius * 1.04, 0.016, 6, 16), PROP_COLORS.armband);
      band.quaternion.copy(new Quaternion().setFromUnitVectors(new Vector3(0, 0, 1), dir));
      group.add(band);
      group.position.copy(dir.multiplyScalar(shoulder.distanceTo(elbow) * 0.62));
      return { bone: "upperarm_l", object: group };
    }
    default:
      return null;
  }
}

/** Ekipman listesindeki takılabilir parçaları kemiklere takar; takılanları döndürür. */
export function attachEquipment(bones: Bones, equipment: readonly Equipment[]): Group[] {
  const attached: Group[] = [];
  for (const item of equipment) {
    const found = attachmentFor(item);
    if (!found) continue;
    bones[found.bone].add(found.object);
    attached.push(found.object);
  }
  return attached;
}

/** Paylaşılan aksesuar geometrisi (testler için). */
export function sharedAttachmentGeometry(key: string): BufferGeometry | undefined {
  return shared.get(key)?.geometry;
}
