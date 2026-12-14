import React, { useState } from 'react';
import {
  computeCmPer360,
  computeEdpi,
  classifyEdpi,
  GripStyle,
  PlayerProfile,
  ValorantRole,
} from '../types/sensitivity';
import { createDefaultProfile } from '../utils/profileStorage';

interface InitialSetupWizardProps {
  onComplete: (profile: PlayerProfile, goToCalibration: boolean) => void;
  onCancel?: () => void;
  isFirstLaunch: boolean;
}

const DPI_PRESETS = [400, 800, 1200, 1600, 3200];
const POLLING_RATES = [500, 1000, 2000, 4000, 8000];
const GRIPS: GripStyle[] = ['Claw', 'Palm', 'Fingertip', 'Relaxed Claw'];
const ROLES: ValorantRole[] = ['Duelliste', 'Contrôleur', 'Initiateur', 'Sentinelle', 'Polyvalent'];
const MOUSEPAD_SIZES = [
  'Standard (320×270 mm)',
  'Large (450×400 mm)',
  'XL / Deskmat (900×400 mm)',
];

export const InitialSetupWizard: React.FC<InitialSetupWizardProps> = ({
  onComplete,
  onCancel,
  isFirstLaunch,
}) => {
  const [name, setName] = useState(isFirstLaunch ? 'Profil Principal' : 'Nouveau Profil');
  const [dpi, setDpi] = useState(800);
  const [valorantSens, setValorantSens] = useState(0.35);
  const [scopedSens, setScopedSens] = useState(1.0);
  const [pollingRateHz, setPollingRateHz] = useState(1000);
  const [gripStyle, setGripStyle] = useState<GripStyle>('Claw');
  const [role, setRole] = useState<ValorantRole>('Duelliste');
  const [mousepadSize, setMousepadSize] = useState('Large (450×400 mm)');

  const edpi = computeEdpi(dpi, valorantSens);
  const cmPer360 = computeCmPer360(dpi, valorantSens);
  const edpiStatus = classifyEdpi(edpi);

  const handleSubmit = (goToCalibration: boolean) => {
    const profile = createDefaultProfile({
      name: name.trim() || 'Profil Principal',
      dpi: Math.max(100, Math.min(25600, Number(dpi) || 800)),
      valorantSens: Math.max(0.01, Math.min(10, Number(valorantSens) || 0.35)),
      scopedSens: Math.max(0.1, Math.min(3, Number(scopedSens) || 1.0)),
      pollingRateHz,
      gripStyle,
      role,
      mousepadSize,
    });
    onComplete(profile, goToCalibration);
  };

  return (
    <div className="mx-auto max-w-4xl px-6 py-10">
      <div className="mb-8 space-y-2">
        <p className="text-xs font-medium text-slate-400">
          Configuration initiale · Sauvegarde automatique locale
        </p>
        <h1 className="font-display text-3xl font-bold tracking-tight text-white [text-wrap:balance] sm:text-4xl">
          Paramétrez votre matériel et votre sensibilité Valorant
        </h1>
        <p className="max-w-2xl text-sm leading-relaxed text-slate-400">
          Renseignez vos réglages actuels pour calculer votre eDPI réel, calibrezer votre visée dans
          l’arène interactive et recevoir un ajustement précis par IA.
        </p>
      </div>

      <div className="rounded-xl border border-slate-800 bg-[#121824] p-6 sm:p-8">
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
          <div className="space-y-6 lg:col-span-7">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="setup-name" className="mb-2 block text-xs font-medium text-slate-300">
                  Nom du profil
                </label>
                <input
                  id="setup-name"
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Ex: Main Vandal"
                  className="w-full rounded-lg border border-slate-700 bg-[#0B0F17] px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-[#FF4655] focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="setup-role" className="mb-2 block text-xs font-medium text-slate-300">
                  Rôle principal
                </label>
                <select
                  id="setup-role"
                  value={role}
                  onChange={(e) => setRole(e.target.value as ValorantRole)}
                  className="w-full rounded-lg border border-slate-700 bg-[#0B0F17] px-3.5 py-2.5 text-sm text-white focus:border-[#FF4655] focus:outline-none"
                >
                  {ROLES.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <div className="mb-2 flex items-center justify-between">
                <label htmlFor="setup-dpi" className="text-xs font-medium text-slate-300">
                  DPI de base de votre souris
                </label>
                <span className="font-mono text-xs text-slate-400 tabular-nums">{dpi} DPI</span>
              </div>
              <div className="mb-3 flex flex-wrap gap-2">
                {DPI_PRESETS.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setDpi(preset)}
                    className={`rounded-md border px-3 py-1.5 font-mono text-xs font-medium transition-colors tabular-nums whitespace-nowrap shrink-0 ${
                      dpi === preset
                        ? 'border-[#FF4655] bg-[#FF4655]/15 text-white'
                        : 'border-slate-700 bg-[#0B0F17] text-slate-400 hover:border-slate-600 hover:text-white'
                    }`}
                  >
                    {preset}
                  </button>
                ))}
              </div>
              <input
                id="setup-dpi"
                type="number"
                min={100}
                max={25600}
                step={50}
                value={dpi}
                onChange={(e) => setDpi(Number(e.target.value))}
                className="w-full rounded-lg border border-slate-700 bg-[#0B0F17] px-3.5 py-2.5 font-mono text-sm text-white tabular-nums focus:border-[#FF4655] focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <div className="mb-2 flex items-center justify-between">
                  <label htmlFor="setup-sens" className="text-xs font-medium text-slate-300">
                    Sensibilité Valorant
                  </label>
                  <span className="font-mono text-xs text-slate-400 tabular-nums">
                    {valorantSens.toFixed(3)}
                  </span>
                </div>
                <input
                  id="setup-sens"
                  type="number"
                  min={0.01}
                  max={5}
                  step={0.001}
                  value={valorantSens}
                  onChange={(e) => setValorantSens(Number(e.target.value))}
                  className="w-full rounded-lg border border-slate-700 bg-[#0B0F17] px-3.5 py-2.5 font-mono text-sm text-white tabular-nums focus:border-[#FF4655] focus:outline-none"
                />
              </div>

              <div>
                <div className="mb-2 flex items-center justify-between">
                  <label htmlFor="setup-scoped" className="text-xs font-medium text-slate-300">
                    Multiplicateur viseur (ADS)
                  </label>
                  <span className="font-mono text-xs text-slate-400 tabular-nums">
                    {scopedSens.toFixed(2)}×
                  </span>
                </div>
                <input
                  id="setup-scoped"
                  type="number"
                  min={0.1}
                  max={3}
                  step={0.05}
                  value={scopedSens}
                  onChange={(e) => setScopedSens(Number(e.target.value))}
                  className="w-full rounded-lg border border-slate-700 bg-[#0B0F17] px-3.5 py-2.5 font-mono text-sm text-white tabular-nums focus:border-[#FF4655] focus:outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div>
                <label htmlFor="setup-hz" className="mb-2 block text-xs font-medium text-slate-300">
                  Polling Rate
                </label>
                <select
                  id="setup-hz"
                  value={pollingRateHz}
                  onChange={(e) => setPollingRateHz(Number(e.target.value))}
                  className="w-full rounded-lg border border-slate-700 bg-[#0B0F17] px-3 py-2.5 font-mono text-xs text-white focus:border-[#FF4655] focus:outline-none"
                >
                  {POLLING_RATES.map((hz) => (
                    <option key={hz} value={hz}>
                      {hz} Hz
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="setup-grip" className="mb-2 block text-xs font-medium text-slate-300">
                  Prise en main
                </label>
                <select
                  id="setup-grip"
                  value={gripStyle}
                  onChange={(e) => setGripStyle(e.target.value as GripStyle)}
                  className="w-full rounded-lg border border-slate-700 bg-[#0B0F17] px-3 py-2.5 text-xs text-white focus:border-[#FF4655] focus:outline-none"
                >
                  {GRIPS.map((g) => (
                    <option key={g} value={g}>
                      {g}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="setup-pad" className="mb-2 block text-xs font-medium text-slate-300">
                  Tapis de souris
                </label>
                <select
                  id="setup-pad"
                  value={mousepadSize}
                  onChange={(e) => setMousepadSize(e.target.value)}
                  className="w-full rounded-lg border border-slate-700 bg-[#0B0F17] px-3 py-2.5 text-xs text-white focus:border-[#FF4655] focus:outline-none"
                >
                  {MOUSEPAD_SIZES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          <div className="flex flex-col justify-between border-t border-slate-800 pt-6 lg:col-span-5 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-8">
            <div className="space-y-6">
              <div>
                <h2 className="text-xs font-medium text-slate-400">Aperçu instantané</h2>
                <div className="mt-4 grid grid-cols-2 gap-4">
                  <div className="border-b border-slate-800 pb-3">
                    <p className="text-xs text-slate-400">eDPI effectif</p>
                    <p className="mt-1 font-mono text-2xl font-semibold text-white tabular-nums">
                      {edpi}
                    </p>
                  </div>
                  <div className="border-b border-slate-800 pb-3">
                    <p className="text-xs text-slate-400">Distance 360°</p>
                    <p className="mt-1 font-mono text-2xl font-semibold text-white tabular-nums">
                      {cmPer360} cm
                    </p>
                  </div>
                </div>
              </div>

              <div className="space-y-1.5">
                <p
                  className={`text-xs font-semibold ${
                    edpiStatus.tone === 'emerald'
                      ? 'text-emerald-400'
                      : edpiStatus.tone === 'amber'
                        ? 'text-amber-400'
                        : 'text-rose-400'
                  }`}
                >
                  Plage : {edpiStatus.label}
                </p>
                <p className="text-xs leading-relaxed text-slate-400">{edpiStatus.detail}</p>
              </div>

              <p className="text-xs leading-relaxed text-slate-500">
                Application web de calibration : vos profils sont sauvegardés localement et
                analysés via l’arène d’entraînement sans modifier de fichiers système ou de pilotes
                pendant vos parties Valorant.
              </p>
            </div>

            <div className="mt-8 flex flex-col gap-3">
              <button
                type="button"
                onClick={() => handleSubmit(true)}
                className="w-full rounded-lg bg-[#FF4655] px-4 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#E13847] whitespace-nowrap"
              >
                Sauvegarder et lancer la calibration
              </button>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => handleSubmit(false)}
                  className="flex-1 rounded-lg border border-slate-700 bg-[#0B0F17] px-4 py-2.5 text-xs font-medium text-slate-200 transition-colors hover:border-slate-600 hover:text-white whitespace-nowrap"
                >
                  Enregistrer le profil
                </button>
                {onCancel && (
                  <button
                    type="button"
                    onClick={onCancel}
                    className="rounded-lg px-4 py-2.5 text-xs font-medium text-slate-400 transition-colors hover:text-white whitespace-nowrap"
                  >
                    Annuler
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
