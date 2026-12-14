import * as THREE from 'three';
import type { Religion } from '../types';

export interface ReligiousPlaceInstance {
  religion: Religion;
  name: string;
  group: THREE.Group;
  roofGroup: THREE.Group;
  interiorCenter: THREE.Vector3;
  prayerSpots: THREE.Vector3[];
}

function makeMat(color: number, roughness = 0.45, metalness = 0.1) {
  return new THREE.MeshStandardMaterial({ color, roughness, metalness });
}

function addWallBox(
  group: THREE.Group,
  w: number,
  h: number,
  d: number,
  x: number,
  y: number,
  z: number,
  mat: THREE.Material
) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  group.add(m);
  return m;
}

function createCurvedArch(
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
  shape.lineTo(-ahw, archHeight * 0.55);
  shape.quadraticCurveTo(-ahw * 0.65, archHeight * 0.95, 0, archHeight);
  shape.quadraticCurveTo(ahw * 0.65, archHeight * 0.95, ahw, archHeight * 0.55);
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

/** Parabolic curved Nagara Shikhara tower profile (Ram Mandir style) */
function createShikharaGeo(baseRadius: number, height: number): THREE.LatheGeometry {
  const pts: THREE.Vector2[] = [];
  const steps = 16;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const r = baseRadius * Math.pow(1 - t * 0.86, 0.72);
    const y = t * height;
    pts.push(new THREE.Vector2(Math.max(0.05, r), y));
  }
  return new THREE.LatheGeometry(pts, 12);
}

/** Curved lotus onion dome (Golden Temple style) */
function createLotusDomeGeo(radius: number, height: number): THREE.LatheGeometry {
  const pts: THREE.Vector2[] = [];
  const steps = 18;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const angle = t * Math.PI * 0.54;
    const r = Math.sin(angle) * radius * (1 + 0.16 * Math.sin(t * Math.PI));
    const y = (1 - Math.cos(angle)) * height + (t > 0.82 ? (t - 0.82) * height * 1.5 : 0);
    pts.push(new THREE.Vector2(Math.max(0.001, r), y));
  }
  pts.push(new THREE.Vector2(0.001, height * 1.2));
  return new THREE.LatheGeometry(pts, 28);
}

/** Concave sweeping pagoda roof tier */
function createPagodaTierGeo(radius: number, height: number): THREE.LatheGeometry {
  const pts: THREE.Vector2[] = [];
  const steps = 12;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const r = radius * Math.pow(1 - t, 1.45) + 0.25;
    const y = Math.pow(t, 0.75) * height;
    pts.push(new THREE.Vector2(r, y));
  }
  return new THREE.LatheGeometry(pts, 4);
}

function addSpots(
  group: THREE.Group,
  worldPos: THREE.Vector3,
  spotColor: number,
  zOffset = -1.2
): THREE.Vector3[] {
  const spots: THREE.Vector3[] = [];
  const xs = [-2.4, -1.2, 0, 1.2, 2.4];
  const mat = new THREE.MeshStandardMaterial({ color: spotColor, roughness: 0.85 });
  for (const x of xs) {
    const pad = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.04, 1.5), mat);
    pad.position.set(x, 0.34, zOffset);
    pad.receiveShadow = true;
    group.add(pad);
    spots.push(new THREE.Vector3(worldPos.x + x, 0.32, worldPos.z + zOffset + 0.15));
  }
  return spots;
}

/**
 * Ornate Hindu Mandir modeled after Ayodhya Ram Mandir reference:
 * Stepped sandstone plinth & stairs, carved Torana arched entrance & side Mandapas,
 * glowing golden Garbhagriha sanctum, curved parabolic Shikhara towers with Amalaka & saffron Dhwaja.
 */
export function createTempleModel(position: THREE.Vector3): ReligiousPlaceInstance {
  const group = new THREE.Group();
  group.position.copy(position);

  const sandstone = makeMat(0xf4b982, 0.55);
  const darkSand = makeMat(0xd99052, 0.6);
  const saffron = makeMat(0xf97316, 0.45);
  const gold = makeMat(0xfbbf24, 0.2, 0.82);
  const glowGold = new THREE.MeshStandardMaterial({
    color: 0xfef08a,
    emissive: 0xf59e0b,
    emissiveIntensity: 0.7,
    roughness: 0.3,
  });
  const floorMat = makeMat(0xfff7ed, 0.45);

  addWallBox(group, 10.6, 0.32, 10.6, 0, 0.16, 0, darkSand);
  addWallBox(group, 9.0, 0.06, 9.0, 0, 0.33, 0, floorMat);

  // Grand entrance stairs
  for (let s = 0; s < 3; s++) {
    addWallBox(group, 4.0 + s * 0.5, 0.1, 0.45, 0, 0.05 + (2 - s) * 0.09, 5.45 + s * 0.35, darkSand);
  }

  // Back wall + Glowing Garbhagriha arch
  addWallBox(group, 9.0, 3.2, 0.35, 0, 1.9, -4.3, sandstone);
  const sanctumArch = createCurvedArch(2.4, 2.5, 0.3, 1.5, 2.0, glowGold);
  sanctumArch.position.set(0, 0.35, -3.95);
  group.add(sanctumArch);

  // Side colonnade arches
  for (const side of [-1, 1]) {
    for (const bz of [-2.7, 0, 2.7]) {
      const bay = createCurvedArch(2.8, 3.2, 0.35, 1.5, 2.3, sandstone);
      bay.rotation.y = Math.PI / 2;
      bay.position.set(side * 4.3, 0.34, bz);
      group.add(bay);
    }
  }

  // Front Torana arched portal + carved pillars
  const frontPortal = createCurvedArch(3.8, 3.4, 0.45, 2.3, 2.6, sandstone);
  frontPortal.position.set(0, 0.34, 4.32);
  group.add(frontPortal);
  for (const sx of [-3.1, 3.1]) {
    const sideArch = createCurvedArch(2.6, 3.2, 0.35, 1.4, 2.2, darkSand);
    sideArch.position.set(sx, 0.34, 4.3);
    group.add(sideArch);
  }

  // Roof + Curved Parabolic Ram Mandir Shikharas
  const roofGroup = new THREE.Group();
  addWallBox(roofGroup, 9.4, 0.28, 9.4, 0, 3.65, 0, sandstone);

  const mainTower = new THREE.Mesh(createShikharaGeo(2.2, 4.9), sandstone);
  mainTower.position.set(0, 3.8, -0.8);
  mainTower.castShadow = true;
  roofGroup.add(mainTower);

  const amalaka = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.22, 10, 16), gold);
  amalaka.rotation.x = Math.PI / 2;
  amalaka.position.set(0, 8.75, -0.8);
  roofGroup.add(amalaka);

  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.4, 8), gold);
  pole.position.set(0, 9.5, -0.8);
  const flag = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.5, 0.04), saffron);
  flag.position.set(0.58, 9.9, -0.8);
  roofGroup.add(pole, flag);

  // Symmetrical smaller curved Shikharas
  const subTowers: [number, number, number, number, number][] = [
    [-2.5, 3.8, -0.5, 1.35, 2.7],
    [2.5, 3.8, -0.5, 1.35, 2.7],
    [0, 3.8, 2.2, 1.45, 2.5],
    [-3.3, 3.8, 1.9, 1.0, 2.0],
    [3.3, 3.8, 1.9, 1.0, 2.0],
  ];
  for (const [sx, sy, sz, rad, h] of subTowers) {
    const t = new THREE.Mesh(createShikharaGeo(rad, h), darkSand);
    t.position.set(sx, sy, sz);
    t.castShadow = true;
    const tip = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 8), gold);
    tip.position.set(sx, sy + h + 0.12, sz);
    roofGroup.add(t, tip);
  }

  group.add(roofGroup);
  const prayerSpots = addSpots(group, position, 0xea580c);

  return {
    religion: 'Hinduism',
    name: 'Hindu Mandir (Temple)',
    group,
    roofGroup,
    interiorCenter: new THREE.Vector3(position.x, 1.2, position.z),
    prayerSpots,
  };
}

/**
 * Ornate Gothic Church with pointed arches, stained-glass rose window,
 * flying buttress ribs, tall steeple, and golden cross.
 */
export function createChurchModel(position: THREE.Vector3): ReligiousPlaceInstance {
  const group = new THREE.Group();
  group.position.copy(position);

  const stone = makeMat(0xf8fafc, 0.45);
  const slate = makeMat(0x334155, 0.5);
  const navy = makeMat(0x1e3a8a, 0.5);
  const gold = makeMat(0xfbbf24, 0.25, 0.8);
  const stainedGlass = new THREE.MeshStandardMaterial({
    color: 0x60a5fa,
    emissive: 0x3b82f6,
    emissiveIntensity: 0.35,
    roughness: 0.2,
  });

  addWallBox(group, 9.8, 0.28, 10.2, 0, 0.14, 0, slate);
  addWallBox(group, 8.8, 0.06, 9.2, 0, 0.3, 0, stone);

  addWallBox(group, 8.8, 3.4, 0.35, 0, 2.0, -4.4, stone);
  for (const side of [-1, 1]) {
    for (const bz of [-2.8, 0, 2.8]) {
      const bay = createCurvedArch(2.9, 3.4, 0.35, 1.4, 2.4, stone);
      bay.rotation.y = Math.PI / 2;
      bay.position.set(side * 4.2, 0.3, bz);
      group.add(bay);
    }
  }

  const frontPortal = createCurvedArch(8.8, 3.5, 0.4, 2.4, 2.7, stone);
  frontPortal.position.set(0, 0.3, 4.4);
  group.add(frontPortal);

  // Stained-glass Rose Window above entrance
  const roseFrame = new THREE.Mesh(new THREE.TorusGeometry(0.75, 0.09, 10, 24), slate);
  roseFrame.position.set(0, 3.15, 4.62);
  const rosePane = new THREE.Mesh(new THREE.CircleGeometry(0.7, 20), stainedGlass);
  rosePane.position.set(0, 3.15, 4.63);
  group.add(roseFrame, rosePane);

  // Altar + Cross inside
  addWallBox(group, 2.4, 0.9, 0.9, 0, 0.74, -3.5, navy);
  addWallBox(group, 0.18, 1.6, 0.12, 0, 2.2, -4.15, gold);
  addWallBox(group, 0.95, 0.18, 0.12, 0, 2.5, -4.15, gold);

  const roofGroup = new THREE.Group();
  const pitched = new THREE.Mesh(new THREE.ConeGeometry(6.6, 2.4, 4), slate);
  pitched.rotation.y = Math.PI / 4;
  pitched.position.set(0, 4.9, 0);
  pitched.castShadow = true;
  roofGroup.add(pitched);

  addWallBox(roofGroup, 1.9, 3.2, 1.9, 0, 5.4, 2.6, stone);
  const spire = new THREE.Mesh(new THREE.ConeGeometry(1.3, 2.6, 8), slate);
  spire.position.set(0, 8.25, 2.6);
  roofGroup.add(spire);

  addWallBox(roofGroup, 0.12, 1.0, 0.12, 0, 9.8, 2.6, gold);
  addWallBox(roofGroup, 0.6, 0.12, 0.12, 0, 10.0, 2.6, gold);

  group.add(roofGroup);
  const prayerSpots = addSpots(group, position, 0x1d4ed8);

  return {
    religion: 'Christianity',
    name: 'Church',
    group,
    roofGroup,
    interiorCenter: new THREE.Vector3(position.x, 1.2, position.z),
    prayerSpots,
  };
}

/**
 * Ornate Gurudwara Sahib modeled after Golden Temple (Harmandir Sahib):
 * Turquoise Sarovar pool, marble Parikrama & bridge, lower marble + golden upper arches,
 * curved fluted lotus golden dome, and 4 corner octagonal golden Chhatris.
 */
export function createGurudwaraModel(position: THREE.Vector3): ReligiousPlaceInstance {
  const group = new THREE.Group();
  group.position.copy(position);

  const marble = makeMat(0xffffff, 0.28);
  const sarovarMat = new THREE.MeshStandardMaterial({
    color: 0x0284c7,
    roughness: 0.15,
    metalness: 0.2,
    transparent: true,
    opacity: 0.88,
  });
  const gold = makeMat(0xfbbf24, 0.18, 0.88);
  const saffron = makeMat(0xf97316, 0.5);

  const sarovar = new THREE.Mesh(new THREE.BoxGeometry(11.2, 0.16, 11.2), sarovarMat);
  sarovar.position.y = 0.08;
  sarovar.receiveShadow = true;
  group.add(sarovar);

  addWallBox(group, 9.2, 0.24, 9.2, 0, 0.2, 0, marble);
  // Darshani Deori causeway bridge across front Sarovar
  addWallBox(group, 2.6, 0.22, 1.8, 0, 0.2, 5.2, marble);

  addWallBox(group, 8.6, 1.6, 0.35, 0, 1.12, -4.1, marble);
  addWallBox(group, 8.6, 1.6, 0.35, 0, 2.7, -4.1, gold);

  for (const side of [-1, 1]) {
    for (const bz of [-2.6, 0, 2.6]) {
      const bay = createCurvedArch(2.8, 3.2, 0.35, 1.5, 2.3, gold);
      bay.rotation.y = Math.PI / 2;
      bay.position.set(side * 4.1, 0.32, bz);
      group.add(bay);
    }
  }

  const frontPortal = createCurvedArch(8.6, 3.2, 0.38, 2.4, 2.5, gold);
  frontPortal.position.set(0, 0.32, 4.1);
  group.add(frontPortal);

  // Palki Sahib inside
  addWallBox(group, 2.2, 1.2, 1.2, 0, 0.9, -3.1, gold);

  // Nishan Sahib flagpole outside front-right
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 7.6, 10), saffron);
  pole.position.set(4.7, 4.0, 4.7);
  const nishanFlag = new THREE.Mesh(new THREE.ConeGeometry(0.65, 1.4, 3), saffron);
  nishanFlag.rotation.z = -Math.PI / 2;
  nishanFlag.position.set(5.4, 7.0, 4.7);
  group.add(pole, nishanFlag);

  // Roof + Curved Lotus Golden Dome + 4 Corner Chhatris
  const roofGroup = new THREE.Group();
  addWallBox(roofGroup, 9.0, 0.28, 9.0, 0, 3.65, 0, gold);

  const dome = new THREE.Mesh(createLotusDomeGeo(2.35, 2.5), gold);
  dome.position.set(0, 3.8, 0);
  dome.castShadow = true;
  roofGroup.add(dome);

  const kalash = new THREE.Mesh(new THREE.ConeGeometry(0.25, 0.9, 10), gold);
  kalash.position.set(0, 7.0, 0);
  roofGroup.add(kalash);

  const chhatriGeo = createLotusDomeGeo(0.68, 0.85);
  for (const [cx, cz] of [
    [-3.6, -3.6],
    [3.6, -3.6],
    [-3.6, 3.6],
    [3.6, 3.6],
  ] as [number, number][]) {
    addWallBox(roofGroup, 0.95, 0.9, 0.95, cx, 4.2, cz, marble);
    const cd = new THREE.Mesh(chhatriGeo, gold);
    cd.position.set(cx, 4.65, cz);
    roofGroup.add(cd);
  }

  group.add(roofGroup);
  const prayerSpots = addSpots(group, position, 0x2563eb);

  return {
    religion: 'Sikhism',
    name: 'Gurudwara Sahib',
    group,
    roofGroup,
    interiorCenter: new THREE.Vector3(position.x, 1.2, position.z),
    prayerSpots,
  };
}

/**
 * Ornate Buddhist Vihara (Pagoda) with concave sweeping eaves,
 * curved Torana gate, lotus altar, and golden Dharma spire.
 */
export function createPagodaModel(position: THREE.Vector3): ReligiousPlaceInstance {
  const group = new THREE.Group();
  group.position.copy(position);

  const crimson = makeMat(0x991b1b, 0.5);
  const gold = makeMat(0xfacc15, 0.25, 0.78);
  const stone = makeMat(0xfef3c7, 0.5);

  addWallBox(group, 9.6, 0.28, 9.6, 0, 0.14, 0, crimson);
  addWallBox(group, 8.4, 0.06, 8.4, 0, 0.3, 0, stone);

  addWallBox(group, 8.4, 3.1, 0.35, 0, 1.85, -4.0, crimson);
  addWallBox(group, 0.35, 3.1, 8.4, -4.0, 1.85, 0, crimson);
  addWallBox(group, 0.35, 3.1, 8.4, 4.0, 1.85, 0, crimson);

  const frontGate = createCurvedArch(8.4, 3.1, 0.38, 2.5, 2.4, crimson);
  frontGate.position.set(0, 0.3, 4.0);
  group.add(frontGate);

  const altar = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.2, 1.3, 16), gold);
  altar.position.set(0, 0.9, -3.0);
  group.add(altar);

  const roofGroup = new THREE.Group();
  const tier1 = new THREE.Mesh(createPagodaTierGeo(5.8, 1.5), crimson);
  tier1.rotation.y = Math.PI / 4;
  tier1.position.set(0, 3.4, 0);
  const tier2 = new THREE.Mesh(createPagodaTierGeo(4.2, 1.4), gold);
  tier2.rotation.y = Math.PI / 4;
  tier2.position.set(0, 4.8, 0);
  const tier3 = new THREE.Mesh(createPagodaTierGeo(2.6, 1.5), crimson);
  tier3.rotation.y = Math.PI / 4;
  tier3.position.set(0, 6.1, 0);
  const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.22, 1.4, 12), gold);
  spire.position.set(0, 8.1, 0);
  roofGroup.add(tier1, tier2, tier3, spire);
  group.add(roofGroup);

  const prayerSpots = addSpots(group, position, 0xd97706);

  return {
    religion: 'Buddhism',
    name: 'Buddhist Vihara (Pagoda)',
    group,
    roofGroup,
    interiorCenter: new THREE.Vector3(position.x, 1.2, position.z),
    prayerSpots,
  };
}
