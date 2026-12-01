import { PerspectiveCamera, Vector3 } from "three";
import { describe, expect, it } from "vitest";
import { CharacterLODManager, selectCharacterLod, shouldAnimateCharacter } from "./lod-manager";

describe("Karakter LOD yöneticisi", () => {
  it("uzaklık ve ekran boyuna göre üç seviye seçer", () => {
    expect(selectCharacterLod(15, 80)).toBe(0);
    expect(selectCharacterLod(45, 80)).toBe(1);
    expect(selectCharacterLod(75, 80)).toBe(2);
    expect(selectCharacterLod(15, 45)).toBe(1);
    expect(selectCharacterLod(15, 15)).toBe(2);
  });

  it("iki eşikte de geçiş yönüne göre histerezis uygular", () => {
    expect(selectCharacterLod(29, 80, 0)).toBe(0);
    expect(selectCharacterLod(27, 80, 1)).toBe(1);
    expect(selectCharacterLod(24, 80, 1)).toBe(0);
    expect(selectCharacterLod(40, 27, 1)).toBe(1);
    expect(selectCharacterLod(40, 29, 2)).toBe(2);
    expect(selectCharacterLod(40, 34, 2)).toBe(1);
  });

  it("kameranın önündeki karakteri gösterir, arkasındakini gizler", () => {
    const camera = new PerspectiveCamera(45, 1, 1, 100);
    camera.position.set(10, 1, 0);
    camera.lookAt(0, 1, 0);
    const manager = new CharacterLODManager();
    manager.beginFrame(camera, 720);
    expect(manager.sample(new Vector3()).visible).toBe(true);
    expect(manager.sample(new Vector3(20, 0, 0)).visible).toBe(false);
  });

  it("yakın, orta ve uzak animasyonları sırasıyla 1, 2 ve 4 karede bir işler", () => {
    const frames = [0, 1, 2, 3, 4, 5, 6, 7];
    expect(frames.filter((frame) => shouldAnimateCharacter(true, 0, frame, 0))).toEqual(frames);
    expect(frames.filter((frame) => shouldAnimateCharacter(true, 1, frame, 0))).toEqual([0, 2, 4, 6]);
    expect(frames.filter((frame) => shouldAnimateCharacter(true, 2, frame, 1))).toEqual([3, 7]);
    expect(frames.some((frame) => shouldAnimateCharacter(false, 2, frame, 0, true))).toBe(false);
    expect(shouldAnimateCharacter(true, 2, 1, 0, true)).toBe(true);
  });
});
