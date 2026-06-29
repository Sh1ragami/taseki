import React, { useEffect, useRef } from "react";
import * as THREE from "three";
import type { Monster } from "../utils/monster";

interface MonsterRendererProps {
  monster: Monster;
  animationState: "idle" | "work" | "sleep" | "dead";
  size?: number; // Visual size in pixels
}

export const MonsterRenderer: React.FC<MonsterRendererProps> = ({
  monster,
  animationState,
  size,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    // --- 1. Scene, Camera, Renderer Setup ---
    const scene = new THREE.Scene();
    
    // Determine dimensions (fit parent if size is not provided)
    let width = size || container.clientWidth || 300;
    let height = size || container.clientHeight || 300;

    const camera = new THREE.PerspectiveCamera(40, width / height, 1, 1000);
    // Position camera dynamically based on fullscreen vs pocket mode
    if (size) {
      camera.position.set(0, 48, 105);
    } else {
      // Fullscreen mode - position camera slightly lower for dynamic landscape HUD view
      camera.position.set(0, 42, 105);
    }
    
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(renderer.domElement);

    // Resize Handler for Fullscreen Fluid Layouts
    const handleResize = () => {
      if (size) return; // Keep fixed size if specified
      const w = container.clientWidth;
      const h = container.clientHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };

    window.addEventListener("resize", handleResize);
    // Timeout buffer to ensure layout container has fully mounted
    let resizeTimeout: number;
    if (!size) {
      resizeTimeout = window.setTimeout(handleResize, 100);
    }

    // --- 2. Lighting ---
    // Warm sunny day lighting
    const ambientLight = new THREE.AmbientLight(0xfffaed, 0.65);
    scene.add(ambientLight);

    const dirLight = new THREE.DirectionalLight(0xfff4db, 1.3);
    dirLight.position.set(25, 65, 35);
    dirLight.castShadow = true;
    dirLight.shadow.mapSize.width = 512;
    dirLight.shadow.mapSize.height = 512;
    dirLight.shadow.bias = -0.001;
    scene.add(dirLight);

    // --- 3. Platform & Nature Stage ---
    const stageGroup = new THREE.Group();
    scene.add(stageGroup);

    // Transparent Shadow Receiver Plane
    const groundGeom = new THREE.PlaneGeometry(350, 350);
    const groundMat = new THREE.ShadowMaterial({
      opacity: 0.45
    });
    const ground = new THREE.Mesh(groundGeom, groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = 0;
    ground.receiveShadow = true;
    stageGroup.add(ground);

    // Ancient stone pedestal cylinder
    const cylinderGeom = new THREE.CylinderGeometry(19, 21, 3, 24);
    const cylinderMat = new THREE.MeshPhongMaterial({
      color: 0x767066, // Weathered gray stone
      shininess: 12,
      flatShading: true
    });
    const pedestal = new THREE.Mesh(cylinderGeom, cylinderMat);
    pedestal.position.y = 1.5; // Sit slightly on the grass
    pedestal.receiveShadow = true;
    pedestal.castShadow = true;
    stageGroup.add(pedestal);

    // --- 4. Voxel Monster Construction ---
    const monsterGroup = new THREE.Group();
    scene.add(monsterGroup);

    const grid = monster.pixelGrid;
    const voxelSize = 2.6; // Size of cubes
    const thickness = 3.5; // Depth thickness
    const boxGeom = new THREE.BoxGeometry(voxelSize, voxelSize, thickness);

    // Center calculations: 12 columns * voxelSize
    const startX = -((12 * voxelSize) / 2) + voxelSize / 2;
    // Set heights so the monster stands exactly on the stone pedestal (pedestal top is at y=3.0)
    const startY = (12 * voxelSize) - voxelSize / 2; 

    const voxels: THREE.Mesh[] = [];
    const voxelInitialPositions: THREE.Vector3[] = [];
    const materialsCache: { [color: string]: THREE.MeshPhongMaterial } = {};

    for (let r = 0; r < 12; r++) {
      for (let c = 0; c < 12; c++) {
        const color = grid[r][c];
        if (color !== "transparent") {
          let voxelColor = color;
          
          // Greyscale for dead/inactive state
          if (animationState === "dead") {
            if (color === "#000000") voxelColor = "#1c1c1c";
            else if (color === monster.primaryColor) voxelColor = "#666666";
            else voxelColor = "#aaaaaa";
          }

          if (!materialsCache[voxelColor]) {
            materialsCache[voxelColor] = new THREE.MeshPhongMaterial({
              color: new THREE.Color(voxelColor),
              shininess: 25,
              flatShading: true // PS1/PS2 styled flat polygons
            });
          }

          const mesh = new THREE.Mesh(boxGeom, materialsCache[voxelColor]);
          mesh.position.set(
            startX + c * voxelSize,
            startY - r * voxelSize + 3.0, // align on top of 3D stone pedestal (y=3)
            0
          );
          mesh.castShadow = true;
          mesh.receiveShadow = true;
          monsterGroup.add(mesh);
          voxels.push(mesh);
          voxelInitialPositions.push(mesh.position.clone());
        }
      }
    }

    // Set camera target to look exactly at the center of the 3D voxel monster
    camera.lookAt(0, 16, 0);

    // --- 5. Particles Group ---
    const particleGroup = new THREE.Group();
    scene.add(particleGroup);
    const particleGeom = new THREE.BoxGeometry(1.2, 1.2, 1.2);
    const activeParticles: { mesh: THREE.Mesh; velocity: THREE.Vector3; life: number; maxLife: number }[] = [];

    // Training dust clouds (replacing cyber sweat drop)
    const spawnDustParticle = () => {
      const mat = new THREE.MeshBasicMaterial({ 
        color: 0xc4bda7, // Dust beige
        transparent: true,
        opacity: 0.8
      });
      const pMesh = new THREE.Mesh(particleGeom, mat);
      pMesh.position.set(
        (Math.random() - 0.5) * 20,
        3.0 + Math.random() * 4, // spawn near pedestal top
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

    // Sleep bubbles (replacing neon Z)
    const spawnSleepParticle = () => {
      const mat = new THREE.MeshBasicMaterial({ 
        color: 0xffffff, // Gentle white bubbles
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

    const animate = () => {
      frameId = requestAnimationFrame(animate);
      time += 1;

      // Slowly rotate stone pedestal for classic showcase feel
      pedestal.rotation.y = time * 0.0018;

      // Update active particles
      for (let i = activeParticles.length - 1; i >= 0; i--) {
        const p = activeParticles[i];
        p.mesh.position.add(p.velocity);
        p.life++;
        p.mesh.scale.setScalar(1.0 - p.life / p.maxLife);
        
        if (animationState === "sleep") {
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
      if (animationState === "idle") {
        // Slow float and breathing
        monsterGroup.position.y = Math.sin(time * 0.035) * 1.0;
        monsterGroup.rotation.y = Math.sin(time * 0.012) * 0.18;
        monsterGroup.position.x = 0;
        monsterGroup.rotation.x = 0;
        monsterGroup.rotation.z = 0;

        voxels.forEach((v, idx) => {
          v.position.copy(voxelInitialPositions[idx]);
          v.rotation.set(0, 0, 0);
        });
      }
      else if (animationState === "work") {
        // Shaking & spinning training action
        monsterGroup.position.x = (Math.random() - 0.5) * 1.0;
        monsterGroup.position.y = (Math.random() - 0.5) * 1.0 + 0.5;
        monsterGroup.rotation.y = time * 0.11; 

        if (Math.random() < 0.25) {
          spawnDustParticle();
        }
      }
      else if (animationState === "sleep") {
        // Gentle breathing scale
        const breathe = Math.sin(time * 0.018);
        monsterGroup.position.y = breathe * 0.4;
        monsterGroup.scale.set(1.0, 1.0 + breathe * 0.02, 1.0);
        monsterGroup.rotation.y = -0.2; 

        if (Math.random() < 0.04) {
          spawnSleepParticle();
        }
      }
      else if (animationState === "dead") {
        // Exploding collapsing deconstruction animation (voxels drop to the grass)
        voxels.forEach((v, idx) => {
          const speed = 0.4 + (idx % 6) * 0.08;
          const dirX = Math.sin(idx * 8.2) * 0.35;
          const dirZ = Math.cos(idx * 3.6) * 0.35;
          
          if (v.position.y > 0) { // stop at grass level (y=0)
            v.position.y -= speed;
            v.position.x += dirX;
            v.position.z += dirZ;
            v.rotation.x += 0.04;
            v.rotation.y += 0.06;
          }
        });
        
        // Sun dims slightly
        dirLight.intensity = Math.max(0.4, dirLight.intensity - 0.01);
      }

      renderer.render(scene, camera);
    };

    animate();

    // --- 7. Resource Dispositions ---
    return () => {
      cancelAnimationFrame(frameId);
      window.removeEventListener("resize", handleResize);
      if (resizeTimeout) window.clearTimeout(resizeTimeout);
      container.removeChild(renderer.domElement);
      renderer.dispose();
      
      boxGeom.dispose();
      groundGeom.dispose();
      cylinderGeom.dispose();
      Object.values(materialsCache).forEach(m => m.dispose());
      groundMat.dispose();
      cylinderMat.dispose();
      particleGeom.dispose();
      
      activeParticles.forEach(p => {
        p.mesh.geometry.dispose();
        (p.mesh.material as THREE.Material).dispose();
      });
    };
  }, [monster, animationState, size]);

  return (
    <div className="w-full h-full relative overflow-hidden flex items-center justify-center">
      <div ref={containerRef} className="w-full h-full absolute inset-0" />
    </div>
  );
};
