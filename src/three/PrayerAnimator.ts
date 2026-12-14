import * as THREE from 'three';
import type { CharacterRig } from './CharacterMesh';

export type PrayerStepId =
  | 'wudu_hands'
  | 'wudu_face'
  | 'wudu_head_feet'
  | 'takbir'
  | 'qiyam'
  | 'ruku'
  | 'qawmah'
  | 'sujud_1'
  | 'jalsa'
  | 'sujud_2'
  | 'tashahhud'
  | 'salam'
  | 'aarti';

export interface PrayerStepDef {
  id: PrayerStepId;
  phase: 'Wudu' | 'Namaz';
  title: string;
  arabic: string;
  description: string;
  weight: number;
}

export const PRAYER_SEQUENCE: PrayerStepDef[] = [
  {
    id: 'wudu_hands',
    phase: 'Wudu',
    title: 'Washing Hands & Mouth',
    arabic: 'بِسْمِ اللَّهِ',
    description: 'Washing both hands up to the wrists three times and rinsing the mouth.',
    weight: 1.0,
  },
  {
    id: 'wudu_face',
    phase: 'Wudu',
    title: 'Washing Face & Arms',
    arabic: 'الْوُضُوء',
    description: 'Washing the face completely and both arms up to the elbows.',
    weight: 1.2,
  },
  {
    id: 'wudu_head_feet',
    phase: 'Wudu',
    title: 'Masah & Washing Feet',
    arabic: 'مَسْحُ الرَّأْسِ',
    description: 'Wiping the head gently and washing both feet up to the ankles.',
    weight: 1.0,
  },
  {
    id: 'takbir',
    phase: 'Namaz',
    title: 'Niyyah & Takbir',
    arabic: 'اللَّهُ أَكْبَرُ',
    description: 'Facing the Qibla, raising both hands to the ears to begin Salah.',
    weight: 0.9,
  },
  {
    id: 'qiyam',
    phase: 'Namaz',
    title: 'Qiyam (Standing & Recitation)',
    arabic: 'سُورَةُ الْفَاتِحَة',
    description: 'Standing upright with hands folded, reciting Al-Fatihah and a Surah.',
    weight: 2.0,
  },
  {
    id: 'ruku',
    phase: 'Namaz',
    title: 'Ruku (Bowing)',
    arabic: 'سُبْحَانَ رَبِّيَ الْعَظِيمِ',
    description: 'Bowing with back straight and hands resting firmly on the knees.',
    weight: 1.3,
  },
  {
    id: 'qawmah',
    phase: 'Namaz',
    title: 'Qawmah (Rising from Ruku)',
    arabic: 'سَمِعَ اللَّهُ لِمَنْ حَمِدَهُ',
    description: 'Standing upright again and praising Allah before prostrating.',
    weight: 0.8,
  },
  {
    id: 'sujud_1',
    phase: 'Namaz',
    title: 'First Sujud (Prostration)',
    arabic: 'سُبْحَانَ رَبِّيَ الْأَعْلَى',
    description: 'Prostrating humbly with forehead, nose, palms, and knees on the mat.',
    weight: 1.4,
  },
  {
    id: 'jalsa',
    phase: 'Namaz',
    title: 'Jalsa (Sitting)',
    arabic: 'رَبِّ اغْفِرْ لِي',
    description: 'Sitting calmly between the two prostrations.',
    weight: 0.9,
  },
  {
    id: 'sujud_2',
    phase: 'Namaz',
    title: 'Second Sujud (Prostration)',
    arabic: 'سُبْحَانَ رَبِّيَ الْأَعْلَى',
    description: 'Performing the second prostration to complete the Rakat.',
    weight: 1.4,
  },
  {
    id: 'tashahhud',
    phase: 'Namaz',
    title: 'Tashahhud & Durood',
    arabic: 'التَّحِيَّاتُ لِلَّهِ',
    description: 'Sitting in Tashahhud, bearing witness and sending blessings.',
    weight: 1.5,
  },
  {
    id: 'salam',
    phase: 'Namaz',
    title: 'Taslim (Salam)',
    arabic: 'السَّلَامُ عَلَيْكُمْ وَرَحْمَةُ اللَّهِ',
    description: 'Turning head to the right and left to conclude the prayer in peace.',
    weight: 1.0,
  },
];

function lerp(a: number, b: number, t: number) {
  return a + (b - a) * t;
}

export function resetRigPose(rig: CharacterRig) {
  rig.bodyPivot.position.y = 0;
  rig.bodyPivot.rotation.set(0, 0, 0);
  rig.torso.rotation.set(0, 0, 0);
  rig.head.rotation.set(0, 0, 0);
  rig.leftArm.rotation.set(0, 0, 0);
  rig.leftForearm.rotation.set(0, 0, 0);
  rig.rightArm.rotation.set(0, 0, 0);
  rig.rightForearm.rotation.set(0, 0, 0);
  rig.leftLeg.rotation.set(0, 0, 0);
  rig.leftShin.rotation.set(0, 0, 0);
  rig.rightLeg.rotation.set(0, 0, 0);
  rig.rightShin.rotation.set(0, 0, 0);
  rig.waterEffects.visible = false;
}

export function animateWalking(rig: CharacterRig, time: number, speed = 1) {
  const s = Math.sin(time * 7.5 * speed);
  rig.waterEffects.visible = false;
  rig.bodyPivot.position.y = Math.abs(Math.cos(time * 7.5 * speed)) * 0.04;
  rig.torso.rotation.x = 0.05;
  rig.head.rotation.set(0, 0, 0);

  rig.leftLeg.rotation.x = s * 0.55;
  rig.rightLeg.rotation.x = -s * 0.55;
  rig.leftShin.rotation.x = Math.max(0, -s * 0.45);
  rig.rightShin.rotation.x = Math.max(0, s * 0.45);

  rig.leftArm.rotation.x = -s * 0.45;
  rig.rightArm.rotation.x = s * 0.45;
  rig.leftForearm.rotation.x = -0.2;
  rig.rightForearm.rotation.x = -0.2;
}

export function animatePrayerStep(
  rig: CharacterRig,
  step: PrayerStepId,
  stepProgress: number,
  elapsed: number
) {
  const smooth = 0.16;
  let bodyY = 0;
  let torsoX = 0;
  let headX = 0;
  let headY = 0;
  let lArmX = 0;
  let lArmZ = 0;
  let lForeX = 0;
  let rArmX = 0;
  let rArmZ = 0;
  let rForeX = 0;
  let lLegX = 0;
  let lShinX = 0;
  let rLegX = 0;
  let rShinX = 0;
  let showWater = false;

  switch (step) {
    case 'wudu_hands': {
      showWater = true;
      lArmX = -0.85 + Math.sin(elapsed * 6) * 0.12;
      rArmX = -0.85 - Math.sin(elapsed * 6) * 0.12;
      lArmZ = -0.25;
      rArmZ = 0.25;
      lForeX = -0.6;
      rForeX = -0.6;
      break;
    }
    case 'wudu_face': {
      showWater = true;
      lArmX = -1.7 + Math.sin(elapsed * 5) * 0.15;
      rArmX = -1.7 + Math.sin(elapsed * 5) * 0.15;
      lArmZ = -0.18;
      rArmZ = 0.18;
      lForeX = -0.8;
      rForeX = -0.8;
      headX = 0.15;
      break;
    }
    case 'wudu_head_feet': {
      showWater = true;
      torsoX = 0.25;
      lArmX = -1.2;
      rArmX = -1.2;
      lForeX = -0.4;
      rForeX = -0.4;
      break;
    }
    case 'takbir': {
      // Raise hands to ears
      lArmX = -2.45;
      rArmX = -2.45;
      lArmZ = -0.25;
      rArmZ = 0.25;
      lForeX = -0.65;
      rForeX = -0.65;
      headX = 0.12;
      break;
    }
    case 'qiyam': {
      // Fold hands over chest/navel
      lArmX = -0.7;
      rArmX = -0.75;
      lArmZ = -0.35;
      rArmZ = 0.35;
      lForeX = -1.25;
      rForeX = -1.35;
      headX = 0.18;
      break;
    }
    case 'ruku': {
      // Bow 90 degrees, hands on knees
      torsoX = 1.35;
      headX = -0.25;
      lArmX = -0.85;
      rArmX = -0.85;
      lForeX = -0.15;
      rForeX = -0.15;
      break;
    }
    case 'qawmah': {
      // Stand straight
      torsoX = 0.02;
      headX = 0.1;
      break;
    }
    case 'sujud_1':
    case 'sujud_2': {
      // Prostration on mat
      bodyY = -0.48;
      torsoX = 1.65;
      headX = 0.25;
      lLegX = -1.35;
      rLegX = -1.35;
      lShinX = 2.1;
      rShinX = 2.1;
      lArmX = -2.1;
      rArmX = -2.1;
      lForeX = -0.3;
      rForeX = -0.3;
      break;
    }
    case 'jalsa':
    case 'tashahhud': {
      // Sitting on knees
      bodyY = -0.38;
      torsoX = 0.06;
      headX = 0.18;
      lLegX = -1.35;
      rLegX = -1.35;
      lShinX = 2.25;
      rShinX = 2.25;
      lArmX = -0.55;
      rArmX = -0.55;
      lForeX = -0.65;
      rForeX = -0.65;
      break;
    }
    case 'salam': {
      bodyY = -0.38;
      torsoX = 0.06;
      lLegX = -1.35;
      rLegX = -1.35;
      lShinX = 2.25;
      rShinX = 2.25;
      lArmX = -0.55;
      rArmX = -0.55;
      lForeX = -0.65;
      rForeX = -0.65;
      headY = stepProgress < 0.5 ? -0.75 : 0.75;
      break;
    }
    case 'aarti': {
      // Circular clockwise Aarti lamp-offering motion with right arm
      torsoX = 0.08;
      headX = 0.14;
      rArmX = -1.35 + Math.sin(elapsed * 3.2) * 0.35;
      rArmZ = 0.25 + Math.cos(elapsed * 3.2) * 0.28;
      rForeX = -0.35;
      lArmX = -0.75;
      lArmZ = -0.25;
      lForeX = -0.8;
      break;
    }
  }

  rig.waterEffects.visible = showWater;
  if (showWater) {
    rig.waterEffects.rotation.y = elapsed * 3.2;
  }

  rig.bodyPivot.position.y = lerp(rig.bodyPivot.position.y, bodyY, smooth);
  rig.torso.rotation.x = lerp(rig.torso.rotation.x, torsoX, smooth);
  rig.head.rotation.x = lerp(rig.head.rotation.x, headX, smooth);
  rig.head.rotation.y = lerp(rig.head.rotation.y, headY, smooth);

  rig.leftArm.rotation.x = lerp(rig.leftArm.rotation.x, lArmX, smooth);
  rig.leftArm.rotation.z = lerp(rig.leftArm.rotation.z, lArmZ, smooth);
  rig.leftForearm.rotation.x = lerp(rig.leftForearm.rotation.x, lForeX, smooth);

  rig.rightArm.rotation.x = lerp(rig.rightArm.rotation.x, rArmX, smooth);
  rig.rightArm.rotation.z = lerp(rig.rightArm.rotation.z, rArmZ, smooth);
  rig.rightForearm.rotation.x = lerp(rig.rightForearm.rotation.x, rForeX, smooth);

  rig.leftLeg.rotation.x = lerp(rig.leftLeg.rotation.x, lLegX, smooth);
  rig.leftShin.rotation.x = lerp(rig.leftShin.rotation.x, lShinX, smooth);
  rig.rightLeg.rotation.x = lerp(rig.rightLeg.rotation.x, rLegX, smooth);
  rig.rightShin.rotation.x = lerp(rig.rightShin.rotation.x, rShinX, smooth);
}
