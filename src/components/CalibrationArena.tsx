import React, { useCallback, useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import {
  Crosshair,
  Maximize2,
  Minimize2,
  Play,
  RotateCcw,
  Volume2,
  VolumeX,
  ArrowRight,
  ExternalLink,
  Shuffle,
} from 'lucide-react';
import {
  computeCmPer360,
  computeEdpi,
  DrillMode,
  DrillResult,
  DrillTelemetrySummary,
  EngagementTrace,
  PlayerProfile,
  ShotSample,
  TrajectoryPoint,
} from '../types/sensitivity';
import { generateId } from '../utils/profileStorage';
import {
  BOT_HEAD_Y,
  createValorantRangeScene,
  EYE_HEIGHT_M,
  RangeSceneHandle,
  VALORANT_AGENT_IDS,
  VALORANT_AGENT_META,
  VALORANT_HFOV_DEG,
  VALORANT_MAP_IDS,
  VALORANT_MAP_META,
  ValorantAgentId,
  ValorantMapId,
} from '../three/ValorantRangeScene';
import { playShotSound } from '../utils/soundFx';
import { CrosshairSvg } from './CrosshairSvg';

interface CalibrationArenaProps {
  profile: PlayerProfile;
  onSaveDrill: (result: DrillResult) => void;
  onGoToAnalysis: () => void;
}

interface AngularSample {
  yaw: number;
  pitch: number;
  targetX: number;
  targetZ: number;
  t: number;
}

function computeHeadOffsets(yaw: number, pitch: number, targetX: number, targetZ: number) {
  const targetYaw = Math.atan2(-targetX, -targetZ);
  const horizDist = Math.hypot(targetX, targetZ);
  const targetPitch = Math.atan2(BOT_HEAD_Y - EYE_HEIGHT_M, horizDist);
  const dyawRad = Math.atan2(Math.sin(targetYaw - yaw), Math.cos(targetYaw - yaw));
  const dpitchRad = pitch - targetPitch;
  const distM = Math.hypot(horizDist, BOT_HEAD_Y - EYE_HEIGHT_M);
  const angRad = Math.hypot(dyawRad, dpitchRad);
  return {
    yawOffsetDeg: Math.round(dyawRad * (180 / Math.PI) * 100) / 100,
    pitchOffsetDeg: Math.round(dpitchRad * (180 / Math.PI) * 100) / 100,
    distanceM: Math.round(distM * 10) / 10,
    headDistCm: Math.round(distM * Math.tan(Math.min(1.2, angRad)) * 100 * 10) / 10,
  };
}

const VALORANT_YAW_DEG_PER_COUNT = 0.07;
const TOTAL_TARGETS_FIXED = 18;
const STRAFE_DURATION_MS = 25000;

const _raycaster = new THREE.Raycaster();
const _visRaycaster = new THREE.Raycaster();
const _screenCenter = new THREE.Vector2(0, 0);
const _missPoint = new THREE.Vector3();
const _camDir = new THREE.Vector3();
const _headWorld = new THREE.Vector3();
const _eyePos = new THREE.Vector3(0, EYE_HEIGHT_M, 0);
const _probePos = new THREE.Vector3();
const _probeDir = new THREE.Vector3();
const _testPoint = new THREE.Vector3();

const DRILL_META: Record<
  DrillMode,
  { label: string; summary: string }
> = {
  micro_headshot: {
    label: 'Micro-Headshots (10–18m)',
    summary:
      '18 bots dans un cône frontal (±18°) à hauteur de tête réelle pour calibrer vos micro-ajustements.',
  },
  strafe_duel: {
    label: 'Duel Strafe (16m)',
    summary:
      '25 secondes sur bot mobile avec counter-strafes rapides façon duel Vandal.',
  },
  wide_flick: {
    label: 'Flicks Larges (10–20m)',
    summary:
      '18 bots alternant gauche/droite jusqu’à ±44° pour mesurer votre vitesse de flick et votre freinage.',
  },
};

export const CalibrationArena: React.FC<CalibrationArenaProps> = ({
  profile,
  onSaveDrill,
  onGoToAnalysis,
}) => {
  const [mode, setMode] = useState<DrillMode>('micro_headshot');
  const [selectedMap, setSelectedMap] = useState<ValorantMapId | 'random'>('random');
  const [selectedAgent, setSelectedAgent] = useState<ValorantAgentId | 'random'>('random');
  const [activeMapId, setActiveMapId] = useState<ValorantMapId>('ascent');
  const [activeAgentId, setActiveAgentId] = useState<ValorantAgentId>('jett');
  const [adaptivePreview, setAdaptivePreview] = useState(false);
  const [muted, setMuted] = useState(false);
  const [isTheaterFullscreen, setIsTheaterFullscreen] = useState(false);
  const [isPointerLocked, setIsPointerLocked] = useState(false);
  const [pointerLockBlocked, setPointerLockBlocked] = useState(false);
  const [phase, setPhase] = useState<'idle' | 'paused' | 'running' | 'done'>('idle');
  const [lastResult, setLastResult] = useState<DrillResult | null>(null);
  const [hitBanner, setHitBanner] = useState<{ label: string; color: string } | null>(null);

  const [hud, setHud] = useState({
    hits: 0,
    headshots: 0,
    shots: 0,
    avgMs: 0,
    progressLabel: 'Prêt',
  });

  const stageRef = useRef<HTMLDivElement | null>(null);
  const mountRef = useRef<HTMLDivElement | null>(null);
  const sceneRef = useRef<RangeSceneHandle | null>(null);

  const profileRef = useRef(profile);
  profileRef.current = profile;
  const modeRef = useRef(mode);
  modeRef.current = mode;
  const selectedAgentRef = useRef(selectedAgent);
  selectedAgentRef.current = selectedAgent;
  const adaptiveRef = useRef(adaptivePreview);
  adaptiveRef.current = adaptivePreview;
  const mutedRef = useRef(muted);
  mutedRef.current = muted;
  const onSaveDrillRef = useRef(onSaveDrill);
  onSaveDrillRef.current = onSaveDrill;

  const simRef = useRef<{
    active: boolean;
    startedAt: number;
    targetSpawnTime: number;
    yaw: number;
    pitch: number;
    startYaw: number;
    startPitch: number;
    targetX: number;
    targetZ: number;
    currentAgentName: string;
    currentMapName: string;
    strafeVx: number;
    strafeNextSwitch: number;
    strafePauseUntil: number;
    wideSide: -1 | 1;
    shots: number;
    hits: number;
    headshots: number;
    reactionTimes: number[];
    overshoots: number;
    undershoots: number;
    jitterSamples: number[];
    trail: AngularSample[];
    currentShots: ShotSample[];
    allShotSamples: ShotSample[];
    engagements: EngagementTrace[];
    isDraggingFallback: boolean;
  }>({
    active: false,
    startedAt: 0,
    targetSpawnTime: 0,
    yaw: 0,
    pitch: 0,
    startYaw: 0,
    startPitch: 0,
    targetX: 0,
    targetZ: -18,
    currentAgentName: 'Jett',
    currentMapName: 'Ascent',
    strafeVx: 3.4,
    strafeNextSwitch: 0,
    strafePauseUntil: 0,
    wideSide: 1,
    shots: 0,
    hits: 0,
    headshots: 0,
    reactionTimes: [],
    overshoots: 0,
    undershoots: 0,
    jitterSamples: [],
    trail: [],
    currentShots: [],
    allShotSamples: [],
    engagements: [],
    isDraggingFallback: false,
  });

  const isCandidateVisibleAndClear = useCallback(
    (x: number, z: number, handle: RangeSceneHandle): boolean => {
      if (Math.abs(x) > 9.6 || z > -8.8 || z < -27.2) return false;
      _testPoint.set(x, 1.0, z);
      for (let i = 0; i < handle.obstacleBoxes.length; i++) {
        if (handle.obstacleBoxes[i].containsPoint(_testPoint)) {
          return false;
        }
      }

      const dist = Math.hypot(x, z);
      if (dist < 4) return false;
      const px = -z / dist;
      const pz = x / dist;

      const probes: Array<[number, number, number, boolean]> = [
        [x, BOT_HEAD_Y, z, true],
        [x - px * 0.085, BOT_HEAD_Y, z - pz * 0.085, true],
        [x + px * 0.085, BOT_HEAD_Y, z + pz * 0.085, true],
        [x - px * 0.2, 1.25, z - pz * 0.2, false],
        [x + px * 0.2, 1.25, z + pz * 0.2, false],
      ];

      let headVisible = 0;
      let totalVisible = 0;

      for (const [tx, ty, tz, isHead] of probes) {
        _probePos.set(tx, ty, tz);
        _probeDir.subVectors(_probePos, _eyePos);
        const probeDist = _probeDir.length();
        if (probeDist <= 0.1) continue;
        _probeDir.divideScalar(probeDist);

        _visRaycaster.set(_eyePos, _probeDir);
        _visRaycaster.near = 0.05;
        _visRaycaster.far = probeDist - 0.05;
        const hits = _visRaycaster.intersectObjects(handle.obstacles, false);
        if (hits.length === 0) {
          totalVisible += 1;
          if (isHead) headVisible += 1;
        }
      }

      return headVisible >= 1 && totalVisible >= 2;
    },
    []
  );

  const spawnBotTarget = useCallback(
    (selectedMode: DrillMode) => {
      const handle = sceneRef.current;
      const sim = simRef.current;
      if (!handle) return;

      let x = 0;
      let z = -14.5;
      let found = false;
      const now = performance.now();

      if (selectedMode === 'micro_headshot') {
        const clampedCenterYaw = Math.max(-0.45, Math.min(0.45, sim.yaw));
        for (let attempt = 0; attempt < 30; attempt++) {
          const dist = 10.5 + Math.random() * 7.5;
          const relDeg = (Math.random() - 0.5) * 32;
          const targetYaw = clampedCenterYaw + (relDeg * Math.PI) / 180;
          const cx = -Math.sin(targetYaw) * dist;
          const cz = -Math.cos(targetYaw) * dist;
          const angularFromViewDeg =
            Math.abs(
              Math.atan2(Math.sin(targetYaw - sim.yaw), Math.cos(targetYaw - sim.yaw))
            ) *
            (180 / Math.PI);

          if (angularFromViewDeg <= 40 && isCandidateVisibleAndClear(cx, cz, handle)) {
            x = cx;
            z = cz;
            found = true;
            break;
          }
        }
      } else if (selectedMode === 'wide_flick') {
        sim.wideSide = sim.wideSide === 1 ? -1 : 1;
        // Max half horizontal FOV is 51.5 deg (103/2). Keep target <= 44 deg from current camera yaw
        // so at least a clear portion of the target stays visible inside the 16:9 viewport.
        for (let attempt = 0; attempt < 40; attempt++) {
          const side = attempt < 24 ? sim.wideSide : -sim.wideSide;
          const flickDeg = attempt < 30 ? 26 + Math.random() * 17 : 18 + Math.random() * 14;
          const targetYaw = sim.yaw + side * ((flickDeg * Math.PI) / 180);
          const dist = 10.0 + Math.random() * 9.5;
          const cx = -Math.sin(targetYaw) * dist;
          const cz = -Math.cos(targetYaw) * dist;

          const relDeg =
            Math.abs(
              Math.atan2(Math.sin(targetYaw - sim.yaw), Math.cos(targetYaw - sim.yaw))
            ) *
            (180 / Math.PI);

          if (relDeg <= 44.5 && isCandidateVisibleAndClear(cx, cz, handle)) {
            x = cx;
            z = cz;
            found = true;
            break;
          }
        }
      } else {
        for (let attempt = 0; attempt < 15; attempt++) {
          const cx = (Math.random() - 0.5) * 7.2;
          const cz = -16.5;
          if (isCandidateVisibleAndClear(cx, cz, handle)) {
            x = cx;
            z = cz;
            found = true;
            break;
          }
        }
        sim.strafeVx = (Math.random() > 0.5 ? 1 : -1) * 4.0;
        sim.strafeNextSwitch = now + 520 + Math.random() * 650;
        sim.strafePauseUntil = 0;
      }

      if (!found) {
        // Safe visible fallback inside courtyard and inside player's current field of view
        const fallbackYaw = Math.max(-0.5, Math.min(0.5, sim.yaw));
        x = Math.max(-7.8, Math.min(7.8, -Math.sin(fallbackYaw) * 14.5));
        z = -14.5;
      }

      const nextAgent = handle.setAgent(selectedAgentRef.current);
      setActiveAgentId(nextAgent);
      sim.targetX = x;
      sim.targetZ = z;
      sim.targetSpawnTime = now;
      sim.startYaw = sim.yaw;
      sim.startPitch = sim.pitch;
      sim.currentAgentName = VALORANT_AGENT_META[nextAgent].name;
      sim.currentMapName = VALORANT_MAP_META[handle.getCurrentMapId()].name;
      sim.currentShots = [];
      sim.trail = [{ yaw: sim.yaw, pitch: sim.pitch, targetX: x, targetZ: z, t: now }];

      handle.botGroup.position.set(x, 0, z);
      handle.botGroup.visible = true;
      handle.triggerAgentSpawnSettle();
    },
    [isCandidateVisibleAndClear]
  );

  const finishDrill = useCallback(() => {
    const sim = simRef.current;
    const handle = sceneRef.current;
    sim.active = false;
    if (handle) {
      handle.botGroup.visible = false;
    }
    if (document.pointerLockElement) {
      document.exitPointerLock();
    }

    const totalShots = Math.max(sim.shots, 1);
    const totalHits = Math.max(sim.hits, 1);
    const accuracyPct = Math.round((sim.hits / totalShots) * 100);
    const headshotPct = sim.hits > 0 ? Math.round((sim.headshots / sim.hits) * 100) : 0;
    const avgTimeMs =
      sim.reactionTimes.length > 0
        ? Math.round(
            sim.reactionTimes.reduce((acc, v) => acc + v, 0) / sim.reactionTimes.length
          )
        : 0;
    const overshootPct = Math.round((sim.overshoots / totalHits) * 100);
    const undershootPct = Math.round((sim.undershoots / totalHits) * 100);
    const jitterPx =
      sim.jitterSamples.length > 0
        ? Math.round(
            (sim.jitterSamples.reduce((a, b) => a + b, 0) / sim.jitterSamples.length) * 10
          ) / 10
        : 0;

    const avg = (arr: number[]) =>
      arr.length > 0 ? arr.reduce((a, b) => a + b, 0) / arr.length : 0;

    const engs = sim.engagements;
    const shotsAll = sim.allShotSamples;
    const telemetrySummary: DrillTelemetrySummary = {
      avgPreSpawnErrorDeg: Math.round(avg(engs.map((e) => e.requiredFlickDeg)) * 100) / 100,
      avgPreSpawnPitchBiasDeg:
        Math.round(avg(engs.map((e) => e.preSpawnPitchOffsetDeg)) * 100) / 100,
      avgReactionLatencyMs: Math.round(avg(engs.map((e) => e.reactionLatencyMs))),
      avgFirstShotMs: Math.round(avg(engs.map((e) => e.firstShotMs))),
      avgMicroCorrectionMs: Math.round(
        avg(engs.map((e) => Math.max(0, e.timeToKillMs - e.firstShotMs)))
      ),
      avgShotYawBiasDeg: Math.round(avg(shotsAll.map((s) => s.yawOffsetDeg)) * 100) / 100,
      avgShotPitchBiasDeg: Math.round(avg(shotsAll.map((s) => s.pitchOffsetDeg)) * 100) / 100,
      avgHeadDistCm: Math.round(avg(shotsAll.map((s) => s.headDistCm)) * 10) / 10,
      avgPathEfficiencyPct: Math.round(avg(engs.map((e) => e.pathEfficiencyPct))),
      avgPeakSpeedDegPerSec: Math.round(avg(engs.map((e) => e.peakSpeedDegPerSec))),
      avgOvershootDeg: Math.round(avg(engs.map((e) => e.overshootDeg)) * 100) / 100,
      shotBreakdown: {
        head: shotsAll.filter((s) => s.result === 'head').length,
        body: shotsAll.filter((s) => s.result === 'body').length,
        cover: shotsAll.filter((s) => s.result === 'cover').length,
        miss: shotsAll.filter((s) => s.result === 'miss').length,
      },
    };

    const p = profileRef.current;
    const result: DrillResult = {
      id: generateId(),
      timestamp: new Date().toISOString(),
      mode: modeRef.current,
      modeLabel: DRILL_META[modeRef.current].label,
      accuracyPct,
      headshotPct,
      avgTimeMs,
      overshootPct,
      undershootPct,
      jitterPx,
      targetsHit: sim.hits,
      totalShots: sim.shots,
      adaptivePreview: adaptiveRef.current,
      dpiAtTest: p.dpi,
      sensAtTest: p.valorantSens,
      mapId: handle?.getCurrentMapId(),
      telemetrySummary,
      engagements: engs.slice(0, 18),
    };

    setLastResult(result);
    setPhase('done');
    onSaveDrillRef.current(result);
  }, []);

  const requestLockAndStart = useCallback(
    async (withFullscreen: boolean) => {
      const stage = stageRef.current;
      const handle = sceneRef.current;
      if (!stage || !handle) return;

      if (withFullscreen) {
        setIsTheaterFullscreen(true);
        if (!document.fullscreenElement && stage.requestFullscreen) {
          stage.requestFullscreen().catch(() => {
            // Iframe may disallow native fullscreen; theater CSS overlay still gives full 16:9 viewport
          });
        }
      }

      const canvas = handle.renderer.domElement;
      try {
        // Request unadjustedMovement (Raw Input) when supported
        const req = canvas.requestPointerLock as (opts?: {
          unadjustedMovement?: boolean;
        }) => Promise<void> | void;
        const maybePromise = req.call(canvas, { unadjustedMovement: true });
        if (maybePromise && typeof (maybePromise as Promise<void>).catch === 'function') {
          await (maybePromise as Promise<void>).catch(() => {
            try {
              const fallbackPromise = canvas.requestPointerLock() as unknown as Promise<void> | void;
              if (fallbackPromise && typeof fallbackPromise.catch === 'function') {
                return fallbackPromise.catch(() => {
                  setPointerLockBlocked(true);
                });
              }
            } catch {
              setPointerLockBlocked(true);
            }
          });
        }
        setPointerLockBlocked(false);
      } catch {
        setPointerLockBlocked(true);
      }
    },
    []
  );

  const startNewSession = useCallback(
    (withFullscreen: boolean) => {
      const sim = simRef.current;
      sim.active = true;
      sim.startedAt = performance.now();
      sim.yaw = 0;
      sim.pitch = -0.005;
      sim.shots = 0;
      sim.hits = 0;
      sim.headshots = 0;
      sim.reactionTimes = [];
      sim.overshoots = 0;
      sim.undershoots = 0;
      sim.jitterSamples = [];
      sim.trail = [];
      sim.currentShots = [];
      sim.allShotSamples = [];
      sim.engagements = [];

      if (sceneRef.current) {
        const nextMap = sceneRef.current.setMap(selectedMap);
        setActiveMapId(nextMap);
        sceneRef.current.camera.rotation.set(sim.pitch, sim.yaw, 0, 'YXZ');
      }

      setLastResult(null);
      setHitBanner(null);
      setPhase('running');
      setHud({
        hits: 0,
        headshots: 0,
        shots: 0,
        avgMs: 0,
        progressLabel:
          modeRef.current === 'strafe_duel'
            ? '25.0 s'
            : `0 / ${TOTAL_TARGETS_FIXED}`,
      });

      spawnBotTarget(modeRef.current);
      void requestLockAndStart(withFullscreen);
    },
    [requestLockAndStart, selectedMap, spawnBotTarget]
  );

  const evaluateAngularApproach = (targetX: number, targetZ: number, trail: AngularSample[]) => {
    const buildTrajectory = (): TrajectoryPoint[] => {
      const targetCount = Math.min(16, trail.length);
      const pts: TrajectoryPoint[] = [];
      for (let k = 0; k < targetCount; k++) {
        const idx =
          targetCount === 1 ? 0 : Math.round((k / (targetCount - 1)) * (trail.length - 1));
        const pt = trail[idx];
        const prevPt = idx > 0 ? trail[idx - 1] : pt;
        const dtS = Math.max(0.002, (pt.t - prevPt.t) / 1000);
        const spd =
          idx === 0
            ? 0
            : Math.round(
                (Math.hypot(pt.yaw - prevPt.yaw, pt.pitch - prevPt.pitch) * (180 / Math.PI)) / dtS
              );
        const offs = computeHeadOffsets(pt.yaw, pt.pitch, pt.targetX, pt.targetZ);
        pts.push({
          tMs: Math.max(0, Math.round(pt.t - simRef.current.targetSpawnTime)),
          errYawDeg: offs.yawOffsetDeg,
          errPitchDeg: offs.pitchOffsetDeg,
          speedDegPerSec: spd,
        });
      }
      return pts;
    };

    if (trail.length < 4) {
      return {
        overshoot: false,
        undershoot: false,
        jitterPx: 0,
        overshootDeg: 0,
        undershootStopDeg: 0,
        peakSpeedDegPerSec: 0,
        reactionLatencyMs: 0,
        pathEfficiencyPct: 100,
        trajectory: buildTrajectory(),
      };
    }

    // Target head azimuth (yaw) and elevation (pitch) from player eye position (0, EYE_HEIGHT_M, 0)
    const targetYaw = Math.atan2(-targetX, -targetZ);
    const horizDist = Math.hypot(targetX, targetZ);
    const targetPitch = Math.atan2(BOT_HEAD_Y - EYE_HEIGHT_M, horizDist);

    const start = trail[0];
    const dyaw = targetYaw - start.yaw;
    const dpitch = targetPitch - start.pitch;
    const angDistRad = Math.hypot(dyaw, dpitch);
    if (angDistRad < 0.025) {
      return {
        overshoot: false,
        undershoot: false,
        jitterPx: 0,
        overshootDeg: 0,
        undershootStopDeg: 0,
        peakSpeedDegPerSec: 0,
        reactionLatencyMs: 0,
        pathEfficiencyPct: 100,
        trajectory: buildTrajectory(),
      };
    }

    const ux = dyaw / angDistRad;
    const uy = dpitch / angDistRad;

    let maxProj = 0;
    let pausedShort = false;
    let peakSpeedDegPerSec = 0;
    let reactionLatencyMs = 0;
    let undershootStopDeg = 0;
    let actualPathDeg = 0;
    const perpDegSamples: number[] = [];
    const now = performance.now();

    for (let i = 1; i < trail.length; i++) {
      const p = trail[i];
      const prev = trail[i - 1];
      const rx = p.yaw - start.yaw;
      const ry = p.pitch - start.pitch;
      const proj = rx * ux + ry * uy;
      if (proj > maxProj) maxProj = proj;

      const stepDeg = Math.hypot(p.yaw - prev.yaw, p.pitch - prev.pitch) * (180 / Math.PI);
      actualPathDeg += stepDeg;
      const dtSec = Math.max(0.001, (p.t - prev.t) / 1000);
      const speedDegPerSec = stepDeg / dtSec;
      if (speedDegPerSec > peakSpeedDegPerSec) peakSpeedDegPerSec = speedDegPerSec;
      if (reactionLatencyMs === 0 && speedDegPerSec > 12) {
        reactionLatencyMs = Math.max(0, Math.round(p.t - simRef.current.targetSpawnTime));
      }

      const remainingDeg = (angDistRad - proj) * (180 / Math.PI);
      if (
        i > 3 &&
        i < trail.length - 2 &&
        proj > angDistRad * 0.4 &&
        remainingDeg > 1.2 &&
        speedDegPerSec < 18
      ) {
        pausedShort = true;
        if (remainingDeg > undershootStopDeg) undershootStopDeg = remainingDeg;
      }

      if (p.t >= now - 160) {
        const perpRad = Math.abs(rx * -uy + ry * ux);
        perpDegSamples.push(perpRad * (180 / Math.PI));
      }
    }

    const overshootDeg = Math.max(0, (maxProj - angDistRad) * (180 / Math.PI));
    const overshoot = overshootDeg > 1.05;
    const undershoot = !overshoot && pausedShort;
    const straightDeg = angDistRad * (180 / Math.PI);
    const pathEfficiencyPct =
      actualPathDeg > 0.05 ? Math.min(100, Math.round((straightDeg / actualPathDeg) * 100)) : 100;

    const avgPerpDeg =
      perpDegSamples.length > 0
        ? perpDegSamples.reduce((a, b) => a + b, 0) / perpDegSamples.length
        : 0;
    const jitterPx = Math.round(avgPerpDeg * (1920 / VALORANT_HFOV_DEG) * 10) / 10;

    return {
      overshoot,
      undershoot,
      jitterPx,
      overshootDeg: Math.round(overshootDeg * 100) / 100,
      undershootStopDeg: Math.round(undershootStopDeg * 100) / 100,
      peakSpeedDegPerSec: Math.round(peakSpeedDegPerSec),
      reactionLatencyMs,
      pathEfficiencyPct,
      trajectory: buildTrajectory(),
    };
  };

  const fireShot = useCallback(() => {
    const sim = simRef.current;
    const handle = sceneRef.current;
    if (!sim.active || !handle || !handle.botGroup.visible) return;

    sim.shots += 1;
    const now = performance.now();
    const tMs = Math.max(0, Math.round(now - sim.targetSpawnTime));
    const shotOffs = computeHeadOffsets(sim.yaw, sim.pitch, sim.targetX, sim.targetZ);

    handle.camera.updateMatrixWorld();
    _raycaster.setFromCamera(_screenCenter, handle.camera);
    const intersects = _raycaster.intersectObjects(
      [...handle.hitboxes, ...handle.obstacles],
      false
    );

    if (intersects.length > 0 && intersects[0].object.userData.hitZone) {
      const hit = intersects[0];
      const zone = hit.object.userData.hitZone === 'head' ? 'head' : 'body';
      const reaction = tMs;

      const shotSample: ShotSample = {
        tMs,
        result: zone,
        yawOffsetDeg: shotOffs.yawOffsetDeg,
        pitchOffsetDeg: shotOffs.pitchOffsetDeg,
        headDistCm: shotOffs.headDistCm,
      };
      sim.currentShots.push(shotSample);
      sim.allShotSamples.push(shotSample);

      const approach = evaluateAngularApproach(sim.targetX, sim.targetZ, sim.trail);
      const preOffs = computeHeadOffsets(sim.startYaw, sim.startPitch, sim.targetX, sim.targetZ);

      const trace: EngagementTrace = {
        index: sim.hits + 1,
        agentName: sim.currentAgentName,
        mapName: sim.currentMapName,
        distanceM: preOffs.distanceM,
        preSpawnYawOffsetDeg: preOffs.yawOffsetDeg,
        preSpawnPitchOffsetDeg: preOffs.pitchOffsetDeg,
        requiredFlickDeg:
          Math.round(Math.hypot(preOffs.yawOffsetDeg, preOffs.pitchOffsetDeg) * 100) / 100,
        reactionLatencyMs: approach.reactionLatencyMs || Math.round(reaction * 0.5),
        firstShotMs: sim.currentShots[0]?.tMs ?? reaction,
        timeToKillMs: reaction,
        killZone: zone,
        peakSpeedDegPerSec: approach.peakSpeedDegPerSec,
        overshootDeg: approach.overshootDeg,
        undershootStopDeg: approach.undershootStopDeg,
        pathEfficiencyPct: approach.pathEfficiencyPct,
        shots: [...sim.currentShots],
        trajectory: approach.trajectory,
      };
      sim.engagements.push(trace);

      sim.hits += 1;
      if (zone === 'head') sim.headshots += 1;
      sim.reactionTimes.push(reaction);
      if (approach.overshoot) sim.overshoots += 1;
      if (approach.undershoot) sim.undershoots += 1;
      sim.jitterSamples.push(approach.jitterPx);

      handle.spawnTracer(hit.point, zone === 'head');
      playShotSound(zone, mutedRef.current);

      setHitBanner({
        label: zone === 'head' ? `HEADSHOT · ${reaction} ms` : `CORPS · ${reaction} ms`,
        color: zone === 'head' ? '#FF4655' : '#F59E0B',
      });

      if (modeRef.current !== 'strafe_duel' && sim.hits >= TOTAL_TARGETS_FIXED) {
        finishDrill();
        return;
      }

      spawnBotTarget(modeRef.current);
    } else if (intersects.length > 0) {
      const shotSample: ShotSample = {
        tMs,
        result: 'cover',
        yawOffsetDeg: shotOffs.yawOffsetDeg,
        pitchOffsetDeg: shotOffs.pitchOffsetDeg,
        headDistCm: shotOffs.headDistCm,
      };
      sim.currentShots.push(shotSample);
      sim.allShotSamples.push(shotSample);

      handle.spawnTracer(intersects[0].point, false);
      playShotSound('miss', mutedRef.current);
      setHitBanner({ label: 'COUVERT', color: '#94A3B8' });
    } else {
      const shotSample: ShotSample = {
        tMs,
        result: 'miss',
        yawOffsetDeg: shotOffs.yawOffsetDeg,
        pitchOffsetDeg: shotOffs.pitchOffsetDeg,
        headDistCm: shotOffs.headDistCm,
      };
      sim.currentShots.push(shotSample);
      sim.allShotSamples.push(shotSample);

      _raycaster.ray.at(32, _missPoint);
      handle.spawnTracer(_missPoint, false);
      playShotSound('miss', mutedRef.current);
      setHitBanner({ label: 'MANQUÉ', color: '#94A3B8' });
    }

    const avgMs =
      sim.reactionTimes.length > 0
        ? Math.round(sim.reactionTimes.reduce((a, b) => a + b, 0) / sim.reactionTimes.length)
        : 0;
    setHud((prev) => ({
      ...prev,
      hits: sim.hits,
      headshots: sim.headshots,
      shots: sim.shots,
      avgMs,
      progressLabel:
        modeRef.current === 'strafe_duel'
          ? prev.progressLabel
          : `${sim.hits} / ${TOTAL_TARGETS_FIXED}`,
    }));
  }, [finishDrill, spawnBotTarget]);

  // Mount Three.js scene once
  useEffect(() => {
    const mountEl = mountRef.current;
    if (!mountEl) return;

    const handle = createValorantRangeScene(mountEl);
    handle.setEnemyHighlight(profileRef.current.enemyHighlight);
    sceneRef.current = handle;
    setActiveMapId(handle.getCurrentMapId());
    setActiveAgentId(handle.getCurrentAgentId());

    const canvas = handle.renderer.domElement;
    const onContextLost = (ev: Event) => {
      ev.preventDefault();
    };
    canvas.addEventListener('webglcontextlost', onContextLost);

    const resizeObserver = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const { width, height } = entry.contentRect;
        if (width > 0 && height > 0) {
          handle.resize(width, height);
        }
      }
    });
    resizeObserver.observe(mountEl);

    let frameId = 0;
    let lastTime = performance.now();

    const afterDraw = (cb: () => void) => {
      const gl = handle.renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync?.(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      if (!sync) {
        frameId = window.setTimeout(cb, 80);
        return;
      }
      const poll = () => {
        const state = gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    };

    const tick = () => {
      const now = performance.now();
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      const sim = simRef.current;
      let liveBotVx = 0;

      if (sim.active && modeRef.current === 'strafe_duel' && handle.botGroup.visible) {
        const elapsed = now - sim.startedAt;
        const remaining = Math.max(0, (STRAFE_DURATION_MS - elapsed) / 1000);
        if (remaining <= 0) {
          finishDrill();
        } else {
          if (now >= sim.strafePauseUntil) {
            liveBotVx = sim.strafeVx;
            sim.targetX += sim.strafeVx * dt;
            if (sim.targetX < -5.2 || sim.targetX > 5.2) {
              sim.strafeVx *= -1;
              sim.targetX = Math.max(-5.2, Math.min(5.2, sim.targetX));
            }
            if (now >= sim.strafeNextSwitch) {
              sim.strafePauseUntil = now + 210;
              sim.strafeVx = (Math.random() > 0.5 ? 1 : -1) * (3.6 + Math.random() * 1.4);
              sim.strafeNextSwitch = now + 480 + Math.random() * 680;
            }
            handle.botGroup.position.set(sim.targetX, 0, sim.targetZ);
          }

          setHud((prev) => {
            const label = `${remaining.toFixed(1)} s`;
            return prev.progressLabel === label ? prev : { ...prev, progressLabel: label };
          });
        }
      }

      handle.camera.rotation.set(sim.pitch, sim.yaw, 0, 'YXZ');
      handle.updateEffects(now, dt, liveBotVx, 0);
      handle.render();

      if (handle.isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    };

    if (handle.isSoftwareGl) {
      afterDraw(tick);
    } else {
      frameId = requestAnimationFrame(tick);
    }

    return () => {
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      resizeObserver.disconnect();
      canvas.removeEventListener('webglcontextlost', onContextLost);
      handle.dispose();
      sceneRef.current = null;
    };
  }, [finishDrill]);

  // Sync enemy outline color with profile setting
  useEffect(() => {
    sceneRef.current?.setEnemyHighlight(profile.enemyHighlight);
  }, [profile.enemyHighlight]);

  // Global Pointer Lock, Fullscreen & Mouse Delta Listeners
  useEffect(() => {
    const applyMouseDelta = (dx: number, dy: number) => {
      const sim = simRef.current;
      const handle = sceneRef.current;
      if (!sim.active || !handle) return;

      let sens = profileRef.current.valorantSens;

      if (adaptiveRef.current && handle.botGroup.visible) {
        handle.camera.getWorldDirection(_camDir);
        _headWorld
          .set(sim.targetX, BOT_HEAD_Y, sim.targetZ)
          .sub(handle.camera.position)
          .normalize();
        const dot = Math.max(-1, Math.min(1, _camDir.dot(_headWorld)));
        const angleDeg = (Math.acos(dot) * 180) / Math.PI;
        if (angleDeg < 2.4) {
          sens = sens * (1 - profileRef.current.adaptiveDuelZonePct / 100);
        }
      }

      const degToRad = Math.PI / 180;
      sim.yaw -= dx * sens * VALORANT_YAW_DEG_PER_COUNT * degToRad;
      sim.pitch -= dy * sens * VALORANT_YAW_DEG_PER_COUNT * degToRad;
      sim.pitch = Math.max(-Math.PI * 0.46, Math.min(Math.PI * 0.46, sim.pitch));

      sim.trail.push({
        yaw: sim.yaw,
        pitch: sim.pitch,
        targetX: sim.targetX,
        targetZ: sim.targetZ,
        t: performance.now(),
      });
      if (sim.trail.length > 320) {
        sim.trail.shift();
      }
    };

    const onMouseMove = (e: MouseEvent) => {
      const handle = sceneRef.current;
      if (!handle) return;
      const locked = document.pointerLockElement === handle.renderer.domElement;
      if (locked) {
        applyMouseDelta(e.movementX, e.movementY);
      } else if (simRef.current.isDraggingFallback && simRef.current.active) {
        applyMouseDelta(e.movementX, e.movementY);
      }
    };

    const onMouseDown = (e: MouseEvent) => {
      if (e.button !== 0) return;
      const handle = sceneRef.current;
      if (!handle) return;
      const locked = document.pointerLockElement === handle.renderer.domElement;
      if (locked && simRef.current.active) {
        fireShot();
      } else if (simRef.current.active && e.target === handle.renderer.domElement) {
        simRef.current.isDraggingFallback = true;
      }
    };

    const onMouseUp = () => {
      if (simRef.current.isDraggingFallback && simRef.current.active) {
        simRef.current.isDraggingFallback = false;
        fireShot();
      }
    };

    const onPointerLockChange = () => {
      const handle = sceneRef.current;
      const locked = Boolean(handle && document.pointerLockElement === handle.renderer.domElement);
      setIsPointerLocked(locked);
      if (!locked && simRef.current.active && !pointerLockBlocked) {
        setPhase((prev) => (prev === 'running' ? 'paused' : prev));
      } else if (locked) {
        setPhase((prev) => (prev === 'paused' ? 'running' : prev));
      }
    };

    const onPointerLockError = () => {
      setPointerLockBlocked(true);
    };

    const onFullscreenChange = () => {
      if (!document.fullscreenElement) {
        setIsTheaterFullscreen(false);
      }
    };

    document.addEventListener('mousemove', onMouseMove);
    document.addEventListener('mousedown', onMouseDown);
    document.addEventListener('mouseup', onMouseUp);
    document.addEventListener('pointerlockchange', onPointerLockChange);
    document.addEventListener('pointerlockerror', onPointerLockError);
    document.addEventListener('fullscreenchange', onFullscreenChange);

    return () => {
      document.removeEventListener('mousemove', onMouseMove);
      document.removeEventListener('mousedown', onMouseDown);
      document.removeEventListener('mouseup', onMouseUp);
      document.removeEventListener('pointerlockchange', onPointerLockChange);
      document.removeEventListener('pointerlockerror', onPointerLockError);
      document.removeEventListener('fullscreenchange', onFullscreenChange);
    };
  }, [fireShot, pointerLockBlocked]);

  // Clear ephemeral hit banner
  useEffect(() => {
    if (!hitBanner) return;
    const t = window.setTimeout(() => setHitBanner(null), 550);
    return () => clearTimeout(t);
  }, [hitBanner]);

  const toggleTheaterFullscreen = () => {
    const stage = stageRef.current;
    if (isTheaterFullscreen) {
      setIsTheaterFullscreen(false);
      if (document.fullscreenElement) {
        document.exitFullscreen().catch(() => {});
      }
    } else if (stage) {
      setIsTheaterFullscreen(true);
      if (stage.requestFullscreen) {
        stage.requestFullscreen().catch(() => {});
      }
    }
  };

  const edpi = computeEdpi(profile.dpi, profile.valorantSens);
  const cm360 = computeCmPer360(profile.dpi, profile.valorantSens);

  return (
    <div className="mx-auto max-w-7xl px-6 py-8">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-slate-400">
            Stand de tir 3D · {profile.dpi} DPI × {profile.valorantSens.toFixed(3)} ({edpi} eDPI ·{' '}
            {cm360} cm/360°) · FOV {VALORANT_HFOV_DEG}°
          </p>
          <h1 className="mt-1 font-display text-2xl font-bold tracking-tight text-white sm:text-3xl">
            Arène 3D à sensibilité Valorant réelle (1:1)
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-1 rounded-lg border border-slate-800 bg-[#121824] p-1">
          {(Object.keys(DRILL_META) as DrillMode[]).map((m) => (
            <button
              key={m}
              type="button"
              disabled={phase === 'running'}
              onClick={() => {
                setMode(m);
                setPhase('idle');
                setLastResult(null);
              }}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                mode === m
                  ? 'bg-[#FF4655] text-white'
                  : 'text-slate-400 hover:text-white disabled:opacity-50'
              }`}
            >
              {DRILL_META[m].label}
            </button>
          ))}
        </div>
      </div>

      {/* Map & Agent Selector Bar */}
      <div className="mb-3 flex flex-col gap-2.5 rounded-xl border border-slate-800/80 bg-[#0F1520] px-4 py-3 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-slate-400">Map Valorant :</span>
            <button
              type="button"
              disabled={phase === 'running'}
              onClick={() => {
                setSelectedMap('random');
                if (sceneRef.current) {
                  setActiveMapId(sceneRef.current.setMap('random'));
                }
              }}
              className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 font-medium transition-colors whitespace-nowrap ${
                selectedMap === 'random'
                  ? 'bg-[#FF4655] text-white'
                  : 'border border-slate-800 bg-[#121824] text-slate-300 hover:text-white disabled:opacity-50'
              }`}
            >
              <Shuffle className="h-3 w-3" />
              Aléatoire
            </button>
            {VALORANT_MAP_IDS.map((mId) => (
              <button
                key={mId}
                type="button"
                disabled={phase === 'running'}
                onClick={() => {
                  setSelectedMap(mId);
                  if (sceneRef.current) {
                    setActiveMapId(sceneRef.current.setMap(mId));
                  }
                }}
                className={`rounded-md px-2.5 py-1 font-medium transition-colors whitespace-nowrap ${
                  selectedMap === mId
                    ? 'bg-[#FF4655] text-white'
                    : activeMapId === mId && selectedMap === 'random'
                      ? 'border border-[#FF4655]/50 bg-[#121824] text-white'
                      : 'border border-slate-800 bg-[#121824] text-slate-400 hover:text-white disabled:opacity-50'
                }`}
              >
                {VALORANT_MAP_META[mId].name}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-3 text-slate-400">
            <span>
              Map : <strong className="text-slate-200">{VALORANT_MAP_META[activeMapId].name}</strong>
            </span>
            <span>·</span>
            <span>
              Agent cible :{' '}
              <strong className="text-slate-200">{VALORANT_AGENT_META[activeAgentId].name}</strong>
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 border-t border-slate-800/70 pt-2">
          <span className="text-slate-400">Agent 3D :</span>
          <button
            type="button"
            disabled={phase === 'running'}
            onClick={() => {
              setSelectedAgent('random');
              if (sceneRef.current) {
                setActiveAgentId(sceneRef.current.setAgent('random'));
              }
            }}
            className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 font-medium transition-colors whitespace-nowrap ${
              selectedAgent === 'random'
                ? 'bg-[#FF4655] text-white'
                : 'border border-slate-800 bg-[#121824] text-slate-300 hover:text-white disabled:opacity-50'
            }`}
          >
            <Shuffle className="h-3 w-3" />
            Aléatoire
          </button>
          {VALORANT_AGENT_IDS.map((aId) => (
            <button
              key={aId}
              type="button"
              disabled={phase === 'running'}
              onClick={() => {
                setSelectedAgent(aId);
                if (sceneRef.current) {
                  setActiveAgentId(sceneRef.current.setAgent(aId));
                }
              }}
              className={`rounded-md px-2.5 py-1 font-medium transition-colors whitespace-nowrap ${
                selectedAgent === aId
                  ? 'bg-[#FF4655] text-white'
                  : activeAgentId === aId && selectedAgent === 'random'
                    ? 'border border-[#FF4655]/50 bg-[#121824] text-white'
                    : 'border border-slate-800 bg-[#121824] text-slate-400 hover:text-white disabled:opacity-50'
              }`}
            >
              {VALORANT_AGENT_META[aId].name}
            </button>
          ))}
        </div>
      </div>

      {/* Controls Bar */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-800 bg-[#121824] px-5 py-3.5">
        <div className="flex flex-wrap items-center gap-6 text-xs">
          <div>
            <span className="text-slate-400">Cibles : </span>
            <span className="font-mono font-semibold text-white tabular-nums">
              {hud.progressLabel}
            </span>
          </div>
          <div>
            <span className="text-slate-400">Précision : </span>
            <span className="font-mono font-semibold text-white tabular-nums">
              {hud.shots > 0 ? Math.round((hud.hits / hud.shots) * 100) : 0}%
            </span>
          </div>
          <div>
            <span className="text-slate-400">Headshots : </span>
            <span className="font-mono font-semibold text-[#FF4655] tabular-nums">
              {hud.hits > 0 ? Math.round((hud.headshots / hud.hits) * 100) : 0}%
            </span>
          </div>
          <div>
            <span className="text-slate-400">Temps moyen : </span>
            <span className="font-mono font-semibold text-white tabular-nums">
              {hud.avgMs} ms
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <label className="flex cursor-pointer items-center gap-2 text-xs text-slate-300">
            <input
              type="checkbox"
              checked={adaptivePreview}
              onChange={(e) => setAdaptivePreview(e.target.checked)}
              disabled={phase === 'running'}
              className="h-4 w-4 rounded border-slate-700 bg-[#0B0F17] accent-[#FF4655]"
            />
            <span>Courbe duel (-{profile.adaptiveDuelZonePct}% près de la tête)</span>
          </label>

          <button
            type="button"
            onClick={() => setMuted((m) => !m)}
            title={muted ? 'Activer le son' : 'Couper le son'}
            className="rounded-lg border border-slate-800 bg-[#0B0F17] p-2 text-slate-300 hover:border-slate-700 hover:text-white"
          >
            {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
          </button>

          <button
            type="button"
            onClick={toggleTheaterFullscreen}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-[#0B0F17] px-3 py-1.5 text-xs font-medium text-slate-200 hover:border-slate-600 hover:text-white whitespace-nowrap shrink-0"
          >
            <Maximize2 className="h-3.5 w-3.5" />
            Plein écran 16:9
          </button>

          <button
            type="button"
            onClick={() => startNewSession(true)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#FF4655] px-4 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[#E13847] whitespace-nowrap shrink-0"
          >
            <Play className="h-3.5 w-3.5" />
            Lancer (16:9)
          </button>
        </div>
      </div>

      {/* 3D Range Stage (supports both inline 16:9 and native/theater Fullscreen 1920x1080) */}
      <div
        ref={stageRef}
        className={
          isTheaterFullscreen
            ? 'fixed inset-0 z-50 flex items-center justify-center bg-[#05080E]'
            : 'relative overflow-hidden rounded-xl border border-slate-800 bg-[#05080E]'
        }
      >
        <div
          className={
            isTheaterFullscreen
              ? 'relative aspect-video w-full max-h-screen max-w-[177.78vh] overflow-hidden bg-[#0B101B]'
              : 'relative aspect-video w-full overflow-hidden bg-[#0B101B]'
          }
        >
          {/* Dedicated isolated WebGL mount container */}
          <div ref={mountRef} className="h-full w-full" />

          {/* Fixed Center Valorant Crosshair */}
          {(phase === 'running' || phase === 'paused') && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 flex items-center justify-center"
            >
              <CrosshairSvg settings={profile.crosshair} size={64} />
            </div>
          )}

          {/* Top In-Range Telemetry Overlay (no backdrop-blur over WebGL) */}
          {isTheaterFullscreen && (
            <div className="pointer-events-none absolute top-4 right-5 left-5 flex items-center justify-between gap-4">
              <div className="flex items-center gap-5 rounded-lg border border-slate-700/80 bg-[#0B0F17]/90 px-4 py-2 text-xs">
                <span className="font-mono font-semibold text-white tabular-nums">
                  {hud.progressLabel}
                </span>
                <span className="font-mono text-slate-300 tabular-nums">
                  Têtes {hud.hits > 0 ? Math.round((hud.headshots / hud.hits) * 100) : 0}%
                </span>
                <span className="font-mono text-slate-300 tabular-nums">{hud.avgMs} ms</span>
                <span className="font-mono text-slate-400 tabular-nums">
                  {VALORANT_MAP_META[activeMapId].name} · {VALORANT_AGENT_META[activeAgentId].name}{' '}
                  · {profile.dpi} DPI · {profile.valorantSens.toFixed(3)} · {cm360} cm/360°
                </span>
              </div>

              <div className="pointer-events-auto flex items-center gap-2">
                {phase === 'running' && (
                  <button
                    type="button"
                    onClick={finishDrill}
                    className="rounded-lg border border-slate-700 bg-[#0B0F17]/90 px-3 py-1.5 text-xs font-medium text-slate-200 hover:text-white"
                  >
                    Terminer
                  </button>
                )}
                <button
                  type="button"
                  onClick={toggleTheaterFullscreen}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-[#0B0F17]/90 px-3 py-1.5 text-xs font-medium text-slate-200 hover:text-white"
                >
                  <Minimize2 className="h-3.5 w-3.5" />
                  Quitter plein écran
                </button>
              </div>
            </div>
          )}

          {/* Floating Shot Feedback */}
          {hitBanner && phase === 'running' && (
            <div className="pointer-events-none absolute top-1/2 left-1/2 mt-6 -translate-x-1/2 font-mono text-xs font-semibold tracking-wide">
              <span style={{ color: hitBanner.color }}>{hitBanner.label}</span>
            </div>
          )}

          {/* Pointer Lock / Iframe Warning Banner */}
          {pointerLockBlocked && phase === 'running' && (
            <div className="absolute bottom-4 left-1/2 flex -translate-x-1/2 items-center gap-3 rounded-lg border border-amber-500/40 bg-[#0B0F17]/95 px-4 py-2 text-xs text-amber-200">
              <span>
                Verrouillage souris bloqué par l’aperçu intégré : maintenez le clic et relâchez pour
                tirer, ou ouvrez dans un nouvel onglet pour le 1:1 natif.
              </span>
              <a
                href={window.location.href}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 font-semibold text-white underline whitespace-nowrap"
              >
                Nouvel onglet <ExternalLink className="h-3 w-3" />
              </a>
            </div>
          )}

          {/* Idle Overlay */}
          {phase === 'idle' && (
            <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#090D14]/85 px-6 text-center">
              <Crosshair className="mb-3 h-8 w-8 text-[#FF4655]" />
              <h2 className="font-display text-xl font-semibold text-white">
                {DRILL_META[mode].label}
              </h2>
              <p className="mt-1.5 max-w-lg text-sm text-slate-300">
                {DRILL_META[mode].summary}
              </p>
              <p className="mt-2 font-mono text-xs text-slate-400 tabular-nums">
                {VALORANT_MAP_META[activeMapId].name} ({VALORANT_MAP_META[activeMapId].location}) ·{' '}
                {profile.dpi} DPI × {profile.valorantSens.toFixed(3)} ({cm360} cm/360° · FOV{' '}
                {VALORANT_HFOV_DEG}°)
              </p>
              <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={() => startNewSession(true)}
                  className="inline-flex items-center gap-2 rounded-lg bg-[#FF4655] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#E13847]"
                >
                  <Maximize2 className="h-4 w-4" />
                  Lancer en plein écran 16:9
                </button>
                <button
                  type="button"
                  onClick={() => startNewSession(false)}
                  className="rounded-lg border border-slate-700 bg-[#121824] px-4 py-2.5 text-xs font-medium text-slate-200 hover:border-slate-600 hover:text-white"
                >
                  Tester dans la fenêtre
                </button>
              </div>
            </div>
          )}

          {/* Paused Overlay (when ESC unlocks pointer mid-drill) */}
          {phase === 'paused' && (
            <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#090D14]/85 px-6 text-center">
              <h2 className="font-display text-xl font-bold text-white">Session en pause</h2>
              <p className="mt-1.5 text-xs text-slate-400">
                {isPointerLocked
                  ? 'Prêt à reprendre.'
                  : 'Cliquez ci-dessous pour verrouiller la souris et reprendre avec votre sensibilité 1:1.'}
              </p>
              <div className="mt-5 flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setPhase('running');
                    void requestLockAndStart(isTheaterFullscreen);
                  }}
                  className="rounded-lg bg-[#FF4655] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#E13847]"
                >
                  Reprendre
                </button>
                <button
                  type="button"
                  onClick={finishDrill}
                  className="rounded-lg border border-slate-700 bg-[#121824] px-4 py-2.5 text-xs font-medium text-slate-200 hover:text-white"
                >
                  Terminer le test
                </button>
              </div>
            </div>
          )}

          {/* Post-Drill Results Overlay */}
          {phase === 'done' && lastResult && (
            <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#090D14]/92 px-6 py-8">
              <p className="text-xs font-medium text-emerald-400">
                Session enregistrée automatiquement sur {profile.name}
              </p>
              <h2 className="mt-1 font-display text-2xl font-bold text-white">
                Bilan 3D : {lastResult.modeLabel}
              </h2>

              <div className="mt-6 grid w-full max-w-2xl grid-cols-2 gap-4 rounded-xl border border-slate-800 bg-[#121824] p-5 sm:grid-cols-5">
                <div>
                  <p className="text-xs text-slate-400">Têtes %</p>
                  <p className="mt-1 font-mono text-xl font-semibold text-[#FF4655] tabular-nums">
                    {lastResult.headshotPct}%
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-400">Temps</p>
                  <p className="mt-1 font-mono text-xl font-semibold text-white tabular-nums">
                    {lastResult.avgTimeMs} ms
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-400">Overshoot</p>
                  <p
                    className={`mt-1 font-mono text-xl font-semibold tabular-nums ${
                      lastResult.overshootPct > 28 ? 'text-amber-400' : 'text-emerald-400'
                    }`}
                  >
                    {lastResult.overshootPct}%
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-400">Undershoot</p>
                  <p className="mt-1 font-mono text-xl font-semibold text-slate-200 tabular-nums">
                    {lastResult.undershootPct}%
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-400">Jitter (1080p)</p>
                  <p className="mt-1 font-mono text-xl font-semibold text-slate-200 tabular-nums">
                    {lastResult.jitterPx} px
                  </p>
                </div>
              </div>

              <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={() => startNewSession(isTheaterFullscreen)}
                  className="inline-flex items-center gap-2 rounded-lg border border-slate-700 bg-[#121824] px-4 py-2.5 text-xs font-semibold text-white hover:border-slate-600"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Refaire ce test
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (isTheaterFullscreen) toggleTheaterFullscreen();
                    onGoToAnalysis();
                  }}
                  className="inline-flex items-center gap-2 rounded-lg bg-[#FF4655] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#E13847]"
                >
                  Analyser avec l’IA
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      <p className="mt-3 text-xs text-slate-500">
        La caméra 3D utilise le facteur exact de Valorant ({VALORANT_YAW_DEG_PER_COUNT}° par dot
        souris × sensibilité en jeu) et un champ de vision horizontal de {VALORANT_HFOV_DEG}° en
        16:9. Appuyez sur Échap pour libérer la souris.
      </p>
    </div>
  );
};
