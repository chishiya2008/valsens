import React, { useRef, useState } from 'react';
import { Download, Plus, Trash2, Copy, Upload, ArrowRight, X } from 'lucide-react';
import {
  classifyEdpi,
  computeCmPer360,
  computeEdpi,
  computeInPer360,
  GripStyle,
  matchesProfileSetup,
  PlayerProfile,
  ValorantRole,
} from '../types/sensitivity';
import { CrosshairEditor } from './CrosshairEditor';

interface ProfilesPanelProps {
  profiles: PlayerProfile[];
  activeProfile: PlayerProfile;
  onSelectProfile: (id: string) => void;
  onUpdateProfile: (updated: PlayerProfile) => void;
  onCreateNewProfile: () => void;
  onDuplicateProfile: (profile: PlayerProfile) => void;
  onDeleteProfile: (id: string) => void;
  onImportProfiles: (imported: PlayerProfile[]) => void;
  onClearHistory: (scope: 'current' | 'all') => void;
  onDeleteDrill: (drillId: string) => void;
  onGoToCalibration: () => void;
  onGoToAnalysis: () => void;
}

const DPI_OPTIONS = [400, 800, 1200, 1600, 3200];
const GRIPS: GripStyle[] = ['Claw', 'Palm', 'Fingertip', 'Relaxed Claw'];
const ROLES: ValorantRole[] = ['Duelliste', 'Contrôleur', 'Initiateur', 'Sentinelle', 'Polyvalent'];

export const ProfilesPanel: React.FC<ProfilesPanelProps> = ({
  profiles,
  activeProfile,
  onSelectProfile,
  onUpdateProfile,
  onCreateNewProfile,
  onDuplicateProfile,
  onDeleteProfile,
  onImportProfiles,
  onClearHistory,
  onDeleteDrill,
  onGoToCalibration,
  onGoToAnalysis,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [historyScope, setHistoryScope] = useState<'current' | 'all'>('current');

  const edpi = computeEdpi(activeProfile.dpi, activeProfile.valorantSens);
  const cm360 = computeCmPer360(activeProfile.dpi, activeProfile.valorantSens);
  const in360 = computeInPer360(activeProfile.dpi, activeProfile.valorantSens);
  const classification = classifyEdpi(edpi);
  const matchingDrills = activeProfile.drills.filter((d) =>
    matchesProfileSetup(d, activeProfile.dpi, activeProfile.valorantSens)
  );
  const displayedDrills = historyScope === 'current' ? matchingDrills : activeProfile.drills;

  const updateField = <K extends keyof PlayerProfile>(key: K, value: PlayerProfile[K]) => {
    onUpdateProfile({
      ...activeProfile,
      [key]: value,
      updatedAt: new Date().toISOString(),
    });
  };

  const handleExport = () => {
    const blob = new Blob([JSON.stringify(profiles, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `valsens-profils-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      if (Array.isArray(parsed) && parsed.length > 0) {
        onImportProfiles(parsed);
      }
    } catch {
      // ignore invalid JSON
    }
    e.target.value = '';
  };

  return (
    <div className="mx-auto max-w-7xl px-6 py-8">
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-slate-400">
            Profils Valorant · Sauvegarde automatique active
          </p>
          <h1 className="mt-1 font-display text-2xl font-bold tracking-tight text-white sm:text-3xl">
            {activeProfile.name}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onCreateNewProfile}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-700 bg-[#121824] px-3.5 py-2 text-xs font-medium text-slate-200 transition-colors hover:border-slate-600 hover:text-white whitespace-nowrap shrink-0"
          >
            <Plus className="h-3.5 w-3.5" />
            Nouveau profil
          </button>
          <button
            type="button"
            onClick={handleExport}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-800 bg-[#121824] px-3.5 py-2 text-xs font-medium text-slate-300 transition-colors hover:border-slate-700 hover:text-white whitespace-nowrap shrink-0"
          >
            <Download className="h-3.5 w-3.5" />
            Exporter JSON
          </button>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-800 bg-[#121824] px-3.5 py-2 text-xs font-medium text-slate-300 transition-colors hover:border-slate-700 hover:text-white whitespace-nowrap shrink-0"
          >
            <Upload className="h-3.5 w-3.5" />
            Importer
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json"
            onChange={handleImportFile}
            className="hidden"
          />
        </div>
      </div>

      {/* Profile Selector Strip */}
      <div className="mb-8 flex items-center gap-2 overflow-x-auto pb-2">
        {profiles.map((p) => {
          const isActive = p.id === activeProfile.id;
          return (
            <button
              key={p.id}
              type="button"
              onClick={() => onSelectProfile(p.id)}
              className={`flex items-center gap-3 rounded-lg border px-4 py-2.5 text-left transition-colors whitespace-nowrap shrink-0 ${
                isActive
                  ? 'border-[#FF4655] bg-[#121824] text-white'
                  : 'border-slate-800/80 bg-[#0E131D] text-slate-400 hover:border-slate-700 hover:text-slate-200'
              }`}
            >
              <span className="text-sm font-medium">{p.name}</span>
              <span className="font-mono text-xs text-slate-500 tabular-nums">
                {computeEdpi(p.dpi, p.valorantSens)} eDPI
              </span>
            </button>
          );
        })}
      </div>

      {/* 4-column KPI strip */}
      <div className="mb-8 grid grid-cols-2 gap-4 rounded-xl border border-slate-800 bg-[#121824] p-6 lg:grid-cols-4">
        <div className="border-slate-800 lg:border-r lg:pr-6">
          <p className="text-xs text-slate-400">eDPI Valorant</p>
          <p className="mt-1 font-mono text-2xl font-semibold text-white tabular-nums">{edpi}</p>
          <p className="mt-1 text-xs text-slate-500 tabular-nums">
            {activeProfile.dpi} DPI × {activeProfile.valorantSens.toFixed(3)}
          </p>
        </div>
        <div className="border-slate-800 lg:border-r lg:pr-6">
          <p className="text-xs text-slate-400">Distance 360°</p>
          <p className="mt-1 font-mono text-2xl font-semibold text-white tabular-nums">{cm360} cm</p>
          <p className="mt-1 font-mono text-xs text-slate-500 tabular-nums">{in360} pouces</p>
        </div>
        <div className="border-slate-800 lg:border-r lg:pr-6">
          <p className="text-xs text-slate-400">Zone de sensibilité</p>
          <p
            className={`mt-1 text-lg font-semibold ${
              classification.tone === 'emerald'
                ? 'text-emerald-400'
                : classification.tone === 'amber'
                  ? 'text-amber-400'
                  : 'text-rose-400'
            }`}
          >
            {classification.label}
          </p>
          <p className="mt-1 text-xs text-slate-500">{activeProfile.role}</p>
        </div>
        <div>
          <p className="text-xs text-slate-400">Tests sur ce réglage</p>
          <p className="mt-1 font-mono text-2xl font-semibold text-white tabular-nums">
            {matchingDrills.length}
          </p>
          <p className="mt-1 text-xs text-slate-500 tabular-nums">
            Total profil : {activeProfile.drills.length} ·{' '}
            {new Date(activeProfile.updatedAt).toLocaleTimeString('fr-FR', {
              hour: '2-digit',
              minute: '2-digit',
            })}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        {/* Left: Live Sensitivity & Hardware Parameters */}
        <section className="rounded-xl border border-slate-800 bg-[#121824] p-6 lg:col-span-6">
          <div className="mb-6 flex items-center justify-between gap-4">
            <h2 className="font-display text-lg font-semibold text-white">
              Paramètres du profil
            </h2>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => onDuplicateProfile(activeProfile)}
                title="Dupliquer ce profil"
                className="rounded-md border border-slate-800 p-2 text-slate-400 transition-colors hover:border-slate-700 hover:text-white"
              >
                <Copy className="h-3.5 w-3.5" />
              </button>
              {profiles.length > 1 && (
                <button
                  type="button"
                  onClick={() => onDeleteProfile(activeProfile.id)}
                  title="Supprimer ce profil"
                  className="rounded-md border border-slate-800 p-2 text-slate-400 transition-colors hover:border-rose-500/40 hover:text-rose-400"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </div>

          <div className="space-y-5">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="profile-name" className="mb-1.5 block text-xs font-medium text-slate-400">
                  Nom du profil
                </label>
                <input
                  id="profile-name"
                  type="text"
                  value={activeProfile.name}
                  onChange={(e) => updateField('name', e.target.value)}
                  className="w-full rounded-lg border border-slate-700 bg-[#0B0F17] px-3 py-2 text-sm text-white focus:border-[#FF4655] focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="profile-role" className="mb-1.5 block text-xs font-medium text-slate-400">
                  Rôle Valorant
                </label>
                <select
                  id="profile-role"
                  value={activeProfile.role}
                  onChange={(e) => updateField('role', e.target.value as ValorantRole)}
                  className="w-full rounded-lg border border-slate-700 bg-[#0B0F17] px-3 py-2 text-sm text-white focus:border-[#FF4655] focus:outline-none"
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
                <label htmlFor="profile-dpi" className="text-xs font-medium text-slate-400">
                  DPI Souris
                </label>
                <span className="font-mono text-xs text-slate-300 tabular-nums">
                  {activeProfile.dpi} DPI
                </span>
              </div>
              <div className="mb-2.5 flex flex-wrap gap-2">
                {DPI_OPTIONS.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => updateField('dpi', preset)}
                    className={`rounded-md border px-2.5 py-1 font-mono text-xs tabular-nums transition-colors ${
                      activeProfile.dpi === preset
                        ? 'border-[#FF4655] bg-[#FF4655]/15 text-white'
                        : 'border-slate-700 bg-[#0B0F17] text-slate-400 hover:text-white'
                    }`}
                  >
                    {preset}
                  </button>
                ))}
              </div>
              <input
                id="profile-dpi"
                type="number"
                min={100}
                max={25600}
                step={50}
                value={activeProfile.dpi}
                onChange={(e) => updateField('dpi', Math.max(100, Number(e.target.value) || 800))}
                className="w-full rounded-lg border border-slate-700 bg-[#0B0F17] px-3 py-2 font-mono text-sm text-white tabular-nums focus:border-[#FF4655] focus:outline-none"
              />
            </div>

            <div>
              <div className="mb-2 flex items-center justify-between">
                <label htmlFor="profile-sens" className="text-xs font-medium text-slate-400">
                  Sensibilité en jeu (Valorant)
                </label>
                <span className="font-mono text-sm font-semibold text-white tabular-nums">
                  {activeProfile.valorantSens.toFixed(3)}
                </span>
              </div>
              <input
                id="profile-sens"
                type="range"
                min={0.05}
                max={1.5}
                step={0.005}
                value={Math.min(1.5, activeProfile.valorantSens)}
                onChange={(e) => updateField('valorantSens', Number(e.target.value))}
                className="mb-2 w-full accent-[#FF4655]"
              />
              <div className="grid grid-cols-2 gap-4">
                <input
                  type="number"
                  min={0.01}
                  max={10}
                  step={0.001}
                  value={activeProfile.valorantSens}
                  onChange={(e) =>
                    updateField('valorantSens', Math.max(0.01, Number(e.target.value) || 0.3))
                  }
                  aria-label="Valeur exacte sensibilité Valorant"
                  className="w-full rounded-lg border border-slate-700 bg-[#0B0F17] px-3 py-2 font-mono text-sm text-white tabular-nums focus:border-[#FF4655] focus:outline-none"
                />
                <input
                  type="number"
                  min={0.1}
                  max={3}
                  step={0.05}
                  value={activeProfile.scopedSens}
                  onChange={(e) =>
                    updateField('scopedSens', Math.max(0.1, Number(e.target.value) || 1.0))
                  }
                  aria-label="Multiplicateur viseur"
                  className="w-full rounded-lg border border-slate-700 bg-[#0B0F17] px-3 py-2 font-mono text-sm text-white tabular-nums focus:border-[#FF4655] focus:outline-none"
                />
              </div>
              <div className="mt-1 flex justify-between text-[11px] text-slate-500">
                <span>Sensibilité principale</span>
                <span>Multiplicateur ADS / Sniper</span>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="profile-grip" className="mb-1.5 block text-xs font-medium text-slate-400">
                  Prise en main
                </label>
                <select
                  id="profile-grip"
                  value={activeProfile.gripStyle}
                  onChange={(e) => updateField('gripStyle', e.target.value as GripStyle)}
                  className="w-full rounded-lg border border-slate-700 bg-[#0B0F17] px-3 py-2 text-sm text-white focus:border-[#FF4655] focus:outline-none"
                >
                  {GRIPS.map((g) => (
                    <option key={g} value={g}>
                      {g}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="profile-hz" className="mb-1.5 block text-xs font-medium text-slate-400">
                  Polling Rate (Hz)
                </label>
                <select
                  id="profile-hz"
                  value={activeProfile.pollingRateHz}
                  onChange={(e) => updateField('pollingRateHz', Number(e.target.value))}
                  className="w-full rounded-lg border border-slate-700 bg-[#0B0F17] px-3 py-2 font-mono text-sm text-white focus:border-[#FF4655] focus:outline-none"
                >
                  {[500, 1000, 2000, 4000, 8000].map((hz) => (
                    <option key={hz} value={hz}>
                      {hz} Hz
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="border-t border-slate-800 pt-4">
              <div className="mb-2 flex items-center justify-between">
                <label htmlFor="profile-duel-zone" className="text-xs font-medium text-slate-300">
                  Amortissement zone de duel (Arène web uniquement)
                </label>
                <span className="font-mono text-xs text-slate-300 tabular-nums">
                  -{activeProfile.adaptiveDuelZonePct}%
                </span>
              </div>
              <input
                id="profile-duel-zone"
                type="range"
                min={0}
                max={45}
                step={2}
                value={activeProfile.adaptiveDuelZonePct}
                onChange={(e) => updateField('adaptiveDuelZonePct', Number(e.target.value))}
                className="w-full accent-[#FF4655]"
              />
              <p className="mt-1 text-xs text-slate-500">
                Simule une courbe de micro-précision (type Raw Accel inversée) dans l’arène
                interactive pour comparer votre précision tête.
              </p>
            </div>
          </div>
        </section>

        {/* Right: Calibration History & Quick Actions */}
        <section className="flex flex-col justify-between rounded-xl border border-slate-800 bg-[#121824] p-6 lg:col-span-6">
          <div>
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-lg font-semibold text-white">
                  Historique de calibration
                </h2>
                <p className="text-xs text-slate-400">
                  Lié à {activeProfile.name} ({activeProfile.dpi} DPI ·{' '}
                  {activeProfile.valorantSens.toFixed(3)})
                </p>
              </div>
              <div className="flex items-center gap-2">
                {displayedDrills.length > 0 && (
                  <button
                    type="button"
                    onClick={() => onClearHistory(historyScope)}
                    className="inline-flex items-center gap-1.5 rounded-md border border-slate-700 bg-[#0B0F17] px-2.5 py-1.5 text-xs font-medium text-slate-300 transition-colors hover:border-rose-500/50 hover:text-rose-300 whitespace-nowrap shrink-0"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Vider
                  </button>
                )}
                <button
                  type="button"
                  onClick={onGoToCalibration}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#FF4655] hover:text-[#FF6B77] whitespace-nowrap shrink-0"
                >
                  Tester maintenant
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            <div className="mb-4 flex items-center gap-1.5 border-b border-slate-800 pb-3">
              <button
                type="button"
                onClick={() => setHistoryScope('current')}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  historyScope === 'current'
                    ? 'bg-[#FF4655] text-white'
                    : 'bg-[#0B0F17] text-slate-400 hover:text-white'
                }`}
              >
                Réglage actuel ({matchingDrills.length})
              </button>
              <button
                type="button"
                onClick={() => setHistoryScope('all')}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  historyScope === 'all'
                    ? 'bg-[#FF4655] text-white'
                    : 'bg-[#0B0F17] text-slate-400 hover:text-white'
                }`}
              >
                Tout le profil ({activeProfile.drills.length})
              </button>
            </div>

            {displayedDrills.length === 0 ? (
              <div className="rounded-lg border border-dashed border-slate-800 bg-[#0B0F17]/60 px-6 py-10 text-center">
                <p className="text-sm font-medium text-slate-200">
                  {historyScope === 'current' && activeProfile.drills.length > 0
                    ? `Aucun test enregistré pour ${activeProfile.dpi} DPI × ${activeProfile.valorantSens.toFixed(3)}`
                    : 'Aucune session de calibration enregistrée'}
                </p>
                <p className="mx-auto mt-2 max-w-sm text-xs leading-relaxed text-slate-400">
                  {historyScope === 'current' && activeProfile.drills.length > 0
                    ? 'Si vous remettez un réglage déjà testé, son historique réapparaîtra automatiquement.'
                    : 'Effectuez un test de micro-headshots ou de suivi de duel dans l’arène pour mesurer votre overshoot, votre temps de réaction et votre stabilité.'}
                </p>
                <button
                  type="button"
                  onClick={onGoToCalibration}
                  className="mt-5 rounded-lg bg-[#FF4655] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#E13847]"
                >
                  Lancer un test
                </button>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-800 text-slate-400">
                      <th className="py-2.5 pr-3 font-medium">Mode</th>
                      <th className="px-3 py-2.5 text-right font-medium">Tête %</th>
                      <th className="px-3 py-2.5 text-right font-medium">Temps</th>
                      <th className="px-3 py-2.5 text-right font-medium">Overshoot</th>
                      <th className="px-3 py-2.5 text-right font-medium">Réglage</th>
                      <th className="w-8 py-2.5 text-right font-medium" aria-label="Supprimer" />
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/70">
                    {displayedDrills.slice(0, 8).map((drill) => (
                      <tr key={drill.id} className="hover:bg-slate-800/30">
                        <td className="py-3 pr-3">
                          <p className="font-medium text-slate-200">{drill.modeLabel}</p>
                          <p className="text-[11px] text-slate-500">
                            {new Date(drill.timestamp).toLocaleTimeString('fr-FR', {
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                            {drill.adaptivePreview ? ' · Courbe duel active' : ''}
                          </p>
                        </td>
                        <td className="px-3 py-3 text-right font-mono text-slate-200 tabular-nums">
                          {drill.headshotPct}%
                        </td>
                        <td className="px-3 py-3 text-right font-mono text-slate-300 tabular-nums">
                          {drill.avgTimeMs} ms
                        </td>
                        <td
                          className={`px-3 py-3 text-right font-mono tabular-nums ${
                            drill.overshootPct > 28 ? 'text-amber-400' : 'text-emerald-400'
                          }`}
                        >
                          {drill.overshootPct}%
                        </td>
                        <td className="px-3 py-3 text-right font-mono text-slate-400 tabular-nums whitespace-nowrap">
                          {drill.dpiAtTest} · {drill.sensAtTest.toFixed(3)}
                        </td>
                        <td className="py-3 text-right">
                          <button
                            type="button"
                            onClick={() => onDeleteDrill(drill.id)}
                            title="Supprimer cette session"
                            className="rounded p-1 text-slate-500 hover:bg-slate-800 hover:text-rose-400"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <div className="mt-6 flex flex-wrap items-center justify-between gap-4 border-t border-slate-800 pt-5">
            <div className="text-xs text-slate-400">
              {activeProfile.lastAnalysis
                ? `Dernière reco IA : ${activeProfile.lastAnalysis.recommendedSens.toFixed(3)} (${activeProfile.lastAnalysis.recommendedDpi} DPI)`
                : 'Prêt pour une analyse IA basée sur vos données'}
            </div>
            <button
              type="button"
              onClick={onGoToAnalysis}
              className="rounded-lg border border-slate-700 bg-[#0B0F17] px-4 py-2 text-xs font-semibold text-white transition-colors hover:border-[#FF4655] whitespace-nowrap shrink-0"
            >
              Ouvrir l’Analyse IA
            </button>
          </div>
        </section>
      </div>

      <CrosshairEditor
        crosshair={activeProfile.crosshair}
        enemyHighlight={activeProfile.enemyHighlight}
        onChangeCrosshair={(next) => updateField('crosshair', next)}
        onChangeEnemyHighlight={(next) => updateField('enemyHighlight', next)}
      />
    </div>
  );
};
