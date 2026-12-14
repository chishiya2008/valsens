import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EnemyHighlightColor } from '../types/sensitivity';
import {
  BOT_HEAD_RADIUS,
  BOT_HEAD_Y,
  buildValorantAgentRoster,
  VALORANT_AGENT_IDS,
  VALORANT_AGENT_META,
  ValorantAgentId,
} from './valorantAgents';
import {
  buildValorantMap,
  BuiltValorantMap,
  VALORANT_MAP_IDS,
  VALORANT_MAP_META,
  ValorantMapId,
} from './valorantMaps';

export { BOT_HEAD_RADIUS, BOT_HEAD_Y, VALORANT_AGENT_IDS, VALORANT_AGENT_META, VALORANT_MAP_IDS, VALORANT_MAP_META };
export type { ValorantAgentId, ValorantMapId };

export const VALORANT_HFOV_DEG = 103;
export const EYE_HEIGHT_M = 1.66;

const _vStart = new THREE.Vector3();
const _vEnd = new THREE.Vector3();
const _vMid = new THREE.Vector3();
const _vDir = new THREE.Vector3();

export interface RangeSceneHandle {
  renderer: THREE.WebGLRenderer;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  botGroup: THREE.Group;
  hitboxes: THREE.Object3D[];
  obstacles: THREE.Object3D[];
  obstacleBoxes: THREE.Box3[];
  isSoftwareGl: boolean;
  setMap: (mapId: ValorantMapId | 'random') => ValorantMapId;
  setAgent: (agentId: ValorantAgentId | 'random') => ValorantAgentId;
  getCurrentMapId: () => ValorantMapId;
  getCurrentAgentId: () => ValorantAgentId;
  setEnemyHighlight: (color: EnemyHighlightColor) => void;
  triggerAgentSpawnSettle: () => void;
  triggerAgentFlinch: () => void;
  resize: (width: number, height: number) => void;
  spawnTracer: (hitPoint: THREE.Vector3, isHead: boolean) => void;
  updateEffects: (nowMs: number, dtSec: number, botVx?: number, botVz?: number) => void;
  render: () => void;
  dispose: () => void;
}

interface TracerEffect {
  mesh: THREE.Mesh;
  expiresAt: number;
}

interface SparkEffect {
  mesh: THREE.Mesh;
  createdAt: number;
  expiresAt: number;
}

export function computeVerticalFovForValorant(aspect: number): number {
  const safeAspect = Math.max(0.5, aspect);
  const hfovRad = (VALORANT_HFOV_DEG * Math.PI) / 180;
  const vfovRad = 2 * Math.atan(Math.tan(hfovRad / 2) / safeAspect);
  return (vfovRad * 180) / Math.PI;
}

function detectSoftwareWebGl(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

function buildViewmodelVandal(): { gun: THREE.Group; muzzleFlash: THREE.Group } {
  const gun = new THREE.Group();

  const receiverMat = new THREE.MeshStandardMaterial({
    color: 0x2E343F,
    roughness: 0.34,
    metalness: 0.72,
  });
  const polymerMat = new THREE.MeshStandardMaterial({
    color: 0x1A1E26,
    roughness: 0.58,
    metalness: 0.25,
  });
  const steelBarrelMat = new THREE.MeshStandardMaterial({
    color: 0x171B22,
    roughness: 0.28,
    metalness: 0.85,
  });
  const orangeGlowMat = new THREE.MeshBasicMaterial({ color: 0xFB923C });
  const gloveMat = new THREE.MeshStandardMaterial({ color: 0x252B34, roughness: 0.78, metalness: 0.08 });
  const sleeveMat = new THREE.MeshStandardMaterial({ color: 0x191D24, roughness: 0.85 });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xD28E6F, roughness: 0.65 });

  // Sculpted chamfered Vandal Receiver profile (ExtrudeGeometry)
  const recShape = new THREE.Shape();
  recShape.moveTo(-0.24, -0.042);
  recShape.lineTo(0.18, -0.036);
  recShape.lineTo(0.22, 0.015);
  recShape.lineTo(0.15, 0.046);
  recShape.lineTo(-0.18, 0.046);
  recShape.lineTo(-0.25, 0.012);
  recShape.closePath();

  const recGeo = new THREE.ExtrudeGeometry(recShape, {
    depth: 0.052,
    bevelEnabled: true,
    bevelThickness: 0.008,
    bevelSize: 0.008,
    bevelSegments: 2,
  });
  recGeo.translate(0, 0, -0.026);
  recGeo.rotateY(Math.PI / 2); // +X -> -Z forward
  const receiver = new THREE.Mesh(recGeo, receiverMat);

  // Upper dust cover + notched picatinny rail
  const dustCover = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.024, 0.28), polymerMat);
  dustCover.position.set(0, 0.048, -0.03);

  // Rear triangle sight housing with glowing amber chevron
  const rearSightBlock = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.024, 0.046), polymerMat);
  rearSightBlock.position.set(0, 0.068, 0.06);
  const sightGlow = new THREE.Mesh(new THREE.ConeGeometry(0.008, 0.014, 3), orangeGlowMat);
  sightGlow.position.set(0, 0.072, 0.042);

  // Angled vented handguard & front sight post
  const handguard = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.062, 0.26), polymerMat);
  handguard.position.set(0, 0.006, -0.28);
  const handguardRib = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.028, 0.22), receiverMat);
  handguardRib.position.set(0, 0.018, -0.28);
  const frontSight = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.032, 0.024), steelBarrelMat);
  frontSight.position.set(0, 0.052, -0.37);

  // Fluted barrel + slotted compensator muzzle brake
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.013, 0.24, 12), steelBarrelMat);
  barrel.rotation.x = Math.PI / 2;
  barrel.position.set(0, 0.018, -0.49);
  const muzzle = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.015, 0.052, 10), receiverMat);
  muzzle.rotation.x = Math.PI / 2;
  muzzle.position.set(0, 0.018, -0.60);

  // Curved Vandal magazine + angled pistol grip
  const mag = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.14, 0.058), polymerMat);
  mag.position.set(0, -0.095, -0.14);
  mag.rotation.x = -0.24;
  const grip = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.12, 0.048), polymerMat);
  grip.position.set(0, -0.085, 0.07);
  grip.rotation.x = 0.34;

  // Gloved Right Hand / Wrist + Thumb wrapped along side of Vandal (just like image_e4870466.png!)
  const forearm = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.056, 0.26, 12), sleeveMat);
  forearm.rotation.set(Math.PI / 2 - 0.35, 0, -0.22);
  forearm.position.set(0.045, -0.105, 0.22);
  const glovePalm = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.076, 0.095), gloveMat);
  glovePalm.position.set(0.018, -0.062, 0.09);
  const thumbBase = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.021, 0.085, 10), gloveMat);
  thumbBase.rotation.set(1.15, 0, 0.3);
  thumbBase.position.set(-0.026, -0.015, 0.085);
  const thumbTip = new THREE.Mesh(new THREE.SphereGeometry(0.017, 10, 8), skinMat);
  thumbTip.position.set(-0.032, 0.008, 0.052);

  // Star-shaped fiery Muzzle Flash (visible briefly on shot)
  const muzzleFlash = new THREE.Group();
  const flashMat = new THREE.MeshBasicMaterial({
    color: 0xFF8A2B,
    transparent: true,
    opacity: 0.94,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const coreFlashMat = new THREE.MeshBasicMaterial({
    color: 0xFEF08A,
    transparent: true,
    opacity: 0.96,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  for (let i = 0; i < 3; i++) {
    const fin = new THREE.Mesh(new THREE.PlaneGeometry(0.22, 0.07), flashMat);
    fin.rotation.z = (i * Math.PI) / 3;
    const fin2 = new THREE.Mesh(new THREE.PlaneGeometry(0.14, 0.04), coreFlashMat);
    fin2.rotation.z = (i * Math.PI) / 3;
    muzzleFlash.add(fin, fin2);
  }
  muzzleFlash.position.set(0, 0.018, -0.66);
  muzzleFlash.visible = false;

  gun.add(
    receiver,
    dustCover,
    rearSightBlock,
    sightGlow,
    handguard,
    handguardRib,
    frontSight,
    barrel,
    muzzle,
    mag,
    grip,
    forearm,
    glovePalm,
    thumbBase,
    thumbTip,
    muzzleFlash
  );

  // Authentic Valorant first-person viewmodel placement & slight inward cant
  gun.position.set(0.24, -0.22, -0.44);
  gun.rotation.set(0.02, 0.085, -0.03);
  return { gun, muzzleFlash };
}

function disposeMapResources(built: BuiltValorantMap, scene: THREE.Scene) {
  scene.remove(built.group);
  built.group.traverse((obj) => {
    if ((obj as THREE.Mesh).isMesh) {
      const m = obj as THREE.Mesh;
      m.geometry?.dispose();
      if (Array.isArray(m.material)) {
        m.material.forEach((mat) => mat.dispose());
      } else {
        m.material?.dispose();
      }
    }
  });
  built.skyTexture.dispose();
  built.textures.forEach((t) => t.dispose());
}

export function createValorantRangeScene(mountEl: HTMLElement): RangeSceneHandle {
  const isSoftwareGl = detectSoftwareWebGl();

  const width = Math.max(mountEl.clientWidth, 640);
  const height = Math.max(mountEl.clientHeight, 360);
  const aspect = width / height;

  const scene = new THREE.Scene();

  const camera = new THREE.PerspectiveCamera(
    computeVerticalFovForValorant(aspect),
    aspect,
    0.06,
    220
  );
  camera.rotation.order = 'YXZ';
  camera.position.set(0, EYE_HEIGHT_M, 0);
  scene.add(camera);

  const { gun: viewmodel, muzzleFlash } = buildViewmodelVandal();
  camera.add(viewmodel);
  let recoilOffsetZ = 0;
  let recoilPitch = 0;
  let flashUntilMs = 0;

  const renderer = new THREE.WebGLRenderer({
    antialias: !isSoftwareGl,
    powerPreference: 'high-performance',
  });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.1;
  renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(width, height, false);
  renderer.shadowMap.enabled = !isSoftwareGl;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.domElement.style.width = '100%';
  renderer.domElement.style.height = '100%';
  renderer.domElement.style.display = 'block';

  mountEl.appendChild(renderer.domElement);

  const pmremGenerator = new THREE.PMREMGenerator(renderer);
  const envTarget = pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
  scene.environment = envTarget.texture;
  pmremGenerator.dispose();

  const hemiLight = new THREE.HemisphereLight(0xC5E0FA, 0x7A6855, 0.9);
  scene.add(hemiLight);

  const sunLight = new THREE.DirectionalLight(0xFFF2DA, 2.05);
  sunLight.position.set(18, 28, 12);
  sunLight.castShadow = !isSoftwareGl;
  sunLight.shadow.mapSize.width = 2048;
  sunLight.shadow.mapSize.height = 2048;
  sunLight.shadow.camera.near = 2;
  sunLight.shadow.camera.far = 80;
  sunLight.shadow.camera.left = -22;
  sunLight.shadow.camera.right = 22;
  sunLight.shadow.camera.top = 22;
  sunLight.shadow.camera.bottom = -22;
  sunLight.shadow.bias = -0.0004;
  sunLight.shadow.normalBias = 0.02;
  scene.add(sunLight);

  const rimLight = new THREE.DirectionalLight(0xB9D6F2, 0.48);
  rimLight.position.set(-14, 10, -32);
  scene.add(rimLight);

  const maxAniso = renderer.capabilities.getMaxAnisotropy();

  const obstacles: THREE.Object3D[] = [];
  const obstacleBoxes: THREE.Box3[] = [];

  let activeMap: BuiltValorantMap | null = null;
  let currentMapId: ValorantMapId =
    VALORANT_MAP_IDS[Math.floor(Math.random() * VALORANT_MAP_IDS.length)];

  const setMap = (requested: ValorantMapId | 'random'): ValorantMapId => {
    let nextId: ValorantMapId;
    if (requested === 'random') {
      const others = VALORANT_MAP_IDS.filter((id) => id !== currentMapId);
      nextId = others[Math.floor(Math.random() * others.length)] ?? 'bind';
    } else {
      nextId = requested;
    }

    if (activeMap) {
      disposeMapResources(activeMap, scene);
      activeMap = null;
    }

    const built = buildValorantMap(nextId, maxAniso, isSoftwareGl);
    activeMap = built;
    currentMapId = nextId;
    scene.add(built.group);

    scene.background = built.skyTexture;
    scene.fog = new THREE.FogExp2(built.fogColor, built.fogDensity);
    sunLight.color.setHex(built.sunColor);
    sunLight.intensity = built.sunIntensity;
    sunLight.position.set(built.sunPosition[0], built.sunPosition[1], built.sunPosition[2]);
    hemiLight.color.setHex(built.hemiSky);
    hemiLight.groundColor.setHex(built.hemiGround);
    hemiLight.intensity = built.hemiIntensity;

    obstacles.length = 0;
    obstacles.push(...built.obstacles);
    obstacleBoxes.length = 0;
    obstacleBoxes.push(...built.obstacleBoxes);

    return nextId;
  };

  setMap(currentMapId);

  const roster = buildValorantAgentRoster();
  roster.botGroup.position.set(0, 0, -14);
  roster.botGroup.visible = true;
  scene.add(roster.botGroup);

  let currentAgentId: ValorantAgentId =
    VALORANT_AGENT_IDS[Math.floor(Math.random() * VALORANT_AGENT_IDS.length)];
  roster.setActiveAgent(currentAgentId);

  const setAgent = (requested: ValorantAgentId | 'random'): ValorantAgentId => {
    let nextAgent: ValorantAgentId;
    if (requested === 'random') {
      const others = VALORANT_AGENT_IDS.filter((id) => id !== currentAgentId);
      nextAgent = others[Math.floor(Math.random() * others.length)] ?? 'jett';
    } else {
      nextAgent = requested;
    }
    currentAgentId = nextAgent;
    roster.setActiveAgent(nextAgent);
    return nextAgent;
  };

  const tracers: TracerEffect[] = [];
  const sparks: SparkEffect[] = [];
  const tracerGeo = new THREE.CylinderGeometry(0.008, 0.008, 1, 6);
  tracerGeo.rotateX(Math.PI / 2);
  const sparkGeo = new THREE.RingGeometry(0.055, 0.14, 16);

  const spawnTracer = (hitPoint: THREE.Vector3, isHead: boolean) => {
    const now = performance.now();
    recoilOffsetZ = 0.062;
    recoilPitch = 0.068;
    flashUntilMs = now + 55;
    muzzleFlash.rotation.z = Math.random() * Math.PI;
    muzzleFlash.visible = true;

    _vStart.set(0.21, -0.17, -0.62).applyMatrix4(camera.matrixWorld);
    _vEnd.copy(hitPoint);
    const len = _vStart.distanceTo(_vEnd);

    const mat = new THREE.MeshBasicMaterial({
      color: isHead ? 0xFF4655 : 0xFBBF24,
      transparent: true,
      opacity: 0.92,
    });
    const tracer = new THREE.Mesh(tracerGeo, mat);
    _vMid.addVectors(_vStart, _vEnd).multiplyScalar(0.5);
    tracer.position.copy(_vMid);
    tracer.scale.set(1, 1, Math.max(0.1, len));
    tracer.lookAt(_vEnd);
    scene.add(tracer);
    tracers.push({ mesh: tracer, expiresAt: now + 90 });

    const sparkMat = new THREE.MeshBasicMaterial({
      color: isHead ? 0xFF4655 : 0xF59E0B,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.95,
    });
    const spark = new THREE.Mesh(sparkGeo, sparkMat);
    _vDir.subVectors(camera.position, hitPoint).normalize().multiplyScalar(0.04);
    spark.position.copy(hitPoint).add(_vDir);
    spark.lookAt(camera.position);
    scene.add(spark);
    sparks.push({ mesh: spark, createdAt: now, expiresAt: now + 240 });
  };

  const updateEffects = (nowMs: number, dtSec: number, botVx = 0, botVz = 0) => {
    recoilOffsetZ = THREE.MathUtils.damp(recoilOffsetZ, 0, 19, dtSec);
    recoilPitch = THREE.MathUtils.damp(recoilPitch, 0, 19, dtSec);
    viewmodel.position.z = -0.44 + recoilOffsetZ;
    viewmodel.rotation.x = 0.02 + recoilPitch;
    if (muzzleFlash.visible && nowMs >= flashUntilMs) {
      muzzleFlash.visible = false;
    }

    for (let i = tracers.length - 1; i >= 0; i--) {
      if (nowMs >= tracers[i].expiresAt) {
        scene.remove(tracers[i].mesh);
        (tracers[i].mesh.material as THREE.Material).dispose();
        tracers.splice(i, 1);
      }
    }
    for (let i = sparks.length - 1; i >= 0; i--) {
      const sp = sparks[i];
      if (nowMs >= sp.expiresAt) {
        scene.remove(sp.mesh);
        (sp.mesh.material as THREE.Material).dispose();
        sparks.splice(i, 1);
      } else {
        const t = (nowMs - sp.createdAt) / (sp.expiresAt - sp.createdAt);
        const s = 1 + t * 1.4;
        sp.mesh.scale.set(s, s, 1);
        (sp.mesh.material as THREE.MeshBasicMaterial).opacity = 1 - t;
      }
    }

    if (roster.botGroup.visible) {
      _vDir.subVectors(camera.position, roster.botGroup.position);
      roster.botGroup.rotation.y = Math.atan2(_vDir.x, _vDir.z);
      roster.updateAnimation(dtSec, botVx, botVz, nowMs);
    }
  };

  const resize = (newWidth: number, newHeight: number) => {
    const safeW = Math.max(1, newWidth);
    const safeH = Math.max(1, newHeight);
    const newAspect = safeW / safeH;
    camera.aspect = newAspect;
    camera.fov = computeVerticalFovForValorant(newAspect);
    camera.updateProjectionMatrix();
    renderer.setSize(safeW, safeH, false);
  };

  if (!isSoftwareGl) {
    renderer.compile(scene, camera);
  }

  const dispose = () => {
    for (const tr of tracers) {
      scene.remove(tr.mesh);
      (tr.mesh.material as THREE.Material).dispose();
    }
    for (const sp of sparks) {
      scene.remove(sp.mesh);
      (sp.mesh.material as THREE.Material).dispose();
    }
    tracerGeo.dispose();
    sparkGeo.dispose();

    if (activeMap) {
      disposeMapResources(activeMap, scene);
      activeMap = null;
    }

    scene.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh;
        mesh.geometry?.dispose();
        if (Array.isArray(mesh.material)) {
          mesh.material.forEach((m) => m.dispose());
        } else {
          mesh.material?.dispose();
        }
      }
    });

    envTarget.dispose();
    renderer.dispose();
    if (renderer.domElement.parentNode === mountEl) {
      mountEl.removeChild(renderer.domElement);
    }
  };

  return {
    renderer,
    scene,
    camera,
    botGroup: roster.botGroup,
    hitboxes: roster.hitboxes,
    obstacles,
    obstacleBoxes,
    isSoftwareGl,
    setMap,
    setAgent,
    getCurrentMapId: () => currentMapId,
    getCurrentAgentId: () => currentAgentId,
    setEnemyHighlight: roster.setEnemyHighlight,
    triggerAgentSpawnSettle: roster.triggerSpawnSettle,
    triggerAgentFlinch: roster.triggerHitFlinch,
    resize,
    spawnTracer,
    updateEffects,
    render: () => renderer.render(scene, camera),
    dispose,
  };
}
