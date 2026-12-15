import * as THREE from "three";
import type { MonsterEquipment } from "./equipment";

export interface Equipment3DHandle {
  group: THREE.Group;
  update: (time: number) => void;
  dispose: () => void;
}

export interface SpeciesEquipAnchor {
  headY: number;
  headZ: number;
  headScale: number;
  faceY: number;
  faceZ: number;
  faceScale: number;
  auraY: number;
  auraZ: number;
  auraScale: number;
}

// Per-species calibration so hats, glasses & back equipment sit cleanly on EVERY 3D monster!
const SPECIES_EQUIP_ANCHORS: Record<string, SpeciesEquipAnchor> = {
  // Cyber Mocchi (spiky round sphere)
  "/models/model_01.glb": {
    headY: 0.90, headZ: 0.0, headScale: 1.0,
    faceY: 0.14, faceZ: 0.94, faceScale: 1.0,
    auraY: 0.05, auraZ: -0.94, auraScale: 1.0,
  },
  // Wizard Snail (head sits forward & lower than tall rear shell)
  "/models/model_02.glb": {
    headY: 0.42, headZ: 0.54, headScale: 0.78,
    faceY: -0.14, faceZ: 1.04, faceScale: 0.76,
    auraY: 0.18, auraZ: -0.96, auraScale: 0.95,
  },
  // Sun Flower (tall flower blossom on top of stem)
  "/models/model_03.glb": {
    headY: 0.96, headZ: 0.06, headScale: 0.88,
    faceY: 0.44, faceZ: 0.68, faceScale: 0.84,
    auraY: 0.18, auraZ: -0.66, auraScale: 0.95,
  },
  // Blaze Spirit (teardrop flame body)
  "/models/model_04.glb": {
    headY: 0.86, headZ: 0.04, headScale: 0.9,
    faceY: -0.02, faceZ: 0.88, faceScale: 0.9,
    auraY: 0.0, auraZ: -0.86, auraScale: 0.96,
  },
  // Melon Golem (chunky wide round golem)
  "/models/model_05.glb": {
    headY: 0.93, headZ: 0.02, headScale: 1.06,
    faceY: 0.10, faceZ: 0.96, faceScale: 1.04,
    auraY: 0.06, auraZ: -0.96, auraScale: 1.06,
  },
  // Sky Jelly (dome head upper half, tentacles below)
  "/models/model_06.glb": {
    headY: 0.92, headZ: 0.0, headScale: 0.94,
    faceY: 0.28, faceZ: 0.80, faceScale: 0.92,
    auraY: 0.20, auraZ: -0.78, auraScale: 0.94,
  },
  // Chirpy Bird (compact round bird with forward beak)
  "/models/model_07.glb": {
    headY: 0.84, headZ: 0.06, headScale: 0.84,
    faceY: 0.22, faceZ: 0.80, faceScale: 0.82,
    auraY: -0.02, auraZ: -0.78, auraScale: 0.88,
  },
};

const DEFAULT_EQUIP_ANCHOR: SpeciesEquipAnchor = {
  headY: 0.92, headZ: 0.0, headScale: 1.0,
  faceY: 0.14, faceZ: 0.92, faceScale: 1.0,
  auraY: 0.05, auraZ: -0.90, auraScale: 1.0,
};

/**
 * Builds sculpted faceted low-poly 3D equipment meshes anchored to a normalized
 * monster coordinate space (rollPivot space: centered at y=0, total height ~22 units,
 * front face points toward +Z, head top around +halfY, front surface around +halfZ).
 */
export function buildMonsterEquipment3D(
  equipment: MonsterEquipment | undefined,
  halfSize: { x: number; y: number; z: number },
  modelPath?: string
): Equipment3DHandle {
  const root = new THREE.Group();
  root.name = "monster-equipment-root";

  const updaters: Array<(time: number) => void> = [];
  if (!equipment) {
    return {
      group: root,
      update: () => {},
      dispose: () => {},
    };
  }

  const hy = Math.max(8, halfSize.y);
  const hx = Math.max(7, halfSize.x);
  const hz = Math.max(7, halfSize.z);
  const anchor = (modelPath && SPECIES_EQUIP_ANCHORS[modelPath]) || DEFAULT_EQUIP_ANCHOR;

  // Per-slot calibrated anchor sub-groups (applies species-specific Y/Z offsets & scale cleanly!)
  const headSlotGroup = new THREE.Group();
  headSlotGroup.position.set(0, hy * (anchor.headY - 0.92), hz * anchor.headZ);
  headSlotGroup.scale.setScalar(anchor.headScale);
  root.add(headSlotGroup);

  const faceSlotGroup = new THREE.Group();
  faceSlotGroup.position.set(0, hy * (anchor.faceY - 0.14), hz * (anchor.faceZ - 0.92));
  faceSlotGroup.scale.setScalar(anchor.faceScale);
  root.add(faceSlotGroup);

  const auraSlotGroup = new THREE.Group();
  auraSlotGroup.position.set(0, hy * (anchor.auraY - 0.05), hz * (anchor.auraZ + 0.90));
  auraSlotGroup.scale.setScalar(anchor.auraScale);
  root.add(auraSlotGroup);

  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xfbbf24,
    metalness: 0.65,
    roughness: 0.28,
    flatShading: true,
  });

  // ==================== 1. HEAD SLOT ====================
  if (equipment.head === "head_crown") {
    const crown = new THREE.Group();
    crown.position.set(0, hy * 0.92, 0);

    // Tapered metallic gold band
    const band = new THREE.Mesh(new THREE.CylinderGeometry(4.6, 3.8, 2.8, 8, 1, false), goldMat);
    band.position.y = 1.4;
    crown.add(band);

    // Inner crimson velvet cap
    const velvetMat = new THREE.MeshStandardMaterial({
      color: 0x991b1b,
      roughness: 0.75,
      flatShading: true,
    });
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(3.9, 3.5, 1.8, 8), velvetMat);
    cap.position.y = 1.6;
    crown.add(cap);

    // 6 Faceted Crown Spikes + Gems
    const rubyMat = new THREE.MeshStandardMaterial({
      color: 0xf43f5e,
      emissive: 0x881337,
      emissiveIntensity: 0.45,
      roughness: 0.15,
      flatShading: true,
    });
    const emeraldMat = new THREE.MeshStandardMaterial({
      color: 0x10b981,
      emissive: 0x064e3b,
      emissiveIntensity: 0.45,
      roughness: 0.15,
      flatShading: true,
    });
    for (let i = 0; i < 6; i++) {
      const ang = (i / 6) * Math.PI * 2;
      const spike = new THREE.Mesh(new THREE.ConeGeometry(1.1, 2.6, 4), goldMat);
      spike.position.set(Math.cos(ang) * 4.1, 3.6, Math.sin(ang) * 4.1);
      crown.add(spike);

      const gem = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.65, 0),
        i % 2 === 0 ? rubyMat : emeraldMat
      );
      gem.position.set(Math.cos(ang) * 4.4, 1.5, Math.sin(ang) * 4.4);
      crown.add(gem);
    }
    crown.rotation.z = -0.08;
    headSlotGroup.add(crown);
  } else if (equipment.head === "head_wizard") {
    const hat = new THREE.Group();
    hat.position.set(0, hy * 0.9, -0.4);

    const clothMat = new THREE.MeshStandardMaterial({
      color: 0x312e81,
      roughness: 0.65,
      flatShading: true,
    });
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(7.2, 7.6, 0.7, 9), clothMat);
    hat.add(brim);

    const band = new THREE.Mesh(new THREE.CylinderGeometry(3.8, 4.1, 1.3, 9), goldMat);
    band.position.y = 0.95;
    hat.add(band);

    const lowerCone = new THREE.Mesh(new THREE.ConeGeometry(3.9, 7.2, 8), clothMat);
    lowerCone.position.y = 4.6;
    hat.add(lowerCone);

    const bentTip = new THREE.Mesh(new THREE.ConeGeometry(1.8, 4.6, 6), clothMat);
    bentTip.position.set(1.2, 8.6, -1.0);
    bentTip.rotation.z = -0.55;
    bentTip.rotation.x = -0.35;
    hat.add(bentTip);

    // Front golden star buckle
    const buckle = new THREE.Mesh(new THREE.OctahedronGeometry(0.95, 0), goldMat);
    buckle.position.set(0, 1.0, 4.1);
    hat.add(buckle);

    hat.rotation.x = -0.14;
    headSlotGroup.add(hat);
  } else if (equipment.head === "head_halo") {
    const haloMat = new THREE.MeshStandardMaterial({
      color: 0xfef08a,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.9,
      metalness: 0.3,
      roughness: 0.2,
      flatShading: true,
    });
    const halo = new THREE.Mesh(new THREE.TorusGeometry(5.2, 0.55, 6, 16), haloMat);
    halo.rotation.x = Math.PI / 2;
    const baseY = hy + 3.6;
    halo.position.set(0, baseY, 0);
    headSlotGroup.add(halo);
    updaters.push((t) => {
      halo.position.y = baseY + Math.sin(t * 0.08) * 0.85;
      halo.rotation.z = t * 0.025;
    });
  } else if (equipment.head === "head_samurai") {
    const crest = new THREE.Group();
    crest.position.set(0, hy * 0.88, hz * 0.25);

    const darkSteelMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      metalness: 0.6,
      roughness: 0.35,
      flatShading: true,
    });
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(4.4, 8, 5, 0, Math.PI * 2, 0, Math.PI * 0.45),
      darkSteelMat
    );
    dome.position.y = -0.6;
    crest.add(dome);

    // Twin golden crescent horns (Kuwagata)
    for (const side of [-1, 1]) {
      const horn = new THREE.Group();
      const seg1 = new THREE.Mesh(new THREE.BoxGeometry(1.0, 5.2, 0.55), goldMat);
      seg1.position.set(side * 2.1, 2.8, 1.2);
      seg1.rotation.z = -side * 0.45;
      horn.add(seg1);

      const seg2 = new THREE.Mesh(new THREE.ConeGeometry(0.75, 4.4, 4), goldMat);
      seg2.position.set(side * 3.8, 6.4, 1.2);
      seg2.rotation.z = -side * 0.2;
      horn.add(seg2);
      crest.add(horn);
    }

    const gem = new THREE.Mesh(
      new THREE.OctahedronGeometry(1.1, 0),
      new THREE.MeshStandardMaterial({
        color: 0xef4444,
        emissive: 0x991b1b,
        emissiveIntensity: 0.5,
        flatShading: true,
      })
    );
    gem.position.set(0, 1.5, 2.2);
    crest.add(gem);
    headSlotGroup.add(crest);
  } else if (equipment.head === "head_tophat") {
    const tophat = new THREE.Group();
    tophat.position.set(0, hy * 0.92, 0);

    const blackMat = new THREE.MeshStandardMaterial({
      color: 0x18181b,
      roughness: 0.55,
      flatShading: true,
    });
    const ribbonMat = new THREE.MeshStandardMaterial({
      color: 0xe11d48,
      roughness: 0.45,
      flatShading: true,
    });
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(6.4, 6.4, 0.6, 10), blackMat);
    tophat.add(brim);
    const ribbon = new THREE.Mesh(new THREE.CylinderGeometry(3.8, 3.7, 1.3, 10), ribbonMat);
    ribbon.position.y = 0.95;
    tophat.add(ribbon);
    const body = new THREE.Mesh(new THREE.CylinderGeometry(4.3, 3.8, 5.8, 10), blackMat);
    body.position.y = 4.2;
    tophat.add(body);

    tophat.rotation.z = 0.08;
    headSlotGroup.add(tophat);
  } else if (equipment.head === "head_sprout") {
    const sprout = new THREE.Group();
    sprout.position.set(0, hy * 0.94, 0);
    const stemMat = new THREE.MeshStandardMaterial({ color: 0x22c55e, roughness: 0.5, flatShading: true });
    const leafMat = new THREE.MeshStandardMaterial({ color: 0x4ade80, emissive: 0x15803d, emissiveIntensity: 0.25, roughness: 0.4, flatShading: true });
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.65, 3.6, 6), stemMat);
    stem.position.y = 1.8;
    sprout.add(stem);
    for (const side of [-1, 1]) {
      const leaf = new THREE.Mesh(new THREE.OctahedronGeometry(2.1, 0), leafMat);
      leaf.scale.set(1.3, 0.35, 0.75);
      leaf.position.set(side * 2.1, 3.9, 0);
      leaf.rotation.z = side * 0.45;
      sprout.add(leaf);
    }
    updaters.push((t) => {
      sprout.rotation.z = Math.sin(t * 0.08) * 0.12;
    });
    headSlotGroup.add(sprout);
  } else if (equipment.head === "head_cat_ears") {
    const ears = new THREE.Group();
    ears.position.set(0, hy * 0.85, 0);
    const outerMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.6, flatShading: true });
    const innerMat = new THREE.MeshStandardMaterial({ color: 0xf472b6, roughness: 0.4, flatShading: true });
    const band = new THREE.Mesh(new THREE.TorusGeometry(4.8, 0.42, 5, 14, Math.PI), outerMat);
    band.position.y = -0.6;
    ears.add(band);
    for (const side of [-1, 1]) {
      const ear = new THREE.Mesh(new THREE.ConeGeometry(2.2, 4.2, 4), outerMat);
      ear.position.set(side * 3.4, 2.5, 0.2);
      ear.rotation.z = -side * 0.32;
      ears.add(ear);
      const inner = new THREE.Mesh(new THREE.ConeGeometry(1.2, 2.6, 4), innerMat);
      inner.position.set(side * 3.35, 2.3, 0.9);
      inner.rotation.z = -side * 0.32;
      ears.add(inner);
    }
    headSlotGroup.add(ears);
  } else if (equipment.head === "head_headphones") {
    const hp = new THREE.Group();
    hp.position.set(0, hy * 0.35, 0);
    const darkMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.5, roughness: 0.3, flatShading: true });
    const glowMat = new THREE.MeshStandardMaterial({ color: 0x22d3ee, emissive: 0x06b6d4, emissiveIntensity: 0.9, flatShading: true });
    const arch = new THREE.Mesh(new THREE.TorusGeometry(hx * 0.92, 0.72, 6, 16, Math.PI), darkMat);
    arch.position.y = hy * 0.15;
    hp.add(arch);
    for (const side of [-1, 1]) {
      const cup = new THREE.Mesh(new THREE.CylinderGeometry(2.8, 2.8, 1.8, 8), darkMat);
      cup.rotation.z = Math.PI / 2;
      cup.position.set(side * (hx * 0.94), 0, 0);
      hp.add(cup);
      const led = new THREE.Mesh(new THREE.TorusGeometry(2.0, 0.28, 5, 10), glowMat);
      led.rotation.y = Math.PI / 2;
      led.position.set(side * (hx * 0.94 + 0.95), 0, 0);
      hp.add(led);
    }
    headSlotGroup.add(hp);
  } else if (equipment.head === "head_viking") {
    const helm = new THREE.Group();
    helm.position.set(0, hy * 0.85, 0);
    const steelMat = new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.7, roughness: 0.32, flatShading: true });
    const hornMat = new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.45, flatShading: true });
    const dome = new THREE.Mesh(new THREE.SphereGeometry(5.2, 8, 6, 0, Math.PI * 2, 0, Math.PI * 0.55), steelMat);
    dome.position.y = -0.8;
    helm.add(dome);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(5.2, 0.55, 5, 12), goldMat);
    rim.rotation.x = Math.PI / 2;
    rim.position.y = -0.6;
    helm.add(rim);
    for (const side of [-1, 1]) {
      const h1 = new THREE.Mesh(new THREE.ConeGeometry(1.4, 5.2, 5), hornMat);
      h1.position.set(side * 5.6, 2.2, 0);
      h1.rotation.z = -side * 0.85;
      helm.add(h1);
    }
    headSlotGroup.add(helm);
  }

  // ==================== 2. FACE / NECK SLOT ====================
  if (equipment.face === "face_visor") {
    const visor = new THREE.Group();
    visor.position.set(0, hy * 0.25, hz * 0.88);

    const lensMat = new THREE.MeshStandardMaterial({
      color: 0x22d3ee,
      emissive: 0x06b6d4,
      emissiveIntensity: 0.75,
      metalness: 0.2,
      roughness: 0.1,
      transparent: true,
      opacity: 0.88,
      flatShading: true,
    });
    const frameMat = new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      metalness: 0.7,
      roughness: 0.25,
      flatShading: true,
    });

    const lens = new THREE.Mesh(new THREE.BoxGeometry(9.2, 2.5, 1.2), lensMat);
    visor.add(lens);

    const topRim = new THREE.Mesh(new THREE.BoxGeometry(9.8, 0.6, 1.6), frameMat);
    topRim.position.y = 1.35;
    visor.add(topRim);

    const botRim = new THREE.Mesh(new THREE.BoxGeometry(9.6, 0.45, 1.5), frameMat);
    botRim.position.y = -1.3;
    visor.add(botRim);

    // Side ear-pods
    for (const side of [-1, 1]) {
      const sideArm = new THREE.Mesh(new THREE.BoxGeometry(0.9, 1.6, 4.2), frameMat);
      sideArm.position.set(side * 4.8, 0, -1.8);
      visor.add(sideArm);
    }
    faceSlotGroup.add(visor);
  } else if (equipment.face === "face_shades") {
    const shades = new THREE.Group();
    shades.position.set(0, hy * 0.26, hz * 0.9);

    const darkLensMat = new THREE.MeshStandardMaterial({
      color: 0x09090b,
      metalness: 0.85,
      roughness: 0.12,
      flatShading: true,
    });
    for (const side of [-1, 1]) {
      const lens = new THREE.Mesh(new THREE.BoxGeometry(3.6, 2.3, 0.7), darkLensMat);
      lens.position.set(side * 2.4, 0, 0);
      lens.rotation.z = side * 0.06;
      shades.add(lens);

      const temple = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.45, 4.5), goldMat);
      temple.position.set(side * 4.3, 0.5, -2.0);
      shades.add(temple);
    }
    const bridge = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.45, 0.75), goldMat);
    bridge.position.y = 0.4;
    shades.add(bridge);
    faceSlotGroup.add(shades);
  } else if (equipment.face === "face_bowtie") {
    const bow = new THREE.Group();
    bow.position.set(0, -hy * 0.48, hz * 0.85);

    const redMat = new THREE.MeshStandardMaterial({
      color: 0xe11d48,
      roughness: 0.45,
      flatShading: true,
    });
    const knot = new THREE.Mesh(new THREE.OctahedronGeometry(1.1, 0), redMat);
    bow.add(knot);
    for (const side of [-1, 1]) {
      const wing = new THREE.Mesh(new THREE.ConeGeometry(1.8, 3.2, 4), redMat);
      wing.rotation.z = side * (Math.PI / 2);
      wing.position.x = side * 1.9;
      bow.add(wing);
    }
    faceSlotGroup.add(bow);
  } else if (equipment.face === "face_scarf") {
    const scarf = new THREE.Group();
    scarf.position.set(0, -hy * 0.45, 0);

    const scarfMat = new THREE.MeshStandardMaterial({
      color: 0xdc2626,
      roughness: 0.7,
      flatShading: true,
    });
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(Math.max(hx, hz) * 0.76, 1.35, 6, 12),
      scarfMat
    );
    ring.rotation.x = Math.PI / 2;
    scarf.add(ring);

    const tail = new THREE.Mesh(new THREE.BoxGeometry(2.4, 6.2, 0.8), scarfMat);
    tail.position.set(hx * 0.55, -2.2, hz * 0.55);
    tail.rotation.z = 0.25;
    tail.rotation.x = -0.25;
    scarf.add(tail);

    updaters.push((t) => {
      tail.rotation.z = 0.25 + Math.sin(t * 0.1) * 0.14;
    });
    faceSlotGroup.add(scarf);
  } else if (equipment.face === "face_monocle") {
    const mono = new THREE.Group();
    mono.position.set(2.4, hy * 0.28, hz * 0.92);
    const glassMat = new THREE.MeshStandardMaterial({ color: 0xe0f2fe, transparent: true, opacity: 0.42, metalness: 0.2, roughness: 0.1, flatShading: true });
    const rim = new THREE.Mesh(new THREE.TorusGeometry(2.1, 0.32, 6, 12), goldMat);
    mono.add(rim);
    const glass = new THREE.Mesh(new THREE.CircleGeometry(1.9, 12), glassMat);
    mono.add(glass);
    const chain = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 4.4, 4), goldMat);
    chain.position.set(2.1, -2.2, -0.3);
    chain.rotation.z = 0.15;
    mono.add(chain);
    faceSlotGroup.add(mono);
  } else if (equipment.face === "face_star_glasses") {
    const sg = new THREE.Group();
    sg.position.set(0, hy * 0.26, hz * 0.9);
    const starMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0xca8a04, emissiveIntensity: 0.45, roughness: 0.2, flatShading: true });
    for (const side of [-1, 1]) {
      const s1 = new THREE.Mesh(new THREE.OctahedronGeometry(2.2, 0), starMat);
      s1.scale.set(1.1, 1.1, 0.35);
      s1.position.set(side * 2.5, 0, 0);
      sg.add(s1);
    }
    const bridge = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.45, 0.5), goldMat);
    sg.add(bridge);
    faceSlotGroup.add(sg);
  } else if (equipment.face === "face_gold_chain") {
    const gc = new THREE.Group();
    gc.position.set(0, -hy * 0.42, 0);
    const chainRing = new THREE.Mesh(new THREE.TorusGeometry(Math.max(hx, hz) * 0.78, 0.85, 5, 14), goldMat);
    chainRing.rotation.x = Math.PI / 2;
    gc.add(chainRing);
    const diamond = new THREE.Mesh(
      new THREE.OctahedronGeometry(2.0, 0),
      new THREE.MeshStandardMaterial({ color: 0x67e8f9, emissive: 0x0891b2, emissiveIntensity: 0.65, roughness: 0.1, flatShading: true })
    );
    diamond.position.set(0, -1.6, hz * 0.82);
    gc.add(diamond);
    faceSlotGroup.add(gc);
  } else if (equipment.face === "face_mask") {
    const mask = new THREE.Group();
    mask.position.set(0, -hy * 0.12, hz * 0.86);
    const clothMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.7, flatShading: true });
    const plateMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.75, roughness: 0.25, flatShading: true });
    const body = new THREE.Mesh(new THREE.BoxGeometry(8.4, 3.8, 1.6), clothMat);
    mask.add(body);
    const plate = new THREE.Mesh(new THREE.BoxGeometry(4.2, 1.2, 0.5), plateMat);
    plate.position.set(0, 0.4, 0.9);
    mask.add(plate);
    faceSlotGroup.add(mask);
  }

  // ==================== 3. AURA / BACK SLOT ====================
  if (equipment.aura === "aura_crystals") {
    const orbitGroup = new THREE.Group();
    const crystalMat1 = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0284c7,
      emissiveIntensity: 0.75,
      roughness: 0.15,
      flatShading: true,
    });
    const crystalMat2 = new THREE.MeshStandardMaterial({
      color: 0xfde047,
      emissive: 0xd97706,
      emissiveIntensity: 0.65,
      roughness: 0.15,
      flatShading: true,
    });
    const crystals: THREE.Mesh[] = [];
    const orbitRadius = Math.max(hx, hz) + 4.8;
    for (let i = 0; i < 3; i++) {
      const c = new THREE.Mesh(
        new THREE.OctahedronGeometry(1.75, 0),
        i === 1 ? crystalMat2 : crystalMat1
      );
      c.scale.set(0.85, 1.55, 0.85);
      const ang = (i / 3) * Math.PI * 2;
      c.position.set(Math.cos(ang) * orbitRadius, (i - 1) * 2.2, Math.sin(ang) * orbitRadius);
      orbitGroup.add(c);
      crystals.push(c);
    }
    auraSlotGroup.add(orbitGroup);
    updaters.push((t) => {
      orbitGroup.rotation.y = t * 0.032;
      crystals.forEach((c, idx) => {
        c.rotation.y = t * 0.06 + idx;
        c.position.y = Math.sin(t * 0.08 + idx * 2.1) * 2.4;
      });
    });
  } else if (equipment.aura === "aura_angel_wings" || equipment.aura === "aura_demon_wings") {
    const isAngel = equipment.aura === "aura_angel_wings";
    const wingsGroup = new THREE.Group();
    wingsGroup.position.set(0, hy * 0.12, -hz * 0.72);

    const wingMat = new THREE.MeshStandardMaterial({
      color: isAngel ? 0xf8fafc : 0x3b0764,
      emissive: isAngel ? 0xfef3c7 : 0x7e22ce,
      emissiveIntensity: isAngel ? 0.25 : 0.35,
      roughness: 0.4,
      flatShading: true,
    });
    const accentMat = new THREE.MeshStandardMaterial({
      color: isAngel ? 0xfbbf24 : 0xe11d48,
      emissive: isAngel ? 0xb45309 : 0x9f1239,
      emissiveIntensity: 0.4,
      flatShading: true,
    });

    const wingPivots: THREE.Group[] = [];
    for (const side of [-1, 1]) {
      const pivot = new THREE.Group();
      pivot.position.set(side * 2.2, 0, 0);

      // 3 layered faceted feathers / bat blades per wing
      const mainBlade = new THREE.Mesh(new THREE.BoxGeometry(9.5, 4.2, 0.7), wingMat);
      mainBlade.position.set(side * 5.2, 2.2, -0.8);
      mainBlade.rotation.z = side * 0.38;
      pivot.add(mainBlade);

      const midBlade = new THREE.Mesh(new THREE.BoxGeometry(7.6, 3.0, 0.65), wingMat);
      midBlade.position.set(side * 4.4, -0.4, -0.5);
      midBlade.rotation.z = side * 0.14;
      pivot.add(midBlade);

      const tip = new THREE.Mesh(new THREE.ConeGeometry(1.7, 5.2, 4), accentMat);
      tip.position.set(side * 9.8, 4.6, -1.0);
      tip.rotation.z = -side * 1.15;
      pivot.add(tip);

      wingsGroup.add(pivot);
      wingPivots.push(pivot);
    }
    auraSlotGroup.add(wingsGroup);
    updaters.push((t) => {
      const flap = Math.sin(t * 0.09) * 0.24;
      wingPivots[0].rotation.y = 0.28 + flap;
      wingPivots[1].rotation.y = -0.28 - flap;
    });
  } else if (equipment.aura === "aura_blaze_ring") {
    const blazeGroup = new THREE.Group();
    blazeGroup.position.set(0, 1.0, -hz * 0.62);

    const flameMat = new THREE.MeshStandardMaterial({
      color: 0xfb923c,
      emissive: 0xea580c,
      emissiveIntensity: 0.9,
      roughness: 0.2,
      flatShading: true,
    });
    const ring = new THREE.Mesh(new THREE.TorusGeometry(Math.max(hx, hy) + 2.4, 0.45, 5, 16), goldMat);
    blazeGroup.add(ring);

    for (let i = 0; i < 8; i++) {
      const ang = (i / 8) * Math.PI * 2;
      const r = Math.max(hx, hy) + 2.4;
      const spike = new THREE.Mesh(new THREE.ConeGeometry(0.95, 3.0, 4), flameMat);
      spike.position.set(Math.cos(ang) * r, Math.sin(ang) * r, 0);
      spike.rotation.z = ang - Math.PI / 2;
      blazeGroup.add(spike);
    }
    auraSlotGroup.add(blazeGroup);
    updaters.push((t) => {
      blazeGroup.rotation.z = t * 0.025;
    });
  } else if (equipment.aura === "aura_orbit_stars") {
    const starOrbit = new THREE.Group();
    const starMat = new THREE.MeshStandardMaterial({ color: 0xfde047, emissive: 0xf59e0b, emissiveIntensity: 0.75, roughness: 0.2, flatShading: true });
    const r = Math.max(hx, hz) + 4.4;
    const stars: THREE.Mesh[] = [];
    for (let i = 0; i < 5; i++) {
      const ang = (i / 5) * Math.PI * 2;
      const st = new THREE.Mesh(new THREE.OctahedronGeometry(1.55, 0), starMat);
      st.position.set(Math.cos(ang) * r, Math.sin(ang * 2) * 2.2, Math.sin(ang) * r);
      starOrbit.add(st);
      stars.push(st);
    }
    auraSlotGroup.add(starOrbit);
    updaters.push((t) => {
      starOrbit.rotation.y = t * 0.036;
      stars.forEach((st, idx) => {
        st.rotation.x = t * 0.05 + idx;
        st.rotation.y = t * 0.07;
      });
    });
  } else if (equipment.aura === "aura_katana") {
    const katanas = new THREE.Group();
    katanas.position.set(0, 0.8, -hz * 0.78);
    const bladeMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 0.65, metalness: 0.7, roughness: 0.18, flatShading: true });
    const hiltMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.6, flatShading: true });
    for (const side of [-1, 1]) {
      const sword = new THREE.Group();
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.9, 17.5, 0.35), bladeMat);
      sword.add(blade);
      const guard = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.55, 1.1), goldMat);
      guard.position.y = 6.2;
      sword.add(guard);
      const hilt = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 3.6, 6), hiltMat);
      hilt.position.y = 8.2;
      sword.add(hilt);
      sword.rotation.z = side * 0.52;
      katanas.add(sword);
    }
    auraSlotGroup.add(katanas);
  } else if (equipment.aura === "aura_jetpack") {
    const jp = new THREE.Group();
    jp.position.set(0, 0.5, -hz * 0.85);
    const metalMat = new THREE.MeshStandardMaterial({ color: 0x64748b, metalness: 0.75, roughness: 0.25, flatShading: true });
    const flameMat = new THREE.MeshStandardMaterial({ color: 0x60a5fa, emissive: 0x2563eb, emissiveIntensity: 1.0, flatShading: true });
    const bridge = new THREE.Mesh(new THREE.BoxGeometry(6.8, 3.6, 2.2), metalMat);
    jp.add(bridge);
    const flames: THREE.Mesh[] = [];
    for (const side of [-1, 1]) {
      const tank = new THREE.Mesh(new THREE.CylinderGeometry(1.8, 2.1, 8.2, 8), metalMat);
      tank.position.set(side * 3.0, 0, -0.4);
      jp.add(tank);
      const cap = new THREE.Mesh(new THREE.ConeGeometry(1.8, 2.2, 8), goldMat);
      cap.position.set(side * 3.0, 5.1, -0.4);
      jp.add(cap);
      const flame = new THREE.Mesh(new THREE.ConeGeometry(1.4, 4.4, 6), flameMat);
      flame.rotation.x = Math.PI;
      flame.position.set(side * 3.0, -6.0, -0.4);
      jp.add(flame);
      flames.push(flame);
    }
    updaters.push((t) => {
      const pulse = 0.85 + Math.sin(t * 0.35) * 0.25;
      flames.forEach((f) => f.scale.set(1, pulse, 1));
    });
    auraSlotGroup.add(jp);
  } else if (equipment.aura === "aura_cape") {
    const cape = new THREE.Group();
    cape.position.set(0, 1.8, -hz * 0.85);
    const capeMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.72, side: THREE.DoubleSide, flatShading: true });
    const body = new THREE.Mesh(new THREE.BoxGeometry(10.5, 13.5, 0.8), capeMat);
    body.position.set(0, -5.5, -1.6);
    body.rotation.x = 0.26;
    cape.add(body);
    const trim = new THREE.Mesh(new THREE.BoxGeometry(10.8, 1.3, 1.0), goldMat);
    trim.position.set(0, -11.5, -3.2);
    trim.rotation.x = 0.26;
    cape.add(trim);
    for (const side of [-1, 1]) {
      const clasp = new THREE.Mesh(new THREE.OctahedronGeometry(1.15, 0), goldMat);
      clasp.position.set(side * 4.2, 0.8, 0.3);
      cape.add(clasp);
    }
    updaters.push((t) => {
      body.rotation.x = 0.26 + Math.sin(t * 0.08) * 0.08;
    });
    auraSlotGroup.add(cape);
  } else if (equipment.aura === "aura_lightning") {
    const drumRing = new THREE.Group();
    drumRing.position.set(0, 1.2, -hz * 0.92);
    const ringMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0xca8a04, emissiveIntensity: 0.5, flatShading: true });
    const ring = new THREE.Mesh(new THREE.TorusGeometry(9.6, 0.42, 6, 20), ringMat);
    drumRing.add(ring);
    const drumMat = new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.6, flatShading: true });
    const faceMat = new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.7, flatShading: true });
    for (let i = 0; i < 6; i++) {
      const ang = (i / 6) * Math.PI * 2;
      const d = new THREE.Group();
      const body = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.6, 1.2, 8), drumMat);
      body.rotation.x = Math.PI / 2;
      d.add(body);
      const face = new THREE.Mesh(new THREE.CylinderGeometry(1.3, 1.3, 1.35, 8), faceMat);
      face.rotation.x = Math.PI / 2;
      d.add(face);
      d.position.set(Math.cos(ang) * 9.6, Math.sin(ang) * 9.6, 0);
      drumRing.add(d);
    }
    updaters.push((t) => {
      drumRing.rotation.z = t * 0.025;
    });
    auraSlotGroup.add(drumRing);
  } else if (equipment.aura === "aura_butterfly") {
    const bWings = new THREE.Group();
    bWings.position.set(0, 0.6, -hz * 0.86);
    const upperMat = new THREE.MeshStandardMaterial({ color: 0x67e8f9, emissive: 0x06b6d4, emissiveIntensity: 0.5, transparent: true, opacity: 0.85, flatShading: true });
    const lowerMat = new THREE.MeshStandardMaterial({ color: 0xf472b6, emissive: 0xdb2777, emissiveIntensity: 0.45, transparent: true, opacity: 0.85, flatShading: true });
    const pivots: THREE.Group[] = [];
    for (const side of [-1, 1]) {
      const p = new THREE.Group();
      const topW = new THREE.Mesh(new THREE.CircleGeometry(6.8, 6), upperMat);
      topW.scale.set(1.25, 0.9, 1);
      topW.position.set(side * 6.5, 3.2, -0.4);
      p.add(topW);
      const botW = new THREE.Mesh(new THREE.CircleGeometry(4.6, 6), lowerMat);
      botW.scale.set(1.05, 0.95, 1);
      botW.position.set(side * 5.0, -3.0, -0.4);
      p.add(botW);
      bWings.add(p);
      pivots.push(p);
    }
    updaters.push((t) => {
      const flap = Math.sin(t * 0.14) * 0.34;
      pivots[0].rotation.y = 0.25 + flap;
      pivots[1].rotation.y = -0.25 - flap;
    });
    auraSlotGroup.add(bWings);
  } else if (equipment.aura === "aura_shield") {
    const shield = new THREE.Group();
    shield.position.set(0, 0.2, -hz * 0.92);
    const blueMat = new THREE.MeshStandardMaterial({ color: 0x1d4ed8, metalness: 0.5, roughness: 0.3, flatShading: true });
    const plate = new THREE.Mesh(new THREE.CylinderGeometry(6.2, 4.2, 1.3, 6), blueMat);
    plate.rotation.x = Math.PI / 2;
    shield.add(plate);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(5.6, 0.65, 6, 6), goldMat);
    rim.position.z = -0.2;
    shield.add(rim);
    const crossV = new THREE.Mesh(new THREE.BoxGeometry(1.1, 7.6, 1.5), goldMat);
    const crossH = new THREE.Mesh(new THREE.BoxGeometry(5.8, 1.1, 1.5), goldMat);
    crossH.position.y = 0.8;
    shield.add(crossV, crossH);
    auraSlotGroup.add(shield);
  }

  // ==================== NEW HEAD ACCESSORIES ====================
  if (equipment.head === "head_pirate") {
    const pirate = new THREE.Group();
    pirate.position.set(0, hy * 0.92, 0);
    const blackMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.72, flatShading: true });
    const dome = new THREE.Mesh(new THREE.CylinderGeometry(4.2, 4.6, 3.2, 8), blackMat);
    dome.position.y = 1.8;
    pirate.add(dome);
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(8.2, 7.6, 0.7, 3), blackMat);
    brim.position.y = 0.7;
    brim.rotation.y = Math.PI;
    pirate.add(brim);
    const trim = new THREE.Mesh(new THREE.TorusGeometry(5.8, 0.35, 5, 3), goldMat);
    trim.rotation.x = Math.PI / 2;
    trim.rotation.z = Math.PI;
    trim.position.y = 1.2;
    pirate.add(trim);
    const skull = new THREE.Mesh(new THREE.OctahedronGeometry(1.2, 0), new THREE.MeshStandardMaterial({ color: 0xf8fafc, flatShading: true }));
    skull.position.set(0, 2.5, 4.2);
    pirate.add(skull);
    headSlotGroup.add(pirate);
  } else if (equipment.head === "head_flower_crown") {
    const fc = new THREE.Group();
    fc.position.set(0, hy * 0.90, 0);
    const vineMat = new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.75, flatShading: true });
    const ring = new THREE.Mesh(new THREE.TorusGeometry(4.8, 0.48, 6, 14), vineMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.6;
    fc.add(ring);
    const colors = [0xf472b6, 0xfacc15, 0x38bdf8, 0xfb7185, 0xc084fc, 0x4ade80];
    for (let i = 0; i < 8; i++) {
      const ang = (i / 8) * Math.PI * 2;
      const flower = new THREE.Mesh(
        new THREE.DodecahedronGeometry(1.1, 0),
        new THREE.MeshStandardMaterial({ color: colors[i % colors.length], flatShading: true })
      );
      flower.position.set(Math.cos(ang) * 4.9, 1.15, Math.sin(ang) * 4.9);
      fc.add(flower);
    }
    headSlotGroup.add(fc);
  } else if (equipment.head === "head_beret") {
    const beret = new THREE.Group();
    beret.position.set(0, hy * 0.92, 0);
    const redMat = new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.78, flatShading: true });
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(5.6, 4.4, 2.2, 10), redMat);
    cap.position.set(0.6, 1.4, -0.2);
    cap.rotation.z = -0.18;
    beret.add(cap);
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.25, 1.2, 6), redMat);
    stem.position.set(0.9, 2.9, -0.2);
    stem.rotation.z = -0.18;
    beret.add(stem);
    const pin = new THREE.Mesh(new THREE.OctahedronGeometry(0.65, 0), goldMat);
    pin.position.set(-2.4, 1.4, 3.8);
    beret.add(pin);
    headSlotGroup.add(beret);
  } else if (equipment.head === "head_horns") {
    const horns = new THREE.Group();
    horns.position.set(0, hy * 0.88, 0.4);
    const hornMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.35, metalness: 0.25, flatShading: true });
    for (const side of [-1, 1]) {
      const h = new THREE.Mesh(new THREE.ConeGeometry(1.5, 6.2, 7), hornMat);
      h.position.set(side * 3.4, 2.6, 0.6);
      h.rotation.z = -side * 0.42;
      h.rotation.x = 0.22;
      horns.add(h);
      const band = new THREE.Mesh(new THREE.TorusGeometry(1.35, 0.3, 5, 8), goldMat);
      band.position.set(side * 2.8, 0.8, 0.4);
      band.rotation.x = Math.PI / 2;
      horns.add(band);
    }
    headSlotGroup.add(horns);
  }

  // ==================== NEW FACE ACCESSORIES ====================
  if (equipment.face === "face_mustache") {
    const mus = new THREE.Group();
    mus.position.set(0, -hy * 0.08, hz * 0.96);
    const brownMat = new THREE.MeshStandardMaterial({ color: 0x451a03, roughness: 0.78, flatShading: true });
    for (const side of [-1, 1]) {
      const wing = new THREE.Mesh(new THREE.ConeGeometry(1.3, 4.6, 6), brownMat);
      wing.rotation.z = -side * (Math.PI / 2 - 0.22);
      wing.position.set(side * 2.2, 0, 0);
      mus.add(wing);
    }
    faceSlotGroup.add(mus);
  } else if (equipment.face === "face_bandaid") {
    const band = new THREE.Group();
    band.position.set(hx * 0.42, hy * 0.04, hz * 0.90);
    band.rotation.y = 0.35;
    const peachMat = new THREE.MeshStandardMaterial({ color: 0xfdba74, roughness: 0.8, flatShading: true });
    const padMat = new THREE.MeshStandardMaterial({ color: 0xfff7ed, roughness: 0.85, flatShading: true });
    const s1 = new THREE.Mesh(new THREE.BoxGeometry(3.8, 1.1, 0.35), peachMat);
    s1.rotation.z = 0.65;
    const s2 = new THREE.Mesh(new THREE.BoxGeometry(3.8, 1.1, 0.35), peachMat);
    s2.rotation.z = -0.65;
    const center = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.1, 0.45), padMat);
    band.add(s1, s2, center);
    faceSlotGroup.add(band);
  } else if (equipment.face === "face_goggles") {
    const gog = new THREE.Group();
    gog.position.set(0, hy * 0.22, hz * 0.94);
    const brassMat = new THREE.MeshStandardMaterial({ color: 0xb45309, metalness: 0.7, roughness: 0.3, flatShading: true });
    const lensMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0369a1, emissiveIntensity: 0.55, metalness: 0.5, roughness: 0.15, flatShading: true });
    for (const side of [-1, 1]) {
      const rim = new THREE.Mesh(new THREE.TorusGeometry(2.0, 0.45, 6, 10), brassMat);
      rim.position.set(side * 2.5, 0, 0);
      gog.add(rim);
      const lens = new THREE.Mesh(new THREE.CylinderGeometry(1.7, 1.7, 0.4, 10), lensMat);
      lens.rotation.x = Math.PI / 2;
      lens.position.set(side * 2.5, 0, -0.1);
      gog.add(lens);
    }
    const bridge = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.6, 0.6), brassMat);
    gog.add(bridge);
    faceSlotGroup.add(gog);
  } else if (equipment.face === "face_blush") {
    const blush = new THREE.Group();
    blush.position.set(0, -hy * 0.02, hz * 0.92);
    const pinkMat = new THREE.MeshStandardMaterial({ color: 0xf472b6, emissive: 0xec4899, emissiveIntensity: 0.35, roughness: 0.7, flatShading: true });
    for (const side of [-1, 1]) {
      const cheek = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.5, 0.4, 8), pinkMat);
      cheek.rotation.x = Math.PI / 2;
      cheek.scale.set(1.25, 0.7, 1);
      cheek.position.set(side * 4.2, 0, -0.4);
      cheek.rotation.y = side * 0.35;
      blush.add(cheek);
    }
    faceSlotGroup.add(blush);
  }

  return {
    group: root,
    update: (time: number) => {
      for (const fn of updaters) fn(time);
    },
    dispose: () => {
      root.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const m = obj as THREE.Mesh;
          m.geometry.dispose();
          if (Array.isArray(m.material)) {
            m.material.forEach((mat) => mat.dispose());
          } else {
            m.material.dispose();
          }
        }
      });
    },
  };
}

// Cached 3D studio thumbnail data URLs for the visual Wardrobe grid (rendered once via a single offscreen WebGL context!)
const thumbnailCache = new Map<string, string>();

export function renderEquipmentThumbnails(
  items: Array<{ id: string; slot: "head" | "face" | "aura" }>
): Record<string, string> {
  const result: Record<string, string> = {};
  const missing = items.filter((item) => {
    const cached = thumbnailCache.get(item.id);
    if (cached) {
      result[item.id] = cached;
      return false;
    }
    return true;
  });

  if (missing.length === 0) return result;

  try {
    const size = 160;
    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      preserveDrawingBuffer: true,
    });
    renderer.setSize(size, size);
    renderer.setPixelRatio(1);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.2;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 200);

    scene.add(new THREE.AmbientLight(0xffffff, 1.45));
    const keyLight = new THREE.DirectionalLight(0xfff7e6, 2.2);
    keyLight.position.set(16, 24, 22);
    scene.add(keyLight);
    const fillLight = new THREE.DirectionalLight(0xbbe6ff, 1.0);
    fillLight.position.set(-16, 10, 14);
    scene.add(fillLight);

    const dummyHalf = { x: 8, y: 8, z: 8 };

    for (const item of missing) {
      const equip: MonsterEquipment = { [item.slot]: item.id };
      const handle = buildMonsterEquipment3D(equip, dummyHalf);

      // Center inside a dedicated pivot BEFORE applying 3/4 rotation so asymmetric items (like cheek bandaid) stay 100% centered!
      handle.group.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(handle.group);
      const center = new THREE.Vector3();
      const boxSize = new THREE.Vector3();
      box.getCenter(center);
      box.getSize(boxSize);

      const pivot = new THREE.Group();
      handle.group.position.sub(center);
      pivot.add(handle.group);
      pivot.rotation.y = item.slot === "aura" ? 0.22 : 0.36;
      pivot.rotation.x = 0.16;
      scene.add(pivot);

      const maxDim = Math.max(boxSize.x, boxSize.y, boxSize.z, 6);
      const dist = (maxDim / (2 * Math.tan((36 * Math.PI) / 360))) * 1.48;
      camera.position.set(0, maxDim * 0.06, dist);
      camera.lookAt(0, 0, 0);

      renderer.clear();
      renderer.render(scene, camera);
      const dataUrl = renderer.domElement.toDataURL("image/png");
      thumbnailCache.set(item.id, dataUrl);
      result[item.id] = dataUrl;

      scene.remove(pivot);
      handle.dispose();
    }

    renderer.dispose();
  } catch {
    // Fallback gracefully if offscreen WebGL is unavailable
  }

  return result;
}

let cachedSettingsGearUrl: string | null = null;

/**
 * Renders a crisp, genuine 3D low-poly sculpted antique brass cogwheel medallion
 * (dark oak octagonal backing + brushed bronze ring + 8-tooth 3D brass gear)
 * to a cached transparent PNG data URL (0% ongoing GPU overhead!).
 */
export function renderSettingsGear3D(): string {
  if (cachedSettingsGearUrl) return cachedSettingsGearUrl;
  try {
    const size = 128;
    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      preserveDrawingBuffer: true,
    });
    renderer.setSize(size, size);
    renderer.setPixelRatio(1);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.25;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 100);
    camera.position.set(0, 0.6, 15.5);
    camera.lookAt(0, 0, 0);

    scene.add(new THREE.AmbientLight(0xffffff, 1.35));
    const keyLight = new THREE.DirectionalLight(0xfff5dc, 2.4);
    keyLight.position.set(-10, 14, 16);
    scene.add(keyLight);
    const rimLight = new THREE.DirectionalLight(0xbde4ff, 0.85);
    rimLight.position.set(12, -8, 10);
    scene.add(rimLight);

    const group = new THREE.Group();

    const oakMat = new THREE.MeshStandardMaterial({
      color: 0x3b2616,
      roughness: 0.72,
      metalness: 0.12,
      flatShading: true,
    });
    const bronzeMat = new THREE.MeshStandardMaterial({
      color: 0xb78442,
      roughness: 0.34,
      metalness: 0.68,
      flatShading: true,
    });
    const brassMat = new THREE.MeshStandardMaterial({
      color: 0xf6c453,
      roughness: 0.25,
      metalness: 0.72,
      flatShading: true,
    });

    // Octagonal dark carved oak medallion backing
    const backing = new THREE.Mesh(new THREE.CylinderGeometry(4.1, 4.35, 1.1, 8), oakMat);
    backing.rotation.x = Math.PI / 2;
    backing.position.z = -0.35;
    group.add(backing);

    // Beveled bronze outer bezel ring
    const outerRing = new THREE.Mesh(new THREE.TorusGeometry(3.85, 0.42, 6, 8), bronzeMat);
    outerRing.position.z = 0.25;
    group.add(outerRing);

    // Sculpted 8-tooth 3D brass cogwheel
    const gearRing = new THREE.Mesh(new THREE.TorusGeometry(1.75, 0.48, 6, 12), brassMat);
    gearRing.position.z = 0.55;
    group.add(gearRing);

    for (let i = 0; i < 8; i++) {
      const ang = (i / 8) * Math.PI * 2;
      const tooth = new THREE.Mesh(new THREE.BoxGeometry(0.76, 1.1, 0.72), brassMat);
      tooth.position.set(Math.cos(ang) * 2.38, Math.sin(ang) * 2.38, 0.55);
      tooth.rotation.z = ang - Math.PI / 2;
      group.add(tooth);
    }

    // Center dark bronze axle cap
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.85, 0.85, 8), bronzeMat);
    hub.rotation.x = Math.PI / 2;
    hub.position.z = 0.55;
    group.add(hub);

    // Subtle 3/4 tilt so low-poly 3D depth & bevels catch the light clearly
    group.rotation.x = 0.14;
    group.rotation.y = -0.16;
    scene.add(group);

    renderer.clear();
    renderer.render(scene, camera);
    cachedSettingsGearUrl = renderer.domElement.toDataURL("image/png");

    group.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const m = obj as THREE.Mesh;
        m.geometry.dispose();
        if (Array.isArray(m.material)) m.material.forEach((mt) => mt.dispose());
        else m.material.dispose();
      }
    });
    renderer.dispose();
    return cachedSettingsGearUrl;
  } catch {
    return "";
  }
}

let cachedVerticalArenaUrl: string | null = null;

/**
 * Renders a bespoke vertical (2:3) low-poly 3D Colosseum Battle Arena background
 * tailored specifically for the right-hand portrait battle stage in BattleArena.
 */
export function renderVerticalArenaBg3D(): string {
  if (cachedVerticalArenaUrl) return cachedVerticalArenaUrl;
  if (typeof window === "undefined") return "";

  try {
    const W = 512;
    const H = 768;
    const renderer = new THREE.WebGLRenderer({ alpha: false, antialias: true, preserveDrawingBuffer: true });
    renderer.setSize(W, H);
    renderer.setPixelRatio(1);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.setClearColor(0x6eb5f5, 1);

    const scene = new THREE.Scene();
    scene.fog = new THREE.Fog(0x8ec5f8, 65, 155);

    const camera = new THREE.PerspectiveCamera(46, W / H, 0.5, 220);
    camera.position.set(0, 23, 39);
    camera.lookAt(0, 2.5, -6);

    scene.add(new THREE.HemisphereLight(0xfffbeb, 0x2f5e2e, 1.3));
    const sun = new THREE.DirectionalLight(0xfff2cc, 1.85);
    sun.position.set(22, 42, 26);
    scene.add(sun);

    const group = new THREE.Group();
    const grassMat = new THREE.MeshStandardMaterial({ color: 0x3b8c32, roughness: 0.9, flatShading: true });
    const innerGrassMat = new THREE.MeshStandardMaterial({ color: 0x4aa33c, roughness: 0.88, flatShading: true });
    const chalkMat = new THREE.MeshBasicMaterial({ color: 0xfef3c7, transparent: true, opacity: 0.62 });
    const sandMat = new THREE.MeshStandardMaterial({ color: 0xc2a376, roughness: 0.85, flatShading: true });
    const darkStoneMat = new THREE.MeshStandardMaterial({ color: 0x8f7452, roughness: 0.9, flatShading: true });
    const woodBenchMat = new THREE.MeshStandardMaterial({ color: 0x7a5434, roughness: 0.88, flatShading: true });
    const redFlagMat = new THREE.MeshStandardMaterial({ color: 0xc83232, roughness: 0.7, flatShading: true });
    const goldFlagMat = new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.5, flatShading: true });
    const cloudMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95, flatShading: true });

    // 1. Lush sunlit green grass circular battle field
    const field = new THREE.Mesh(new THREE.CylinderGeometry(36, 36, 1, 24), grassMat);
    field.position.y = -0.5;
    group.add(field);

    const centerTurf = new THREE.Mesh(new THREE.CylinderGeometry(19, 19, 1.04, 24), innerGrassMat);
    centerTurf.position.y = -0.5;
    group.add(centerTurf);

    // Subtle chalk battle ring & center line
    const outerRing = new THREE.Mesh(new THREE.RingGeometry(16.2, 16.9, 40), chalkMat);
    outerRing.rotation.x = -Math.PI / 2;
    outerRing.position.y = 0.06;
    group.add(outerRing);

    const innerRing = new THREE.Mesh(new THREE.RingGeometry(4.4, 4.9, 32), chalkMat);
    innerRing.rotation.x = -Math.PI / 2;
    innerRing.position.y = 0.06;
    group.add(innerRing);

    const midLine = new THREE.Mesh(new THREE.PlaneGeometry(32.5, 0.55), chalkMat);
    midLine.rotation.x = -Math.PI / 2;
    midLine.rotation.z = 0.28;
    midLine.position.y = 0.06;
    group.add(midLine);

    // 2. Curved Colosseum sandstone perimeter wall + tiered stands (back arc)
    const wallSegments = 18;
    const wallRadius = 31;
    for (let i = 0; i < wallSegments; i++) {
      const ang = Math.PI + (i / (wallSegments - 1)) * Math.PI; // back semicircle
      const wx = Math.cos(ang) * wallRadius;
      const wz = Math.sin(ang) * wallRadius;

      // Lower carved arena wall
      const wall = new THREE.Mesh(new THREE.BoxGeometry(6.2, 5.2, 2.2), sandMat);
      wall.position.set(wx, 2.6, wz);
      wall.lookAt(0, 2.6, 0);
      group.add(wall);

      // Wall cap trim
      const cap = new THREE.Mesh(new THREE.BoxGeometry(6.4, 0.7, 2.7), darkStoneMat);
      cap.position.set(wx, 5.4, wz);
      cap.lookAt(0, 5.4, 0);
      group.add(cap);

      // 3 Tiered spectator benches rising behind wall
      for (let tier = 0; tier < 3; tier++) {
        const r = wallRadius + 2.8 + tier * 2.6;
        const bx = Math.cos(ang) * r;
        const bz = Math.sin(ang) * r;
        const bench = new THREE.Mesh(new THREE.BoxGeometry(7.2, 1.5, 2.2), tier % 2 === 0 ? woodBenchMat : darkStoneMat);
        bench.position.set(bx, 6.2 + tier * 2.1, bz);
        bench.lookAt(0, 6.2 + tier * 2.1, 0);
        group.add(bench);
      }

      // Sandstone pillars & fluttering pennants every 2nd segment
      if (i % 2 === 1) {
        const pr = wallRadius + 9.5;
        const px = Math.cos(ang) * pr;
        const pz = Math.sin(ang) * pr;
        const pillar = new THREE.Mesh(new THREE.BoxGeometry(2.1, 14, 2.1), sandMat);
        pillar.position.set(px, 14, pz);
        pillar.lookAt(0, 14, 0);
        group.add(pillar);

        // Pennant pole & triangular flag
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 5.5, 6), darkStoneMat);
        pole.position.set(px, 23.2, pz);
        group.add(pole);

        const flag = new THREE.Mesh(new THREE.ConeGeometry(1.4, 3.2, 3), i % 4 === 1 ? redFlagMat : goldFlagMat);
        flag.rotation.z = -Math.PI / 2;
        flag.position.set(px + 1.5, 24.4, pz);
        group.add(flag);
      }
    }

    // 3. Soft low-poly clouds in the upper sky
    const cloudSpots = [
      [-14, 34, -48, 3.6],
      [12, 37, -52, 4.2],
      [-2, 41, -60, 3.2],
    ];
    for (const [cx, cy, cz, cs] of cloudSpots) {
      const c1 = new THREE.Mesh(new THREE.IcosahedronGeometry(cs, 0), cloudMat);
      c1.position.set(cx, cy, cz);
      c1.scale.set(1.8, 0.75, 0.9);
      group.add(c1);
      const c2 = new THREE.Mesh(new THREE.IcosahedronGeometry(cs * 0.75, 0), cloudMat);
      c2.position.set(cx + cs * 1.1, cy - 0.3, cz + 0.5);
      c2.scale.set(1.5, 0.65, 0.85);
      group.add(c2);
    }

    scene.add(group);
    renderer.render(scene, camera);
    cachedVerticalArenaUrl = renderer.domElement.toDataURL("image/png");

    group.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const m = obj as THREE.Mesh;
        m.geometry.dispose();
        if (Array.isArray(m.material)) m.material.forEach((mt) => mt.dispose());
        else m.material.dispose();
      }
    });
    renderer.dispose();
    return cachedVerticalArenaUrl;
  } catch {
    return "";
  }
}

let cachedSlotIcons3D: Record<string, string> | null = null;

/**
 * Renders 6 bespoke sculpted low-poly 3D metallic & jeweled casino slot symbols
 * (star7, crown, gem, sword, commit, coin) to cached transparent PNG data URLs.
 */
export function renderSlotSymbolIcons3D(): Record<string, string> {
  if (cachedSlotIcons3D) return cachedSlotIcons3D;
  const result: Record<string, string> = {};
  try {
    const size = 160;
    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      preserveDrawingBuffer: true,
    });
    renderer.setSize(size, size);
    renderer.setPixelRatio(1);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.28;
    renderer.setClearColor(0x000000, 0);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 100);
    camera.position.set(0, 0.9, 13.5);
    camera.lookAt(0, 0, 0);

    scene.add(new THREE.HemisphereLight(0xfffbeb, 0x1e293b, 1.35));
    const keyLight = new THREE.DirectionalLight(0xfff3d1, 2.3);
    keyLight.position.set(8, 12, 14);
    scene.add(keyLight);
    const rimLight = new THREE.DirectionalLight(0x7dd3fc, 0.9);
    rimLight.position.set(-10, -4, 8);
    scene.add(rimLight);

    const goldMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.65, roughness: 0.22, emissive: 0x78350f, emissiveIntensity: 0.25 });
    const brightGoldMat = new THREE.MeshStandardMaterial({ color: 0xfde047, metalness: 0.55, roughness: 0.18, emissive: 0xb45309, emissiveIntensity: 0.35 });
    const rubyMat = new THREE.MeshStandardMaterial({ color: 0xf43f5e, metalness: 0.25, roughness: 0.14, emissive: 0x9f1239, emissiveIntensity: 0.45 });
    const sapphireMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, metalness: 0.2, roughness: 0.1, emissive: 0x0284c7, emissiveIntensity: 0.5, flatShading: true });
    const emeraldMat = new THREE.MeshStandardMaterial({ color: 0x34d399, metalness: 0.25, roughness: 0.15, emissive: 0x047857, emissiveIntensity: 0.5 });
    const bladeMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, metalness: 0.78, roughness: 0.18, emissive: 0xec4899, emissiveIntensity: 0.18 });
    const bronzeMat = new THREE.MeshStandardMaterial({ color: 0xd97706, metalness: 0.6, roughness: 0.3 });

    const renderGroup = (id: string, build: () => THREE.Group) => {
      const g = build();
      scene.add(g);
      renderer.clear();
      renderer.render(scene, camera);
      result[id] = renderer.domElement.toDataURL("image/png");
      scene.remove(g);
      g.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          (obj as THREE.Mesh).geometry.dispose();
        }
      });
    };

    // 1. star7: Sculpted 3D Beveled Golden Star
    renderGroup("star7", () => {
      const g = new THREE.Group();
      const shape = new THREE.Shape();
      for (let i = 0; i < 10; i++) {
        const r = i % 2 === 0 ? 3.2 : 1.38;
        const a = (i * Math.PI) / 5 - Math.PI / 2;
        if (i === 0) shape.moveTo(Math.cos(a) * r, -Math.sin(a) * r);
        else shape.lineTo(Math.cos(a) * r, -Math.sin(a) * r);
      }
      shape.closePath();
      const geom = new THREE.ExtrudeGeometry(shape, { depth: 0.85, bevelEnabled: true, bevelThickness: 0.32, bevelSize: 0.24, bevelSegments: 2 });
      geom.center();
      const star = new THREE.Mesh(geom, brightGoldMat);
      g.add(star);
      const centerGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.75, 0), rubyMat);
      centerGem.position.z = 0.72;
      g.add(centerGem);
      g.rotation.set(0.14, 0.28, 0);
      return g;
    });

    // 2. crown: Sculpted Royal 3D Jeweled Crown
    renderGroup("crown", () => {
      const g = new THREE.Group();
      const band = new THREE.Mesh(new THREE.CylinderGeometry(2.35, 2.0, 1.35, 16), goldMat);
      band.position.y = -0.85;
      g.add(band);
      const rim = new THREE.Mesh(new THREE.TorusGeometry(2.18, 0.24, 10, 24), brightGoldMat);
      rim.rotation.x = Math.PI / 2;
      rim.position.y = -1.45;
      g.add(rim);
      for (let i = 0; i < 5; i++) {
        const ang = (i / 5) * Math.PI * 2;
        const spike = new THREE.Mesh(new THREE.ConeGeometry(0.68, 2.0, 6), brightGoldMat);
        spike.position.set(Math.cos(ang) * 1.95, 0.65, Math.sin(ang) * 1.95);
        g.add(spike);
        const orb = new THREE.Mesh(new THREE.SphereGeometry(0.36, 10, 10), i % 2 === 0 ? rubyMat : sapphireMat);
        orb.position.set(Math.cos(ang) * 1.95, 1.72, Math.sin(ang) * 1.95);
        g.add(orb);
      }
      const frontRuby = new THREE.Mesh(new THREE.OctahedronGeometry(0.52, 0), rubyMat);
      frontRuby.position.set(0, -0.82, 2.22);
      g.add(frontRuby);
      g.rotation.set(0.22, 0.2, 0);
      return g;
    });

    // 3. gem: Faceted Sapphire Diamond Crystal
    renderGroup("gem", () => {
      const g = new THREE.Group();
      const top = new THREE.Mesh(new THREE.CylinderGeometry(1.55, 2.65, 1.1, 8), sapphireMat);
      top.position.y = 1.15;
      g.add(top);
      const bot = new THREE.Mesh(new THREE.ConeGeometry(2.65, 2.85, 8), sapphireMat);
      bot.rotation.x = Math.PI;
      bot.position.y = -0.82;
      g.add(bot);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(2.75, 0.14, 8, 24), brightGoldMat);
      ring.rotation.x = Math.PI / 2;
      ring.position.y = 0.6;
      g.add(ring);
      g.rotation.set(0.24, 0.38, -0.1);
      return g;
    });

    // 4. sword: Crossed Fantasy 3D Rune Swords
    renderGroup("sword", () => {
      const g = new THREE.Group();
      const makeSword = (rotZ: number, zOff: number) => {
        const sg = new THREE.Group();
        const blade = new THREE.Mesh(new THREE.BoxGeometry(0.68, 4.4, 0.22), bladeMat);
        blade.position.y = 0.7;
        sg.add(blade);
        const tip = new THREE.Mesh(new THREE.ConeGeometry(0.48, 1.0, 4), bladeMat);
        tip.rotation.y = Math.PI / 4;
        tip.position.y = 3.38;
        sg.add(tip);
        const guard = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.42, 0.48), goldMat);
        guard.position.y = -1.5;
        sg.add(guard);
        const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.24, 1.2, 8), bronzeMat);
        grip.position.y = -2.25;
        sg.add(grip);
        const pommel = new THREE.Mesh(new THREE.SphereGeometry(0.36, 10, 10), rubyMat);
        pommel.position.y = -2.95;
        sg.add(pommel);
        sg.rotation.z = rotZ;
        sg.position.z = zOff;
        return sg;
      };
      g.add(makeSword(0.68, 0.2));
      g.add(makeSword(-0.68, -0.2));
      g.rotation.set(0.12, 0.22, 0);
      return g;
    });

    // 5. commit: Emerald Crystal Git-Commit Node
    renderGroup("commit", () => {
      const g = new THREE.Group();
      const core = new THREE.Mesh(new THREE.OctahedronGeometry(1.75, 1), emeraldMat);
      g.add(core);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(2.05, 0.28, 10, 24), brightGoldMat);
      g.add(ring);
      const rodL = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 1.8, 10), goldMat);
      rodL.rotation.z = Math.PI / 2;
      rodL.position.x = -2.65;
      g.add(rodL);
      const rodR = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 1.8, 10), goldMat);
      rodR.rotation.z = Math.PI / 2;
      rodR.position.x = 2.65;
      g.add(rodR);
      g.rotation.set(0.2, 0.3, 0);
      return g;
    });

    // 6. coin: Stacked Gleaming Gold Casino Coins
    renderGroup("coin", () => {
      const g = new THREE.Group();
      const positions: [number, number, number, number][] = [
        [-0.75, -1.25, 0.2, 0.0],
        [-0.75, -0.55, 0.2, 0.1],
        [-0.75, 0.15, 0.2, -0.05],
        [1.05, -0.85, -0.25, 0.08],
        [1.05, -0.15, -0.25, -0.06],
        [0.1, 1.25, 0.45, 0.35],
      ];
      positions.forEach(([x, y, z, rz]) => {
        const c = new THREE.Mesh(new THREE.CylinderGeometry(1.55, 1.55, 0.5, 20), brightGoldMat);
        c.position.set(x, y, z);
        c.rotation.z = rz;
        g.add(c);
        const rim = new THREE.Mesh(new THREE.TorusGeometry(1.52, 0.1, 8, 24), goldMat);
        rim.rotation.x = Math.PI / 2;
        rim.position.set(x, y + 0.22, z);
        rim.rotation.y = rz;
        g.add(rim);
      });
      g.rotation.set(0.32, 0.25, 0);
      return g;
    });

    [goldMat, brightGoldMat, rubyMat, sapphireMat, emeraldMat, bladeMat, bronzeMat].forEach((m) => m.dispose());
    renderer.dispose();
    cachedSlotIcons3D = result;
  } catch {
    // fallback gracefully
  }
  return result;
}


