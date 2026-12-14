import * as THREE from 'three';

export type ValorantMapId = 'ascent' | 'bind' | 'haven' | 'icebox';

export const VALORANT_MAP_IDS: ValorantMapId[] = ['ascent', 'bind', 'haven', 'icebox'];

export const VALORANT_MAP_META: Record<
  ValorantMapId,
  { id: ValorantMapId; name: string; location: string; subtitle: string }
> = {
  ascent: {
    id: 'ascent',
    name: 'Ascent',
    location: 'Veneto, Italie',
    subtitle: 'Site A / Mid · Arches vénitiennes, caisses Radianite, Heaven et tour de l’horloge',
  },
  bind: {
    id: 'bind',
    name: 'Bind',
    location: 'Rabat, Maroc',
    subtitle: 'Site A / Lampes · Téléporteur Kingdom octogonal, marches, caisses & tourelle',
  },
  haven: {
    id: 'haven',
    name: 'Haven',
    location: 'Thimphu, Bhoutan',
    subtitle: 'Site C / Long · Monastère en bois sculpté, bannières carmin & sommets enneigés',
  },
  icebox: {
    id: 'icebox',
    name: 'Icebox',
    location: 'Port arctique, Russie',
    subtitle: 'Site A / Nest · Conteneurs Kingdom, passerelles acier, grue & glaciers arctiques',
  },
};

export interface BuiltValorantMap {
  mapId: ValorantMapId;
  group: THREE.Group;
  obstacles: THREE.Object3D[];
  obstacleBoxes: THREE.Box3[];
  skyTexture: THREE.CanvasTexture;
  textures: THREE.Texture[];
  fogColor: number;
  fogDensity: number;
  sunColor: number;
  sunIntensity: number;
  sunPosition: [number, number, number];
  hemiSky: number;
  hemiGround: number;
  hemiIntensity: number;
}

function makeSkyTexture(stops: Array<[number, string]>, sunGlow?: { y: number; color: string }): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createLinearGradient(0, 0, 0, 512);
    for (const [pos, col] of stops) {
      grad.addColorStop(pos, col);
    }
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 64, 512);
    if (sunGlow) {
      const rGrad = ctx.createRadialGradient(32, sunGlow.y * 512, 4, 32, sunGlow.y * 512, 180);
      rGrad.addColorStop(0, sunGlow.color);
      rGrad.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = rGrad;
      ctx.fillRect(0, 0, 64, 512);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makePlasterWallTexture(
  baseHex: string,
  bandHex: string,
  trimHex: string,
  stainHex: string,
  maxAniso: number,
  repeatX = 4,
  repeatY = 1
): THREE.CanvasTexture {
  const w = 512;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, w, h);

    // Subtle Valorant stylized painterly stucco blotches
    for (let i = 0; i < 420; i++) {
      const px = (i * 97) % w;
      const py = (i * 193) % h;
      const rw = 18 + (i % 46);
      const rh = 10 + (i % 28);
      ctx.fillStyle = i % 3 === 0 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.035)';
      ctx.fillRect(px, py, rw, rh);
    }

    // Lower moisture / base plinth wainscoting
    ctx.fillStyle = stainHex;
    ctx.fillRect(0, h - 108, w, 108);
    ctx.fillStyle = trimHex;
    ctx.fillRect(0, h - 114, w, 12);

    // Upper architectural frieze band
    ctx.fillStyle = bandHex;
    ctx.fillRect(0, 26, w, 34);
    ctx.fillStyle = trimHex;
    ctx.fillRect(0, 60, w, 10);

    // Masonry vertical mortar joints in lower plinth
    ctx.strokeStyle = 'rgba(0,0,0,0.16)';
    ctx.lineWidth = 3;
    for (let x = 0; x < w; x += 64) {
      ctx.beginPath();
      ctx.moveTo(x, h - 102);
      ctx.lineTo(x, h);
      ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, maxAniso);
  return tex;
}

function makeIndustrialWallTexture(
  baseHex: string,
  panelHex: string,
  accentHex: string,
  maxAniso: number,
  repeatX = 4
): THREE.CanvasTexture {
  const w = 512;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, w, h);

    // Corrugated / bolted Kingdom bulkhead panels
    for (let x = 0; x < w; x += 128) {
      ctx.fillStyle = panelHex;
      ctx.fillRect(x + 6, 44, 116, h - 96);
      ctx.strokeStyle = 'rgba(0,0,0,0.35)';
      ctx.lineWidth = 4;
      ctx.strokeRect(x + 6, 44, 116, h - 96);

      // Panel ribs
      ctx.fillStyle = 'rgba(255,255,255,0.04)';
      for (let rx = x + 18; rx < x + 114; rx += 18) {
        ctx.fillRect(rx, 64, 6, h - 136);
      }
    }

    // Lower hazard band
    ctx.fillStyle = '#182230';
    ctx.fillRect(0, h - 52, w, 52);
    ctx.fillStyle = accentHex;
    ctx.fillRect(0, h - 58, w, 8);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, 1);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, maxAniso);
  return tex;
}

function makeTiledGroundTexture(
  baseHex: string,
  altHex: string,
  groutRgba: string,
  accentLine: string | null,
  repeat: number,
  maxAniso: number
): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, size, size);

    // Varied stone / concrete slabs
    const step = 128;
    for (let y = 0; y < size; y += step) {
      for (let x = 0; x < size; x += step) {
        const checker = ((x / step) + (y / step)) % 2 === 0;
        ctx.fillStyle = checker ? baseHex : altHex;
        ctx.fillRect(x, y, step, step);
      }
    }

    // Fine aggregate / weathered grit
    for (let i = 0; i < 4000; i++) {
      const px = (i * 73 + (i % 13) * 5) % size;
      const py = (i * 139 + (i % 11) * 7) % size;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.045)' : 'rgba(0,0,0,0.055)';
      ctx.fillRect(px, py, 3, 2);
    }

    // Crisp slab joints
    ctx.strokeStyle = groutRgba;
    ctx.lineWidth = 4;
    for (let p = 0; p <= size; p += step) {
      ctx.beginPath();
      ctx.moveTo(p, 0);
      ctx.lineTo(p, size);
      ctx.moveTo(0, p);
      ctx.lineTo(size, p);
      ctx.stroke();
    }

    if (accentLine) {
      ctx.fillStyle = accentLine;
      ctx.fillRect(0, size - 16, size, 8);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeat, repeat);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, maxAniso);
  return tex;
}

function makeWoodCrateTexture(maxAniso: number): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#9A6D43';
    ctx.fillRect(0, 0, size, size);
    for (let y = 0; y < size; y += 32) {
      ctx.fillStyle = y % 64 === 0 ? '#A5774B' : '#8C6038';
      ctx.fillRect(0, y, size, 29);
      ctx.fillStyle = '#51341B';
      ctx.fillRect(0, y + 29, size, 3);
    }
    // Wood grain streaks
    ctx.fillStyle = 'rgba(55, 32, 14, 0.14)';
    for (let i = 0; i < 60; i++) {
      ctx.fillRect((i * 41) % size, (i * 23) % size, 36, 2);
    }
    // Outer frame & diagonal brace
    ctx.strokeStyle = '#6A4626';
    ctx.lineWidth = 22;
    ctx.strokeRect(11, 11, size - 22, size - 22);
    ctx.beginPath();
    ctx.moveTo(16, 16);
    ctx.lineTo(size - 16, size - 16);
    ctx.stroke();

    // Metal corner brackets
    ctx.fillStyle = '#2B323D';
    for (const [cx, cy] of [
      [0, 0],
      [size - 24, 0],
      [0, size - 24],
      [size - 24, size - 24],
    ]) {
      ctx.fillRect(cx, cy, 24, 24);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(4, maxAniso);
  return tex;
}

function makeRadianiteCrateTexture(
  bodyHex: string,
  frameHex: string,
  glowHex: string,
  maxAniso: number
): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = bodyHex;
    ctx.fillRect(0, 0, size, size);

    // Beveled inner recessed panels
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    ctx.fillRect(22, 22, size - 44, size - 44);
    ctx.fillStyle = bodyHex;
    ctx.fillRect(28, 28, size - 56, size - 56);

    // Vertical Radianite canister slits
    for (let x = 44; x < size - 44; x += 36) {
      ctx.fillStyle = '#141B24';
      ctx.fillRect(x, 48, 16, size - 96);
      ctx.fillStyle = glowHex;
      ctx.fillRect(x + 5, 58, 6, size - 116);
    }

    // Heavy steel outer frame
    ctx.strokeStyle = frameHex;
    ctx.lineWidth = 20;
    ctx.strokeRect(10, 10, size - 20, size - 20);

    // Center lock clasp
    ctx.fillStyle = frameHex;
    ctx.fillRect(size / 2 - 40, size / 2 - 14, 80, 28);
    ctx.fillStyle = glowHex;
    ctx.fillRect(size / 2 - 18, size / 2 - 4, 36, 8);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(4, maxAniso);
  return tex;
}

function makeKingdomContainerTexture(
  baseHex: string,
  stripeHex: string,
  label: string,
  maxAniso: number
): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, size, size);

    // Realistic deep corrugation ribs
    for (let x = 14; x < size - 14; x += 26) {
      ctx.fillStyle = 'rgba(0,0,0,0.24)';
      ctx.fillRect(x, 18, 10, size - 36);
      ctx.fillStyle = 'rgba(255,255,255,0.09)';
      ctx.fillRect(x + 10, 18, 4, size - 36);
    }

    // Kingdom corporate stripe & stencil
    ctx.fillStyle = '#182230';
    ctx.fillRect(0, size - 108, size, 64);
    ctx.fillStyle = stripeHex;
    ctx.fillRect(0, size - 114, size, 10);

    ctx.fillStyle = '#F8FAFC';
    ctx.font = 'bold 46px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, size / 2, size - 76);

    ctx.strokeStyle = '#151D28';
    ctx.lineWidth = 20;
    ctx.strokeRect(10, 10, size - 20, size - 20);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, maxAniso);
  return tex;
}

function makeSiteBadgeTexture(letter: string, bgHex: string, fgHex: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = bgHex;
    ctx.fillRect(0, 0, 256, 256);
    ctx.strokeStyle = fgHex;
    ctx.lineWidth = 12;
    ctx.strokeRect(16, 16, 224, 224);
    ctx.fillStyle = fgHex;
    ctx.font = 'bold 148px "Outfit", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(letter, 128, 134);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeArchGeometry(
  width: number,
  height: number,
  archWidth: number,
  archHeight: number,
  depth: number
): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  const hw = width / 2;
  const ahw = archWidth / 2;
  shape.moveTo(-hw, 0);
  shape.lineTo(-ahw, 0);
  shape.lineTo(-ahw, archHeight - ahw);
  shape.absarc(0, archHeight - ahw, ahw, Math.PI, 0, true);
  shape.lineTo(ahw, 0);
  shape.lineTo(hw, 0);
  shape.lineTo(hw, height);
  shape.lineTo(-hw, height);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: 0.04,
    bevelSize: 0.04,
    bevelSegments: 2,
  });
  geo.translate(0, 0, -depth / 2);
  return geo;
}

function makeOctagonPortalGeometry(outerW: number, outerH: number, holeR: number, depth: number): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  const hw = outerW / 2;
  shape.moveTo(-hw, 0);
  shape.lineTo(hw, 0);
  shape.lineTo(hw, outerH - 0.5);
  shape.lineTo(hw - 0.5, outerH);
  shape.lineTo(-hw + 0.5, outerH);
  shape.lineTo(-hw, outerH - 0.5);
  shape.closePath();

  const hole = new THREE.Path();
  const cy = 1.65;
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
    const hx = Math.cos(a) * holeR;
    const hy = cy + Math.sin(a) * holeR;
    if (i === 0) hole.moveTo(hx, hy);
    else hole.lineTo(hx, hy);
  }
  hole.closePath();
  shape.holes.push(hole);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: 0.07,
    bevelSize: 0.07,
    bevelSegments: 2,
  });
  geo.translate(0, 0, -depth / 2);
  return geo;
}

function makeJaggedRidgeGeometry(width: number, maxH: number, seed: number): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  const hw = width / 2;
  shape.moveTo(-hw, 0);
  const steps = 8;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const x = -hw + t * width;
    const ridgeWave = Math.sin(t * Math.PI);
    const jag = 0.65 + 0.35 * Math.sin(i * 2.4 + seed);
    const y = i === 0 || i === steps ? 0 : maxH * ridgeWave * jag;
    shape.lineTo(x, y);
  }
  shape.lineTo(hw, 0);
  shape.closePath();
  return new THREE.ExtrudeGeometry(shape, {
    depth: 5,
    bevelEnabled: false,
  });
}

function createDistanceSignTexture(label: string, accentHex: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 96;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#141B25';
    ctx.fillRect(0, 0, 256, 96);
    ctx.fillStyle = accentHex;
    ctx.fillRect(0, 0, 14, 96);
    ctx.fillStyle = '#F8FAFC';
    ctx.font = 'bold 42px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, 134, 50);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildStylizedTree(x: number, z: number, height: number, foliageHex: number): THREE.Group {
  const tree = new THREE.Group();
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5C4332, roughness: 0.9 });
  const leafMat = new THREE.MeshStandardMaterial({ color: foliageHex, roughness: 0.85, metalness: 0.02 });
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.22, height * 0.55, 7), trunkMat);
  trunk.position.y = height * 0.275;
  tree.add(trunk);

  const offsets: Array<[number, number, number, number]> = [
    [0, height * 0.65, 0, height * 0.26],
    [-height * 0.14, height * 0.56, 0.15, height * 0.19],
    [height * 0.14, height * 0.58, -0.1, height * 0.2],
  ];
  for (const [ox, oy, oz, r] of offsets) {
    const crown = new THREE.Mesh(new THREE.DodecahedronGeometry(r, 1), leafMat);
    crown.position.set(ox, oy, oz);
    tree.add(crown);
  }
  tree.position.set(x, 0, z);
  return tree;
}

function addOverheadCable(
  group: THREE.Group,
  start: THREE.Vector3,
  end: THREE.Vector3,
  sag: number,
  mat: THREE.Material
) {
  const mid = new THREE.Vector3().addVectors(start, end).multiplyScalar(0.5);
  mid.y -= sag;
  const curve = new THREE.QuadraticBezierCurve3(start, mid, end);
  const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 10, 0.025, 5, false), mat);
  group.add(tube);
}

export function buildValorantMap(
  mapId: ValorantMapId,
  maxAniso: number,
  isSoftwareGl: boolean
): BuiltValorantMap {
  const group = new THREE.Group();
  const obstacles: THREE.Object3D[] = [];
  const obstacleBoxes: THREE.Box3[] = [];
  const textures: THREE.Texture[] = [];

  const registerObstacle = (mesh: THREE.Mesh) => {
    mesh.userData.isObstacle = true;
    mesh.updateMatrixWorld(true);
    obstacles.push(mesh);
    const box = new THREE.Box3().setFromObject(mesh);
    box.min.x -= 0.5;
    box.max.x += 0.5;
    box.min.z -= 0.5;
    box.max.z += 0.5;
    obstacleBoxes.push(box);
  };

  const woodTex = makeWoodCrateTexture(maxAniso);
  const radGreenTex = makeRadianiteCrateTexture('#1C6A52', '#1D2530', '#5EEAD4', maxAniso);
  const radYellowTex = makeRadianiteCrateTexture('#C78D24', '#1E2733', '#FDE047', maxAniso);
  const kingdomBlueTex = makeKingdomContainerTexture('#264A7A', '#38BDF8', 'K//04', maxAniso);
  const kingdomOrangeTex = makeKingdomContainerTexture('#A84420', '#FBBF24', 'K//A1', maxAniso);
  textures.push(woodTex, radGreenTex, radYellowTex, kingdomBlueTex, kingdomOrangeTex);

  const woodMat = new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.78, metalness: 0.05 });
  const radGreenMat = new THREE.MeshStandardMaterial({ map: radGreenTex, roughness: 0.44, metalness: 0.42 });
  const radYellowMat = new THREE.MeshStandardMaterial({ map: radYellowTex, roughness: 0.46, metalness: 0.35 });
  const kingdomBlueMat = new THREE.MeshStandardMaterial({ map: kingdomBlueTex, roughness: 0.48, metalness: 0.48 });
  const kingdomOrangeMat = new THREE.MeshStandardMaterial({ map: kingdomOrangeTex, roughness: 0.5, metalness: 0.42 });
  const wireMat = new THREE.MeshBasicMaterial({ color: 0x161D26 });
  const darkRecessMat = new THREE.MeshBasicMaterial({ color: 0x0B1018 });

  // Randomized tactical cover variant
  const coverVariant = Math.floor(Math.random() * 3);

  const addCrate = (
    mat: THREE.Material,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    rotY = 0
  ) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    m.rotation.y = rotY;
    m.castShadow = !isSoftwareGl;
    m.receiveShadow = true;
    group.add(m);
    registerObstacle(m);
  };

  let skyTexture: THREE.CanvasTexture;
  let fogColor = 0xd2dce6;
  let fogDensity = 0.008;
  let sunColor = 0xfff0d4;
  let sunIntensity = 2.1;
  let sunPosition: [number, number, number] = [18, 28, 12];
  let hemiSky = 0xc5e0fa;
  let hemiGround = 0x7a6855;
  let hemiIntensity = 0.9;
  let accentHex = '#FF4655';

  if (mapId === 'ascent') {
    skyTexture = makeSkyTexture(
      [
        [0, '#3C76BC'],
        [0.42, '#78AEDF'],
        [0.74, '#D9D6D2'],
        [1, '#F2CCA8'],
      ],
      { y: 0.65, color: 'rgba(255, 224, 175, 0.35)' }
    );
    fogColor = 0xd9c8be;
    fogDensity = 0.0075;
    sunColor = 0xFFE9C4;
    sunIntensity = 2.2;
    sunPosition = [20, 26, 11];
    hemiSky = 0xBDDDF8;
    hemiGround = 0x9C785C;
    hemiIntensity = 0.92;
    accentHex = '#FF4655';

    const groundTex = makeTiledGroundTexture(
      '#AEA18E',
      '#A19380',
      'rgba(58, 49, 41, 0.34)',
      'rgba(180, 96, 70, 0.35)',
      26,
      maxAniso
    );
    const plasterTex = makePlasterWallTexture('#D7C0A3', '#C9A886', '#9C8A74', '#8B7B69', maxAniso, 4);
    textures.push(groundTex, plasterTex);

    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(180, 180),
      new THREE.MeshStandardMaterial({ map: groundTex, roughness: 0.85, metalness: 0.04 })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    group.add(floor);

    const plasterMat = new THREE.MeshStandardMaterial({ map: plasterTex, roughness: 0.86, metalness: 0.02 });
    const warmBrickMat = new THREE.MeshStandardMaterial({ color: 0xC47657, roughness: 0.82, metalness: 0.04 });
    const terracottaMat = new THREE.MeshStandardMaterial({ color: 0xB3563E, roughness: 0.78, metalness: 0.05 });
    const stoneTrimMat = new THREE.MeshStandardMaterial({ color: 0x8F8171, roughness: 0.8, metalness: 0.04 });
    const ironMat = new THREE.MeshStandardMaterial({ color: 0x262D38, roughness: 0.42, metalness: 0.75 });

    // Multi-story Venetian facades & arched loggias along flanks (narrower authentic courtyard: x = ±12.2)
    for (const side of [-1, 1]) {
      const wall = new THREE.Mesh(new THREE.BoxGeometry(1.4, 5.4, 38), plasterMat);
      wall.position.set(side * 12.6, 2.7, -16);
      wall.castShadow = !isSoftwareGl;
      wall.receiveShadow = true;
      group.add(wall);
      registerObstacle(wall);

      const secondStory = new THREE.Mesh(new THREE.BoxGeometry(1.8, 3.2, 26), warmBrickMat);
      secondStory.position.set(side * 13.3, 6.8, -18);
      group.add(secondStory);

      const roofEave = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.35, 38.5), terracottaMat);
      roofEave.position.set(side * 12.4, 5.45, -16);
      group.add(roofEave);

      // Venetian Archways + recessed shadowed doorways & iron-framed windows
      for (const az of [-9, -17, -25]) {
        const archMesh = new THREE.Mesh(makeArchGeometry(4.2, 4.8, 2.2, 3.4, 0.75), plasterMat);
        archMesh.rotation.y = side * (Math.PI / 2);
        archMesh.position.set(side * 11.7, 0, az);
        archMesh.castShadow = !isSoftwareGl;
        archMesh.receiveShadow = true;
        group.add(archMesh);
        registerObstacle(archMesh);

        const recess = new THREE.Mesh(new THREE.PlaneGeometry(2.1, 3.2), darkRecessMat);
        recess.rotation.y = side > 0 ? -Math.PI / 2 : Math.PI / 2;
        recess.position.set(side * 11.88, 1.6, az);
        group.add(recess);

        // Upper shuttered window
        const winFrame = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.4, 1.1), ironMat);
        winFrame.position.set(side * 11.85, 6.4, az);
        group.add(winFrame);
      }

      // Upper Heaven-style iron railing
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.85, 16), ironMat);
      rail.position.set(side * 11.75, 5.85, -18);
      group.add(rail);
    }

    // Back A-Site Heaven balcony + terraced steps + iconic Ascent Clocktower
    const backBase = new THREE.Mesh(new THREE.BoxGeometry(26, 4.8, 1.5), plasterMat);
    backBase.position.set(0, 2.4, -31.5);
    backBase.receiveShadow = true;
    group.add(backBase);
    registerObstacle(backBase);

    // Elevated A-Heaven overhang deck
    const heavenDeck = new THREE.Mesh(new THREE.BoxGeometry(10.5, 0.45, 3.8), stoneTrimMat);
    heavenDeck.position.set(4.5, 3.45, -29.8);
    heavenDeck.castShadow = !isSoftwareGl;
    heavenDeck.receiveShadow = true;
    group.add(heavenDeck);
    const heavenRail = new THREE.Mesh(new THREE.BoxGeometry(10.5, 0.85, 0.14), ironMat);
    heavenRail.position.set(4.5, 4.05, -28.0);
    group.add(heavenRail);

    // Concrete site steps on left back corner
    for (let s = 0; s < 4; s++) {
      const step = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.22, 0.55), stoneTrimMat);
      step.position.set(-5.8, 0.11 + s * 0.2, -29.2 - s * 0.52);
      step.receiveShadow = true;
      group.add(step);
    }

    // Towering Venetian Bell Tower + Floating Sky Islands in background
    const tower = new THREE.Mesh(new THREE.BoxGeometry(4.8, 16, 4.8), warmBrickMat);
    tower.position.set(6.5, 8, -39);
    tower.castShadow = !isSoftwareGl;
    group.add(tower);
    const belfry = new THREE.Mesh(new THREE.BoxGeometry(5.2, 1.1, 5.2), stoneTrimMat);
    belfry.position.set(6.5, 14.5, -39);
    group.add(belfry);
    const towerRoof = new THREE.Mesh(new THREE.ConeGeometry(3.9, 3.6, 4), terracottaMat);
    towerRoof.rotation.y = Math.PI / 4;
    towerRoof.position.set(6.5, 17.8, -39);
    group.add(towerRoof);

    // Stylized floating Venetian sky island in distant horizon
    const skyIsland = new THREE.Group();
    const islandRock = new THREE.Mesh(new THREE.ConeGeometry(8.5, 9, 7), stoneTrimMat);
    islandRock.rotation.x = Math.PI;
    islandRock.position.y = -4.5;
    const islandTop = new THREE.Mesh(new THREE.CylinderGeometry(8.2, 8.5, 1.2, 7), plasterMat);
    const islandVilla = new THREE.Mesh(new THREE.BoxGeometry(5.5, 4.5, 5.5), warmBrickMat);
    islandVilla.position.set(0, 2.8, 0);
    skyIsland.add(islandRock, islandTop, islandVilla);
    skyIsland.position.set(-14, 15, -62);
    group.add(skyIsland);

    // Overhead café cables strung across Ascent mid
    addOverheadCable(group, new THREE.Vector3(-11.8, 5.2, -11), new THREE.Vector3(11.8, 5.2, -13), 0.7, wireMat);
    addOverheadCable(group, new THREE.Vector3(-11.8, 5.3, -21), new THREE.Vector3(11.8, 5.1, -19), 0.65, wireMat);

    // Mediterranean courtyard trees behind perimeter
    group.add(buildStylizedTree(-10.6, -29.0, 5.4, 0x4C7A42));
    group.add(buildStylizedTree(10.5, -28.6, 4.8, 0x5A8B4B));

    const siteBadgeTex = makeSiteBadgeTexture('A', '#B3563E', '#F8FAFC');
    textures.push(siteBadgeTex);
    const badge = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 1.9), new THREE.MeshBasicMaterial({ map: siteBadgeTex }));
    badge.position.set(-5.8, 2.8, -30.7);
    group.add(badge);

    // Ascent Tactical Cover (Double Radianite boxes + Wood Generator crate)
    addCrate(radGreenMat, -8.4, 1.1, -13.0, 2.0, 2.2, 3.8, 0.08);
    addCrate(woodMat, -6.4, 0.72, -12.0, 1.35, 1.44, 1.35, -0.15);
    addCrate(radGreenMat, 8.2, 1.1, -22.5, 2.0, 2.2, 3.8, -0.1);
    addCrate(woodMat, 8.8, 0.8, -14.5, 1.6, 1.6, 1.6, 0.14);
    addCrate(woodMat, 8.8, 2.25, -14.5, 1.25, 1.3, 1.25, -0.08);

    if (coverVariant === 0) {
      addCrate(woodMat, -5.8, 0.62, -13.2, 1.3, 1.24, 1.3, 0.12);
      addCrate(radGreenMat, 6.4, 0.92, -15.6, 1.4, 1.84, 1.4, -0.18);
    } else if (coverVariant === 1) {
      addCrate(radGreenMat, -6.3, 0.92, -15.8, 1.4, 1.84, 1.4, 0.22);
      addCrate(woodMat, 5.9, 0.62, -12.8, 1.3, 1.24, 1.3, -0.15);
    } else {
      addCrate(woodMat, -5.6, 0.62, -11.6, 1.3, 1.24, 1.3, 0.3);
      addCrate(woodMat, 6.2, 0.62, -14.0, 1.35, 1.24, 1.35, -0.1);
    }
  } else if (mapId === 'bind') {
    // Directly inspired by user's Bind A Site screenshot (image_e4870466.png)!
    skyTexture = makeSkyTexture(
      [
        [0, '#2B67AC'],
        [0.42, '#6BA6DC'],
        [0.74, '#E8C597'],
        [1, '#F5D6A8'],
      ],
      { y: 0.68, color: 'rgba(255, 214, 150, 0.42)' }
    );
    fogColor = 0xe4c7a0;
    fogDensity = 0.008;
    sunColor = 0xFFE5B4;
    sunIntensity = 2.25;
    sunPosition = [-20, 27, 14];
    hemiSky = 0xB8D8FA;
    hemiGround = 0xB27D48;
    hemiIntensity = 0.94;
    accentHex = '#F59E0B';

    const groundTex = makeTiledGroundTexture(
      '#BD9D74',
      '#B08E65',
      'rgba(82, 58, 34, 0.35)',
      null,
      24,
      maxAniso
    );
    const adobeTex = makePlasterWallTexture('#CE9F6E', '#BA8756', '#8B5D36', '#916742', maxAniso, 4);
    textures.push(groundTex, adobeTex);

    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(180, 180),
      new THREE.MeshStandardMaterial({ map: groundTex, roughness: 0.88, metalness: 0.03 })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    group.add(floor);

    const sandstoneMat = new THREE.MeshStandardMaterial({ map: adobeTex, roughness: 0.88, metalness: 0.02 });
    const darkSteelMat = new THREE.MeshStandardMaterial({ color: 0x2B3442, roughness: 0.42, metalness: 0.68 });
    const brassTrimMat = new THREE.MeshStandardMaterial({ color: 0x8F6338, roughness: 0.72, metalness: 0.12 });
    const portalGlowMat = new THREE.MeshStandardMaterial({
      color: 0x7DD3FC,
      emissive: 0x0EA5E9,
      emissiveIntensity: 1.5,
      roughness: 0.18,
    });

    // Moroccan Sandstone Walls + Timber Beams + U-Hall/Lamps Balcony
    for (const side of [-1, 1]) {
      const wall = new THREE.Mesh(new THREE.BoxGeometry(1.4, 5.2, 38), sandstoneMat);
      wall.position.set(side * 12.6, 2.6, -16);
      wall.castShadow = !isSoftwareGl;
      wall.receiveShadow = true;
      group.add(wall);
      registerObstacle(wall);

      const parapet = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.45, 38.5), brassTrimMat);
      parapet.position.set(side * 12.6, 5.35, -16);
      group.add(parapet);

      for (let bz = -8; bz >= -28; bz -= 4.5) {
        const beam = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.18, 0.18), brassTrimMat);
        beam.position.set(side * 11.8, 4.4, bz);
        group.add(beam);
      }

      // Recessed arched Moroccan doorway alcoves
      for (const az of [-10, -24]) {
        const arch = new THREE.Mesh(makeArchGeometry(3.6, 4.4, 1.9, 3.1, 0.65), sandstoneMat);
        arch.rotation.y = side * (Math.PI / 2);
        arch.position.set(side * 11.75, 0, az);
        group.add(arch);
        registerObstacle(arch);
      }
    }

    // ICONIC BIND OCTAGONAL KINGDOM TELEPORTER PORTAL (Center-Back like image_e4870466.png!)
    const tpTower = new THREE.Mesh(new THREE.BoxGeometry(7.2, 7.6, 2.8), darkSteelMat);
    tpTower.position.set(0, 3.8, -31.2);
    tpTower.castShadow = !isSoftwareGl;
    tpTower.receiveShadow = true;
    group.add(tpTower);
    registerObstacle(tpTower);

    const tpOctagon = new THREE.Mesh(makeOctagonPortalGeometry(5.6, 4.8, 1.55, 1.2), darkSteelMat);
    tpOctagon.position.set(0, 0.48, -29.5);
    tpOctagon.castShadow = !isSoftwareGl;
    group.add(tpOctagon);
    registerObstacle(tpOctagon);

    const tpGlowRing = new THREE.Mesh(new THREE.CircleGeometry(1.58, 8), portalGlowMat);
    tpGlowRing.position.set(0, 2.13, -29.8);
    group.add(tpGlowRing);

    const tpBeacon = new THREE.Mesh(
      new THREE.ConeGeometry(0.24, 0.35, 3),
      new THREE.MeshBasicMaterial({ color: 0x7DD3FC })
    );
    tpBeacon.rotation.z = Math.PI;
    tpBeacon.position.set(0, 4.55, -28.85);
    group.add(tpBeacon);

    // Concrete steps leading up to the Teleporter (exact tribute to Bind A Site)
    for (let s = 0; s < 3; s++) {
      const step = new THREE.Mesh(
        new THREE.BoxGeometry(9.6 - s * 0.4, 0.16, 0.65),
        new THREE.MeshStandardMaterial({ color: 0x575D64, roughness: 0.85 })
      );
      step.position.set(0, 0.08 + s * 0.16, -27.7 - s * 0.62);
      step.receiveShadow = true;
      group.add(step);
    }

    // Flanking Back Sandstone Walls + Elevated Lamps Walk + Industrial Pipes Overhead
    for (const side of [-1, 1]) {
      const flankWall = new THREE.Mesh(new THREE.BoxGeometry(9.5, 5.2, 1.5), sandstoneMat);
      flankWall.position.set(side * 8.4, 2.6, -30.5);
      flankWall.receiveShadow = true;
      group.add(flankWall);
      registerObstacle(flankWall);
    }

    // Kingdom refinery overhead pipes & HVAC conduits behind teleporter
    for (let px = -9; px <= 9; px += 3.6) {
      const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 12, 10), darkSteelMat);
      pipe.rotation.z = Math.PI / 2;
      pipe.position.set(px * 0.6, 6.2 + (px % 2), -32.2);
      group.add(pipe);
    }

    addOverheadCable(group, new THREE.Vector3(-11.8, 5.0, -12), new THREE.Vector3(0, 6.9, -30), 0.7, wireMat);
    addOverheadCable(group, new THREE.Vector3(11.8, 5.0, -15), new THREE.Vector3(0, 6.9, -30), 0.7, wireMat);

    // Distant Moroccan Kingdom Refinery Towers & Minaret
    const minaret = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 2.9, 15, 8), sandstoneMat);
    minaret.position.set(-9, 7.5, -43);
    group.add(minaret);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(2.4, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), brassTrimMat);
    dome.position.set(-9, 15, -43);
    group.add(dome);

    const siteBadgeTex = makeSiteBadgeTexture('A', '#8B5D36', '#FEF3C7');
    textures.push(siteBadgeTex);
    const badge = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 1.8), new THREE.MeshBasicMaterial({ map: siteBadgeTex }));
    badge.position.set(8.2, 2.7, -29.7);
    group.add(badge);

    // Bind Cover: Iconic Yellow Kingdom Truck/Containers & Wooden Boxes
    addCrate(radYellowMat, -8.3, 1.15, -13.2, 2.1, 2.3, 4.0, 0.05);
    addCrate(woodMat, -6.2, 0.65, -12.4, 1.25, 1.3, 1.25, -0.2);
    addCrate(radYellowMat, 8.2, 1.1, -22.2, 2.0, 2.2, 3.8, -0.1);
    addCrate(radGreenMat, 8.6, 0.95, -14.2, 1.7, 1.9, 1.7, 0.12);

    if (coverVariant === 0) {
      addCrate(radYellowMat, -5.9, 0.62, -13.4, 1.35, 1.24, 1.35, 0.14);
      addCrate(radYellowMat, 6.3, 0.92, -15.6, 1.38, 1.84, 1.38, -0.18);
    } else if (coverVariant === 1) {
      addCrate(woodMat, 5.9, 0.62, -13.0, 1.35, 1.24, 1.35, 0.18);
      addCrate(radYellowMat, -6.5, 0.92, -15.8, 1.4, 1.84, 1.4, -0.1);
    } else {
      addCrate(radYellowMat, -6.0, 0.62, -11.8, 1.35, 1.24, 1.35, 0.05);
      addCrate(woodMat, 6.2, 0.62, -14.0, 1.35, 1.24, 1.35, -0.22);
    }
  } else if (mapId === 'haven') {
    skyTexture = makeSkyTexture(
      [
        [0, '#2B4B72'],
        [0.48, '#628AB4'],
        [0.8, '#B8CBE0'],
        [1, '#E2E8F0'],
      ],
      { y: 0.72, color: 'rgba(255, 240, 210, 0.25)' }
    );
    fogColor = 0xc2cfdd;
    fogDensity = 0.008;
    sunColor = 0xFCEFD9;
    sunIntensity = 1.95;
    sunPosition = [16, 26, 15];
    hemiSky = 0xB8D2EE;
    hemiGround = 0x5C645E;
    hemiIntensity = 0.92;
    accentHex = '#DC2626';

    const groundTex = makeTiledGroundTexture(
      '#848A8E',
      '#787E82',
      'rgba(32, 38, 42, 0.42)',
      'rgba(158, 42, 43, 0.25)',
      25,
      maxAniso
    );
    const monasteryTex = makePlasterWallTexture('#DCD6CB', '#8E282A', '#3B2B23', '#6E7275', maxAniso, 4);
    textures.push(groundTex, monasteryTex);

    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(180, 180),
      new THREE.MeshStandardMaterial({ map: groundTex, roughness: 0.85, metalness: 0.05 })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    group.add(floor);

    const whiteWallMat = new THREE.MeshStandardMaterial({ map: monasteryTex, roughness: 0.84, metalness: 0.02 });
    const darkTimberMat = new THREE.MeshStandardMaterial({ color: 0x3D2A22, roughness: 0.72, metalness: 0.08 });
    const crimsonRoofMat = new THREE.MeshStandardMaterial({ color: 0x9C2829, roughness: 0.65, metalness: 0.1 });
    const goldAccentMat = new THREE.MeshStandardMaterial({ color: 0xD4A13E, roughness: 0.35, metalness: 0.68 });

    // Bhutanese Monastery Courtyard Walls + Carved Timber Pillars + Crimson Roofs
    for (const side of [-1, 1]) {
      const wall = new THREE.Mesh(new THREE.BoxGeometry(1.4, 4.8, 38), whiteWallMat);
      wall.position.set(side * 12.6, 2.4, -16);
      wall.castShadow = !isSoftwareGl;
      wall.receiveShadow = true;
      group.add(wall);
      registerObstacle(wall);

      const eave = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.42, 38.5), crimsonRoofMat);
      eave.position.set(side * 12.2, 4.95, -16);
      group.add(eave);

      for (let pz = -8; pz >= -28; pz -= 8) {
        const col = new THREE.Mesh(new THREE.BoxGeometry(0.95, 5.2, 0.95), darkTimberMat);
        col.position.set(side * 11.75, 2.6, pz);
        group.add(col);
        registerObstacle(col);

        // Timber corbel brackets
        const bracket = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.25, 0.6), darkTimberMat);
        bracket.position.set(side * 11.7, 4.55, pz);
        group.add(bracket);
      }
    }

    // Haven C-Site Pagoda Shrine & Hanging Prayer Banners
    const backWall = new THREE.Mesh(new THREE.BoxGeometry(26, 4.8, 1.5), whiteWallMat);
    backWall.position.set(0, 2.4, -31.5);
    backWall.receiveShadow = true;
    group.add(backWall);
    registerObstacle(backWall);

    const pagodaBase = new THREE.Mesh(new THREE.BoxGeometry(9.6, 1.4, 4.2), darkTimberMat);
    pagodaBase.position.set(0, 5.4, -31.5);
    group.add(pagodaBase);
    const pagodaRoof = new THREE.Mesh(new THREE.ConeGeometry(7.2, 2.8, 4), crimsonRoofMat);
    pagodaRoof.rotation.y = Math.PI / 4;
    pagodaRoof.position.set(0, 7.5, -31.5);
    group.add(pagodaRoof);
    const finial = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.3, 1.5, 8), goldAccentMat);
    finial.position.set(0, 9.2, -31.5);
    group.add(finial);

    for (const bx of [-6.5, 6.5]) {
      const banner = new THREE.Mesh(new THREE.BoxGeometry(1.9, 3.0, 0.1), crimsonRoofMat);
      banner.position.set(bx, 2.5, -30.6);
      group.add(banner);
    }

    // Hanging prayer flag cable
    addOverheadCable(group, new THREE.Vector3(-11.8, 4.8, -14), new THREE.Vector3(11.8, 4.8, -14), 0.85, wireMat);

    const siteBadgeTex = makeSiteBadgeTexture('C', '#9C2829', '#FDE68A');
    textures.push(siteBadgeTex);
    const badge = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 1.9), new THREE.MeshBasicMaterial({ map: siteBadgeTex }));
    badge.position.set(0, 2.6, -30.65);
    group.add(badge);

    // Jagged Himalayan Ridges (instead of plain cones!)
    const mtnMat = new THREE.MeshStandardMaterial({ color: 0x5D7187, roughness: 0.94 });
    const snowMat = new THREE.MeshStandardMaterial({ color: 0xE2ECF5, roughness: 0.85 });
    const ridge1 = new THREE.Mesh(makeJaggedRidgeGeometry(96, 26, 1.2), mtnMat);
    ridge1.position.set(-10, -1, -78);
    const ridge2 = new THREE.Mesh(makeJaggedRidgeGeometry(110, 32, 3.7), snowMat);
    ridge2.position.set(12, 3, -95);
    group.add(ridge1, ridge2);

    group.add(buildStylizedTree(-10.6, -28.0, 5.2, 0x3D6A43));
    group.add(buildStylizedTree(10.6, -28.0, 5.0, 0x45744B));

    addCrate(radGreenMat, -8.3, 1.1, -13.0, 2.0, 2.2, 3.8, 0.06);
    addCrate(radGreenMat, -8.3, 3.05, -13.0, 1.7, 1.7, 1.7, 0.06);
    addCrate(woodMat, 8.6, 0.8, -14.2, 1.6, 1.6, 1.6, 0.16);
    addCrate(radGreenMat, 8.2, 1.1, -22.2, 2.0, 2.2, 3.8, -0.1);

    if (coverVariant === 0) {
      addCrate(woodMat, -5.9, 0.62, -13.0, 1.3, 1.24, 1.3, 0.1);
      addCrate(radGreenMat, 6.3, 0.92, -15.4, 1.38, 1.84, 1.38, -0.16);
    } else if (coverVariant === 1) {
      addCrate(radGreenMat, -6.4, 0.92, -15.8, 1.4, 1.84, 1.4, 0.2);
      addCrate(woodMat, 5.9, 0.62, -12.8, 1.3, 1.24, 1.3, -0.15);
    } else {
      addCrate(woodMat, -5.8, 0.62, -11.8, 1.3, 1.24, 1.3, -0.12);
      addCrate(woodMat, 6.2, 0.62, -14.2, 1.35, 1.24, 1.35, 0.14);
    }
  } else {
    // ICEBOX: Arctic Kingdom Research Port (Rafters, Elevated Nest, Corrugated Containers, Jagged Ice Cliffs & Ship)
    skyTexture = makeSkyTexture(
      [
        [0, '#1B3454'],
        [0.45, '#4673A0'],
        [0.78, '#A9CCE3'],
        [1, '#DCEAF5'],
      ],
      { y: 0.72, color: 'rgba(210, 238, 255, 0.35)' }
    );
    fogColor = 0xb9d1e4;
    fogDensity = 0.0082;
    sunColor = 0xEDF6FF;
    sunIntensity = 2.05;
    sunPosition = [-18, 26, 14];
    hemiSky = 0xC6E3FC;
    hemiGround = 0x4E6174;
    hemiIntensity = 0.95;
    accentHex = '#38BDF8';

    const groundTex = makeTiledGroundTexture(
      '#5B6B7D',
      '#516173',
      'rgba(22, 31, 44, 0.48)',
      'rgba(245, 158, 11, 0.32)',
      24,
      maxAniso
    );
    const steelWallTex = makeIndustrialWallTexture('#2E3A4A', '#3A485B', '#38BDF8', maxAniso, 4);
    textures.push(groundTex, steelWallTex);

    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(180, 180),
      new THREE.MeshStandardMaterial({ map: groundTex, roughness: 0.58, metalness: 0.25 })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    group.add(floor);

    const steelMat = new THREE.MeshStandardMaterial({ map: steelWallTex, roughness: 0.45, metalness: 0.62 });
    const darkBeamMat = new THREE.MeshStandardMaterial({ color: 0x222C3A, roughness: 0.42, metalness: 0.74 });
    const iceCliffMat = new THREE.MeshStandardMaterial({ color: 0xC6E2F5, roughness: 0.32, metalness: 0.14 });
    const glacierBlueMat = new THREE.MeshStandardMaterial({ color: 0x89B6D8, roughness: 0.35, metalness: 0.18 });
    const cyanGlowMat = new THREE.MeshStandardMaterial({
      color: 0x38BDF8,
      emissive: 0x0EA5E9,
      emissiveIntensity: 1.25,
      roughness: 0.22,
    });

    // Industrial Side Walls + Elevated Icebox "Nest / Screens" Catwalk + Rafter Trusses
    for (const side of [-1, 1]) {
      const bulkhead = new THREE.Mesh(new THREE.BoxGeometry(1.4, 5.2, 38), steelMat);
      bulkhead.position.set(side * 12.6, 2.6, -16);
      bulkhead.castShadow = !isSoftwareGl;
      bulkhead.receiveShadow = true;
      group.add(bulkhead);
      registerObstacle(bulkhead);

      // Catwalk / Rafter balcony jutting inward along side walls
      const catwalk = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.28, 18), darkBeamMat);
      catwalk.position.set(side * 11.2, 3.6, -18);
      catwalk.castShadow = !isSoftwareGl;
      group.add(catwalk);
      const catRail = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.85, 18), darkBeamMat);
      catRail.position.set(side * 10.2, 4.15, -18);
      group.add(catRail);

      const strip = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.18, 34), cyanGlowMat);
      strip.position.set(side * 11.82, 3.1, -16);
      group.add(strip);
    }

    // Overhead Rafter Steel Trusses & Zipline Cable
    for (const gz of [-9, -18, -27]) {
      const beam = new THREE.Mesh(new THREE.BoxGeometry(24, 0.45, 0.55), darkBeamMat);
      beam.position.set(0, 6.2, gz);
      group.add(beam);
    }
    addOverheadCable(group, new THREE.Vector3(-10.2, 4.5, -10), new THREE.Vector3(10.2, 4.5, -24), 0.15, wireMat);

    // Back Icebox Kingdom Hatch & Nest Balcony (instead of plain wall!)
    const backWall = new THREE.Mesh(new THREE.BoxGeometry(26, 5.2, 1.5), steelMat);
    backWall.position.set(0, 2.6, -31.5);
    backWall.receiveShadow = true;
    group.add(backWall);
    registerObstacle(backWall);

    const nestWindow = new THREE.Mesh(new THREE.BoxGeometry(9.5, 1.8, 2.2), darkBeamMat);
    nestWindow.position.set(0, 4.6, -30.5);
    group.add(nestWindow);
    const nestGlass = new THREE.Mesh(new THREE.PlaneGeometry(8.6, 1.2), darkRecessMat);
    nestGlass.position.set(0, 4.6, -29.38);
    group.add(nestGlass);

    const siteBadgeTex = makeSiteBadgeTexture('A', '#1B3556', '#38BDF8');
    textures.push(siteBadgeTex);
    const badge = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 1.9), new THREE.MeshBasicMaterial({ map: siteBadgeTex }));
    badge.position.set(0, 2.4, -30.7);
    group.add(badge);

    // Jagged Arctic Ice Shelf Cliffs + Harbor Gantry Crane (replaces crude cones!)
    const iceWall1 = new THREE.Mesh(makeJaggedRidgeGeometry(84, 18, 0.7), iceCliffMat);
    iceWall1.position.set(-8, -1, -68);
    const iceWall2 = new THREE.Mesh(makeJaggedRidgeGeometry(102, 24, 2.9), glacierBlueMat);
    iceWall2.position.set(14, 1, -86);
    group.add(iceWall1, iceWall2);

    // Towering Harbor Crane Mast behind back wall
    const craneMast = new THREE.Mesh(new THREE.BoxGeometry(1.4, 22, 1.4), kingdomOrangeMat);
    craneMast.position.set(-10, 11, -40);
    const craneArm = new THREE.Mesh(new THREE.BoxGeometry(16, 1.1, 1.2), kingdomOrangeMat);
    craneArm.position.set(-3, 21.5, -40);
    craneArm.rotation.z = 0.08;
    group.add(craneMast, craneArm);

    // Iconic Icebox Blue & Orange Kingdom Shipping Containers
    addCrate(kingdomBlueMat, -8.6, 1.25, -13.2, 2.2, 2.5, 4.6, 0.04);
    addCrate(kingdomOrangeMat, 8.7, 1.25, -15.0, 2.2, 2.5, 4.4, -0.06);
    addCrate(kingdomBlueMat, 8.3, 1.25, -23.0, 2.2, 2.5, 4.2, -0.1);
    addCrate(radYellowMat, -8.5, 0.9, -23.2, 1.7, 1.8, 1.7, 0.18);

    if (coverVariant === 0) {
      addCrate(radYellowMat, -5.9, 0.62, -13.0, 1.3, 1.24, 1.3, 0.08);
      addCrate(kingdomBlueMat, 6.4, 0.95, -15.4, 1.4, 1.9, 1.4, -0.14);
    } else if (coverVariant === 1) {
      addCrate(kingdomOrangeMat, -6.3, 0.95, -15.8, 1.4, 1.9, 1.4, 0.16);
      addCrate(radYellowMat, 5.9, 0.62, -13.0, 1.3, 1.24, 1.3, -0.12);
    } else {
      addCrate(radYellowMat, -5.8, 0.62, -11.8, 1.3, 1.24, 1.3, 0.22);
      addCrate(radYellowMat, 6.2, 0.62, -14.2, 1.3, 1.24, 1.3, -0.16);
    }
  }

  // Subtle Valorant foul line + 10M / 20M floor markings (without any bulky wooden bar blocking the camera)
  const foulMat = new THREE.MeshStandardMaterial({
    color: mapId === 'icebox' ? 0x38BDF8 : 0xFF4655,
    roughness: 0.45,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const foulLine = new THREE.Mesh(new THREE.PlaneGeometry(21, 0.08), foulMat);
  foulLine.rotation.x = -Math.PI / 2;
  foulLine.position.set(0, 0.016, -2.5);
  group.add(foulLine);

  const markerMat = new THREE.MeshStandardMaterial({
    color: 0xECE5DA,
    roughness: 0.65,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });

  for (const distM of [10, 18, 25]) {
    const strip = new THREE.Mesh(new THREE.PlaneGeometry(21, 0.05), markerMat);
    strip.rotation.x = -Math.PI / 2;
    strip.position.set(0, 0.015, -distM);
    group.add(strip);

    const signTex = createDistanceSignTexture(`${distM}M`, accentHex);
    textures.push(signTex);
    const signMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(1.15, 0.42),
      new THREE.MeshBasicMaterial({ map: signTex })
    );
    signMesh.position.set(-11.4, 2.5, -distM + 0.5);
    signMesh.rotation.y = Math.PI / 5;
    group.add(signMesh);
  }

  return {
    mapId,
    group,
    obstacles,
    obstacleBoxes,
    skyTexture,
    textures,
    fogColor,
    fogDensity,
    sunColor,
    sunIntensity,
    sunPosition,
    hemiSky,
    hemiGround,
    hemiIntensity,
  };
}
