import { AnimationClip, Group, Vector3 } from "three";
import { describe, expect, it } from "vitest";
import { DEMO_SCRIPT } from "@futballion/match-script";
import { characterClips } from "./animation-clips";
import { actionLayer, applyCharacterAnimation, characterAnimation, neutralAnimation, strikeTime } from "./animation-controller";
import { bodyFor, NEUTRAL_BODY } from "./config";
import { groundHeight, LEG_SIDES, type FootPlants } from "./foot-lock";
import { createRig } from "./rig";

const required = [
  "idle", "walk", "jog", "run", "sprint", "backward_run", "sidestep", "turn", "accelerate", "decelerate", "jump", "land",
  "dribble", "pass", "long_ball", "shot", "power_shot", "cross", "header", "receive", "control", "tackle", "slide_tackle",
  "throw_in", "free_kick", "corner", "penalty", "keeper_ready", "catch", "dive_left", "dive_right", "high_save",
  "low_save", "punch", "goal_kick", "distribute", "goal", "team_celebration", "miss", "fall", "get_up",
  "whistle", "yellow_card", "red_card", "offside",
] as const;

const player = {
  x: 0, y: 0, distance: 0, speed: 0, facing: 0, strideOffset: 0, lateralSpeed: 0,
  backwardSpeed: 0, targetFacing: null, goalkeeper: false, threatened: false, diveSide: 0,
};

describe("karakter animasyonları", () => {
  it.each(required)("%s klibinin süresi ve kuaterniyon/konum kareleri var, zemini delmez", (name) => {
    const clip = characterClips[name];
    expect(clip).toBeInstanceOf(AnimationClip);
    expect(clip.name).toBe(name);
    expect(clip.duration).toBeGreaterThan(0);
    expect(clip.tracks.some((track) => track.name === "root.position")).toBe(true);
    for (const track of clip.tracks) {
      expect(track.times.length).toBeGreaterThanOrEqual(2);
      expect(track.validate()).toBe(true);
    }
    const { bones } = createRig();
    for (const body of [NEUTRAL_BODY, bodyFor("home-10"), bodyFor("away-1")]) {
      for (let frame = 0; frame <= 60; frame++) {
        applyCharacterAnimation(bones, body, neutralAnimation(name, frame / 60));
        expect(groundHeight(bones)).toBeGreaterThanOrEqual(-0.02);
      }
    }
  });

  it.each(["shot", "pass", "header"] as const)("%s temas karesini windupMs ile eşler", (kind) => {
    const action = { ...DEMO_SCRIPT.actions[0]!, kind, windupMs: 275 };
    const phase = { shot: 0.48, pass: 0.42, header: 0.49 }[kind];
    const time = strikeTime(action)!;
    expect(time).toBe(action.t + action.windupMs);
    expect(actionLayer(action, kind, time - 30).phase).toBeLessThan(phase);
    expect(actionLayer(action, kind, time).phase).toBeCloseTo(phase, 6);
    expect(actionLayer(action, kind, time).weight).toBe(1);
    expect(actionLayer(action, kind, time + 30).phase).toBeGreaterThan(phase);
  });

  it("kaleci iki yöne de 60 dereceden fazla yatar", () => {
    const { bones } = createRig();
    applyCharacterAnimation(bones, NEUTRAL_BODY, neutralAnimation("dive_left", 0.5));
    expect(bones.root.rotation.z).toBeLessThan(-Math.PI / 3);
    applyCharacterAnimation(bones, NEUTRAL_BODY, neutralAnimation("dive_right", 0.5));
    expect(bones.root.rotation.z).toBeGreaterThan(Math.PI / 3);
  });

  it("hıza ve bakış açısına göre klip ağırlıklarını değiştirir", () => {
    for (const [speed, names] of [[1, ["idle", "walk"]], [2, ["walk", "jog"]], [4, ["jog", "run"]], [6, ["run", "sprint"]]] as const) {
      const { layers } = characterAnimation({ ...player, speed }, 0);
      expect(layers.map(({ name }) => name)).toEqual(names);
      expect(layers.reduce((sum, { weight }) => sum + weight, 0)).toBeCloseTo(1);
    }
    expect(characterAnimation({ ...player, speed: 4, lateralSpeed: 4 }, 0).layers[0]?.name).toBe("sidestep");
    expect(characterAnimation({ ...player, speed: 4, backwardSpeed: 4 }, 0).layers[0]?.name).toBe("backward_run");
  });

  it("hareket değişimlerinde dönüş, hızlanma ve yavaşlama kliplerini karıştırır", () => {
    const motion = { ...player, speed: 4 };
    for (const [previous, name] of [
      [{ ...motion, speed: 3.4 }, "accelerate"],
      [{ ...motion, speed: 4.6 }, "decelerate"],
      [{ ...motion, facing: -0.4 }, "turn"],
    ] as const) {
      const { layers } = characterAnimation(motion, 100, undefined, undefined, previous);
      expect(layers.find((layer) => layer.name === name)?.weight).toBeCloseTo(0.45);
    }
  });

  it.each([1, 2, 3, 4, 5, 6, 7])("%i m/s hızda destek kramponu adımda en çok 3 cm kayar", (speed) => {
    const { bones } = createRig();
    const actor = new Group();
    const pitch = new Group();
    pitch.position.set(-52.5, 0, -34);
    pitch.add(actor);
    actor.add(bones.root);
    actor.rotation.y = Math.PI / 2;
    for (const body of [NEUTRAL_BODY, bodyFor("home-10"), bodyFor("away-1")]) {
      let plants: FootPlants = {};
      const starts = new Map<string, Vector3>();
      for (let ms = 0; ms < 2200; ms += 8) {
        const distance = speed * ms / 1000;
        actor.position.x = distance;
        const frame = characterAnimation({ ...player, speed, distance, x: distance }, ms);
        plants = applyCharacterAnimation(bones, body, frame, plants);
        for (const side of LEG_SIDES) {
          const plant = plants[side];
          if (!plant) continue;
          const key = `${side}:${plant.step}`;
          const boot = bones[`foot_${side}`].localToWorld(new Vector3(0, -0.068, 0.0612));
          const start = starts.get(key) ?? boot.clone();
          starts.set(key, start);
          expect(Math.hypot(boot.x - start.x, boot.z - start.z)).toBeLessThanOrEqual(0.03);
          expect(boot.y).toBeLessThan(0.03);
        }
      }
    }
  });
});
