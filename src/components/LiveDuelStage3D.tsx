import React, { useEffect, useRef } from "react";
import * as THREE from "three";
import { clone as cloneSkinnedObject } from "three/examples/jsm/utils/SkeletonUtils.js";
import { loadCachedGLTF, MODEL_FRONT_ROTATION_Y } from "./MonsterRenderer";

export interface Stage3DBot {
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  shield: boolean;
  overdrive: boolean;
  facing: "UP" | "DOWN" | "LEFT" | "RIGHT";
  lastResult: string;
}

export interface Stage3DItem {
  id: number;
  x: number;
  y: number;
  type: "ENERGY" | "HEAL" | "OVERDRIVE";
}

export interface Stage3DDrone {
  id: number;
  x: number;
  y: number;
}

export interface Stage3DLaser {
  id: number;
  fromX: number;
  fromY: number;
  toX: number;
  toY: number;
  color: string;
  hit: boolean;
}

interface LiveDuelStage3DProps {
  gridW: number;
  gridH: number;
  walls: string[];
  hazards: string[];
  items: Stage3DItem[];
  drones: Stage3DDrone[];
  playerBot: Stage3DBot;
  rivalBot: Stage3DBot;
  lasers: Stage3DLaser[];
  playerModelPath: string;
  rivalModelPath: string;
  cameraPreset: "TACTICAL" | "DYNAMIC";
  isPlayerHacked?: boolean;
}

const TILE_SIZE = 2.0;

function gridToWorld(gx: number, gy: number, gridW: number, gridH: number): [number, number] {
  const wx = (gx - (gridW - 1) / 2) * TILE_SIZE;
  const wz = (gy - (gridH - 1) / 2) * TILE_SIZE;
  return [wx, wz];
}

function facingToYaw(facing: "UP" | "DOWN" | "LEFT" | "RIGHT"): number {
  switch (facing) {
    case "RIGHT":
      return Math.PI / 2;
    case "LEFT":
      return -Math.PI / 2;
    case "UP":
      return Math.PI;
    case "DOWN":
    default:
      return 0;
  }
}

export const LiveDuelStage3D: React.FC<LiveDuelStage3DProps> = React.memo(
  ({
    gridW,
    gridH,
    walls,
    hazards,
    items,
    drones,
    playerBot,
    rivalBot,
    lasers,
    playerModelPath,
    rivalModelPath,
    cameraPreset,
    isPlayerHacked = false,
  }) => {
    const mountRef = useRef<HTMLDivElement | null>(null);

    // Store latest simulation state in refs so Three.js animation loop reads at 60fps without recreating the scene
    const stateRef = useRef({
      items,
      drones,
      playerBot,
      rivalBot,
      lasers,
      cameraPreset,
      isPlayerHacked,
    });
    stateRef.current = { items, drones, playerBot, rivalBot, lasers, cameraPreset, isPlayerHacked };

    // Shared texture refs so rebuilds reuse loaded textures cleanly
    const texRef = useRef<{
      pillar?: THREE.Texture;
      hazard?: THREE.Texture;
      floor?: THREE.Texture;
    }>({});

    // Drag orbit offset
    const orbitYawRef = useRef(0);
    const draggingRef = useRef<{ active: boolean; lastX: number }>({ active: false, lastX: 0 });

    // Rebuild static terrain (walls & hazards) whenever a new arena map is generated
    const terrainGroupRef = useRef<THREE.Group | null>(null);
    const hazardMeshesRef = useRef<THREE.Mesh[]>([]);

    const buildTerrain = (group: THREE.Group, wallKeys: string[], hazardKeys: string[]) => {
      while (group.children.length > 0) {
        const c = group.children[0];
        group.remove(c);
      }
      hazardMeshesRef.current = [];

      const wallGeo = new THREE.BoxGeometry(TILE_SIZE * 0.9, 2.45, TILE_SIZE * 0.9);
      const wallCapGeo = new THREE.BoxGeometry(TILE_SIZE * 0.98, 0.24, TILE_SIZE * 0.98);
      const wallMat = new THREE.MeshStandardMaterial({
        map: texRef.current.pillar || null,
        bumpMap: texRef.current.pillar || null,
        bumpScale: 0.08,
        color: 0xffffff,
        roughness: 0.62,
        metalness: 0.25,
      });
      const wallCapMat = new THREE.MeshStandardMaterial({
        map: texRef.current.pillar || null,
        color: 0xd9b372,
        roughness: 0.45,
        metalness: 0.45,
      });

      wallKeys.forEach((key) => {
        const [sx, sy] = key.split(",").map(Number);
        const [wx, wz] = gridToWorld(sx, sy, gridW, gridH);
        const pillar = new THREE.Mesh(wallGeo, wallMat);
        pillar.position.set(wx, 1.22, wz);
        group.add(pillar);

        const cap = new THREE.Mesh(wallCapGeo, wallCapMat);
        cap.position.set(wx, 2.52, wz);
        group.add(cap);
      });

      const hazGeo = new THREE.PlaneGeometry(TILE_SIZE * 0.92, TILE_SIZE * 0.92);

      hazardKeys.forEach((key) => {
        const [sx, sy] = key.split(",").map(Number);
        const [wx, wz] = gridToWorld(sx, sy, gridW, gridH);
        const hazMat = new THREE.MeshStandardMaterial({
          map: texRef.current.hazard || null,
          emissiveMap: texRef.current.hazard || null,
          emissive: new THREE.Color(0xff4d1a),
          emissiveIntensity: 0.95,
          roughness: 0.4,
          metalness: 0.2,
        });
        const tile = new THREE.Mesh(hazGeo, hazMat);
        tile.rotation.x = -Math.PI / 2;
        tile.position.set(wx, 0.055, wz);
        group.add(tile);
        hazardMeshesRef.current.push(tile);
      });
    };

    useEffect(() => {
      if (terrainGroupRef.current) {
        buildTerrain(terrainGroupRef.current, walls, hazards);
      }
    }, [walls, hazards, gridW, gridH]);

    useEffect(() => {
      const container = mountRef.current;
      if (!container) return;

      const width = Math.max(container.clientWidth, 320);
      const height = Math.max(container.clientHeight, 240);

      const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: "high-performance" });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
      renderer.setSize(width, height);
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.setClearColor(0x000000, 0);
      container.innerHTML = "";
      container.appendChild(renderer.domElement);

      const scene = new THREE.Scene();

      // Load high-craft generated 3D textures (pillar stone, lava rune trap, arcane-cyber arena floor)
      const texLoader = new THREE.TextureLoader();
      const loadTex = (url: string) => {
        const tex = texLoader.load(url);
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.anisotropy = 4;
        return tex;
      };
      const pillarTex = loadTex("/textures/duel-pillar-stone.jpg");
      const hazardTex = loadTex("/textures/duel-hazard-lava.jpg");
      const floorTex = loadTex("/textures/duel-arena-floor.jpg");
      texRef.current = { pillar: pillarTex, hazard: hazardTex, floor: floorTex };

      const camera = new THREE.PerspectiveCamera(42, width / height, 0.5, 140);
      camera.position.set(0, 14.5, 16.2);
      camera.lookAt(0, 0.4, 0.2);

      // Cinematic Colosseum Lighting + Emergency Alert Light
      scene.add(new THREE.HemisphereLight(0xdbeafe, 0x1e293b, 1.45));
      const keyLight = new THREE.DirectionalLight(0xfff1d6, 2.0);
      keyLight.position.set(12, 24, 16);
      scene.add(keyLight);

      const blueRim = new THREE.PointLight(0x38bdf8, 2.4, 34);
      blueRim.position.set(-11, 6, 4);
      scene.add(blueRim);

      const roseRim = new THREE.PointLight(0xf43f5e, 2.4, 34);
      roseRim.position.set(11, 6, 4);
      scene.add(roseRim);

      const alertLight = new THREE.PointLight(0xff1e38, 0, 42);
      alertLight.position.set(0, 10, 4);
      scene.add(alertLight);

      // ===== 1. ARENA FLOOR & STONE COLOSSEUM RIM =====
      const floorW = gridW * TILE_SIZE;
      const floorH = gridH * TILE_SIZE;

      const baseDeck = new THREE.Mesh(
        new THREE.BoxGeometry(floorW + 1.4, 1.1, floorH + 1.4),
        new THREE.MeshStandardMaterial({ color: 0x1a2232, roughness: 0.72, metalness: 0.25 })
      );
      baseDeck.position.set(0, -0.56, 0);
      scene.add(baseDeck);

      // Golden trim rail around arena perimeter
      const trimMat = new THREE.MeshStandardMaterial({ color: 0xb7894a, roughness: 0.4, metalness: 0.65 });
      const topRail = new THREE.Mesh(new THREE.BoxGeometry(floorW + 1.6, 0.28, 0.34), trimMat);
      topRail.position.set(0, 0.14, -floorH / 2 - 0.55);
      scene.add(topRail);
      const botRail = topRail.clone();
      botRail.position.z = floorH / 2 + 0.55;
      scene.add(botRail);
      const leftRail = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.28, floorH + 1.6), trimMat);
      leftRail.position.set(-floorW / 2 - 0.55, 0.14, 0);
      scene.add(leftRail);
      const rightRail = leftRail.clone();
      rightRail.position.x = floorW / 2 + 0.55;
      scene.add(rightRail);

      // 4 Corner Colosseum Columns (Textured ancient stone)
      const colGeo = new THREE.CylinderGeometry(0.58, 0.72, 4.5, 8);
      const colMat = new THREE.MeshStandardMaterial({ map: pillarTex, color: 0xb8c4d4, roughness: 0.65, metalness: 0.3 });
      const beaconGeo = new THREE.OctahedronGeometry(0.42, 0);
      [
        [-floorW / 2 - 0.7, -floorH / 2 - 0.7, 0x38bdf8],
        [floorW / 2 + 0.7, -floorH / 2 - 0.7, 0xf43f5e],
        [-floorW / 2 - 0.7, floorH / 2 + 0.7, 0x38bdf8],
        [floorW / 2 + 0.7, floorH / 2 + 0.7, 0xf43f5e],
      ].forEach(([cx, cz, col]) => {
        const pillar = new THREE.Mesh(colGeo, colMat);
        pillar.position.set(cx, 1.9, cz);
        scene.add(pillar);
        const crystal = new THREE.Mesh(
          beaconGeo,
          new THREE.MeshBasicMaterial({ color: col })
        );
        crystal.position.set(cx, 4.75, cz);
        scene.add(crystal);
      });

      // Textured Arcane-Cyber Stone Arena Tiles (subtle checker contrast for crystal-clear 9x7 readability!)
      const tileGeo = new THREE.PlaneGeometry(TILE_SIZE * 0.98, TILE_SIZE * 0.98);
      const tileLightMat = new THREE.MeshStandardMaterial({ map: floorTex, color: 0xe2e8f0, roughness: 0.58, metalness: 0.25 });
      const tileDarkMat = new THREE.MeshStandardMaterial({ map: floorTex, color: 0xaab8c8, roughness: 0.64, metalness: 0.22 });
      for (let gx = 0; gx < gridW; gx++) {
        for (let gy = 0; gy < gridH; gy++) {
          const [wx, wz] = gridToWorld(gx, gy, gridW, gridH);
          const tile = new THREE.Mesh(tileGeo, (gx + gy) % 2 === 0 ? tileLightMat : tileDarkMat);
          tile.rotation.x = -Math.PI / 2;
          tile.position.set(wx, 0.01, wz);
          scene.add(tile);
        }
      }

      // Subtle glowing center arena ring
      const centerRing = new THREE.Mesh(
        new THREE.RingGeometry(2.6, 2.75, 48),
        new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.25 })
      );
      centerRing.rotation.x = -Math.PI / 2;
      centerRing.position.y = 0.03;
      scene.add(centerRing);

      // ===== 2. STATIC TERRAIN GROUP (Walls + Hazards) =====
      const terrainGroup = new THREE.Group();
      scene.add(terrainGroup);
      terrainGroupRef.current = terrainGroup;
      buildTerrain(terrainGroup, walls, hazards);

      // ===== 3. MONSTER ACTORS (Player + Rival) =====
      const createActorRig = (accentColor: number) => {
        const root = new THREE.Group();

        // Tactical Ground Ring
        const ring = new THREE.Mesh(
          new THREE.RingGeometry(0.74, 0.92, 32),
          new THREE.MeshBasicMaterial({ color: accentColor, transparent: true, opacity: 0.85, side: THREE.DoubleSide })
        );
        ring.rotation.x = -Math.PI / 2;
        ring.position.y = 0.06;
        root.add(ring);

        // Shield Dome (toggled when bot.shield is true)
        const shieldMesh = new THREE.Mesh(
          new THREE.SphereGeometry(1.18, 18, 14),
          new THREE.MeshBasicMaterial({
            color: accentColor,
            transparent: true,
            opacity: 0.26,
            wireframe: false,
            depthWrite: false,
          })
        );
        shieldMesh.position.y = 1.05;
        shieldMesh.visible = false;
        root.add(shieldMesh);

        // Overdrive Aura Ring
        const overdriveRing = new THREE.Mesh(
          new THREE.TorusGeometry(1.05, 0.08, 8, 28),
          new THREE.MeshBasicMaterial({ color: 0xe879f9 })
        );
        overdriveRing.rotation.x = Math.PI / 2;
        overdriveRing.position.y = 0.45;
        overdriveRing.visible = false;
        root.add(overdriveRing);

        // Model pivot
        const modelPivot = new THREE.Group();
        root.add(modelPivot);

        // Instant lightweight placeholder orb while GLB resolves
        const placeholder = new THREE.Mesh(
          new THREE.DodecahedronGeometry(0.62, 0),
          new THREE.MeshStandardMaterial({ color: accentColor, roughness: 0.35, metalness: 0.25 })
        );
        placeholder.position.y = 0.85;
        modelPivot.add(placeholder);

        scene.add(root);
        return { root, modelPivot, shieldMesh, overdriveRing, placeholder, baseFrontRot: 0 };
      };

      const playerRig = createActorRig(0x38bdf8);
      const rivalRig = createActorRig(0xf43f5e);

      const [initPx, initPz] = gridToWorld(stateRef.current.playerBot.x, stateRef.current.playerBot.y, gridW, gridH);
      playerRig.root.position.set(initPx, 0, initPz);
      const [initRx, initRz] = gridToWorld(stateRef.current.rivalBot.x, stateRef.current.rivalBot.y, gridW, gridH);
      rivalRig.root.position.set(initRx, 0, initRz);

      let disposed = false;

      const attachMonsterGLB = (rig: ReturnType<typeof createActorRig>, modelPath: string) => {
        loadCachedGLTF(modelPath)
          .then((gltf) => {
            if (disposed) return;
            const cloned = cloneSkinnedObject(gltf.scene);
            const box = new THREE.Box3().setFromObject(cloned);
            const dim = box.getSize(new THREE.Vector3());
            const maxDim = Math.max(dim.x, dim.y, dim.z, 0.001);
            const scale = 2.38 / maxDim;
            cloned.scale.setScalar(scale);

            const scaledBox = new THREE.Box3().setFromObject(cloned);
            const center = scaledBox.getCenter(new THREE.Vector3());
            cloned.position.set(-center.x, -scaledBox.min.y, -center.z);

            rig.modelPivot.remove(rig.placeholder);
            rig.baseFrontRot = MODEL_FRONT_ROTATION_Y[modelPath] ?? 0;
            cloned.rotation.y = rig.baseFrontRot;
            rig.modelPivot.add(cloned);
          })
          .catch(() => {});
      };

      attachMonsterGLB(playerRig, playerModelPath);
      attachMonsterGLB(rivalRig, rivalModelPath);

      // ===== 4. DYNAMIC POOLS: ITEMS, DRONES, LASERS =====
      const itemMap = new Map<number, THREE.Group>();
      const droneMap = new Map<number, { group: THREE.Group; ring: THREE.Mesh }>();
      const activeLasers = new Map<number, { group: THREE.Group; birth: number; burst?: THREE.Mesh }>();

      const itemGeo = new THREE.OctahedronGeometry(0.42, 0);
      const droneCoreGeo = new THREE.SphereGeometry(0.46, 14, 12);
      const droneRingGeo = new THREE.TorusGeometry(0.68, 0.06, 8, 22);
      const droneEyeGeo = new THREE.SphereGeometry(0.16, 10, 10);

      // ===== 5. ANIMATION LOOP =====
      let rafId = 0;
      const clock = new THREE.Clock();

      const animate = () => {
        if (disposed) return;
        rafId = requestAnimationFrame(animate);
        const dt = Math.min(clock.getDelta(), 0.08);
        const t = clock.elapsedTime;
        const cur = stateRef.current;

        // Smooth camera angle (TACTICAL high overview vs DYNAMIC low-angle monster battle cam!)
        const targetY = cur.cameraPreset === "DYNAMIC" ? 9.6 : 15.2;
        const targetDist = cur.cameraPreset === "DYNAMIC" ? 17.5 : 15.8;
        const yaw = orbitYawRef.current;
        const desiredCamX = Math.sin(yaw) * targetDist;
        const desiredCamZ = Math.cos(yaw) * targetDist;
        camera.position.x += (desiredCamX - camera.position.x) * Math.min(1, dt * 6);
        camera.position.y += (targetY - camera.position.y) * Math.min(1, dt * 6);
        camera.position.z += (desiredCamZ - camera.position.z) * Math.min(1, dt * 6);
        camera.lookAt(0, 0.55, 0.25);

        // Emergency red strobe light + camera rumble when cockpit is hacked!
        alertLight.intensity = cur.isPlayerHacked ? 3.5 + Math.sin(t * 16) * 2.5 : 0;

        // Pulse hazard lava rune tiles
        const hazGlow = 0.75 + Math.sin(t * 4.8) * 0.45;
        hazardMeshesRef.current.forEach((m) => {
          (m.material as THREE.MeshStandardMaterial).emissiveIntensity = hazGlow;
        });

        // Smoothly interpolate Player & Rival monsters across the 3D battlefield
        const lerpRate = Math.min(1, dt * 11);

        const updateRig = (rig: ReturnType<typeof createActorRig>, bot: Stage3DBot, phaseOffset: number) => {
          const [tx, tz] = gridToWorld(bot.x, bot.y, gridW, gridH);
          rig.root.position.x += (tx - rig.root.position.x) * lerpRate;
          rig.root.position.z += (tz - rig.root.position.z) * lerpRate;

          // Subtle energetic monster idle hop & breathing
          const speedSq = (tx - rig.root.position.x) ** 2 + (tz - rig.root.position.z) ** 2;
          const hop = speedSq > 0.04 ? Math.abs(Math.sin(t * 14)) * 0.35 : Math.abs(Math.sin(t * 3.8 + phaseOffset)) * 0.1;
          rig.modelPivot.position.y = hop;

          // Smooth yaw rotation toward facing direction
          const targetYaw = facingToYaw(bot.facing);
          let diff = targetYaw - rig.modelPivot.rotation.y;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          rig.modelPivot.rotation.y += diff * Math.min(1, dt * 12);

          // Shield & Overdrive VFX
          rig.shieldMesh.visible = bot.shield;
          if (bot.shield) {
            rig.shieldMesh.scale.setScalar(1 + Math.sin(t * 7) * 0.04);
          }
          rig.overdriveRing.visible = bot.overdrive;
          if (bot.overdrive) {
            rig.overdriveRing.rotation.z = t * 4.5;
            rig.overdriveRing.position.y = 0.45 + Math.sin(t * 6) * 0.18;
          }
        };

        updateRig(playerRig, cur.playerBot, 0);
        updateRig(rivalRig, cur.rivalBot, 1.8);

        // Sync 3D Floating Items
        const seenItemIds = new Set<number>();
        cur.items.forEach((it) => {
          seenItemIds.add(it.id);
          let g = itemMap.get(it.id);
          if (!g) {
            g = new THREE.Group();
            const color = it.type === "ENERGY" ? 0xfbbf24 : it.type === "HEAL" ? 0x34d399 : 0xe879f9;
            const crystal = new THREE.Mesh(
              itemGeo,
              new THREE.MeshStandardMaterial({
                color,
                emissive: color,
                emissiveIntensity: 0.45,
                roughness: 0.2,
                metalness: 0.5,
              })
            );
            crystal.position.y = 0.95;
            g.add(crystal);

            const halo = new THREE.Mesh(
              new THREE.RingGeometry(0.45, 0.58, 24),
              new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.55, side: THREE.DoubleSide })
            );
            halo.rotation.x = -Math.PI / 2;
            halo.position.y = 0.05;
            g.add(halo);

            const [wx, wz] = gridToWorld(it.x, it.y, gridW, gridH);
            g.position.set(wx, 0, wz);
            scene.add(g);
            itemMap.set(it.id, g);
          }
          g.children[0].rotation.y = t * 2.4 + it.id;
          g.children[0].position.y = 0.95 + Math.sin(t * 3.5 + it.id) * 0.16;
        });
        for (const [id, g] of itemMap.entries()) {
          if (!seenItemIds.has(id)) {
            scene.remove(g);
            itemMap.delete(id);
          }
        }

        // Sync 3D Roaming Drones
        const seenDroneIds = new Set<number>();
        cur.drones.forEach((d) => {
          seenDroneIds.add(d.id);
          let entry = droneMap.get(d.id);
          if (!entry) {
            const g = new THREE.Group();
            const core = new THREE.Mesh(
              droneCoreGeo,
              new THREE.MeshStandardMaterial({ color: 0x7e22ce, roughness: 0.3, metalness: 0.65 })
            );
            core.position.y = 1.1;
            g.add(core);

            const ring = new THREE.Mesh(
              droneRingGeo,
              new THREE.MeshBasicMaterial({ color: 0xf43f5e })
            );
            ring.position.y = 1.1;
            ring.rotation.x = Math.PI / 2.4;
            g.add(ring);

            const eye = new THREE.Mesh(droneEyeGeo, new THREE.MeshBasicMaterial({ color: 0xfde047 }));
            eye.position.set(0, 1.1, 0.42);
            g.add(eye);

            const [wx, wz] = gridToWorld(d.x, d.y, gridW, gridH);
            g.position.set(wx, 0, wz);
            scene.add(g);
            entry = { group: g, ring };
            droneMap.set(d.id, entry);
          }
          const [tx, tz] = gridToWorld(d.x, d.y, gridW, gridH);
          entry.group.position.x += (tx - entry.group.position.x) * lerpRate;
          entry.group.position.z += (tz - entry.group.position.z) * lerpRate;
          entry.group.position.y = Math.sin(t * 5 + d.id) * 0.14;
          entry.ring.rotation.z = t * 5.2;
        });
        for (const [id, entry] of droneMap.entries()) {
          if (!seenDroneIds.has(id)) {
            scene.remove(entry.group);
            droneMap.delete(id);
          }
        }

        // Sync 3D Battle Lasers & Impact Bursts
        const nowMs = performance.now();
        cur.lasers.forEach((l) => {
          if (!activeLasers.has(l.id)) {
            const g = new THREE.Group();
            const [fx, fz] = gridToWorld(l.fromX, l.fromY, gridW, gridH);
            const [tx, tz] = gridToWorld(l.toX, l.toY, gridW, gridH);
            const start = new THREE.Vector3(fx, 1.05, fz);
            const end = new THREE.Vector3(tx, 1.05, tz);
            const dist = Math.max(0.2, start.distanceTo(end));

            const beamGeo = new THREE.CylinderGeometry(l.hit ? 0.16 : 0.1, l.hit ? 0.16 : 0.1, dist, 8);
            const beamMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(l.color), transparent: true, opacity: 0.92 });
            const beam = new THREE.Mesh(beamGeo, beamMat);

            const coreGeo = new THREE.CylinderGeometry(0.05, 0.05, dist, 6);
            const core = new THREE.Mesh(coreGeo, new THREE.MeshBasicMaterial({ color: 0xffffff }));
            beam.add(core);

            beam.position.copy(start).add(end).multiplyScalar(0.5);
            beam.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), end.clone().sub(start).normalize());
            g.add(beam);

            let burst: THREE.Mesh | undefined;
            if (l.hit) {
              burst = new THREE.Mesh(
                new THREE.SphereGeometry(0.55, 12, 10),
                new THREE.MeshBasicMaterial({ color: 0xfde047, transparent: true, opacity: 0.9 })
              );
              burst.position.copy(end);
              g.add(burst);
            }

            scene.add(g);
            activeLasers.set(l.id, { group: g, birth: nowMs, burst });
          }
        });

        for (const [id, entry] of activeLasers.entries()) {
          const age = nowMs - entry.birth;
          if (age > 420) {
            scene.remove(entry.group);
            activeLasers.delete(id);
          } else if (entry.burst) {
            const p = age / 420;
            entry.burst.scale.setScalar(1 + p * 1.9);
            (entry.burst.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 0.9 * (1 - p));
          }
        }

        renderer.render(scene, camera);
      };

      animate();

      const ro = new ResizeObserver((entries) => {
        const entry = entries[0];
        if (!entry || disposed) return;
        const w = Math.max(entry.contentRect.width, 200);
        const h = Math.max(entry.contentRect.height, 160);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
      });
      ro.observe(container);

      return () => {
        disposed = true;
        cancelAnimationFrame(rafId);
        ro.disconnect();
        terrainGroupRef.current = null;
        renderer.dispose();
        renderer.forceContextLoss();
      };
    }, [gridW, gridH, playerModelPath, rivalModelPath]);

    return (
      <div
        ref={mountRef}
        onPointerDown={(e) => {
          draggingRef.current = { active: true, lastX: e.clientX };
        }}
        onPointerMove={(e) => {
          if (!draggingRef.current.active) return;
          const dx = e.clientX - draggingRef.current.lastX;
          draggingRef.current.lastX = e.clientX;
          orbitYawRef.current = Math.max(-0.85, Math.min(0.85, orbitYawRef.current - dx * 0.006));
        }}
        onPointerUp={() => {
          draggingRef.current.active = false;
        }}
        onPointerLeave={() => {
          draggingRef.current.active = false;
        }}
        className="relative z-10 w-full h-full cursor-grab active:cursor-grabbing"
        title="ドラッグで3D視点を回転"
      />
    );
  }
);
