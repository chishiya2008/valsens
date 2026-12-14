import React from 'react';
import {
  CROSSHAIR_PRESETS,
  CrosshairSettings,
  EnemyHighlightColor,
} from '../types/sensitivity';
import { CrosshairSvg } from './CrosshairSvg';

interface CrosshairEditorProps {
  crosshair: CrosshairSettings;
  enemyHighlight: EnemyHighlightColor;
  onChangeCrosshair: (next: CrosshairSettings) => void;
  onChangeEnemyHighlight: (next: EnemyHighlightColor) => void;
}

const COLOR_SWATCHES = [
  { label: 'Cyan', hex: '#00FFFF' },
  { label: 'Vert', hex: '#22FF55' },
  { label: 'Blanc', hex: '#FFFFFF' },
  { label: 'Rouge', hex: '#FF4655' },
  { label: 'Jaune', hex: '#FACC15' },
  { label: 'Rose', hex: '#FF4DFF' },
];

const ENEMY_HIGHLIGHTS: Array<{ id: EnemyHighlightColor; label: string; hex: string }> = [
  { id: 'red', label: 'Rouge (Défaut)', hex: '#FF4655' },
  { id: 'purple', label: 'Violet (Tritanopie)', hex: '#D946EF' },
  { id: 'yellow', label: 'Jaune (Protanopie)', hex: '#FACC15' },
];

export const CrosshairEditor: React.FC<CrosshairEditorProps> = ({
  crosshair,
  enemyHighlight,
  onChangeCrosshair,
  onChangeEnemyHighlight,
}) => {
  const update = <K extends keyof CrosshairSettings>(key: K, value: CrosshairSettings[K]) => {
    onChangeCrosshair({
      ...crosshair,
      [key]: value,
    });
  };

  return (
    <section className="mt-8 rounded-xl border border-slate-800 bg-[#121824] p-6">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4 border-b border-slate-800 pb-5">
        <div>
          <h2 className="font-display text-lg font-semibold text-white">
            Réticule Valorant & surbrillance ennemie
          </h2>
          <p className="mt-1 text-xs text-slate-400">
            Personnalisez votre crosshair : appliqué automatiquement dans le stand de tir 3D.
          </p>
        </div>

        {/* Presets Bar */}
        <div className="flex flex-wrap gap-1.5">
          {CROSSHAIR_PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              onClick={() => onChangeCrosshair({ ...preset.settings })}
              title={preset.description}
              className="rounded-md border border-slate-700 bg-[#0B0F17] px-2.5 py-1.5 text-xs font-medium text-slate-300 transition-colors hover:border-[#FF4655] hover:text-white whitespace-nowrap shrink-0"
            >
              {preset.label}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        {/* Left: Live Dual-Contrast Preview + Color + Enemy Highlight */}
        <div className="space-y-6 lg:col-span-4">
          <div className="overflow-hidden rounded-lg border border-slate-800">
            {/* Simulated Valorant courtyard daylight vs shadow wall split */}
            <div className="relative grid h-44 grid-cols-2">
              <div className="bg-gradient-to-b from-[#6FA3D2] via-[#9EC2DF] to-[#C8A67D]" />
              <div className="bg-gradient-to-b from-[#2A3342] via-[#1E2633] to-[#151B24]" />
              <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                <CrosshairSvg settings={crosshair} size={84} />
              </div>
              <span className="pointer-events-none absolute bottom-2 left-3 text-[11px] font-medium text-slate-900/80">
                Ciel / Pierre claire
              </span>
              <span className="pointer-events-none absolute right-3 bottom-2 text-[11px] font-medium text-slate-300/80">
                Ombre / Mur sombre
              </span>
            </div>
          </div>

          <div>
            <span className="mb-2 block text-xs font-medium text-slate-300">
              Couleur du réticule
            </span>
            <div className="flex flex-wrap items-center gap-2">
              {COLOR_SWATCHES.map((swatch) => (
                <button
                  key={swatch.hex}
                  type="button"
                  onClick={() => update('color', swatch.hex)}
                  className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                    crosshair.color.toUpperCase() === swatch.hex
                      ? 'border-white bg-slate-800 text-white'
                      : 'border-slate-700 bg-[#0B0F17] text-slate-300 hover:border-slate-600'
                  }`}
                >
                  <span
                    className="h-2.5 w-2.5 rounded-sm border border-black/40"
                    style={{ backgroundColor: swatch.hex }}
                  />
                  {swatch.label}
                </button>
              ))}
              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-slate-700 bg-[#0B0F17] px-2.5 py-1.5 text-xs text-slate-300 hover:border-slate-600">
                <input
                  type="color"
                  value={crosshair.color}
                  onChange={(e) => update('color', e.target.value)}
                  className="h-4 w-4 cursor-pointer border-0 bg-transparent p-0"
                />
                <span className="font-mono text-[11px] uppercase">{crosshair.color}</span>
              </label>
            </div>
          </div>

          <div>
            <span className="mb-2 block text-xs font-medium text-slate-300">
              Couleur de surbrillance ennemie (Bots 3D)
            </span>
            <div className="grid grid-cols-3 gap-2">
              {ENEMY_HIGHLIGHTS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onChangeEnemyHighlight(opt.id)}
                  className={`flex items-center justify-center gap-1.5 rounded-md border px-2.5 py-2 text-xs font-medium transition-colors whitespace-nowrap ${
                    enemyHighlight === opt.id
                      ? 'border-white bg-slate-800 text-white'
                      : 'border-slate-700 bg-[#0B0F17] text-slate-400 hover:text-white'
                  }`}
                >
                  <span
                    className="h-2.5 w-2.5 rounded-full"
                    style={{ backgroundColor: opt.hex }}
                  />
                  {opt.label.split(' ')[0]}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Right: Detailed Valorant Crosshair Sliders */}
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:col-span-8">
          {/* General: Outlines + Center Dot */}
          <div className="space-y-4 border-b border-slate-800 pb-5 sm:border-r sm:border-b-0 sm:pr-6 sm:pb-0">
            <h3 className="text-xs font-semibold text-slate-200">Contours & Point central</h3>

            <label className="flex cursor-pointer items-center justify-between text-xs text-slate-300">
              <span>Contours noirs (Outlines)</span>
              <input
                type="checkbox"
                checked={crosshair.outlines}
                onChange={(e) => update('outlines', e.target.checked)}
                className="h-4 w-4 accent-[#FF4655]"
              />
            </label>

            {crosshair.outlines && (
              <div className="space-y-3 pl-2">
                <div>
                  <div className="mb-1 flex justify-between text-[11px] text-slate-400">
                    <span>Opacité contours</span>
                    <span className="font-mono tabular-nums">
                      {crosshair.outlineOpacity.toFixed(2)}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0.1}
                    max={1}
                    step={0.05}
                    value={crosshair.outlineOpacity}
                    onChange={(e) => update('outlineOpacity', Number(e.target.value))}
                    className="w-full accent-[#FF4655]"
                  />
                </div>
                <div>
                  <div className="mb-1 flex justify-between text-[11px] text-slate-400">
                    <span>Épaisseur contours</span>
                    <span className="font-mono tabular-nums">{crosshair.outlineThickness} px</span>
                  </div>
                  <input
                    type="range"
                    min={1}
                    max={2}
                    step={1}
                    value={crosshair.outlineThickness}
                    onChange={(e) => update('outlineThickness', Number(e.target.value))}
                    className="w-full accent-[#FF4655]"
                  />
                </div>
              </div>
            )}

            <div className="border-t border-slate-800 pt-4">
              <label className="flex cursor-pointer items-center justify-between text-xs text-slate-300">
                <span>Point central (Center Dot)</span>
                <input
                  type="checkbox"
                  checked={crosshair.centerDot}
                  onChange={(e) => update('centerDot', e.target.checked)}
                  className="h-4 w-4 accent-[#FF4655]"
                />
              </label>

              {crosshair.centerDot && (
                <div className="mt-3 space-y-3 pl-2">
                  <div>
                    <div className="mb-1 flex justify-between text-[11px] text-slate-400">
                      <span>Taille du point</span>
                      <span className="font-mono tabular-nums">{crosshair.centerDotSize} px</span>
                    </div>
                    <input
                      type="range"
                      min={1}
                      max={6}
                      step={1}
                      value={crosshair.centerDotSize}
                      onChange={(e) => update('centerDotSize', Number(e.target.value))}
                      className="w-full accent-[#FF4655]"
                    />
                  </div>
                  <div>
                    <div className="mb-1 flex justify-between text-[11px] text-slate-400">
                      <span>Opacité du point</span>
                      <span className="font-mono tabular-nums">
                        {crosshair.centerDotOpacity.toFixed(2)}
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0.1}
                      max={1}
                      step={0.05}
                      value={crosshair.centerDotOpacity}
                      onChange={(e) => update('centerDotOpacity', Number(e.target.value))}
                      className="w-full accent-[#FF4655]"
                    />
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Inner & Outer Lines */}
          <div className="space-y-4">
            <h3 className="text-xs font-semibold text-slate-200">
              Lignes intérieures & extérieures
            </h3>

            <label className="flex cursor-pointer items-center justify-between text-xs text-slate-300">
              <span>Lignes intérieures (Inner Lines)</span>
              <input
                type="checkbox"
                checked={crosshair.innerLines}
                onChange={(e) => update('innerLines', e.target.checked)}
                className="h-4 w-4 accent-[#FF4655]"
              />
            </label>

            {crosshair.innerLines && (
              <div className="grid grid-cols-2 gap-3 pl-2">
                <div>
                  <div className="mb-1 flex justify-between text-[11px] text-slate-400">
                    <span>Longueur</span>
                    <span className="font-mono tabular-nums">{crosshair.innerLength}</span>
                  </div>
                  <input
                    type="range"
                    min={1}
                    max={14}
                    step={1}
                    value={crosshair.innerLength}
                    onChange={(e) => update('innerLength', Number(e.target.value))}
                    className="w-full accent-[#FF4655]"
                  />
                </div>
                <div>
                  <div className="mb-1 flex justify-between text-[11px] text-slate-400">
                    <span>Épaisseur</span>
                    <span className="font-mono tabular-nums">{crosshair.innerThickness}</span>
                  </div>
                  <input
                    type="range"
                    min={1}
                    max={6}
                    step={1}
                    value={crosshair.innerThickness}
                    onChange={(e) => update('innerThickness', Number(e.target.value))}
                    className="w-full accent-[#FF4655]"
                  />
                </div>
                <div>
                  <div className="mb-1 flex justify-between text-[11px] text-slate-400">
                    <span>Décalage (Gap)</span>
                    <span className="font-mono tabular-nums">{crosshair.innerOffset}</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={12}
                    step={1}
                    value={crosshair.innerOffset}
                    onChange={(e) => update('innerOffset', Number(e.target.value))}
                    className="w-full accent-[#FF4655]"
                  />
                </div>
                <div>
                  <div className="mb-1 flex justify-between text-[11px] text-slate-400">
                    <span>Opacité</span>
                    <span className="font-mono tabular-nums">
                      {crosshair.innerOpacity.toFixed(2)}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0.1}
                    max={1}
                    step={0.05}
                    value={crosshair.innerOpacity}
                    onChange={(e) => update('innerOpacity', Number(e.target.value))}
                    className="w-full accent-[#FF4655]"
                  />
                </div>
              </div>
            )}

            <div className="border-t border-slate-800 pt-4">
              <label className="flex cursor-pointer items-center justify-between text-xs text-slate-300">
                <span>Lignes extérieures (Outer Lines)</span>
                <input
                  type="checkbox"
                  checked={crosshair.outerLines}
                  onChange={(e) => update('outerLines', e.target.checked)}
                  className="h-4 w-4 accent-[#FF4655]"
                />
              </label>

              {crosshair.outerLines && (
                <div className="mt-3 grid grid-cols-2 gap-3 pl-2">
                  <div>
                    <div className="mb-1 flex justify-between text-[11px] text-slate-400">
                      <span>Longueur</span>
                      <span className="font-mono tabular-nums">{crosshair.outerLength}</span>
                    </div>
                    <input
                      type="range"
                      min={1}
                      max={12}
                      step={1}
                      value={crosshair.outerLength}
                      onChange={(e) => update('outerLength', Number(e.target.value))}
                      className="w-full accent-[#FF4655]"
                    />
                  </div>
                  <div>
                    <div className="mb-1 flex justify-between text-[11px] text-slate-400">
                      <span>Épaisseur</span>
                      <span className="font-mono tabular-nums">{crosshair.outerThickness}</span>
                    </div>
                    <input
                      type="range"
                      min={1}
                      max={5}
                      step={1}
                      value={crosshair.outerThickness}
                      onChange={(e) => update('outerThickness', Number(e.target.value))}
                      className="w-full accent-[#FF4655]"
                    />
                  </div>
                  <div>
                    <div className="mb-1 flex justify-between text-[11px] text-slate-400">
                      <span>Décalage</span>
                      <span className="font-mono tabular-nums">{crosshair.outerOffset}</span>
                    </div>
                    <input
                      type="range"
                      min={2}
                      max={20}
                      step={1}
                      value={crosshair.outerOffset}
                      onChange={(e) => update('outerOffset', Number(e.target.value))}
                      className="w-full accent-[#FF4655]"
                    />
                  </div>
                  <div>
                    <div className="mb-1 flex justify-between text-[11px] text-slate-400">
                      <span>Opacité</span>
                      <span className="font-mono tabular-nums">
                        {crosshair.outerOpacity.toFixed(2)}
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0.1}
                      max={1}
                      step={0.05}
                      value={crosshair.outerOpacity}
                      onChange={(e) => update('outerOpacity', Number(e.target.value))}
                      className="w-full accent-[#FF4655]"
                    />
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
