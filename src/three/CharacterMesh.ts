import * as THREE from 'three';
import type { Religion } from '../types';

export interface CharacterRig {
  root: THREE.Group;
  bodyPivot: THREE.Group;
  torso: THREE.Group;
  head: THREE.Group;
  leftArm: THREE.Group;
  leftForearm: THREE.Group;
  rightArm: THREE.Group;
  rightForearm: THREE.Group;
  leftLeg: THREE.Group;
  leftShin: THREE.Group;
  rightLeg: THREE.Group;
  rightShin: THREE.Group;
  waterEffects: THREE.Group;
  nameTagSprite: THREE.Sprite;
  hitMesh: THREE.Mesh;
}

const SKIN_TONES: Record<Religion, number> = {
  Islam: 0xf1c29b,
  Hinduism: 0xdba479,
  Christianity: 0xf4cfb0,
  Sikhism: 0xe2ad82,
  Buddhism: 0xf0c79e,
  Atheist: 0xedc4a3,
};

function makeMat(color: number, roughness = 0.55, metalness = 0.05) {
  return new THREE.MeshStandardMaterial({ color, roughness, metalness });
}

const NAMETAG_STYLES: Record<
  Religion,
  { bg: string; text: string; sub: string; border: string }
> = {
  Islam: {
    bg: 'rgba(5, 150, 105, 0.94)',
    text: '#ffffff',
    sub: '#d1fae5',
    border: 'rgba(255,255,255,0.65)',
  },
  Hinduism: {
    bg: 'rgba(249, 115, 22, 0.94)',
    text: '#ffffff',
    sub: '#ffedd5',
    border: 'rgba(255,255,255,0.65)',
  },
  Christianity: {
    bg: 'rgba(255, 255, 255, 0.96)',
    text: '#0f172a',
    sub: '#475569',
    border: 'rgba(15, 23, 42, 0.25)',
  },
  Buddhism: {
    bg: 'rgba(250, 204, 21, 0.95)',
    text: '#0f172a',
    sub: '#713f12',
    border: 'rgba(113, 63, 18, 0.35)',
  },
  Sikhism: {
    bg: 'rgba(37, 99, 235, 0.94)',
    text: '#ffffff',
    sub: '#dbeafe',
    border: 'rgba(255,255,255,0.65)',
  },
  Atheist: {
    bg: 'rgba(100, 116, 139, 0.94)',
    text: '#ffffff',
    sub: '#e2e8f0',
    border: 'rgba(255,255,255,0.55)',
  },
};

function createNameTag(username: string, religion: Religion, isSelf: boolean): THREE.Sprite {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 76;
  const ctx = canvas.getContext('2d')!;

  ctx.clearRect(0, 0, canvas.width, canvas.height);

  const style = NAMETAG_STYLES[religion];

  // Pill background colored by religion
  ctx.fillStyle = style.bg;
  ctx.beginPath();
  ctx.roundRect(14, 10, 228, 54, 27);
  ctx.fill();

  ctx.strokeStyle = isSelf ? '#0f172a' : style.border;
  ctx.lineWidth = isSelf ? 3.5 : 2;
  ctx.stroke();

  ctx.fillStyle = style.text;
  ctx.font = 'bold 22px Inter, system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(isSelf ? `${username.slice(0, 12)} (You)` : username.slice(0, 14), 128, 29);

  ctx.fillStyle = style.sub;
  ctx.font = '700 13px Inter, system-ui, sans-serif';
  ctx.fillText(religion, 128, 49);

  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(1.7, 0.5, 1);
  sprite.position.set(0, 2.38, 0);
  return sprite;
}

function createWaterEffects(): THREE.Group {
  const group = new THREE.Group();
  const ringMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0ea5e9,
    emissiveIntensity: 0.4,
    transparent: true,
    opacity: 0.65,
    roughness: 0.15,
    side: THREE.DoubleSide,
  });

  // Two swirling water ribbons like in the reference video
  const torus1 = new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.035, 10, 32, Math.PI * 1.4), ringMat);
  torus1.rotation.x = Math.PI / 2.2;
  torus1.position.y = 0.95;
  group.add(torus1);

  const torus2 = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.028, 10, 32, Math.PI * 1.2), ringMat);
  torus2.rotation.x = -Math.PI / 2.4;
  torus2.rotation.z = 0.8;
  torus2.position.y = 1.25;
  group.add(torus2);

  // Water droplets
  for (let i = 0; i < 8; i++) {
    const drop = new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 8), ringMat);
    const angle = (i / 8) * Math.PI * 2;
    drop.position.set(Math.cos(angle) * 0.42, 0.9 + (i % 3) * 0.22, Math.sin(angle) * 0.42);
    group.add(drop);
  }

  group.visible = false;
  return group;
}

export function createCharacterRig(
  username: string,
  religion: Religion,
  isSelf = false
): CharacterRig {
  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  bodyPivot.position.y = 0;
  root.add(bodyPivot);

  const skinMat = makeMat(SKIN_TONES[religion], 0.6);
  const eyeMat = makeMat(0x1e293b, 0.2);

  // Palette per religion
  let topColor = 0xf8fafc;
  let bottomColor = 0xf1f5f9;
  let shoeColor = 0x1e293b;

  switch (religion) {
    case 'Islam':
      // Inspired by the boy in the video: crisp white thobe + embroidered kufi + backpack
      topColor = 0xf8fafc;
      bottomColor = 0xf1f5f9;
      shoeColor = 0x1e293b;
      break;
    case 'Hinduism':
      topColor = 0xf97316; // Saffron kurta
      bottomColor = 0xfef3c7; // Cream dhoti
      shoeColor = 0x78350f;
      break;
    case 'Christianity':
      topColor = 0x1e3a8a; // Navy tunic/blazer
      bottomColor = 0x334155;
      shoeColor = 0x0f172a;
      break;
    case 'Sikhism':
      topColor = 0x2563eb; // Royal blue kurta
      bottomColor = 0x1e293b;
      shoeColor = 0x0f172a;
      break;
    case 'Buddhism':
      topColor = 0x991b1b; // Maroon monastic robe
      bottomColor = 0xb45309; // Saffron lower drape
      shoeColor = 0x78350f;
      break;
    case 'Atheist':
      topColor = 0x475569; // Slate hoodie
      bottomColor = 0x1d4ed8; // Denim jeans
      shoeColor = 0xe2e8f0;
      break;
  }

  const topMat = makeMat(topColor, 0.65);
  const bottomMat = makeMat(bottomColor, 0.7);
  const shoeMat = makeMat(shoeColor, 0.5);

  // Torso group (pivots at waist y=0.72)
  const torso = new THREE.Group();
  torso.position.y = 0.72;
  bodyPivot.add(torso);

  const chestMesh = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.58, 0.3), topMat);
  chestMesh.position.y = 0.29;
  chestMesh.castShadow = true;
  chestMesh.receiveShadow = true;
  torso.add(chestMesh);

  // Thobe skirt / kurta hem
  if (religion === 'Islam' || religion === 'Hinduism' || religion === 'Buddhism') {
    const hem = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.28, 0.32), topMat);
    hem.position.y = -0.04;
    hem.castShadow = true;
    torso.add(hem);
  }

  // Religion-specific torso details
  if (religion === 'Islam') {
    // Blue backpack from the video character!
    const packMat = makeMat(0x1e3a8a, 0.6);
    const pack = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.42, 0.16), packMat);
    pack.position.set(0, 0.28, -0.21);
    pack.castShadow = true;
    torso.add(pack);
  } else if (religion === 'Hinduism') {
    // Gold/Rudraksha mala necklace
    const mala = new THREE.Mesh(
      new THREE.TorusGeometry(0.14, 0.025, 8, 20),
      makeMat(0xd97706, 0.4, 0.3)
    );
    mala.rotation.x = Math.PI / 2.3;
    mala.position.set(0, 0.52, 0.05);
    torso.add(mala);
  } else if (religion === 'Christianity') {
    // Gold Cross pendant
    const crossMat = makeMat(0xfbbf24, 0.25, 0.7);
    const vBar = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.16, 0.02), crossMat);
    vBar.position.set(0, 0.38, 0.16);
    const hBar = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.035, 0.02), crossMat);
    hBar.position.set(0, 0.41, 0.16);
    torso.add(vBar, hBar);
  } else if (religion === 'Buddhism') {
    // Saffron sash across shoulder
    const sash = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.14, 0.32), makeMat(0xf59e0b, 0.6));
    sash.rotation.z = 0.45;
    sash.position.set(0, 0.32, 0);
    torso.add(sash);
  }

  // Head group (pivots at neck y=0.62 inside torso)
  const head = new THREE.Group();
  head.position.y = 0.62;
  torso.add(head);

  const headMesh = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.44, 0.44), skinMat);
  headMesh.position.y = 0.22;
  headMesh.castShadow = true;
  head.add(headMesh);

  // Eyes
  const leftEye = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.07, 0.03), eyeMat);
  leftEye.position.set(-0.1, 0.24, 0.22);
  const rightEye = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.07, 0.03), eyeMat);
  rightEye.position.set(0.1, 0.24, 0.22);
  head.add(leftEye, rightEye);

  // Religion-specific headwear / facial features
  if (religion === 'Islam') {
    // Embroidered white Kufi cap (from video)
    const kufi = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.25, 0.16, 16), makeMat(0xffffff, 0.5));
    kufi.position.y = 0.46;
    kufi.castShadow = true;
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.255, 0.255, 0.04, 16), makeMat(0xcbd5e1, 0.4));
    band.position.y = 0.41;
    head.add(kufi, band);
  } else if (religion === 'Hinduism') {
    // Hair + Red/Saffron Tilak
    const hair = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.12, 0.46), makeMat(0x1e293b));
    hair.position.y = 0.44;
    const tilak = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.1, 0.02), makeMat(0xdc2626));
    tilak.position.set(0, 0.34, 0.225);
    head.add(hair, tilak);
  } else if (religion === 'Christianity') {
    const hair = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.14, 0.46), makeMat(0x78350f));
    hair.position.y = 0.45;
    head.add(hair);
  } else if (religion === 'Sikhism') {
    // Royal Blue Dastar (Turban) + Beard
    const dastar = new THREE.Mesh(new THREE.SphereGeometry(0.29, 16, 12), makeMat(0x1d4ed8, 0.6));
    dastar.scale.set(1, 0.85, 1.05);
    dastar.position.y = 0.44;
    dastar.castShadow = true;
    const beard = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.18, 0.14), makeMat(0x1e293b));
    beard.position.set(0, 0.06, 0.17);
    head.add(dastar, beard);
  } else if (religion === 'Buddhism') {
    // Serene shaved head (subtle brow mark)
    const bindi = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 8), makeMat(0xfbbf24));
    bindi.position.set(0, 0.33, 0.22);
    head.add(bindi);
  } else if (religion === 'Atheist') {
    // Modern hair + round glasses
    const hair = new THREE.Mesh(new THREE.BoxGeometry(0.49, 0.14, 0.47), makeMat(0x334155));
    hair.position.y = 0.45;
    const glassMat = makeMat(0x0f172a, 0.2, 0.4);
    const gL = new THREE.Mesh(new THREE.TorusGeometry(0.065, 0.012, 8, 16), glassMat);
    gL.position.set(-0.1, 0.24, 0.23);
    const gR = new THREE.Mesh(new THREE.TorusGeometry(0.065, 0.012, 8, 16), glassMat);
    gR.position.set(0.1, 0.24, 0.23);
    head.add(hair, gL, gR);
  }

  // Arms (pivoting at shoulder y=0.52)
  function buildArm(side: -1 | 1) {
    const arm = new THREE.Group();
    arm.position.set(side * 0.34, 0.52, 0);

    const upper = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.28, 0.16), topMat);
    upper.position.y = -0.14;
    upper.castShadow = true;
    arm.add(upper);

    const forearm = new THREE.Group();
    forearm.position.y = -0.28;
    arm.add(forearm);

    const lower = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.24, 0.14), skinMat);
    lower.position.y = -0.12;
    lower.castShadow = true;
    forearm.add(lower);

    if (religion === 'Sikhism' && side === 1) {
      const kara = new THREE.Mesh(
        new THREE.TorusGeometry(0.085, 0.015, 8, 16),
        makeMat(0xcbd5e1, 0.2, 0.85)
      );
      kara.rotation.x = Math.PI / 2;
      kara.position.y = -0.18;
      forearm.add(kara);
    }

    return { arm, forearm };
  }

  const leftA = buildArm(-1);
  const rightA = buildArm(1);
  torso.add(leftA.arm, rightA.arm);

  // Legs (pivoting at hip y=0.72)
  function buildLeg(side: -1 | 1) {
    const leg = new THREE.Group();
    leg.position.set(side * 0.13, 0.72, 0);

    const thigh = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.34, 0.2), bottomMat);
    thigh.position.y = -0.17;
    thigh.castShadow = true;
    leg.add(thigh);

    const shin = new THREE.Group();
    shin.position.y = -0.34;
    leg.add(shin);

    const calf = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.28, 0.18), bottomMat);
    calf.position.y = -0.14;
    calf.castShadow = true;
    shin.add(calf);

    const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.1, 0.28), shoeMat);
    shoe.position.set(0, -0.33, 0.04);
    shoe.castShadow = true;
    shin.add(shoe);

    return { leg, shin };
  }

  const leftL = buildLeg(-1);
  const rightL = buildLeg(1);
  bodyPivot.add(leftL.leg, rightL.leg);

  // Water effects for Wudu
  const waterEffects = createWaterEffects();
  root.add(waterEffects);

  // Name tag
  const nameTagSprite = createNameTag(username, religion, isSelf);
  root.add(nameTagSprite);

  // Invisible hit-box for easy clicking
  const hitMesh = new THREE.Mesh(
    new THREE.BoxGeometry(0.85, 2.1, 0.85),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  hitMesh.position.y = 1.05;
  root.add(hitMesh);

  return {
    root,
    bodyPivot,
    torso,
    head,
    leftArm: leftA.arm,
    leftForearm: leftA.forearm,
    rightArm: rightA.arm,
    rightForearm: rightA.forearm,
    leftLeg: leftL.leg,
    leftShin: leftL.shin,
    rightLeg: rightL.leg,
    rightShin: rightL.shin,
    waterEffects,
    nameTagSprite,
    hitMesh,
  };
}
