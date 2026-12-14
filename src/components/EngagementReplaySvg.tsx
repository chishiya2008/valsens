import React, { useState } from 'react';
import { DrillResult, EngagementTrace } from '../types/sensitivity';

interface EngagementReplaySvgProps {
  drill: DrillResult;
}

export const EngagementReplaySvg: React.FC<EngagementReplaySvgProps> = ({ drill }) => {
  const engagements = drill.engagements ?? [];
  const [selectedIdx, setSelectedIdx] = useState(0);

  if (engagements.length === 0) return null;

  const active: EngagementTrace = engagements[Math.min(selectedIdx, engagements.length - 1)];
  const summary = drill.telemetrySummary;

  // Compute chart bounding scale in degrees so both pre-spawn and trajectory fit cleanly around (0,0) head center
  const pts = active.trajectory;
  const shots = active.shots;
  let maxAbsDeg = 6;
  for (const p of pts) {
    maxAbsDeg = Math.max(maxAbsDeg, Math.abs(p.errYawDeg), Math.abs(p.errPitchDeg));
  }
  for (const s of shots) {
    maxAbsDeg = Math.max(maxAbsDeg, Math.abs(s.yawOffsetDeg), Math.abs(s.pitchOffsetDeg));
  }
  maxAbsDeg = Math.min(48, Math.ceil(maxAbsDeg * 1.15));

  const W = 440;
  const H = 220;
  const cx = W / 2;
  const cy = H / 2;
  const scaleX = (W / 2 - 22) / maxAbsDeg;
  const scaleY = (H / 2 - 18) / maxAbsDeg;
  const scale = Math.min(scaleX, scaleY);

  // Note: errYawDeg > 0 = right of head, errPitchDeg > 0 = above head (so SVG y decreases)
  const toX = (degX: number) => cx + degX * scale;
  const toY = (degY: number) => cy - degY * scale;

  // Approximate head angular radius at target distance (~0.12m radius)
  const headAngRad = Math.atan2(0.12, Math.max(4, active.distanceM));
  const headRadiusDeg = (headAngRad * 180) / Math.PI;
  const headRpx = Math.max(5, headRadiusDeg * scale);

  const pathD =
    pts.length > 0
      ? pts
          .map((p, i) => `${i === 0 ? 'M' : 'L'} ${toX(p.errYawDeg).toFixed(1)} ${toY(p.errPitchDeg).toFixed(1)}`)
          .join(' ')
      : '';

  const startX = toX(active.preSpawnYawOffsetDeg);
  const startY = toY(active.preSpawnPitchOffsetDeg);

  return (
    <div className="rounded-xl border border-slate-800 bg-[#0B0F17] p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-xs font-semibold text-white">
            Tracé de A à Z : pré-apparition → souris → tirs → kill
          </h3>
          <p className="text-[11px] text-slate-400">
            Cible #{active.index} · {active.agentName} sur {active.mapName} ({active.distanceM} m) ·
            Kill ({active.killZone === 'head' ? 'Tête' : 'Corps'}) en{' '}
            <span className="font-mono text-white">{active.timeToKillMs} ms</span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1">
          {engagements.slice(0, 12).map((eng, i) => (
            <button
              key={eng.index}
              type="button"
              onClick={() => setSelectedIdx(i)}
              className={`h-6 min-w-6 rounded px-1.5 font-mono text-[11px] transition-colors tabular-nums ${
                i === selectedIdx
                  ? 'bg-[#FF4655] font-semibold text-white'
                  : eng.killZone === 'head'
                    ? 'border border-slate-800 bg-[#121824] text-slate-300 hover:border-slate-600'
                    : 'border border-amber-500/30 bg-[#121824] text-amber-300 hover:border-amber-400'
              }`}
              title={`#${eng.index} ${eng.agentName} · ${eng.timeToKillMs}ms`}
            >
              {eng.index}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-12">
        <div className="overflow-hidden rounded-lg border border-slate-800 bg-[#080B12] md:col-span-7">
          <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full select-none">
            {/* Axes centered on enemy head */}
            <line x1={cx} y1={10} x2={cx} y2={H - 10} stroke="#1E293B" strokeDasharray="3 3" />
            <line x1={12} y1={cy} x2={W - 12} y2={cy} stroke="#1E293B" strokeDasharray="3 3" />

            {/* Bot body torso silhouette below head */}
            <rect
              x={cx - headRpx * 1.6}
              y={cy + headRpx * 1.15}
              width={headRpx * 3.2}
              height={headRpx * 3.8}
              rx={4}
              fill="rgba(148, 163, 184, 0.08)"
              stroke="rgba(148, 163, 184, 0.25)"
              strokeWidth="1"
            />

            {/* Bot head zone circle */}
            <circle
              cx={cx}
              cy={cy}
              r={headRpx}
              fill="rgba(255, 70, 85, 0.14)"
              stroke="#FF4655"
              strokeWidth="1.5"
            />
            <circle cx={cx} cy={cy} r={2} fill="#FF4655" />

            {/* Mouse trajectory polyline */}
            {pathD && (
              <path
                d={pathD}
                fill="none"
                stroke="#38BDF8"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            )}

            {/* Pre-spawn crosshair position */}
            <rect
              x={startX - 4}
              y={startY - 4}
              width="8"
              height="8"
              fill="#38BDF8"
              stroke="#0B0F17"
              strokeWidth="1.5"
            />

            {/* Every shot fired */}
            {shots.map((s, si) => {
              const sx = toX(s.yawOffsetDeg);
              const sy = toY(s.pitchOffsetDeg);
              const color =
                s.result === 'head'
                  ? '#FF4655'
                  : s.result === 'body'
                    ? '#F59E0B'
                    : '#94A3B8';
              return (
                <g key={si}>
                  <circle cx={sx} cy={sy} r="4.5" fill={color} stroke="#0B0F17" strokeWidth="1.5" />
                </g>
              );
            })}
          </svg>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-800/80 px-3 py-2 text-[11px] text-slate-400">
            <span className="inline-flex items-center gap-1.5">
              <span className="inline-block h-2.5 w-2.5 bg-[#38BDF8]" />
              Pré-spawn + Trajectoire
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="inline-block h-2.5 w-2.5 rounded-full bg-[#FF4655]" />
              Tête / Headshot
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="inline-block h-2.5 w-2.5 rounded-full bg-[#F59E0B]" />
              Corps
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="inline-block h-2.5 w-2.5 rounded-full bg-slate-400" />
              Manqué / Couvert
            </span>
          </div>
        </div>

        {/* Phase-by-phase numbers for selected duel */}
        <div className="flex flex-col justify-between space-y-3 rounded-lg border border-slate-800 bg-[#080B12] p-3.5 text-xs md:col-span-5">
          <div className="space-y-2">
            <div className="flex justify-between">
              <span className="text-slate-400">Pré-spawn (X / Y)</span>
              <span className="font-mono text-slate-200 tabular-nums">
                {active.preSpawnYawOffsetDeg >= 0 ? '+' : ''}
                {active.preSpawnYawOffsetDeg}° / {active.preSpawnPitchOffsetDeg >= 0 ? '+' : ''}
                {active.preSpawnPitchOffsetDeg}°
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">Départ souris</span>
              <span className="font-mono text-slate-200 tabular-nums">
                {active.reactionLatencyMs} ms
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">1er tir → Kill</span>
              <span className="font-mono text-slate-200 tabular-nums">
                {active.firstShotMs} ms → {active.timeToKillMs} ms
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">Vitesse pic / Rectitude</span>
              <span className="font-mono text-slate-200 tabular-nums">
                {active.peakSpeedDegPerSec}°/s · {active.pathEfficiencyPct}%
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">Overshoot / Undershoot</span>
              <span className="font-mono text-slate-200 tabular-nums">
                {active.overshootDeg}° / {active.undershootStopDeg}°
              </span>
            </div>
          </div>

          {summary && (
            <div className="border-t border-slate-800 pt-2.5 text-[11px] text-slate-400">
              Moyenne session : départ{' '}
              <span className="font-mono text-slate-200">{summary.avgReactionLatencyMs} ms</span>, 1er
              tir <span className="font-mono text-slate-200">{summary.avgFirstShotMs} ms</span>, écart
              tête <span className="font-mono text-slate-200">{summary.avgHeadDistCm} cm</span>,
              rectitude <span className="font-mono text-slate-200">{summary.avgPathEfficiencyPct}%</span>.
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
