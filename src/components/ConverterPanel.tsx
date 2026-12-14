import React, { useState } from 'react';
import {
  computeCmPer360,
  computeEdpi,
  GAME_CONVERSIONS,
  PlayerProfile,
  PRO_BENCHMARKS,
  ValorantRole,
} from '../types/sensitivity';

interface ConverterPanelProps {
  profile: PlayerProfile;
  onApplyPreset: (dpi: number, sens: number) => void;
}

export const ConverterPanel: React.FC<ConverterPanelProps> = ({ profile, onApplyPreset }) => {
  const [roleFilter, setRoleFilter] = useState<'Tous' | ValorantRole>('Tous');
  const [sourceGameId, setSourceGameId] = useState<string>('cs2');
  const [sourceSens, setSourceSens] = useState<number>(1.1);

  const currentCm = computeCmPer360(profile.dpi, profile.valorantSens);
  const currentEdpi = computeEdpi(profile.dpi, profile.valorantSens);

  const selectedSourceGame =
    GAME_CONVERSIONS.find((g) => g.id === sourceGameId) ?? GAME_CONVERSIONS[1];
  const convertedValFromSource =
    Math.round((sourceSens / selectedSourceGame.sensMultiplierFromVal) * 1000) / 1000;

  const filteredBenchmarks =
    roleFilter === 'Tous'
      ? PRO_BENCHMARKS
      : PRO_BENCHMARKS.filter((b) => b.role === roleFilter);

  return (
    <div className="mx-auto max-w-7xl px-6 py-8">
      <div className="mb-8">
        <p className="text-xs font-medium text-slate-400">
          Équivalences multi-jeux · Référentiels compétitifs
        </p>
        <h1 className="mt-1 font-display text-2xl font-bold tracking-tight text-white sm:text-3xl">
          Convertisseur et repères Pro Valorant
        </h1>
      </div>

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        {/* Left: Cross-game Converter */}
        <section className="space-y-6 rounded-xl border border-slate-800 bg-[#121824] p-6 lg:col-span-5">
          <div>
            <h2 className="font-display text-lg font-semibold text-white">
              Votre sensibilité dans d’autres FPS
            </h2>
            <p className="mt-1 text-xs text-slate-400">
              Conversion exacte conservant vos {currentCm} cm/360° ({currentEdpi} eDPI).
            </p>
          </div>

          <div className="divide-y divide-slate-800/80">
            {GAME_CONVERSIONS.map((game) => {
              const eqSens = profile.valorantSens * game.sensMultiplierFromVal;
              return (
                <div key={game.id} className="flex items-center justify-between py-3">
                  <span className="text-xs font-medium text-slate-300">{game.name}</span>
                  <span className="font-mono text-sm font-semibold text-white tabular-nums">
                    {game.id === 'fortnite' ? `${eqSens.toFixed(1)}%` : eqSens.toFixed(3)}
                  </span>
                </div>
              );
            })}
          </div>

          <div className="border-t border-slate-800 pt-5">
            <h3 className="text-xs font-semibold text-slate-300">
              Importer depuis un autre jeu
            </h3>
            <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <select
                value={sourceGameId}
                onChange={(e) => setSourceGameId(e.target.value)}
                aria-label="Jeu source"
                className="rounded-lg border border-slate-700 bg-[#0B0F17] px-3 py-2 text-xs text-white focus:border-[#FF4655] focus:outline-none"
              >
                {GAME_CONVERSIONS.filter((g) => g.id !== 'valorant').map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.name}
                  </option>
                ))}
              </select>
              <input
                type="number"
                min={0.01}
                step={0.05}
                value={sourceSens}
                onChange={(e) => setSourceSens(Math.max(0.01, Number(e.target.value) || 0.1))}
                aria-label="Sensibilité jeu source"
                className="rounded-lg border border-slate-700 bg-[#0B0F17] px-3 py-2 font-mono text-xs text-white tabular-nums focus:border-[#FF4655] focus:outline-none"
              />
            </div>
            <div className="mt-4 flex items-center justify-between rounded-lg border border-slate-800 bg-[#0B0F17] px-4 py-3">
              <div>
                <p className="text-[11px] text-slate-400">Équivalent Valorant</p>
                <p className="font-mono text-lg font-semibold text-[#FF4655] tabular-nums">
                  {convertedValFromSource.toFixed(3)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onApplyPreset(profile.dpi, convertedValFromSource)}
                className="rounded-lg border border-slate-700 bg-[#121824] px-3.5 py-2 text-xs font-medium text-white transition-colors hover:border-[#FF4655] whitespace-nowrap shrink-0"
              >
                Appliquer au profil
              </button>
            </div>
          </div>
        </section>

        {/* Right: Pro Benchmarks Table */}
        <section className="rounded-xl border border-slate-800 bg-[#121824] p-6 lg:col-span-7">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="font-display text-lg font-semibold text-white">
                Référentiels Pro VCT
              </h2>
              <p className="text-xs text-slate-400">
                Comparez ou testez directement la sensibilité d’un joueur professionnel
              </p>
            </div>

            <div className="flex flex-wrap gap-1 rounded-lg border border-slate-800 bg-[#0B0F17] p-1">
              {(['Tous', 'Duelliste', 'Contrôleur', 'Initiateur', 'Sentinelle'] as const).map(
                (r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => setRoleFilter(r)}
                    className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                      roleFilter === r
                        ? 'bg-[#FF4655] text-white'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    {r}
                  </button>
                )
              )}
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-800 text-slate-400">
                  <th className="py-2.5 pr-3 font-medium">Joueur</th>
                  <th className="px-3 py-2.5 font-medium">Rôle</th>
                  <th className="px-3 py-2.5 text-right font-medium">DPI</th>
                  <th className="px-3 py-2.5 text-right font-medium">Sens.</th>
                  <th className="px-3 py-2.5 text-right font-medium">eDPI</th>
                  <th className="pl-3 py-2.5 text-right font-medium">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {filteredBenchmarks.map((pro) => (
                  <tr key={pro.player} className="hover:bg-slate-800/30">
                    <td className="py-3 pr-3">
                      <span className="font-semibold text-white">{pro.player}</span>
                      <span className="ml-2 text-slate-500">{pro.team}</span>
                    </td>
                    <td className="px-3 py-3 text-slate-300">{pro.role}</td>
                    <td className="px-3 py-3 text-right font-mono text-slate-300 tabular-nums">
                      {pro.dpi}
                    </td>
                    <td className="px-3 py-3 text-right font-mono text-slate-300 tabular-nums">
                      {pro.sens.toFixed(3)}
                    </td>
                    <td className="px-3 py-3 text-right font-mono font-semibold text-white tabular-nums">
                      {pro.edpi}
                    </td>
                    <td className="pl-3 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => onApplyPreset(pro.dpi, pro.sens)}
                        className="rounded-md border border-slate-700 bg-[#0B0F17] px-2.5 py-1 text-[11px] font-medium text-slate-200 transition-colors hover:border-[#FF4655] hover:text-white whitespace-nowrap"
                      >
                        Tester
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </div>
  );
};
