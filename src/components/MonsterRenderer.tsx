import React, { useEffect, useRef } from "react";
import * as THREE from "three";
import { GLTFLoader, type GLTF } from "three/examples/jsm/loaders/GLTFLoader.js";
import { clone as cloneSkinnedObject } from "three/examples/jsm/utils/SkeletonUtils.js";
import type { Monster } from "../utils/monster";
import { getModelPathForLanguage } from "../utils/monster";
import { buildMonsterEquipment3D, type Equipment3DHandle } from "../utils/equipment3d";
import type { MonsterEquipment } from "../utils/equipment";

// Lightweight LRU GLB cache (max 2 models in RAM) so the active monster switches screens
// instantaneously (0-frame pop-in) WITHOUT loading all 7 huge GLBs (1.7M+ tris) into RAM!
const MAX_CACHED_GLBS = 2;
const sharedGltfLoader = new GLTFLoader();
const gltfReadyCache = new Map<string, GLTF>();
const gltfPendingCache = new Map<string, Promise<GLTF>>();

function evictOldestGltfIfNeeded() {
  // Drop references from cache only (do NOT force-dispose shared geometries/textures while a clone may still use them)
  while (gltfReadyCache.size > MAX_CACHED_GLBS) {
    const oldestKey = gltfReadyCache.keys().next().value;
    if (!oldestKey) break;
    gltfReadyCache.delete(oldestKey);
  }
}

export function loadCachedGLTF(path: string): Promise<GLTF> {
  const ready = gltfReadyCache.get(path);
  if (ready) {
    // Refresh LRU order
    gltfReadyCache.delete(path);
    gltfReadyCache.set(path, ready);
    return Promise.resolve(ready);
  }
  const pending = gltfPendingCache.get(path);
  if (pending) return pending;

  const p = new Promise<GLTF>((resolve, reject) => {
    sharedGltfLoader.load(
      path,
      (gltf) => {
        gltf.scene.traverse((child) => {
          if ((child as THREE.Mesh).isMesh) {
            const mesh = child as THREE.Mesh;
            mesh.castShadow = false;
            mesh.receiveShadow = false;
            if (mesh.material) {
              const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
              materials.forEach((mat) => {
                if ("roughness" in mat && typeof (mat as any).roughness === "number") {
                  (mat as any).roughness = Math.min((mat as any).roughness, 0.5);
                }
                if ("metalness" in mat && typeof (mat as any).metalness === "number") {
                  (mat as any).metalness = Math.min((mat as any).metalness, 0.2);
                }
              });
            }
          }
        });
        gltfReadyCache.set(path, gltf);
        evictOldestGltfIfNeeded();
        gltfPendingCache.delete(path);
        resolve(gltf);
      },
      undefined,
      (err) => {
        gltfPendingCache.delete(path);
        reject(err);
      }
    );
  });
  gltfPendingCache.set(path, p);
  return p;
}

/** Preload ONLY a single active monster model (never bulk-load all 7 at startup) */
export function preloadMonsterModel(path?: string) {
  if (!path) return;
  loadCachedGLTF(path).catch(() => {});
}

// Single shared offscreen 3D portrait thumbnail cache (0 extra live WebGL contexts!)
const monsterThumbCache = new Map<string, string>();
const monsterThumbPending = new Map<string, Promise<string>>();

export function renderMonsterModelThumbnail(path: string): Promise<string> {
  const cached = monsterThumbCache.get(path);
  if (cached) return Promise.resolve(cached);
  const pending = monsterThumbPending.get(path);
  if (pending) return pending;

  const p = (async () => {
    const gltf = await loadCachedGLTF(path);
    const size = 320;
    const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true });
    renderer.setSize(size, size);
    renderer.setPixelRatio(1);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.setClearColor(0x000000, 0);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(36, 1, 0.5, 200);
    camera.position.set(0, 14, 46);
    camera.lookAt(0, 10.5, 0);

    scene.add(new THREE.HemisphereLight(0xfffbeb, 0x334155, 1.35));
    const keyLight = new THREE.DirectionalLight(0xfff3d6, 1.85);
    keyLight.position.set(18, 32, 26);
    scene.add(keyLight);
    const fillLight = new THREE.DirectionalLight(0xbae6fd, 0.75);
    fillLight.position.set(-20, 16, 22);
    scene.add(fillLight);

    const cloned = cloneSkinnedObject(gltf.scene);
    const box = new THREE.Box3().setFromObject(cloned);
    const dim = box.getSize(new THREE.Vector3());
    const maxDim = Math.max(dim.x, dim.y, dim.z, 0.001);
    const scale = 20 / maxDim;
    cloned.scale.setScalar(scale);

    const scaledBox = new THREE.Box3().setFromObject(cloned);
    const center = scaledBox.getCenter(new THREE.Vector3());
    cloned.position.set(-center.x, -scaledBox.min.y, -center.z);

    const pivot = new THREE.Group();
    pivot.add(cloned);
    pivot.rotation.y = (MODEL_FRONT_ROTATION_Y[path] ?? 0) + 0.22;
    scene.add(pivot);

    renderer.render(scene, camera);
    const dataUrl = renderer.domElement.toDataURL("image/png");
    renderer.dispose();
    renderer.forceContextLoss();
    monsterThumbCache.set(path, dataUrl);
    monsterThumbPending.delete(path);
    return dataUrl;
  })().catch(() => {
    monsterThumbPending.delete(path);
    return "";
  });

  monsterThumbPending.set(path, p);
  return p;
}

// Calibrated per-GLB Y-axis offset so each model's true front face points toward +Z
export const MODEL_FRONT_ROTATION_Y: Record<string, number> = {
  "/models/model_01.glb": Math.PI,
  "/models/model_02.glb": Math.PI / 2,
  "/models/model_03.glb": 0,
  "/models/model_04.glb": Math.PI,
  "/models/model_05.glb": Math.PI,
  "/models/model_06.glb": 0,
  "/models/model_07.glb": 0,
};

/** Volume-preserving squash & stretch helper anchored cleanly at animPivot */
function setSquashStretch(pivot: THREE.Group, scaleY: number) {
  const safeY = Math.max(0.75, Math.min(1.28, scaleY));
  const xz = 1 / Math.sqrt(safeY);
  pivot.scale.set(xz, safeY, xz);
}

/** Species-specific resting/idle/emote animation anchored on animPivot */
function applySpeciesIdleAnimation(
  profile: CreatureMotionProfile,
  time: number,
  idleSubMode: "stand" | "curious" | "emote",
  animPivot: THREE.Group,
  rollPivot: THREE.Group,
  spawnParticle?: (color: number, rise: number, spread: number, size: number) => void
) {
  const a = profile.archetype;
  // Gently damp rollPivot back upright when stationary
  rollPivot.rotation.x = THREE.MathUtils.lerp(rollPivot.rotation.x, 0, 0.12);
  rollPivot.rotation.z = THREE.MathUtils.lerp(rollPivot.rotation.z, 0, 0.12);

  if (a === "spiky_orb") {
    const breathe = Math.sin(time * 0.055);
    const look = idleSubMode === "curious" ? Math.sin(time * 0.06) * 0.35 : Math.sin(time * 0.02) * 0.08;
    const puff = idleSubMode === "emote" ? Math.abs(Math.sin(time * 0.16)) * 0.08 : 0;
    animPivot.position.y = Math.max(0, puff * 8);
    setSquashStretch(animPivot, 1.0 + breathe * 0.055 + puff);
    animPivot.rotation.set(
      idleSubMode === "emote" ? Math.sin(time * 0.25) * 0.08 : 0,
      look,
      Math.sin(time * 0.04) * 0.04
    );
  } else if (a === "wizard_snail") {
    const slither = Math.sin(time * 0.045);
    const hatSway = Math.sin(time * 0.032) * 0.05;
    const peek = idleSubMode === "curious" ? Math.sin(time * 0.05) * 0.42 : Math.sin(time * 0.018) * 0.1;
    const castBoost = idleSubMode === "emote" ? Math.abs(Math.sin(time * 0.1)) : 0;
    animPivot.position.y = castBoost * 1.4;
    animPivot.scale.set(1.0 - slither * 0.025, 1.0 + castBoost * 0.08 + slither * 0.02, 1.0 + slither * 0.04);
    animPivot.rotation.set(-castBoost * 0.16, peek, hatSway);
    if (idleSubMode === "emote" && Math.random() < 0.12 && spawnParticle) {
      spawnParticle(profile.particleColor, 0.35, 8, 0.85);
    }
  } else if (a === "plant_bloom") {
    const breeze = Math.sin(time * 0.038) * 0.065 + Math.sin(time * 0.095) * 0.025;
    const stretch = idleSubMode === "emote" ? 0.09 * Math.abs(Math.sin(time * 0.08)) : 0;
    const twist = idleSubMode === "curious" ? Math.sin(time * 0.05) * 0.3 : Math.sin(time * 0.025) * 0.07;
    animPivot.position.y = 0;
    setSquashStretch(animPivot, 1.0 + Math.sin(time * 0.04) * 0.03 + stretch);
    animPivot.rotation.set(Math.sin(time * 0.028) * 0.03, twist, breeze);
    if (idleSubMode === "emote" && Math.random() < 0.08 && spawnParticle) {
      spawnParticle(profile.particleColor, 0.28, 10, 0.75);
    }
  } else if (a === "flame_spirit") {
    const hover = Math.sin(time * 0.065) * 1.3 + Math.sin(time * 0.14) * 0.35;
    const flicker = Math.sin(time * 0.19) * 0.06 + Math.cos(time * 0.31) * 0.03;
    const swirl = idleSubMode === "emote" ? time * 0.09 : Math.sin(time * 0.04) * 0.12;
    animPivot.position.y = profile.baseHoverY + hover;
    setSquashStretch(animPivot, 1.0 + flicker);
    animPivot.rotation.set(Math.sin(time * 0.08) * 0.06, swirl, Math.cos(time * 0.09) * 0.06);
    if (Math.random() < 0.14 && spawnParticle) {
      spawnParticle(profile.particleColor, 0.48, 7, 0.7);
    }
  } else if (a === "rolling_sphere") {
    const rock = Math.sin(time * 0.048) * 0.09;
    const rockX = idleSubMode === "emote" ? Math.sin(time * 0.14) * 0.22 : Math.cos(time * 0.035) * 0.04;
    const yaw = idleSubMode === "curious" ? Math.sin(time * 0.05) * 0.38 : Math.sin(time * 0.02) * 0.08;
    animPivot.position.y = Math.abs(Math.sin(time * 0.048)) * 0.25;
    setSquashStretch(animPivot, 1.0 + Math.sin(time * 0.07) * 0.025);
    animPivot.rotation.set(rockX, yaw, rock);
  } else if (a === "sky_jellyfish") {
    // Organic rhythmic bell-contraction jet pulse (slow inhale -> quick thrust)
    const phase = (time * 0.052) % (Math.PI * 2);
    const pulse = Math.pow((Math.sin(phase) + 1) * 0.5, 2.2);
    const driftY = Math.sin(time * 0.045) * 1.2 + pulse * 0.9;
    const swayX = Math.sin(time * 0.03) * 0.08;
    const swayZ = Math.cos(time * 0.038) * 0.11;
    animPivot.position.y = profile.baseHoverY + driftY;
    setSquashStretch(animPivot, 0.91 + pulse * 0.2);
    animPivot.rotation.set(
      swayX,
      idleSubMode === "emote" ? time * 0.04 : Math.sin(time * 0.022) * 0.2,
      swayZ
    );
    if (Math.random() < 0.07 && spawnParticle) {
      spawnParticle(profile.particleColor, 0.22, 9, 0.65);
    }
  } else {
    // chirpy_bird: alert breathing broken by sharp head-cock snaps & quick double pecks
    const slot = Math.floor(time / 48) % 5;
    const localT = (time % 48) / 48;
    const cockSnap = slot === 1 || slot === 3 ? (slot === 1 ? 0.24 : -0.22) * Math.sin(Math.min(1, localT * 3) * Math.PI * 0.5) : 0;
    const yawSnap = slot === 1 ? 0.32 : slot === 3 ? -0.34 : 0;
    const peck = idleSubMode === "emote" && localT < 0.5 ? Math.abs(Math.sin(localT * Math.PI * 4)) * 0.42 : 0;
    const breathe = Math.sin(time * 0.07) * 0.025;
    animPivot.position.y = slot === 4 && localT < 0.25 ? Math.sin(localT * 4 * Math.PI) * 1.4 : 0;
    setSquashStretch(animPivot, 1.0 + breathe - peck * 0.15);
    animPivot.rotation.x = THREE.MathUtils.lerp(animPivot.rotation.x, peck, 0.28);
    animPivot.rotation.y = THREE.MathUtils.lerp(animPivot.rotation.y, yawSnap, 0.22);
    animPivot.rotation.z = THREE.MathUtils.lerp(animPivot.rotation.z, cockSnap, 0.24);
  }
}

/** Species-specific locomotion cycle on animPivot & rollPivot */
function applySpeciesWalkAnimation(
  profile: CreatureMotionProfile,
  walkTime: number,
  speed: number,
  animPivot: THREE.Group,
  rollPivot: THREE.Group,
  spawnParticle?: (color: number, rise: number, spread: number, size: number) => void
) {
  const a = profile.archetype;
  if (a === "spiky_orb") {
    // Heavy elastic bounce-hop with squash-on-land & playful tongue-wag roll
    const hop = Math.abs(Math.sin(walkTime * 0.18));
    animPivot.position.y = hop * 2.6;
    setSquashStretch(animPivot, hop < 0.18 ? 0.86 : 0.95 + hop * 0.18);
    animPivot.rotation.set(0.14 * hop, 0, Math.sin(walkTime * 0.18) * 0.11);
    if (hop < 0.08 && Math.random() < 0.35 && spawnParticle) {
      spawnParticle(profile.particleColor, 0.22, 6, 0.9);
    }
  } else if (a === "wizard_snail") {
    // Smooth ground-hugging peristaltic inchworm slither (no bouncing!)
    const wave = Math.sin(walkTime * 0.16);
    animPivot.position.y = 0;
    animPivot.scale.set(1.0 - wave * 0.06, 1.0 - wave * 0.04, 1.0 + wave * 0.13);
    animPivot.rotation.set(0.05 * wave, Math.sin(walkTime * 0.08) * 0.12, Math.sin(walkTime * 0.16) * 0.05);
    if (Math.random() < 0.09 && spawnParticle) {
      spawnParticle(profile.particleColor, 0.25, 6, 0.7);
    }
  } else if (a === "plant_bloom") {
    // Brisk alternating root-scuttle waddle
    const step = Math.sin(walkTime * 0.24);
    animPivot.position.y = Math.abs(step) * 0.85;
    setSquashStretch(animPivot, 1.0 + Math.abs(step) * 0.06);
    animPivot.rotation.set(0.08, step * 0.18, step * 0.16);
    if (Math.random() < 0.08 && spawnParticle) {
      spawnParticle(profile.particleColor, 0.25, 7, 0.65);
    }
  } else if (a === "flame_spirit") {
    // Aggressive forward-pitched hover-dash with ember trail
    const glide = Math.sin(walkTime * 0.22) * 0.9;
    animPivot.position.y = profile.baseHoverY + 0.6 + glide;
    setSquashStretch(animPivot, 1.04 + Math.sin(walkTime * 0.35) * 0.08);
    animPivot.rotation.set(0.28, Math.sin(walkTime * 0.2) * 0.08, Math.cos(walkTime * 0.18) * 0.07);
    if (Math.random() < 0.32 && spawnParticle) {
      spawnParticle(profile.particleColor, 0.42, 6, 0.8);
    }
  } else if (a === "rolling_sphere") {
    // True geometric sphere forward rolling around mid-height rollPivot!
    animPivot.position.y = 0.25 + Math.abs(Math.sin(walkTime * 0.25)) * 0.4;
    animPivot.scale.set(1, 1, 1);
    animPivot.rotation.set(0, 0, Math.sin(walkTime * 0.16) * 0.05);
    rollPivot.rotation.x += speed * 0.24;
    if (Math.random() < 0.22 && spawnParticle) {
      spawnParticle(profile.particleColor, 0.2, 5, 0.85);
    }
  } else if (a === "sky_jellyfish") {
    // Pulsing aerial bell-jet swim
    const phase = (walkTime * 0.15) % (Math.PI * 2);
    const pulse = Math.pow((Math.sin(phase) + 1) * 0.5, 2.0);
    animPivot.position.y = profile.baseHoverY + pulse * 1.6;
    setSquashStretch(animPivot, 0.88 + pulse * 0.24);
    animPivot.rotation.set(0.18 + pulse * 0.1, 0, Math.sin(walkTime * 0.1) * 0.09);
    if (Math.random() < 0.14 && spawnParticle) {
      spawnParticle(profile.particleColor, 0.18, 8, 0.65);
    }
  } else {
    // chirpy_bird: crisp bird double-hop & brief wing-flutter glide
    const cycle = walkTime % 28;
    const hop = cycle < 20 ? Math.abs(Math.sin((cycle / 20) * Math.PI * 2)) : 0;
    animPivot.position.y = hop * 2.2;
    setSquashStretch(animPivot, hop > 0.3 ? 1.08 : 0.92);
    animPivot.rotation.set(hop > 0.2 ? 0.18 : 0.04, 0, Math.sin(walkTime * 0.3) * 0.09);
  }
}

/** Species-specific celebration animation on animPivot */
function applySpeciesJoyAnimation(
  profile: CreatureMotionProfile,
  joyTimer: number,
  animPivot: THREE.Group,
  rollPivot: THREE.Group,
  spawnParticle?: (color: number, rise: number, spread: number, size: number) => void
) {
  const a = profile.archetype;
  rollPivot.rotation.x = THREE.MathUtils.lerp(rollPivot.rotation.x, 0, 0.15);
  if (a === "wizard_snail") {
    const rear = Math.abs(Math.sin(joyTimer * 0.18));
    animPivot.position.y = rear * 1.8;
    animPivot.scale.set(1.0, 1.0 + rear * 0.14, 1.0);
    animPivot.rotation.set(-0.22 * rear, Math.sin(joyTimer * 0.24) * 0.45, Math.cos(joyTimer * 0.24) * 0.14);
  } else if (a === "rolling_sphere") {
    const hop = Math.abs(Math.sin(joyTimer * 0.26));
    animPivot.position.y = hop * 3.0;
    rollPivot.rotation.x += 0.22;
    animPivot.rotation.set(0, 0, Math.sin(joyTimer * 0.3) * 0.14);
  } else if (a === "sky_jellyfish" || a === "flame_spirit") {
    animPivot.position.y = profile.baseHoverY + 1.8 + Math.sin(joyTimer * 0.28) * 1.8;
    setSquashStretch(animPivot, 1.0 + Math.sin(joyTimer * 0.3) * 0.14);
    animPivot.rotation.set(0.12, joyTimer * 0.14, Math.sin(joyTimer * 0.25) * 0.12);
  } else {
    const hop = Math.abs(Math.sin(joyTimer * 0.26));
    animPivot.position.y = hop * 3.8;
    setSquashStretch(animPivot, hop > 0.4 ? 1.12 : 0.9);
    animPivot.rotation.set(0, (65 - joyTimer) * 0.08, Math.sin(joyTimer * 0.35) * 0.12);
  }
  if (Math.random() < 0.2 && spawnParticle) {
    spawnParticle(0xfde047, 0.45, 9, 0.85);
  }
}

/** Species-specific training / battle action animation */
function applySpeciesWorkAnimation(
  profile: CreatureMotionProfile,
  time: number,
  animPivot: THREE.Group,
  rollPivot: THREE.Group,
  spawnParticle?: (color: number, rise: number, spread: number, size: number) => void
) {
  const a = profile.archetype;
  if (a === "rolling_sphere") {
    animPivot.position.y = Math.abs(Math.sin(time * 0.28)) * 1.5;
    setSquashStretch(animPivot, 1.0);
    animPivot.rotation.set(0.15, Math.sin(time * 0.12) * 0.2, 0);
    rollPivot.rotation.x += 0.38;
  } else if (a === "wizard_snail") {
    const surge = Math.abs(Math.sin(time * 0.18));
    animPivot.position.y = surge * 2.2;
    animPivot.scale.set(1.0 - surge * 0.06, 1.0 + surge * 0.16, 1.0 - surge * 0.06);
    animPivot.rotation.set(-0.25 * surge, Math.sin(time * 0.15) * 0.5, Math.cos(time * 0.22) * 0.12);
  } else if (a === "flame_spirit" || a === "sky_jellyfish") {
    const burst = Math.sin(time * 0.32);
    animPivot.position.y = profile.baseHoverY + 1.5 + burst * 1.8;
    setSquashStretch(animPivot, 1.0 + burst * 0.16);
    animPivot.rotation.set(0.32 * Math.max(0, burst), Math.sin(time * 0.22) * 0.4, Math.cos(time * 0.26) * 0.16);
  } else if (a === "plant_bloom") {
    const leap = Math.abs(Math.sin(time * 0.24));
    animPivot.position.y = leap * 2.4;
    setSquashStretch(animPivot, 1.0 + leap * 0.12);
    animPivot.rotation.set(0.16 * leap, time * 0.12, Math.sin(time * 0.3) * 0.2);
  } else {
    // spiky_orb & chirpy_bird: athletic lunges & energetic strikes
    const strike = Math.abs(Math.sin(time * 0.28));
    animPivot.position.y = strike * 3.2;
    setSquashStretch(animPivot, strike > 0.35 ? 1.15 : 0.85);
    animPivot.rotation.set(strike * 0.26, Math.sin(time * 0.2) * 0.35, Math.sin(time * 0.32) * 0.14);
  }
  if (Math.random() < 0.28 && spawnParticle) {
    spawnParticle(profile.particleColor, 0.42, 10, 0.95);
  }
}

type CreatureArchetype =
  | "spiky_orb"
  | "wizard_snail"
  | "plant_bloom"
  | "flame_spirit"
  | "rolling_sphere"
  | "sky_jellyfish"
  | "chirpy_bird";

interface CreatureMotionProfile {
  archetype: CreatureArchetype;
  walkSpeed: number;
  baseHoverY: number;
  particleColor: number;
}

const CREATURE_PROFILES: Record<string, CreatureMotionProfile> = {
  "/models/model_01.glb": {
    archetype: "spiky_orb",
    walkSpeed: 0.16,
    baseHoverY: 0,
    particleColor: 0xc4bda7,
  },
  "/models/model_02.glb": {
    archetype: "wizard_snail",
    walkSpeed: 0.11,
    baseHoverY: 0,
    particleColor: 0xc084fc,
  },
  "/models/model_03.glb": {
    archetype: "plant_bloom",
    walkSpeed: 0.15,
    baseHoverY: 0,
    particleColor: 0x86efac,
  },
  "/models/model_04.glb": {
    archetype: "flame_spirit",
    walkSpeed: 0.21,
    baseHoverY: 3.0,
    particleColor: 0xfb923c,
  },
  "/models/model_05.glb": {
    archetype: "rolling_sphere",
    walkSpeed: 0.19,
    baseHoverY: 0,
    particleColor: 0xd6d3d1,
  },
  "/models/model_06.glb": {
    archetype: "sky_jellyfish",
    walkSpeed: 0.17,
    baseHoverY: 4.4,
    particleColor: 0x67e8f9,
  },
  "/models/model_07.glb": {
    archetype: "chirpy_bird",
    walkSpeed: 0.18,
    baseHoverY: 0,
    particleColor: 0xe2e8f0,
  },
};

const DEFAULT_CREATURE_PROFILE: CreatureMotionProfile = CREATURE_PROFILES["/models/model_01.glb"];

interface MonsterRendererProps {
  monster: Monster;
  animationState: "idle" | "work" | "sleep" | "dead" | "still";
  size?: number; // Visual size in pixels
  isSummonMode?: boolean;
  offsetX?: number; // X offset in 3D space
  isRanchTop?: boolean; // Only allow tap-to-move in ranch top screen
  thrownItem?: "COFFEE" | "ENERGY_DRINK" | "PIZZA" | "BANANA" | null;
  thrownItemTarget?: { x: number; z: number } | null; // Target 3D coordinates on ground
  thrownItemId?: number; // Unique ID of the throw action to prevent double triggers
  onItemCatch?: () => void;
  onItemTimeout?: () => void;
  onThrowExecute?: (coords: { x: number; z: number }) => void;
  /**
   * Optional custom Y‑axis rotation (radians) for developer mode.
   * When provided, it overrides the internal animation rotation.
   */
  customRotationY?: number;
  /** Optional showcase mode to play in-place walk/idle choreography */
  showcaseMotion?: "walk" | "idle";
  /** Dedicated close-up battle framing that fits full monster + tall hats + feet with zero clipping */
  isBattleStage?: boolean;
}

export const MonsterRenderer: React.FC<MonsterRendererProps> = React.memo(({
  monster,
  animationState,
  size,
  isSummonMode,
  offsetX,
  isRanchTop,
  thrownItem,
  thrownItemTarget,
  thrownItemId,
  onItemCatch,
  onItemTimeout,
  onThrowExecute,
  customRotationY,
  showcaseMotion,
  isBattleStage,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);

  // Synchronize Props using useRef to prevent WebGL scene rebuilds on function/state updates
  const monsterRef = useRef(monster);
  const animationStateRef = useRef(animationState);
  const thrownItemRef = useRef(thrownItem);
  const thrownItemTargetRef = useRef(thrownItemTarget);
  const onItemCatchRef = useRef(onItemCatch);
  const onItemTimeoutRef = useRef(onItemTimeout);
  const onThrowExecuteRef = useRef(onThrowExecute);
  const customRotationYRef = useRef(customRotationY);
  const showcaseMotionRef = useRef(showcaseMotion);

  useEffect(() => {
    monsterRef.current = monster;
    animationStateRef.current = animationState;
    thrownItemRef.current = thrownItem;
    thrownItemTargetRef.current = thrownItemTarget;
    onItemCatchRef.current = onItemCatch;
    onItemTimeoutRef.current = onItemTimeout;
    onThrowExecuteRef.current = onThrowExecute;
    customRotationYRef.current = customRotationY;
    showcaseMotionRef.current = showcaseMotion;
  }, [monster, animationState, thrownItem, thrownItemTarget, onItemCatch, onItemTimeout, onThrowExecute, customRotationY, showcaseMotion]);

  // Throw animation event bridge
  const triggerThrowRef = useRef<((item: "COFFEE" | "ENERGY_DRINK" | "PIZZA" | "BANANA", target: { x: number; z: number }) => void) | null>(null);
  const lastThrownItemIdRef = useRef<number>(0);

  useEffect(() => {
    if (thrownItem && thrownItemTarget && thrownItemId && thrownItemId !== lastThrownItemIdRef.current) {
      lastThrownItemIdRef.current = thrownItemId;
      if (triggerThrowRef.current) {
        triggerThrowRef.current(thrownItem, thrownItemTarget);
      }
    }
  }, [thrownItem, thrownItemTarget, thrownItemId]);

  const equipmentRef = useRef<MonsterEquipment | undefined>(monster.equipment);
  const rebuildEquipmentRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    equipmentRef.current = monster.equipment;
    if (rebuildEquipmentRef.current) {
      rebuildEquipmentRef.current();
    }
  }, [monster.equipment?.head, monster.equipment?.face, monster.equipment?.aura]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    // --- 1. Scene, Camera, Renderer Setup ---
    const scene = new THREE.Scene();
    
    let width = size || container.clientWidth || 300;
    let height = size || container.clientHeight || 300;

    const camera = new THREE.PerspectiveCamera(40, width / height, 1, 1000);
    
    // Position camera initially
    const ox = offsetX || 0;
    const lookTargetY = isBattleStage ? 12.5 : !isSummonMode && size && size >= 360 ? 13 : 16;
    if (isSummonMode) {
      camera.position.set(-ox, 70, 160); // High and far start position
    } else if (isBattleStage) {
      // Full-body hero framing for Battle Stage: big monster, tall hats & feet 100% unclipped!
      camera.position.set(-ox, 19, 64);
    } else if (size && size >= 360) {
      camera.position.set(-ox, 20, 56);
    } else if (size) {
      camera.position.set(-ox, 34, 85);
    } else if (isRanchTop) {
      // Natural medium-distance ranch pasture framing so monster sits grounded in the open meadow
      camera.position.set(-ox, 54, 140);
    } else {
      camera.position.set(-ox, 42, 105);
    }
    
    const renderer = new THREE.WebGLRenderer({
      antialias: !isBattleStage && !!size,
      alpha: true,
      powerPreference: "high-performance",
    });
    renderer.setSize(width, height);
    // Keep pixelRatio at 1.0 on fullscreen & dual-monster battle canvases -> halves WebKitGTK GPU fill-rate with crisp 1280x720 output!
    renderer.setPixelRatio(isBattleStage || !size ? 1 : Math.min(window.devicePixelRatio || 1, 1.25));
    // Disable expensive 2nd-pass shadow map (we render a crisp soft contact shadow disc instead -> 50% less GPU work!)
    renderer.shadowMap.enabled = false;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.18;
    while (container.firstChild) {
      container.removeChild(container.firstChild);
    }
    container.appendChild(renderer.domElement);

    const handleResize = () => {
      if (size) return;
      const w = container.clientWidth;
      const h = container.clientHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      camera.lookAt(-ox, lookTargetY, 0);
      renderer.setSize(w, h);
    };

    window.addEventListener("resize", handleResize);
    let resizeTimeout: number;
    if (!size) {
      resizeTimeout = window.setTimeout(handleResize, 100);
    }

    // --- 2. Lighting ---
    // Balanced ambient & key lights so pastel models keep rich surface detail
    const ambientLight = new THREE.AmbientLight(0xffffff, isSummonMode ? 0.9 : 1.45);
    scene.add(ambientLight);

    // Hemisphere light for soft sky & ground ambient gradient
    const hemiLight = new THREE.HemisphereLight(0xffffff, 0x444455, isSummonMode ? 0.6 : 1.1);
    hemiLight.position.set(0, 50, 0);
    scene.add(hemiLight);

    // Main directional sunlight (contact shadow disc handles ground shadow at 0 extra geometry cost)
    const dirLight = new THREE.DirectionalLight(0xfff8ea, isSummonMode ? 1.2 : 2.1);
    dirLight.position.set(30, 80, 50);
    dirLight.castShadow = false;
    scene.add(dirLight);

    // Front fill light to illuminate front faces clearly
    const fillLight = new THREE.DirectionalLight(0xffffff, isSummonMode ? 0.6 : 1.0);
    fillLight.position.set(-20, 40, 60);
    scene.add(fillLight);

    // --- 3. Platform Stage (Soft Radial Contact Shadow Disc — zero extra 400k-tri shadow pass!) ---
    const stageGroup = new THREE.Group();
    scene.add(stageGroup);

    // Pure untextured soft black contact shadow (2 concentric black discs — ZERO textures, 100% pure black shadow!)
    const ground = new THREE.Group();
    ground.position.y = 0.08;

    const outerShadowGeom = new THREE.CircleGeometry(11.5, 28);
    const outerShadowMat = new THREE.MeshBasicMaterial({
      color: 0x000000,
      transparent: true,
      opacity: 0.18,
      depthWrite: false,
    });
    const outerShadowMesh = new THREE.Mesh(outerShadowGeom, outerShadowMat);
    outerShadowMesh.rotation.x = -Math.PI / 2;
    ground.add(outerShadowMesh);

    const innerShadowGeom = new THREE.CircleGeometry(7.8, 28);
    const innerShadowMat = new THREE.MeshBasicMaterial({
      color: 0x000000,
      transparent: true,
      opacity: 0.28,
      depthWrite: false,
    });
    const innerShadowMesh = new THREE.Mesh(innerShadowGeom, innerShadowMat);
    innerShadowMesh.rotation.x = -Math.PI / 2;
    innerShadowMesh.position.y = 0.02;
    ground.add(innerShadowMesh);

    if (!isSummonMode) {
      stageGroup.add(ground);
    }

    // Soft 3D Summoning Light Shaft & Swirling Energy Motes
    let summonRitualGroup: THREE.Group | null = null;
    let summonBeam: THREE.Mesh | null = null;
    const summonMotes: Array<{ mesh: THREE.Mesh; angle: number; radius: number; speed: number; ySpeed: number; baseY: number }> = [];

    if (isSummonMode) {
      summonRitualGroup = new THREE.Group();
      stageGroup.add(summonRitualGroup);

      // 1. Soft Vertical Summoning Light Shaft rising cleanly from the centered stone basin
      const beamGeom = new THREE.CylinderGeometry(8.5, 9.5, 110, 24, 1, true);
      const beamMat = new THREE.MeshBasicMaterial({
        color: 0xffe49e,
        transparent: true,
        opacity: 0.2,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      summonBeam = new THREE.Mesh(beamGeom, beamMat);
      summonBeam.position.y = 52;
      summonRitualGroup.add(summonBeam);

      // 2. 32 Swirling Rising 3D Magic Energy Motes (No mismatched floating pedestal rings!)
      const moteGeom = new THREE.OctahedronGeometry(0.65, 0);
      for (let i = 0; i < 32; i++) {
        const moteMat = new THREE.MeshBasicMaterial({
          color: i % 3 === 0 ? 0x67e8f9 : i % 3 === 1 ? 0xfde68a : 0xffffff,
          transparent: true,
          opacity: 0.88,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        });
        const mote = new THREE.Mesh(moteGeom, moteMat);
        const angle = (i / 32) * Math.PI * 2;
        const radius = 5.5 + (i % 4) * 2.2;
        const baseY = (i / 32) * 44;
        mote.position.set(Math.cos(angle) * radius, baseY, Math.sin(angle) * radius);
        summonRitualGroup.add(mote);
        summonMotes.push({
          mesh: mote,
          angle,
          radius,
          speed: 0.032 + (i % 4) * 0.01,
          ySpeed: 0.28 + (i % 3) * 0.12,
          baseY,
        });
      }
    }

    // --- 4. 3D GLB Monster Model Loading ---
    const monsterGroup = new THREE.Group();
    scene.add(monsterGroup);

    // Nested pivots for non-destructive species animations:
    // monsterGroup (world X/Z + heading Y) -> animPivot (ground hover, pitch/roll, squash-stretch)
    // -> rollPivot (geometric mid-height rolling spin) -> modelPivot (GLB front rotation offset) -> model
    const animPivot = new THREE.Group();
    const rollPivot = new THREE.Group();
    rollPivot.position.y = 11;
    animPivot.add(rollPivot);
    monsterGroup.add(animPivot);

    // Scale down initially if summoning
    if (isSummonMode) {
      monsterGroup.scale.set(0.001, 0.001, 0.001);
    }

    let mixer: THREE.AnimationMixer | null = null;
    const voxels: THREE.Mesh[] = [];
    const voxelInitialPositions: THREE.Vector3[] = [];
    const materialsCache: { [color: string]: THREE.MeshPhongMaterial } = {};

    const modelPath = monster.modelPath || getModelPathForLanguage(monster.language);
    const creatureProfile = CREATURE_PROFILES[modelPath] || DEFAULT_CREATURE_PROFILE;
    let isDisposed = false;
    let lastFrameTs = 0;
    let stillRenderedOnce = false;
    let lastRenderedStillRot: number | undefined = undefined;
    let modelAttached = false;
    let equipmentHandle: Equipment3DHandle | null = null;
    let modelHalfSize = { x: 10, y: 11, z: 10 };

    const rebuildEquipment = () => {
      if (isDisposed) return;
      if (equipmentHandle) {
        rollPivot.remove(equipmentHandle.group);
        equipmentHandle.dispose();
        equipmentHandle = null;
      }
      equipmentHandle = buildMonsterEquipment3D(equipmentRef.current, modelHalfSize, modelPath);
      rollPivot.add(equipmentHandle.group);
      stillRenderedOnce = false;
    };
    rebuildEquipmentRef.current = rebuildEquipment;

    const attachGltfModel = (gltf: GLTF) => {
      if (isDisposed) return;
      const model = cloneSkinnedObject(gltf.scene);

      // Calculate bounding box and scale to standard height (~22 units)
      const box = new THREE.Box3().setFromObject(model);
      const sizeVec = new THREE.Vector3();
      box.getSize(sizeVec);
      const maxDim = Math.max(sizeVec.x, sizeVec.y, sizeVec.z);

      const targetSize = 22;
      const scaleFactor = maxDim > 0 ? targetSize / maxDim : 1;
      model.scale.setScalar(scaleFactor);

      // Center model and position directly on ground (y = 0)
      const center = new THREE.Vector3();
      box.getCenter(center);
      model.position.x = -center.x * scaleFactor;
      model.position.y = -box.min.y * scaleFactor;
      model.position.z = -center.z * scaleFactor;

      const modelMidY = (sizeVec.y * scaleFactor) * 0.5 || 11;
      rollPivot.position.y = modelMidY;

      model.traverse((child) => {
        if ((child as THREE.Mesh).isMesh) {
          const mesh = child as THREE.Mesh;
          mesh.castShadow = false;
          mesh.receiveShadow = false;
        }
      });

      // Setup GLTF animation clips if available
      if (gltf.animations && gltf.animations.length > 0) {
        mixer = new THREE.AnimationMixer(model);
        const action = mixer.clipAction(gltf.animations[0]);
        action.play();
      }

      // Rotate inside centered pivot so +Z is each GLB model's true front face
      while (rollPivot.children.length > 0) {
        rollPivot.remove(rollPivot.children[0]);
      }
      const modelPivot = new THREE.Group();
      modelPivot.position.y = -modelMidY;
      modelPivot.add(model);
      modelPivot.rotation.y = MODEL_FRONT_ROTATION_Y[modelPath] ?? 0;
      rollPivot.add(modelPivot);

      // Compute oriented bounding half-sizes in rollPivot space so 3D accessories snap cleanly to any species
      modelPivot.updateMatrixWorld(true);
      const orientedBox = new THREE.Box3().setFromObject(modelPivot);
      const orientedSize = new THREE.Vector3();
      orientedBox.getSize(orientedSize);
      modelHalfSize = {
        x: Math.max(7, orientedSize.x * 0.5),
        y: Math.max(8, orientedSize.y * 0.5),
        z: Math.max(7, orientedSize.z * 0.5),
      };
      rebuildEquipment();

      modelAttached = true;
      stillRenderedOnce = false;
    };

    const buildVoxelFallback = () => {
      if (isDisposed) return;
      const grid = monster.pixelGrid;
      const voxelSize = 2.6;
      const thickness = 3.5;
      const boxGeom = new THREE.BoxGeometry(voxelSize, voxelSize, thickness);
      const startX = -((12 * voxelSize) / 2) + voxelSize / 2;
      const startY = (12 * voxelSize) - voxelSize / 2;

      for (let r = 0; r < 12; r++) {
        for (let c = 0; c < 12; c++) {
          const color = grid[r][c];
          if (color !== "transparent") {
            let voxelColor = color;
            if (animationState === "dead") {
              if (color === "#000000") voxelColor = "#1c1c1c";
              else if (color === monster.primaryColor) voxelColor = "#666666";
              else voxelColor = "#aaaaaa";
            }
            if (!materialsCache[voxelColor]) {
              materialsCache[voxelColor] = new THREE.MeshPhongMaterial({
                color: new THREE.Color(voxelColor),
                shininess: 25,
                flatShading: true,
              });
            }
            const mesh = new THREE.Mesh(boxGeom, materialsCache[voxelColor]);
            mesh.position.set(startX + c * voxelSize, startY - r * voxelSize + 3.0, 0);
            mesh.castShadow = true;
            mesh.receiveShadow = true;
            monsterGroup.add(mesh);
            voxels.push(mesh);
            voxelInitialPositions.push(mesh.position.clone());
          }
        }
      }
    };

    // Synchronous mount if already preloaded in RAM -> ZERO pop-in delay on screen switches!
    const cachedGltf = gltfReadyCache.get(modelPath);
    if (cachedGltf) {
      attachGltfModel(cachedGltf);
    } else {
      loadCachedGLTF(modelPath)
        .then((gltf) => attachGltfModel(gltf))
        .catch((err) => {
          console.warn(`Failed to load GLB model at ${modelPath}, fallback to voxel representation`, err);
          buildVoxelFallback();
        });
    }

    camera.lookAt(-ox, lookTargetY, 0);

    // --- 5. Particles Group ---
    const particleGroup = new THREE.Group();
    scene.add(particleGroup);
    const particleGeom = new THREE.BoxGeometry(1.2, 1.2, 1.2);
    const activeParticles: { mesh: THREE.Mesh; velocity: THREE.Vector3; life: number; maxLife: number }[] = [];

    const spawnAmbientParticle = (color: number, rise: number, spread: number, pSize: number) => {
      if (activeParticles.length >= 40) return;
      const mat = new THREE.MeshBasicMaterial({
        color,
        transparent: true,
        opacity: 0.78,
      });
      const geom = new THREE.BoxGeometry(pSize, pSize, pSize);
      const pMesh = new THREE.Mesh(geom, mat);
      pMesh.position.set(
        monsterPos.x + (Math.random() - 0.5) * spread * 2,
        2.0 + animPivot.position.y + Math.random() * 4,
        monsterPos.z + (Math.random() - 0.5) * spread
      );
      particleGroup.add(pMesh);
      activeParticles.push({
        mesh: pMesh,
        velocity: new THREE.Vector3(
          (Math.random() - 0.5) * 0.2,
          rise + Math.random() * 0.25,
          (Math.random() - 0.5) * 0.2
        ),
        life: 0,
        maxLife: 24 + Math.random() * 18,
      });
    };

    const spawnSleepParticle = () => {
      if (activeParticles.length >= 40) return;
      const mat = new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.6,
      });
      const geom = new THREE.BoxGeometry(1.1, 1.1, 1.1);
      const pMesh = new THREE.Mesh(geom, mat);
      pMesh.position.set(
        8 + Math.random() * 4,
        22,
        (Math.random() - 0.5) * 4
      );
      particleGroup.add(pMesh);
      activeParticles.push({
        mesh: pMesh,
        velocity: new THREE.Vector3(0.05 + Math.random() * 0.12, 0.3 + Math.random() * 0.2, 0),
        life: 0,
        maxLife: 60 + Math.random() * 20
      });
    };

    // --- 6. Frame Loops ---
    let frameId: number;
    let time = 0;

    // Throw sprite configuration
    let throwSprite: THREE.Sprite | null = null;
    let throwProgress = 0;
    const throwStart = new THREE.Vector3();
    const throwTarget = new THREE.Vector3();

    // Active food lying on the ground
    let activeFoodSprite: THREE.Sprite | null = null;
    let activeFoodPos = new THREE.Vector3();
    let activeFoodTimer = 0;

    const EMOJI_MAP = {
      COFFEE: "☕",
      ENERGY_DRINK: "⚡",
      PIZZA: "🍕",
      BANANA: "🍌"
    };

    // Helper to clamp movement coordinates strictly inside the open grassy foreground pasture
    const clampToWalkArea = (x: number, z: number) => {
      const minZ = isRanchTop ? 12 : -4;
      const maxZ = isRanchTop ? 30 : 24;
      const clampedZ = Math.max(minZ, Math.min(maxZ, z));
      
      const t = (clampedZ - minZ) / Math.max(1, maxZ - minZ);
      const maxAbsX = isRanchTop ? (14 + t * 10) : (18 + t * 10);
      const clampedX = Math.max(-maxAbsX, Math.min(maxAbsX, x));
      
      return { x: clampedX, z: clampedZ };
    };

    const initialPos = clampToWalkArea(2, isRanchTop ? 18 : 6);
    const monsterPos = new THREE.Vector3(initialPos.x, 0, initialPos.z);
    const targetPos = new THREE.Vector3(initialPos.x, 0, initialPos.z);
    let walkState: "idle" | "walk" | "joy" = "idle";
    let idleSubMode: "stand" | "curious" | "emote" = "stand";
    let idleSubTimer = 95;
    let stateTimer = 30; // Wait 0.5s before initial walking
    let walkAnimTime = 0;
    let joyTimer = 0;

    const activeEffects: { mesh: THREE.Mesh; life: number; maxLife: number }[] = [];

    const createTapEffect = (x: number, z: number) => {
      // Create expanding ring
      const geom = new THREE.RingGeometry(0.5, 3.5, 16);
      const mat = new THREE.MeshBasicMaterial({
        color: 0xdfb73c,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.9,
        depthWrite: false
      });
      const ring = new THREE.Mesh(geom, mat);
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(x, 0.3, z);
      scene.add(ring);

      activeEffects.push({
        mesh: ring,
        life: 0,
        maxLife: 25
      });

      // Scatter particles
      for (let i = 0; i < 6; i++) {
        const pMat = new THREE.MeshBasicMaterial({
          color: 0xdfb73c,
          transparent: true,
          opacity: 0.8
        });
        const pGeom = new THREE.BoxGeometry(0.8, 0.8, 0.8);
        const p = new THREE.Mesh(pGeom, pMat);
        p.position.set(x + (Math.random() - 0.5) * 2, 0.5, z + (Math.random() - 0.5) * 2);
        scene.add(p);

        activeParticles.push({
          mesh: p,
          velocity: new THREE.Vector3((Math.random() - 0.5) * 0.25, 0.4 + Math.random() * 0.35, (Math.random() - 0.5) * 0.25),
          life: 0,
          maxLife: 20 + Math.random() * 10
        });
      }
    };

    // Click handler for tap movement
    const raycaster = new THREE.Raycaster();
    const mouse = new THREE.Vector2();

    const onPointerDown = (event: PointerEvent) => {
      const rect = container.getBoundingClientRect();
      const x = event.clientX - rect.left;
      const y = event.clientY - rect.top;

      mouse.x = (x / rect.width) * 2 - 1;
      mouse.y = -(y / rect.height) * 2 + 1;

      raycaster.setFromCamera(mouse, camera);
      const intersects = raycaster.intersectObject(ground);

      if (intersects.length > 0) {
        const point = intersects[0].point;
        const clamped = clampToWalkArea(point.x, point.z);
        const targetX = clamped.x;
        const targetZ = clamped.z;

        if (onThrowExecuteRef.current) {
          onThrowExecuteRef.current({ x: targetX, z: targetZ });
        } else {
          if (!isRanchTop || animationStateRef.current !== "idle" || size) return;
          targetPos.set(targetX, 0, targetZ);
          walkState = "walk";
          stateTimer = 400; // Limit walk duration to prevent getting stuck
          createTapEffect(targetX, targetZ);
        }
      }
    };

    container.addEventListener("pointerdown", onPointerDown);

    triggerThrowRef.current = (item, target) => {
      if (throwSprite || activeFoodSprite) return;
      const emoji = EMOJI_MAP[item];
      if (emoji) {
        throwProgress = 0;
        throwStart.set(camera.position.x, camera.position.y - 4, camera.position.z - 15);
        throwTarget.set(target.x, 0.4, target.z);

        const canvas = document.createElement("canvas");
        canvas.width = 64;
        canvas.height = 64;
        const ctx = canvas.getContext("2d")!;
        ctx.font = "48px sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(emoji, 32, 32);

        const texture = new THREE.CanvasTexture(canvas);
        const mat = new THREE.SpriteMaterial({ map: texture, transparent: true });
        throwSprite = new THREE.Sprite(mat);
        throwSprite.scale.set(6, 6, 1);
        throwSprite.position.copy(throwStart);
        scene.add(throwSprite);
      }
    };

    const minFrameMs = isBattleStage ? 42 : 29;
    const animate = (now = 0) => {
      frameId = requestAnimationFrame(animate);

      // Pause 3D rendering when window/tab is hidden (0% background CPU/GPU!)
      if (typeof document !== "undefined" && document.hidden) return;

      // Throttle to ~24fps on dual-monster battle stage, ~33fps elsewhere -> silky smooth with minimal GPU load!
      if (lastFrameTs && now - lastFrameTs < minFrameMs) return;
      lastFrameTs = now;

      // Static "still" mode: render once after model attaches (and if rotation changes), then 0% GPU!
      if (animationStateRef.current === "still") {
        const curRot = customRotationYRef.current ?? 0;
        if (stillRenderedOnce && modelAttached && lastRenderedStillRot === curRot) {
          return;
        }
        monsterPos.set(0, 0, 0);
        monsterGroup.position.set(0, 0, 0);
        monsterGroup.rotation.set(0, curRot, 0);
        animPivot.position.set(0, 0, 0);
        animPivot.scale.set(1, 1, 1);
        animPivot.rotation.set(0, 0, 0);
        rollPivot.rotation.set(0, 0, 0);
        ground.position.set(0, 0.08, 0);
        ground.scale.setScalar(1);
        renderer.render(scene, camera);
        if (modelAttached) {
          stillRenderedOnce = true;
          lastRenderedStillRot = curRot;
        }
        return;
      }

      stillRenderedOnce = false;
      time += 1.8;

      if (mixer) {
        mixer.update(0.03);
      }

      // Update throw sprite physics
      if (throwSprite) {
        throwProgress += 0.055; // Faster throw
        throwSprite.position.lerpVectors(throwStart, throwTarget, throwProgress);
        const height = Math.sin(throwProgress * Math.PI) * 15; // Higher arc
        throwSprite.position.y += height;
        throwSprite.material.rotation = throwProgress * Math.PI * 6;

        if (throwProgress >= 1.0) {
          // Lands on ground! Transfer throwSprite to activeFoodSprite
          activeFoodSprite = throwSprite;
          activeFoodPos.copy(throwTarget);
          activeFoodTimer = 600; // 10 seconds timeout
          throwSprite = null;
        }
      }

      // Update food lying on ground
      if (activeFoodSprite) {
        activeFoodTimer--;
        
        // Gentle bobbing and spinning
        activeFoodSprite.position.y = 0.5 + Math.abs(Math.sin(time * 0.05)) * 0.5;
        activeFoodSprite.material.rotation = Math.sin(time * 0.02) * 0.2;

        const distToMonster = monsterPos.distanceTo(activeFoodPos);

        if (distToMonster < 6.5) {
          // Monster catches/eats it!
          scene.remove(activeFoodSprite);
          activeFoodSprite.material.map?.dispose();
          activeFoodSprite.material.dispose();
          activeFoodSprite = null;

          // Sparkle capture particles
          for (let i = 0; i < 8; i++) {
            const pMat = new THREE.MeshBasicMaterial({
              color: 0xffeb3b,
              transparent: true,
              opacity: 0.9
            });
            const pGeom = new THREE.BoxGeometry(0.7, 0.7, 0.7);
            const p = new THREE.Mesh(pGeom, pMat);
            p.position.copy(monsterPos).add(new THREE.Vector3((Math.random() - 0.5) * 3, 2 + (Math.random() - 0.5) * 3, (Math.random() - 0.5) * 3));
            scene.add(p);
            activeParticles.push({
              mesh: p,
              velocity: new THREE.Vector3((Math.random() - 0.5) * 0.3, 0.3 + Math.random() * 0.3, (Math.random() - 0.5) * 0.3),
              life: 0,
              maxLife: 15 + Math.random() * 10
            });
          }

          // Trigger joy animation
          walkState = "joy";
          joyTimer = 65;

          if (onItemCatchRef.current) {
            onItemCatchRef.current();
          }
        } else if (activeFoodTimer <= 0) {
          // Timeout! Fade away and reclaim
          scene.remove(activeFoodSprite);
          activeFoodSprite.material.map?.dispose();
          activeFoodSprite.material.dispose();
          activeFoodSprite = null;

          if (onItemTimeoutRef.current) {
            onItemTimeoutRef.current();
          }
        }
      }

      if (animationStateRef.current !== "idle") {
        monsterPos.set(0, 0, 0);
        walkState = "idle";
      }

      if (summonRitualGroup) {
        summonRitualGroup.rotation.y = time * 0.002;
      }

      // Update particles
      for (let i = activeParticles.length - 1; i >= 0; i--) {
        const p = activeParticles[i];
        p.mesh.position.add(p.velocity);
        p.life++;
        p.mesh.scale.setScalar(1.0 - p.life / p.maxLife);
        
        if (animationStateRef.current === "sleep") {
          p.mesh.position.x += Math.sin(p.life * 0.08) * 0.06;
        }

        if (p.life >= p.maxLife) {
          particleGroup.remove(p.mesh);
          p.mesh.geometry.dispose();
          (p.mesh.material as THREE.Material).dispose();
          activeParticles.splice(i, 1);
        }
      }

      // States based animations
      if (isSummonMode) {
        // Dramatic 4-second Summoning Ritual (240 frames)
        const t = Math.min(1, time / 240);
        const easeOut = 1 - Math.pow(1 - t, 3);

        // 1. Grounded camera aligned directly with the centered stone basin in /shrine-altar-summon.jpg
        camera.position.x = -ox;
        camera.position.y = 19 - 2 * easeOut;
        camera.position.z = 78 - 12 * easeOut;
        camera.lookAt(-ox, 13.5, 0);

        // 2. Monster rises straight up out of the glowing stone summoning basin!
        const currentScale = 0.08 + 0.92 * easeOut;
        monsterGroup.scale.set(currentScale, currentScale, currentScale);
        monsterGroup.position.set(0, -6 + easeOut * 11, 0);

        // Fast magical spin that gracefully decelerates to face directly forward (+Z)
        const remainingSpins = Math.pow(1 - easeOut, 2) * Math.PI * 6;
        monsterGroup.rotation.y = customRotationYRef.current !== undefined
          ? customRotationYRef.current
          : remainingSpins;

        // 3. Animate the Light Shaft & Swirling Energy Motes
        if (summonBeam) {
          const beamMat = summonBeam.material as THREE.MeshBasicMaterial;
          // Bright surge during materialization, then gentle glowing halo
          beamMat.opacity = t < 0.75 ? (0.18 + Math.sin(t * Math.PI) * 0.34) : Math.max(0.12, 0.42 - (t - 0.75) * 1.1);
          const beamRadius = 1.15 - easeOut * 0.25;
          summonBeam.scale.set(beamRadius, 1, beamRadius);
        }
        summonMotes.forEach((m) => {
          m.angle += m.speed;
          const y = (m.baseY + time * m.ySpeed) % 52;
          const spiralR = m.radius * (1.15 - (y / 52) * 0.45);
          m.mesh.position.set(Math.cos(m.angle) * spiralR, y, Math.sin(m.angle) * spiralR);
          m.mesh.rotation.x += 0.08;
          m.mesh.rotation.y += 0.1;
        });

        // 4. Dramatic lighting crescendo
        dirLight.intensity = 1.2 + Math.sin(easeOut * Math.PI) * 2.4 + easeOut * 1.4;
        ambientLight.intensity = 0.55 + easeOut * 0.65;

        applySpeciesIdleAnimation(creatureProfile, time, "emote", animPivot, rollPivot);
      }
      else if (animationStateRef.current === "idle" && showcaseMotionRef.current === "walk") {
        // Showcase mode: run full in-place species walk choreography at a 3/4 view angle
        monsterPos.set(0, 0, 0);
        monsterGroup.position.set(0, 0, 0);
        monsterGroup.rotation.set(0, customRotationYRef.current ?? 0.38, 0);
        applySpeciesWalkAnimation(creatureProfile, time, creatureProfile.walkSpeed, animPivot, rollPivot, spawnAmbientParticle);
      }
      else if (animationStateRef.current === "idle" && customRotationYRef.current !== undefined) {
        // Battle Arena & Lobby facing mode: preserve exact battle yaw + run species-specific living idle!
        monsterPos.set(0, 0, 0);
        monsterGroup.position.set(0, 0, 0);
        monsterGroup.rotation.set(0, customRotationYRef.current, 0);
        applySpeciesIdleAnimation(creatureProfile, time, "stand", animPivot, rollPivot, spawnAmbientParticle);
      }
      else if (animationStateRef.current === "idle") {
        // If there is food on the ground, override target destination!
        // Do NOT override if already eating/celebrating (walkState === "joy")
        if (activeFoodSprite && walkState !== "joy") {
          walkState = "walk";
          targetPos.copy(activeFoodPos);
          stateTimer = 400; // Extend timer to keep walking to food
        }

        // Update tap effects inside loop
        for (let i = activeEffects.length - 1; i >= 0; i--) {
          const eff = activeEffects[i];
          eff.life++;
          const progress = eff.life / eff.maxLife;
          eff.mesh.scale.setScalar(1.0 + progress * 2.2);
          (eff.mesh.material as THREE.MeshBasicMaterial).opacity = 0.9 * (1.0 - progress);
          if (eff.life >= eff.maxLife) {
            scene.remove(eff.mesh);
            eff.mesh.geometry.dispose();
            (eff.mesh.material as THREE.Material).dispose();
            activeEffects.splice(i, 1);
          }
        }

        // State machine for walking / standing / micro-emotes
        stateTimer--;
        if (stateTimer <= 0) {
          if (walkState === "idle") {
            walkState = "walk";
            // Strictly clamp walking inside the open grassy foreground pasture (never climbing fences/trees/hills!)
            const randZ = isRanchTop ? (10 + Math.random() * 18) : (-4 + Math.random() * 24);
            const t = Math.max(0, Math.min(1, (randZ - 10) / 18));
            const maxAbsX = isRanchTop ? (14 + t * 10) : (16 + t * 10);
            const randX = (Math.random() * 2 - 1) * maxAbsX;
            targetPos.set(randX, 0, randZ);
            stateTimer = 120 + Math.floor(Math.random() * 180); // walk 2~5s
          } else {
            walkState = "idle";
            idleSubMode = "stand";
            idleSubTimer = 70 + Math.floor(Math.random() * 80);
            stateTimer = 90 + Math.floor(Math.random() * 130);
          }
        }

        if (walkState === "walk") {
          walkAnimTime += 1;
          const dir = new THREE.Vector3().subVectors(targetPos, monsterPos);
          const dist = dir.length();
          if (dist > 0.5) {
            dir.normalize();
            const speed = creatureProfile.walkSpeed;
            monsterPos.addScaledVector(dir, speed);

            // Smooth turn to face movement direction
            const targetRotation = Math.atan2(dir.x, dir.z);
            let diff = targetRotation - monsterGroup.rotation.y;
            diff = Math.atan2(Math.sin(diff), Math.cos(diff));
            monsterGroup.rotation.y += diff * 0.08;

            applySpeciesWalkAnimation(creatureProfile, walkAnimTime, speed, animPivot, rollPivot, spawnAmbientParticle);
          } else {
            walkState = "joy";
            joyTimer = 55;
          }
        } else if (walkState === "joy") {
          joyTimer--;
          applySpeciesJoyAnimation(creatureProfile, joyTimer, animPivot, rollPivot, spawnAmbientParticle);

          if (joyTimer <= 0) {
            walkState = "idle";
            idleSubMode = "stand";
            idleSubTimer = 80;
            stateTimer = 90 + Math.floor(Math.random() * 120);
          }
        } else {
          walkAnimTime = 0;
          idleSubTimer--;
          if (idleSubTimer <= 0) {
            const roll = Math.random();
            idleSubMode = roll < 0.45 ? "stand" : roll < 0.75 ? "curious" : "emote";
            idleSubTimer = 65 + Math.floor(Math.random() * 75);
          }

          // Gently return to facing slightly toward camera
          monsterGroup.rotation.y += (Math.sin(time * 0.01) * 0.06 - monsterGroup.rotation.y) * 0.025;
          applySpeciesIdleAnimation(creatureProfile, time, idleSubMode, animPivot, rollPivot, spawnAmbientParticle);
        }

        // Always clamp monster position to walk area
        const clampedMonster = clampToWalkArea(monsterPos.x, monsterPos.z);
        monsterPos.x = clampedMonster.x;
        monsterPos.z = clampedMonster.z;

        monsterGroup.position.set(monsterPos.x, 0, monsterPos.z);
        monsterGroup.rotation.x = 0;
        monsterGroup.rotation.z = 0;

        voxels.forEach((v, idx) => {
          v.position.copy(voxelInitialPositions[idx]);
          v.rotation.set(0, 0, 0);
        });
      }
      else if (animationStateRef.current === "work") {
        monsterPos.set(0, 0, 0);
        monsterGroup.position.set(0, 0, 0);
        monsterGroup.rotation.set(0, customRotationYRef.current ?? 0, 0);
        applySpeciesWorkAnimation(creatureProfile, time, animPivot, rollPivot, spawnAmbientParticle);
      }
      else if (animationStateRef.current === "sleep") {
        const breathe = Math.sin(time * 0.018);
        monsterPos.set(0, 0, 0);
        monsterGroup.position.set(0, 0, 0);
        monsterGroup.rotation.set(0, -0.22, 0);
        animPivot.position.y = Math.max(0, creatureProfile.baseHoverY * 0.2 + breathe * 0.3);
        setSquashStretch(animPivot, 1.0 + breathe * 0.03);
        animPivot.rotation.set(0.08, 0, Math.sin(time * 0.014) * 0.03);
        rollPivot.rotation.x = THREE.MathUtils.lerp(rollPivot.rotation.x, 0, 0.1);

        if (Math.random() < 0.04) {
          spawnSleepParticle();
        }
      }
      else if (animationStateRef.current === "dead") {
        // GLB monster knock-out topple
        animPivot.position.y = THREE.MathUtils.lerp(animPivot.position.y, 0, 0.1);
        animPivot.scale.set(1, 1, 1);
        animPivot.rotation.set(0, 0, 0);
        rollPivot.rotation.x = THREE.MathUtils.lerp(rollPivot.rotation.x, 0, 0.1);
        monsterGroup.rotation.z = THREE.MathUtils.lerp(monsterGroup.rotation.z, 0.95, 0.08);
        monsterGroup.position.y = THREE.MathUtils.lerp(monsterGroup.position.y, -2.5, 0.08);

        voxels.forEach((v, idx) => {
          const speed = 0.4 + (idx % 6) * 0.08;
          const dirX = Math.sin(idx * 8.2) * 0.35;
          const dirZ = Math.cos(idx * 3.6) * 0.35;

          if (v.position.y > 0) {
            v.position.y -= speed;
            v.position.x += dirX;
            v.position.z += dirZ;
            v.rotation.x += 0.04;
            v.rotation.y += 0.06;
          }
        });

        dirLight.intensity = Math.max(0.4, dirLight.intensity - 0.01);
      }

      // Animate 3D equipped accessories (orbiting crystals, floating halo, wings, blaze ring)
      if (equipmentHandle) {
        equipmentHandle.update(time);
      }

      // Keep soft contact shadow disc grounded beneath the monster
      ground.position.x = monsterGroup.position.x;
      ground.position.z = monsterGroup.position.z;
      const shadowScale = Math.max(0.65, 1.0 - Math.max(0, animPivot.position.y) * 0.045);
      ground.scale.setScalar(shadowScale);

      renderer.render(scene, camera);
    };

    animate();

    return () => {
      isDisposed = true;
      rebuildEquipmentRef.current = null;
      if (equipmentHandle) {
        rollPivot.remove(equipmentHandle.group);
        equipmentHandle.dispose();
        equipmentHandle = null;
      }
      cancelAnimationFrame(frameId);
      window.removeEventListener("resize", handleResize);
      if (resizeTimeout) window.clearTimeout(resizeTimeout);
      container.removeEventListener("pointerdown", onPointerDown);
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
      renderer.dispose();
      
      outerShadowGeom.dispose();
      outerShadowMat.dispose();
      innerShadowGeom.dispose();
      innerShadowMat.dispose();
      Object.values(materialsCache).forEach(m => m.dispose());
      if (summonRitualGroup) {
        summonRitualGroup.traverse((obj) => {
          const m = obj as THREE.Mesh;
          if (m.geometry) m.geometry.dispose();
          if (m.material) {
            if (Array.isArray(m.material)) m.material.forEach((mt) => mt.dispose());
            else m.material.dispose();
          }
        });
      }
      particleGeom.dispose();
      
      activeParticles.forEach(p => {
        p.mesh.geometry.dispose();
        (p.mesh.material as THREE.Material).dispose();
      });

      activeEffects.forEach(eff => {
        eff.mesh.geometry.dispose();
        (eff.mesh.material as THREE.Material).dispose();
      });

      if (throwSprite) {
        scene.remove(throwSprite);
        throwSprite.material.map?.dispose();
        throwSprite.material.dispose();
      }

      if (activeFoodSprite) {
        scene.remove(activeFoodSprite);
        activeFoodSprite.material.map?.dispose();
        activeFoodSprite.material.dispose();
      }
    };
  }, [size, isSummonMode, isRanchTop, isBattleStage, monster.modelPath, monster.language]);

  return (
    <div className="w-full h-full relative overflow-hidden flex items-center justify-center">
      <div ref={containerRef} className="w-full h-full absolute inset-0" />
    </div>
  );
});
