import React, { useEffect, useRef } from "react";
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import type { Monster } from "../utils/monster";
import { getModelPathForLanguage } from "../utils/monster";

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
}

export const MonsterRenderer: React.FC<MonsterRendererProps> = ({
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

  useEffect(() => {
    monsterRef.current = monster;
    animationStateRef.current = animationState;
    thrownItemRef.current = thrownItem;
    thrownItemTargetRef.current = thrownItemTarget;
    onItemCatchRef.current = onItemCatch;
    onItemTimeoutRef.current = onItemTimeout;
    onThrowExecuteRef.current = onThrowExecute;
    customRotationYRef.current = customRotationY;
  }, [monster, animationState, thrownItem, thrownItemTarget, onItemCatch, onItemTimeout, onThrowExecute, customRotationY]);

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
    if (isSummonMode) {
      camera.position.set(-ox, 70, 160); // High and far start position
    } else if (size && size >= 500) {
      camera.position.set(-ox, 28, 70);
    } else if (size) {
      camera.position.set(-ox, 48, 105);
    } else {
      camera.position.set(-ox, 42, 105);
    }
    
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.35;
    container.appendChild(renderer.domElement);

    const handleResize = () => {
      if (size) return;
      const w = container.clientWidth;
      const h = container.clientHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      camera.lookAt(-ox, 16, 0);
      renderer.setSize(w, h);
    };

    window.addEventListener("resize", handleResize);
    let resizeTimeout: number;
    if (!size) {
      resizeTimeout = window.setTimeout(handleResize, 100);
    }

    // --- 2. Lighting ---
    // Bright ambient light to prevent pitch-black shadows
    const ambientLight = new THREE.AmbientLight(0xffffff, isSummonMode ? 0.9 : 1.8);
    scene.add(ambientLight);

    // Hemisphere light for soft sky & ground ambient gradient
    const hemiLight = new THREE.HemisphereLight(0xffffff, 0x444455, isSummonMode ? 0.6 : 1.3);
    hemiLight.position.set(0, 50, 0);
    scene.add(hemiLight);

    // Main directional sunlight for ground shadow casting
    const dirLight = new THREE.DirectionalLight(0xfff8ea, isSummonMode ? 1.2 : 2.5);
    dirLight.position.set(30, 80, 50);
    dirLight.castShadow = true;
    dirLight.shadow.mapSize.width = 1024;
    dirLight.shadow.mapSize.height = 1024;
    dirLight.shadow.bias = -0.0005;
    scene.add(dirLight);

    // Front fill light to illuminate front faces clearly
    const fillLight = new THREE.DirectionalLight(0xffffff, isSummonMode ? 0.6 : 1.4);
    fillLight.position.set(-20, 40, 60);
    scene.add(fillLight);

    // --- 3. Platform Stage ---
    const stageGroup = new THREE.Group();
    scene.add(stageGroup);

    const groundGeom = new THREE.PlaneGeometry(350, 350);
    const groundMat = new THREE.ShadowMaterial({ opacity: 0.45 });
    const ground = new THREE.Mesh(groundGeom, groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = 0;
    ground.receiveShadow = true;
    stageGroup.add(ground);

    let pedestal: THREE.Mesh | null = null;
    let cylinderGeom: THREE.CylinderGeometry | null = null;
    let cylinderMat: THREE.MeshPhongMaterial | null = null;

    if (isSummonMode) {
      cylinderGeom = new THREE.CylinderGeometry(19, 21, 3, 24);
      cylinderMat = new THREE.MeshPhongMaterial({
        color: 0x767066,
        shininess: 12,
        flatShading: true
      });
      pedestal = new THREE.Mesh(cylinderGeom, cylinderMat);
      pedestal.position.y = 1.5;
      pedestal.receiveShadow = true;
      pedestal.castShadow = true;
      stageGroup.add(pedestal);
    }

    // --- 4. 3D GLB Monster Model Loading ---
    const monsterGroup = new THREE.Group();
    scene.add(monsterGroup);

    // Scale down initially if summoning
    if (isSummonMode) {
      monsterGroup.scale.set(0.001, 0.001, 0.001);
    }

    let mixer: THREE.AnimationMixer | null = null;
    const voxels: THREE.Mesh[] = [];
    const voxelInitialPositions: THREE.Vector3[] = [];
    const materialsCache: { [color: string]: THREE.MeshPhongMaterial } = {};

    const modelPath = monster.modelPath || getModelPathForLanguage(monster.language);
    const loader = new GLTFLoader();

    loader.load(
      modelPath,
      (gltf) => {
        const model = gltf.scene;

        // Calculate bounding box and scale to standard height (~22 units)
        const box = new THREE.Box3().setFromObject(model);
        const sizeVec = new THREE.Vector3();
        box.getSize(sizeVec);
        const maxDim = Math.max(sizeVec.x, sizeVec.y, sizeVec.z);

        const targetSize = 22;
        const scaleFactor = maxDim > 0 ? targetSize / maxDim : 1;
        model.scale.setScalar(scaleFactor);

        // Center model and position sit directly on ground (y = 0)
        const center = new THREE.Vector3();
        box.getCenter(center);
        model.position.x = -center.x * scaleFactor;
        model.position.y = -box.min.y * scaleFactor;
        model.position.z = -center.z * scaleFactor;

        // Enable shadow map casting & optimize material brightness
        model.traverse((child) => {
          if ((child as THREE.Mesh).isMesh) {
            const mesh = child as THREE.Mesh;
            mesh.castShadow = true;
            mesh.receiveShadow = false; // Prevent dark self-shadowing on the model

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

        // Setup GLTF animation clips if available
        if (gltf.animations && gltf.animations.length > 0) {
          mixer = new THREE.AnimationMixer(model);
          const action = mixer.clipAction(gltf.animations[0]);
          action.play();
        }

        monsterGroup.add(model);
      },
      undefined,
      (err) => {
        console.warn(`Failed to load GLB model at ${modelPath}, fallback to voxel representation`, err);
        // Fallback: build voxel model if 3D GLB load fails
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
                  flatShading: true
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
      }
    );

    camera.lookAt(-ox, 16, 0);

    // --- 5. Particles Group ---
    const particleGroup = new THREE.Group();
    scene.add(particleGroup);
    const particleGeom = new THREE.BoxGeometry(1.2, 1.2, 1.2);
    const activeParticles: { mesh: THREE.Mesh; velocity: THREE.Vector3; life: number; maxLife: number }[] = [];

    const spawnDustParticle = () => {
      const mat = new THREE.MeshBasicMaterial({ 
        color: 0xc4bda7,
        transparent: true,
        opacity: 0.8
      });
      const pMesh = new THREE.Mesh(particleGeom, mat);
      pMesh.position.set(
        (Math.random() - 0.5) * 20,
        3.0 + Math.random() * 4,
        (Math.random() - 0.5) * 8
      );
      particleGroup.add(pMesh);
      activeParticles.push({
        mesh: pMesh,
        velocity: new THREE.Vector3((Math.random() - 0.5) * 0.3, 0.35 + Math.random() * 0.35, (Math.random() - 0.5) * 0.3),
        life: 0,
        maxLife: 20 + Math.random() * 15
      });
    };

    const spawnSleepParticle = () => {
      const mat = new THREE.MeshBasicMaterial({ 
        color: 0xffffff,
        transparent: true,
        opacity: 0.6
      });
      const pMesh = new THREE.Mesh(particleGeom, mat);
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

    // Helper to clamp movement coordinates to the bottom 1/3 ground area with realistic depth perspective
    const clampToWalkArea = (x: number, z: number) => {
      const minZ = -10; // Horizon limit (top boundary of the bottom 1/3 ground area)
      const maxZ = 24;  // Near limit (bottom edge of screen)
      const clampedZ = Math.max(minZ, Math.min(maxZ, z));
      
      const t = (clampedZ - minZ) / (maxZ - minZ); // 0 (far) to 1 (near)
      const maxAbsX = 22 + t * 13; // 22 at horizon, 35 near camera
      const clampedX = Math.max(-maxAbsX, Math.min(maxAbsX, x));
      
      return { x: clampedX, z: clampedZ };
    };

    const initialPos = clampToWalkArea(0, 6);
    const monsterPos = new THREE.Vector3(initialPos.x, 0, initialPos.z);
    const targetPos = new THREE.Vector3(initialPos.x, 0, initialPos.z);
    let walkState: "idle" | "walk" | "joy" = "idle";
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

    const animate = () => {
      frameId = requestAnimationFrame(animate);
      time++;

      if (mixer && animationStateRef.current !== "still") {
        mixer.update(0.016);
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

      if (pedestal) {
        pedestal.rotation.y = time * 0.0018;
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
        // Summon progress interpolation (240 frames = 4 seconds)
        const t = Math.min(1, time / 240);
        
        // 1. Lerp camera from sky-far to face-zoom
        camera.position.y = 70 - (70 - 16) * t;
        camera.position.z = 160 - (160 - 68) * t;
        camera.lookAt(-ox, 16, 0);

        // 2. Scale monster from 0.001 to 1 (Pedestal size is untouched)
        const currentScale = 0.001 + (1.0 - 0.001) * t;
        monsterGroup.scale.set(currentScale, currentScale, currentScale);
        if (pedestal) {
          pedestal.scale.set(1, 1, 1); // Keep pedestal size constant
        }

        // 3. Brightness fade-in (Boost lighting as monster materializes)
        dirLight.intensity = 0.5 + (2.8 - 0.5) * t;
        ambientLight.intensity = 0.3 + (0.95 - 0.3) * t;

        // Slow rotate (default)
        monsterGroup.position.y = Math.sin(time * 0.02) * 0.6;
        // If a custom rotation is supplied (e.g., developer mode), use it.
        if (customRotationYRef.current !== undefined) {
          monsterGroup.rotation.y = customRotationYRef.current;
        } else {
          monsterGroup.rotation.y = time * 0.015;
        }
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

        // Safe check and reset if from other states
        stateTimer--;
        if (stateTimer <= 0) {
          if (walkState === "idle") {
            walkState = "walk";
            // Pick random destination within bottom 1/3 walk area with perspective clamping
            const randZ = -10 + Math.random() * 34; // -10 to 24
            const t = (randZ - (-10)) / 34;
            const maxAbsX = 22 + t * 13;
            const randX = (Math.random() * 2 - 1) * maxAbsX;
            targetPos.set(randX, 0, randZ);
            stateTimer = 120 + Math.floor(Math.random() * 180); // walk 2~5s
          } else {
            walkState = "idle";
            stateTimer = 80 + Math.floor(Math.random() * 120); // stand 1.3~3.3s
          }
        }

        if (walkState === "walk") {
          walkAnimTime += 1;
          const dir = new THREE.Vector3().subVectors(targetPos, monsterPos);
          const dist = dir.length();
          if (dist > 0.5) {
            dir.normalize();
            const speed = 0.16; // walk speed
            monsterPos.addScaledVector(dir, speed);
            
            // Turn to face movement direction
            const targetRotation = Math.atan2(dir.x, dir.z);
            let diff = targetRotation - monsterGroup.rotation.y;
            diff = Math.atan2(Math.sin(diff), Math.cos(diff));
            monsterGroup.rotation.y += diff * 0.06;

            // Bounce walking animation
            monsterGroup.position.y = 1.0 + Math.abs(Math.sin(walkAnimTime * 0.16)) * 1.6;
            monsterGroup.rotation.z = Math.sin(walkAnimTime * 0.16) * 0.07;
          } else {
            // Jump for joy on reaching destination!
            walkState = "joy";
            joyTimer = 45; // 0.75 seconds of jumping
          }
        } else if (walkState === "joy") {
          joyTimer--;
          // Bouncing jump animations
          monsterGroup.position.y = 1.0 + Math.abs(Math.sin(joyTimer * 0.25)) * 3.5;
          monsterGroup.rotation.z = Math.sin(joyTimer * 0.35) * 0.09;
          monsterGroup.rotation.y += 0.06; // do a slight spin

          if (joyTimer <= 0) {
            walkState = "idle";
            stateTimer = 80 + Math.floor(Math.random() * 120);
          }
        } else {
          walkAnimTime = 0;
          monsterGroup.position.y = Math.sin(time * 0.035) * 0.8;
          monsterGroup.rotation.z = 0;
          // Slowly face front (0 rads) or maintain stand angle with light breathing oscillation
          monsterGroup.rotation.y += (Math.sin(time * 0.01) * 0.04 - monsterGroup.rotation.y) * 0.02;
        }

        // Always clamp monster position to walk area
        const clampedMonster = clampToWalkArea(monsterPos.x, monsterPos.z);
        monsterPos.x = clampedMonster.x;
        monsterPos.z = clampedMonster.z;

        monsterGroup.position.x = monsterPos.x;
        monsterGroup.position.z = monsterPos.z;
        monsterGroup.rotation.x = 0;

        voxels.forEach((v, idx) => {
          v.position.copy(voxelInitialPositions[idx]);
          v.rotation.set(0, 0, 0);
        });
      }
      else if (animationStateRef.current === "work") {
        monsterGroup.position.x = (Math.random() - 0.5) * 1.0;
        monsterGroup.position.y = (Math.random() - 0.5) * 1.0 + 0.5;
        monsterGroup.rotation.y = time * 0.11; 

        if (Math.random() < 0.25) {
          spawnDustParticle();
        }
      }
      else if (animationStateRef.current === "sleep") {
        const breathe = Math.sin(time * 0.018);
        monsterGroup.position.y = breathe * 0.4;
        monsterGroup.scale.set(1.0, 1.0 + breathe * 0.02, 1.0);
        monsterGroup.rotation.y = -0.2; 

        if (Math.random() < 0.04) {
          spawnSleepParticle();
        }
      }
      else if (animationStateRef.current === "dead") {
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

      renderer.render(scene, camera);
    };

    animate();

    return () => {
      cancelAnimationFrame(frameId);
      window.removeEventListener("resize", handleResize);
      if (resizeTimeout) window.clearTimeout(resizeTimeout);
      container.removeEventListener("pointerdown", onPointerDown);
      container.removeChild(renderer.domElement);
      renderer.dispose();
      
      groundGeom.dispose();
      if (cylinderGeom) cylinderGeom.dispose();
      Object.values(materialsCache).forEach(m => m.dispose());
      groundMat.dispose();
      if (cylinderMat) cylinderMat.dispose();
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
  }, [size, isSummonMode, isRanchTop]);

  return (
    <div className="w-full h-full relative overflow-hidden flex items-center justify-center">
      <div ref={containerRef} className="w-full h-full absolute inset-0" />
    </div>
  );
};
