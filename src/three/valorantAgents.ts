import * as THREE from 'three';
import { EnemyHighlightColor } from '../types/sensitivity';

export type ValorantAgentId = 'jett' | 'reyna' | 'omen' | 'phoenix' | 'cypher';

export const VALORANT_AGENT_IDS: ValorantAgentId[] = [
  'jett',
  'reyna',
  'omen',
  'phoenix',
  'cypher',
];

export const VALORANT_AGENT_META: Record<
  ValorantAgentId,
  { id: ValorantAgentId; name: string; role: string }
> = {
  jett: { id: 'jett', name: 'Jett', role: 'Duelliste' },
  reyna: { id: 'reyna', name: 'Reyna', role: 'Duelliste' },
  omen: { id: 'omen', name: 'Omen', role: 'Contrôleur' },
  phoenix: { id: 'phoenix', name: 'Phoenix', role: 'Duelliste' },
  cypher: { id: 'cypher', name: 'Cypher', role: 'Sentinelle' },
};

export const BOT_HEAD_Y = 1.62;
export const BOT_HEAD_RADIUS = 0.125;

export const HIGHLIGHT_HEX: Record<EnemyHighlightColor, number> = {
  red: 0xff3b4e,
  purple: 0xd946ef,
  yellow: 0xfacc15,
};

interface ClothAttachment {
  mesh: THREE.Object3D;
  baseRotX: number;
  baseRotZ: number;
  swingGain: number;
  phaseOffset: number;
}

interface AgentRig {
  root: THREE.Group;
  hips: THREE.Group;
  leftHip: THREE.Group;
  leftKnee: THREE.Group;
  rightHip: THREE.Group;
  rightKnee: THREE.Group;
  spine: THREE.Group;
  weaponPivot: THREE.Group;
  headPivot: THREE.Group;
  clothParts: ClothAttachment[];
}

export interface ValorantAgentRoster {
  botGroup: THREE.Group;
  hitboxes: THREE.Object3D[];
  activeAgentId: ValorantAgentId;
  setActiveAgent: (agentId: ValorantAgentId) => void;
  setEnemyHighlight: (color: EnemyHighlightColor) => void;
  triggerSpawnSettle: () => void;
  triggerHitFlinch: () => void;
  updateAnimation: (dtSec: number, worldVx: number, worldVz: number, nowMs: number) => void;
}

function makeGroundShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(64, 64, 6, 64, 64, 60);
    grad.addColorStop(0, 'rgba(8, 12, 18, 0.55)');
    grad.addColorStop(0.55, 'rgba(8, 12, 18, 0.25)');
    grad.addColorStop(1, 'rgba(8, 12, 18, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 128, 128);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makePaintedFaceTexture(opts: {
  skinHex: string;
  shadowHex: string;
  eyeHex: string;
  browHex: string;
}): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = opts.skinHex;
    ctx.fillRect(0, 0, 256, 256);

    ctx.fillStyle = opts.shadowHex;
    ctx.fillRect(0, 174, 256, 82);
    ctx.fillRect(0, 0, 44, 256);
    ctx.fillRect(212, 0, 44, 256);

    const cx = 128;
    ctx.strokeStyle = opts.browHex;
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(cx - 46, 102);
    ctx.lineTo(cx - 14, 110);
    ctx.moveTo(cx + 46, 102);
    ctx.lineTo(cx + 14, 110);
    ctx.stroke();

    ctx.fillStyle = '#0F172A';
    ctx.fillRect(cx - 42, 116, 24, 12);
    ctx.fillRect(cx + 18, 116, 24, 12);
    ctx.fillStyle = opts.eyeHex;
    ctx.fillRect(cx - 35, 118, 12, 9);
    ctx.fillRect(cx + 23, 118, 12, 9);

    ctx.fillStyle = opts.shadowHex;
    ctx.fillRect(cx - 5, 128, 10, 26);
    ctx.fillRect(cx - 15, 170, 30, 6);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeTacticalVestTexture(
  baseHex: string,
  panelHex: string,
  trimHex: string,
  accentHex: string
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, 256, 256);

    ctx.fillStyle = panelHex;
    ctx.fillRect(36, 28, 184, 104);
    ctx.strokeStyle = trimHex;
    ctx.lineWidth = 6;
    ctx.strokeRect(36, 28, 184, 104);

    ctx.fillStyle = trimHex;
    ctx.fillRect(123, 28, 10, 200);

    ctx.fillStyle = accentHex;
    ctx.fillRect(36, 138, 184, 14);
    ctx.fillStyle = trimHex;
    ctx.fillRect(46, 166, 64, 42);
    ctx.fillRect(146, 166, 64, 42);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeSculptedTorsoGeometry(slender: boolean): THREE.LatheGeometry {
  const w = slender ? 0.94 : 1.04;
  const pts = [
    new THREE.Vector2(0.01, 0.0),
    new THREE.Vector2(0.165 * w, 0.04),
    new THREE.Vector2(0.145 * w, 0.22),
    new THREE.Vector2(0.205 * w, 0.44),
    new THREE.Vector2(0.225 * w, 0.54),
    new THREE.Vector2(0.095, 0.59),
    new THREE.Vector2(0.01, 0.6),
  ];
  const geo = new THREE.LatheGeometry(pts, 16);
  geo.scale(1.12, 1, 0.68);
  geo.computeVertexNormals();
  return geo;
}

function addOutline(
  parent: THREE.Object3D,
  geometry: THREE.BufferGeometry,
  pos: [number, number, number],
  rot: [number, number, number],
  outlineMat: THREE.MeshBasicMaterial,
  scale: number | [number, number, number] = 1.07
) {
  const shell = new THREE.Mesh(geometry, outlineMat);
  shell.position.set(pos[0], pos[1], pos[2]);
  shell.rotation.set(rot[0], rot[1], rot[2]);
  if (typeof scale === 'number') {
    shell.scale.setScalar(scale);
  } else {
    shell.scale.set(scale[0], scale[1], scale[2]);
  }
  parent.add(shell);
}

function buildArticulatedRig(
  outlineMat: THREE.MeshBasicMaterial,
  opts: {
    pantsMat: THREE.Material;
    bootMat: THREE.Material;
    kneePadMat: THREE.Material;
    torsoMat: THREE.Material;
    armMat: THREE.Material;
    beltMat: THREE.Material;
    skinMat: THREE.Material;
    faceMat: THREE.Material;
    rifleMat: THREE.Material;
    rifleAccentMat: THREE.Material;
    slender?: boolean;
  }
): AgentRig {
  const root = new THREE.Group();
  const wScale = opts.slender ? 0.93 : 1.02;

  const hips = new THREE.Group();
  hips.position.set(0, 0.90, 0);
  root.add(hips);

  // Pelvis + Tactical Belt + Side Pouches attached to hips
  const pelvis = new THREE.Mesh(new THREE.BoxGeometry(0.35 * wScale, 0.14, 0.22), opts.pantsMat);
  pelvis.position.set(0, -0.03, 0);
  hips.add(pelvis);

  const belt = new THREE.Mesh(new THREE.BoxGeometry(0.39 * wScale, 0.08, 0.25), opts.beltMat);
  belt.position.set(0, 0.03, 0);
  hips.add(belt);
  for (const px of [-0.19 * wScale, 0.19 * wScale]) {
    const pouch = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.11, 0.12), opts.bootMat);
    pouch.position.set(px, 0.0, 0.02);
    hips.add(pouch);
  }

  // Articulated Left & Right Leg Chains (Hip -> Thigh -> Knee -> Shin + Boot)
  const thighGeo = new THREE.CylinderGeometry(0.088 * wScale, 0.072 * wScale, 0.44, 12);
  const shinGeo = new THREE.CylinderGeometry(0.068 * wScale, 0.056 * wScale, 0.42, 12);
  const kneeGeo = new THREE.BoxGeometry(0.115, 0.11, 0.095);
  const bootGeo = new THREE.BoxGeometry(0.13, 0.13, 0.26);

  const buildLegChain = (sx: number): { hip: THREE.Group; knee: THREE.Group } => {
    const hip = new THREE.Group();
    hip.position.set(sx, -0.02, 0);
    hips.add(hip);

    const thigh = new THREE.Mesh(thighGeo, opts.pantsMat);
    thigh.position.set(0, -0.21, 0);
    thigh.castShadow = true;
    hip.add(thigh);
    addOutline(hip, thighGeo, [0, -0.21, 0], [0, 0, 0], outlineMat, 1.07);

    const knee = new THREE.Group();
    knee.position.set(0, -0.42, 0);
    hip.add(knee);

    const kneePad = new THREE.Mesh(kneeGeo, opts.kneePadMat);
    kneePad.position.set(0, 0.01, 0.04);
    knee.add(kneePad);

    const shin = new THREE.Mesh(shinGeo, opts.pantsMat);
    shin.position.set(0, -0.21, 0);
    shin.castShadow = true;
    knee.add(shin);
    addOutline(knee, shinGeo, [0, -0.21, 0], [0, 0, 0], outlineMat, 1.07);

    const boot = new THREE.Mesh(bootGeo, opts.bootMat);
    boot.position.set(0, -0.40, 0.04);
    boot.castShadow = true;
    knee.add(boot);
    addOutline(knee, bootGeo, [0, -0.40, 0.04], [0, 0, 0], outlineMat, 1.08);

    return { hip, knee };
  };

  const leftLeg = buildLegChain(-0.115);
  const rightLeg = buildLegChain(0.115);

  // Articulated Spine / Upper Torso (supports counter-strafe lean + twist + breathing)
  const spine = new THREE.Group();
  spine.position.set(0, 0.04, 0);
  hips.add(spine);

  const torsoGeo = makeSculptedTorsoGeometry(Boolean(opts.slender));
  const torso = new THREE.Mesh(torsoGeo, opts.torsoMat);
  torso.castShadow = true;
  spine.add(torso);
  addOutline(spine, torsoGeo, [0, 0, 0], [0, 0, 0], outlineMat, 1.06);

  // Arms & Aimed Weapon Group (pivots slightly for combat breathing & counter-strafe recoil)
  const weaponPivot = new THREE.Group();
  weaponPivot.position.set(0, 0.34, 0.03);
  spine.add(weaponPivot);

  const upperArmGeo = new THREE.CylinderGeometry(0.062 * wScale, 0.052 * wScale, 0.30, 10);
  const forearmGeo = new THREE.CylinderGeometry(0.05 * wScale, 0.042 * wScale, 0.28, 10);

  const lUpper = new THREE.Mesh(upperArmGeo, opts.armMat);
  lUpper.position.set(-0.24 * wScale, 0.05, 0.04);
  lUpper.rotation.set(0.68, 0, -0.32);
  const lFore = new THREE.Mesh(forearmGeo, opts.armMat);
  lFore.position.set(-0.13 * wScale, -0.06, 0.22);
  lFore.rotation.set(1.22, 0.28, -0.2);

  const rUpper = new THREE.Mesh(upperArmGeo, opts.armMat);
  rUpper.position.set(0.24 * wScale, 0.04, 0.03);
  rUpper.rotation.set(0.55, 0, 0.28);
  const rFore = new THREE.Mesh(forearmGeo, opts.armMat);
  rFore.position.set(0.15 * wScale, -0.08, 0.16);
  rFore.rotation.set(1.32, -0.35, 0.18);

  weaponPivot.add(lUpper, lFore, rUpper, rFore);
  addOutline(weaponPivot, upperArmGeo, [-0.24 * wScale, 0.05, 0.04], [0.68, 0, -0.32], outlineMat, 1.08);
  addOutline(weaponPivot, upperArmGeo, [0.24 * wScale, 0.04, 0.03], [0.55, 0, 0.28], outlineMat, 1.08);

  // Detailed Vandal Rifle Aimed Toward Camera
  const rifleGroup = new THREE.Group();
  const receiver = new THREE.Mesh(new THREE.BoxGeometry(0.058, 0.095, 0.44), opts.rifleMat);
  const handguard = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.075, 0.22), opts.rifleAccentMat);
  handguard.position.set(0, 0.01, 0.25);
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.016, 0.28, 8), opts.rifleMat);
  barrel.rotation.x = Math.PI / 2;
  barrel.position.set(0, 0.018, 0.46);
  const mag = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.16, 0.065), opts.rifleMat);
  mag.position.set(0, -0.1, 0.08);
  mag.rotation.x = 0.25;
  const stock = new THREE.Mesh(new THREE.BoxGeometry(0.046, 0.11, 0.18), opts.rifleAccentMat);
  stock.position.set(0, -0.015, -0.24);
  rifleGroup.add(receiver, handguard, barrel, mag, stock);
  rifleGroup.position.set(0.02, -0.05, 0.22);
  weaponPivot.add(rifleGroup);

  // Neck + Articulated Head Pivot at exact BOT_HEAD_Y (0.90 + 0.04 + 0.68 = 1.62m)
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.054, 0.068, 0.11, 10), opts.skinMat);
  neck.position.set(0, 0.56, 0);
  spine.add(neck);

  const headPivot = new THREE.Group();
  headPivot.position.set(0, 0.68, 0);
  spine.add(headPivot);

  const headGeo = new THREE.SphereGeometry(BOT_HEAD_RADIUS, 20, 16);
  headGeo.rotateY(-Math.PI / 2);
  const head = new THREE.Mesh(headGeo, opts.faceMat);
  head.scale.set(0.92, 1.08, 0.98);
  head.castShadow = true;
  headPivot.add(head);
  addOutline(headPivot, headGeo, [0, 0, 0], [0, 0, 0], outlineMat, [0.99, 1.15, 1.05]);

  return {
    root,
    hips,
    leftHip: leftLeg.hip,
    leftKnee: leftLeg.knee,
    rightHip: rightLeg.hip,
    rightKnee: rightLeg.knee,
    spine,
    weaponPivot,
    headPivot,
    clothParts: [],
  };
}

function buildJettAgent(outlineMat: THREE.MeshBasicMaterial): AgentRig {
  const vestTex = makeTacticalVestTexture('#EDF2F7', '#D6E0EB', '#1E2D42', '#38BDF8');
  const faceTex = makePaintedFaceTexture({
    skinHex: '#EFCCB9',
    shadowHex: '#D8A890',
    eyeHex: '#38BDF8',
    browHex: '#CBD5E1',
  });

  const vestMat = new THREE.MeshStandardMaterial({ map: vestTex, roughness: 0.46, metalness: 0.16 });
  const navyMat = new THREE.MeshStandardMaterial({ color: 0x1A293E, roughness: 0.7, metalness: 0.12 });
  const pantsMat = new THREE.MeshStandardMaterial({ color: 0x48698B, roughness: 0.78, metalness: 0.08 });
  const cyanMat = new THREE.MeshStandardMaterial({
    color: 0x38BDF8,
    emissive: 0x0EA5E9,
    emissiveIntensity: 0.55,
    roughness: 0.28,
    metalness: 0.45,
  });
  const whiteMat = new THREE.MeshStandardMaterial({ color: 0xF1F5F9, roughness: 0.5 });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xEFCCB9, roughness: 0.62 });
  const faceMat = new THREE.MeshStandardMaterial({ map: faceTex, roughness: 0.6 });
  const silverHairMat = new THREE.MeshStandardMaterial({ color: 0xF8FAFC, roughness: 0.48, metalness: 0.12 });
  const gunMat = new THREE.MeshStandardMaterial({ color: 0x1E2633, roughness: 0.38, metalness: 0.72 });

  const rig = buildArticulatedRig(outlineMat, {
    pantsMat,
    bootMat: whiteMat,
    kneePadMat: whiteMat,
    torsoMat: vestMat,
    armMat: navyMat,
    beltMat: cyanMat,
    skinMat,
    faceMat,
    rifleMat: gunMat,
    rifleAccentMat: navyMat,
    slender: true,
  });

  // Jett asymmetric teal shoulder guard, forearm wind cuffs & holstered kunai + collar
  const lShoulder = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.13, 0.22), cyanMat);
  lShoulder.position.set(-0.24, 0.47, 0.03);
  const rShoulder = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.11, 0.21), vestMat);
  rShoulder.position.set(0.24, 0.46, -0.02);
  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.115, 0.11, 12), navyMat);
  collar.position.set(0, 0.54, 0);
  rig.spine.add(lShoulder, rShoulder, collar);

  // Glowing forearm wind bracers on weapon arm rig
  for (const bx of [-0.14, 0.15]) {
    const bracer = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.048, 0.08, 10), cyanMat);
    bracer.position.set(bx, -0.06, 0.22);
    bracer.rotation.x = 1.25;
    rig.weaponPivot.add(bracer);
  }

  // Dual Wind Sash Ribbons trailing dynamically behind hips
  const sashL = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.56, 0.03), whiteMat);
  sashL.position.set(-0.13, -0.24, -0.15);
  const sashR = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.48, 0.03), cyanMat);
  sashR.position.set(-0.04, -0.21, -0.16);
  rig.hips.add(sashL, sashR);
  rig.clothParts.push(
    { mesh: sashL, baseRotX: 0.22, baseRotZ: -0.14, swingGain: 1.05, phaseOffset: 0 },
    { mesh: sashR, baseRotX: 0.26, baseRotZ: 0.08, swingGain: 1.25, phaseOffset: 0.7 }
  );

  // Jett Swept Silver-White Hair + Top-Knot Bun + Spiky Bangs (attached to headPivot)
  const hairCap = new THREE.Mesh(
    new THREE.SphereGeometry(BOT_HEAD_RADIUS * 1.07, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.58),
    silverHairMat
  );
  hairCap.position.set(0, 0.02, -0.015);
  hairCap.rotation.x = -0.22;

  const bunGeo = new THREE.SphereGeometry(0.072, 12, 10);
  const bun = new THREE.Mesh(bunGeo, silverHairMat);
  bun.position.set(0, 0.115, -0.105);
  addOutline(rig.headPivot, bunGeo, [0, 0.115, -0.105], [0, 0, 0], outlineMat, 1.12);

  for (const sx of [-0.08, 0.08]) {
    const bang = new THREE.Mesh(new THREE.ConeGeometry(0.038, 0.125, 6), silverHairMat);
    bang.position.set(sx, 0.035, 0.088);
    bang.rotation.set(0.5, 0, sx > 0 ? -0.35 : 0.35);
    rig.headPivot.add(bang);
  }
  rig.headPivot.add(hairCap, bun);

  return rig;
}

function buildReynaAgent(outlineMat: THREE.MeshBasicMaterial): AgentRig {
  const armorTex = makeTacticalVestTexture('#3B1B47', '#532666', '#D4AF37', '#E879F9');
  const faceTex = makePaintedFaceTexture({
    skinHex: '#C99174',
    shadowHex: '#A66D52',
    eyeHex: '#E879F9',
    browHex: '#1F122B',
  });

  const plumMat = new THREE.MeshStandardMaterial({ map: armorTex, roughness: 0.44, metalness: 0.36 });
  const darkPants = new THREE.MeshStandardMaterial({ color: 0x20152B, roughness: 0.78, metalness: 0.1 });
  const goldTrim = new THREE.MeshStandardMaterial({ color: 0xD4AF37, roughness: 0.28, metalness: 0.8 });
  const magentaGlow = new THREE.MeshStandardMaterial({
    color: 0xE879F9,
    emissive: 0xC026D3,
    emissiveIntensity: 1.35,
    roughness: 0.2,
  });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xC99174, roughness: 0.62 });
  const faceMat = new THREE.MeshStandardMaterial({ map: faceTex, roughness: 0.58 });
  const hairMat = new THREE.MeshStandardMaterial({ color: 0x1A1025, roughness: 0.56 });
  const gunMat = new THREE.MeshStandardMaterial({ color: 0x21192D, roughness: 0.38, metalness: 0.74 });

  const rig = buildArticulatedRig(outlineMat, {
    pantsMat: darkPants,
    bootMat: plumMat,
    kneePadMat: goldTrim,
    torsoMat: plumMat,
    armMat: plumMat,
    beltMat: goldTrim,
    skinMat,
    faceMat,
    rifleMat: gunMat,
    rifleAccentMat: goldTrim,
    slender: true,
  });

  const chestOrb = new THREE.Mesh(new THREE.SphereGeometry(0.056, 12, 10), magentaGlow);
  chestOrb.position.set(0.02, 0.34, 0.145);
  const lPauldron = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.13, 0.23), goldTrim);
  lPauldron.position.set(-0.24, 0.47, 0.03);
  const rPauldron = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.11, 0.21), plumMat);
  rPauldron.position.set(0.24, 0.46, -0.02);
  rig.spine.add(chestOrb, lPauldron, rPauldron);

  // Empress violet forearm bracer glow
  const leftBracer = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.048, 0.09, 10), magentaGlow);
  leftBracer.position.set(-0.14, -0.06, 0.22);
  leftBracer.rotation.x = 1.25;
  rig.weaponPivot.add(leftBracer);

  // Flowing Articulated Hair Cascade + Magenta Streak
  const hairCap = new THREE.Mesh(
    new THREE.SphereGeometry(BOT_HEAD_RADIUS * 1.08, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.6),
    hairMat
  );
  hairCap.position.set(0, 0.015, -0.015);
  const cascadePivot = new THREE.Group();
  cascadePivot.position.set(0, -0.04, -0.095);
  const cascade = new THREE.Mesh(new THREE.ConeGeometry(0.115, 0.42, 8), hairMat);
  cascade.position.set(0, -0.18, -0.02);
  cascadePivot.add(cascade);

  const streakPivot = new THREE.Group();
  streakPivot.position.set(0.088, -0.01, 0.025);
  const magentaStreak = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.22, 0.05), magentaGlow);
  magentaStreak.position.set(0, -0.08, 0);
  streakPivot.add(magentaStreak);

  rig.headPivot.add(hairCap, cascadePivot, streakPivot);
  rig.clothParts.push(
    { mesh: cascadePivot, baseRotX: 0.18, baseRotZ: 0, swingGain: 1.15, phaseOffset: 0.2 },
    { mesh: streakPivot, baseRotX: 0.08, baseRotZ: 0, swingGain: 0.9, phaseOffset: 0.9 }
  );

  return rig;
}

function buildOmenAgent(outlineMat: THREE.MeshBasicMaterial): AgentRig {
  const armorTex = makeTacticalVestTexture('#192130', '#242F44', '#64748B', '#22D3EE');
  const armorMat = new THREE.MeshStandardMaterial({ map: armorTex, roughness: 0.48, metalness: 0.46 });
  const cloakMat = new THREE.MeshStandardMaterial({ color: 0x222A3B, roughness: 0.78, metalness: 0.16 });
  const silverStrapMat = new THREE.MeshStandardMaterial({ color: 0x64748B, roughness: 0.32, metalness: 0.75 });
  const voidMat = new THREE.MeshStandardMaterial({ color: 0x04060A, roughness: 0.96 });
  const cyanSlitMat = new THREE.MeshStandardMaterial({
    color: 0x22D3EE,
    emissive: 0x06B6D4,
    emissiveIntensity: 1.65,
    roughness: 0.15,
  });

  const rig = buildArticulatedRig(outlineMat, {
    pantsMat: armorMat,
    bootMat: armorMat,
    kneePadMat: silverStrapMat,
    torsoMat: armorMat,
    armMat: cloakMat,
    beltMat: silverStrapMat,
    skinMat: voidMat,
    faceMat: voidMat,
    rifleMat: armorMat,
    rifleAccentMat: silverStrapMat,
  });

  // Shoulder Mantle + Glowing Cyan Arm Straps
  const mantle = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.36, 0.26, 12), cloakMat);
  mantle.position.set(0, 0.46, -0.02);
  rig.spine.add(mantle);

  for (const bx of [-0.14, 0.15]) {
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.052, 0.05, 10), cyanSlitMat);
    band.position.set(bx, -0.06, 0.22);
    band.rotation.x = 1.25;
    rig.weaponPivot.add(band);
  }

  // Split Multi-Panel Dynamic Shadow Cloak (sways naturally with Omen's strafe!)
  const cloakPivot = new THREE.Group();
  cloakPivot.position.set(0, 0.42, -0.16);
  const backCloak = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.92, 0.055), cloakMat);
  backCloak.position.set(0, -0.46, 0);
  cloakPivot.add(backCloak);
  addOutline(cloakPivot, new THREE.BoxGeometry(0.46, 0.92, 0.055), [0, -0.46, 0], [0, 0, 0], outlineMat, 1.07);
  rig.spine.add(cloakPivot);

  const sideCloakL = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.74, 0.04), cloakMat);
  sideCloakL.position.set(-0.22, -0.36, -0.02);
  const sideCloakR = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.74, 0.04), cloakMat);
  sideCloakR.position.set(0.22, -0.36, -0.02);
  cloakPivot.add(sideCloakL, sideCloakR);

  rig.clothParts.push(
    { mesh: cloakPivot, baseRotX: 0.12, baseRotZ: 0, swingGain: 1.2, phaseOffset: 0 },
    { mesh: sideCloakL, baseRotX: 0.08, baseRotZ: -0.08, swingGain: 0.7, phaseOffset: 0.5 },
    { mesh: sideCloakR, baseRotX: 0.08, baseRotZ: 0.08, swingGain: 0.7, phaseOffset: 1.0 }
  );

  // Deep Pointed Hood + 3 Glowing Cyan Visor Slits
  const hoodGeo = new THREE.SphereGeometry(BOT_HEAD_RADIUS * 1.26, 14, 12, 0, Math.PI * 2, 0, Math.PI * 0.65);
  const hood = new THREE.Mesh(hoodGeo, cloakMat);
  hood.position.set(0, 0.025, -0.015);
  hood.rotation.x = -0.35;
  const peak = new THREE.Mesh(new THREE.ConeGeometry(0.095, 0.17, 6), cloakMat);
  peak.position.set(0, 0.145, -0.065);
  peak.rotation.x = -0.5;
  rig.headPivot.add(hood, peak);
  addOutline(rig.headPivot, hoodGeo, [0, 0.025, -0.015], [-0.35, 0, 0], outlineMat, 1.08);

  for (const sx of [-0.04, 0, 0.04]) {
    const slit = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.056, 0.026), cyanSlitMat);
    slit.position.set(sx, 0.01, BOT_HEAD_RADIUS - 0.008);
    rig.headPivot.add(slit);
  }

  return rig;
}

function buildPhoenixAgent(outlineMat: THREE.MeshBasicMaterial): AgentRig {
  const jacketTex = makeTacticalVestTexture('#DDE2EA', '#BFC7D4', '#1E232C', '#FB923C');
  const faceTex = makePaintedFaceTexture({
    skinHex: '#7A4F3A',
    shadowHex: '#593524',
    eyeHex: '#F59E0B',
    browHex: '#181312',
  });

  const jacketMat = new THREE.MeshStandardMaterial({ map: jacketTex, roughness: 0.6, metalness: 0.08 });
  const charcoalMat = new THREE.MeshStandardMaterial({ color: 0x1D222B, roughness: 0.72, metalness: 0.14 });
  const emberMat = new THREE.MeshStandardMaterial({
    color: 0xFB923C,
    emissive: 0xEA580C,
    emissiveIntensity: 0.9,
    roughness: 0.3,
  });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0x7A4F3A, roughness: 0.65 });
  const faceMat = new THREE.MeshStandardMaterial({ map: faceTex, roughness: 0.6 });
  const hairMat = new THREE.MeshStandardMaterial({ color: 0x181312, roughness: 0.82 });

  const rig = buildArticulatedRig(outlineMat, {
    pantsMat: charcoalMat,
    bootMat: charcoalMat,
    kneePadMat: emberMat,
    torsoMat: jacketMat,
    armMat: charcoalMat,
    beltMat: emberMat,
    skinMat,
    faceMat,
    rifleMat: charcoalMat,
    rifleAccentMat: emberMat,
  });

  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.15, 0.13, 12), jacketMat);
  collar.position.set(0, 0.54, -0.01);
  const flameTrim = new THREE.Mesh(new THREE.CylinderGeometry(0.128, 0.134, 0.12, 12), emberMat);
  flameTrim.position.set(0, 0.54, -0.01);
  rig.spine.add(collar, flameTrim);

  for (const sx of [-0.24, 0.24]) {
    const sh = new THREE.Mesh(new THREE.BoxGeometry(0.135, 0.135, 0.22), jacketMat);
    sh.position.set(sx, 0.46, 0);
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.036, 0.225), emberMat);
    stripe.position.set(sx, 0.46, 0);
    rig.spine.add(sh, stripe);
  }

  const flatTopGeo = new THREE.CylinderGeometry(BOT_HEAD_RADIUS * 1.06, BOT_HEAD_RADIUS * 0.97, 0.14, 10);
  const flatTop = new THREE.Mesh(flatTopGeo, hairMat);
  flatTop.position.set(0, 0.095, -0.01);
  rig.headPivot.add(flatTop);
  addOutline(rig.headPivot, flatTopGeo, [0, 0.095, -0.01], [0, 0, 0], outlineMat, 1.1);

  return rig;
}

function buildCypherAgent(outlineMat: THREE.MeshBasicMaterial): AgentRig {
  const coatTex = makeTacticalVestTexture('#EAEFF5', '#DCE3EC', '#1F2733', '#2563EB');
  const trenchMat = new THREE.MeshStandardMaterial({ map: coatTex, roughness: 0.64, metalness: 0.08 });
  const darkSlateMat = new THREE.MeshStandardMaterial({ color: 0x1F2733, roughness: 0.58, metalness: 0.3 });
  const cobaltMat = new THREE.MeshStandardMaterial({ color: 0x2563EB, roughness: 0.45, metalness: 0.35 });
  const maskMat = new THREE.MeshStandardMaterial({ color: 0xDCE4EE, roughness: 0.38, metalness: 0.25 });
  const cyanEyeMat = new THREE.MeshStandardMaterial({
    color: 0x38BDF8,
    emissive: 0x0284C7,
    emissiveIntensity: 1.55,
    roughness: 0.15,
  });

  const rig = buildArticulatedRig(outlineMat, {
    pantsMat: darkSlateMat,
    bootMat: darkSlateMat,
    kneePadMat: cobaltMat,
    torsoMat: trenchMat,
    armMat: trenchMat,
    beltMat: cobaltMat,
    skinMat: darkSlateMat,
    faceMat: maskMat,
    rifleMat: darkSlateMat,
    rifleAccentMat: cobaltMat,
  });

  const coatSkirtPivot = new THREE.Group();
  coatSkirtPivot.position.set(0, 0.0, -0.02);
  const coatSkirt = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.28, 0.46, 12), trenchMat);
  coatSkirt.position.set(0, -0.22, 0);
  coatSkirtPivot.add(coatSkirt);
  rig.hips.add(coatSkirtPivot);
  rig.clothParts.push({ mesh: coatSkirtPivot, baseRotX: 0.05, baseRotZ: 0, swingGain: 0.65, phaseOffset: 0 });

  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.135, 0.15, 0.15, 12), trenchMat);
  collar.position.set(0, 0.54, -0.015);
  rig.spine.add(collar);

  const brimGeo = new THREE.CylinderGeometry(0.235, 0.235, 0.024, 18);
  const brim = new THREE.Mesh(brimGeo, trenchMat);
  brim.position.set(0, 0.09, 0);
  const crownGeo = new THREE.CylinderGeometry(0.105, 0.128, 0.115, 14);
  const crown = new THREE.Mesh(crownGeo, trenchMat);
  crown.position.set(0, 0.15, 0);
  const band = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.132, 0.028, 14), darkSlateMat);
  band.position.set(0, 0.11, 0);
  rig.headPivot.add(brim, crown, band);
  addOutline(rig.headPivot, brimGeo, [0, 0.09, 0], [0, 0, 0], outlineMat, 1.07);
  addOutline(rig.headPivot, crownGeo, [0, 0.15, 0], [0, 0, 0], outlineMat, 1.09);

  const eye = new THREE.Mesh(new THREE.BoxGeometry(0.062, 0.025, 0.024), cyanEyeMat);
  eye.position.set(0.028, 0.015, BOT_HEAD_RADIUS - 0.008);
  rig.headPivot.add(eye);

  return rig;
}

export function buildValorantAgentRoster(): ValorantAgentRoster {
  const botGroup = new THREE.Group();
  const hitboxes: THREE.Object3D[] = [];

  const outlineMat = new THREE.MeshBasicMaterial({
    color: HIGHLIGHT_HEX.red,
    side: THREE.BackSide,
  });

  // Ground contact shadow beneath feet
  const shadowTex = makeGroundShadowTexture();
  const groundShadow = new THREE.Mesh(
    new THREE.PlaneGeometry(0.95, 0.95),
    new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.75,
    })
  );
  groundShadow.rotation.x = -Math.PI / 2;
  groundShadow.position.y = 0.022;
  botGroup.add(groundShadow);

  // Invisible unified competitive hitboxes (consistent head/body geometry across all agents)
  const hitboxMat = new THREE.MeshBasicMaterial({
    transparent: true,
    opacity: 0,
    depthWrite: false,
    colorWrite: false,
  });

  const headHitbox = new THREE.Mesh(new THREE.SphereGeometry(BOT_HEAD_RADIUS, 16, 14), hitboxMat);
  headHitbox.position.set(0, BOT_HEAD_Y, 0);
  headHitbox.userData.hitZone = 'head';
  botGroup.add(headHitbox);
  hitboxes.push(headHitbox);

  const torsoHitbox = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.17, 0.64, 10), hitboxMat);
  torsoHitbox.scale.set(1.08, 1, 0.7);
  torsoHitbox.position.set(0, 1.18, 0);
  torsoHitbox.userData.hitZone = 'body';
  botGroup.add(torsoHitbox);
  hitboxes.push(torsoHitbox);

  const legsHitbox = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.88, 0.28), hitboxMat);
  legsHitbox.position.set(0, 0.44, 0);
  legsHitbox.userData.hitZone = 'body';
  botGroup.add(legsHitbox);
  hitboxes.push(legsHitbox);

  const armsHitbox = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.44, 0.28), hitboxMat);
  armsHitbox.position.set(0, 1.24, 0.05);
  armsHitbox.userData.hitZone = 'body';
  botGroup.add(armsHitbox);
  hitboxes.push(armsHitbox);

  const agentRigs: Record<ValorantAgentId, AgentRig> = {
    jett: buildJettAgent(outlineMat),
    reyna: buildReynaAgent(outlineMat),
    omen: buildOmenAgent(outlineMat),
    phoenix: buildPhoenixAgent(outlineMat),
    cypher: buildCypherAgent(outlineMat),
  };

  for (const id of VALORANT_AGENT_IDS) {
    agentRigs[id].root.visible = id === 'jett';
    botGroup.add(agentRigs[id].root);
  }

  let activeAgentId: ValorantAgentId = 'jett';
  let stridePhase = 0;
  let strideBlend = 0;
  let hipTurn = 0;
  let torsoLean = 0;
  let spawnSettle = 0;
  let hitFlinch = 0;

  const setActiveAgent = (agentId: ValorantAgentId) => {
    activeAgentId = agentId;
    for (const id of VALORANT_AGENT_IDS) {
      agentRigs[id].root.visible = id === agentId;
    }
  };

  const setEnemyHighlight = (color: EnemyHighlightColor) => {
    const hex = HIGHLIGHT_HEX[color] ?? HIGHLIGHT_HEX.red;
    outlineMat.color.setHex(hex);
  };

  const triggerSpawnSettle = () => {
    spawnSettle = 1.0;
    stridePhase = Math.random() * Math.PI;
  };

  const triggerHitFlinch = () => {
    hitFlinch = 1.0;
  };

  const updateAnimation = (dtSec: number, worldVx: number, worldVz: number, nowMs: number) => {
    const rig = agentRigs[activeAgentId];
    const theta = botGroup.rotation.y;

    // Transform world velocity into agent-local axes (+Z faces camera, +X is camera-right)
    const localFwd = worldVx * Math.sin(theta) + worldVz * Math.cos(theta);
    const localLat = worldVx * Math.cos(theta) - worldVz * Math.sin(theta);
    const speed = Math.hypot(localFwd, localLat);
    const isMoving = speed > 0.2;

    const targetBlend = isMoving ? Math.min(1, speed / 3.8) : 0;
    strideBlend = THREE.MathUtils.damp(strideBlend, targetBlend, 14, dtSec);
    spawnSettle = THREE.MathUtils.damp(spawnSettle, 0, 14, dtSec);
    hitFlinch = THREE.MathUtils.damp(hitFlinch, 0, 16, dtSec);

    if (isMoving) {
      stridePhase += dtSec * Math.max(4.5, speed * 2.55);
    }

    // Lower body turns into strafe direction while spine & head stay aimed at player (+Z)
    const targetHipTurn = isMoving
      ? THREE.MathUtils.clamp(localLat * 0.19, -0.78, 0.78)
      : 0;
    hipTurn = THREE.MathUtils.damp(hipTurn, targetHipTurn, 13, dtSec);

    const targetLean = isMoving
      ? THREE.MathUtils.clamp(-localLat * 0.042, -0.18, 0.18)
      : 0;
    torsoLean = THREE.MathUtils.damp(torsoLean, targetLean, 14, dtSec);

    const idleTime = nowMs * 0.0024;
    const breath = Math.sin(idleTime) * 0.012;

    // Running vs ready-stance leg stride & knee bend
    const swingL = Math.sin(stridePhase) * 0.56 * strideBlend;
    const swingR = -Math.sin(stridePhase) * 0.56 * strideBlend;
    const kneeFlexL = Math.max(0.08, Math.max(0, -Math.cos(stridePhase)) * 0.72 * strideBlend);
    const kneeFlexR = Math.max(0.08, Math.max(0, Math.cos(stridePhase)) * 0.72 * strideBlend);

    // Subtle idle shooter stance split when stationary
    const idleHipSplit = (1 - strideBlend) * 0.11;
    rig.leftHip.rotation.x = swingL - idleHipSplit - spawnSettle * 0.14;
    rig.rightHip.rotation.x = swingR + idleHipSplit - spawnSettle * 0.14;
    rig.leftKnee.rotation.x = kneeFlexL + spawnSettle * 0.24;
    rig.rightKnee.rotation.x = kneeFlexR + spawnSettle * 0.24;

    // Vertical hip stride bob + spawn crouch settle
    const strideBob = Math.abs(Math.sin(stridePhase)) * 0.042 * strideBlend;
    const crouchDrop = spawnSettle * 0.05;
    rig.hips.position.y = 0.90 + strideBob - crouchDrop;
    rig.hips.rotation.y = hipTurn;

    // Spine counter-turns toward camera so upper chest & gun always aim cleanly at player
    rig.spine.rotation.y = -hipTurn * 0.76 - 0.14 * (1 - strideBlend);
    rig.spine.rotation.z = torsoLean;
    rig.spine.rotation.x = breath + strideBlend * 0.06 - hitFlinch * 0.16;

    // Head completes counter-rotation so agent locks eyes straight onto player
    rig.headPivot.rotation.y = -hipTurn * 0.24 + 0.14 * (1 - strideBlend);
    rig.headPivot.rotation.x = -breath * 0.8 + hitFlinch * 0.14;

    // Weapon arm subtle combat ready sway
    rig.weaponPivot.position.y = 0.34 + Math.sin(idleTime * 1.4) * 0.007;
    rig.weaponPivot.rotation.x = hitFlinch * 0.12;

    // Secondary cloth/hair/cloak lag physics
    for (const c of rig.clothParts) {
      const breeze = Math.sin(idleTime * 1.6 + c.phaseOffset) * 0.05;
      const runTrailX = strideBlend * 0.34 * c.swingGain + Math.sin(stridePhase + c.phaseOffset) * 0.08 * strideBlend;
      const runTrailZ = -torsoLean * 1.45 * c.swingGain;
      c.mesh.rotation.x = c.baseRotX + runTrailX + breeze;
      c.mesh.rotation.z = c.baseRotZ + runTrailZ + breeze * 0.45;
    }

    // Keep invisible head/torso hitboxes vertically synced with head bob/crouch settle
    const verticalOffset = strideBob - crouchDrop;
    headHitbox.position.y = BOT_HEAD_Y + verticalOffset;
    torsoHitbox.position.y = 1.18 + verticalOffset * 0.85;
    armsHitbox.position.y = 1.24 + verticalOffset * 0.85;
  };

  return {
    botGroup,
    hitboxes,
    get activeAgentId() {
      return activeAgentId;
    },
    setActiveAgent,
    setEnemyHighlight,
    triggerSpawnSettle,
    triggerHitFlinch,
    updateAnimation,
  };
}
