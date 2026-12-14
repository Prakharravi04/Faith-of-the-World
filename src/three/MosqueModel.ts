import * as THREE from 'three';

export interface MosqueInstance {
  group: THREE.Group;
  roofGroup: THREE.Group;
  entranceWorldPos: THREE.Vector3;
  prayerSpots: THREE.Vector3[];
  wuduSpot: THREE.Vector3;
}

function createPrayerMatTexture(primary: string, border: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 192;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = primary;
  ctx.fillRect(0, 0, 128, 192);
  ctx.strokeStyle = border;
  ctx.lineWidth = 10;
  ctx.strokeRect(8, 8, 112, 176);

  ctx.strokeStyle = '#fef3c7';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(26, 162);
  ctx.lineTo(26, 58);
  ctx.quadraticCurveTo(64, 18, 102, 58);
  ctx.lineTo(102, 162);
  ctx.closePath();
  ctx.stroke();

  ctx.fillStyle = border;
  ctx.beginPath();
  ctx.ellipse(64, 102, 18, 26, 0, 0, Math.PI * 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

function createPointedArchMesh(
  width: number,
  height: number,
  depth: number,
  archWidth: number,
  archHeight: number,
  mat: THREE.Material
): THREE.Mesh {
  const shape = new THREE.Shape();
  const hw = width / 2;
  const ahw = archWidth / 2;
  shape.moveTo(-hw, 0);
  shape.lineTo(-ahw, 0);
  shape.lineTo(-ahw, archHeight * 0.58);
  shape.quadraticCurveTo(-ahw * 0.7, archHeight * 0.92, 0, archHeight);
  shape.quadraticCurveTo(ahw * 0.7, archHeight * 0.92, ahw, archHeight * 0.58);
  shape.lineTo(ahw, 0);
  shape.lineTo(hw, 0);
  shape.lineTo(hw, height);
  shape.lineTo(-hw, height);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03 });
  geo.translate(0, 0, -depth / 2);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

function createOnionDomeGeo(radius: number, height: number): THREE.LatheGeometry {
  const pts: THREE.Vector2[] = [];
  const steps = 16;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const angle = t * Math.PI * 0.52;
    const r = Math.sin(angle) * radius * (1 + 0.14 * Math.sin(t * Math.PI));
    const y = (1 - Math.cos(angle)) * height + (t > 0.85 ? (t - 0.85) * height * 1.4 : 0);
    pts.push(new THREE.Vector2(Math.max(0.001, r), y));
  }
  pts.push(new THREE.Vector2(0.001, height * 1.15));
  return new THREE.LatheGeometry(pts, 28);
}

/**
 * Ornate 3D Mosque modeled after the reference image:
 * Stepped grand staircase, curved pointed iwan & colonnade arches,
 * 4 multi-tiered octagonal minarets with balconies, and curved ribbed domes.
 */
export function createMosqueModel(position: THREE.Vector3): MosqueInstance {
  const group = new THREE.Group();
  group.position.copy(position);

  const ivoryMat = new THREE.MeshStandardMaterial({ color: 0xf6efe4, roughness: 0.42 });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0xe4d7c5, roughness: 0.5 });
  const domeMat = new THREE.MeshStandardMaterial({ color: 0xb0bac5, roughness: 0.28, metalness: 0.3 });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xfbbf24, roughness: 0.2, metalness: 0.85 });

  // Stepped base platform & front entrance stairs
  const platform = new THREE.Mesh(new THREE.BoxGeometry(10.6, 0.32, 10.6), trimMat);
  platform.position.y = 0.16;
  platform.receiveShadow = true;
  group.add(platform);

  for (let s = 0; s < 3; s++) {
    const stair = new THREE.Mesh(new THREE.BoxGeometry(4.2 + s * 0.4, 0.1, 0.45), trimMat);
    stair.position.set(0, 0.05 + (2 - s) * 0.09, 5.45 + s * 0.35);
    stair.receiveShadow = true;
    group.add(stair);
  }

  const floor = new THREE.Mesh(new THREE.BoxGeometry(9.2, 0.06, 9.2), ivoryMat);
  floor.position.y = 0.34;
  floor.receiveShadow = true;
  group.add(floor);

  // Back Qibla wall + curved Mihrab niche
  const backWall = new THREE.Mesh(new THREE.BoxGeometry(9.2, 3.4, 0.35), ivoryMat);
  backWall.position.set(0, 2.0, -4.4);
  backWall.castShadow = true;
  group.add(backWall);

  const mihrab = createPointedArchMesh(1.9, 2.5, 0.25, 1.2, 2.0, goldMat);
  mihrab.position.set(0, 0.36, -4.15);
  group.add(mihrab);

  // Side walls with 3 curved arched colonnade bays each
  for (const side of [-1, 1]) {
    for (const bz of [-2.8, 0, 2.8]) {
      const bay = createPointedArchMesh(2.9, 3.4, 0.36, 1.6, 2.4, ivoryMat);
      bay.rotation.y = Math.PI / 2;
      bay.position.set(side * 4.4, 0.34, bz);
      group.add(bay);
    }
  }

  // Grand curved Iwan front portal
  const centerPortal = createPointedArchMesh(3.8, 3.9, 0.5, 2.4, 2.9, ivoryMat);
  centerPortal.position.set(0, 0.34, 4.42);
  group.add(centerPortal);

  for (const sx of [-3.15, 3.15]) {
    const sidePortal = createPointedArchMesh(2.7, 3.4, 0.38, 1.5, 2.35, ivoryMat);
    sidePortal.position.set(sx, 0.34, 4.4);
    group.add(sidePortal);
  }

  // 4 Tall Octagonal Corner Minarets with multi-tiered balconies & onion caps
  const minaretCorners: [number, number][] = [
    [-4.65, 4.65],
    [4.65, 4.65],
    [-4.65, -4.65],
    [4.65, -4.65],
  ];
  const miniCapGeo = createOnionDomeGeo(0.48, 1.15);
  for (const [mx, mz] of minaretCorners) {
    const base = new THREE.Mesh(new THREE.BoxGeometry(1.15, 2.2, 1.15), trimMat);
    base.position.set(mx, 1.4, mz);
    base.castShadow = true;
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.48, 5.4, 8), ivoryMat);
    shaft.position.set(mx, 5.1, mz);
    shaft.castShadow = true;
    group.add(base, shaft);

    for (const by of [4.2, 5.8, 7.2]) {
      const balc = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.5, 0.26, 8), trimMat);
      balc.position.set(mx, by, mz);
      group.add(balc);
    }

    const cap = new THREE.Mesh(miniCapGeo, domeMat);
    cap.position.set(mx, 7.75, mz);
    const finial = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 8), goldMat);
    finial.position.set(mx, 9.1, mz);
    group.add(cap, finial);
  }

  // Roof & Curved Onion Domes Group
  const roofGroup = new THREE.Group();
  const roofSlab = new THREE.Mesh(new THREE.BoxGeometry(9.4, 0.3, 9.4), trimMat);
  roofSlab.position.set(0, 3.85, 0);
  roofSlab.castShadow = true;
  roofGroup.add(roofSlab);

  // Central Drum + Curved Grand Onion Dome
  const drum = new THREE.Mesh(new THREE.CylinderGeometry(2.35, 2.45, 0.85, 24), ivoryMat);
  drum.position.set(0, 4.4, 0);
  roofGroup.add(drum);

  const mainDome = new THREE.Mesh(createOnionDomeGeo(2.45, 2.7), domeMat);
  mainDome.position.set(0, 4.82, 0);
  mainDome.castShadow = true;
  roofGroup.add(mainDome);

  const finial = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.08, 0.9, 8), goldMat);
  finial.position.set(0, 8.2, 0);
  const crescent = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.045, 8, 16, Math.PI * 1.35), goldMat);
  crescent.position.set(0, 8.75, 0);
  crescent.rotation.z = 0.7;
  roofGroup.add(finial, crescent);

  // 4 Flanking Curved Domes
  const smallDomeGeo = createOnionDomeGeo(0.95, 1.1);
  for (const [dx, dz] of [
    [-2.7, 2.3],
    [2.7, 2.3],
    [-2.7, -2.3],
    [2.7, -2.3],
  ] as [number, number][]) {
    const sd = new THREE.Mesh(smallDomeGeo, domeMat);
    sd.position.set(dx, 4.0, dz);
    sd.castShadow = true;
    roofGroup.add(sd);
  }
  group.add(roofGroup);

  // Wudu fountain station inside front-left
  const wuduBasin = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.85, 0.55, 16), trimMat);
  wuduBasin.position.set(-2.7, 0.6, 2.2);
  const wuduWater = new THREE.Mesh(
    new THREE.CylinderGeometry(0.8, 0.8, 0.1, 16),
    new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.15, transparent: true, opacity: 0.85 })
  );
  wuduWater.position.set(-2.7, 0.85, 2.2);
  group.add(wuduBasin, wuduWater);

  // Patterned Prayer Mats inside
  const matTextures = [
    createPrayerMatTexture('#991b1b', '#d97706'),
    createPrayerMatTexture('#1e3a8a', '#93c5fd'),
    createPrayerMatTexture('#991b1b', '#d97706'),
    createPrayerMatTexture('#065f46', '#fcd34d'),
    createPrayerMatTexture('#1e3a8a', '#93c5fd'),
  ];

  const prayerSpots: THREE.Vector3[] = [];
  [-2.6, -1.3, 0, 1.3, 2.6].forEach((mx, idx) => {
    const tex = matTextures[idx % matTextures.length];
    const rug = new THREE.Mesh(
      new THREE.PlaneGeometry(1.1, 1.8),
      new THREE.MeshStandardMaterial({ map: tex, roughness: 0.85 })
    );
    rug.rotation.x = -Math.PI / 2;
    rug.position.set(mx, 0.38, -1.6);
    rug.receiveShadow = true;
    group.add(rug);
    prayerSpots.push(new THREE.Vector3(position.x + mx, 0.34, position.z - 1.25));
  });

  return {
    group,
    roofGroup,
    entranceWorldPos: new THREE.Vector3(position.x, 0.34, position.z + 5.8),
    prayerSpots,
    wuduSpot: new THREE.Vector3(position.x - 1.6, 0.34, position.z + 2.2),
  };
}
